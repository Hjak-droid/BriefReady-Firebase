# Deploy BriefReady on Vercel

## Run a first demo

1. Make sure the production branch includes this file. In [Vercel](https://vercel.com/new), import the existing GitHub repository. Use the project root, Next.js and the default install, build and output settings. The project selects Node.js 24.x.
2. Keep Vercel's system environment variables enabled. The server uses `VERCEL=1` to select cloud storage.
3. Deploy. With no production credentials, open **New brief**, choose an example, analyze it locally and download the result. This checks the guest workflow without sending text to Gemini.

## Enable the full product

1. Open **Storage** in the Vercel project and connect an [Upstash Redis](https://upstash.com/docs/redis/howto/vercelintegration) database for Production. Choose a suitable region near the function and review the plan before confirming. Use a dedicated persistent database with eviction disabled. Keep the default variable prefix. The adapter accepts either `KV_REST_API_URL` and `KV_REST_API_TOKEN` or `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. Use the read-write token. Use separate credentials for previews.
2. In **Settings → Environment Variables**, add these exact names for Production, using the matching values from your local configuration.

| Variable | Value |
| --- | --- |
| `FIREBASE_API_KEY` | Firebase Web app API key |
| `FIREBASE_AUTH_DOMAIN` | Existing Firebase domain ending in .firebaseapp.com |
| `FIREBASE_PROJECT_ID` | Firebase project ID |
| `FIREBASE_APP_ID` | Firebase Web app ID |
| `GEMINI_API_KEY` | Server-only Gemini key |
| `GEMINI_MODEL` | Optional model override |

3. In [Firebase Console](https://console.firebase.google.com/), open **Authentication → Settings → Authorized domains**. Add your stable production hostname without the protocol or path. Keep the existing Firebase auth domain value. If the Firebase Web key has website restrictions, allow the production origin there too. Leave Google and Email/Password enabled.
4. In Vercel, **Deployments → Redeploy** the latest production commit. Rebuild after every environment change. The browser-only default is selected at build time if either Gemini or storage settings are absent. Keep credentials out of Git, logs and screenshots.
5. Open the production URL in a signed-out window. Check the guest example, then Google sign-in, refresh, analyze a fictional request with Gemini, save, sign out and sign back in. Confirm history survives a redeploy and another user cannot see the saved brief. Test email verification and reset separately.

## Data and limits

Firebase handles identity. The server stores a verified user profile in Redis under a hash of a random session token for up to an hour. Account saves include original text, analysis and edits, even for browser-only analyses. Projects are keyed by Firebase UID and remain until deleted. SQLite files and browser guest history stay where they were created. No existing local data is uploaded. Account history is limited to 3 MB per user to fit the server response. Export old briefs before deleting them.

Gemini receives the request only when selected. The hosted route allows five valid AI requests per IP per minute using a short-lived hashed counter. Many people on one network share that limit. Configure provider quotas and monitor usage before sharing a public link. This limit does not cap total spend.

## Troubleshooting

- If only Browser mode appears, check both the Gemini key and the storage variables for the production environment, then redeploy.
- If sign-in is unavailable, verify the four Firebase values, the authorized hostname and the storage connection. See the [Google sign-in guide](GOOGLE-SIGNIN.md) for troubleshooting.
- If storage fails, the app keeps guest analysis available. It will not save account data to temporary files.
