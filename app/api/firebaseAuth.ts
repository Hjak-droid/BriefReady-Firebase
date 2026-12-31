import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { z } from "zod";

export function webConfig() {
  const apiKey = process.env.FIREBASE_API_KEY?.trim();
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const authDomain = process.env.FIREBASE_AUTH_DOMAIN?.trim();
  const appId = process.env.FIREBASE_APP_ID?.trim();
  if (
    !apiKey ||
    !projectId ||
    !appId ||
    !authDomain ||
    !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId) ||
    authDomain !== projectId + ".firebaseapp.com" ||
    !appId.includes(":web:") ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST
  )
    return null;
  // Only web configuration is returned. Never spread process.env into this object.
  return { apiKey, projectId, authDomain, appId };
}

export function tokenVerifier(projectId: string) {
  const name = "briefready-" + projectId;
  const app =
    getApps().find((a) => a.name === name) ??
    initializeApp({ projectId }, name);
  return getAuth(app);
}

export async function verifyIdentity(projectId: string, token: string) {
  const data = await tokenVerifier(projectId).verifyIdToken(token);
  const now = Math.floor(Date.now() / 1000);
  const email = z.string().trim().max(254).email().safeParse(data.email);
  if (
    data.aud !== projectId ||
    data.iss !== "https://securetoken.google.com/" + projectId ||
    !data.uid ||
    data.uid !== data.sub ||
    !email.success ||
    data.email_verified !== true ||
    !["google.com", "password"].includes(data.firebase?.sign_in_provider) ||
    data.firebase?.tenant ||
    !Number.isFinite(data.auth_time) ||
    data.auth_time > now + 30 ||
    now - data.auth_time > 300 ||
    !Number.isFinite(data.exp) ||
    data.exp <= now
  )
    return null;
  const name =
    typeof data.name === "string" ? data.name.trim().slice(0, 60) : "";
  return {
    user: {
      id: data.uid,
      email: email.data.toLowerCase(),
      name: name || email.data.split("@")[0].slice(0, 60),
    },
    lifetime: Math.min(3600, data.exp - now),
  };
}
