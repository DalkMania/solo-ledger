import { createApiClient } from "@solo-ledger/api-client";

// Uses relative '/' so Vite proxies '/api/*' to Hono on :3000
export const api = createApiClient("");
