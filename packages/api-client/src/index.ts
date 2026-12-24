import type { AppType } from "@solo-ledger/api/app";
import type { ClientRequestOptions } from "hono/client";

import { hc } from "hono/client";

export type ApiClient = ReturnType<typeof hc<AppType>>;

export function createApiClient(baseUrl: string = "/", options?: ClientRequestOptions): ApiClient {
  return hc<AppType>(baseUrl, options);
}
