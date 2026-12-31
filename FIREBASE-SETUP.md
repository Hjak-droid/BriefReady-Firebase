# BriefReady | Google sign-in and verified email

Use the Next.js app in this folder with Node.js 24. The standalone HTML preview and the earlier hosted demo are separate.

## 1. Create your Firebase Web app

1. Sign in to [Firebase Console](https://console.firebase.google.com/). Create a project or select a dedicated project for BriefReady. Google Analytics is optional.
2. In Project Overview, choose **Add app** and the **Web** icon marked **</>**. Register the app as BriefReady. Firebase Hosting is optional.
3. Find the **firebaseConfig** object under the SDK setup instructions. You can return to it under **Project settings → General → Your apps → SDK setup and configuration → Config**.
4. In **Authentication**, click **Get started** if prompted. In **Sign-in method**, enable **Google**, select your support email and save. Also enable **Email/Password** and save. Leave the separate passwordless email-link setting off for this workflow.
5. In **Authentication → Settings → Authorized domains**, add **localhost** if absent. Use the hostname alone. Add your actual site hostname when deploying. For production use a separate project without development domains.
6. In **Authentication → Settings → Password policy**, you can require at least 12 characters to match BriefReady's sign-up form. In **Templates** you can customize verification and password reset emails.

## 2. Set the four values

In VS Code, open the folder containing package.json. If you have a previous .env.local, copy it here and keep your Gemini settings. Otherwise copy .env.example to .env.local. Make sure Windows has not added a .txt extension. Enter values using the following mapping.

| Field in firebaseConfig | Name in .env.local |
| --- | --- |
| apiKey | FIREBASE_API_KEY |
| authDomain | FIREBASE_AUTH_DOMAIN |
| projectId | FIREBASE_PROJECT_ID |
| appId | FIREBASE_APP_ID |

Use the web app's exact values, without commas or JavaScript braces. This edition expects the standard project-id.firebaseapp.com authDomain. The project ID differs from the app ID and project number. Do not put a Gemini key, Google OAuth client secret or service account JSON in these fields. The four Firebase Web values are sent to the browser. Never share .env.local.

## 3. Start BriefReady

Open the VS Code terminal in the folder containing package.json.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). If Next.js picked a different port, open the address printed in the terminal. Restart after changing .env.local.

## 4. Test with two separate addresses

- **Google** — Select Sign in, choose Continue with Google and pick a Google account. First use creates the profile. Save a sample project, sign out and sign in again to verify it reopens.
- **Email** — Use another address you control. Choose Sign up, enter your display name, email and a unique password of 12–128 characters. Check your inbox and spam folder. Click the verification link and return to the app to sign in. Trying to sign in before verification requests another verification email, subject to Firebase limits. A record can appear in Firebase Users before verification, but the BriefReady account session is withheld.
- **Password reset** — On Sign in, enter your email and select Forgot password. Open the reset email and choose a new password.
- **Separation** — Check that one test account cannot see the other account's projects. The Firebase Authentication Users list shows the identities. Project contents are stored on the BriefReady server.

## If something goes wrong

| Symptom | Check |
| --- | --- |
| No sign-in buttons | Start the Next.js server. The HTML demo is guest-only. |
| Setup message | Verify all four fields are from the same Web app and restart the server. |
| Popup blocked or domain unauthorized | Allow the Google popup and check the hostname under Authorized domains. |
| Email does not arrive | Check spam and spelling, then wait before retrying. Use the newest email. Check Firebase Authentication templates and provider settings. |
| Already registered | Try the original sign-in method or password reset. Do not assume two providers create separate accounts for the same email. |
| Missing old projects | Old local identities are separate. Keep the earlier installation and its .briefready directory to access them. Export the work there. No account is automatically linked by email. |

## Data and verification

Firebase handles login and password recovery. BriefReady uses the Firebase Admin SDK with an explicit project ID to verify ID tokens on the server. It checks the sign-in provider, email verification and recent authentication before issuing its own HttpOnly cookie. No service account private key is included. The server needs internet access to verify Firebase signatures. This edition does not use Firestore.

The session lasts up to one hour. Sign out explicitly on shared devices. Firebase account changes and revocations do not immediately invalidate an already-issued BriefReady session. The project files and database need a persistent server. Keep .briefready private and backed up. The old local-only mode can be used separately by setting BRIEFREADY_AUTH=local and restarting. This intentionally disables Firebase verification. Leave that setting absent for verified accounts.

Use HTTPS for public hosting, restrict API usage, protect the guest Gemini endpoint and review session revocation needs before public deployment. The included tests simulate successful provider identities. Live Google login, inbox delivery and password reset must be verified against your project.

## Official guides

- [Register a Firebase web app](https://firebase.google.com/docs/web/setup)
- [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin)
- [Email and password](https://firebase.google.com/docs/auth/web/password-auth)
- [Verification and password reset](https://firebase.google.com/docs/auth/web/manage-users)
- [Server token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens)
