import type { Draft } from "./brief";
import { jsPDF } from "jspdf";

export function needsPrint(draft: Draft) {
  return /[^\x20-\x7E\xA0-\xFF\n\t\r‘’“”–—…•€]/u.test(JSON.stringify(draft));
}

export function createPdf(draft: Draft, example = false) {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const left = 46,
    right = w - left;
  const violet = "#6033CC",
    ink = "#211D32",
    grey = "#635E76";
  doc.setProperties({
    title: "BriefReady | Project brief",
    creator: "BriefReady",
  });
  let y = 0;
  function font(size: number, color = ink, bold = false) {
    doc
      .setFont("helvetica", bold ? "bold" : "normal")
      .setFontSize(size)
      .setTextColor(color);
  }
  function header() {
    font(17, ink, true);
    doc.text("Brief", left, 48);
    doc
      .setTextColor(violet)
      .text("Ready", left + doc.getTextWidth("Brief"), 48);
    font(9, grey, true);
    doc.text(
      example ? "SAMPLE   /   FOR REVIEW" : "DRAFT   /   FOR REVIEW",
      right,
      47,
      { align: "right" },
    );
    doc.setDrawColor("#DCD8E7").line(left, 63, right, 63);
    y = 93;
  }
  function room(height: number) {
    if (y + height > h - 60) {
      doc.addPage();
      header();
    }
  }
  function section(title: string) {
    room(62);
    y += 10;
    font(14, violet, true);
    doc.text(title, left, y);
    y += 22;
  }
  function paragraph(value: string, prefix = "", done?: boolean) {
    const indent = done !== undefined ? 21 : prefix ? 24 : 0;
    font(11);
    const lines = doc.splitTextToSize(
      value.replace(/\t/g, "    "),
      right - left - indent,
    ) as string[];
    if (lines.length < 12) room(lines.length * 16);
    lines.forEach((line, idx) => {
      room(16);
      if (idx === 0 && done !== undefined) {
        doc
          .setDrawColor(done ? violet : "#837C98")
          .setLineWidth(1)
          .roundedRect(left, y - 9, 11, 11, 2, 2);
        if (done)
          doc
            .line(left + 2, y - 4, left + 5, y - 1)
            .line(left + 5, y - 1, left + 9, y - 8);
      }
      if (idx === 0 && prefix) {
        font(11, violet, true);
        doc.text(prefix, left, y);
      }
      font(11);
      doc.text(line, left + indent, y);
      y += 16;
    });
    y += 4;
  }
  header();
  font(26, ink, true);
  doc.text("Project brief", left, y + 8);
  y += 32;
  const body = draft.body.trim().replace(/^PROJECT BRIEF\s*\n/i, "");
  for (const raw of (body || "To be confirmed").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (["Confirmed requirements", "Open decisions"].includes(line))
      section(line);
    else paragraph(line);
  }
  section("Deliverables checklist");
  const tasks = draft.tasks.filter((t) => t.text.trim());
  if (!tasks.length) paragraph("To be confirmed");
  tasks.forEach((t) => paragraph(t.text.trim(), "", t.done));
  const questions = draft.questions.filter((q) => q.text.trim());
  if (questions.length) {
    section("Questions for the client");
    questions.forEach((q, i) => paragraph(q.text.trim(), String(i + 1) + "."));
  }
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor("#DCD8E7").line(left, h - 49, right, h - 49);
    font(9, grey);
    doc.text("Prepared for client review", left, h - 30);
    doc.text(i + " / " + pages, right, h - 30, { align: "right" });
  }
  return doc;
}
