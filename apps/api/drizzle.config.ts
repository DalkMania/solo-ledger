import env from "@solo-ledger/env/api";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  out: "./src/db/migrations",
  schema: "./src/db/schema/index.ts",
  dialect: "turso",
  dbCredentials: {
    url: env.DATABASE_URL ?? "file:local.db",
    authToken: env.DATABASE_AUTH_TOKEN,
  },
});
