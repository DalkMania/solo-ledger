import type { ApiClient } from "@solo-ledger/api-client";

import { createApiClient } from "@solo-ledger/api-client";
import { getWebServerEnv } from "@solo-ledger/env/web";

function resolveBaseUrl(): string {
  if (typeof window === "undefined") {
    return getWebServerEnv().API_URL;
  }
  return window.location.origin;
}

export const api: ApiClient = createApiClient(resolveBaseUrl());
