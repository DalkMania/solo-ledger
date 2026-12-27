/* eslint-disable no-console */
import { serve } from "@hono/node-server";
import { env } from "@solo-ledger/env/api";

import { createRuntimeApp } from "./create-runtime-app.js";

const app = createRuntimeApp();

console.log(`SoloLedger API running on http://localhost:${env.PORT}`);
console.log(`OpenAPI Scalar docs at http://localhost:${env.PORT}/reference`);

serve({
  fetch: app.fetch,
  port: env.PORT,
});
