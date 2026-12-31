import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import * as cloud from "../cloud";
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
  if (cloud.onVercel && firebase && !cloud.storageReady)
    return json({ user: null, hosted: false, storageRequired: true });
  let user = null;
  if (firebase) {
    try {
      user = cloud.onVercel ? await cloud.session(currentToken(req)) : currentUser(req);
    } catch {
      return fail("Session storage unavailable. Try again shortly.", 503);
    }
  }
  return json({
    user,
    hosted: false,
    firebase,
    setupRequired: !firebase,
  });
}
export async function POST(req: Request) {
  const body = await incoming(req, 16384).catch(() => null);
  if (!body) return fail("Invalid account request.", 400);
  if (body.action === "signout") {
    if (cloud.onVercel) {
      try {
        await cloud.revoke(currentToken(req));
      } catch {
        return json({ error: "Server sign-out unavailable. This browser cookie has been cleared." },
          503, sessionCookie(req, ""));
      }
    } else db().prepare("DELETE FROM sessions WHERE token=?").run(currentToken(req));
    return json({ user: null }, 200, sessionCookie(req, ""));
  }
  if (!localMode) {
    if (cloud.onVercel && !cloud.storageReady)
      return fail("Account storage is not connected. Use guest mode.", 503);
    const config = webConfig();
    if (!config)
      return fail("Set up Firebase in .env.local and restart BriefReady.", 503);
    if (
      body.action !== "firebase" ||
      typeof body.idToken !== "string" ||
      !body.idToken
    )
      return fail("Sign in through Firebase.", 401);
    let verified;
    try {
      verified = await verifyIdentity(config.projectId, body.idToken);
    } catch (error) {
      const code = (error as { code?: string })?.code;
      const details = error instanceof Error ? error.message : "";
      if (
        /fetching public keys|ENOTFOUND|ETIMEDOUT|ECONNRESET|certificate|fetch failed/i.test(
          details,
        )
      ) {
        return fail(
          "BriefReady could not reach Google to verify the login. Check the server’s internet connection. [session/network]",
          503,
        );
      }
      if (code === "auth/id-token-expired")
        return fail(
          "The login expired. Check the date and time on your computer and retry. [session/expired]",
          401,
        );
      if (/incorrect .?(aud|iss).? claim/i.test(details))
        return fail(
          "The Firebase project does not match the login. Check the four Web app settings. [session/project]",
          401,
        );
      return fail(
        "BriefReady could not verify the Firebase login. Check the project settings and try again. [session/token]",
        401,
      );
    }
    if (!verified)
      return fail(
        "A verified email and a recent Google or email sign-in are required. Check your computer’s time and retry. [session/identity]",
        401,
      );
    const { user, lifetime: seconds } = verified;
    if (cloud.onVercel) {
      const token = randomBytes(32).toString("hex");
      try {
        await cloud.revoke(currentToken(req));
        await cloud.start(fingerprint(token), user, seconds);
        return json({ user }, 200, sessionCookie(req, token, seconds));
      } catch {
        return fail("Account storage unavailable. Try again shortly.", 503);
      }
    }
    const conn = db();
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
  const conn = db();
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
