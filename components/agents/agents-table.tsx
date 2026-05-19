"use client";
import { Table, Checkbox, Text, Group, ActionIcon, Tooltip } from "@mantine/core";
import { IconEye, IconPencil, IconId } from "@tabler/icons-react";
import Link from "next/link";
import type { Agent } from "@/types/agent";
import { AgentAvatar } from "./agent-avatar";
import { StatusBadge } from "./status-badge";
import { formatDate } from "@/lib/format";
import { useGrades } from "@/hooks/use-grades";

interface Props {
  agents: Agent[];
  selectedIds: Set<number>;
  onToggle: (id: number) => void;
  onToggleAll: () => void;
  allSelected: boolean;
}

export function AgentsTable({ agents, selectedIds, onToggle, onToggleAll, allSelected }: Props) {
  const { data: grades } = useGrades();
  const gradeName = (id: number) => grades?.find((g) => g.id === id)?.libelle ?? "—";

  if (agents.length === 0) {
    return <Text c="dimmed" ta="center" py="xl">Aucun agent. Cliquez sur « Nouvel agent » pour commencer.</Text>;
  }

  return (
    <Table striped highlightOnHover verticalSpacing="sm">
      <Table.Thead>
        <Table.Tr>
          <Table.Th style={{ width: 36 }}><Checkbox checked={allSelected} onChange={onToggleAll} /></Table.Th>
          <Table.Th>Matricule</Table.Th>
          <Table.Th>Agent</Table.Th>
          <Table.Th>Grade</Table.Th>
          <Table.Th>Service</Table.Th>
          <Table.Th>Statut</Table.Th>
          <Table.Th style={{ textAlign: "right", width: 120 }}>Actions</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {agents.map((a) => (
          <Table.Tr key={a.id}>
            <Table.Td><Checkbox checked={selectedIds.has(a.id)} onChange={() => onToggle(a.id)} /></Table.Td>
            <Table.Td><Text className="mono" size="xs" fw={500} c="#475569">{a.matricule}</Text></Table.Td>
            <Table.Td>
              <Group gap="sm">
                <AgentAvatar nom={a.nom} prenom={a.prenom} matricule={a.matricule} photoPath={a.photo_path} updatedAt={a.updated_at} size={28} />
                <div>
                  <Text fw={500} size="sm">{a.nom} {a.prenom}</Text>
                  <Text size="xs" c="dimmed">Né(e) le {formatDate(a.date_naissance)}</Text>
                </div>
              </Group>
            </Table.Td>
            <Table.Td>{gradeName(a.grade_id)}</Table.Td>
            <Table.Td>{a.service ?? "—"}</Table.Td>
            <Table.Td><StatusBadge statut={a.statut} /></Table.Td>
            <Table.Td>
              <Group gap={4} justify="flex-end">
                <Tooltip label="Voir"><ActionIcon component={Link} href={`/agents/detail?id=${a.id}`} variant="subtle"><IconEye size={16} /></ActionIcon></Tooltip>
                <Tooltip label="Modifier"><ActionIcon component={Link} href={`/agents/modifier?id=${a.id}`} variant="subtle"><IconPencil size={16} /></ActionIcon></Tooltip>
                <Tooltip label="Carte (à venir)"><ActionIcon variant="subtle" disabled><IconId size={16} /></ActionIcon></Tooltip>
              </Group>
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}
