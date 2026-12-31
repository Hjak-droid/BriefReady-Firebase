import { createHash } from "node:crypto";

// Server-only adapter for Vercel. No writes to the deployment's filesystem.
export const onVercel = process.env.VERCEL === "1";
const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL)?.trim();
const token = (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN)?.trim();
export const storageReady = !!(url?.startsWith("https://") && token);
const prefix = ["br", process.env.VERCEL_ENV, process.env.VERCEL_PROJECT_ID,
  process.env.FIREBASE_PROJECT_ID?.trim(), ""].join(":");

function hash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

async function command<T>(...args: (string | number)[]): Promise<T> {
  if (!onVercel || !storageReady || !url) throw new Error("Storage unavailable");
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error("Storage unavailable");
  const body = await response.json();
  if (body.error || !("result" in body)) throw new Error("Storage error");
  return body.result;
}

type User = { id: string; name: string; email: string };
const empty = hash("");
export async function session(digest: string): Promise<User | null> {
  if (digest === empty) return null;
  const raw = await command<string | null>("GET", prefix + "session:" + digest);
  return raw ? JSON.parse(raw) : null;
}
export async function revoke(digest: string) {
  if (digest !== empty) await command("DEL", prefix + "session:" + digest);
}
export async function start(digest: string, user: User, seconds: number) {
  await command("SET", prefix + "session:" + digest, JSON.stringify(user), "EX", seconds);
}

// UID from the server's verified session is the sole source of project ownership.
const projects = (owner: string) => prefix + "projects:" + hash(owner);
export async function list(owner: string, id: string | null) {
  if (id) {
    const payload = await command<string | null>("HGET", projects(owner), id);
    return payload ? [{ payload }] : [];
  }
  const rows = await command<string[]>("HVALS", projects(owner));
  return rows.map((payload) => ({ payload }));
}

// Prevent duplicate creates, edits resurrecting deleted briefs and histories
// too large to return through a Vercel Function. All checks run atomically.
const write = `
local exists = redis.call('HEXISTS', KEYS[1], ARGV[1])
if exists ~= tonumber(ARGV[3]) then return 0 end
local size = string.len(ARGV[2])
for _, field in ipairs(redis.call('HKEYS', KEYS[1])) do
  if field ~= ARGV[1] then
    size = size + redis.call('HSTRLEN', KEYS[1], field)
    if size > 3000000 then return -1 end
  end
end
redis.call('HSET', KEYS[1], ARGV[1], ARGV[2])
return 1`;
export class HistoryFull extends Error {}
export async function save(owner: string, id: string, payload: string, create: boolean) {
  const result = await command<number>("EVAL", write, 1, projects(owner), id, payload, create ? 0 : 1);
  if (result === -1) throw new HistoryFull();
  return result === 1;
}
export async function remove(owner: string, id: string) {
  return (await command<number>("HDEL", projects(owner), id)) === 1;
}

const count = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], 60) end
return n`;
export async function allowAnalysis(req: Request) {
  const ip = req.headers.get("x-vercel-forwarded-for") || req.headers.get("x-forwarded-for") || "unknown";
  const key = prefix + "analysis:" + hash(ip.split(",")[0].trim());
  return (await command<number>("EVAL", count, 1, key)) <= 5;
}
