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
import { useEffect, useMemo, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";

import { PaymentTermsSelect } from "@/components/shared/payment-terms-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/format";
import {
  useClientsQuery,
  useCreateInvoiceMutation,
  useInvoicesQuery,
  useSettingsQuery,
} from "@/lib/queries";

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

  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

export function CreateInvoiceSheet() {
  const [open, setOpen] = useState(false);
  const [initialToday] = useState(() => new Date().toISOString().slice(0, 10));
  const [termsDaysOverride, setTermsDaysOverride] = useState<number | null>(null);

  const { data: clients = [] } = useClientsQuery();
  const { data: invoices = [] } = useInvoicesQuery();
  const { data: settings } = useSettingsQuery();

  const defaultTaxPercent = settings
    ? settings.defaultTaxRateBps / 100
    : 30;
  const defaultTermsDays = settings?.defaultPaymentTermsDays ?? 10;
  const instructionPresets = settings?.paymentInstructionPresets ?? [];
  const termPresets = settings?.paymentTermPresets ?? [];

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
      dueDate: addDaysToIsoDate(initialToday, defaultTermsDays),
      taxRatePercent: defaultTaxPercent,
      paymentInstructions: settings?.paymentInstructions ?? "",
      paymentTerms: settings?.defaultPaymentTerms ?? "",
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

  const watchedItems = watch("lineItems");
  const watchedTaxPercent = watch("taxRatePercent");
  const watchedIssueDate = watch("issueDate");
  const watchedDueDate = watch("dueDate");
  const watchedInvoiceNumber = watch("invoiceNumber");
  const watchedPaymentTerms = watch("paymentTerms");
  const selectedClientId = watch("clientId");
  const selectedClient = clients.find(c => c.id === selectedClientId);

  const effectiveTermsDays = termsDaysOverride ?? selectedClient?.paymentTermsDays ?? defaultTermsDays;

  useEffect(() => {
    if (!dirtyFields.invoiceNumber) {
      setValue("invoiceNumber", nextInvoiceNumber);
    }
  }, [nextInvoiceNumber, dirtyFields.invoiceNumber, setValue]);

  useEffect(() => {
    if (!dirtyFields.taxRatePercent) {
      setValue("taxRatePercent", defaultTaxPercent);
    }
  }, [defaultTaxPercent, dirtyFields.taxRatePercent, setValue]);

  useEffect(() => {
    if (!dirtyFields.dueDate) {
      setValue("dueDate", addDaysToIsoDate(watchedIssueDate || initialToday, effectiveTermsDays));
    }
  }, [
    dirtyFields.dueDate,
    effectiveTermsDays,
    initialToday,
    setValue,
    watchedIssueDate,
  ]);

  useEffect(() => {
    if (!dirtyFields.paymentInstructions && !selectedClient && settings?.paymentInstructions) {
      setValue("paymentInstructions", settings.paymentInstructions);
    }
  }, [
    dirtyFields.paymentInstructions,
    selectedClient,
    setValue,
    settings?.paymentInstructions,
  ]);

  useEffect(() => {
    if (!dirtyFields.paymentTerms && !selectedClient && settings?.defaultPaymentTerms) {
      setValue("paymentTerms", settings.defaultPaymentTerms);
    }
  }, [
    dirtyFields.paymentTerms,
    selectedClient,
    setValue,
    settings?.defaultPaymentTerms,
  ]);

  const resolvedTermsPreview = useMemo(
    () =>
      resolveInvoiceTemplateText(watchedPaymentTerms, {
        issueDate: watchedIssueDate || initialToday,
        dueDate: watchedDueDate || initialToday,
        invoiceNumber: watchedInvoiceNumber,
      }),
    [
      initialToday,
      watchedDueDate,
      watchedInvoiceNumber,
      watchedIssueDate,
      watchedPaymentTerms,
    ],
  );

  const createInvoice = useCreateInvoiceMutation(() => {
    setTermsDaysOverride(null);
    reset({
      clientId: "",
      invoiceNumber: nextInvoiceNumber,
      issueDate: initialToday,
      dueDate: addDaysToIsoDate(initialToday, defaultTermsDays),
      taxRatePercent: defaultTaxPercent,
      paymentInstructions: settings?.paymentInstructions ?? "",
      paymentTerms: settings?.defaultPaymentTerms ?? "",
      lineItems: [
        {
          billingType: "hourly",
          description: "Consulting & Development",
          quantity: 10,
          unitPriceDollars: 150,
        },
      ],
    });
    setOpen(false);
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
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={(
          <Button>
            <Plus className="mr-1.5 h-4 w-4" />
            New Invoice
          </Button>
        )}
      />
      <SheetContent className="w-full overflow-y-auto p-6 sm:max-w-2xl! sm:p-8">
        <SheetHeader>
          <SheetTitle>Create New Invoice</SheetTitle>
          <SheetDescription>Select a client to auto-populate their billing type, rates, and payment presets.</SheetDescription>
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
              paymentInstructions: values.paymentInstructions?.trim() || null,
              paymentTerms: values.paymentTerms?.trim() || null,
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
          className="mt-6 space-y-6"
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
                      setTermsDaysOverride(null);
                      const match = clients.find(c => c.id === nextClientId);
                      if (match) {
                        const clientTerms = match.paymentTermsDays ?? defaultTermsDays;
                        setValue("dueDate", addDaysToIsoDate(watchedIssueDate || initialToday, clientTerms));
                        setValue(
                          "paymentInstructions",
                          match.paymentInstructions ?? settings?.paymentInstructions ?? "",
                        );
                        setValue(
                          "paymentTerms",
                          match.paymentTerms ?? settings?.defaultPaymentTerms ?? "",
                        );

                        if (fields.length > 0) {
                          setValue("lineItems.0.billingType", match.billingType);
                          setValue("lineItems.0.unitPriceDollars", match.defaultRateCents / 100);
                          if (match.billingType === "flat") {
                            setValue("lineItems.0.quantity", 1);
                          }
                        }
                      }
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
              <Label htmlFor="invoiceNumber">Invoice #</Label>
              <Input id="invoiceNumber" {...register("invoiceNumber")} />
              {errors.invoiceNumber && <p className="text-xs text-destructive">{errors.invoiceNumber.message}</p>}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="issueDate">Issue Date</Label>
              <Input
                id="issueDate"
                type="date"
                {...register("issueDate", {
                  onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                    const nextDate = e.target.value;
                    if (nextDate) {
                      setValue("dueDate", addDaysToIsoDate(nextDate, effectiveTermsDays));
                    }
                  },
                })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="termsPreset">Payment Terms</Label>
              <PaymentTermsSelect
                id="termsPreset"
                value={effectiveTermsDays}
                onChange={(nextDays) => {
                  setTermsDaysOverride(nextDays);
                  setValue("dueDate", addDaysToIsoDate(watchedIssueDate || initialToday, nextDays));
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dueDate">Due Date</Label>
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
            <div className="flex items-center justify-between">
              <Label>Line Items (up to 5 per PDF template)</Label>
            </div>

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

          {/* Payment Instructions & Terms Overrides */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="invoicePaymentInstructions">Payment Instructions</Label>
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
              <Textarea
                id="invoicePaymentInstructions"
                rows={2}
                placeholder="Payment instructions stamped onto this invoice"
                {...register("paymentInstructions")}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="invoicePaymentTerms">Payment Terms</Label>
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
              <Textarea
                id="invoicePaymentTerms"
                rows={2}
                placeholder="Payment is due within {{DAYS}} days from the issue date."
                {...register("paymentTerms")}
              />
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
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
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
  );
}
