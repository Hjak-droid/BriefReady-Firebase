import {
  type Entry,
  saveEntry,
  listEntries,
  getEntry,
  removeEntry,
} from "./historyStore";

async function remote(owner: string, body?: object, id?: string) {
  const res = await fetch(
    "/api/projects" + (id ? "?id=" + encodeURIComponent(id) : ""),
    {
      method: body ? "POST" : "GET",
      headers: {
        "x-br-account": owner,
        "x-briefready": "1",
        "Content-Type": "application/json",
      },
      cache: "no-store",
      keepalive: !!body && JSON.stringify(body).length < 16000,
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  const data = (await res.json()) as { entries: Entry[]; error?: string };
  if (!res.ok) throw new Error(data.error || "Could not access projects.");
  return data;
}
// Serialize edits so a slower earlier request cannot replace a more recent edit.
const pending = new Map<string, Promise<void>>();
const queuedEdits = new Map<string, Entry>();
function enqueue(key: string, write: () => Promise<void>) {
  const previous = pending.get(key) ?? Promise.resolve();
  const task = previous.catch(() => {}).then(write);
  pending.set(key, task);
  const clean = () => {
    if (pending.get(key) === task) pending.delete(key);
  };
  task.then(clean, clean);
  return task;
}
export async function projects(owner?: string): Promise<Entry[]> {
  if (!owner) return listEntries();
  await Promise.allSettled([...pending.values()]);
  return (await remote(owner)).entries;
}
export async function openEntry(id: string, owner?: string): Promise<Entry> {
  if (!owner) return getEntry(id);
  await pending.get(owner + id);
  return (await remote(owner, undefined, id)).entries[0];
}
export async function storeEntry(entry: Entry, owner?: string, create = false) {
  if (!owner) {
    if (!create) getEntry(entry.id);
    saveEntry(entry);
    return;
  }
  const key = owner + entry.id;
  if (create)
    return enqueue(key, async () => {
      await remote(owner, { action: "create", entry });
    });
  // During a slow write, combine typing into the next complete draft.
  const queued = queuedEdits.has(key);
  queuedEdits.set(key, entry);
  if (queued) return pending.get(key);
  return enqueue(key, async () => {
    const latest = queuedEdits.get(key);
    queuedEdits.delete(key);
    await remote(owner, { action: "update", entry: latest });
  });
}
export async function discard(id: string, owner?: string) {
  if (!owner) {
    removeEntry(id);
    return;
  }
  return enqueue(owner + id, async () => {
    await remote(owner, { action: "delete", id });
  });
}
