import { getWebServerEnv } from "@solo-ledger/env/web";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";

export type AuthSession = {
  user: {
    id: string;
    name: string;
    email: string;
  };
  session: {
    id: string;
    expiresAt: string;
  };
} | null;

export const getServerSession = createServerFn({ method: "GET" }).handler(
  async (): Promise<AuthSession> => {
    const incomingHeaders = getRequestHeaders();
    const cookie = incomingHeaders.get("cookie");
    if (!cookie) {
      return null;
    }

    try {
      const res = await fetch(`${getWebServerEnv().API_URL}/api/auth/get-session`, {
        headers: { cookie },
      });

      if (!res.ok) {
        return null;
      }

      const data = (await res.json()) as AuthSession;
      return data?.user ? data : null;
    }
    catch {
      return null;
    }
  },
);

export const getAuthSetupStatus = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ initialized: boolean }> => {
    try {
      const res = await fetch(`${getWebServerEnv().API_URL}/api/auth/setup-status`);
      if (!res.ok) {
        return { initialized: true };
      }
      return (await res.json()) as { initialized: boolean };
    }
    catch {
      return { initialized: true };
    }
  },
);
