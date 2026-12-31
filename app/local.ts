import type { Analysis } from "./brief";

// Retain exact source spans. Normalize dates only when comparing them.
const months =
  "January|February|March|April|May|June|July|August|September|October|November|December";
const dateValue = new RegExp(
  String.raw`\b(?:\d{1,2}\s+(?:${months})(?:\s+\d{4})?|(?:${months})\s+\d{1,2}(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}|\d+\s+(?:business\s+)?(?:days?|weeks?|months?))\b`,
  "gi",
);
type Timing = { key: string; value: string; evidence: string };
function dateKey(value: string) {
  const parts = value.toLowerCase().replace(/,/g, "").split(/\s+/);
  if (/^[a-z]/.test(parts[0])) [parts[0], parts[1]] = [parts[1], parts[0]];
  return parts.join(" ").replace(/^0(?=\d )/, "");
}
function readTiming(clause: string) {
  const marker =
    /\b(?:by|within|before|deadline|due|launch|deliver|finish)\b/i.exec(clause);
  if (!marker) return;
  const matches = Array.from(clause.matchAll(dateValue)).filter(
    (m) => m.index! > marker.index,
  );
  if (!matches.length) return;
  const prefix = clause.slice(0, matches[0].index);
  const milestone = /\b(?:supply|provide|send|share)\b/i.test(prefix)
    ? "content handoff"
    : prefix
        .match(
          /\b(?:launch|design|draft|prototype|review|testing|beta|release)\b/i,
        )?.[0]
        .toLowerCase() || "delivery";
  const qualifier = prefix.match(/\b(?:by|within|before|on|due)\s*$/i);
  const start = qualifier?.index ?? matches[0].index!;
  const last = matches[matches.length - 1];
  const evidence = clause.slice(start, last.index! + last[0].length);
  const timings = matches.map((m) => ({
    key: dateKey(m[0]),
    value: m[0],
    evidence: matches.length === 1 ? evidence : m[0],
  }));
  // Never join non-adjacent snippets. Each evidence string must exist verbatim.
  const before = clause.slice(0, start).trim();
  const after = clause
    .slice(last.index! + last[0].length)
    .replace(/^[,. ]+/, "")
    .trim();
  return { milestone, timings, remaining: before || after };
}

// A conservative English-only alternative for the hosted demonstration.
// Keep literal quotes and ask for review when an assertion is conditional.
export function localAnalysis(source: string): Analysis {
  const a: Analysis = {
    confirmed: [],
    unclear: [],
    missing: [],
    questions: [],
  };
  const addQ = (text: string, priority: "High" | "Medium" = "High") => {
    if (!a.questions.some((q) => q.text === text))
      a.questions.push({ text, priority });
  };
  const vague =
    /\b(?:as soon as possible|asap|quickly|soon|modern|simple|fast|professional|easy|user[- ]friendly|beautiful|scalable|attractive|intuitive|cheap|affordable|best|next week|next month)\b/gi;
  const clauses = source
    .split(
      /(?<=[.!?])\s+|[;\n]+|,?\s+but\s+|(?:,\s*|\s+and\s+|\s+)(?=(?:no\s+(?!later\b)|without\b|excluding\b|do not include\b|don[’']t include\b))|,?\s+and\s+(?=(?:launch|review|design|delivery|release)\s+(?:by|on|due)\b)|,?\s+and\s+(?=(?:we|i|they|the client)\s+(?:will|can|need|want|provide|supply|do|don))/i,
    )
    .map((x) => x.trim())
    .filter(Boolean);
  const deadlines = new Map<string, Map<string, Timing>>();
  let conditionalContent = false;
  let date = false,
    content = false,
    approval = false,
    pages = false,
    style = false,
    web = false;
  for (const clause of clauses) {
    let s = clause;
    const offer = s.match(
      /\b(?:we|i|they|the client|our team)\s+(?:can|could|may|might|will|would)\s+(?:provide|supply|send|share|write|prepare|deliver)\b/i,
    );
    const conditional =
      /\b(?:if|unless|provided that|subject to|depending on)\b/i.test(s);
    if (
      offer &&
      (conditional || /\b(?:can|could|may|might|would)\b/i.test(offer[0]))
    ) {
      const assets = s.match(
        /\b(?:photos?|copy|content|text|images?|assets?|videos?|logo)\b/i,
      )?.[0];
      conditionalContent ||= !!assets;
      a.unclear.push({
        text:
          "Confirm who will supply " +
          (assets ? "the " + assets : "the requested material") +
          ".",
        evidence: s,
      });
      addQ(
        assets
          ? "Who will provide the " + assets + ", and when?"
          : "Can you confirm this responsibility — “" + s + "”?",
      );
      continue;
    }
    const withoutDates = s.replace(dateValue, "");
    const uncertain =
      conditional ||
      /\b(?:might|maybe|optional|perhaps|possibly|if possible|consider|undecided|unsure|tbd|could|may(?!\s+\d)|would be nice|either)\b/i.test(
        withoutDates,
      ) ||
      s.endsWith("?");
    const exclusion =
      /\b(?:no|never|without|not|exclude|excluding|don[’']t|can[’']t|cannot|mustn[’']t|doesn[’']t|won['’]t|isn['’]t|avoid)\b/i.test(
        s,
      );
    if (
      /\b(?:not sure|not decided|not certain|not finalized|no idea)\b/i.test(s)
    ) {
      a.unclear.push({ text: "A decision is still open.", evidence: s });
      addQ("Can you clarify this point — “" + s + "”?");
      continue;
    }
    if (exclusion && !uncertain) {
      a.confirmed.push({ kind: "Constraint", text: s, evidence: s });
      continue;
    }
    const words = Array.from(s.matchAll(vague), (m) => m[0]);
    for (const word of words) {
      const timing = /asap|quickly|soon|next /i.test(word);
      style ||= !timing;
      if (!a.unclear.some((i) => i.evidence === word))
        a.unclear.push({
          text: timing
            ? "The timing needs an exact date."
            : "Define what “" + word + "” means for this project.",
          evidence: word,
        });
    }
    if (uncertain) {
      if (!words.length) {
        a.unclear.push({
          text: "Confirm whether this is in scope.",
          evidence: s,
        });
        addQ("Should we include this in the agreed scope — “" + s + "”?");
      }
      continue;
    }
    // Keep the date out of task text so a later conflict cannot leak into the checklist.
    const when = readTiming(s);
    if (when) {
      const group = deadlines.get(when.milestone) ?? new Map<string, Timing>();
      for (const t of when.timings) if (!group.has(t.key)) group.set(t.key, t);
      deadlines.set(when.milestone, group);
      date ||= ["launch", "delivery", "release"].includes(when.milestone);
      s = when.remaining;
    }
    const artifact = s.match(
      /\b(?:(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ]page\s+)?(?:(?:e-?commerce|bakery|portfolio|business|company|restaurant|mobile|web|android|ios)\s+)?(?:website|web site|site|app|application|landing page|logo|online store|dashboard|brochure|poster|flyer|report|presentation)\b/i,
    )?.[0];
    const ask =
      /\b(?:build|create|make|design|redesign|develop|need|want|require|deliver|looking for|launch|prepare)\b/i.test(
        s,
      );
    const responsibility =
      /\b(?:i|we|you|client|team|they|designer|developer)\b.*?\b(?:provide|supply|write|send|prepare|handle|deliver|share)\b/i.test(
        s,
      );
    const deadline =
      !when &&
      /\b(?:deadline|due|launch|deliver|by|within|before|finish)\b.*\b(?:\d{1,4}|january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(
        s,
      );
    const acceptance =
      /\b(?:acceptance criteria|approved when|complete when|done when|sign off when)\b/i.test(
        s,
      );
    const count =
      /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ](?:pages?|screens?)\b/i.test(
        s,
      );
    const feature =
      /\b(?:users?|customers?|visitors?|admins?|buyers?)\s+(?:must|should|can|need to)|\b(?:include|add|allow|support|enable|must have|requires?)\b/i.test(
        s,
      );
    if (
      artifact &&
      ask &&
      !responsibility &&
      !/\b(?:already have|existing|have a|had a)\b/i.test(s)
    ) {
      web ||= /site|app|page|store/i.test(artifact);
      a.confirmed.push({
        kind: "Deliverable",
        text: artifact[0].toUpperCase() + artifact.slice(1),
        evidence: s,
      });
      // A feature after “with” can be explicit even when the style is vague.
      const featureName = s
        .match(/\bwith\s+(?:an?\s+)?([^.!?]+?)(?:[.!?]|$)/i)?.[1]
        ?.trim();
      if (
        featureName &&
        !vague.test(featureName) &&
        !/\b(?:or|budget|deadline|pages?|screens?|approval|cost|price|limit|maximum|minimum)\b/i.test(
          featureName,
        ) &&
        /\b(?:form|login|sign[- ]?in|sign[- ]?up|search|booking|checkout|cart|gallery|chat|payments?|dashboard|calendar|registration|notifications?|filter|map|tracking|reviews?|upload|authentication)\b/i.test(
          featureName,
        )
      ) {
        a.confirmed.push({
          kind: "Feature",
          text: featureName[0].toUpperCase() + featureName.slice(1),
          evidence: featureName,
        });
      }
      vague.lastIndex = 0;
      const named = s.match(
        /(?:page|site|website|screens?)\s*(?:with|:|including)\s+([^.!?]+)(?:[.!?]|$)/i,
      )?.[1];
      if (
        named &&
        count &&
        !vague.test(named) &&
        !a.confirmed.some(
          (i) => i.kind === "Feature" && i.evidence === featureName,
        )
      ) {
        a.confirmed.push({
          kind: "Constraint",
          text: "Included in scope — " + named,
          evidence: named,
        });
      }
      vague.lastIndex = 0;
    }
    if (!words.length) {
      let kind: Analysis["confirmed"][number]["kind"] | undefined;
      if (acceptance) kind = "Acceptance";
      else if (responsibility) kind = "Responsibility";
      else if (deadline) kind = "Deadline";
      else if (feature) kind = "Feature";
      else if (
        (count && (!artifact || /:/.test(s))) ||
        /\b(?:budget|limited to|must use|maximum)\b/i.test(s)
      )
        kind = "Constraint";
      if (kind) a.confirmed.push({ kind, text: s, evidence: s });
      date ||= deadline && !!kind;
      content ||=
        responsibility &&
        /copy|content|text|photos?|images?|assets?|videos?/i.test(s);
      approval ||= acceptance;
    }
    pages ||= count && (!words.length || !!artifact?.match(/[- ]page/i));
  }
  // Compare dates for the same milestone only. Two different milestones may be intentional.
  for (const [milestone, group] of deadlines) {
    const options = [...group.values()];
    if (options.length === 1) {
      const t = options[0];
      a.confirmed.push({
        kind: "Deadline",
        text:
          milestone[0].toUpperCase() + milestone.slice(1) + " — " + t.evidence,
        evidence: t.evidence,
      });
    } else {
      for (const t of options)
        a.unclear.push({
          text: "Conflicting " + milestone + " date — " + t.value,
          evidence: t.evidence,
        });
      a.questions.unshift({
        priority: "High",
        text:
          "Which " +
          milestone +
          " date should we use — " +
          options.map((t) => t.value).join(" or ") +
          "?",
      });
    }
  }
  function missing(
    topic: string,
    q: string,
    priority: "High" | "Medium" = "High",
  ) {
    a.missing.push(topic);
    addQ(q, priority);
  }
  if (!a.confirmed.some((i) => ["Feature", "Deliverable"].includes(i.kind)))
    missing(
      "Project scope",
      "What should we deliver and what should people be able to do?",
    );
  if (web && !pages)
    missing("Pages or screens", "Which pages or screens should be included?");
  if (!date) {
    if (!a.unclear.some((i) => i.text.includes("timing")))
      a.missing.push("Delivery date");
    addQ("What exact delivery date should we plan for?");
  }
  if (web && !content && !conditionalContent)
    missing(
      "Content ownership",
      "Who will provide the copy, photos and other assets?",
      "Medium",
    );
  if (style)
    addQ(
      "Can you give a reference or measurable target for " +
        a.unclear
          .filter((i) => i.text.startsWith("Define"))
          .map((i) => "“" + i.evidence + "”")
          .join(" and ") +
        "?",
      "Medium",
    );
  if (!approval)
    missing(
      "Approval criteria",
      "What should we check together before you approve the work?",
      "Medium",
    );
  return a;
}
