"use client";
import { useState } from "react";
import { Download, FileText } from "lucide-react";
import { briefText } from "../textFiles";
import type { Draft } from "../brief";
import { exportBrief, exportQuestions } from "../brief";

export function Export({ draft, demo }: { draft: Draft; demo: boolean }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  function downloadText() {
    setNotice("");
    try {
      const blob = new Blob([briefText(draft, demo)], {
        type: "text/plain;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download =
        "BriefReady-" +
        (demo ? "sample-" : "") +
        new Date().toISOString().slice(0, 10) +
        ".txt";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      setNotice(
        "Text download unavailable. Use Copy brief and Copy questions instead.",
      );
    }
  }
  async function download() {
    setBusy(true);
    setNotice("");
    try {
      const { createPdf, needsPrint } = await import("../pdf");
      if (needsPrint(draft)) {
        setNotice(
          "Choose Save as PDF in the print window to preserve your language and special characters.",
        );
        window.print();
      } else {
        createPdf(draft, demo).save(
          "BriefReady-" +
            (demo ? "sample-" : "") +
            new Date().toISOString().slice(0, 10) +
            ".pdf",
        );
      }
    } catch {
      setNotice(
        "Download unavailable. Choose Save as PDF in the print window.",
      );
      window.print();
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button className="button small" disabled={busy} onClick={download}>
        <Download size={17} />
        {busy ? "Preparing…" : "Download PDF"}
      </button>
      <button className="button secondary small" onClick={downloadText}>
        <FileText size={16} />
        Download TXT
      </button>
      {notice && <small role="status">{notice}</small>}
      <div className="printDoc">
        <h2>BriefReady · {demo ? "Sample" : "Draft"} for review</h2>
        <p>{exportBrief(draft)}</p>
        {exportQuestions(draft) && (
          <>
            <h2>Questions for the client</h2>
            <p>{exportQuestions(draft)}</p>
          </>
        )}
      </div>
    </>
  );
}
