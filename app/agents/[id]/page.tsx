"use client";
import { useParams, useRouter } from "next/navigation";
import { Loader, Box } from "@mantine/core";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { AgentDetail } from "@/components/agents/agent-detail";
import { useAgent } from "@/hooks/use-agents";

export default function AgentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params.id);
  const { data, isLoading } = useAgent(id);

  return (
    <AppShell breadcrumbs={[{ label: "Accueil" }, { label: "Agents" }, { label: data ? `${data.nom} ${data.prenom}` : "—" }]}>
      <PageHeader
        title={data ? `${data.nom} ${data.prenom}` : "Chargement…"}
        description={<span style={{ color: "#1e3a8a", cursor: "pointer" }} onClick={() => router.push("/agents")}>← Retour à la liste</span>}
      />
      {isLoading ? <Box p="xl" ta="center"><Loader /></Box> : data ? <AgentDetail agent={data} /> : null}
    </AppShell>
  );
}
