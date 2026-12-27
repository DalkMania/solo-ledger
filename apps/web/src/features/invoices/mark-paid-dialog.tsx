import type { SubmitEvent } from "react";

import { useState } from "react";

import type { InvoiceListItem } from "@/lib/queries";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatCurrency } from "@/lib/format";
import { useMarkInvoicePaidMutation } from "@/lib/queries";

type MarkPaidDialogProps = {
  invoice: InvoiceListItem | null;
  onOpenChange: (open: boolean) => void;
};

export function MarkPaidDialog({ invoice, onOpenChange }: MarkPaidDialogProps) {
  const [paidDate, setPaidDate] = useState(() => new Date().toISOString().slice(0, 10));

  const markPaid = useMarkInvoicePaidMutation(() => {
    onOpenChange(false);
  });

  function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    if (!invoice || !paidDate)
      return;
    markPaid.mutate({ id: invoice.id, paidDate });
  }

  return (
    <Sheet open={Boolean(invoice)} onOpenChange={onOpenChange}>
      <SheetContent className="w-full p-6 sm:max-w-md sm:p-8">
        <SheetHeader>
          <SheetTitle>Record Payment</SheetTitle>
          <SheetDescription>
            {invoice
              ? `Confirm the cash-basis pay date for ${invoice.invoiceNumber} (${formatCurrency(invoice.subtotalCents)}).`
              : "Confirm the cash-basis pay date."}
          </SheetDescription>
        </SheetHeader>

        {invoice && (
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="paidDate">Date Paid (Determines 1099 Tax Year &amp; IRS Quarter)</Label>
              <Input
                id="paidDate"
                type="date"
                required
                value={paidDate}
                onChange={e => setPaidDate(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 border-t pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={markPaid.isPending || !paidDate}>
                {markPaid.isPending ? "Saving..." : "Confirm Payment"}
              </Button>
            </div>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
