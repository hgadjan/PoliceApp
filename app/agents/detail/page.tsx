"use client";
import { Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Loader, Box } from "@mantine/core";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { AgentDetailDossier } from "@/components/agents/detail/agent-detail-dossier";
import { useAgent } from "@/hooks/use-agents";

function AgentDetailContent() {
  const sp = useSearchParams();
  const router = useRouter();
  const id = Number(sp.get("id"));
  const { data, isLoading } = useAgent(id || null);

  return (
    <AppShell breadcrumbs={[{ label: "Accueil" }, { label: "Agents" }, { label: data ? `${data.nom} ${data.prenom}` : "—" }]}>
      <PageHeader
        title={data ? `${data.nom} ${data.prenom}` : "Chargement…"}
        description={<span style={{ color: "#1e3a8a", cursor: "pointer" }} onClick={() => router.push("/agents")}>← Retour à la liste</span>}
      />
      {isLoading ? <Box p="xl" ta="center"><Loader /></Box> : data ? <AgentDetailDossier agent={data} /> : null}
    </AppShell>
  );
}

export default function AgentDetailPage() {
  return (
    <Suspense fallback={<Box p="xl" ta="center"><Loader /></Box>}>
      <AgentDetailContent />
    </Suspense>
  );
}
