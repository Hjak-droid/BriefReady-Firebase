import test from "node:test";
import assert from "node:assert/strict";
import { localAnalysis } from "../app/local.ts";
import { makeDraft, validateResult } from "../app/brief.ts";

function analyze(text) {
  const { analysis } = validateResult(text, localAnalysis(text));
  const draft = makeDraft(analysis);
  return {
    ...analysis,
    tasks: draft.tasks.map((i) => i.text),
    body: draft.body,
  };
}
test("Requested work survives a payment exclusion in the same sentence", () => {
  const a = analyze(
    "Build a website with a contact form and no online payments.",
  );
  assert.deepEqual(a.tasks, ["Website", "Contact form"]);
  assert.ok(
    a.confirmed.some(
      (i) =>
        i.kind === "Constraint" && i.evidence.includes("no online payments"),
    ),
  );
  assert.ok(!a.missing.includes("Project scope"));
});
test("A subjective adjective does not erase a concrete feature or date", () => {
  const a = analyze(
    "We need a simple website with a contact form by 15 March 2027.",
  );
  assert.deepEqual(a.tasks, ["Website", "Contact form"]);
  assert.ok(a.unclear.some((i) => i.evidence === "simple"));
  assert.ok(
    a.confirmed.some(
      (i) => i.kind === "Deadline" && i.text.includes("15 March 2027"),
    ),
  );
  assert.ok(!a.missing.includes("Delivery date"));
  assert.ok(!a.questions.some((q) => q.text.includes("delivery date")));
});
test("Conflicting launch dates remain open with both exact phrases available", () => {
  const a = analyze(
    "Build a website. Launch by 10 April 2027. Launch by 20 April 2027.",
  );
  assert.deepEqual(a.tasks, ["Website"]);
  assert.ok(!a.confirmed.some((i) => /April/.test(i.text)));
  assert.ok(!a.missing.includes("Delivery date"));
  for (const day of [10, 20])
    assert.ok(a.unclear.some((i) => i.evidence.includes(day + " April 2027")));
  assert.match(a.questions[0].text, /10 April 2027.*20 April 2027/);
  assert.equal(a.questions[0].priority, "High");
  assert.match(a.body, /To be confirmed/);
});
test("An offer to supply photos is not a commitment", () => {
  const a = analyze("Build a website. We can provide the photos if needed.");
  assert.ok(!a.confirmed.some((i) => i.kind === "Responsibility"));
  assert.ok(
    a.unclear.some(
      (i) => i.evidence === "We can provide the photos if needed.",
    ),
  );
  assert.ok(
    a.questions.some((q) => q.priority === "High" && /photos/i.test(q.text)),
  );
  assert.ok(!a.missing.includes("Content ownership"));
});
test("A repeated launch date and a separate design milestone remain confirmed", () => {
  const a = analyze(
    "Build a website. Design due by 5 April 2027. Launch by 10 April 2027. Launch by April 10, 2027.",
  );
  assert.equal(a.confirmed.filter((i) => i.kind === "Deadline").length, 2);
  assert.equal(a.unclear.length, 0);
});
test("An explicit photo commitment stays confirmed, negative work stays excluded", () => {
  const a = analyze(
    "Build a website without a contact form. We will supply photos.",
  );
  assert.deepEqual(a.tasks, ["Website"]);
  assert.ok(a.confirmed.some((i) => i.kind === "Responsibility"));
  assert.ok(
    a.confirmed.some(
      (i) =>
        i.kind === "Constraint" && /without a contact form/.test(i.evidence),
    ),
  );
});
test("Two alternatives in one launch clause require a choice", () => {
  const a = analyze(
    "Build a website. Launch by 10 April 2027 or 20 April 2027.",
  );
  assert.ok(!a.confirmed.some((i) => i.kind === "Deadline"));
  assert.match(a.questions[0].text, /10 April 2027.*20 April 2027/);
});
test("A vague website request still yields just the website task", () => {
  const a = analyze("Build a modern website quickly.");
  assert.deepEqual(a.tasks, ["Website"]);
  assert.deepEqual(
    a.unclear.map((i) => i.evidence),
    ["modern", "quickly"],
  );
});
test("Tentative chat stays out of a project with a firm photo commitment", () => {
  const a = analyze(
    "We need a website. Maybe include live chat. We will provide photos.",
  );
  assert.deepEqual(a.tasks, ["Website"]);
  assert.ok(a.unclear.some((i) => i.evidence.includes("live chat")));
  assert.ok(a.confirmed.some((i) => i.kind === "Responsibility"));
});
test("A stated budget and explicit checkout exclusion stay constraints", () => {
  const a = analyze(
    "Build a website. The budget is 20,000 INR. Do not include checkout.",
  );
  assert.deepEqual(a.tasks, ["Website"]);
  assert.equal(a.confirmed.filter((i) => i.kind === "Constraint").length, 2);
});
