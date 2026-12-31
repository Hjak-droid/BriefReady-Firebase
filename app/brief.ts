import { z } from "zod";

export const storageKey = "briefready-analysis-v2";
export const maxLength = 5000;
export const inputError =
  "Enter a project request between 20 and 5,000 characters.";
export const requestSchema = z
  .string()
  .max(maxLength)
  .refine((s) => s.trim().length >= 20);

const finding = z.object({ text: z.string(), evidence: z.string() }).strict();
export const analysisSchema = z
  .object({
    confirmed: z.array(
      finding.extend({
        kind: z.enum([
          "Deliverable",
          "Feature",
          "Constraint",
          "Deadline",
          "Responsibility",
          "Acceptance",
        ]),
      }),
    ),
    unclear: z.array(finding),
    missing: z.array(z.string()),
    questions: z.array(
      z
        .object({
          priority: z.enum(["High", "Medium", "Low"]),
          text: z.string(),
        })
        .strict(),
    ),
  })
  .strict();

export type Analysis = z.infer<typeof analysisSchema>;
export type Result = { originalRequest: string; analysis: Analysis };

// A matching quote establishes provenance. A person still reviews its meaning.
export function validateResult(originalRequest: string, raw: unknown): Result {
  requestSchema.parse(originalRequest);
  const analysis = analysisSchema.parse(raw);
  for (const item of [...analysis.confirmed, ...analysis.unclear]) {
    if (
      !item.text.trim() ||
      !item.evidence.trim() ||
      !originalRequest.includes(item.evidence)
    ) {
      throw new Error("Unverified evidence");
    }
  }
  if (
    analysis.missing.some((x) => !x.trim()) ||
    analysis.questions.some((x) => !x.text.trim())
  ) {
    throw new Error("Empty decision or question");
  }
  const rank = { High: 0, Medium: 1, Low: 2 };
  analysis.questions.sort((a, b) => rank[a.priority] - rank[b.priority]);
  analysis.questions = analysis.questions.slice(0, 5);
  return { originalRequest, analysis };
}

export const sample = validateResult(
  "We need a modern website for our bakery. Customers should be able to browse the menu and place pickup orders. We’ll provide the photos. Can we launch ASAP?",
  {
    confirmed: [
      {
        kind: "Deliverable",
        text: "Build a website for the bakery.",
        evidence: "a modern website for our bakery",
      },
      {
        kind: "Feature",
        text: "Let customers browse the menu.",
        evidence: "Customers should be able to browse the menu",
      },
      {
        kind: "Feature",
        text: "Let customers place pickup orders.",
        evidence: "place pickup orders",
      },
      {
        kind: "Responsibility",
        text: "The client will supply the photos.",
        evidence: "We’ll provide the photos.",
      },
    ],
    unclear: [
      { text: "The visual style needs a reference.", evidence: "modern" },
      { text: "The launch date is undecided.", evidence: "ASAP" },
    ],
    missing: [
      "Required pages",
      "How the bakery receives pickup orders",
      "Approval criteria",
    ],
    questions: [
      { priority: "High", text: "Which pages should the website include?" },
      {
        priority: "High",
        text: "How should your team receive and confirm pickup orders?",
      },
      { priority: "High", text: "What launch date are you aiming for?" },
      {
        priority: "Medium",
        text: "Can you share an example of a website that feels modern to you?",
      },
      {
        priority: "Medium",
        text: "What needs to work for you to approve the site for launch?",
      },
    ],
  },
);

export const draftSchema = z.object({
  body: z.string(),
  tasks: z.array(z.object({ text: z.string(), done: z.boolean() })),
  questions: analysisSchema.shape.questions,
});
export type Draft = z.infer<typeof draftSchema>;

export function makeDraft(a: Analysis): Draft {
  const pending = [...a.unclear.map((i) => i.text), ...a.missing];
  return {
    body: [
      "PROJECT BRIEF",
      "",
      "Confirmed requirements",
      ...(a.confirmed.length
        ? a.confirmed.map((i) => "- " + i.kind + ": " + i.text)
        : ["To be confirmed"]),
      "",
      "Open decisions",
      ...(pending.length
        ? pending.map((s) => "- " + s + " — To be confirmed")
        : ["None identified"]),
    ].join("\n"),
    tasks: a.confirmed
      .filter((i) => i.kind === "Deliverable" || i.kind === "Feature")
      .map((i) => ({ text: i.text, done: false })),
    questions: a.questions.map((q) => ({ ...q })),
  };
}

export function exportBrief(draft: Draft) {
  const tasks = draft.tasks
    .filter((t) => t.text.trim())
    .map((t) => (t.done ? "[x] " : "[ ] ") + t.text);
  return [
    draft.body.trim(),
    "",
    "Deliverables checklist",
    ...(!tasks.length ? ["To be confirmed"] : tasks),
  ].join("\n");
}

export function exportQuestions(draft: Draft) {
  return draft.questions
    .filter((q) => q.text.trim())
    .map((q, index) => index + 1 + ". " + q.text.trim())
    .join("\n");
}
