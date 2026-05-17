"use client";
import { useParams } from "next/navigation";
import { Loader, Box } from "@mantine/core";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { AgentForm } from "@/components/agents/agent-form";
import { useAgent } from "@/hooks/use-agents";

export default function EditAgentPage() {
  const params = useParams();
  const id = Number(params.id);
  const { data, isLoading } = useAgent(id);
  return (
    <AppShell breadcrumbs={[{ label: "Accueil" }, { label: "Agents" }, { label: data ? `${data.nom} ${data.prenom}` : "—" }, { label: "Modifier" }]}>
      <PageHeader title="Modifier l'agent" />
      {isLoading ? <Box p="xl" ta="center"><Loader /></Box> : data ? <AgentForm initial={data} /> : null}
    </AppShell>
  );
}
