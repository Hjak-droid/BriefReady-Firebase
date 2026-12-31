import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { checkSetup, exchangeSession } from "../app/authChecks.ts";

const config = {
  apiKey: "test-only",
  authDomain: "demo-test.firebaseapp.com",
  projectId: "demo-test",
  appId: "1:123:web:abc",
};
test("Setup checker distinguishes a wrong project from an unauthorized host", async (t) => {
  let data = { projectId: "other-project", authorizedDomains: ["localhost"] };
  t.mock.method(globalThis, "fetch", async () => Response.json(data));
  assert.match(await checkSetup(config, "localhost"), /setup\/project/);
  data = { projectId: "demo-test", authorizedDomains: ["example.com"] };
  assert.match(await checkSetup(config, "localhost"), /setup\/domain/);
  data = { projectId: "123", authorizedDomains: ["localhost"] };
  assert.match(await checkSetup(config, "localhost"), /accepted/);
});
test("No sign-in success when cookies are missing or belong to another account", async () => {
  for (const current of [null, { id: "different" }]) {
    await assert.rejects(
      exchangeSession("test-token", async (body) => ({
        user: body ? { id: "expected" } : current,
      })),
      /session\/cookie/,
    );
  }
});
const hooks = registerHooks({
  resolve(s, c, next) {
    if (s === "firebase/app" || s === "firebase/auth")
      return { url: "test:" + s, shortCircuit: true };
    return next(s, c);
  },
  load(url, ctx, next) {
    if (!url.startsWith("test:firebase/")) return next(url, ctx);
    return {
      format: "module",
      shortCircuit: true,
      source: `
  export const getApps=()=>[], initializeApp=()=>({}), initializeAuth=()=>({currentUser:{}}),
  inMemoryPersistence={}, browserPopupRedirectResolver={}, GoogleAuthProvider=class {},
  createUserWithEmailAndPassword=()=>{}, signInWithEmailAndPassword=()=>{},
  sendEmailVerification=()=>{}, sendPasswordResetEmail=()=>{}, updateProfile=()=>{},
  getIdToken=async (_,force)=>{globalThis.flow.events.push(force?"refresh":"token");return "test-token"},
  signOut=async()=>{globalThis.flow.events.push("cleanup");throw new Error("fake cleanup error")},
  signInWithPopup=async()=>{globalThis.flow.events.push("popup");if(globalThis.flow.fail)throw Object.assign(new Error("private error detail"),{code:"auth/unauthorized-domain"});return {user:{emailVerified:true}}};
  `,
    };
  },
});
const { authenticate } = await import("../app/firebaseClient.ts");
hooks.deregister();
test.afterEach(() => {
  delete globalThis.flow;
});
test("Google login confirms the server cookie before Firebase cleanup and survives cleanup errors", async () => {
  globalThis.flow = { events: [] };
  const result = await authenticate(
    config,
    "google",
    new FormData(),
    async (token) =>
      exchangeSession(token, async (body) => {
        globalThis.flow.events.push(body ? "POST" : "GET");
        return { user: { id: "verified" } };
      }),
  );
  assert.equal(result.profile.user.id, "verified");
  assert.deepEqual(globalThis.flow.events, [
    "popup",
    "token",
    "POST",
    "GET",
    "cleanup",
  ]);
});
test("Firebase popup failures display the code without leaking provider details", async () => {
  globalThis.flow = { events: [], fail: true };
  await assert.rejects(
    authenticate(config, "google", new FormData(), async () => assert.fail()),
    (err) => {
      assert.match(err.message, /auth\/unauthorized-domain/);
      assert.doesNotMatch(err.message, /private error detail/);
      return true;
    },
  );
});
