# BriefReady

**Deploy on Vercel** — [Setup and launch checks](VERCEL.md). The hosted app uses Upstash Redis for sessions and saved projects.

**Start here** — Follow [FIREBASE-SETUP.md](FIREBASE-SETUP.md) to enable Google sign-in, verified email and password reset. Without the four settings, guest mode remains available.

Turn a project request into a reviewable scope. Check the client's exact words, distinguish confirmed work from open decisions, edit the draft and checklist, and export a PDF or copy client questions.

## Guest demo

For sign-up, sign-in and the new History tools, start the full application below. For a quick look at the updated guest workflow, open **docs/BriefReady-Demo.html** in a modern browser with storage enabled. It runs English rules on your device. The file bundles the application UI and libraries with a small hash router in place of Next.js. The hosted demo also uses English rules. Use the full server project below for Gemini.

[Watch the illustrated walkthrough](docs/BriefReady-Walkthrough.mp4) · [View the example PDF](docs/Bakery-Brief.pdf) · [Read the Round 2 notes](docs/ROUND-2.md)

## Start the full application

Use Node.js 24 and npm. Open the folder containing package.json. On Windows, double-click Start-BriefReady.cmd to install the locked dependencies on first use and start the development server. Alternatively run the following in the VS Code terminal.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) or the URL printed in the terminal. If npm cannot find package.json, open the extracted project folder that contains that file.

For live analysis, copy your existing Gemini .env.local beside package.json before starting. For a fresh setup, make a copy of .env.example called .env.local. Set GEMINI_API_KEY to your own key from [Google AI Studio](https://aistudio.google.com/apikey) and restart the server. The default GEMINI_MODEL is gemini-3.1-flash-lite. Never commit the key or put it in the browser. Use fictional text for testing. Gemini requests can incur charges.

## Accounts and saved projects

1. Choose **Continue with Google**, or choose **Sign up** with your email and a unique 12–128 character password. Verify your email and then sign in. You can also use the app as a guest.
2. Analyze a request or try a sample. Select **Save project**, name it and choose **Save to history**. Signed-in saves send the request, findings and edits to this installation's server, including when the analysis ran in the browser.
3. Use **History** to reopen, search, sort, star, duplicate or delete a project. Duplicating keeps draft text and questions and resets the copy's checklist. You can rename an open project. Wait for the saved message before closing a tab.
4. Click your avatar and **Sign out**. To return, use **Sign in** on the same server. Accounts and projects are separate from the private hosted preview, which uses ChatGPT identity and its own storage.

Outside Vercel, the server creates a SQLite database in `.briefready/` on first use. Keep that folder private, persistent and backed up. You can set BRIEFREADY_DATA_DIR to a private writable directory outside the source tree. Never include it in a ZIP or source repository. Firebase handles passwords, verification emails and password resets. The server issues a separate HttpOnly session for up to an hour. Old local projects are kept separate. It needs a single server with persistent storage.

## Working with drafts

- Choose **New brief**. Paste 20–5,000 characters. Choose a bakery, store or mobile app under **Use sample text**. **View sample brief** on the homepage opens a prewritten review.
- **Home** takes you back from any page. The illustrated project cards open editable example requests. Explore the three findings underneath to see what each label means.
- Select **Import .txt** for a plain UTF-8 text file up to 5,000 characters. This reads the file locally into the editor. Review the text before submitting, especially if Gemini is selected. In the request box, press Ctrl + Enter or Command + Enter to run the selected analysis mode.
- **Download TXT** saves your edited brief, checklist and questions together in one plain-text file. The original client message is not appended. Check any sensitive information in the draft before sharing.
- The entrance animations, hover effects and tab transitions honor the device’s reduced motion preference.
- **Gemini AI** sends the original request to the server and Google. **Browser only** uses local English rules. Compare the findings with the original before sending anything to the client.
- In **Review**, select a quote to highlight the first exact match. In **Edit brief**, edit the body and checklist separately. In **Questions**, edit or remove questions before copying.
- **Download PDF** uses the current draft, tasks and questions. The full original client message is omitted as a separate section. Review the draft for any private details. For text outside the embedded character range, choose *Save as PDF* in the browser print window.
- Unsaved drafts live in the current tab and can be replaced by a new analysis. Sign in before saving a project to an account.
- Guest history stays in the current browser profile and is visible to everyone using that profile. Guest projects do not automatically move to an account. Clearing browser storage removes them. Export important drafts first.

## Check the application

Stop the development server before running these checks.

```sh
npm test
npm run typecheck
npm run build
npm start
```

Tests use fixtures and mocked provider responses. Live Gemini requires a separate check. The full server build is designed for local use. Guest access includes the Gemini endpoint. Before public deployment, protect that endpoint, add per-user usage limits, configure HTTPS and review session revocation requirements. No private key is needed for the standalone demo.

## Publish the source

From the extracted project root, create an empty GitHub repository in an account you control. If you already have a project repository, review and merge these files in a separate branch. Do not overwrite existing work. For a new empty repository, run these commands after substituting your own remote URL.

```sh
git init -b main
git add FIREBASE-SETUP.md app public tests docs .gitignore .env.example package.json package-lock.json tsconfig.json next.config.ts README.md Start-BriefReady.cmd
git status --short
git commit -m " "
git remote add origin https://github.com/YOUR-ACCOUNT/BriefReady.git
git push -u origin main
```

Check the staged list before committing. Keep .env.local, customer data and private feedback out of Git. Verify judges can open the repository and download the demo.
