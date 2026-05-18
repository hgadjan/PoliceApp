"use client";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { Paper, Text } from "@mantine/core";

export default function TemplateEditorPage() {
  return (
    <AppShell
      breadcrumbs={[
        { label: "Templates", href: "/templates" },
        { label: "Éditeur" },
      ]}
    >
      <PageHeader
        title="Éditeur visuel"
        description="WYSIWYG (en développement)"
      />
      <Paper withBorder p="xl" radius="md" style={{ borderColor: "#e2e8f0" }}>
        <Text c="dimmed" ta="center">
          L&apos;éditeur arrive — phase E1 (fondations) en place.
        </Text>
      </Paper>
    </AppShell>
  );
}
