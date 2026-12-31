import test from "node:test";
import assert from "node:assert/strict";
import {
  requestSchema,
  validateResult,
  makeDraft,
  sample,
  exportBrief,
  exportQuestions,
} from "../app/brief.ts";

test("input validation preserves whitespace and enforces limits", () => {
  const input = "   " + sample.originalRequest + "\n";
  assert.equal(requestSchema.parse(input), input);
  for (const s of [" ", "hello", "x".repeat(5001), null])
    assert.equal(requestSchema.safeParse(s).success, false);
});
test("rejects altered quotes and blank evidence", () => {
  for (const group of ["confirmed", "unclear"]) {
    for (const evidence of [" ", "Modern", "launch in June"]) {
      const raw = structuredClone(sample.analysis);
      raw[group][0].evidence = evidence;
      assert.throws(() => validateResult(sample.originalRequest, raw));
    }
  }
});
test("only explicit work becomes a task", () => {
  const draft = makeDraft(sample.analysis);
  assert.equal(draft.tasks.length, 3);
  assert.ok(!draft.tasks.some((t) => t.text.includes("photos")));
  assert.match(draft.body, /Required pages — To be confirmed/);
  assert.equal(
    makeDraft({ ...sample.analysis, confirmed: [] }).tasks.length,
    0,
  );
});
test("edited text and completion state are exported", () => {
  const draft = makeDraft(sample.analysis);
  draft.body = "New scope";
  draft.tasks[0] = { text: "Edited work", done: true };
  assert.match(exportBrief(draft), /^New scope[\s\S]*\[x\] Edited work/);
  draft.questions[0].text = "What is the scope?";
  assert.match(exportQuestions(draft), /^1\. What is the scope\?/);
});
test("priority ordering and five-question cap", () => {
  const raw = structuredClone(sample.analysis);
  raw.questions.unshift({ text: "Optional?", priority: "Low" });
  const { analysis } = validateResult(sample.originalRequest, raw);
  assert.equal(analysis.questions.length, 5);
  assert.equal(analysis.questions[0].priority, "High");
});
