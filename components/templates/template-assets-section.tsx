"use client";
import { Paper, Table, Text, Group, Button, ActionIcon, FileButton, Anchor } from "@mantine/core";
import { IconUpload, IconTrash, IconExternalLink } from "@tabler/icons-react";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { useTemplateAssets, useUploadAsset, useDeleteAsset } from "@/hooks/use-templates";
import { templatesApi } from "@/lib/api/templates";

function humanSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function TemplateAssetsSection() {
  const { data, isLoading } = useTemplateAssets();
  const upload = useUploadAsset();
  const del = useDeleteAsset();

  const handleUpload = async (file: File | null) => {
    if (!file) return;
    try {
      await upload.mutateAsync(file);
      notifications.show({ color: "green", message: "Asset téléversé" });
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const remove = (filename: string) => modals.openConfirmModal({
    title: `Supprimer ${filename} ?`,
    children: <Text size="sm">Les templates qui référencent ce fichier ne pourront plus l'afficher.</Text>,
    labels: { confirm: "Supprimer", cancel: "Annuler" }, confirmProps: { color: "red" },
    onConfirm: async () => {
      try { await del.mutateAsync(filename); notifications.show({ color: "green", message: "Supprimé" }); }
      catch (e) { notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" }); }
    },
  });

  return (
    <Paper withBorder p="md" radius="md" style={{ borderColor: "#e2e8f0", marginTop: 16 }}>
      <Group justify="space-between" mb="sm">
        <Text fw={600}>Assets (images, fontes…)</Text>
        <FileButton onChange={handleUpload} accept="image/*,font/*,.woff,.woff2,.ttf">
          {(props) => <Button {...props} size="xs" leftSection={<IconUpload size={14} />} loading={upload.isPending}>Téléverser asset</Button>}
        </FileButton>
      </Group>

      {isLoading ? (
        <Text size="sm" c="dimmed">Chargement…</Text>
      ) : !data || data.length === 0 ? (
        <Text size="sm" c="dimmed" ta="center" py="md">Aucun asset. Téléversez les images de fond utilisées par vos templates.</Text>
      ) : (
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Fichier</Table.Th>
              <Table.Th>Taille</Table.Th>
              <Table.Th style={{ width: 140, textAlign: "right" }}>Actions</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.map((a) => (
              <Table.Tr key={a.filename}>
                <Table.Td>
                  <Anchor href={templatesApi.assetUrl(a.filename)} target="_blank" rel="noopener noreferrer">
                    {a.filename} <IconExternalLink size={10} style={{ verticalAlign: "middle" }} />
                  </Anchor>
                </Table.Td>
                <Table.Td><Text size="sm" c="dimmed">{humanSize(a.size)}</Text></Table.Td>
                <Table.Td>
                  <Group gap={4} justify="flex-end">
                    <ActionIcon variant="subtle" color="red" aria-label="Supprimer" onClick={() => remove(a.filename)}><IconTrash size={14} /></ActionIcon>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Paper>
  );
}
