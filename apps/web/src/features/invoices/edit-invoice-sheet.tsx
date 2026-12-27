import type { InvoiceFormValues } from "@solo-ledger/shared";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  addDaysToIsoDate,
  calculateSubtotalCents,
  calculateTaxReserveCents,
  invoiceFormSchema,
  resolveInvoiceTemplateText,
} from "@solo-ledger/shared";
import { Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";

import type { InvoiceListItem } from "@/lib/queries";

import { PaymentTermsSelect } from "@/components/shared/payment-terms-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/format";
import { useClientsQuery, useSettingsQuery, useUpdateInvoiceMutation } from "@/lib/queries";

type EditInvoiceSheetProps = {
  invoice: InvoiceListItem | null;
  onOpenChange: (open: boolean) => void;
};

function diffDays(startIso: string, endIso: string): number {
  const start = Date.parse(`${startIso}T00:00:00Z`);
  const end = Date.parse(`${endIso}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) {
    return 10;
  }
  return Math.max(0, Math.round((end - start) / 86_400_000));
}

export function EditInvoiceSheet({ invoice, onOpenChange }: EditInvoiceSheetProps) {
  const { data: clients = [] } = useClientsQuery();
  const { data: settings } = useSettingsQuery();

  const instructionPresets = settings?.paymentInstructionPresets ?? [];
  const termPresets = settings?.paymentTermPresets ?? [];
  const [paidDate, setPaidDate] = useState<string>(() => invoice?.paidDate ?? "");

  const [termsDays, setTermsDays] = useState<number>(() =>
    invoice
      ? diffDays(invoice.issueDate, invoice.dueDate)
      : 10,
  );

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceFormSchema),
    defaultValues: invoice
      ? {
          clientId: invoice.clientId,
          invoiceNumber: invoice.invoiceNumber,
          issueDate: invoice.issueDate,
          dueDate: invoice.dueDate,
          taxRatePercent: invoice.taxRateBps / 100,
          paymentInstructions: invoice.paymentInstructions ?? "",
          paymentTerms: invoice.paymentTerms ?? "",
          lineItems: invoice.lineItems.map(item => ({
            billingType: item.billingType,
            description: item.description,
            quantity: item.quantity,
            unitPriceDollars: item.unitPriceCents / 100,
          })),
        }
      : {
          clientId: "",
          invoiceNumber: "",
          issueDate: "",
          dueDate: "",
          taxRatePercent: 30,
          paymentInstructions: "",
          paymentTerms: "",
          lineItems: [],
        },
  });

  const watchedItems = watch("lineItems");
  const watchedTaxPercent = watch("taxRatePercent");
  const watchedIssueDate = watch("issueDate");
  const watchedDueDate = watch("dueDate");
  const watchedInvoiceNumber = watch("invoiceNumber");
  const watchedPaymentTerms = watch("paymentTerms");
  const selectedClientId = watch("clientId");
  const selectedClient = clients.find(c => c.id === selectedClientId);

  const resolvedTermsPreview = useMemo(
    () =>
      resolveInvoiceTemplateText(watchedPaymentTerms, {
        issueDate: watchedIssueDate,
        dueDate: watchedDueDate,
        invoiceNumber: watchedInvoiceNumber,
      }),
    [
      watchedDueDate,
      watchedInvoiceNumber,
      watchedIssueDate,
      watchedPaymentTerms,
    ],
  );

  const updateInvoice = useUpdateInvoiceMutation(() => {
    onOpenChange(false);
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "lineItems",
  });

  const centItems = (watchedItems ?? []).map(item => ({
    billingType: item.billingType,
    description: item.description,
    quantity: item.billingType === "flat"
      ? 1
      : Number(item.quantity) || 0,
    unitPriceCents: Math.round((Number(item.unitPriceDollars) || 0) * 100),
  }));

  const taxRateBps = Math.round((Number(watchedTaxPercent) || 0) * 100);
  const previewSubtotalCents = calculateSubtotalCents(centItems);
  const previewTaxCents = calculateTaxReserveCents(previewSubtotalCents, taxRateBps);

  return (
    <Sheet open={Boolean(invoice)} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto p-6 sm:max-w-2xl! sm:p-8">
        <SheetHeader>
          <SheetTitle>Edit Invoice</SheetTitle>
          <SheetDescription>
            Update line items, dates, or payment terms for unpaid invoices. Remember to regenerate the PDF afterward.
          </SheetDescription>
        </SheetHeader>

        {invoice && (
          <form
            onSubmit={handleSubmit(values =>
              updateInvoice.mutate({
                id: invoice.id,
                json: {
                  clientId: values.clientId,
                  invoiceNumber: values.invoiceNumber,
                  status: invoice.status,
                  issueDate: values.issueDate,
                  dueDate: values.dueDate,
                  paidDate: invoice.status === "paid"
                    ? paidDate || null
                    : null,
                  taxRateBps: Math.round(values.taxRatePercent * 100),
                  paymentInstructions: values.paymentInstructions?.trim() || null,
                  paymentTerms: values.paymentTerms?.trim() || null,
                  notes: invoice.notes ?? null,
                  lineItems: values.lineItems.map(item => ({
                    billingType: item.billingType,
                    description: item.description,
                    quantity: item.billingType === "flat"
                      ? 1
                      : item.quantity,
                    unitPriceCents: Math.round(item.unitPriceDollars * 100),
                  })),
                },
              }),
            )}
            className="mt-6 space-y-6"
          >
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
                        if (nextClientId)
                          field.onChange(nextClientId);
                      }}
                    >
                      <SelectTrigger className="w-full">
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
                <Label htmlFor="edit-invoiceNumber">Invoice #</Label>
                <Input id="edit-invoiceNumber" {...register("invoiceNumber")} />
                {errors.invoiceNumber && <p className="text-xs text-destructive">{errors.invoiceNumber.message}</p>}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="edit-issueDate">Issue Date</Label>
                <Input
                  id="edit-issueDate"
                  type="date"
                  {...register("issueDate", {
                    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                      const nextDate = e.target.value;
                      if (nextDate) {
                        setValue("dueDate", addDaysToIsoDate(nextDate, termsDays));
                      }
                    },
                  })}
                />
              </div>
              {invoice.status === "paid" && (
                <div className="space-y-1.5">
                  <Label htmlFor="edit-paidDate">Date Paid</Label>
                  <Input
                    id="edit-paidDate"
                    type="date"
                    value={paidDate}
                    onChange={e => setPaidDate(e.target.value)}
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="edit-termsPreset">Payment Terms</Label>
                <PaymentTermsSelect
                  id="edit-termsPreset"
                  value={termsDays}
                  onChange={(nextDays) => {
                    setTermsDays(nextDays);
                    if (watchedIssueDate) {
                      setValue("dueDate", addDaysToIsoDate(watchedIssueDate, nextDays));
                    }
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-dueDate">Due Date</Label>
                <Input id="edit-dueDate" type="date" {...register("dueDate")} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-taxRatePercent">Tax Set-Aside (%)</Label>
                <Input
                  id="edit-taxRatePercent"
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
              <Label>Line Items (up to 5 per PDF template)</Label>
              <div className="space-y-3">
                {fields.map((fieldItem, idx) => {
                  const rowBillingType = watchedItems?.[idx]?.billingType ?? "hourly";
                  const isFlat = rowBillingType === "flat";

                  return (
                    <div key={fieldItem.id} className="space-y-3 rounded-xl border bg-muted/20 p-4">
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
              </div>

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

            {/* Payment Instructions & Terms */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="edit-invoicePaymentInstructions">Payment Instructions</Label>
                  {instructionPresets.length > 0 && (
                    <Select
                      onValueChange={(presetId) => {
                        const found = instructionPresets.find(p => p.id === presetId);
                        if (found)
                          setValue("paymentInstructions", found.content);
                      }}
                    >
                      <SelectTrigger className="h-7 w-44 text-xs">
                        <SelectValue placeholder="Load preset..." />
                      </SelectTrigger>
                      <SelectContent>
                        {instructionPresets.map(p => (
                          <SelectItem key={p.id} value={p.id} label={p.label}>
                            {p.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
                <Textarea id="edit-invoicePaymentInstructions" rows={2} {...register("paymentInstructions")} />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="edit-invoicePaymentTerms">Payment Terms</Label>
                  {termPresets.length > 0 && (
                    <Select
                      onValueChange={(presetId) => {
                        const found = termPresets.find(p => p.id === presetId);
                        if (found)
                          setValue("paymentTerms", found.content);
                      }}
                    >
                      <SelectTrigger className="h-7 w-44 text-xs">
                        <SelectValue placeholder="Load preset..." />
                      </SelectTrigger>
                      <SelectContent>
                        {termPresets.map(p => (
                          <SelectItem key={p.id} value={p.id} label={p.label}>
                            {p.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
                <Textarea id="edit-invoicePaymentTerms" rows={2} {...register("paymentTerms")} />
                {resolvedTermsPreview && resolvedTermsPreview !== watchedPaymentTerms && (
                  <p className="text-xs text-muted-foreground">
                    Preview:
                    {" "}
                    <span className="text-foreground">{resolvedTermsPreview}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Preview Totals & Submit */}
            <div className="space-y-4 border-t pt-4">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-muted/30 px-4 py-3 text-sm tabular-nums">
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

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={updateInvoice.isPending}>
                  Save Changes
                </Button>
              </div>
            </div>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
