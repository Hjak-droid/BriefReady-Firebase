import test from "node:test";
import assert from "node:assert/strict";
import { localAnalysis } from "../app/local.ts";
import { createPdf, needsPrint } from "../app/pdf.ts";
import { makeDraft, sample, validateResult } from "../app/brief.ts";
test("browser mode separates ambiguous words, page list and exclusions", () => {
  const text =
    "Build a modern three-page bakery website with Home, Menu and Contact. We’ll supply the photos. Please launch ASAP. We don’t want online ordering.";
  const { analysis: a } = validateResult(text, localAnalysis(text));
  assert.equal(a.unclear.length, 2);
  assert.ok(a.confirmed.some((i) => i.text.includes("Home, Menu and Contact")));
  assert.ok(a.confirmed.some((i) => i.kind === "Responsibility"));
  assert.deepEqual(
    makeDraft(a).tasks.map((t) => t.text),
    ["Three-page bakery website"],
  );
  assert.ok(
    a.confirmed.some(
      (i) =>
        i.kind === "Constraint" &&
        i.evidence === "We don’t want online ordering.",
    ),
  );
  assert.deepEqual(a.missing, ["Approval criteria"]);
});
test("uncertain ideas do not create tasks", () => {
  const a = localAnalysis("Maybe add payments. We are not sure about login.");
  assert.equal(a.unclear.length, 2);
  assert.equal(makeDraft(a).tasks.length, 0);
});
test("PDF wraps long edits and keeps the input draft unchanged", () => {
  const d = makeDraft(sample.analysis);
  d.body += "\n" + "Very long draft. ".repeat(800);
  const old = structuredClone(d);
  const doc = createPdf(d, true);
  assert.ok(doc.getNumberOfPages() > 1);
  assert.ok(doc.output().startsWith("%PDF"));
  assert.deepEqual(d, old);
});
test("export switches to native print for Devanagari", () => {
  const d = makeDraft(sample.analysis);
  assert.equal(needsPrint(d), false);
  d.body = "परियोजना";
  assert.equal(needsPrint(d), true);
});
