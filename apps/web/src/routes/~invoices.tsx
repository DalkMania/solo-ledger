import { zodResolver } from "@hookform/resolvers/zod";
import { addDaysToIsoDate, calculateSubtotalCents, calculateTaxReserveCents } from "@solo-ledger/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatCurrency } from "@/lib/format";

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

function InvoicesPage() {
  const queryClient = useQueryClient();
  const [initialToday] = useState(() => new Date().toISOString().slice(0, 10));

  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: async () => {
      const res = await api.api.clients.$get();
      if (!res.ok)
        throw new Error("Failed to load clients");
      return res.json();
    },
  });

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ["invoices"],
    queryFn: async () => {
      const res = await api.api.invoices.$get();
      if (!res.ok)
        throw new Error("Failed to load invoices");
      return res.json();
    },
  });

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceFormSchema),
    defaultValues: {
      clientId: "",
      invoiceNumber: `INV-${initialToday.slice(0, 4)}-001`,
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

  const createInvoice = useMutation({
    mutationFn: async (values: InvoiceFormValues) => {
      const itemsPayload = values.lineItems.map(item => ({
        billingType: item.billingType,
        description: item.description,
        quantity: item.billingType === "flat"
          ? 1
          : item.quantity,
        unitPriceCents: Math.round(item.unitPriceDollars * 100),
      }));

      const res = await api.api.invoices.$post({
        json: {
          clientId: values.clientId,
          invoiceNumber: values.invoiceNumber,
          status: "sent",
          issueDate: values.issueDate,
          dueDate: values.dueDate,
          taxRateBps: Math.round(values.taxRatePercent * 100),
          notes: null,
          lineItems: itemsPayload,
        },
      });
      if (!res.ok)
        throw new Error("Failed to create invoice");
      return res.json();
    },
    onSuccess: () => {
      reset({
        clientId: "",
        invoiceNumber: `INV-${initialToday.slice(0, 4)}-${String(invoices.length + 2).padStart(3, "0")}`,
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
      void queryClient.invalidateQueries({
        queryKey: ["invoices"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["stats"],
      });
    },
  });

  const markPaid = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.invoices[":id"].status.$patch({
        param: { id },
        json: {
          status: "paid",
          paidDate: new Date().toISOString().slice(0, 10),
        },
      });
      if (!res.ok)
        throw new Error("Failed to mark invoice paid");
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["invoices"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["stats"],
      });
    },
  });

  const generatePdf = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.invoices[":id"]["generate-pdf"].$post({
        param: { id },
      });
      if (!res.ok)
        throw new Error("Failed to generate Google Doc PDF");
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["invoices"],
      });
    },
  });

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold tracking-tight">Invoices</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create New Invoice</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(values => createInvoice.mutate(values))} className="space-y-6">
            {/* Header Metadata */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="space-y-1.5">
                <Label>Client</Label>
                <Controller
                  control={control}
                  name="clientId"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(nextClientId) => {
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
                        <SelectValue placeholder="Select client..." />
                      </SelectTrigger>
                      <SelectContent>
                        {clients.map(c => (
                          <SelectItem key={c.id} value={c.id}>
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

            {/* Line Items Field Array */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Line Items (up to 5 per PDF template)</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={fields.length >= 5}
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
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Add Line Item
                </Button>
              </div>

              {fields.map((fieldItem, idx) => {
                const rowBillingType = watchedItems?.[idx]?.billingType ?? "hourly";
                const isFlat = rowBillingType === "flat";

                return (
                  <div key={fieldItem.id} className="grid items-start gap-2 sm:grid-cols-12">
                    <div className="sm:col-span-2">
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
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="hourly">Hourly</SelectItem>
                              <SelectItem value="flat">Flat</SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>

                    <div className="sm:col-span-5">
                      <Input
                        placeholder="Service or deliverable description"
                        {...register(`lineItems.${idx}.description`)}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <Input
                        type="number"
                        step="0.25"
                        min="0.25"
                        disabled={isFlat}
                        placeholder={isFlat ? "1 (Flat)" : "Hours"}
                        {...register(`lineItems.${idx}.quantity`, {
                          valueAsNumber: true,
                        })}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder={isFlat ? "Flat Price ($)" : "Rate ($/hr)"}
                        {...register(`lineItems.${idx}.unitPriceDollars`, {
                          valueAsNumber: true,
                        })}
                      />
                    </div>

                    <div className="flex justify-end sm:col-span-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={fields.length === 1}
                        onClick={() => remove(idx)}
                        aria-label="Remove line item"
                      >
                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer Totals & Submit */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
              <div className="flex gap-6 text-sm">
                <span>
                  Subtotal:
                  {" "}
                  <strong>{formatCurrency(previewSubtotalCents)}</strong>
                </span>
                <span className="text-amber-400">
                  1099 Tax Reserve (
                  {watchedTaxPercent || 0}
                  %):
                  {" "}
                  <strong>{formatCurrency(previewTaxCents)}</strong>
                </span>
              </div>
              <Button type="submit" disabled={createInvoice.isPending}>
                Create Invoice
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Invoice Ledger Table */}
      {isLoading
        ? (
            <div className="text-muted-foreground">Loading invoices...</div>
          )
        : (
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice #</TableHead>
                      <TableHead>Client</TableHead>
                      <TableHead>Issued</TableHead>
                      <TableHead>Due</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Tax Reserve</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoices.map(inv => (
                      <TableRow key={inv.id}>
                        <TableCell className="font-medium">{inv.invoiceNumber}</TableCell>
                        <TableCell>{inv.client.name}</TableCell>
                        <TableCell className="text-muted-foreground">{inv.issueDate}</TableCell>
                        <TableCell className="text-muted-foreground">{inv.dueDate}</TableCell>
                        <TableCell>{formatCurrency(inv.subtotalCents)}</TableCell>
                        <TableCell className="text-amber-400">{formatCurrency(inv.taxReserveCents)}</TableCell>
                        <TableCell>
                          <Badge
                            variant={inv.status === "paid"
                              ? "default"
                              : "secondary"}
                            className="capitalize"
                          >
                            {inv.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="flex flex-wrap gap-2">
                          {inv.status !== "paid" && (
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              disabled={markPaid.isPending}
                              onClick={() => markPaid.mutate(inv.id)}
                            >
                              Mark Paid
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={generatePdf.isPending}
                            onClick={() => generatePdf.mutate(inv.id)}
                          >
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
                        </TableCell>
                      </TableRow>
                    ))}
                    {invoices.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                          No invoices yet. Create one above.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
    </div>
  );
}
