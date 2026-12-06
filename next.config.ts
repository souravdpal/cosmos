import type { NextConfig } from "next";

const allowedDevelopmentOrigins = (process.env.NEXT_ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  devIndicators: false,
  serverExternalPackages: ["argon2"],
  allowedDevOrigins: allowedDevelopmentOrigins,
  experimental: {
    agentFeedback: true,
    serverActions: {
      allowedOrigins: allowedDevelopmentOrigins,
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
