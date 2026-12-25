import { Link } from "@tanstack/react-router";

import { Container } from "./container";
import { Logo } from "./logo";
import { SignOutButton } from "./sign-out-button";

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b bg-card/80 backdrop-blur">
      <Container className="mx-auto flex items-center justify-between px-6 py-3.5">
        <Link to="/" search={{}} className="group flex items-center gap-2.5">
          <Logo />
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
          <Link
            to="/expenses"
            className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground [&.active]:bg-emerald-500/10 [&.active]:text-emerald-400"
          >
            Expenses
          </Link>
          <Link
            to="/settings"
            className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground [&.active]:bg-emerald-500/10 [&.active]:text-emerald-400"
          >
            Settings
          </Link>
          <SignOutButton />
        </nav>
      </Container>
    </header>
  );
}
