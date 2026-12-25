import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./api";

export const queryKeys = {
  clients: ["clients"] as const,
  invoices: ["invoices"] as const,
  settings: ["settings"] as const,
  expenses: ["expenses"] as const,
  stats: (year: number) => ["stats", year] as const,
};

// --- Query Options (reusable in both hooks and route loaders) ---

export function clientsQueryOptions() {
  return queryOptions({
    queryKey: queryKeys.clients,
    queryFn: async () => {
      const res = await api.api.clients.$get();
      if (!res.ok) {
        throw new Error("Failed to fetch clients");
      }
      return res.json();
    },
  });
}

export function invoicesQueryOptions() {
  return queryOptions({
    queryKey: queryKeys.invoices,
    queryFn: async () => {
      const res = await api.api.invoices.$get();
      if (!res.ok) {
        throw new Error("Failed to fetch invoices");
      }
      return res.json();
    },
  });
}

export function settingsQueryOptions() {
  return queryOptions({
    queryKey: queryKeys.settings,
    queryFn: async () => {
      const res = await api.api.settings.$get();
      if (!res.ok) {
        throw new Error("Failed to fetch settings");
      }
      return res.json();
    },
  });
}

export function statsQueryOptions(year: number) {
  return queryOptions({
    queryKey: queryKeys.stats(year),
    queryFn: async () => {
      const res = await api.api.stats.$get({
        query: {
          year: String(year),
        },
      });
      if (!res.ok) {
        throw new Error("Failed to load 1099 stats");
      }
      return res.json();
    },
  });
}

// --- Query Hooks ---

export function useClientsQuery() {
  return useQuery(clientsQueryOptions());
}

export function useInvoicesQuery() {
  return useQuery(invoicesQueryOptions());
}

export function useSettingsQuery() {
  return useQuery(settingsQueryOptions());
}

export function useStatsQuery(year: number) {
  return useQuery(statsQueryOptions(year));
}

// --- Mutation Hooks ---

export type CreateClientInput = Parameters<typeof api.api.clients.$post>[0]["json"];

export function useCreateClientMutation(onSuccessCallback?: () => void) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (json: CreateClientInput) => {
      const res = await api.api.clients.$post({ json });
      if (!res.ok) {
        throw new Error("Failed to create client");
      }
      return res.json();
    },
    onSuccess: () => {
      onSuccessCallback?.();
      void queryClient.invalidateQueries({ queryKey: queryKeys.clients });
    },
  });
}

export type CreateInvoiceInput = Parameters<typeof api.api.invoices.$post>[0]["json"];

export function useCreateInvoiceMutation(onSuccessCallback?: () => void) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (json: CreateInvoiceInput) => {
      const res = await api.api.invoices.$post({ json });
      if (!res.ok) {
        throw new Error("Failed to create invoice");
      }
      return res.json();
    },
    onSuccess: () => {
      onSuccessCallback?.();
      void queryClient.invalidateQueries({ queryKey: queryKeys.invoices });
      void queryClient.invalidateQueries({
        queryKey: ["stats"],
      });
    },
  });
}

export function useMarkInvoicePaidMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.invoices[":id"].status.$patch({
        param: { id },
        json: {
          status: "paid",
          paidDate: new Date().toISOString().slice(0, 10),
        },
      });
      if (!res.ok) {
        throw new Error("Failed to mark invoice paid");
      }
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.invoices });
      void queryClient.invalidateQueries({
        queryKey: ["stats"],
      });
    },
  });
}

export function useGenerateInvoicePdfMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.invoices[":id"]["generate-pdf"].$post({
        param: { id },
      });
      if (!res.ok) {
        throw new Error("Failed to generate Google Doc PDF");
      }
      return res.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.invoices });
    },
  });
}

export type UpdateSettingsInput = Parameters<typeof api.api.settings.$patch>[0]["json"];

export function useUpdateSettingsMutation(onSuccessCallback?: () => void) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (json: UpdateSettingsInput) => {
      const res = await api.api.settings.$patch({ json });
      if (!res.ok) {
        throw new Error("Failed to update settings");
      }
      return res.json();
    },
    onSuccess: (updated) => {
      onSuccessCallback?.();
      queryClient.setQueryData(queryKeys.settings, updated);
    },
  });
}

export type ClientListItem = Awaited<
  ReturnType<NonNullable<ReturnType<typeof clientsQueryOptions>["queryFn"]>>
>[number];

export type InvoiceListItem = Awaited<
  ReturnType<NonNullable<ReturnType<typeof invoicesQueryOptions>["queryFn"]>>
>[number];

export type UserSettings = Awaited<
  ReturnType<NonNullable<ReturnType<typeof settingsQueryOptions>["queryFn"]>>
>;

export function expensesQueryOptions() {
  return queryOptions({
    queryKey: queryKeys.expenses,
    queryFn: async () => {
      const res = await api.api.expenses.$get();
      if (!res.ok) {
        throw new Error("Failed to fetch expenses");
      }
      return res.json();
    },
  });
}

export function useExpensesQuery() {
  return useQuery(expensesQueryOptions());
}

export type CreateExpenseInput = Parameters<typeof api.api.expenses.$post>[0]["json"];

export function useCreateExpenseMutation(onSuccessCallback?: () => void) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (json: CreateExpenseInput) => {
      const res = await api.api.expenses.$post({ json });
      if (!res.ok) {
        throw new Error("Failed to create expense");
      }
      return res.json();
    },
    onSuccess: () => {
      onSuccessCallback?.();
      void queryClient.invalidateQueries({ queryKey: queryKeys.expenses });
      void queryClient.invalidateQueries({
        queryKey: ["stats"],
      });
    },
  });
}

export function useDeleteExpenseMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.api.expenses[":id"].$delete({
        param: { id },
      });
      if (!res.ok) {
        throw new Error("Failed to delete expense");
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.expenses });
      void queryClient.invalidateQueries({
        queryKey: ["stats"],
      });
    },
  });
}

export type ExpenseListItem = Awaited<
  ReturnType<NonNullable<ReturnType<typeof expensesQueryOptions>["queryFn"]>>
>[number];
