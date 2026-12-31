import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

let database: DatabaseSync | undefined;
// Old, unverified local accounts are only accessible when the operator explicitly
// chooses local mode. A Firebase account never inherits a project by email.
export const localMode = process.env.VERCEL !== "1" && process.env.BRIEFREADY_AUTH === "local";
export function db() {
  if (process.env.VERCEL === "1") throw new Error("SQLite is for local use only.");
  if (database) return database;
  const dir =
    process.env.BRIEFREADY_DATA_DIR || join(process.cwd(), ".briefready");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = localMode
    ? "accounts.sqlite"
    : "firebase-" +
      fingerprint(
        process.env.FIREBASE_PROJECT_ID?.trim() || "unconfigured",
      ).slice(0, 24) +
      ".sqlite";
  // The database is private runtime data, never a build input.
  const connection = new DatabaseSync(join(/* turbopackIgnore: true */ dir, file));
  connection.exec(`
    PRAGMA busy_timeout=5000;
    PRAGMA foreign_keys=ON;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
      salt TEXT NOT NULL, digest TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS projects (
      owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, id TEXT NOT NULL, payload TEXT NOT NULL, updated INTEGER NOT NULL,
      PRIMARY KEY(owner,id));
    CREATE TABLE IF NOT EXISTS attempts (
      subject TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
  `);
  database = connection;
  return connection;
}
export function fingerprint(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
export function currentToken(req: Request) {
  const cookie = req.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)br_session=([a-f0-9]{64})(?:;|$)/);
  return fingerprint(cookie?.[1] ?? "");
}
export function currentUser(req: Request) {
  const row = db()
    .prepare(
      "SELECT u.id,u.name,u.email FROM sessions s JOIN users u ON u.id=s.owner WHERE s.token=? AND s.expires>?",
    )
    .get(currentToken(req), Date.now());
  return row
    ? { id: String(row.id), name: String(row.name), email: String(row.email) }
    : null;
}
