import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { makeDraft, sample, validateResult } from "../app/brief.ts";
import { localAnalysis } from "../app/local.ts";

const hooks = registerHooks({
  resolve(name, ctx, next) {
    return next(name === "./brief" ? "./brief.ts" : name, ctx);
  },
});
const { templates, getTemplate } = await import("../app/templates.ts");
const { readRequest, briefText } = await import("../app/textFiles.ts");
hooks.deregister();

test("Homepage examples load the right messages, photos and valid analyses", () => {
  assert.equal(getTemplate(null), "");
  assert.equal(getTemplate("unknown"), "");
  assert.equal(new Set(templates.map((t) => t.id)).size, 3);
  for (const { id, request } of templates) {
    assert.equal(getTemplate(id), request);
    const bytes = readFileSync(
      new URL("../public/briefready/" + id + ".webp", import.meta.url),
    );
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
    const data = validateResult(request, localAnalysis(request));
    assert.ok(makeDraft(data.analysis).tasks.length > 0);
  }
});
test("Text import preserves Unicode, whitespace and paragraph breaks", async () => {
  const text = "  Build a website.\r\nBudget ₹5,000.\r\nनमस्ते!  ";
  assert.equal(
    await readRequest(new File([text], "brief.TXT")),
    text.replaceAll("\r\n", "\n"),
  );
});
test("Import rejects empty, oversized, binary, invalid UTF-8 and non-text files", async () => {
  for (const file of [
    new File(["  "], "blank.txt"),
    new File(["x".repeat(5001)], "long.txt"),
    new File(["abc\0def"], "binary.txt"),
    new File([Uint8Array.of(255)], "invalid.txt"),
    new File(["content"], "wrong.pdf"),
  ]) {
    await assert.rejects(readRequest(file));
  }
});
test("Text downloads include the latest changes, questions and completion status", () => {
  const draft = makeDraft(sample.analysis);
  draft.body = "Updated bakery brief";
  draft.tasks[0].done = true;
  draft.questions = [{ text: "Confirm the launch date?", priority: "High" }];
  const output = briefText(draft, true);
  assert.match(output, /Sample for review/);
  assert.match(output, /Updated bakery brief/);
  assert.ok(output.includes("[x] " + draft.tasks[0].text));
  assert.ok(output.includes("1. Confirm the launch date?"));
  assert.ok(!output.includes(sample.originalRequest));
});
