# BriefReady Google sign-in update

Use this with the BriefReady-Firebase project. Stop the development server with Ctrl+C. Extract the ZIP, then copy the app and tests folders into the folder containing package.json. Merge the folders and replace the matching files. Keep the existing .env.local file, node_modules and .briefready database folder. No new packages are needed.

1. In [Firebase Console](https://console.firebase.google.com/), open **Project settings → General**. Check that the four Firebase values in `.env.local` match one registered web app. For production, check the environment variables in Vercel.
2. Open **Authentication → Sign-in method → Google**. Enable Google, choose a support email and save.
3. In **Authentication → Settings → Authorized domains**, add the hostname you use, typically `localhost` for development and your public hostname for production.
4. Run `npm run dev` and open the address shown in the terminal. Redeploy after changing production environment variables.
5. Select **Sign in → Continue with Google**. When signed in, your profile button replaces Sign in. Reload once and open History to confirm the session persists.

## What the error code means

| Code | Next check |
| --- | --- |
| auth/unauthorized-domain | Authorize the hostname in your browser's address bar. |
| auth/app-not-authorized or auth/invalid-api-key | Check the web key and its website and API restrictions. |
| auth/operation-not-allowed | Enable the Google provider in this project. |
| auth/popup-blocked | Allow pop-ups for this site. |
| auth/popup-closed-by-user | The popup closed before the browser reported success. Retry from a regular Chrome window, leaving the popup open until it finishes. |
| session/network | Read the accompanying message to identify whether the browser or the server could not connect. |
| session/cookie | Allow cookies for your BriefReady site, then retry using the same hostname. |
| session/project | Verify the server and browser are using the same Firebase project. |
| session/token or session/identity | Check the time on your computer and sign in again with a verified Google account. |

If it still fails, send only the bracketed code and the visible message. Never share .env.local, tokens, keys, cookies or complete network logs. The guest-only standalone HTML demo cannot sign in.
