import { serve } from "@hono/node-server";
import { buildApp } from "./app.js";
import { createDb } from "./db/index.js";

const port = Number(process.env.PORT ?? 3000);
const db = createDb(process.env.DATABASE_URL ?? "file:local.db", process.env.DATABASE_AUTH_TOKEN);
const app = buildApp(db);

console.log(`SoloLedger API running on http://localhost:${port}`);
console.log(`OpenAPI Scalar docs at http://localhost:${port}/reference`);

serve({
  fetch: app.fetch,
  port,
});
