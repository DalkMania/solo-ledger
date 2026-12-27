import type { ClientFormValues } from "@solo-ledger/shared";

import { zodResolver } from "@hookform/resolvers/zod";
import { clientFormSchema } from "@solo-ledger/shared";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";

import type { ClientListItem } from "@/lib/queries";

import { PaymentTermsSelect } from "@/components/shared/payment-terms-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useSettingsQuery, useUpdateClientMutation } from "@/lib/queries";

type EditClientSheetProps = {
  client: ClientListItem | null;
  onOpenChange: (open: boolean) => void;
};

export function EditClientSheet({ client, onOpenChange }: EditClientSheetProps) {
  const { data: settings } = useSettingsQuery();
  const instructionPresets = settings?.paymentInstructionPresets ?? [];
  const termPresets = settings?.paymentTermPresets ?? [];

  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors },
  } = useForm<ClientFormValues>({
    resolver: zodResolver(clientFormSchema),
    defaultValues: {
      name: "",
      email: "",
      company: "",
      addressLine1: "",
      city: "",
      state: "",
      postalCode: "",
      billingType: "hourly",
      rateDollars: 150,
      paymentTermsDays: 10,
      paymentInstructions: "",
      paymentTerms: "",
    },
  });

  useEffect(() => {
    if (client) {
      reset({
        name: client.name,
        email: client.email,
        company: client.company ?? "",
        addressLine1: client.addressLine1 ?? "",
        city: client.city ?? "",
        state: client.state ?? "",
        postalCode: client.postalCode ?? "",
        billingType: client.billingType,
        rateDollars: client.defaultRateCents / 100,
        paymentTermsDays: client.paymentTermsDays,
        paymentInstructions: client.paymentInstructions ?? "",
        paymentTerms: client.paymentTerms ?? "",
      });
    }
  }, [client, reset]);

  const billingType = watch("billingType");

  const updateClient = useUpdateClientMutation(() => {
    onOpenChange(false);
  });

  return (
    <Sheet open={Boolean(client)} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto p-6 sm:max-w-xl! sm:p-8">
        <SheetHeader>
          <SheetTitle>Edit Client</SheetTitle>
          <SheetDescription>Update billing contact details, default rates, and payment presets.</SheetDescription>
        </SheetHeader>

        {client && (
          <form
            onSubmit={handleSubmit(values =>
              updateClient.mutate({
                id: client.id,
                json: {
                  name: values.name,
                  email: values.email,
                  company: values.company?.trim() || null,
                  addressLine1: values.addressLine1?.trim() || null,
                  city: values.city?.trim() || null,
                  state: values.state?.trim() || null,
                  postalCode: values.postalCode?.trim() || null,
                  billingType: values.billingType,
                  defaultRateCents: Math.round(values.rateDollars * 100),
                  paymentTermsDays: values.paymentTermsDays,
                  paymentInstructions: values.paymentInstructions?.trim() || null,
                  paymentTerms: values.paymentTerms?.trim() || null,
                },
              }),
            )}
            className="mt-6 space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-name">Client Name</Label>
                <Input id="edit-name" {...register("name")} />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-email">Email</Label>
                <Input id="edit-email" type="email" {...register("email")} />
                {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-company">Company</Label>
                <Input id="edit-company" {...register("company")} />
              </div>

              <div className="space-y-1.5">
                <Label>Default Billing Type</Label>
                <Controller
                  control={control}
                  name="billingType"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(val) => {
                        if (val)
                          field.onChange(val);
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>
                          {field.value === "flat"
                            ? "Flat Rate"
                            : "Hourly"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="hourly" label="Hourly">
                          Hourly
                        </SelectItem>
                        <SelectItem value="flat" label="Flat Rate">
                          Flat Rate
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-addressLine1">Street Address</Label>
              <Input id="edit-addressLine1" {...register("addressLine1")} />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-city">City</Label>
                <Input id="edit-city" {...register("city")} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-state">State</Label>
                <Input id="edit-state" {...register("state")} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-postalCode">ZIP</Label>
                <Input id="edit-postalCode" {...register("postalCode")} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-rateDollars">
                  {billingType === "flat"
                    ? "Default Flat Fee ($)"
                    : "Hourly Rate ($)"}
                </Label>
                <Input
                  id="edit-rateDollars"
                  type="number"
                  step="0.01"
                  min="0"
                  {...register("rateDollars", { valueAsNumber: true })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-paymentTermsDays">Payment Terms</Label>
                <Controller
                  control={control}
                  name="paymentTermsDays"
                  render={({ field }) => (
                    <PaymentTermsSelect
                      id="edit-paymentTermsDays"
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="edit-clientPaymentInstructions">Payment Instructions Override</Label>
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
              <Textarea id="edit-clientPaymentInstructions" rows={2} {...register("paymentInstructions")} />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="edit-clientPaymentTerms">Payment Terms Override</Label>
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
              <Textarea id="edit-clientPaymentTerms" rows={2} {...register("paymentTerms")} />
            </div>

            <div className="flex justify-end gap-2 border-t pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateClient.isPending}>
                Save Changes
              </Button>
            </div>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
