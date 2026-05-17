"use client";
import { Paper, Stack, Code, Text, Group } from "@mantine/core";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";

export default function ParametresPage() {
  return (
    <AppShell breadcrumbs={[{ label: "Accueil" }, { label: "Paramètres" }]}>
      <PageHeader title="Paramètres" description="Configuration et informations système" />

      <Stack gap="md">
        <Paper withBorder p="md" radius="md" style={{ borderColor: "#e2e8f0" }}>
          <Text fw={600} mb="xs">Serveur local</Text>
          <Text size="sm" c="dimmed">Port d'écoute : <Code>8765</Code> (configurable au démarrage via variable d'env <Code>POLICEAPP_PORT</Code>)</Text>
          <Text size="sm" c="dimmed">Écoute uniquement sur <Code>127.0.0.1</Code> en MVP — l'API LAN sera activable dans une version future.</Text>
        </Paper>

        <Paper withBorder p="md" radius="md" style={{ borderColor: "#e2e8f0" }}>
          <Text fw={600} mb="xs">Données locales</Text>
          <Text size="sm" c="dimmed" mb="sm">La base SQLite et les photos sont stockées dans le dossier d'app data de l'utilisateur :</Text>
          <Group>
            <Code>~/Library/Application Support/ne.gov.PoliceApp.PoliceApp/</Code> (macOS)
            <Code>%APPDATA%/ne.gov.PoliceApp.PoliceApp/</Code> (Windows)
          </Group>
        </Paper>

        <Paper withBorder p="md" radius="md" style={{ borderColor: "#e2e8f0" }}>
          <Text fw={600} mb="xs">À propos</Text>
          <Text size="sm" c="dimmed">PoliceApp v0.1.0 — MVP local single-user</Text>
        </Paper>
      </Stack>
    </AppShell>
  );
}
