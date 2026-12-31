import * as cloud from "./cloud";
import { currentToken, db, currentUser } from "./database";
export async function projectOwner(req: Request) {
  if (cloud.onVercel) return (await cloud.session(currentToken(req)))?.id;
  return currentUser(req)?.id;
}
export async function findProjects(owner: string, id: string | null) {
  if (cloud.onVercel) return cloud.list(owner, id);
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
  if (cloud.onVercel) return cloud.save(owner, id, payload, create);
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
  if (cloud.onVercel) return cloud.remove(owner, id);
  return !!db()
    .prepare("DELETE FROM projects WHERE owner=? AND id=?")
    .run(owner, id).changes;
}
