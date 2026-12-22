import { hc, type ClientRequestOptions } from "hono/client";
import type { AppType } from "@solo-ledger/api/app";

export function createApiClient(baseUrl: string = "/", options?: ClientRequestOptions) {
  return hc<AppType>(baseUrl, options);
}

export type ApiClient = ReturnType<typeof createApiClient>;
