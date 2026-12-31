"use client";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleHelp,
  Eye,
  FileCheck2,
  Minus,
  Sparkles,
} from "lucide-react";
import { templates } from "./templates";

const findings = [
  {
    label: "Confirmed",
    icon: Check,
    tone: "green",
    quote: "website for our bakery",
    title: "Build a bakery website",
    detail:
      "The client clearly asks for a website. Add it to the deliverables checklist.",
  },
  {
    label: "Unclear",
    icon: CircleHelp,
    tone: "gold",
    quote: "ASAP",
    title: "Ask for a specific launch date",
    detail:
      "“ASAP” signals urgency. Ask when the site needs to go live before promising a date.",
  },
  {
    label: "Missing",
    icon: Minus,
    tone: "red",
    quote: "",
    title: "Find out which pages to build",
    detail:
      "The client hasn’t named any pages. Ask which ones are needed before estimating the work.",
  },
];
const message = "We need a modern website for our bakery. Can we launch ASAP?";
export default function Home() {
  const [index, setIndex] = useState(0);
  const selected = findings[index];
  const start = message.indexOf(selected.quote);
  return (
    <main className="landing">
      <section className="wrap welcome">
        <div className="welcomeText">
          <p className="eyebrow">
            <Sparkles size={16} aria-hidden="true" />
            Project brief builder
          </p>
          <h1>
            Messy requests.
            <br />
            <em>
              Clear briefs.
              <svg
                viewBox="0 0 360 18"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d="M4 14 Q130 -3 354 10"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
              </svg>
            </em>
          </h1>
          <p className="intro">
            Turn a client message into an editable brief, a deliverables
            checklist and the questions you still need to ask.
          </p>
          <div className="actions">
            <Link href="/analyze" className="button">
              Analyze a request <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link href="/results?example=1" className="button secondary">
              <Eye size={17} aria-hidden="true" /> View sample brief
            </Link>
          </div>
        </div>
        <div className="folderArt" aria-hidden="true">
          <img
            src="/briefready/folder.webp"
            width="1120"
            height="896"
            alt=""
            fetchPriority="high"
          />
        </div>
      </section>
      <section className="wrap starters" aria-labelledby="starters-title">
        <h2 id="starters-title">Try a sample request</h2>
        <p>Choose a project to open and edit its client message.</p>
        <div className="templateGrid">
          {templates.map((item) => (
            <Link
              className="templateCard"
              href={"/analyze?template=" + item.id}
              key={item.id}
            >
              <div className="templatePhoto">
                <img
                  src={"/briefready/" + item.id + ".webp"}
                  alt=""
                  width="864"
                  height="429"
                />
              </div>
              <div className="templateBody">
                <div>
                  <h3>{item.name}</h3>
                  <p>{item.description}</p>
                </div>
                <span>
                  <ArrowUpRight size={19} aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section className="wrap learn" aria-labelledby="learn-title">
        <div className="learnIntro">
          <h2 id="learn-title">What’s in a brief?</h2>
          <p>
            Explore how one message turns into a checklist and follow-up
            questions.
          </p>
          <div
            role="group"
            aria-label="Review a sample finding"
            className="learnChoices"
          >
            {findings.map(({ label, icon: Icon, tone }, i) => (
              <button
                key={label}
                type="button"
                aria-pressed={index === i}
                onClick={() => setIndex(i)}
              >
                <span className={"status " + tone}>
                  <Icon />
                </span>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="previewCard" aria-live="polite" aria-atomic="true">
          <p className="eyebrow">Client message</p>
          <p className="previewQuote">
            “
            {selected.quote ? (
              <>
                {message.slice(0, start)}
                <mark className={selected.tone}>{selected.quote}</mark>
                {message.slice(start + selected.quote.length)}
              </>
            ) : (
              message
            )}
            ”
          </p>
          <div className="explanation" key={index}>
            <h3>{selected.title}</h3>
            <p>{selected.detail}</p>
          </div>
        </div>
      </section>
      <footer className="wrap homeFoot">
        <Link href="/" className="logo">
          <FileCheck2 size={21} className="purple" /> BriefReady
        </Link>
        <Link className="textlink" href="/history">
          Project history
        </Link>
        <Link className="textlink purple" href="/analyze">
          Start a new brief <ArrowRight size={16} />
        </Link>
      </footer>
    </main>
  );
}
