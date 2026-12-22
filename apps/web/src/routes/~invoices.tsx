import { addDaysToIsoDate, calculateSubtotalCents, calculateTaxReserveCents } from "@solo-ledger/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { api } from "../lib/api";
import { formatCurrency } from "../lib/format";

export const Route = createFileRoute("/invoices")({
  component: InvoicesPage,
});

type DraftLineItem = {
  description: string;
  quantity: number;
  unitPriceDollars: number;
};

function InvoicesPage() {
  const queryClient = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);

  const [clientId, setClientId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("INV-2026-001");
  const [issueDate, setIssueDate] = useState(today);
  const [dueDate, setDueDate] = useState(() => addDaysToIsoDate(today, 10));
  const [taxRatePercent, setTaxRatePercent] = useState(30);
  const [items, setItems] = useState<DraftLineItem[]>([
    { description: "Consulting & Development", quantity: 10, unitPriceDollars: 150 },
  ]);

  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: async () => {
      const res = await api.api.clients.$get();
      if (!res.ok)
        throw new Error("Failed to load clients");
      return res.json();
    },
  });

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ["invoices"],
    queryFn: async () => {
      const res = await api.api.invoices.$get();
      if (!res.ok)
        throw new Error("Failed to load invoices");
      return res.json();
    },
  });

  const centItems = items.map(i => ({
    description: i.description,
    quantity: Number(i.quantity) || 0,
    unitPriceCents: Math.round((Number(i.unitPriceDollars) || 0) * 100),
  }));
  const taxRateBps = Math.round((Number(taxRatePercent) || 0) * 100);
  const previewSubtotalCents = calculateSubtotalCents(centItems);
  const previewTaxCents = calculateTaxReserveCents(previewSubtotalCents, taxRateBps);

  const createInvoice = useMutation({
    mutationFn: async () => {
      const res = await api.api.invoices.$post({
        json: {
          clientId,
          invoiceNumber,
          status: "sent",
          issueDate,
          dueDate,
          taxRateBps,
          lineItems: centItems,
        },
      });
      if (!res.ok)
        throw new Error("Failed to create invoice");
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["invoices"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["stats"],
      });
    },
  });

  const markPaid = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.invoices[":id"].status.$patch({
        param: { id },
        json: {
          status: "paid",
          paidDate: new Date().toISOString().slice(0, 10),
        },
      });
      if (!res.ok)
        throw new Error("Failed to mark invoice paid");
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["invoices"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["stats"],
      });
    },
  });

  const generatePdf = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.invoices[":id"]["generate-pdf"].$post({
        param: { id },
      });
      if (!res.ok)
        throw new Error("Failed to generate Google Doc PDF");
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["invoices"],
      });
    },
  });

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Invoices</h1>

      {/* Invoice Builder */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!clientId)
            return;
          createInvoice.mutate();
        }}
        className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-6"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <select
            required
            value={clientId}
            onChange={e => setClientId(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          >
            <option value="">Select Client...</option>
            {clients.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            required
            placeholder="Invoice #"
            value={invoiceNumber}
            onChange={e => setInvoiceNumber(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <input
            required
            type="date"
            value={issueDate}
            onChange={(e) => {
              const nextIssueDate = e.target.value;
              setIssueDate(nextIssueDate);
              if (nextIssueDate) {
                setDueDate(addDaysToIsoDate(nextIssueDate, 10));
              }
            }}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <input
            required
            type="date"
            value={dueDate}
            onChange={e => setDueDate(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min="0"
            max="100"
            step="0.5"
            placeholder="Tax Set-Aside %"
            value={taxRatePercent}
            onChange={e => setTaxRatePercent(Number(e.target.value))}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
        </div>

        {/* Line Items */}
        <div className="space-y-2">
          {items.map((item, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-6">
              <input
                required
                placeholder="Description"
                value={item.description}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = { ...item, description: e.target.value };
                  setItems(next);
                }}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm sm:col-span-4"
              />
              <input
                required
                type="number"
                step="0.25"
                min="0.25"
                placeholder="Hours / Qty"
                value={item.quantity}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = {
                    ...item,
                    quantity: Number(e.target.value),
                  };
                  setItems(next);
                }}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
              <input
                required
                type="number"
                step="0.01"
                min="0"
                placeholder="Rate ($)"
                value={item.unitPriceDollars}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = {
                    ...item,
                    unitPriceDollars: Number(e.target.value),
                  };
                  setItems(next);
                }}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() => setItems([
              ...items,
              { description: "", quantity: 1, unitPriceDollars: 150 },
            ])}
            className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
          >
            + Add Line Item
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-4">
          <div className="flex gap-6 text-sm">
            <span>
              Total:
              {" "}
              <strong>{formatCurrency(previewSubtotalCents)}</strong>
            </span>
            <span className="text-amber-400">
              1099 Tax Reserve (
              {taxRatePercent}
              %):
              {" "}
              <strong>{formatCurrency(previewTaxCents)}</strong>
            </span>
          </div>
          <button
            type="submit"
            disabled={createInvoice.isPending || !clientId}
            className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            Create Invoice
          </button>
        </div>
      </form>

      {/* Invoice Ledger Table */}
      {isLoading
        ? (
            <div className="text-slate-400">Loading invoices...</div>
          )
        : (
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Invoice #</th>
                    <th className="px-4 py-3">Client</th>
                    <th className="px-4 py-3">Issued</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Tax Reserve</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {invoices.map(inv => (
                    <tr key={inv.id}>
                      <td className="px-4 py-3 font-medium">{inv.invoiceNumber}</td>
                      <td className="px-4 py-3">{inv.client.name}</td>
                      <td className="px-4 py-3 text-slate-400">{inv.issueDate}</td>
                      <td className="px-4 py-3">{formatCurrency(inv.subtotalCents)}</td>
                      <td className="px-4 py-3 text-amber-400">{formatCurrency(inv.taxReserveCents)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            inv.status === "paid"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-slate-800 text-slate-300"
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                      <td className="flex gap-2 px-4 py-3">
                        {inv.status !== "paid" && (
                          <button
                            type="button"
                            onClick={() => markPaid.mutate(inv.id)}
                            disabled={markPaid.isPending}
                            className="rounded bg-emerald-500/20 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50"
                          >
                            Mark Paid
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => generatePdf.mutate(inv.id)}
                          disabled={generatePdf.isPending}
                          className="rounded bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                        >
                          {inv.localPdfPath ? "Regenerate PDF" : "Generate PDF"}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {invoices.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                        No invoices yet. Create one above.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
    </div>
  );
}
