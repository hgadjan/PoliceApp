"use client";
import { Paper, Grid, Box, Text, Group, Button, Stack, Divider } from "@mantine/core";
import { IconPencil, IconId } from "@tabler/icons-react";
import Link from "next/link";
import type { Agent } from "@/types/agent";
import { useGrades } from "@/hooks/use-grades";
import { useCorps } from "@/hooks/use-corps";
import { StatusBadge } from "./status-badge";
import { PhotoUpload } from "./photo-upload";
import { formatDate, ageFromDate } from "@/lib/format";

export function AgentDetail({ agent }: { agent: Agent }) {
  const { data: grades } = useGrades();
  const { data: corps } = useCorps();
  const grade = grades?.find((g) => g.id === agent.grade_id);
  const corpsLib = grade?.corps_id ? corps?.find((c) => c.id === grade.corps_id)?.libelle : null;

  return (
    <Paper withBorder p="lg" radius="md" style={{ borderColor: "#e2e8f0" }}>
      <Grid gap="xl">
        <Grid.Col span={3}>
          <PhotoUpload matricule={agent.matricule} initialPath={agent.photo_path} />
          <Box mt="md" ta="center"><StatusBadge statut={agent.statut} /></Box>
        </Grid.Col>
        <Grid.Col span={9}>
          <Group justify="space-between" mb="sm">
            <Box>
              <Text size="22px" fw={700} c="#0f172a" style={{ letterSpacing: "-0.02em" }}>
                {agent.nom} {agent.prenom}
              </Text>
              <Text size="sm" c="dimmed">Matricule {agent.matricule} — {grade?.libelle ?? "?"}</Text>
            </Box>
            <Group gap="sm">
              <Button component={Link} href={`/agents/modifier?id=${agent.id}`} leftSection={<IconPencil size={14} />} variant="default">Modifier</Button>
              <Button leftSection={<IconId size={14} />} disabled>Générer carte (à venir)</Button>
            </Group>
          </Group>
          <Divider my="md" />
          <Stack gap={6}>
            <Row label="Sexe" value={agent.sexe === "M" ? "Masculin" : "Féminin"} />
            <Row label="Date de naissance" value={`${formatDate(agent.date_naissance)} (${ageFromDate(agent.date_naissance)})`} />
            <Row label="Lieu de naissance" value={agent.lieu_naissance ?? "—"} />
            <Row label="Groupe sanguin" value={agent.groupe_sanguin ?? "—"} />
            <Row label="Grade" value={`${grade?.libelle ?? "?"}${corpsLib ? ` (${corpsLib})` : ""}`} />
            <Row label="Service" value={agent.service ?? "—"} />
            <Row label="Téléphone" value={agent.telephone ?? "—"} />
            <Row label="Enregistré le" value={formatDate(agent.created_at)} />
          </Stack>
        </Grid.Col>
      </Grid>
    </Paper>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <Group gap="sm" py={6} style={{ borderBottom: "1px solid #f1f5f9" }}>
      <Text size="xs" c="dimmed" fw={600} w={140}>{label}</Text>
      <Text size="sm">{value}</Text>
    </Group>
  );
}
