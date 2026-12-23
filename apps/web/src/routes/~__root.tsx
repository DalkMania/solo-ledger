import type { QueryClient } from "@tanstack/react-query";

import { createRootRouteWithContext, Link, Outlet } from "@tanstack/react-router";

export type RouterContext = {
  queryClient: QueryClient;
};

const CURRENT_YEAR = new Date().getFullYear();

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
});

function RootLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b bg-card/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <Link to="/" search={{}} className="group flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 transition-colors group-hover:bg-emerald-500/20">
              <svg
                xmlns="http://w3.org"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <rect width="16" height="20" x="4" y="2" rx="2" />
                <line x1="8" x2="16" y1="7" y2="7" />
                <line x1="8" x2="16" y1="11" y2="11" />
                <line x1="8" x2="12" y1="15" y2="15" />
                <path d="M15 15.5l1.5 1.5L19 14" />
              </svg>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-bold tracking-tight text-foreground">
                Solo
                <span className="text-emerald-400">Ledger</span>
              </span>
              <span className="hidden rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground sm:inline-block">
                1099
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-2">
            <Link
              to="/"
              search={{}}
              className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground [&.active]:bg-emerald-500/10 [&.active]:text-emerald-400"
            >
              1099 Overview
            </Link>
            <Link
              to="/invoices"
              className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground [&.active]:bg-emerald-500/10 [&.active]:text-emerald-400"
            >
              Invoices
            </Link>
            <Link
              to="/clients"
              className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground [&.active]:bg-emerald-500/10 [&.active]:text-emerald-400"
            >
              Clients
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t bg-card/40">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-6 py-4 text-xs text-muted-foreground sm:flex-row">
          <p>
            &copy;
            {CURRENT_YEAR}
            {" "}
            SoloLedger. Built for independent 1099 contractors.
          </p>
          <p className="tabular-nums">Cash-Basis Ledger &bull; IRS 1040-ES Ready</p>
        </div>
      </footer>
    </div>
  );
}
