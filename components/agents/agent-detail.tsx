"use client";
import { Paper, Grid, Box, Text, Group, Button, Stack, Divider } from "@mantine/core";
import { IconPencil, IconId, IconEye } from "@tabler/icons-react";
import Link from "next/link";
import { useState } from "react";
import { useDisclosure } from "@mantine/hooks";
import type { Agent } from "@/types/agent";
import { useGrades } from "@/hooks/use-grades";
import { useCorps } from "@/hooks/use-corps";
import { useGenerateCard } from "@/hooks/use-agents";
import { templatesApi } from "@/lib/api/templates";
import { renderAgentTemplate } from "@/lib/template-engine";
import { generateCardPdf, downloadPdf } from "@/lib/card-pdf-generator";
import { StatusBadge } from "./status-badge";
import { PhotoUpload } from "./photo-upload";
import { CardPreviewModal } from "./card-preview-modal";
import { formatDate, ageFromDate } from "@/lib/format";
import { notifications } from "@mantine/notifications";

export function AgentDetail({ agent }: { agent: Agent }) {
  const { data: grades } = useGrades();
  const { data: corps } = useCorps();
  const generate = useGenerateCard();
  const [busy, setBusy] = useState(false);
  const [previewOpen, { open: openPreview, close: closePreview }] = useDisclosure(false);

  const grade = grades?.find((g) => g.id === agent.grade_id);
  const corpsObj = grade?.corps_id ? corps?.find((c) => c.id === grade.corps_id) : undefined;

  const handleGenerateCard = async () => {
    setBusy(true);
    try {
      const updated = await generate.mutateAsync(agent.id);

      let template;
      try {
        template = await templatesApi.getDefault();
      } catch {
        notifications.show({
          color: "red",
          title: "Aucun template",
          message: "Aucun template par défaut. Importez-en un dans /templates et marquez-le par défaut.",
        });
        return;
      }

      const html = renderAgentTemplate(template.html, updated, grade, corpsObj);
      const pdfBytes = await generateCardPdf(html, { pageWidthMm: 85.6, pageHeightMm: 54 });
      downloadPdf(pdfBytes, `carte-${updated.matricule}.pdf`);
      notifications.show({ color: "green", message: `Carte ${updated.num_carte} générée` });
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setBusy(false);
    }
  };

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
              <Text size="sm" c="dimmed">
                Matricule {agent.matricule} — {grade?.libelle ?? "?"}
                {agent.num_carte ? ` — Carte ${agent.num_carte}` : ""}
              </Text>
            </Box>
            <Group gap="sm">
              <Button component={Link} href={`/agents/modifier?id=${agent.id}`} leftSection={<IconPencil size={14} />} variant="default">Modifier</Button>
              <Button leftSection={<IconEye size={14} />} variant="default" onClick={openPreview}>
                Aperçu carte
              </Button>
              <Button leftSection={<IconId size={14} />} onClick={handleGenerateCard} loading={busy}>
                Générer carte
              </Button>
            </Group>
          </Group>
          <Divider my="md" />
          <Stack gap={6}>
            <Row label="Sexe" value={agent.sexe === "M" ? "Masculin" : "Féminin"} />
            <Row label="Date de naissance" value={`${formatDate(agent.date_naissance)} (${ageFromDate(agent.date_naissance)})`} />
            <Row label="Lieu de naissance" value={agent.lieu_naissance ?? "—"} />
            <Row label="Groupe sanguin" value={agent.groupe_sanguin ?? "—"} />
            <Row label="Grade" value={`${grade?.libelle ?? "?"}${corpsObj ? ` (${corpsObj.libelle})` : ""}`} />
            <Row label="Service" value={agent.service ?? "—"} />
            <Row label="Téléphone" value={agent.telephone ?? "—"} />
            <Row label="N° carte" value={agent.num_carte ?? "— (générer la carte pour assigner)"} />
            <Row label="Enregistré le" value={formatDate(agent.created_at)} />
          </Stack>
        </Grid.Col>
      </Grid>

      <CardPreviewModal
        agent={agent}
        grade={grade}
        corps={corpsObj}
        opened={previewOpen}
        onClose={closePreview}
      />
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
