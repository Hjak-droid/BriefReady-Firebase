import { HistoryFull } from "../cloud";
import { z } from "zod";
import {
  draftSchema,
  analysisSchema,
  requestSchema,
  validateResult,
} from "../../brief";
import { incoming, fail, json } from "../common";
import {
  projectOwner,
  findProjects,
  writeProject,
  deleteProject,
} from "../projectDB";

const projectSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(90),
  result: z.object({
    originalRequest: requestSchema,
    analysis: analysisSchema,
  }),
  draft: draftSchema,
  local: z.boolean(),
  demo: z.boolean(),
  favorite: z.boolean().optional(),
});
async function handle(req: Request) {
  try {
    return await (req.method === "GET" ? read(req) : change(req));
  } catch (error) {
    if (error instanceof HistoryFull)
      return fail("Your saved history is full. Export and delete an old brief to free space.", 413);
    return fail("Project storage unavailable. Try again shortly.", 503);
  }
}
export const GET = handle;
export const POST = handle;
async function read(req: Request) {
  const owner = await projectOwner(req);
  if (!owner || req.headers.get("x-br-account") !== owner)
    return fail("Sign in again to open these projects.", 401);
  const id = new URL(req.url).searchParams.get("id");
  if (id !== null && !z.string().uuid().safeParse(id).success)
    return fail("Invalid project ID.");
  const rows = await findProjects(owner, id);
  if (id && !rows.length) return fail("Project not found.", 404);
  return json({ entries: rows.map((row) => JSON.parse(String(row.payload))) });
}
async function change(req: Request) {
  const owner = await projectOwner(req);
  if (!owner || req.headers.get("x-br-account") !== owner)
    return fail("Your session changed. Sign in again.", 401);
  const body = await incoming(req, 512000).catch(() => null);
  if (
    body?.action === "delete" &&
    z.string().uuid().safeParse(body.id).success
  ) {
    return (await deleteProject(owner, body.id))
      ? json({ ok: true })
      : fail("Project not found.", 404);
  }
  const parsed = projectSchema.safeParse(body?.entry);
  if (!parsed.success || !["create", "update"].includes(body.action))
    return fail(
      "Check your project name and content. Projects must fit within 500 KB.",
    );
  const data = parsed.data;
  try {
    validateResult(data.result.originalRequest, data.result.analysis);
  } catch {
    return fail("Invalid project evidence.");
  }
  const updated = Date.now();
  const ok = await writeProject(
    owner,
    data.id,
    JSON.stringify({ ...data, updated }),
    updated,
    body.action === "create",
  );
  return ok
    ? json({ ok: true })
    : fail("Could not save this project. Refresh your history.", 409);
}
