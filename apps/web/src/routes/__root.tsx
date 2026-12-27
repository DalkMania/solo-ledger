import type { QueryClient } from "@tanstack/react-query";

import { createRootRouteWithContext, redirect } from "@tanstack/react-router";

import type { AuthSession } from "@/lib/session";

import { AppShell } from "@/components/layout/app-shell";
import { RootDocument } from "@/components/layout/root-document";
import { RootErrorFallback, RootNotFound } from "@/components/layout/root-error-boundary";
import { getServerSession } from "@/lib/session";
import appCss from "@/styles/app.css?url";

export type RouterContext = {
  queryClient: QueryClient;
  session?: AuthSession;
};

export const Route = createRootRouteWithContext<RouterContext>()({
  beforeLoad: async ({ location }) => {
    const session = await getServerSession();
    const isLoginPage = location.pathname === "/login";

    if (!session && !isLoginPage) {
      throw redirect({ to: "/login" });
    }

    if (session && isLoginPage) {
      throw redirect({ to: "/" });
    }

    return { session };
  },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "SoloLedger" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
    ],
  }),
  errorComponent: RootErrorFallback,
  notFoundComponent: RootNotFound,
  shellComponent: RootDocument,
  component: AppShell,
});
