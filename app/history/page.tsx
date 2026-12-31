"use client";
import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
import {
  FileText,
  Trash2,
  FolderOpen,
  Search,
  Star,
  Copy,
  Plus,
} from "lucide-react";
import { type Entry } from "../historyStore";
import { projects, storeEntry, discard } from "../projects";
import { useAccount } from "../account";

export default function History() {
  const { user, ready } = useAccount();
  if (!ready) return <p className="center">Loading history…</p>;
  return <Library key={user?.id || "guest"} owner={user?.id} />;
}
function Library({ owner }: { owner?: string }) {
  const [entries, setEntries] = useState<Entry[]>();
  const [filter, setFilter] = useState("");
  const [stars, setStars] = useState(false);
  const [sort, setSort] = useState("recent");
  const [pending, setPending] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const refresh = useCallback(async () => {
    try {
      setEntries(await projects(owner));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t load history.");
    }
  }, [owner]);
  useEffect(() => {
    void refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [refresh]);
  async function act(entry: Entry, action: "star" | "copy" | "delete") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (action === "delete") {
        await discard(entry.id, owner);
        setNotice("Project deleted.");
        setPending("");
      } else if (action === "copy") {
        await storeEntry(
          {
            ...entry,
            id: crypto.randomUUID(),
            name: entry.name.slice(0, 83) + " (copy)",
            favorite: false,
            draft: {
              ...entry.draft,
              tasks: entry.draft.tasks.map((t) => ({ ...t, done: false })),
            },
          },
          owner,
          true,
        );
        setNotice("Project duplicated with a fresh checklist.");
      } else await storeEntry({ ...entry, favorite: !entry.favorite }, owner);
      await refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save your change.",
      );
    } finally {
      setBusy(false);
    }
  }
  const matches = entries
    ?.filter(
      (e) =>
        (!stars || e.favorite) &&
        e.name.toLowerCase().includes(filter.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name) : b.updated - a.updated,
    );
  const total = entries?.reduce((n, e) => n + e.draft.tasks.length, 0) || 0;
  const done =
    entries?.reduce(
      (n, e) => n + e.draft.tasks.filter((t) => t.done).length,
      0,
    ) || 0;
  return (
    <main className="narrow history">
      <p className="eyebrow">
        <FolderOpen size={18} />
        {owner ? "My account" : "Guest · This browser"}
      </p>
      <div className="row">
        <h1>Project history</h1>
        <Link href="/analyze" className="textlink purple">
          <Plus size={16} />
          New brief
        </Link>
      </div>
      <p className="intro">
        {owner
          ? "These projects belong to your account. Guest projects stay on the device."
          : "Anyone using this browser profile can reopen guest projects. Sign in for private project history."}
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!!entries?.length && (
        <>
          <div className="stats">
            {[
              ["Projects", entries.length],
              ["Favorites", entries.filter((e) => e.favorite).length],
              ["Tasks done", done + " / " + total],
            ].map(([label, n]) => (
              <div key={label}>
                <small>{label}</small>
                <strong>{n}</strong>
              </div>
            ))}
          </div>
          <label className="search">
            <Search size={18} />
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              aria-label="Search saved projects"
              placeholder="Search by project name"
            />
          </label>
          <div className="row filters">
            <div className="historyControls">
              <button aria-pressed={!stars} onClick={() => setStars(false)}>
                All
              </button>
              <button aria-pressed={stars} onClick={() => setStars(true)}>
                Favorites
              </button>
            </div>
            <button
              className="textlink"
              onClick={() => setSort(sort === "name" ? "recent" : "name")}
            >
              Sort by {sort === "name" ? "name" : "recent"}
            </button>
          </div>
        </>
      )}
      {notice && (
        <p className="muted" role="status">
          {notice}
        </p>
      )}
      {!entries && !error && <p>Loading saved projects…</p>}
      {entries?.length === 0 && (
        <section className="panel">
          <h2>No saved projects yet</h2>
          <p className="muted">
            Choose Save project on a brief to keep it here.
          </p>
          <Link className="textlink purple" href="/analyze">
            Start a brief
          </Link>
        </section>
      )}
      {!!entries?.length && !matches?.length && (
        <p>
          {stars && !filter
            ? "Star a project to see it here."
            : "No matching projects."}
        </p>
      )}
      {matches?.map((e) => {
        const completed = e.draft.tasks.filter((t) => t.done).length;
        return (
          <section className="panel project" key={e.id}>
            <div className="row">
              <Link href={"/results?id=" + encodeURIComponent(e.id)}>
                <h2>
                  <FileText size={18} />
                  {e.name}
                </h2>
                <small>
                  {e.demo ? "Sample" : e.local ? "Browser analysis" : "Gemini"}{" "}
                  · {new Date(e.updated).toLocaleDateString()} · {completed}/
                  {e.draft.tasks.length} done
                </small>
              </Link>
              <div className="historyControls">
                <button
                  className="remove"
                  title="Favorite"
                  disabled={busy}
                  aria-pressed={!!e.favorite}
                  aria-label={"Favorite " + e.name}
                  onClick={() => act(e, "star")}
                >
                  <Star size={18} fill={e.favorite ? "currentColor" : "none"} />
                </button>
                <button
                  className="remove"
                  title="Duplicate"
                  disabled={busy}
                  aria-label={"Duplicate " + e.name}
                  onClick={() => act(e, "copy")}
                >
                  <Copy size={17} />
                </button>
                <button
                  className="remove"
                  title="Delete"
                  disabled={busy}
                  aria-label={"Delete " + e.name}
                  onClick={() => setPending(e.id)}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
            {!!e.draft.tasks.length && (
              <progress
                max={e.draft.tasks.length}
                value={completed}
                aria-label={"Progress on " + e.name}
              />
            )}
            {pending === e.id && (
              <div className="row confirm">
                <span>Delete this saved project?</span>
                <button className="textlink" onClick={() => setPending("")}>
                  Cancel
                </button>
                <button
                  className="button small"
                  disabled={busy}
                  onClick={() => act(e, "delete")}
                >
                  Delete
                </button>
              </div>
            )}
          </section>
        );
      })}
    </main>
  );
}
