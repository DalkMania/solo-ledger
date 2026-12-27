import type { ReactNode } from "react";

import { HeadContent, Scripts } from "@tanstack/react-router";

export function RootDocument({ children }: { children: ReactNode }) {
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
