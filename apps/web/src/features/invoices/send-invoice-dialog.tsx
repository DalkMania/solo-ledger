import type { SubmitEvent } from "react";

import { Send } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/format";
import { useRemindInvoiceEmailMutation, useSendInvoiceEmailMutation } from "@/lib/queries";

type SendInvoiceDialogProps = {
  invoice: InvoiceListItem | null;
  mode: "send" | "remind";
  onOpenChange: (open: boolean) => void;
};

export function SendInvoiceDialog({ invoice, mode, onOpenChange }: SendInvoiceDialogProps) {
  const isReminder = mode === "remind";

  const [to, setTo] = useState(() => invoice?.client.email ?? "");
  const [subject, setSubject] = useState(() => {
    if (!invoice)
      return "";
    return isReminder
      ? `Reminder: Invoice ${invoice.invoiceNumber} (Due ${invoice.dueDate})`
      : `Invoice ${invoice.invoiceNumber} (${formatCurrency(invoice.subtotalCents)})`;
  });
  const [message, setMessage] = useState(() => {
    if (!invoice)
      return "";
    const intro = isReminder
      ? `This is a friendly reminder regarding invoice ${invoice.invoiceNumber} for ${formatCurrency(invoice.subtotalCents)}, which was due on ${invoice.dueDate}.`
      : `Please find attached invoice ${invoice.invoiceNumber} for ${formatCurrency(invoice.subtotalCents)}, due on ${invoice.dueDate}.`;

    return [
      `Hi ${invoice.client.name},`,
      "",
      intro,
      invoice.paymentInstructions
        ? `\nPayment Instructions:\n${invoice.paymentInstructions}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");
  });

  const sendMutation = useSendInvoiceEmailMutation(() => onOpenChange(false));
  const remindMutation = useRemindInvoiceEmailMutation(() => onOpenChange(false));
  const isPending = sendMutation.isPending || remindMutation.isPending;

  function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    if (!invoice)
      return;
    const payload = {
      id: invoice.id,
      json: {
        to: to.trim() || undefined,
        subject: subject.trim() || undefined,
        message: message.trim() || undefined,
      },
    };
    if (isReminder) {
      remindMutation.mutate(payload);
    }
    else {
      sendMutation.mutate(payload);
    }
  }

  return (
    <Sheet open={Boolean(invoice)} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto p-6 sm:max-w-xl! sm:p-8">
        <SheetHeader>
          <SheetTitle>{isReminder ? "Send Payment Reminder" : "Email Invoice to Client"}</SheetTitle>
          <SheetDescription>
            {invoice
              ? `${invoice.invoiceNumber}.pdf will be attached automatically (generated on demand if not yet exported).`
              : "Review recipient and message before sending."}
          </SheetDescription>
        </SheetHeader>

        {invoice && (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email-to">Recipient Email</Label>
              <Input
                id="email-to"
                type="email"
                required
                value={to}
                onChange={e => setTo(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email-subject">Subject</Label>
              <Input
                id="email-subject"
                required
                value={subject}
                onChange={e => setSubject(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email-message">Message</Label>
              <Textarea
                id="email-message"
                rows={7}
                required
                value={message}
                onChange={e => setMessage(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 border-t pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                <Send className="mr-1.5 h-3.5 w-3.5" />
                {isPending
                  ? "Sending..."
                  : isReminder ? "Send Reminder" : "Send Invoice"}
              </Button>
            </div>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}
