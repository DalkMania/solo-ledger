import { createFileRoute } from "@tanstack/react-router";

import { getAuthSetupStatus } from "@/lib/session";
import { LoginPage } from "@/pages/login";

export const Route = createFileRoute("/login")({
  loader: () => getAuthSetupStatus(),
  head: () => ({
    meta: [
      { title: "Sign In | SoloLedger" },
    ],
  }),
  component: LoginPage,
});
