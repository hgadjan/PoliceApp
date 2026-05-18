"use client";
import { useState } from "react";
import { Button, Paper, Loader, Box, Text, Group } from "@mantine/core";
import { IconPlus, IconEdit } from "@tabler/icons-react";
import Link from "next/link";
import { useDisclosure } from "@mantine/hooks";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { TemplatesTable } from "@/components/templates/templates-table";
import { TemplateImportModal } from "@/components/templates/template-import-modal";
import { TemplateEditModal } from "@/components/templates/template-edit-modal";
import { TemplateAssetsSection } from "@/components/templates/template-assets-section";
import { useTemplates, useUpdateTemplate, useDeleteTemplate } from "@/hooks/use-templates";
import type { Template } from "@/types/template";

export default function TemplatesPage() {
  const { data, isLoading } = useTemplates();
  const update = useUpdateTemplate();
  const del = useDeleteTemplate();

  const [importOpened, { open: openImport, close: closeImport }] = useDisclosure();
  const [editTarget, setEditTarget] = useState<Template | null>(null);

  const toggleDefault = async (t: Template, next: boolean) => {
    try {
      await update.mutateAsync({ id: t.id, data: { par_defaut: next } });
      notifications.show({ color: "green", message: next ? "Marqué par défaut" : "Retiré du défaut" });
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const remove = (t: Template) => modals.openConfirmModal({
    title: `Supprimer ${t.nom} ?`,
    children: <Text size="sm">Cette action est irréversible. Les assets associés ne sont pas supprimés automatiquement.</Text>,
    labels: { confirm: "Supprimer", cancel: "Annuler" }, confirmProps: { color: "red" },
    onConfirm: async () => {
      try { await del.mutateAsync(t.id); notifications.show({ color: "green", message: "Supprimé" }); }
      catch (e) { notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" }); }
    },
  });

  return (
    <AppShell breadcrumbs={[{ label: "Accueil" }, { label: "Templates" }]}>
      <PageHeader
        title="Templates de cartes"
        description={`${data?.length ?? 0} template${(data?.length ?? 0) > 1 ? "s" : ""} importé${(data?.length ?? 0) > 1 ? "s" : ""}`}
        actions={
          <Group gap="sm">
            <Button
              component={Link}
              href="/templates/editor"
              leftSection={<IconEdit size={14} />}
              variant="light"
            >
              Nouvel éditeur
            </Button>
            <Button leftSection={<IconPlus size={14} />} onClick={openImport}>
              Importer un template
            </Button>
          </Group>
        }
      />

      <Paper withBorder radius="md" style={{ borderColor: "#e2e8f0", overflow: "hidden" }}>
        {isLoading ? <Box p="xl" ta="center"><Loader /></Box> : (
          <TemplatesTable
            templates={data ?? []}
            onToggleDefault={toggleDefault}
            onEdit={setEditTarget}
            onDelete={remove}
            isUpdating={update.isPending}
          />
        )}
      </Paper>

      <TemplateAssetsSection />

      <TemplateImportModal opened={importOpened} onClose={closeImport} />
      <TemplateEditModal key={editTarget?.id} template={editTarget} opened={editTarget !== null} onClose={() => setEditTarget(null)} />
    </AppShell>
  );
}
