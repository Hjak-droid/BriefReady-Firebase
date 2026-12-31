import { db, currentUser } from "./database";
export async function projectOwner(req: Request) {
  return currentUser(req)?.id;
}
export async function findProjects(owner: string, id: string | null) {
  return id
    ? db()
        .prepare("SELECT payload FROM projects WHERE owner=? AND id=?")
        .all(owner, id)
    : db()
        .prepare(
          "SELECT payload FROM projects WHERE owner=? ORDER BY updated DESC",
        )
        .all(owner);
}
export async function writeProject(
  owner: string,
  id: string,
  payload: string,
  updated: number,
  create: boolean,
) {
  const result = create
    ? db()
        .prepare(
          "INSERT OR IGNORE INTO projects(owner,id,payload,updated) VALUES(?,?,?,?)",
        )
        .run(owner, id, payload, updated)
    : db()
        .prepare(
          "UPDATE projects SET payload=?,updated=? WHERE owner=? AND id=?",
        )
        .run(payload, updated, owner, id);
  return !!result.changes;
}
export async function deleteProject(owner: string, id: string) {
  return !!db()
    .prepare("DELETE FROM projects WHERE owner=? AND id=?")
    .run(owner, id).changes;
}
