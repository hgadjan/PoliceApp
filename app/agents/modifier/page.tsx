"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Loader, Box } from "@mantine/core";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { AgentForm } from "@/components/agents/agent-form";
import { useAgent } from "@/hooks/use-agents";

function EditContent() {
  const sp = useSearchParams();
  const id = Number(sp.get("id"));
  const { data, isLoading } = useAgent(id || null);

  return (
    <AppShell breadcrumbs={[{ label: "Accueil" }, { label: "Agents" }, { label: data ? `${data.nom} ${data.prenom}` : "—" }, { label: "Modifier" }]}>
      <PageHeader title="Modifier l'agent" />
      {isLoading ? <Box p="xl" ta="center"><Loader /></Box> : data ? <AgentForm initial={data} /> : null}
    </AppShell>
  );
}

export default function EditAgentPage() {
  return (
    <Suspense fallback={<Box p="xl" ta="center"><Loader /></Box>}>
      <EditContent />
    </Suspense>
  );
}
