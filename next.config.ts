import type { NextConfig } from "next";

const allowedDevelopmentOrigins = (process.env.NEXT_ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const productionOrigins = [
  process.env.APP_URL,
  process.env.NEXT_PUBLIC_APP_URL,
  process.env.VERCEL_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
].flatMap((value) => {
  if (!value) return [];
  try { return [new URL(value.includes("://") ? value : `https://${value}`).host]; }
  catch { return []; }
});
const allowedActionOrigins = [...new Set([...allowedDevelopmentOrigins, ...productionOrigins])];

const nextConfig: NextConfig = {
  devIndicators: false,
  serverExternalPackages: ["argon2"],
  allowedDevOrigins: allowedDevelopmentOrigins,
  experimental: {
    agentFeedback: true,
    serverActions: {
      allowedOrigins: allowedActionOrigins,
    },
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    // Keep Next's workspace root inside this repository. Otherwise Turbopack
    // may walk up to /home/sourav and pick up an unrelated lockfile.
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      {
        source: "/signup",
        destination: "/outh/u/signup",
        permanent: false,
      },
      {
        source: "/login",
        destination: "/outh/u/login",
        permanent: false,
      },
      {
        source: "/",
        destination: "/home",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
