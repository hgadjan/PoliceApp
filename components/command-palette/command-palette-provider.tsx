"use client";
import { Spotlight } from "@mantine/spotlight";
import { IconSearch, IconUser, IconPlus, IconLayoutDashboard, IconUsers } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useAgents } from "@/hooks/use-agents";

export function CommandPaletteProvider() {
  const router = useRouter();
  const { data } = useAgents({ page_size: 50 });

  const agentActions = (data?.items ?? []).map((a) => ({
    id: `agent-${a.id}`,
    label: `${a.nom} ${a.prenom}`,
    description: `${a.matricule}`,
    onClick: () => router.push(`/agents/detail?id=${a.id}`),
    leftSection: <IconUser size={16} />,
  }));

  const actions = [
    { group: "Agents", actions: agentActions },
    {
      group: "Actions",
      actions: [
        { id: "new-agent", label: "Créer un nouvel agent", onClick: () => router.push("/agents/nouveau"), leftSection: <IconPlus size={16} /> },
      ],
    },
    {
      group: "Navigation",
      actions: [
        { id: "nav-dash", label: "Tableau de bord", onClick: () => router.push("/dashboard"), leftSection: <IconLayoutDashboard size={16} /> },
        { id: "nav-agents", label: "Agents", onClick: () => router.push("/agents"), leftSection: <IconUsers size={16} /> },
      ],
    },
  ];

  return (
    <Spotlight
      actions={actions as any}
      searchProps={{ leftSection: <IconSearch size={16} />, placeholder: "Que voulez-vous faire ?" }}
      shortcut={["mod + k"]}
      nothingFound="Aucun résultat"
    />
  );
}
