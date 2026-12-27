import type { ExpenseCategory } from "@solo-ledger/shared";

import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS } from "@solo-ledger/shared";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

import type { ExpenseListItem } from "@/lib/queries";

import { Container } from "@/components/layout/container";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CreateExpenseSheet } from "@/features/expenses/create-expense-sheet";
import { EditExpenseSheet } from "@/features/expenses/edit-expense-sheet";
import { formatCurrency } from "@/lib/format";
import { expensesQueryOptions, useDeleteExpenseMutation } from "@/lib/queries";

export const Route = createFileRoute("/expenses")({
  loader: ({ context }) => context.queryClient.ensureQueryData(expensesQueryOptions()),
  head: () => ({
    meta: [
      { title: "Work Expenses | SoloLedger" },
    ],
  }),
  component: ExpensesPage,
});

function ExpensesPage() {
  const { data: expenses } = useSuspenseQuery(expensesQueryOptions());
  const deleteExpense = useDeleteExpenseMutation();
  const [selectedCategory, setSelectedCategory] = useState<ExpenseCategory | "all">("all");
  const [editingExpense, setEditingExpense] = useState<ExpenseListItem | null>(null);

  const filteredExpenses = useMemo(() => {
    if (selectedCategory === "all") {
      return expenses;
    }
    return expenses.filter(exp => exp.category === selectedCategory);
  }, [expenses, selectedCategory]);

  const totals = useMemo(() => {
    let spentCents = 0;
    let deductibleCents = 0;
    for (const exp of filteredExpenses) {
      spentCents += exp.amountCents;
      deductibleCents += exp.deductibleCents;
    }
    return { spentCents, deductibleCents };
  }, [filteredExpenses]);

  return (
    <Container>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Work Expenses</h1>
          <p className="text-sm text-muted-foreground">
            Schedule C deductible expenses automatically factored into net 1099 tax reserves
          </p>
        </div>

        <CreateExpenseSheet />
      </div>

      {/* Category Filter Pills + Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="mb-3 flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={selectedCategory === "all"
              ? "default"
              : "outline"}
            onClick={() => setSelectedCategory("all")}
          >
            All (
            {expenses.length}
            )
          </Button>
          {EXPENSE_CATEGORIES.map((cat) => {
            const count = expenses.filter(e => e.category === cat).length;
            if (count === 0) {
              return null;
            }
            return (
              <Button
                key={cat}
                type="button"
                size="sm"
                variant={selectedCategory === cat
                  ? "default"
                  : "outline"}
                onClick={() => setSelectedCategory(cat)}
              >
                {EXPENSE_CATEGORY_LABELS[cat]}
                {" "}
                (
                {count}
                )
              </Button>
            );
          })}
        </div>

        <div className="flex items-center gap-4 text-sm tabular-nums">
          <span className="text-muted-foreground">
            Total Spent:
            {" "}
            <strong className="text-foreground">{formatCurrency(totals.spentCents)}</strong>
          </span>
          <span className="text-muted-foreground">
            Deductible:
            {" "}
            <strong className="text-emerald-400">{formatCurrency(totals.deductibleCents)}</strong>
          </span>
        </div>
      </div>

      {/* Expenses Table */}
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-muted/40 text-xs font-medium text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Vendor</th>
              <th className="px-4 py-3">Description</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3 text-right">Business %</th>
              <th className="px-4 py-3 text-right">Deductible</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filteredExpenses.length === 0
              ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                      No expenses recorded yet. Click &ldquo;Log Expense&rdquo; to add your first deduction.
                    </td>
                  </tr>
                )
              : (
                  filteredExpenses.map(exp => (
                    <tr key={exp.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3 tabular-nums text-muted-foreground">{exp.expenseDate}</td>
                      <td className="px-4 py-3 font-medium">{exp.vendor}</td>
                      <td className="px-4 py-3 text-muted-foreground">{exp.description}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{EXPENSE_CATEGORY_LABELS[exp.category]}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(exp.amountCents)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                        {exp.businessUseBps / 100}
                        %
                      </td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums text-emerald-400">
                        {formatCurrency(exp.deductibleCents)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            onClick={() => setEditingExpense(exp)}
                            aria-label="Edit expense"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            disabled={deleteExpense.isPending}
                            onClick={() => deleteExpense.mutate(exp.id)}
                            aria-label="Delete expense"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
          </tbody>
        </table>
      </div>

      <EditExpenseSheet
        key={editingExpense?.id ?? "closed"}
        expense={editingExpense}
        onOpenChange={(open) => {
          if (!open)
            setEditingExpense(null);
        }}
      />
    </Container>
  );
}
