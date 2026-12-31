import { type Draft, type Result, draftSchema, validateResult } from "./brief";

export type Entry = {
  id: string;
  name: string;
  updated: number;
  favorite?: boolean;
  result: Result;
  draft: Draft;
  demo: boolean;
  local: boolean;
};
const prefix = "briefready:history:";
export function saveEntry(entry: Entry) {
  if (!entry.name.trim()) throw new Error("Enter a project name.");
  localStorage.setItem(
    prefix + entry.id,
    JSON.stringify({ ...entry, updated: Date.now() }),
  );
}
export function removeEntry(id: string) {
  localStorage.removeItem(prefix + id);
}
export function getEntry(id: string): Entry {
  const raw = JSON.parse(localStorage.getItem(prefix + id) || "null");
  if (
    !raw ||
    raw.id !== id ||
    typeof raw.name !== "string" ||
    !Number.isFinite(raw.updated)
  )
    throw new Error("Saved project unavailable");
  return {
    ...raw,
    draft: draftSchema.parse(raw.draft),
    result: validateResult(raw.result.originalRequest, raw.result.analysis),
  };
}
export function listEntries() {
  const entries: Entry[] = [];
  for (const k of Object.keys(localStorage)) {
    if (k.startsWith(prefix)) {
      try {
        entries.push(getEntry(k.slice(prefix.length)));
      } catch {
        continue;
      }
    }
  }
  return entries.sort((a, b) => b.updated - a.updated);
}
