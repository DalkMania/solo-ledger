import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import type { ClientListItem } from "@/lib/queries";

import { Container } from "@/components/layout/container";
import { DataTable } from "@/components/ui/data-table";
import { createClientColumns } from "@/features/clients/client-columns";
import { CreateClientSheet } from "@/features/clients/create-client-sheet";
import { EditClientSheet } from "@/features/clients/edit-client-sheet";
import { clientsQueryOptions, useClientsQuery } from "@/lib/queries";

export const Route = createFileRoute("/clients")({
  loader: ({ context }) => context.queryClient.ensureQueryData(clientsQueryOptions()),
  head: () => ({
    meta: [
      { title: "Clients | SoloLedger" },
      {
        name: "description",
        content: "Manage client billing contacts, addresses, and default hourly or flat rates.",
      },
    ],
  }),
  component: ClientsPage,
});

function ClientsPage() {
  const { data: clients = [], isLoading } = useClientsQuery();
  const [editingClient, setEditingClient] = useState<ClientListItem | null>(null);

  const columns = useMemo(() => createClientColumns(setEditingClient), []);

  return (
    <Container>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Clients</h1>
            <p className="text-sm text-muted-foreground">
              Manage billing contacts, addresses, and default hourly or flat rates
            </p>
          </div>

          <CreateClientSheet />
        </div>

        {isLoading
          ? (
              <div className="text-muted-foreground">Loading clients...</div>
            )
          : (
              <DataTable
                columns={columns}
                data={clients}
                searchColumn="name"
                searchPlaceholder="Filter clients by name..."
                initialSorting={[
                  { id: "name", desc: false },
                ]}
                emptyMessage="No clients yet. Click 'Add Client' to get started."
              />
            )}

        <EditClientSheet
          client={editingClient}
          onOpenChange={(open) => {
            if (!open)
              setEditingClient(null);
          }}
        />
      </div>
    </Container>
  );
}
