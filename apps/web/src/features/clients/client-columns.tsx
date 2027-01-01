import type { ColumnDef } from "@tanstack/react-table";

import { ArrowUpDown, MoreHorizontal, Pencil } from "lucide-react";

import type { ClientListItem } from "@/lib/queries";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { formatCurrency } from "@/lib/format";

export function createClientColumns(onEdit: (client: ClientListItem) => void): ColumnDef<ClientListItem>[] {
  return [
    {
      accessorKey: "name",
      header: ({ column }) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-3 h-8"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Name
          <ArrowUpDown className="ml-1.5 h-3.5 w-3.5" />
        </Button>
      ),
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    {
      accessorKey: "company",
      header: "Company",
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.company ?? "—"}</span>,
    },
    {
      accessorKey: "email",
      header: "Email",
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.email}</span>,
    },
    {
      id: "address",
      header: "Address",
      cell: ({ row }) => {
        const c = row.original;
        const location = [
          c.city,
          [c.state, c.postalCode].filter(Boolean).join(" "),
        ].filter(Boolean).join(", ");
        return (
          <span className="text-muted-foreground">{[c.addressLine1, location].filter(Boolean).join(", ") || "—"}</span>
        );
      },
    },
    {
      accessorKey: "billingType",
      header: "Billing",
      cell: ({ row }) => (
        <Badge
          variant={row.original.billingType === "flat"
            ? "secondary"
            : "outline"}
          className="capitalize"
        >
          {row.original.billingType}
        </Badge>
      ),
    },
    {
      accessorKey: "defaultRateCents",
      header: ({ column }) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-3 h-8"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Default Rate
          <ArrowUpDown className="ml-1.5 h-3.5 w-3.5" />
        </Button>
      ),
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatCurrency(row.original.defaultRateCents)}
          {row.original.billingType === "hourly"
            ? "/hr"
            : ""}
        </span>
      ),
    },
    {
      accessorKey: "paymentTermsDays",
      header: "Terms",
      cell: ({ row }) => (
        <span className="tabular-nums text-muted-foreground">
          Net
          {" "}
          {row.original.paymentTermsDays}
        </span>
      ),
    },
    {
      id: "actions",
      header: () => <div className="text-right">Actions</div>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={(
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Actions for ${row.original.name}`}
                />
              )}
            >
              <MoreHorizontal className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEdit(row.original)}>
                <Pencil />
                Edit Client
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },

  ];
}
