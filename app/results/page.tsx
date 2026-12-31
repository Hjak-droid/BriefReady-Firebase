"use client";

import { openEntry, storeEntry, discard } from "../projects";
import { useAccount, tabKey } from "../account";
import { Export } from "./Export";
import Link from "next/link";
import { useEffect, useRef, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Save,
  Check,
  CircleHelp,
  Copy,
  FileText,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import {
  type Result,
  type Draft,
  draftSchema,
  exportBrief,
  exportQuestions,
  makeDraft,
  sample,
  validateResult,
} from "../brief";

export default function ResultsPage() {
  return (
    <Suspense fallback={<p className="center">Opening your brief…</p>}>
      <Results />
    </Suspense>
  );
}

function Results() {
  const query = useSearchParams();
  const id = query.get("id") || "";
  const demo = query.get("example") === "1";
  const { user, ready } = useAccount();
  if (!ready) return <p className="center">Opening your brief…</p>;
  return (
    <Workspace
      key={(user?.id || "guest") + id + String(demo)}
      example={demo}
      id={id}
    />
  );
}

function Workspace({ example, id }: { example: boolean; id: string }) {
  const [demo, setDemo] = useState(example);
  const [local, setLocal] = useState(false);
  const [title, setTitle] = useState("");
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const { user } = useAccount();
  const owner = user?.id;
  const [favorite, setFavorite] = useState(false);
  const [pending, setPending] = useState(false);
  const changeId = useRef(0);
  useEffect(() => {
    if (!pending || !owner || !id) return;
    function preventLoss(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", preventLoss);
    return () => window.removeEventListener("beforeunload", preventLoss);
  }, [pending, owner, id]);
  const key = tabKey(user) + (example ? "-sample" : "");
  const [result, setResult] = useState<Result>();
  const [draft, setDraft] = useState<Draft>();
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [tab, setTab] = useState("Review");
  const [quote, setQuote] = useState("");
  const highlight = useRef<HTMLElement>(null);
  useEffect(() => {
    if (quote) highlight.current?.scrollIntoView({ block: "nearest" });
  }, [quote]);
  const [clear, setClear] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (id) {
          const entry = await openEntry(id, owner);
          if (!active) return;
          setFavorite(!!entry.favorite);
          setResult(entry.result);
          setDraft(entry.draft);
          setLocal(entry.local);
          setDemo(entry.demo);
          setName(entry.name);
          setTitle(entry.name);
          return;
        }
        const saved = JSON.parse(sessionStorage.getItem(key) || "null");
        setLocal(!!saved?.local);
        if (!saved && !example) {
          setError("This tab has no saved analysis yet.");
          return;
        }
        const data = example
          ? sample
          : validateResult(saved.result.originalRequest, saved.result.analysis);
        setResult(data);
        setName(
          example
            ? "Bakery website"
            : data.originalRequest.trim().split("\n")[0].slice(0, 50),
        );
        const storedDraft = draftSchema.safeParse(saved?.draft);
        setDraft(
          storedDraft.success ? storedDraft.data : makeDraft(data.analysis),
        );
      } catch (e) {
        if (active)
          setError(
            owner && id
              ? "Couldn’t open this project. Check your account and project history."
              : "Couldn’t open this brief. Check this browser’s history and try again.",
          );
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [example, id, key, owner]);

  if (error)
    return (
      <main className="narrow">
        <h1>Open a project brief</h1>
        <p>{error}</p>
        <div className="actions">
          <Link className="button" href="/analyze">
            Analyze a request
          </Link>
          {!demo && (
            <Link className="textlink" href="/results?example=1">
              View sample brief
            </Link>
          )}
        </div>
      </main>
    );
  if (!result || !draft) return <p className="center">Opening your brief…</p>;

  const { originalRequest, analysis } = result;
  const overview = analysis.confirmed
    .filter((item) => item.kind === "Deliverable" || item.kind === "Feature")
    .slice(0, 3)
    .map((item) => item.text)
    .join(" ");
  const start = quote ? originalRequest.indexOf(quote) : -1;
  const { tasks, questions } = draft;
  const groups = [
    {
      label: "Confirmed",
      items: analysis.confirmed,
      tone: "green",
      icon: <Check />,
    },
    {
      label: "Unclear",
      items: analysis.unclear,
      tone: "gold",
      icon: <CircleHelp />,
    },
    {
      label: "Missing",
      items: analysis.missing.map((text) => ({ text, evidence: "" })),
      tone: "red",
      icon: <Minus />,
    },
  ];

  async function update(next: Draft) {
    setDraft(next);
    const version = ++changeId.current;
    try {
      if (id && result) {
        setPending(true);
        await storeEntry(
          {
            id,
            name: title,
            result,
            draft: next,
            local,
            demo,
            favorite,
            updated: Date.now(),
          },
          owner,
        );
      } else
        sessionStorage.setItem(
          key,
          JSON.stringify({ result, local, draft: next }),
        );
      if (version === changeId.current) setWarning("");
    } catch {
      if (version === changeId.current)
        setWarning(
          "Changes could not be saved. Copy your edits before leaving this page.",
        );
    } finally {
      if (version === changeId.current) setPending(false);
    }
  }
  async function persist() {
    if (pending || !draft || !result || !name.trim()) return;
    setPending(true);
    try {
      const current = id || crypto.randomUUID();
      await storeEntry(
        {
          favorite,
          id: current,
          name: name.trim(),
          result,
          draft,
          local,
          demo,
          updated: Date.now(),
        },
        owner,
        !id,
      );
      setTitle(name.trim());
      setSaving(false);
      setWarning("");
      if (!id) {
        sessionStorage.removeItem(key);
        window.location.replace("/results?id=" + current);
      }
    } catch {
      setWarning(
        owner
          ? "Could not save to your account. Check your connection and try again."
          : "Could not save. Check available browser storage and try again.",
      );
    } finally {
      setPending(false);
    }
  }
  async function erase() {
    try {
      if (id) {
        await discard(id, owner);
        window.location.replace("/history");
        return;
      }
      sessionStorage.removeItem(key);
      window.location.replace("/analyze");
    } catch {
      setWarning("Could not remove this project. Please try again.");
    }
  }

  return (
    <main className="wrap results">
      <p className="eyebrow">
        {demo
          ? "Sample brief · No API call"
          : local
            ? "Browser analysis · Check the findings"
            : "Gemini draft · Review before sharing"}
      </p>
      <div className="row">
        <h1>{title || "Your project brief"}</h1>
        <div className="toolrow">
          <button
            className="button secondary small"
            onClick={() => {
              setClear(false);
              setSaving(!saving);
            }}
          >
            <Save size={16} />
            {id ? "Rename" : "Save project"}
          </button>
          <Export draft={draft} demo={demo} />
          <button
            className="textlink"
            onClick={() => {
              setSaving(false);
              setClear(!clear);
            }}
          >
            <Trash2 size={15} />{" "}
            {id ? "Delete project" : demo ? "Reset sample" : "Clear brief"}
          </button>
        </div>
      </div>
      {saving && (
        <form
          className="panel saveForm"
          onSubmit={(e) => {
            e.preventDefault();
            persist();
          }}
        >
          <label htmlFor="name">Project name</label>
          <input
            autoFocus
            id="name"
            value={name}
            maxLength={90}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <p className="muted">
            {owner
              ? "The original request and your edits will be stored in your BriefReady account."
              : "This project will stay in this browser. Avoid saving on shared devices."}
          </p>
          <div className="historyControls">
            <button
              className="button small"
              disabled={pending || !name.trim()}
              type="submit"
            >
              Save to history
            </button>
            <button
              type="button"
              className="textlink"
              onClick={() => setSaving(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {id && (
        <p className="saved">
          <Link className="textlink purple" href="/history">
            Project history
          </Link>{" "}
          ·{" "}
          {pending
            ? "Saving…"
            : warning
              ? "Save failed"
              : owner
                ? "Edits saved to account"
                : "Edits saved in this browser"}
        </p>
      )}
      {clear && (
        <div className="row panel confirm">
          <p>
            {id
              ? "Delete this saved project and its edits?"
              : "Remove the current tab’s draft? Saved copies will stay in history."}
          </p>
          <button className="textlink" onClick={() => setClear(false)}>
            Cancel
          </button>
          <button className="button small" onClick={erase}>
            Remove
          </button>
        </div>
      )}
      <div className="tabs">
        {["Review", "Edit brief", "Questions"].map((t) => (
          <button
            aria-pressed={tab === t}
            key={t}
            onClick={() => {
              setTab(t);
              setQuote("");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {warning && (
        <p className="error" role="alert">
          {warning}
        </p>
      )}
      <div className="workspace">
        <aside className="panel">
          <h2>
            <FileText size={19} /> Original request
          </h2>
          <blockquote>
            {start < 0 ? (
              originalRequest
            ) : (
              <>
                {originalRequest.slice(0, start)}
                <mark ref={highlight}>{quote}</mark>
                {originalRequest.slice(start + quote.length)}
              </>
            )}
          </blockquote>
          <small>
            {tab === "Review"
              ? "Select a quote to highlight it in the request. Check that the finding matches its meaning."
              : id
                ? "Changes save automatically to project history."
                : "Edits stay in this tab until you save the project."}
          </small>
          <div className="summary">
            <h2>Project summary</h2>
            <p>{overview || "To be confirmed"}</p>
          </div>
        </aside>
        <div className="stack" key={tab}>
          {tab === "Review" && (
            <>
              {groups.map((g) => (
                <section className="panel" key={g.label}>
                  <h2>
                    <span className={"status " + g.tone}>{g.icon}</span>
                    {g.label} <small>{g.items.length}</small>
                  </h2>
                  {!g.items.length && <p className="muted">None identified.</p>}
                  {g.items.map((item, index) => (
                    <div className="finding" key={index}>
                      <p>{item.text}</p>
                      {item.evidence ? (
                        <button
                          className="quote"
                          aria-pressed={item.evidence === quote}
                          onClick={() =>
                            setQuote(
                              quote === item.evidence ? "" : item.evidence,
                            )
                          }
                        >
                          “{item.evidence}”
                        </button>
                      ) : (
                        <small>To be confirmed</small>
                      )}
                    </div>
                  ))}
                </section>
              ))}
              <button className="button" onClick={() => setTab("Edit brief")}>
                Edit the brief
              </button>
            </>
          )}
          {tab === "Edit brief" && (
            <>
              <section className="panel">
                <h2>Project brief</h2>
                <textarea
                  className="editor"
                  aria-label="Project brief"
                  rows={14}
                  value={draft.body}
                  onChange={(e) => update({ ...draft, body: e.target.value })}
                />
              </section>
              <section className="panel">
                <h2>
                  Deliverables checklist{" "}
                  <small>
                    {tasks.filter((t) => t.done).length} / {tasks.length}
                  </small>
                </h2>
                <p className="muted">
                  Edit checklist items separately. Copy brief includes both
                  sections.
                </p>
                {!tasks.length && <p>To be confirmed</p>}
                {tasks.map((task, i) => (
                  <div className="editrow" key={i}>
                    <input
                      type="checkbox"
                      aria-label={"Complete task " + (i + 1)}
                      checked={task.done}
                      onChange={() =>
                        update({
                          ...draft,
                          tasks: tasks.map((v, j) =>
                            j === i ? { ...v, done: !v.done } : v,
                          ),
                        })
                      }
                    />
                    <textarea
                      rows={2}
                      aria-label={"Task " + (i + 1)}
                      value={task.text}
                      className={task.done ? "done" : ""}
                      onChange={(e) =>
                        update({
                          ...draft,
                          tasks: tasks.map((v, j) =>
                            j === i ? { ...v, text: e.target.value } : v,
                          ),
                        })
                      }
                    />
                    <button
                      className="remove"
                      aria-label={"Remove task " + (i + 1)}
                      onClick={() =>
                        update({
                          ...draft,
                          tasks: tasks.filter((_, j) => i !== j),
                        })
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
                <button
                  className="textlink purple add"
                  onClick={() =>
                    update({
                      ...draft,
                      tasks: [...tasks, { text: "", done: false }],
                    })
                  }
                >
                  <Plus size={16} /> Add deliverable
                </button>
              </section>
              <div className="row">
                <button
                  className="textlink"
                  onClick={() => setTab("Questions")}
                >
                  Review questions
                </button>
                <CopyButton label="Copy brief" text={exportBrief(draft)} />
              </div>
            </>
          )}
          {tab === "Questions" && (
            <section className="panel">
              <h2>Questions for your client</h2>
              <p className="muted">
                Start with the highest priority. Only the numbered questions are
                copied.
              </p>
              {!questions.length && <p>No questions yet.</p>}
              {questions.map((question, i) => (
                <div key={i} className="question">
                  <div className="row">
                    <b>
                      {i + 1}. {question.priority} priority
                    </b>
                    <button
                      className="remove"
                      aria-label={"Remove question " + (i + 1)}
                      onClick={() =>
                        update({
                          ...draft,
                          questions: questions.filter((_, j) => i !== j),
                        })
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    aria-label={"Question " + (i + 1)}
                    value={question.text}
                    onChange={(e) =>
                      update({
                        ...draft,
                        questions: questions.map((v, j) =>
                          j === i ? { ...v, text: e.target.value } : v,
                        ),
                      })
                    }
                  />
                </div>
              ))}
              <div className="row actions">
                <button
                  className="textlink purple"
                  onClick={() =>
                    update({
                      ...draft,
                      questions: [...questions, { text: "", priority: "Low" }],
                    })
                  }
                >
                  <Plus size={16} /> Add question
                </button>
                <CopyButton
                  label="Copy questions"
                  text={exportQuestions(draft)}
                />
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState("");
  const [manual, setManual] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setManual(false);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      setManual(true);
    }
  }

  return (
    <>
      <button
        className="button"
        disabled={!text}
        onClick={copy}
        aria-live="polite"
      >
        <Copy size={16} />
        {text && text === copied ? "Copied!" : label}
      </button>
      {manual && (
        <label className="full">
          Select the text below to copy manually.
          <textarea
            readOnly
            rows={6}
            onFocus={(e) => e.target.select()}
            value={text}
          />
        </label>
      )}
    </>
  );
}
