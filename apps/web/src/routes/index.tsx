import { createFileRoute } from "@tanstack/react-router";

import { invoicesQueryOptions, statsQueryOptions } from "@/lib/queries";
import { DashboardPage } from "@/pages/dashboard";

const DEFAULT_TAX_YEAR = new Date().getFullYear();

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { year?: number | undefined } => ({
    year: search.year
      ? Number(search.year)
      : undefined,
  }),
  loaderDeps: ({ search: { year } }) => ({
    year: year ?? DEFAULT_TAX_YEAR,
  }),
  loader: ({ context, deps: { year } }) =>
    Promise.all([
      context.queryClient.query(statsQueryOptions(year)),
      context.queryClient.query(invoicesQueryOptions()),
    ]),
  head: ({ loaderData }) => ({
    meta: [
      {
        title: `${loaderData?.[0]?.taxYear ?? DEFAULT_TAX_YEAR} 1099 Overview | SoloLedger`,
      },
    ],
  }),
  component: DashboardPage,
});
