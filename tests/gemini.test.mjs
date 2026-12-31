delete process.env.VERCEL;
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { sample } from "../app/brief.ts";

// Resolve the same extensionless TS import Next.js resolves for this route.
const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(
      ["../../brief", "../cloud"].includes(specifier) ? specifier + ".ts" : specifier,
      context,
    );
  },
});
const { POST } = await import("../app/api/analyze/route.ts");
hooks.deregister();

function submit(request = sample.originalRequest) {
  return POST(
    new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ request }),
    }),
  );
}

function answer(value, finishReason = "STOP") {
  return Response.json({
    candidates: [
      {
        finishReason,
        content: {
          parts: [
            { thought: true, text: "ignored" },
            { text: JSON.stringify(value) },
          ],
        },
      },
    ],
  });
}

test.beforeEach(() => {
  process.env.GEMINI_API_KEY = "fake-local-test";
  delete process.env.GEMINI_MODEL;
});

test("Gemini receives structured output settings and returns the existing UI contract", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async () =>
    answer(sample.analysis),
  );
  const result = await submit();
  assert.deepEqual(await result.json(), sample);
  const [url, config] = mock.mock.calls[0].arguments;
  assert.equal(
    url,
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent",
  );
  assert.equal(config.headers["x-goog-api-key"], "fake-local-test");
  const body = JSON.parse(config.body);
  assert.equal(body.contents[0].parts[0].text, sample.originalRequest);
  assert.equal(body.generationConfig.responseMimeType, "application/json");
  assert.deepEqual(body.generationConfig.responseJsonSchema.required, [
    "confirmed",
    "unclear",
    "missing",
    "questions",
  ]);
});

test("invalid input and missing keys stop before the network call", async (t) => {
  const stub = t.mock.method(globalThis, "fetch", async () => Response.error());
  delete process.env.GEMINI_API_KEY;
  assert.equal((await submit("short")).status, 400);
  assert.equal((await submit()).status, 503);
  assert.equal(stub.mock.callCount(), 0);
});

test("invented quotes and incomplete responses are rejected", async (t) => {
  const bad = structuredClone(sample.analysis);
  bad.unclear[0].evidence = "invented evidence";
  const stub = t.mock.method(globalThis, "fetch", async () => answer(bad));
  assert.equal((await submit()).status, 502);
  stub.mock.mockImplementation(async () =>
    answer(sample.analysis, "MAX_TOKENS"),
  );
  assert.equal((await submit()).status, 502);
});

test("quota errors are useful without exposing provider details", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("provider details", { status: 429 }),
  );
  const res = await submit();
  assert.equal(res.status, 429);
  const { error } = await res.json();
  assert.match(error, /quota/);
  assert.doesNotMatch(error, /provider details/);
});
