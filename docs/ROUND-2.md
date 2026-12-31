# BriefReady | Round 2 build

**Problem.** Freelancers receive messages that mix firm commitments with preferences and missing details. A deadline like “ASAP” can turn into a promise no one agreed to. BriefReady lets the builder compare proposed scope with exact client wording before sending a draft back for approval.

**What to review.** The source package includes a working Next.js project, a standalone demo, a sample PDF, a short illustrated video and technical tests. Use the full app with Node.js 24 to review accounts and project tools. The standalone demo uses the new homepage in guest mode. The video shows an earlier guest design. The owner's [hosted preview](https://briefready-project-review.genuinehyssop64.chatgpt.site) requires sign-in and is private. Verify access before relying on it for judging.

## Two-minute demonstration

Paste this fictional message using Browser only.

> Build a modern three-page bakery website with Home, Menu and Contact. We’ll supply the photos. Please launch ASAP. We don’t want online ordering.

| Time | Presenter action | Expected observation |
| --- | --- | --- |
| 0–20 s | Paste and analyze the message. | The original appears beside the findings. |
| 20–45 s | Select “modern” and then “ASAP”. | Both need clarification. No date is invented. |
| 45–65 s | Compare the three pages, photo owner and ordering exclusion. | The browser demo shows four confirmed findings, two unclear terms and one missing approval decision. |
| 65–90 s | Edit the brief and check the website task. Open Questions. | Ordering remains excluded. The first question requests a date. |
| 90–120 s | Copy the questions, export a PDF, save the project and reopen it in History. | The saved checklist preserves your change. |

The video illustrates this workflow using actual browser-rule output and an exported brief. It is a silent walkthrough. For an interactive check open BriefReady-Demo.html. The full application also supports Gemini. Its wording and counts may vary.

## Architecture and design decisions

```mermaid
flowchart TD
  A["Request form"] --> B{"Analysis mode"}
  B -->|Gemini| C["Next.js POST /api/analyze"]
  C --> D["Gemini structured response"]
  D --> E["Zod and exact quote checks"]
  B -->|Local| F["English rules in the browser"]
  F --> E
  E -->|Valid| G["Review and edit"]
  E -->|Invalid| H["Explain error and retain input"]
  G --> I["Copy or export PDF or TXT"]
  G -->|Guest save| J["Browser history"]
  G -->|Signed-in save| K["Project API"]
  K --> L["Session and owner check"]
  L --> M["SQLite projects"]
```

| Decision | Reason and limitation |
| --- | --- |
| Separate frontend and server route | Keeps the Gemini credential on the server. The provider receives the message when Gemini is selected. |
| Require exact quotes | Detects fabricated quotations. A genuine quote can still be misunderstood. The user checks its meaning. |
| Build tasks only from features and deliverables | Dates, responsibilities, exclusions and unresolved decisions should not become tasks for the builder. |
| Offer local analysis | Judges can enter their own text without a paid account. English rules can miss context, disagreements and unusual phrasing. |
| Keep history opt-in | A user can close an unsaved session without creating a permanent project list. Browser data can be removed or seen by others sharing the profile. Signed-in users save to account history on the server. |
| Export on the device | The export needs no document service. The browser print dialog preserves additional scripts such as Devanagari. |

## Tools, models and data

- Next.js 16, React 19, TypeScript and CSS provide the interface and API route. Lucide React provides icons. The package lock records exact versions.
- The server calls the Google Gemini REST generateContent endpoint via fetch. The default model is gemini-3.1-flash-lite. Zod supplies the JSON schema and validation. The route has a 45-second timeout. An API key is needed only for Gemini.
- jsPDF generates paginated PDF files locally. Native clipboard and browser storage APIs handle copying and drafts. The offline package uses esbuild to bundle the browser interface.
- Inputs are pasted messages and fictional test fixtures. No external training dataset or custom model training is used.
- The downloadable Firebase edition uses Google and Email/Password through Firebase Authentication. It sends email verification and reset messages via Firebase. The Admin SDK verifies sign-in tokens. BriefReady uses Node.js SQLite for account history and HttpOnly sessions of up to one hour. Old local profiles are kept separate. Guest Gemini access needs separate controls before public deployment.
- The private hosted demo uses ChatGPT identity, a display name and Cloudflare D1 for account history. It runs browser rules without a Gemini endpoint. Its profiles and data are independent of the downloadable app.
- The project uses a Next.js starter structure and custom interface. ChatGPT/Codex assisted with code, test creation, packaging and documentation.

## Verification and observations

The package passed 39 automated checks, TypeScript validation and a production build with Node.js 24. The suite covers input boundaries, quote integrity, deliverables, edits, priorities, Gemini response handling, quota errors, browser analysis, project isolation, long PDF pagination and multilingual fallback selection.

### Browser analysis corrections

The four original failures below were reproduced on the previous version. The revised version passed each check using the browser rules, the evidence validator and the draft generator. These are technical tests using fictional requests.

| Request | Earlier result | Verified result |
|---|---|---|
| Build a website with a contact form and no online payments. | Empty checklist | Website and form are tasks. Payments are excluded. |
| We need a simple website with a contact form by 15 March 2027. | Lost the form and date | Form and date confirmed. “Simple” requires clarification. |
| Build a website. Launch by 10 April 2027. Launch by 20 April 2027. | Both dates confirmed | Both dates quoted as unclear. First question asks which date applies. |
| Build a website. We can provide the photos if needed. | Ownership treated as settled | Responsibility stays open. The client is asked who will supply photos. |

Run `npm test` for the full suite. The file `tests/analysis-regressions.test.mjs` includes these four cases and six additional checks. The English rules cover common phrasing. Always compare the review with the original request. Existing saved drafts keep their original findings until you analyze the request again.

### Navigation and file checks

The guest demo was checked in Chrome. The fitness image opened the correct message, Ctrl + Enter ran the analysis, Download TXT initiated a download, and Home returned to the landing page from Results and History. The interactive Unclear example explained the missing launch date. Four automated checks cover the three templates, text import, invalid files and the contents of an edited text export.

The folder illustration and three template photographs were generated with OpenAI image generation. WebP assets ship with the app. The pages use CSS animation, honor reduced motion settings and keep the Home link in the shared header.

### Additional checks

Automated account tests covered new user registration, rejected credentials, sign-out, session invalidation, isolation of saved projects and reopening the latest of 30 rapid edits. Browser checks confirmed that a guest could star a project and duplicate it with a fresh checklist. The additional Firebase tests use simulated successful token verification. Live Google login, email delivery and the hosted ChatGPT sign-in were not tested end to end in this release.

Earlier browser QA covered a new request, a PDF download, named save, history navigation, reopening a checked task and copying numbered questions. The first browser test missed the contraction in “We don’t want online ordering.” The rule was fixed and retested. The review now includes the exact exclusion and the task list omits ordering.

The project owner reported that the earlier Gemini version worked and produced good results. This was informal feedback. The revised provider route was tested with simulated responses. Independent user sessions and a live Gemini run on this release have not been recorded. The Windows launcher has not been run on Windows.

## Contributions and remaining submission fields

| Contributor | Evidence available |
| --- | --- |
| Project owner | Set up the application locally, requested the Gemini integration and reported on its results. Add the name used for event registration before submitting. |
| Development assistance | ChatGPT/Codex assisted with implementation, tests, demo export and documentation. |

Before submission, enter the actual team members with each person's work and supporting files or commits. Include the judge-accessible repository URL and a tested demo or installation package. Attach anonymized feedback only after a real session.
