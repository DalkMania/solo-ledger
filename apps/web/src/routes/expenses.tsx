import { createFileRoute } from "@tanstack/react-router";

import { expensesQueryOptions } from "@/lib/queries";
import { ExpensesPage } from "@/pages/expenses";

export const Route = createFileRoute("/expenses")({
  loader: ({ context }) => context.queryClient.query(expensesQueryOptions()),
  head: () => ({
    meta: [
      { title: "Work Expenses | SoloLedger" },
    ],
  }),
  component: ExpensesPage,
});
