import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import type { InvoiceListItem } from "@/lib/queries";

import { Container } from "@/components/layout/container";
import { DataTable } from "@/components/ui/data-table";
import { CreateInvoiceSheet } from "@/features/invoices/create-invoice-sheet";
import { EditInvoiceSheet } from "@/features/invoices/edit-invoice-sheet";
import { getInvoiceColumns } from "@/features/invoices/invoice-columns";
import { MarkPaidDialog } from "@/features/invoices/mark-paid-dialog";
import { SendInvoiceDialog } from "@/features/invoices/send-invoice-dialog";
import {
  clientsQueryOptions,
  invoicesQueryOptions,
  useGenerateInvoicePdfMutation,
  useInvoicesQuery,
} from "@/lib/queries";

export const Route = createFileRoute("/invoices")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(invoicesQueryOptions()),
      context.queryClient.ensureQueryData(clientsQueryOptions()),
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
  const [payingInvoice, setPayingInvoice] = useState<InvoiceListItem | null>(null);
  const [editingInvoice, setEditingInvoice] = useState<InvoiceListItem | null>(null);
  const [emailDialog, setEmailDialog] = useState<{
    invoice: InvoiceListItem;
    mode: "send" | "remind";
  } | null>(null);

  const { data: invoices = [], isLoading } = useInvoicesQuery();
  const generatePdf = useGenerateInvoicePdfMutation();

  const invoiceColumns = useMemo(
    () =>
      getInvoiceColumns({
        isMarkingPaid: id => payingInvoice?.id === id,
        isGeneratingPdf: id => generatePdf.isPending && generatePdf.variables === id,
        onEdit: invoice => setEditingInvoice(invoice),
        onMarkPaid: invoice => setPayingInvoice(invoice),
        onGeneratePdf: id => generatePdf.mutate(id),
        onSendEmail: (invoice, mode) => setEmailDialog({ invoice, mode }),
      }),
    [payingInvoice?.id, generatePdf],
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

      <MarkPaidDialog
        key={payingInvoice
          ? `pay-${payingInvoice.id}`
          : "pay-closed"}
        invoice={payingInvoice}
        onOpenChange={(open) => {
          if (!open)
            setPayingInvoice(null);
        }}
      />

      <EditInvoiceSheet
        key={editingInvoice
          ? `edit-${editingInvoice.id}`
          : "edit-closed"}
        invoice={editingInvoice}
        onOpenChange={(open) => {
          if (!open)
            setEditingInvoice(null);
        }}
      />
      1.
      <SendInvoiceDialog
        key={emailDialog
          ? `${emailDialog.mode}-${emailDialog.invoice.id}`
          : "email-closed"}
        invoice={emailDialog?.invoice ?? null}
        mode={emailDialog?.mode ?? "send"}
        onOpenChange={(open) => {
          if (!open)
            setEmailDialog(null);
        }}
      />
    </Container>
  );
}
