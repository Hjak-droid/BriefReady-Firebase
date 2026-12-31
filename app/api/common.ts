export function json(body: unknown, status = 200, cookie?: string) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (cookie) headers.append("Set-Cookie", cookie);
  return Response.json(body, { status, headers });
}
export function fail(message: string, status = 400) {
  return json({ error: message }, status);
}
export async function incoming(req: Request, maxBytes: number) {
  if (
    req.headers.get("x-briefready") !== "1" ||
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return null;
  const origin = req.headers.get("origin");
  if (
    origin &&
    new URL(origin).host !== (req.headers.get("host") || new URL(req.url).host)
  )
    return null;
  if (Number(req.headers.get("content-length")) > maxBytes) return null;
  const raw = await req.text();
  if (raw.length > maxBytes || new TextEncoder().encode(raw).length > maxBytes)
    return null;
  return JSON.parse(raw);
}
