import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  // Keep a fresh Vercel import usable before the production secrets are added.
  env: {
    NEXT_PUBLIC_LOCAL_ONLY: process.env.NEXT_PUBLIC_LOCAL_ONLY ||
      (process.env.VERCEL === "1" &&
       !(process.env.GEMINI_API_KEY &&
         ((process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) ||
          (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN)))
       ? "true" : "false"),
  },
  // Bundle the Firebase dependency chain for runtimes that disable require(ESM).
  transpilePackages: ["firebase-admin", "jwks-rsa", "jose"],
};
export default config;
