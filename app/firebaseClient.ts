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
type Result = { idToken: string } | { message: string };
export async function authenticate(
  config: WebConfig,
  action: Action,
  fields: FormData,
): Promise<Result> {
  const auth = client(config);
  const email = String(fields.get("email") || "").trim();
  const password = String(fields.get("password") || "");
  const name = String(fields.get("name") || "").trim();
  try {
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
    return { idToken: await getIdToken(user, true) };
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (!code) throw error;
    const messages: Record<string, string> = {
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
    throw new Error(
      messages[code] ||
        "Sign-in failed. Check your Firebase configuration and try again.",
    );
  } finally {
    // The application uses its own HttpOnly session after the short-lived exchange.
    if (auth.currentUser) await signOut(auth);
  }
}
