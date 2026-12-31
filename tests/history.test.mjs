import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { sample, makeDraft } from "../app/brief.ts";
const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === "./brief" ? "./brief.ts" : specifier, context);
  },
});
const { saveEntry, listEntries, getEntry, removeEntry } =
  await import("../app/historyStore.ts");
hooks.deregister();
test("saving two projects, changing one and deleting it preserves the other", () => {
  globalThis.localStorage = {
    setItem(k, v) {
      this[k] = v;
    },
    removeItem(k) {
      delete this[k];
    },
    getItem(k) {
      return this[k] ?? null;
    },
  };
  try {
    const entry = {
      id: "one",
      name: "First project",
      draft: makeDraft(sample.analysis),
      result: sample,
      local: false,
      demo: true,
    };
    saveEntry(entry);
    saveEntry({ ...entry, id: "two", name: "Second project" });
    const edited = getEntry("one");
    edited.draft.tasks[0].done = true;
    edited.name = "Renamed";
    saveEntry(edited);
    assert.equal(getEntry("one").name, "Renamed");
    assert.equal(getEntry("one").draft.tasks[0].done, true);
    assert.equal(getEntry("two").draft.tasks[0].done, false);
    removeEntry("one");
    assert.deepEqual(
      listEntries().map((i) => i.id),
      ["two"],
    );
  } finally {
    delete globalThis.localStorage;
  }
});
