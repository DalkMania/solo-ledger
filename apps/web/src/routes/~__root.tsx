import type { QueryClient } from "@tanstack/react-query";

import { createRootRouteWithContext, HeadContent, Outlet } from "@tanstack/react-router";

import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";

export type RouterContext = {
  queryClient: QueryClient;
};

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [
      { title: "SoloLedger — 1099 Invoicing & Tax Reserve Ledger" },
      {
        name: "description",
        content:
          "Local-first 1099 freelance invoicing, IRS Form 1040-ES quarterly tax set-asides, and automated Google Docs PDF generation.",
      },
    ],
  }),
  component: RootLayout,
});

function RootLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <HeadContent />
      <Header />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
