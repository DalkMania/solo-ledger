import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatCurrency } from "@/lib/format";

export const Route = createFileRoute("/clients")({
  component: ClientsPage,
});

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

function ClientsPage() {
  const queryClient = useQueryClient();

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

  const { data: clients = [], isLoading } = useQuery({
    queryKey: ["clients"],
    queryFn: async () => {
      const res = await api.api.clients.$get();
      if (!res.ok)
        throw new Error("Failed to fetch clients");
      return res.json();
    },
  });

  const createClient = useMutation({
    mutationFn: async (values: ClientFormValues) => {
      const res = await api.api.clients.$post({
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
        },
      });
      if (!res.ok)
        throw new Error("Failed to create client");
      return res.json();
    },
    onSuccess: () => {
      reset();
      void queryClient.invalidateQueries({
        queryKey: ["clients"],
      });
    },
  });

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold tracking-tight">Clients</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add New Client</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(values => createClient.mutate(values))} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

              <div className="space-y-1.5">
                <Label htmlFor="company">Company</Label>
                <Input id="company" placeholder="Acme Corp (optional)" {...register("company")} />
              </div>

              <div className="space-y-1.5">
                <Label>Billing Type</Label>
                <Controller
                  control={control}
                  name="billingType"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select billing type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="hourly">Hourly</SelectItem>
                        <SelectItem value="flat">Flat Rate</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
              <div className="space-y-1.5 lg:col-span-2">
                <Label htmlFor="addressLine1">Street Address</Label>
                <Input id="addressLine1" placeholder="123 Main St" {...register("addressLine1")} />
              </div>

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
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={createClient.isPending}>
                Add Client
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {isLoading
        ? (
            <div className="text-muted-foreground">Loading clients...</div>
          )
        : (
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Company</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Address</TableHead>
                      <TableHead>Billing</TableHead>
                      <TableHead>Default Rate</TableHead>
                      <TableHead>Terms</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {clients.map((c) => {
                      const location = [
                        c.city,
                        [c.state, c.postalCode].filter(Boolean).join(" "),
                      ]
                        .filter(Boolean)
                        .join(", ");

                      return (
                        <TableRow key={c.id}>
                          <TableCell className="font-medium">{c.name}</TableCell>
                          <TableCell className="text-muted-foreground">{c.company ?? "—"}</TableCell>
                          <TableCell className="text-muted-foreground">{c.email}</TableCell>
                          <TableCell className="text-muted-foreground">
                            {[c.addressLine1, location].filter(Boolean).join(", ") || "—"}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={c.billingType === "flat"
                                ? "secondary"
                                : "outline"}
                              className="capitalize"
                            >
                              {c.billingType}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {formatCurrency(c.defaultRateCents)}
                            {c.billingType === "hourly"
                              ? "/hr"
                              : ""}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            Net
                            {c.paymentTermsDays}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {clients.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                          No clients yet. Add your first client above.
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
