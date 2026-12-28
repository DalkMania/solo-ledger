import type { ExpenseCategory } from "@solo-ledger/shared";

import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS } from "@solo-ledger/shared";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import type { ExpenseListItem } from "@/lib/queries";

import { Container } from "@/components/layout/container";
import { DataTable } from "@/components/ui/data-table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CreateExpenseSheet } from "@/features/expenses/create-expense-sheet";
import { EditExpenseSheet } from "@/features/expenses/edit-expense-sheet";
import { getExpenseColumns } from "@/features/expenses/expense-columns";
import { formatCurrency } from "@/lib/format";
import { expensesQueryOptions, useDeleteExpenseMutation } from "@/lib/queries";

export function ExpensesPage() {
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

  const expenseColumns = useMemo(
    () =>
      getExpenseColumns({
        isDeleting: id => deleteExpense.isPending && deleteExpense.variables === id,
        onEdit: expense => setEditingExpense(expense),
        onDelete: id => deleteExpense.mutate(id),
      }),
    [deleteExpense],
  );

  const selectedLabel
    = selectedCategory === "all"
      ? `All Categories (${expenses.length})`
      : `${EXPENSE_CATEGORY_LABELS[selectedCategory]} (${expenses.filter(e => e.category === selectedCategory).length})`;

  return (
    <Container>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Work Expenses</h1>
            <p className="text-sm text-muted-foreground">
              Schedule C deductible expenses automatically factored into net 1099 tax reserves
            </p>
          </div>

          <CreateExpenseSheet />
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-end gap-4 text-sm tabular-nums">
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

          <DataTable
            columns={expenseColumns}
            data={filteredExpenses}
            searchColumn="vendor"
            searchPlaceholder="Filter by vendor..."
            initialSorting={[
              { id: "expenseDate", desc: true },
            ]}
            emptyMessage="No expenses recorded yet. Click 'Log Expense' to add your first deduction."
            toolbarSlot={(
              <Select
                value={selectedCategory}
                onValueChange={(val: string | null) => {
                  if (val) {
                    setSelectedCategory(val as ExpenseCategory | "all");
                  }
                }}
              >
                <SelectTrigger className="w-56">
                  <SelectValue>{selectedLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all" label={`All Categories (${expenses.length})`}>
                    All Categories (
                    {expenses.length}
                    )
                  </SelectItem>
                  {EXPENSE_CATEGORIES.map((cat) => {
                    const count = expenses.filter(e => e.category === cat).length;
                    if (count === 0) {
                      return null;
                    }
                    const label = `${EXPENSE_CATEGORY_LABELS[cat]} (${count})`;
                    return (
                      <SelectItem key={cat} value={cat} label={label}>
                        {label}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            )}
          />
        </div>

        <EditExpenseSheet
          key={editingExpense?.id ?? "closed"}
          expense={editingExpense}
          onOpenChange={(open) => {
            if (!open)
              setEditingExpense(null);
          }}
        />
      </div>
    </Container>
  );
}
