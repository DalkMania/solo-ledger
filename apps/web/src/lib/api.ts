import type { ApiClient } from "@solo-ledger/api-client";

import { createApiClient } from "@solo-ledger/api-client";
import { getWebServerEnv } from "@solo-ledger/env/web";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";

const serverFetch = createIsomorphicFn()
  .server(async (input: RequestInfo | URL, init?: RequestInit) => {
    const incomingHeaders = getRequestHeaders();
    const headers = new Headers(init?.headers);
    const cookie = incomingHeaders.get("cookie");
    if (cookie) {
      headers.set("cookie", cookie);
    }
    return fetch(input, { ...init, headers });
  })
  .client(async (input: RequestInfo | URL, init?: RequestInit) => {
    return fetch(input, { ...init, credentials: "include" });
  });

function resolveBaseUrl(): string {
  if (typeof window === "undefined") {
    return getWebServerEnv().API_URL;
  }
  return window.location.origin;
}

export const api: ApiClient = createApiClient(resolveBaseUrl(), {
  fetch: serverFetch,
});
