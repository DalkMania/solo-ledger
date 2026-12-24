import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { Container } from "@/components/layout/container";
import { DataTable } from "@/components/ui/data-table";
import { CreateInvoiceSheet } from "@/features/invoices/create-invoice-sheet";
import { getInvoiceColumns } from "@/features/invoices/invoice-columns";
import {
  clientsQueryOptions,
  invoicesQueryOptions,
  useGenerateInvoicePdfMutation,
  useInvoicesQuery,
  useMarkInvoicePaidMutation,
} from "@/lib/queries";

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

type StatusFilter = "all" | "unpaid" | "paid";

function InvoicesPage() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const { data: invoices = [], isLoading } = useInvoicesQuery();
  const markPaid = useMarkInvoicePaidMutation();
  const generatePdf = useGenerateInvoicePdfMutation();

  const invoiceColumns = useMemo(
    () =>
      getInvoiceColumns({
        isMarkingPaid: id => markPaid.isPending && markPaid.variables === id,
        isGeneratingPdf: id => generatePdf.isPending && generatePdf.variables === id,
        onMarkPaid: id => markPaid.mutate(id),
        onGeneratePdf: id => generatePdf.mutate(id),
      }),
    [markPaid, generatePdf],
  );

  const filteredInvoices = useMemo(() => {
    if (statusFilter === "paid") {
      return invoices.filter(inv => inv.status === "paid");
    }
    if (statusFilter === "unpaid") {
      return invoices.filter(inv => inv.status !== "paid");
    }
    return invoices;
  }, [invoices, statusFilter]);

  return (
    <Container>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Invoices</h1>
            <p className="text-sm text-muted-foreground">
              Create hourly or flat-rate invoices, export Google Docs PDFs, and record payments
            </p>
          </div>

          <CreateInvoiceSheet />
        </div>

        {isLoading
          ? (
              <div className="text-muted-foreground">Loading invoices...</div>
            )
          : (
              <DataTable
                columns={invoiceColumns}
                data={filteredInvoices}
                searchColumn="invoiceNumber"
                searchPlaceholder="Filter by invoice #..."
                initialSorting={[
                  { id: "invoiceNumber", desc: false },
                ]}
                emptyMessage="No invoices match this filter."
                toolbarSlot={(
                  <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
                    {(["all", "unpaid", "paid"] as const).map(tab => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setStatusFilter(tab)}
                        className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors ${
                          statusFilter === tab
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                )}
              />
            )}
      </div>
    </Container>
  );
}
