import { createFileRoute } from "@tanstack/react-router";

import { clientsQueryOptions } from "@/lib/queries";
import { ClientsPage } from "@/pages/clients";

export const Route = createFileRoute("/clients")({
  loader: ({ context }) => context.queryClient.query(clientsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Clients | SoloLedger" },
      {
        name: "description",
        content: "Manage client billing contacts, addresses, and default hourly or flat rates.",
      },
    ],
  }),
  component: ClientsPage,
});
