import type { QueryClient } from "@tanstack/react-query";

import { createRootRouteWithContext, Link, Outlet } from "@tanstack/react-router";

export type RouterContext = {
  queryClient: QueryClient;
};

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
});

function RootLayout() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-card/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <span className="text-lg font-semibold tracking-tight text-emerald-400">SoloLedger</span>
          <nav className="flex gap-6 text-sm font-medium text-muted-foreground">
            <Link to="/" search={{}} className="transition-colors hover:text-foreground [&.active]:text-emerald-400">
              1099 Overview
            </Link>
            <Link to="/invoices" className="transition-colors hover:text-foreground [&.active]:text-emerald-400">
              Invoices
            </Link>
            <Link to="/clients" className="transition-colors hover:text-foreground [&.active]:text-emerald-400">
              Clients
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
