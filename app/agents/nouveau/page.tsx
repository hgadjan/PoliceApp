"use client";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { AgentForm } from "@/components/agents/agent-form";

export default function NewAgentPage() {
  return (
    <AppShell breadcrumbs={[{ label: "Accueil" }, { label: "Agents" }, { label: "Nouveau" }]}>
      <PageHeader title="Nouvel agent" description="Créer un nouvel agent dans la base. La photo se téléverse depuis la fiche après création." />
      <AgentForm />
    </AppShell>
  );
}
