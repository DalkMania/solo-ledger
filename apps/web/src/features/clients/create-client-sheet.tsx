import type { ClientFormValues } from "@solo-ledger/shared";

import { zodResolver } from "@hookform/resolvers/zod";
import { clientFormSchema } from "@solo-ledger/shared";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { PaymentTermsSelect } from "@/components/shared/payment-terms-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useCreateClientMutation, useSettingsQuery } from "@/lib/queries";

export function CreateClientSheet() {
  const [open, setOpen] = useState(false);
  const { data: settings } = useSettingsQuery();
  const defaultTermsDays = settings?.defaultPaymentTermsDays ?? 10;
  const instructionPresets = settings?.paymentInstructionPresets ?? [];
  const termPresets = settings?.paymentTermPresets ?? [];

  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors, dirtyFields },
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
      paymentTermsDays: defaultTermsDays,
      paymentInstructions: "",
      paymentTerms: "",
    },
  });

  useEffect(() => {
    if (!dirtyFields.paymentTermsDays) {
      setValue("paymentTermsDays", defaultTermsDays);
    }
  }, [defaultTermsDays, dirtyFields.paymentTermsDays, setValue]);

  const billingType = watch("billingType");

  const createClient = useCreateClientMutation(() => {
    reset();
    setOpen(false);
  });

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={(
          <Button>
            <Plus className="mr-1.5 h-4 w-4" />
            Add Client
          </Button>
        )}
      />
      <SheetContent className="w-full overflow-y-auto p-6 sm:max-w-xl! sm:p-8">
        <SheetHeader>
          <SheetTitle>Add New Client</SheetTitle>
          <SheetDescription>Save billing details and default rates to auto-fill future invoices.</SheetDescription>
        </SheetHeader>

        <form
          onSubmit={handleSubmit(values =>
            createClient.mutate({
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
            }),
          )}
          className="mt-6 space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name">Client Name</Label>
              <Input id="name" placeholder="Jane Doe" {...register("name")} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="billing@client.com" {...register("email")} />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="company">Company</Label>
              <Input id="company" placeholder="Acme Corp (optional)" {...register("company")} />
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
            <Label htmlFor="addressLine1">Street Address</Label>
            <Input id="addressLine1" placeholder="123 Main St" {...register("addressLine1")} />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="city">City</Label>
              <Input id="city" placeholder="Austin" {...register("city")} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="state">State</Label>
              <Input id="state" placeholder="TX" {...register("state")} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="postalCode">ZIP</Label>
              <Input id="postalCode" placeholder="78701" {...register("postalCode")} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="rateDollars">
                {billingType === "flat"
                  ? "Default Flat Fee ($)"
                  : "Hourly Rate ($)"}
              </Label>
              <Input
                id="rateDollars"
                type="number"
                step="0.01"
                min="0"
                {...register("rateDollars", { valueAsNumber: true })}
              />
              {errors.rateDollars && <p className="text-xs text-destructive">{errors.rateDollars.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="paymentTermsDays">Payment Terms</Label>
              <Controller
                control={control}
                name="paymentTermsDays"
                render={({ field }) => (
                  <PaymentTermsSelect
                    id="paymentTermsDays"
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="clientPaymentInstructions">Payment Instructions Override (Optional)</Label>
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
              id="clientPaymentInstructions"
              rows={2}
              placeholder="Leave blank to use global Settings default"
              {...register("paymentInstructions")}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="clientPaymentTerms">Payment Terms Override (Optional)</Label>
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
              id="clientPaymentTerms"
              rows={2}
              placeholder="Leave blank to use global Settings default (supports {{DAYS}})"
              {...register("paymentTerms")}
            />
          </div>

          <div className="flex justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createClient.isPending}>
              Save Client
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
