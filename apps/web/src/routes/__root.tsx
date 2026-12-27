import type { QueryClient } from "@tanstack/react-query";
import type { ErrorComponentProps } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { createRootRouteWithContext, HeadContent, Link, Outlet, redirect, Scripts, useRouter } from "@tanstack/react-router";

import type { AuthSession } from "@/lib/session";

import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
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
  component: RootLayout,
});

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen grid grid-rows-[auto_1fr_auto] h-full bg-background text-foreground antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootLayout() {
  const { session } = Route.useRouteContext();

  if (!session) {
    return (
      <>
        <Outlet />
        <Toaster position="bottom-right" />
      </>
    );
  }

  return (
    <>
      <Header />
      <main>
        <Outlet />
      </main>
      <Footer />
      <Toaster position="bottom-right" />
    </>
  );
}

function RootErrorFallback({ error, reset }: ErrorComponentProps) {
  const router = useRouter();

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-bold tracking-tight">Unable to load workspace</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {error instanceof Error
          ? error.message
          : "An unexpected error occurred while connecting to the API."}
      </p>
      <div className="flex gap-2">
        <Button
          type="button"
          onClick={() => {
            reset();
            void router.invalidate();
          }}
        >
          Retry
        </Button>
        <Link to="/" className={buttonVariants({ variant: "outline" })}>
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}

function RootNotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-bold tracking-tight">Page Not Found</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        The page you requested does not exist in SoloLedger.
      </p>
      <Link to="/" className={buttonVariants({ variant: "default" })}>
        Back to Dashboard
      </Link>
    </div>
  );
}
