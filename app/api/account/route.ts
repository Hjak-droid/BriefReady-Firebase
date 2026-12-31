import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { webConfig, verifyIdentity } from "../firebaseAuth";
import {
  localMode,
  db,
  currentToken,
  currentUser,
  fingerprint,
} from "../database";
import { incoming, fail, json } from "../common";

export const runtime = "nodejs";
const credentials = z.object({
  action: z.enum(["signup", "signin"]),
  email: z.string().trim().max(254).email().toLowerCase(),
  password: z.string().min(12).max(128),
  name: z.string().trim().min(1).max(60).optional(),
});
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, value) => (err ? reject(err) : resolve(value)),
    ),
  );
}
const lifetime = 7 * 24 * 3600;
function sessionCookie(req: Request, value: string, seconds = lifetime) {
  const secure =
    new URL(req.url).protocol === "https:" ||
    req.headers.get("x-forwarded-proto") === "https";
  return (
    "br_session=" +
    value +
    "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
    (value ? seconds : 0) +
    (secure ? "; Secure" : "")
  );
}
function attempt(key: string, limit: number) {
  const row = db()
    .prepare(
      "INSERT INTO attempts(subject,count,expires) VALUES(?,1,?) ON CONFLICT(subject) DO UPDATE SET count=count+1 RETURNING count",
    )
    .get(key, Date.now() + 600000);
  return Number(row?.count) <= limit;
}
export async function GET(req: Request) {
  if (localMode) return json({ user: currentUser(req), hosted: false });
  const firebase = webConfig();
  return json({
    user: firebase ? currentUser(req) : null,
    hosted: false,
    firebase,
    setupRequired: !firebase,
  });
}
export async function POST(req: Request) {
  const body = await incoming(req, 16384).catch(() => null);
  if (!body) return fail("Invalid account request.", 400);
  const conn = db();
  if (body.action === "signout") {
    conn.prepare("DELETE FROM sessions WHERE token=?").run(currentToken(req));
    return json({ user: null }, 200, sessionCookie(req, ""));
  }
  if (!localMode) {
    const config = webConfig();
    if (!config)
      return fail("Set up Firebase in .env.local and restart BriefReady.", 503);
    if (
      body.action !== "firebase" ||
      typeof body.idToken !== "string" ||
      !body.idToken
    )
      return fail("Sign in through Firebase.", 401);
    const verified = await verifyIdentity(config.projectId, body.idToken).catch(
      () => null,
    );
    if (!verified)
      return fail(
        "Could not verify your sign-in. Confirm your email and sign in again.",
        401,
      );
    const { user, lifetime: seconds } = verified;
    // Key ownership by verified UID. Never use an email to attach an existing account.
    try {
      conn
        .prepare(
          "INSERT INTO users(id,name,email,salt,digest) VALUES(?,?,?,'','') ON CONFLICT(id) DO UPDATE SET email=excluded.email,name=excluded.name",
        )
        .run(user.id, user.name, user.email);
    } catch {
      return fail(
        "Could not save this account. Check the sign-in method or contact the project owner.",
        409,
      );
    }
    conn.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
    return startSession(req, user, seconds);
  }
  const result = credentials.safeParse(body);
  if (!result.success)
    return fail("Use a valid email and a password of 12–128 characters.");
  const { action, name, password, email } = result.data;
  if (action === "signup" && !name) return fail("Enter a display name.");
  conn.prepare("DELETE FROM attempts WHERE expires<=?").run(Date.now());
  conn.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
  const throttleKey = fingerprint(email);
  if (!attempt("all", 120) || !attempt(throttleKey, 8))
    return fail("Too many attempts. Try again in 10 minutes.", 429);
  const row = conn
    .prepare("SELECT id, name, salt, digest FROM users WHERE email=?")
    .get(email);
  const salt = String(row?.salt ?? randomBytes(16).toString("hex"));
  const hash = await derive(password, salt);
  let user;
  if (action === "signup") {
    const id = randomUUID();
    const created = conn
      .prepare(
        "INSERT OR IGNORE INTO users(id,name,email,salt,digest) VALUES(?,?,?,?,?)",
      )
      .run(id, name!, email, salt, hash.toString("hex"));
    if (!created.changes)
      return fail("Unable to create that account. Try signing in.", 409);
    user = { id, name: name!, email };
  } else {
    if (!row || !timingSafeEqual(hash, Buffer.from(String(row.digest), "hex")))
      return fail("Email or password is incorrect.", 401);
    user = { id: String(row.id), name: String(row.name), email };
  }
  conn.prepare("DELETE FROM attempts WHERE subject=?").run(throttleKey);
  return startSession(req, user, lifetime);
}
function startSession(
  req: Request,
  user: { id: string; name: string; email: string },
  seconds: number,
) {
  const conn = db();
  const token = randomBytes(32).toString("hex");
  conn.prepare("DELETE FROM sessions WHERE token=?").run(currentToken(req));
  conn
    .prepare("INSERT INTO sessions(token,owner,expires) VALUES(?,?,?)")
    .run(fingerprint(token), user.id, Date.now() + seconds * 1000);
  return json({ user }, 200, sessionCookie(req, token, seconds));
}
