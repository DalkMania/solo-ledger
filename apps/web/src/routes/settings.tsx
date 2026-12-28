import { createFileRoute } from "@tanstack/react-router";

import { settingsQueryOptions } from "@/lib/queries";
import { SettingsPage } from "@/pages/settings";

export const Route = createFileRoute("/settings")({
  loader: ({ context }) => context.queryClient.query(settingsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Settings | SoloLedger" },
    ],
  }),
  component: SettingsPage,
});
