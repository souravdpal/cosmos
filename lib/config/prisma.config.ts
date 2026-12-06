import "dotenv/config";
import type { PrismaConfig } from "prisma";
import { env } from "prisma/config";

export default {
  // The Cosmos models live in test.prisma. Pointing at schema.prisma here
  // made Prisma CLI commands operate on an empty schema and skip new tables.
  schema: "prisma/test.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
} satisfies PrismaConfig;
