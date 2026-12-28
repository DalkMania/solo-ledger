import type { ColumnDef } from "@tanstack/react-table";

import { EXPENSE_CATEGORY_LABELS } from "@solo-ledger/shared";
import { ArrowUpDown, Pencil, Trash2 } from "lucide-react";

import type { ExpenseListItem } from "@/lib/queries";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";

type ExpenseColumnsActions = {
  isDeleting: (id: string) => boolean;
  onEdit: (expense: ExpenseListItem) => void;
  onDelete: (id: string) => void;
};

export function getExpenseColumns({
  isDeleting,
  onEdit,
  onDelete,
}: ExpenseColumnsActions): ColumnDef<ExpenseListItem>[] {
  return [
    {
      accessorKey: "expenseDate",
      header: ({ column }) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-3 h-8"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Date
          <ArrowUpDown className="ml-1.5 h-3.5 w-3.5" />
        </Button>
      ),
      cell: ({ row }) => <span className="tabular-nums text-muted-foreground">{row.original.expenseDate}</span>,
    },
    {
      accessorKey: "vendor",
      header: ({ column }) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-3 h-8"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Vendor
          <ArrowUpDown className="ml-1.5 h-3.5 w-3.5" />
        </Button>
      ),
      cell: ({ row }) => <span className="font-medium">{row.original.vendor}</span>,
    },
    {
      accessorKey: "description",
      header: "Description",
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.description}</span>,
    },
    {
      accessorKey: "category",
      header: "Category",
      cell: ({ row }) => (
        <Badge variant="outline">{EXPENSE_CATEGORY_LABELS[row.original.category]}</Badge>
      ),
    },
    {
      accessorKey: "amountCents",
      header: ({ column }) => (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-mr-3 h-8"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Amount
            <ArrowUpDown className="ml-1.5 h-3.5 w-3.5" />
          </Button>
        </div>
      ),
      cell: ({ row }) => (
        <div className="text-right tabular-nums">{formatCurrency(row.original.amountCents)}</div>
      ),
    },
    {
      accessorKey: "businessUseBps",
      header: () => <div className="text-right">Business %</div>,
      cell: ({ row }) => (
        <div className="text-right tabular-nums text-muted-foreground">
          {row.original.businessUseBps / 100}
          %
        </div>
      ),
    },
    {
      accessorKey: "deductibleCents",
      header: ({ column }) => (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-mr-3 h-8"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Deductible
            <ArrowUpDown className="ml-1.5 h-3.5 w-3.5" />
          </Button>
        </div>
      ),
      cell: ({ row }) => (
        <div className="text-right font-medium tabular-nums text-emerald-400">
          {formatCurrency(row.original.deductibleCents)}
        </div>
      ),
    },
    {
      id: "actions",
      header: () => <div className="text-right">Actions</div>,
      cell: ({ row }) => {
        const exp = row.original;
        return (
          <div className="flex items-center justify-end gap-1">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={() => onEdit(exp)}
              aria-label={`Edit ${exp.vendor}`}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-muted-foreground hover:text-destructive"
              disabled={isDeleting(exp.id)}
              onClick={() => onDelete(exp.id)}
              aria-label={`Delete ${exp.vendor}`}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        );
      },
    },
  ];
}
