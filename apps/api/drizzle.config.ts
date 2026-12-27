import env from "@solo-ledger/env/api";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  out: "./src/db/migrations",
  schema: "./src/db/schema/index.ts",
  dialect: "sqlite",
  dbCredentials: {
    url: env.DATABASE_URL ?? "file:local.db",
  },
});
