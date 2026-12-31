delete process.env.VERCEL;
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const temp = mkdtempSync(join(tmpdir(), "briefready-verified-test-"));
const projectId = "demo-briefready";
Object.assign(process.env, {
  BRIEFREADY_DATA_DIR: temp,
  BRIEFREADY_AUTH: "firebase",
  FIREBASE_PROJECT_ID: projectId,
  FIREBASE_API_KEY: "test-only",
  FIREBASE_AUTH_DOMAIN: projectId + ".firebaseapp.com",
  FIREBASE_APP_ID: "1:123:web:example",
});
delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
const hooks = registerHooks({
  resolve(s, c, next) {
    return next(
      [
        "../database",
        "../cloud",
        "./cloud",
        "../firebaseAuth",
        "../common",
        "./database",
        "../../brief",
        "../projectDB",
      ].includes(s)
        ? s + ".ts"
        : s,
      c,
    );
  },
});
const { GET, POST } = await import("../app/api/account/route.ts");
const { tokenVerifier } = await import("../app/api/firebaseAuth.ts");
const { db } = await import("../app/api/database.ts");
const { GET: history } = await import("../app/api/projects/route.ts");
hooks.deregister();
test.after(() => {
  db().close();
  rmSync(temp, { recursive: true, force: true });
});
function req(body, cookie = "") {
  return new Request("http://localhost/api/account", {
    method: body ? "POST" : "GET",
    headers: {
      "content-type": "application/json",
      "x-briefready": "1",
      cookie,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}
function verified(t, overrides = {}) {
  const now = Math.floor(Date.now() / 1000);
  t.mock.method(tokenVerifier(projectId), "verifyIdToken", async () => ({
    uid: "uid-one",
    sub: "uid-one",
    aud: projectId,
    iss: "https://securetoken.google.com/" + projectId,
    email: "demo@example.com",
    email_verified: true,
    auth_time: now,
    exp: now + 3600,
    firebase: { sign_in_provider: "google.com" },
    ...overrides,
  }));
}
const signIn = () =>
  POST(
    req({
      action: "firebase",
      idToken: "unit-test",
      email: "untrusted@example.com",
    }),
  );
test("Firebase mode rejects legacy sign-up, invalid tokens and missing configuration", async () => {
  assert.equal(
    (
      await POST(
        req({
          action: "signup",
          name: "Test",
          email: "test@example.com",
          password: "never-accepted",
        }),
      )
    ).status,
    401,
  );
  assert.equal((await signIn()).status, 401);
  const key = process.env.FIREBASE_API_KEY;
  delete process.env.FIREBASE_API_KEY;
  try {
    assert.equal((await (await GET(req())).json()).setupRequired, true);
    assert.equal((await signIn()).status, 503);
  } finally {
    process.env.FIREBASE_API_KEY = key;
  }
});
for (const [label, change] of Object.entries({
  unverified: { email_verified: false },
  wrongProject: { aud: "some-other-project" },
  stale: { auth_time: 1 },
  unsupported: { firebase: { sign_in_provider: "anonymous" } },
})) {
  test("Rejects " + label + " identities", async (t) => {
    verified(t, change);
    const res = await signIn();
    assert.equal(res.status, 401);
    assert.equal(res.headers.get("set-cookie"), null);
  });
}
for (const provider of ["google.com", "password"]) {
  test(
    "Verified " + provider + " identity opens its own session and signs out",
    async (t) => {
      verified(t, { firebase: { sign_in_provider: provider } });
      const res = await signIn();
      assert.equal(res.status, 200);
      const cookie = res.headers.get("set-cookie");
      assert.match(cookie, /HttpOnly/);
      const user = (await res.json()).user;
      assert.equal(user.email, "demo@example.com");
      assert.equal(user.id, "uid-one");
      const session = cookie.split(";")[0];
      assert.deepEqual(
        (await (await GET(req(null, session))).json()).user,
        user,
      );
      const list = new Request("http://localhost/api/projects", {
        headers: { cookie: session, "x-br-account": user.id },
      });
      assert.equal((await history(list)).status, 200);
      await POST(req({ action: "signout" }, session));
      assert.equal((await history(list)).status, 401);
    },
  );
}
test("A new UID cannot take over an existing email's saved account", async (t) => {
  db()
    .prepare(
      "INSERT OR IGNORE INTO users(id,name,email,salt,digest) VALUES(?,?,?,?,?)",
    )
    .run("uid-one", "Demo", "demo@example.com", "", "");
  verified(t, { uid: "uid-two", sub: "uid-two" });
  assert.equal((await signIn()).status, 409);
});
