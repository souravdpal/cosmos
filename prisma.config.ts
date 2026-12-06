import { config } from "dotenv";
import { defineConfig, env } from "prisma/config";

config({ path: ".env.local" });

export default defineConfig({
  schema: "prisma/test.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Use Neon's direct connection for schema operations; the app runtime
    // keeps using the pooled DATABASE_URL in lib/config/prisma.ts.
    url: process.env.DATABASE_URL_UNPOOLED || env("DATABASE_URL"),
  },
});
