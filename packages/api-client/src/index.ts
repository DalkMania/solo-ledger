import type { AppType } from "@solo-ledger/api/app";
import type { ClientRequestOptions } from "hono/client";

import { hc } from "hono/client";

export function createApiClient(baseUrl: string = "/", options?: ClientRequestOptions) {
  return hc<AppType>(baseUrl, options);
}

export type ApiClient = ReturnType<typeof createApiClient>;
