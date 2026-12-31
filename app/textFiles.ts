import { maxLength, exportBrief, exportQuestions, type Draft } from "./brief";

export async function readRequest(file: File) {
  if (!/\.txt$/i.test(file.name))
    throw new Error("Choose a plain text (.txt) file.");
  if (file.size > maxLength * 4 + 3)
    throw new Error("Choose a text file with up to 5,000 characters.");
  const content = new TextDecoder("utf-8", { fatal: true })
    .decode(await file.arrayBuffer())
    .replace(/\r\n?/g, "\n");
  if (content.includes("\0"))
    throw new Error("Save the request as a UTF-8 text file.");
  if (!content.trim()) throw new Error("The selected file is empty.");
  if (content.length > maxLength)
    throw new Error("Choose a text file with up to 5,000 characters.");
  return content;
}
export function briefText(draft: Draft, demo: boolean) {
  const questions = exportQuestions(draft);
  return [
    "BriefReady · " + (demo ? "Sample" : "Draft") + " for review",
    exportBrief(draft),
    ...(questions ? ["Questions for the client\n" + questions] : []),
  ].join("\n\n");
}
