# BriefReady Google sign-in update

Use this with the BriefReady-Firebase project. Stop the development server with Ctrl+C. Extract the ZIP, then copy the app and tests folders into the folder containing package.json. Merge the folders and replace the matching files. Keep the existing .env.local file, node_modules and .briefready database folder. No new packages are needed.

Run `npm run dev` and open the localhost address shown in the terminal. Close older BriefReady tabs. Select Sign in and compare the displayed project ID with the ID under Project settings → General in [Firebase Console](https://console.firebase.google.com/).

1. Click **Check Firebase setup**. This checks the Firebase web key and the current site address against the public Authentication configuration. It cannot test the Google provider or your Google account.
2. In that same project open **Authentication → Sign-in method → Google**. Enable Google, choose a support email and save.
3. In **Authentication → Settings → Authorized domains**, add the hostname you use for development, normally `localhost`. Use the hostname alone.
4. If the checker reports a mismatch, copy apiKey, authDomain, projectId and appId from one registered Firebase Web app into the corresponding FIREBASE_ settings and restart the server.
5. Select **Continue with Google**. When signed in, your profile button replaces Sign in. Reload once and open History to confirm the session persists.

## What the error code means

| Code | Next check |
| --- | --- |
| setup/project | Ensure the four Firebase Web settings come from the same project. |
| setup/domain or auth/unauthorized-domain | Authorize the hostname shown by the setup check. |
| setup/403 | Check the web key's website and API restrictions. Keep the Gemini key separate. |
| auth/operation-not-allowed | Enable the Google provider in this project. |
| auth/popup-blocked | Allow pop-ups for this site. |
| auth/popup-closed-by-user | The popup closed before the browser reported success. Retry from a regular Chrome window, leaving the popup open until it finishes. |
| session/network | Read the accompanying message to identify whether the browser or the server could not connect. |
| session/cookie | Allow cookies for your BriefReady site, then retry using the same hostname. |
| session/project | Verify the server and browser are using the same Firebase project. |
| session/token or session/identity | Check the time on your computer and sign in again with a verified Google account. |

If it still fails, send only the bracketed code and the visible message. Never share .env.local, tokens, keys, cookies or complete network logs. The guest-only standalone HTML demo cannot sign in.
