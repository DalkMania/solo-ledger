import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useCreateClientMutation } from "@/lib/queries";

const clientFormSchema = z.object({
  name: z.string().min(1, "Client name is required"),
  email: z.email("Valid email is required"),
  company: z.string().optional(),
  addressLine1: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  postalCode: z.string().optional(),
  billingType: z.enum(["hourly", "flat"]),
  rateDollars: z.number().min(0, "Rate must be 0 or greater"),
  paymentTermsDays: z.number().int().min(0).max(180),
});

type ClientFormValues = z.infer<typeof clientFormSchema>;

export function CreateClientSheet() {
  const [open, setOpen] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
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
    },
  });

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
              <Label htmlFor="paymentTermsDays">Payment Terms (Days)</Label>
              <Input
                id="paymentTermsDays"
                type="number"
                min="0"
                max="180"
                {...register("paymentTermsDays", { valueAsNumber: true })}
              />
            </div>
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
