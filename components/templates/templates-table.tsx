"use client";
import { Table, Switch, ActionIcon, Group, Text, Menu, Button } from "@mantine/core";
import { IconPencil, IconTrash, IconDownload, IconChevronDown, IconPalette } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import type { Template } from "@/types/template";
import { templatesApi } from "@/lib/api/templates";
import { formatDate } from "@/lib/format";

interface Props {
  templates: Template[];
  onToggleDefault: (t: Template, next: boolean) => void;
  onEdit: (t: Template) => void;
  onDelete: (t: Template) => void;
  isUpdating?: boolean;
}

export function TemplatesTable({ templates, onToggleDefault, onEdit, onDelete, isUpdating }: Props) {
  const router = useRouter();

  if (templates.length === 0) {
    return <Text c="dimmed" ta="center" py="xl">Aucun template. Cliquez sur « Importer un template » pour commencer.</Text>;
  }
  return (
    <Table striped highlightOnHover verticalSpacing="sm">
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Nom</Table.Th>
          <Table.Th>Description</Table.Th>
          <Table.Th>Par défaut</Table.Th>
          <Table.Th>Importé le</Table.Th>
          <Table.Th style={{ width: 220, textAlign: "right" }}>Actions</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {templates.map((t) => (
          <Table.Tr key={t.id}>
            <Table.Td><Text fw={500} size="sm">{t.nom}</Text></Table.Td>
            <Table.Td><Text size="sm" c="dimmed">{t.description ?? "—"}</Text></Table.Td>
            <Table.Td><Switch checked={t.par_defaut} onChange={(e) => onToggleDefault(t, e.currentTarget.checked)} disabled={isUpdating} /></Table.Td>
            <Table.Td><Text size="xs" c="dimmed">{formatDate(t.created_at)}</Text></Table.Td>
            <Table.Td>
              <Group gap={4} justify="flex-end">
                <ActionIcon
                  variant="subtle"
                  color="violet"
                  onClick={() => router.push(`/templates/editor?id=${t.id}`)}
                  aria-label="Modifier dans l'éditeur visuel"
                  title="Modifier dans l'éditeur visuel"
                >
                  <IconPalette size={14} />
                </ActionIcon>
                <ActionIcon variant="subtle" onClick={() => onEdit(t)} aria-label="Modifier"><IconPencil size={14} /></ActionIcon>
                <Menu>
                  <Menu.Target>
                    <Button size="xs" variant="default" leftSection={<IconDownload size={14} />} rightSection={<IconChevronDown size={12} />}>
                      Exporter
                    </Button>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item component="a" href={templatesApi.exportHtmlUrl(t.id)} download>
                      .html (raw)
                    </Menu.Item>
                    <Menu.Item component="a" href={templatesApi.exportJsonUrl(t.id)} download>
                      .json (avec assets)
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
                <ActionIcon variant="subtle" color="red" onClick={() => onDelete(t)} aria-label="Supprimer"><IconTrash size={14} /></ActionIcon>
              </Group>
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}
