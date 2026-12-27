import type { ExpenseFormValues } from "@solo-ledger/shared";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  calculateDeductibleCents,
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
  expenseFormSchema,
} from "@solo-ledger/shared";
import { Controller, useForm } from "react-hook-form";

import type { ExpenseListItem } from "@/lib/queries";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatCurrency } from "@/lib/format";
import { useUpdateExpenseMutation } from "@/lib/queries";

type EditExpenseSheetProps = {
  expense: ExpenseListItem | null;
  onOpenChange: (open: boolean) => void;
};

export function EditExpenseSheet({ expense, onOpenChange }: EditExpenseSheetProps) {
  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: expense
      ? {
          vendor: expense.vendor,
          description: expense.description,
          category: expense.category,
          expenseDate: expense.expenseDate,
          amountDollars: expense.amountCents / 100,
          businessUsePercent: expense.businessUseBps / 100,
          notes: expense.notes ?? "",
        }
      : {
          vendor: "",
          description: "",
          category: "software",
          expenseDate: "",
          amountDollars: 0,
          businessUsePercent: 100,
          notes: "",
        },
  });

  const updateExpense = useUpdateExpenseMutation(() => {
    onOpenChange(false);
  });

  const amountDollars = watch("amountDollars");
  const businessUsePercent = watch("businessUsePercent");

  const previewAmountCents = Math.round((Number(amountDollars) || 0) * 100);
  const previewUseBps = Math.round((Number(businessUsePercent) || 0) * 100);
  const previewDeductibleCents = calculateDeductibleCents(previewAmountCents, previewUseBps);

  return (
    <Sheet open={Boolean(expense)} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto p-6 sm:max-w-xl! sm:p-8">
        <SheetHeader>
          <SheetTitle>Edit Business Expense</SheetTitle>
          <SheetDescription>
            Update expense details or business-use allocation. Deductible totals recalculate automatically.
          </SheetDescription>
        </SheetHeader>

        {expense && (
          <form
            onSubmit={handleSubmit(values =>
              updateExpense.mutate({
                id: expense.id,
                json: {
                  vendor: values.vendor.trim(),
                  description: values.description.trim(),
                  category: values.category,
                  expenseDate: values.expenseDate,
                  amountCents: Math.round(values.amountDollars * 100),
                  businessUseBps: Math.round(values.businessUsePercent * 100),
                  notes: values.notes?.trim() || null,
                },
              }),
            )}
            className="mt-6 space-y-5"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-vendor">Vendor / Merchant</Label>
                <Input id="edit-vendor" {...register("vendor")} />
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
              <Label htmlFor="edit-description">Description</Label>
              <Input id="edit-description" {...register("description")} />
              {errors.description && <p className="text-xs text-destructive">{errors.description.message}</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-expenseDate">Date Paid</Label>
                <Input id="edit-expenseDate" type="date" {...register("expenseDate")} />
                {errors.expenseDate && <p className="text-xs text-destructive">{errors.expenseDate.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-amountDollars">Amount ($)</Label>
                <Input
                  id="edit-amountDollars"
                  type="number"
                  step="0.01"
                  min="0.01"
                  {...register("amountDollars", { valueAsNumber: true })}
                />
                {errors.amountDollars && <p className="text-xs text-destructive">{errors.amountDollars.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-businessUsePercent">Business Use (%)</Label>
                <Input
                  id="edit-businessUsePercent"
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
              <Label htmlFor="edit-notes">Notes (Optional)</Label>
              <Input id="edit-notes" {...register("notes")} />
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
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={updateExpense.isPending}>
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
