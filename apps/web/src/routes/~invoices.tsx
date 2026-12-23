import type { ColumnDef } from "@tanstack/react-table";

import { zodResolver } from "@hookform/resolvers/zod";
import { addDaysToIsoDate, calculateSubtotalCents, calculateTaxReserveCents } from "@solo-ledger/shared";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpDown, FileText, Loader2, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";

import type { InvoiceListItem } from "@/lib/queries";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { formatCurrency } from "@/lib/format";
import {
  useClientsQuery,
  useCreateInvoiceMutation,
  useGenerateInvoicePdfMutation,
  useInvoicesQuery,
  useMarkInvoicePaidMutation,
} from "@/lib/queries";

export const Route = createFileRoute("/invoices")({
  component: InvoicesPage,
});

const lineItemSchema = z.object({
  billingType: z.enum(["hourly", "flat"]),
  description: z.string().min(1, "Description is required"),
  quantity: z.number().positive("Must be > 0"),
  unitPriceDollars: z.number().min(0, "Must be >= 0"),
});

const invoiceFormSchema = z.object({
  clientId: z.string().min(1, "Select a client"),
  invoiceNumber: z.string().min(1, "Invoice # is required"),
  issueDate: z.string().min(1, "Issue date is required"),
  dueDate: z.string().min(1, "Due date is required"),
  taxRatePercent: z.number().min(0).max(100),
  lineItems: z.array(lineItemSchema).min(1, "At least one line item is required"),
});

type InvoiceFormValues = z.infer<typeof invoiceFormSchema>;
type StatusFilter = "all" | "unpaid" | "paid";

function InvoiceStatusBadge({ status }: { status: string }) {
  if (status === "paid") {
    return (
      <Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-400 capitalize">
        <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400" />
        Paid
      </Badge>
    );
  }
  if (status === "overdue") {
    return (
      <Badge variant="outline" className="border-rose-500/30 bg-rose-500/10 text-rose-400 capitalize">
        <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-rose-400" />
        Overdue
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-400 capitalize">
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-amber-400" />
      {status}
    </Badge>
  );
}

function getNextInvoiceNumber(invoices: Array<{ invoiceNumber: string }>, year: string): string {
  const prefix = `INV-${year}-`;
  let maxSeq = 0;

  for (const inv of invoices) {
    if (inv.invoiceNumber.startsWith(prefix)) {
      const seq = Number.parseInt(inv.invoiceNumber.slice(prefix.length), 10);
      if (!Number.isNaN(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(3, "0")}`;
}

function InvoicesPage() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [initialToday] = useState(() => new Date().toISOString().slice(0, 10));

  const { data: clients = [] } = useClientsQuery();
  const { data: invoices = [], isLoading } = useInvoicesQuery();
  const markPaid = useMarkInvoicePaidMutation();
  const generatePdf = useGenerateInvoicePdfMutation();

  const nextInvoiceNumber = useMemo(
    () => getNextInvoiceNumber(invoices, initialToday.slice(0, 4)),
    [invoices, initialToday],
  );

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, dirtyFields },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceFormSchema),
    defaultValues: {
      clientId: "",
      invoiceNumber: nextInvoiceNumber,
      issueDate: initialToday,
      dueDate: addDaysToIsoDate(initialToday, 10),
      taxRatePercent: 30,
      lineItems: [
        {
          billingType: "hourly",
          description: "Consulting & Development",
          quantity: 10,
          unitPriceDollars: 150,
        },
      ],
    },
  });

  useEffect(() => {
    if (!dirtyFields.invoiceNumber) {
      setValue("invoiceNumber", nextInvoiceNumber);
    }
  }, [nextInvoiceNumber, dirtyFields.invoiceNumber, setValue]);

  const createInvoice = useCreateInvoiceMutation(() => {
    reset({
      clientId: "",
      invoiceNumber: getNextInvoiceNumber(invoices, initialToday.slice(0, 4)),
      issueDate: initialToday,
      dueDate: addDaysToIsoDate(initialToday, 10),
      taxRatePercent: 30,
      lineItems: [
        {
          billingType: "hourly",
          description: "Consulting & Development",
          quantity: 10,
          unitPriceDollars: 150,
        },
      ],
    });
    setSheetOpen(false);
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "lineItems",
  });

  const watchedItems = watch("lineItems");
  const watchedTaxPercent = watch("taxRatePercent");
  const selectedClientId = watch("clientId");
  const selectedClient = clients.find(c => c.id === selectedClientId);

  const centItems = (watchedItems ?? []).map((item) => {
    const qty = item.billingType === "flat"
      ? 1
      : Number(item.quantity) || 0;
    return {
      billingType: item.billingType,
      description: item.description,
      quantity: qty,
      unitPriceCents: Math.round((Number(item.unitPriceDollars) || 0) * 100),
    };
  });

  const taxRateBps = Math.round((Number(watchedTaxPercent) || 0) * 100);
  const previewSubtotalCents = calculateSubtotalCents(centItems);
  const previewTaxCents = calculateTaxReserveCents(previewSubtotalCents, taxRateBps);

  const filteredInvoices = useMemo(() => {
    if (statusFilter === "paid") {
      return invoices.filter(inv => inv.status === "paid");
    }
    if (statusFilter === "unpaid") {
      return invoices.filter(inv => inv.status !== "paid");
    }
    return invoices;
  }, [invoices, statusFilter]);

  const invoiceColumns = useMemo<ColumnDef<InvoiceListItem>[]>(
    () => [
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
        cell: ({ row }) => <span className="tabular-nums text-muted-foreground">{row.original.dueDate}</span>,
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
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">{formatCurrency(row.original.subtotalCents)}</span>
        ),
      },
      {
        accessorKey: "taxReserveCents",
        header: "Tax Reserve",
        cell: ({ row }) => (
          <span className="tabular-nums text-amber-400">{formatCurrency(row.original.taxReserveCents)}</span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <InvoiceStatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const inv = row.original;
          const isMarkingThisPaid = markPaid.isPending && markPaid.variables === inv.id;
          const isGeneratingThisPdf = generatePdf.isPending && generatePdf.variables === inv.id;

          return (
            <div className="flex flex-wrap justify-end gap-2">
              {inv.status !== "paid" && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={isMarkingThisPaid}
                  onClick={() => markPaid.mutate(inv.id)}
                >
                  {isMarkingThisPaid && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                  Mark Paid
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isGeneratingThisPdf}
                onClick={() => generatePdf.mutate(inv.id)}
              >
                {isGeneratingThisPdf
                  ? (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    )
                  : (
                      <FileText className="mr-1.5 h-3.5 w-3.5" />
                    )}
                {inv.localPdfPath ? "Regenerate PDF" : "Generate PDF"}
              </Button>
              {inv.localPdfPath && (
                <a
                  href={`/api/invoices/${inv.id}/pdf`}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                >
                  View PDF
                </a>
              )}
            </div>
          );
        },
      },
    ],
    [markPaid, generatePdf],
  );

  return (
    <div className="space-y-6">
      {/* Page Header + Slide-Over Drawer Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Invoices</h1>
          <p className="text-sm text-muted-foreground">
            Create hourly or flat-rate invoices, export Google Docs PDFs, and record payments
          </p>
        </div>

        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger
            render={(
              <Button>
                <Plus className="mr-1.5 h-4 w-4" />
                New Invoice
              </Button>
            )}
          />
          <SheetContent className="w-full overflow-y-auto sm:max-w-lg!">
            <SheetHeader>
              <SheetTitle>Create New Invoice</SheetTitle>
              <SheetDescription>Select a client to auto-populate their billing type and default rate.</SheetDescription>
            </SheetHeader>

            <form
              onSubmit={handleSubmit(values =>
                createInvoice.mutate({
                  clientId: values.clientId,
                  invoiceNumber: values.invoiceNumber,
                  status: "sent",
                  issueDate: values.issueDate,
                  dueDate: values.dueDate,
                  taxRateBps: Math.round(values.taxRatePercent * 100),
                  notes: null,
                  lineItems: values.lineItems.map(item => ({
                    billingType: item.billingType,
                    description: item.description,
                    quantity: item.billingType === "flat"
                      ? 1
                      : item.quantity,
                    unitPriceCents: Math.round(item.unitPriceDollars * 100),
                  })),
                }),
              )}
              className="mt-2 space-y-6 px-4"
            >
              {/* Metadata Fields */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Client</Label>
                  <Controller
                    control={control}
                    name="clientId"
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={(nextClientId) => {
                          if (!nextClientId)
                            return;
                          field.onChange(nextClientId);
                          const match = clients.find(c => c.id === nextClientId);
                          if (match && fields.length > 0) {
                            setValue("lineItems.0.billingType", match.billingType);
                            setValue("lineItems.0.unitPriceDollars", match.defaultRateCents / 100);
                            if (match.billingType === "flat") {
                              setValue("lineItems.0.quantity", 1);
                            }
                          }
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select client...">{selectedClient?.name}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {clients.map(c => (
                            <SelectItem key={c.id} value={c.id} label={c.name}>
                              {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.clientId && <p className="text-xs text-destructive">{errors.clientId.message}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="invoiceNumber">Invoice #</Label>
                  <Input id="invoiceNumber" {...register("invoiceNumber")} />
                  {errors.invoiceNumber && <p className="text-xs text-destructive">{errors.invoiceNumber.message}</p>}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="issueDate">Issue Date</Label>
                  <Input
                    id="issueDate"
                    type="date"
                    {...register("issueDate", {
                      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                        const nextDate = e.target.value;
                        if (nextDate) {
                          setValue("dueDate", addDaysToIsoDate(nextDate, 10));
                        }
                      },
                    })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="dueDate">Due Date (+10d)</Label>
                  <Input id="dueDate" type="date" {...register("dueDate")} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="taxRatePercent">Tax Set-Aside (%)</Label>
                  <Input
                    id="taxRatePercent"
                    type="number"
                    step="0.5"
                    min="0"
                    max="100"
                    {...register("taxRatePercent", { valueAsNumber: true })}
                  />
                </div>
              </div>

              {/* Line Items */}
              <div className="space-y-3">
                {fields.map((fieldItem, idx) => {
                  const rowBillingType = watchedItems?.[idx]?.billingType ?? "hourly";
                  const isFlat = rowBillingType === "flat";

                  return (
                    <div key={fieldItem.id} className="space-y-3 rounded-xl border bg-muted/20 p-4">
                      {/* Row 1: Full-width Description + Remove Button */}
                      <div className="flex items-end gap-2">
                        <div className="flex-1 space-y-1.5">
                          <Label className="text-xs text-muted-foreground">
                            Item #
                            {idx + 1}
                            {" "}
                            Description
                          </Label>
                          <Input
                            placeholder="Service or deliverable description"
                            {...register(`lineItems.${idx}.description`)}
                          />
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-10 w-10 shrink-0"
                          disabled={fields.length === 1}
                          onClick={() => remove(idx)}
                          aria-label="Remove line item"
                        >
                          <Trash2 className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      </div>

                      {/* Row 2: Billing Type + Qty/Hours + Rate/Price */}
                      <div className="grid grid-cols-3 gap-3">
                        <div className="space-y-1.5">
                          <Label className="text-xs text-muted-foreground">Type</Label>
                          <Controller
                            control={control}
                            name={`lineItems.${idx}.billingType`}
                            render={({ field }) => (
                              <Select
                                value={field.value}
                                onValueChange={(val) => {
                                  if (!val)
                                    return;
                                  field.onChange(val);
                                  if (val === "flat") {
                                    setValue(`lineItems.${idx}.quantity`, 1);
                                  }
                                }}
                              >
                                <SelectTrigger className="w-full">
                                  <SelectValue>
                                    {field.value === "flat"
                                      ? "Flat"
                                      : "Hourly"}
                                  </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="hourly" label="Hourly">
                                    Hourly
                                  </SelectItem>
                                  <SelectItem value="flat" label="Flat">
                                    Flat
                                  </SelectItem>
                                </SelectContent>
                              </Select>
                            )}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label className="text-xs text-muted-foreground">{isFlat ? "Qty" : "Hours"}</Label>
                          <Input
                            type="number"
                            step="0.25"
                            min="0.25"
                            disabled={isFlat}
                            {...register(`lineItems.${idx}.quantity`, {
                              valueAsNumber: true,
                            })}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label className="text-xs text-muted-foreground">
                            {isFlat ? "Flat Price ($)" : "Rate ($/hr)"}
                          </Label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            {...register(`lineItems.${idx}.unitPriceDollars`, {
                              valueAsNumber: true,
                            })}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
                {fields.length < 5 && (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full border-dashed"
                    onClick={() =>
                      append({
                        billingType: selectedClient?.billingType ?? "hourly",
                        description: "",
                        quantity: 1,
                        unitPriceDollars: selectedClient
                          ? selectedClient.defaultRateCents / 100
                          : 150,
                      })}
                  >
                    <Plus className="mr-1.5 h-4 w-4" />
                    Add Line Item (
                    {fields.length}
                    /5)
                  </Button>
                )}
              </div>

              {/* Preview Totals & Submit */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
                <div className="flex flex-col gap-1 text-sm sm:flex-row sm:gap-6">
                  <span>
                    Subtotal:
                    {" "}
                    <strong className="tabular-nums">{formatCurrency(previewSubtotalCents)}</strong>
                  </span>
                  <span className="text-amber-400">
                    1099 Tax Reserve (
                    {watchedTaxPercent || 0}
                    %):
                    {" "}
                    <strong className="tabular-nums">{formatCurrency(previewTaxCents)}</strong>
                  </span>
                </div>

                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setSheetOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createInvoice.isPending}>
                    Create Invoice
                  </Button>
                </div>
              </div>
            </form>
          </SheetContent>
        </Sheet>
      </div>

      {/* Invoices DataTable with Status Filter Tabs */}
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
              emptyMessage="No invoices match this filter."
              initialSorting={[
                { id: "invoiceNumber", desc: false },
              ]}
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
  );
}
