delete process.env.VERCEL;
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sample, makeDraft } from "../app/brief.ts";

const temp = mkdtempSync(join(tmpdir(), "briefready-test-"));
process.env.BRIEFREADY_DATA_DIR = temp;
process.env.BRIEFREADY_AUTH = "local";
const hooks = registerHooks({
  resolve(s, c, next) {
    return next(
      [
        "../database",
        "../cloud",
        "./cloud",
        "../firebaseAuth",
        "../common",
        "../../brief",
        "../projectDB",
        "./database",
        "./historyStore",
        "./brief",
      ].includes(s)
        ? s + ".ts"
        : s,
      c,
    );
  },
});
const account = await import("../app/api/account/route.ts");
const projects = await import("../app/api/projects/route.ts");
const { db } = await import("../app/api/database.ts");
const client = await import("../app/projects.ts");
hooks.deregister();
test.after(() => {
  db().close();
  rmSync(temp, { recursive: true, force: true });
});
const password = crypto.randomUUID();
const alice = {
  action: "signup",
  name: "Alice",
  email: "alice@example.com",
  password,
};
function call(route, body, session = {}, suffix = "", headers = {}) {
  return route[body ? "POST" : "GET"](
    new Request(
      "http://localhost/api/" +
        (route === account ? "account" : "projects") +
        suffix,
      {
        method: body ? "POST" : "GET",
        headers: {
          "Content-Type": "application/json",
          "x-briefready": "1",
          cookie: session.cookie || "",
          "x-br-account": session.id || "",
          ...headers,
        },
        body: body ? JSON.stringify(body) : undefined,
      },
    ),
  );
}
async function authenticate(data) {
  const res = await call(account, data);
  assert.equal(res.status, 200);
  const cookie = res.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/);
  const { user } = await res.json();
  assert.deepEqual(Object.keys(user).sort(), ["email", "id", "name"]);
  return { cookie: cookie.split(";")[0], id: user.id };
}
test("Signup, account isolation, logout and sign-in preserve only the owner's edits", async () => {
  const a = await authenticate(alice);
  assert.equal((await call(account, alice)).status, 409);
  assert.equal(
    (
      await call(account, {
        ...alice,
        action: "signin",
        password: crypto.randomUUID(),
      })
    ).status,
    401,
  );
  const id = crypto.randomUUID();
  const entry = {
    id,
    name: "Bakery",
    result: sample,
    draft: makeDraft(sample.analysis),
    local: false,
    demo: true,
  };
  assert.equal(
    (await call(projects, { action: "create", entry }, a)).status,
    200,
  );
  entry.favorite = true;
  entry.draft.tasks[0].done = true;
  assert.equal(
    (await call(projects, { action: "update", entry }, a)).status,
    200,
  );
  const b = await authenticate({
    ...alice,
    name: "Bob",
    email: "bob@example.com",
  });
  assert.equal((await call(projects, null, { ...b, id: a.id })).status, 401);
  assert.deepEqual((await (await call(projects, null, b)).json()).entries, []);
  assert.equal((await call(projects, null, b, "?id=" + id)).status, 404);
  assert.equal(
    (await call(projects, { action: "update", entry }, b)).status,
    409,
  );
  assert.equal((await call(projects, { action: "delete", id }, b)).status, 404);
  assert.equal((await call(account, { action: "signout" }, a)).status, 200);
  assert.equal((await (await call(account, null, a)).json()).user, null);
  assert.equal((await call(projects, null, a)).status, 401);
  const back = await authenticate({
    ...alice,
    action: "signin",
    email: alice.email.toUpperCase(),
  });
  assert.equal(back.id, a.id);
  const saved = (await (await call(projects, null, back)).json()).entries[0];
  assert.equal(saved.favorite, true);
  assert.equal(saved.draft.tasks[0].done, true);
  assert.equal(
    (await call(projects, { action: "delete", id }, back)).status,
    200,
  );
  assert.equal((await call(projects, null, back, "?id=" + id)).status, 404);
});
test("Account endpoints reject cross-origin writes, short passwords and anonymous project reads", async () => {
  assert.equal(
    (await call(account, alice, {}, "", { origin: "https://other.example" }))
      .status,
    400,
  );
  assert.equal(
    (await call(account, { ...alice, password: "short" })).status,
    400,
  );
  assert.equal((await call(projects)).status, 401);
});
test("Rapid edits from the browser client keep the latest draft across a history refresh", async (t) => {
  const { cookie, id: owner } = await authenticate({
    ...alice,
    email: "casey@example.com",
  });
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (path, init) => {
    const req = new Request(new URL(path, "http://localhost"), {
      ...init,
      headers: { ...init.headers, cookie, origin: "http://localhost" },
    });
    if (req.method === "POST") writes++;
    return projects[req.method](req);
  });
  const id = crypto.randomUUID();
  const entry = {
    id,
    name: "Project",
    result: sample,
    draft: makeDraft(sample.analysis),
    local: false,
    demo: true,
  };
  await client.storeEntry(entry, owner, true);
  const edits = Array.from({ length: 30 }, (_, i) =>
    client.storeEntry({ ...entry, name: "Update " + i }, owner),
  );
  const history = await client.projects(owner);
  await Promise.all(edits);
  assert.equal(history[0].name, "Update 29");
  assert.equal(writes, 2);
  assert.equal((await client.openEntry(id, owner)).name, "Update 29");
  await client.discard(id, owner);
  assert.deepEqual(await client.projects(owner), []);
});
