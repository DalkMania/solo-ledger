import { Link, Outlet, createRootRouteWithContext } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";

export interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
});

function RootLayout() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <span className="text-lg font-semibold tracking-tight text-emerald-400">SoloLedger</span>
          <nav className="flex gap-6 text-sm font-medium text-slate-300">
            <Link to="/" className="hover:text-white [&.active]:text-emerald-400">
              1099 Overview
            </Link>
            <Link to="/invoices" className="hover:text-white [&.active]:text-emerald-400">
              Invoices
            </Link>
            <Link to="/clients" className="hover:text-white [&.active]:text-emerald-400">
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
