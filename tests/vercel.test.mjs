import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { sample, makeDraft } from "../app/brief.ts";

const projectId = "demo-briefready";
Object.assign(process.env, {
  VERCEL: "1", VERCEL_ENV: "production",
  BRIEFREADY_AUTH: "local", // ignored on Vercel
  FIREBASE_PROJECT_ID: projectId, FIREBASE_API_KEY: "demo",
  FIREBASE_AUTH_DOMAIN: projectId + ".firebaseapp.com", FIREBASE_APP_ID: "1:123:web:test",
  UPSTASH_REDIS_REST_URL: "https://storage.example.invalid",
  UPSTASH_REDIS_REST_TOKEN: "test-only", GEMINI_API_KEY: "test-only",
});
delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
const hooks = registerHooks({
  resolve(s, ctx, next) {
    return next(s.startsWith(".") && !s.includes(".js") && !s.endsWith(".ts") && ctx.parentURL?.endsWith(".ts") ? s + ".ts" : s, ctx);
  },
});
const account = await import("../app/api/account/route.ts");
const projects = await import("../app/api/projects/route.ts");
const analyze = await import("../app/api/analyze/route.ts");
const { tokenVerifier } = await import("../app/api/firebaseAuth.ts");
const { db } = await import("../app/api/database.ts");
hooks.deregister();

function call(api, body, cookie = "", owner = "alice") {
  const method = body ? "POST" : "GET";
  return api[method](new Request("https://example.invalid/api", {
    method, body: body && JSON.stringify(body),
    headers: { cookie, "content-type": "application/json", "x-br-account": owner,
      "x-briefready": "1", "x-vercel-forwarded-for": "192.0.2.1" },
  }));
}

function storage(t) {
  const keys = new Map();
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(url, "https://storage.example.invalid");
    assert.equal(opts.headers.Authorization, "Bearer test-only");
    const [cmd, key, value, opt, ...args] = JSON.parse(opts.body);
    const ok = (result) => Response.json({ result });
    if (cmd === "SET") {
      assert.equal(opt, "EX");
      assert.ok(args[0] > 0 && args[0] <= 3600);
      keys.set(key, value);
      return ok("OK");
    }
    if (cmd === "GET") return ok(keys.get(key) ?? null);
    if (cmd === "DEL") return ok(Number(keys.delete(key)));
    if (cmd === "HVALS") return ok([...(keys.get(key)?.values() ?? [])]);
    if (cmd === "HDEL") return ok(Number(keys.get(key)?.delete(value) ?? false));
    if (cmd === "EVAL" && args.length === 3) {
      const [id, payload, expected] = args;
      const rows = keys.get(opt) ?? new Map();
      if (Number(rows.has(id)) !== expected) return ok(0);
      rows.set(id, payload);
      keys.set(opt, rows);
      return ok(1);
    }
    if (cmd === "EVAL") return ok(6);
    throw new Error("Unexpected command");
  });
}

test("Vercel keeps session and project data isolated by verified Firebase UID", async (t) => {
  storage(t);
  assert.throws(db, /SQLite/);
  t.mock.method(tokenVerifier(projectId), "verifyIdToken", async (uid) => {
    const now = Math.floor(Date.now() / 1000);
    return {
      uid, sub: uid, aud: projectId, iss: "https://securetoken.google.com/" + projectId,
      email: uid + "@example.com", email_verified: true, auth_time: now, exp: now + 3600,
      firebase: { sign_in_provider: "google.com" },
    };
  });
  const login = async (idToken) => {
    const r = await call(account, { action: "firebase", idToken });
    assert.equal(r.status, 200);
    const cookie = r.headers.get("set-cookie");
    assert.match(cookie, /HttpOnly.*Secure/);
    return cookie.split(";")[0];
  };
  const a = await login("alice");
  const b = await login("bob");
  assert.equal((await (await call(account, null, a)).json()).user.id, "alice");
  const entry = { id: crypto.randomUUID(), result: sample, draft: makeDraft(sample.analysis),
    local: false, demo: true, name: "Test" };
  const create = { action: "create", entry };
  const update = { action: "update", entry };
  const remove = { action: "delete", id: entry.id };
  assert.equal((await call(projects, create, a)).status, 200);
  assert.equal((await call(projects, create, a)).status, 409);
  assert.equal((await call(projects, null, b)).status, 401);
  assert.deepEqual((await (await call(projects, null, b, "bob")).json()).entries, []);
  assert.equal((await call(projects, update, b, "bob")).status, 409);
  assert.equal((await call(projects, remove, b, "bob")).status, 404);
  entry.name = "Edited";
  assert.equal((await call(projects, update, a)).status, 200);
  await call(account, { action: "signout" }, a);
  assert.equal((await call(projects, null, a)).status, 401);
  const again = await login("alice");
  assert.equal((await (await call(projects, null, again)).json()).entries[0].name, "Edited");
  assert.equal((await call(projects, remove, again)).status, 200);
  assert.equal((await call(projects, update, again)).status, 409);
});
test("Gemini quota stops a sixth request before sending the client text", async (t) => {
  storage(t);
  const response = await call(analyze, { request: sample.originalRequest });
  assert.equal(response.status, 429);
});
test("A storage outage leaves guest access open and never falls back to SQLite", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.error());
  assert.equal((await call(account)).status, 200);
  assert.equal((await call(projects, null, "br_session=" + "a".repeat(64))).status, 503);
  assert.equal((await call(analyze, { request: sample.originalRequest })).status, 503);
});
