"use client";

import { useState, useRef, useEffect, Suspense } from "react";
import { localAnalysis } from "../local";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Upload,
  Laptop,
  Sparkles,
  LoaderCircle,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { inputError, maxLength, requestSchema, validateResult } from "../brief";

import { tabKey, useAccount } from "../account";
import { getTemplate, templates } from "../templates";
import { readRequest } from "../textFiles";
export default function AnalyzePage() {
  return (
    <Suspense fallback={<p className="center">Opening the editor…</p>}>
      <RequestEditor />
    </Suspense>
  );
}
function RequestEditor() {
  const selected = useSearchParams().get("template");
  const fileInput = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const { user, ready } = useAccount();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const hosted = process.env.NEXT_PUBLIC_LOCAL_ONLY === "true";
  const [local, setLocal] = useState(hosted);
  const [elapsed, setElapsed] = useState(0);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!busy) return;
    const id = setInterval(() => setElapsed((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [busy]);
  useEffect(() => () => controller.current?.abort(), []);
  const [request, setRequest] = useState(() => getTemplate(selected));
  const [error, setError] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);

  function change(value: string) {
    setRequest(value);
    setError("");
  }

  async function importFile(file?: File) {
    if (!file || busy || reading) return;
    setReading(true);
    try {
      const incoming = await readRequest(file);
      if (
        !request.trim() ||
        request === incoming ||
        window.confirm("Replace the current request with the file contents?")
      )
        change(incoming);
    } catch (err) {
      setError(
        err instanceof Error && !(err instanceof TypeError)
          ? err.message
          : "Couldn’t read this file. Try a UTF-8 text file.",
      );
    } finally {
      setReading(false);
    }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy || reading || !ready) return;
    if (!requestSchema.safeParse(request).success) {
      setError(inputError);
      field.current?.focus();
      return;
    }
    setElapsed(0);
    setBusy(true);
    setError("");
    try {
      let result;
      if (local) {
        result = validateResult(request, localAnalysis(request));
      } else {
        const abort = new AbortController();
        controller.current = abort;
        const response = await fetch("/api/analyze", {
          method: "POST",
          signal: abort.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ request }),
        });
        const data = (await response.json().catch(() => null)) as {
          error?: string;
          originalRequest?: string;
          analysis?: unknown;
        } | null;
        if (!response.ok)
          throw new Error(data?.error || "Analysis failed. Please try again.");
        if (data?.originalRequest !== request)
          throw new Error("The response did not match this request.");
        result = validateResult(request, data.analysis);
      }
      try {
        sessionStorage.setItem(tabKey(user), JSON.stringify({ result, local }));
      } catch {
        throw new Error("Allow browser session storage to open your brief.");
      }
      router.push("/results");
    } catch (err) {
      setError(
        err instanceof Error && err.name === "AbortError"
          ? "Analysis canceled. Your text is still here."
          : err instanceof Error
            ? err.message
            : "Please try again.",
      );
      setBusy(false);
    }
  }

  return (
    <main className="narrow">
      <h1>What did your client ask for?</h1>
      <p className="intro">
        Paste one message as written. You’ll be able to check the original
        alongside your brief.
      </p>
      <form onSubmit={submit} className="panel inputPanel">
        {!hosted && (
          <div className="modes">
            <button
              type="button"
              disabled={busy || reading}
              aria-pressed={!local}
              onClick={() => {
                setLocal(false);
                setError("");
              }}
            >
              <Sparkles size={16} />
              Gemini AI
            </button>
            <button
              type="button"
              disabled={busy || reading}
              aria-pressed={local}
              onClick={() => {
                setLocal(true);
                setError("");
              }}
            >
              <Laptop size={16} />
              Browser only
            </button>
          </div>
        )}
        <div className="row">
          <label htmlFor="request">Client request</label>
          <select
            className="examples"
            disabled={busy || reading}
            value=""
            aria-label="Use sample text"
            onChange={(e) => {
              const match = templates.find(
                (item) => item.id === e.target.value,
              );
              if (
                match &&
                (!request.trim() ||
                  templates.some((item) => item.request === request) ||
                  window.confirm("Replace the request with an example?"))
              ) {
                change(match.request);
                field.current?.focus();
              }
            }}
          >
            <option disabled value="">
              Use sample text
            </option>
            {templates.map(({ name, id }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <textarea
          id="request"
          ref={field}
          disabled={busy || reading}
          value={request}
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => {
            if (
              (e.ctrlKey || e.metaKey) &&
              e.key === "Enter" &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              if (!e.repeat) e.currentTarget.form?.requestSubmit();
            }
          }}
          aria-describedby="count error"
          aria-invalid={!!error}
          placeholder="Paste a project request from an email or chat…"
          rows={9}
        />
        <div className="row">
          <div className="fileActions">
            <input
              hidden
              type="file"
              ref={fileInput}
              accept=".txt,text/plain"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                void importFile(file);
              }}
            />
            <button
              type="button"
              className="textlink purple"
              disabled={busy || reading}
              onClick={() => fileInput.current?.click()}
            >
              <Upload size={15} />
              {reading ? "Reading…" : "Import .txt"}
            </button>
            <button
              type="button"
              className="textlink"
              disabled={!request || busy || reading}
              onClick={() => {
                change("");
                field.current?.focus();
              }}
            >
              <Trash2 size={15} /> Clear
            </button>
          </div>
          <small
            id="count"
            className={request.length > maxLength ? "error" : ""}
          >
            {request.length.toLocaleString("en-US")} / 5,000
          </small>
        </div>
        <p role="alert" className="error" id="error">
          {error}
        </p>
        <p className="note">
          <ShieldCheck size={18} />{" "}
          {local
            ? "Browser only · English keyword rules check your text on this device. Review the findings for details the rules may miss."
            : "Analyzing sends your request to Google Gemini. Remove sensitive details first."}
        </p>
        <button
          aria-keyshortcuts="Control+Enter Meta+Enter"
          disabled={busy || reading || !ready}
          className="button full"
          type="submit"
        >
          {busy ? (
            <>
              <LoaderCircle className="spin" size={18} /> Analyzing…
            </>
          ) : (
            <>
              <Sparkles size={17} /> Analyze request
            </>
          )}
        </button>
        <small className="shortcut">
          Press Ctrl + Enter or ⌘ + Enter to analyze
        </small>
        {busy && !local && (
          <div className="progressBox">
            <div className="track" />
            <div className="row">
              <small>
                {elapsed < 12
                  ? "Waiting for Gemini"
                  : "Still waiting for Gemini"}{" "}
                · {elapsed}s
              </small>
              <button
                type="button"
                className="textlink"
                onClick={() => controller.current?.abort()}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </form>
      <p className="center">
        <Link href="/results?example=1" className="textlink">
          Explore a sample brief without an API call
        </Link>
      </p>
    </main>
  );
}
