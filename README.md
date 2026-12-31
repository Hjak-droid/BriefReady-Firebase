<p align="center">
  <img src="app/icon.svg" width="64" height="64" alt="">
</p>

<h1 align="center">BriefReady</h1>

<p align="center">
  Turn a client message into an editable project brief, a deliverables checklist and questions to ask before work begins.
</p>

<p align="center">
  <a href="https://briefready-kappa-ruby.vercel.app/"><strong>Open BriefReady</strong></a> ·
  <a href="https://briefready-kappa-ruby.vercel.app/results?example=1"><strong>Try the interactive sample</strong></a> ·
  <a href="docs/Bakery-Brief.pdf">View an example PDF</a> ·
  <a href="#run-locally">Run locally</a>
</p>

Freelancers and small teams often have to estimate a project from a single chat or email. BriefReady puts the client's words beside the proposed scope so you can check each commitment before quoting a price or promising a deadline.

[![BriefReady highlights “place pickup orders” in the bakery’s original message when the matching quote is selected in Review.](docs/briefready-review.jpg)](https://briefready-kappa-ruby.vercel.app/results?example=1)

## Try it in a minute

[Open the bakery brief](https://briefready-kappa-ruby.vercel.app/results?example=1). This prewritten sample works without signing in or calling Gemini.

> We need a modern website for our bakery. Customers should be able to browse the menu and place pickup orders. We’ll provide the photos. Can we launch ASAP?

| Finding | What the client said | What goes into the brief |
| --- | --- | --- |
| **Confirmed** | “place pickup orders” | Customers can place pickup orders. This becomes a checklist item. |
| **Confirmed** | “We’ll provide the photos.” | The client supplies the photos. This stays off the builder’s checklist. |
| **Unclear** | “modern” and “ASAP” | The design reference and launch date stay open. |
| **Missing** | No instructions for receiving orders | Ask “How should your team receive and confirm pickup orders?” |

1. In **Review**, select “ASAP” to highlight the exact wording in the request.
2. Open **Edit brief**. Check that the launch date says **To be confirmed**, then edit a task and mark it complete. **Copy brief** includes the checklist.
3. Open **Questions** to edit and copy up to five suggested questions in priority order. Download the current draft, checklist and questions as **PDF** or **TXT**.
4. Choose **Save project**, give it a name and select **Save to history**. In **History**, you can reopen, search, star, duplicate or delete projects.

To analyze a new request, [open the editor](https://briefready-kappa-ruby.vercel.app/analyze). Paste 20–5,000 characters or import a UTF-8 `.txt` file, choose an analysis mode and select **Analyze request**.

## Analysis and privacy

| Mode | Where the text goes | What to expect |
| --- | --- | --- |
| **Browser only** | The browser analyzes the request on your device. | English rules handle common phrasing and can miss context. No API key is needed. |
| **Gemini AI** | The BriefReady server forwards the request to Google Gemini. | The model returns structured findings. Wording can vary. Remove sensitive details before submitting. |

**Saving is a separate choice.** Guest history stays in the current browser profile. Anyone using that profile can see it, and clearing site data removes it. Saving while signed in sends the original request, findings and edits to your account on the server, even after browser-only analysis. Guest history does not transfer automatically.

## Run locally

Install Git and **Node.js 24.x** with npm. To try the guest workflow, run these commands in a terminal.

```sh
git clone https://github.com/Hjak-droid/BriefReady-Firebase.git
cd BriefReady-Firebase
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) or the address printed by Next.js. Select **New brief → Browser only** if you haven't configured Gemini. On Windows, you can also double-click [Start-BriefReady.cmd](Start-BriefReady.cmd) after cloning.

### Optional services

For local development, copy [.env.example](.env.example) to `.env.local` beside `package.json`. Set only the values you need and restart the development server. For Vercel, add the values in the project's environment settings.

| Capability | Configuration |
| --- | --- |
| Gemini analysis | Set `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com/apikey). The default `GEMINI_MODEL` is `gemini-3.1-flash-lite`. API usage may incur charges. |
| Google or verified email sign-in | Set `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID` and `FIREBASE_APP_ID` from the same web app. Follow the [Firebase setup guide](FIREBASE-SETUP.md). |
| Vercel deployment | Connect Upstash Redis for production. The app accepts `KV_REST_API_URL` and `KV_REST_API_TOKEN` or the `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` pair. |

Keep `.env.local` and the local `.briefready/` database out of Git. For the full hosted setup, add the production hostname to Firebase's authorized domains and redeploy after changing environment variables. See the [Vercel guide](VERCEL.md) and [Google sign-in troubleshooting](GOOGLE-SIGNIN.md).

## How it works

BriefReady uses Next.js 16, React 19 and TypeScript. Both analysis modes use the same validation and drafting logic.

| Component | Design decision |
| --- | --- |
| [Browser rules](app/local.ts) and [Gemini API route](app/api/analyze/route.ts) | Local rules run without a provider. The server keeps the Gemini key private, requests structured JSON and stops waiting after 45 seconds. |
| [Validation and drafting](app/brief.ts) | Zod checks the response shape. Every confirmed or unclear finding must contain an exact quote from the request. Only confirmed deliverables and features become initial tasks. |
| [Accounts](app/api/account/route.ts) and [projects](app/api/projects/route.ts) | Firebase Admin verifies identity. An HttpOnly session identifies the project owner. Account data uses [SQLite](app/api/database.ts) locally and [Upstash Redis](app/api/cloud.ts) on Vercel. |
| [PDF](app/pdf.ts) and [text export](app/textFiles.ts) | The browser generates files from the edited draft. PDF export uses jsPDF or the browser print dialog for unsupported characters. |

A matching quote verifies the source words. A person still needs to check their meaning, especially for exclusions, tentative offers and conflicting deadlines. On Vercel, the app allows five Gemini requests per IP address per minute. People sharing a network share that limit.

## Testing

Stop the development server before running the production build.

```sh
npm test
npm run typecheck
npm run build
npm start
```

The [automated tests](tests) cover quote accuracy, conflicting dates, account isolation, edit persistence, exports and provider failures. Provider tests use simulated responses. Check real Google sign-in, email delivery and Gemini separately on a configured deployment.

**Try a regression test.** In **Browser only**, enter “Build a website with a contact form and no online payments.” The website and form belong on the checklist. Payments should appear as an exclusion. See the [regression cases](tests/analysis-regressions.test.mjs) and [usability test script](docs/USER-TESTING.md).

<details>
<summary>Earlier demo and development notes</summary>

The [standalone guest demo](docs/BriefReady-Demo.html), [video walkthrough](docs/BriefReady-Walkthrough.mp4) and [Round 2 build notes](docs/ROUND-2.md) document earlier versions. Download the HTML file to run it locally. Use the live app above for the current interface, Gemini and account features.

</details>
