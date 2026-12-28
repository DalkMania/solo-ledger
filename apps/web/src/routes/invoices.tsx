import { createFileRoute } from "@tanstack/react-router";

import {
  clientsQueryOptions,
  invoicesQueryOptions,
} from "@/lib/queries";
import { InvoicesPage } from "@/pages/invoices";

export const Route = createFileRoute("/invoices")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.query(invoicesQueryOptions()),
      context.queryClient.query(clientsQueryOptions()),
    ]),
  head: () => ({
    meta: [
      { title: "Invoices | SoloLedger" },
      {
        name: "description",
        content: "Create hourly or flat-rate invoices, export PDFs, and record 1099 payments.",
      },
    ],
  }),
  component: InvoicesPage,
});
