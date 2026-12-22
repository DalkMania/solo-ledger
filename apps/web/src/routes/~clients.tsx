import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { api } from "../lib/api";
import { formatCurrency } from "../lib/format";

export const Route = createFileRoute("/clients")({
  component: ClientsPage,
});

function ClientsPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [rateDollars, setRateDollars] = useState("150");
  const [paymentTermsDays, setPaymentTermsDays] = useState("30");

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
    mutationFn: async () => {
      const res = await api.api.clients.$post({
        json: {
          name,
          email,
          company: company.trim() || null,
          addressLine1: addressLine1.trim() || null,
          city: city.trim() || null,
          state: state.trim() || null,
          postalCode: postalCode.trim() || null,
          defaultRateCents: Math.round(Number(rateDollars || 0) * 100),
          paymentTermsDays: Number(paymentTermsDays || 30),
        },
      });
      if (!res.ok)
        throw new Error("Failed to create client");
      return res.json();
    },
    onSuccess: () => {
      setName("");
      setEmail("");
      setCompany("");
      setAddressLine1("");
      setCity("");
      setState("");
      setPostalCode("");
      void queryClient.invalidateQueries({
        queryKey: ["clients"],
      });
    },
  });

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Clients</h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createClient.mutate();
        }}
        className="grid gap-4 rounded-xl border border-slate-800 bg-slate-900 p-6 sm:grid-cols-2 lg:grid-cols-5"
      >
        <input
          required
          placeholder="Client Name"
          value={name}
          onChange={e => setName(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
        />
        <input
          required
          type="email"
          placeholder="Email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
        />
        <input
          placeholder="Company (optional)"
          value={company}
          onChange={e => setCompany(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
        />
        <input
          placeholder="Street Address (optional)"
          value={addressLine1}
          onChange={e => setAddressLine1(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm sm:col-span-2"
        />
        <input
          placeholder="City"
          value={city}
          onChange={e => setCity(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
        />
        <input
          placeholder="State"
          value={state}
          onChange={e => setState(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
        />
        <input
          placeholder="ZIP Code"
          value={postalCode}
          onChange={e => setPostalCode(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
        />

        <input
          type="number"
          min="0"
          step="1"
          placeholder="Hourly Rate ($)"
          value={rateDollars}
          onChange={e => setRateDollars(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
        />
        <div className="flex gap-2">
          <input
            type="number"
            min="0"
            max="180"
            placeholder="Terms (days)"
            value={paymentTermsDays}
            onChange={e => setPaymentTermsDays(e.target.value)}
            className="w-24 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={createClient.isPending}
            className="flex-1 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            Add
          </button>
        </div>
      </form>

      {isLoading
        ? (
            <div className="text-slate-400">Loading clients...</div>
          )
        : (
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Default Rate</th>
                    <th className="px-4 py-3">Terms</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {clients.map(c => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-medium">{c.name}</td>
                      <td className="px-4 py-3 text-slate-400">{c.company ?? "—"}</td>
                      <td className="px-4 py-3 text-slate-400">{c.email}</td>
                      <td className="px-4 py-3">
                        {formatCurrency(c.defaultRateCents)}
                        /hr
                      </td>
                      <td className="px-4 py-3 text-slate-400">
                        Net
                        {c.paymentTermsDays}
                      </td>
                    </tr>
                  ))}
                  {clients.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                        No clients yet. Add your first client above.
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
