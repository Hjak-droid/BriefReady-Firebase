"use client";
import { getApps, initializeApp } from "firebase/app";
import {
  initializeAuth,
  inMemoryPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
  getIdToken,
} from "firebase/auth";

export type WebConfig = {
  apiKey: string;
  appId: string;
  authDomain: string;
  projectId: string;
};
function client(config: WebConfig) {
  const name = "briefready-" + config.projectId;
  const app =
    getApps().find((a) => a.name === name) ?? initializeApp(config, name);
  return initializeAuth(app, {
    persistence: inMemoryPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
}
type Action = "google" | "signin" | "signup" | "reset";
type Result<T> = { profile: T } | { message: string };
export async function authenticate<T>(
  config: WebConfig,
  action: Action,
  fields: FormData,
  exchange: (token: string) => Promise<T>,
): Promise<Result<T>> {
  let auth: ReturnType<typeof client> | undefined;
  const email = String(fields.get("email") || "").trim();
  const password = String(fields.get("password") || "");
  const name = String(fields.get("name") || "").trim();
  try {
    auth = client(config);
    if (action === "reset") {
      try {
        await sendPasswordResetEmail(auth, email);
      } catch (err) {
        if ((err as { code?: string }).code !== "auth/user-not-found")
          throw err;
      }
      return {
        message:
          "If this email has a password account, check your inbox for a reset link.",
      };
    }
    if (action === "signup" && !name) throw new Error("Enter a display name.");
    const credential =
      action === "google"
        ? await signInWithPopup(auth, new GoogleAuthProvider())
        : action === "signup"
          ? await createUserWithEmailAndPassword(auth, email, password)
          : await signInWithEmailAndPassword(auth, email, password);
    const user = credential.user;
    if (action === "signup") await updateProfile(user, { displayName: name });
    if (!user.emailVerified) {
      if (action === "google")
        throw new Error(
          "Choose a Google account with a verified email address.",
        );
      try {
        await sendEmailVerification(user);
      } catch {
        throw new Error(
          "The verification email could not be sent. Wait a few minutes, then sign in with your email and password to retry.",
        );
      }
      return {
        message:
          "Check your inbox or spam folder. Open the verification link, then sign in here. Signing in before verification requests a new link.",
      };
    }
    // signInWithPopup has already obtained a fresh ID token. Avoid another
    // network round trip that could fail before the app receives it.
    const token = await getIdToken(user);
    return { profile: await exchange(token) };
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (!code) throw error;
    const messages: Record<string, string> = {
      "auth/configuration-not-found":
        "Start Authentication in this Firebase project and enable Google.",
      "auth/invalid-api-key":
        "Check FIREBASE_API_KEY against your Firebase Web app settings.",
      "auth/app-not-authorized":
        "Check the Firebase Web API key and its website restrictions.",
      "auth/web-storage-unsupported":
        "Allow site data in this browser or use a regular Chrome window.",
      "auth/cancelled-popup-request":
        "Another window interrupted sign-in. Close other login windows, then try once.",
      "auth/invalid-oauth-client-id":
        "Check the Google provider settings for this Firebase project.",
      "auth/internal-error":
        "Firebase could not complete the Google connection. Check the provider settings and try a regular browser window.",
      "auth/invalid-auth-event":
        "The login window could not return to BriefReady. Check your auth domain and try again.",
      "auth/email-already-in-use":
        "Try signing in with that email or use Forgot password.",
      "auth/invalid-email": "Enter a valid email address.",
      "auth/invalid-credential":
        "Check your email and password, or use Google if you registered with it.",
      "auth/user-disabled": "This account is disabled.",
      "auth/weak-password": "Choose a stronger password.",
      "auth/password-does-not-meet-requirements":
        "Choose a stronger password that meets this project's password policy.",
      "auth/popup-closed-by-user":
        "The Google window closed before sign-in finished.",
      "auth/popup-blocked": "Allow pop-ups for this site and try again.",
      "auth/unauthorized-domain":
        "Add this website’s domain to Firebase Authentication’s authorized domains.",
      "auth/operation-not-allowed":
        "Enable this sign-in provider in Firebase Authentication.",
      "auth/too-many-requests":
        "Too many requests. Wait a few minutes before trying again.",
      "auth/network-request-failed":
        "Check your internet connection and try again.",
      "auth/account-exists-with-different-credential":
        "Sign in with the provider you used when creating this account.",
    };
    const safeCode = /^auth\/[a-z0-9-]{1,70}$/.test(code)
      ? code
      : "auth/unknown";
    throw new Error(
      (messages[safeCode] ||
        "Firebase could not complete sign-in. Check the Google provider and Web app settings.") +
        " [" +
        safeCode +
        "]",
    );
  } finally {
    // Cleanup happens after the server handoff, and cannot hide its outcome.
    if (auth?.currentUser) await signOut(auth).catch(() => {});
  }
}
