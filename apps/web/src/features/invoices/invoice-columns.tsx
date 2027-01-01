import type { ColumnDef } from "@tanstack/react-table";

import { getEffectiveInvoiceStatus } from "@solo-ledger/shared";
import { ArrowUpDown, BellRing, CheckCircle2, ExternalLink, FileText, Loader2, Mail, MoreHorizontal, Pencil } from "lucide-react";

import type { InvoiceListItem } from "@/lib/queries";

import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { formatCurrency } from "@/lib/format";

import { InvoiceStatusBadge } from "./invoice-status-badge";

type InvoiceColumnsActions = {
  isMarkingPaid: (id: string) => boolean;
  isGeneratingPdf: (id: string) => boolean;
  onEdit: (invoice: InvoiceListItem) => void;
  onMarkPaid: (invoice: InvoiceListItem) => void;
  onGeneratePdf: (id: string) => void;
  onSendEmail: (invoice: InvoiceListItem, mode: "send" | "remind") => void;
};

export function getInvoiceColumns({
  isMarkingPaid,
  isGeneratingPdf,
  onEdit,
  onMarkPaid,
  onGeneratePdf,
  onSendEmail,
}: InvoiceColumnsActions): ColumnDef<InvoiceListItem>[] {
  return [
    {
      accessorKey: "invoiceNumber",
      header: ({ column }) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-3 h-8"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Invoice #
          <ArrowUpDown className="ml-1.5 h-3.5 w-3.5" />
        </Button>
      ),
      cell: ({ row }) => <span className="font-medium tabular-nums">{row.original.invoiceNumber}</span>,
    },
    {
      id: "clientName",
      accessorFn: row => row.client.name,
      header: "Client",
      cell: ({ row }) => <span>{row.original.client.name}</span>,
    },
    {
      accessorKey: "issueDate",
      header: ({ column }) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-3 h-8"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Issued
          <ArrowUpDown className="ml-1.5 h-3.5 w-3.5" />
        </Button>
      ),
      cell: ({ row }) => <span className="tabular-nums text-muted-foreground">{row.original.issueDate}</span>,
    },
    {
      accessorKey: "dueDate",
      header: "Due",
      cell: ({ row }) => {
        const { status } = getEffectiveInvoiceStatus(row.original);
        return (
          <span className={status === "overdue"
            ? "font-medium tabular-nums text-rose-400"
            : "tabular-nums text-muted-foreground"}
          >
            {row.original.dueDate}
          </span>
        );
      },
    },
    {
      accessorKey: "subtotalCents",
      header: ({ column }) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-3 h-8"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Amount
          <ArrowUpDown className="ml-1.5 h-3.5 w-3.5" />
        </Button>
      ),
      cell: ({ row }) => <span className="font-medium tabular-nums">{formatCurrency(row.original.subtotalCents)}</span>,
    },
    {
      accessorKey: "taxReserveCents",
      header: "Tax Reserve",
      cell: ({ row }) => (
        <span className="tabular-nums text-amber-400">{formatCurrency(row.original.taxReserveCents)}</span>
      ),
    },
    {
      id: "status",
      accessorFn: row => getEffectiveInvoiceStatus(row).status,
      header: "Status",
      cell: ({ row }) => {
        const { status, daysOverdue } = getEffectiveInvoiceStatus(row.original);
        const { paidDate, sentAt, lastReminderSentAt } = row.original;

        return (
          <div className="flex flex-col items-start gap-0.5">
            <InvoiceStatusBadge status={status} daysOverdue={daysOverdue} />
            {paidDate
              ? (
                  <span className="text-[11px] tabular-nums text-muted-foreground">
                    Paid
                    {" "}
                    {paidDate}
                  </span>
                )
              : lastReminderSentAt
                ? (
                    <span className="text-[11px] tabular-nums text-muted-foreground">
                      Reminded
                      {" "}
                      {lastReminderSentAt.slice(0, 10)}
                    </span>
                  )
                : sentAt
                  ? (
                      <span className="text-[11px] tabular-nums text-muted-foreground">
                        Sent
                        {" "}
                        {sentAt.slice(0, 10)}
                      </span>
                    )
                  : null}
          </div>
        );
      },
    },

    {
      id: "actions",
      header: () => <div className="text-right">Actions</div>,
      cell: ({ row }) => {
        const inv = row.original;
        const { status: effectiveStatus } = getEffectiveInvoiceStatus(inv);
        const isOverdue = effectiveStatus === "overdue";
        const marking = isMarkingPaid(inv.id);
        const generating = isGeneratingPdf(inv.id);

        return (
          <div className="flex justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={(
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Actions for ${inv.invoiceNumber}`}
                  />
                )}
              >
                <MoreHorizontal className="h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {inv.status !== "paid" && (
                  <>
                    <DropdownMenuItem onClick={() => onEdit(inv)}>
                      <Pencil />
                      Edit Invoice
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onSendEmail(inv, isOverdue ? "remind" : "send")}>
                      {isOverdue
                        ? <BellRing className="text-amber-400" />
                        : <Mail />}
                      {isOverdue
                        ? "Send Reminder"
                        : inv.sentAt ? "Resend Invoice" : "Send Invoice"}
                    </DropdownMenuItem>
                    <DropdownMenuItem disabled={marking} onClick={() => onMarkPaid(inv)}>
                      {marking
                        ? <Loader2 className="animate-spin" />
                        : <CheckCircle2 />}
                      Mark Paid
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem disabled={generating} onClick={() => onGeneratePdf(inv.id)}>
                  {generating
                    ? <Loader2 className="animate-spin" />
                    : <FileText />}
                  {inv.localPdfPath ? "Regenerate PDF" : "Generate PDF"}
                </DropdownMenuItem>
                {inv.localPdfPath && (
                  <DropdownMenuItem
                    render={(
                      <a
                        href={`/api/invoices/${inv.id}/pdf`}
                        target="_blank"
                        rel="noreferrer"
                      />
                    )}
                  >
                    <ExternalLink />
                    View PDF
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    },

  ];
}
