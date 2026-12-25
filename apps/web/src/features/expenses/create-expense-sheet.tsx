import type { ExpenseFormValues } from "@solo-ledger/shared";

import { zodResolver } from "@hookform/resolvers/zod";
import { calculateDeductibleCents, EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS, expenseFormSchema } from "@solo-ledger/shared";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { formatCurrency } from "@/lib/format";
import { useCreateExpenseMutation } from "@/lib/queries";

export function CreateExpenseSheet() {
  const [open, setOpen] = useState(false);
  const [initialToday] = useState(() => new Date().toISOString().slice(0, 10));

  const {
    register,
    control,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: {
      vendor: "",
      description: "",
      category: "software",
      expenseDate: initialToday,
      amountDollars: 0,
      businessUsePercent: 100,
      notes: "",
    },
  });

  const createExpense = useCreateExpenseMutation(() => {
    // toast.success("Expense logged");
    reset({
      vendor: "",
      description: "",
      category: "software",
      expenseDate: initialToday,
      amountDollars: 0,
      businessUsePercent: 100,
      notes: "",
    });
    setOpen(false);
  });

  const amountDollars = watch("amountDollars");
  const businessUsePercent = watch("businessUsePercent");

  const previewAmountCents = Math.round((Number(amountDollars) || 0) * 100);
  const previewUseBps = Math.round((Number(businessUsePercent) || 0) * 100);
  const previewDeductibleCents = calculateDeductibleCents(previewAmountCents, previewUseBps);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={(
          <Button>
            <Plus className="mr-1.5 h-4 w-4" />
            Log Expense
          </Button>
        )}
      />
      <SheetContent className="w-full overflow-y-auto p-6 sm:max-w-xl! sm:p-8">
        <SheetHeader>
          <SheetTitle>Log Business Expense</SheetTitle>
          <SheetDescription>
            Track Schedule C deductible costs. Deductible amounts reduce net 1099 profit and 1040-ES tax reserves.
          </SheetDescription>
        </SheetHeader>

        <form
          onSubmit={handleSubmit(values =>
            createExpense.mutate({
              vendor: values.vendor.trim(),
              description: values.description.trim(),
              category: values.category,
              expenseDate: values.expenseDate,
              amountCents: Math.round(values.amountDollars * 100),
              businessUseBps: Math.round(values.businessUsePercent * 100),
              notes: values.notes?.trim() || null,
            }),
          )}
          className="mt-6 space-y-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="vendor">Vendor / Merchant</Label>
              <Input id="vendor" placeholder="Vercel, Apple, Linear..." {...register("vendor")} />
              {errors.vendor && <p className="text-xs text-destructive">{errors.vendor.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label>Schedule C Category</Label>
              <Controller
                control={control}
                name="category"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(val: string | null) => {
                      if (val) {
                        field.onChange(val);
                      }
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>{EXPENSE_CATEGORY_LABELS[field.value]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {EXPENSE_CATEGORIES.map(cat => (
                        <SelectItem key={cat} value={cat} label={EXPENSE_CATEGORY_LABELS[cat]}>
                          {EXPENSE_CATEGORY_LABELS[cat]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Description</Label>
            <Input
              id="description"
              placeholder="Pro hosting subscription, ergonomic keyboard..."
              {...register("description")}
            />
            {errors.description && <p className="text-xs text-destructive">{errors.description.message}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="expenseDate">Date Paid</Label>
              <Input id="expenseDate" type="date" {...register("expenseDate")} />
              {errors.expenseDate && <p className="text-xs text-destructive">{errors.expenseDate.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="amountDollars">Amount ($)</Label>
              <Input
                id="amountDollars"
                type="number"
                step="0.01"
                min="0.01"
                {...register("amountDollars", { valueAsNumber: true })}
              />
              {errors.amountDollars && <p className="text-xs text-destructive">{errors.amountDollars.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="businessUsePercent">Business Use (%)</Label>
              <Input
                id="businessUsePercent"
                type="number"
                step="1"
                min="1"
                max="100"
                {...register("businessUsePercent", { valueAsNumber: true })}
              />
              {errors.businessUsePercent && (
                <p className="text-xs text-destructive">{errors.businessUsePercent.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes (Optional)</Label>
            <Input id="notes" placeholder="Receipt reference or business purpose" {...register("notes")} />
          </div>

          <div className="space-y-4 border-t pt-4">
            <div className="flex items-center justify-between rounded-lg bg-muted/30 px-4 py-3 text-sm tabular-nums">
              <span className="text-muted-foreground">
                Deductible Write-Off (
                {businessUsePercent || 0}
                %):
              </span>
              <strong className="text-emerald-400">{formatCurrency(previewDeductibleCents)}</strong>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createExpense.isPending}>
                Save Expense
              </Button>
            </div>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
