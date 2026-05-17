"use client";
import { useState } from "react";
import { Button, Paper, Table, ActionIcon, Group, TextInput, NumberInput, Modal, Stack, Text, Loader, Box } from "@mantine/core";
import { IconPlus, IconPencil, IconTrash } from "@tabler/icons-react";
import { useDisclosure } from "@mantine/hooks";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { useCorps, useCreateCorps, useUpdateCorps, useDeleteCorps } from "@/hooks/use-corps";
import type { Corps } from "@/types/corps";

export default function CorpsPage() {
  const { data, isLoading } = useCorps();
  const create = useCreateCorps();
  const update = useUpdateCorps();
  const del = useDeleteCorps();
  const [opened, { open, close }] = useDisclosure();
  const [editing, setEditing] = useState<Corps | null>(null);
  const [libelle, setLibelle] = useState("");
  const [ordre, setOrdre] = useState(0);

  const openCreate = () => { setEditing(null); setLibelle(""); setOrdre(0); open(); };
  const openEdit = (c: Corps) => { setEditing(c); setLibelle(c.libelle); setOrdre(c.ordre); open(); };
  const save = async () => {
    try {
      if (editing) await update.mutateAsync({ id: editing.id, data: { libelle, ordre } });
      else await create.mutateAsync({ libelle, ordre });
      notifications.show({ color: "green", message: "Corps enregistré" });
      close();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erreur";
      notifications.show({ color: "red", message: msg });
    }
  };
  const remove = (c: Corps) => modals.openConfirmModal({
    title: `Supprimer ${c.libelle} ?`,
    children: <Text size="sm">Suppression refusée si des grades utilisent ce corps.</Text>,
    labels: { confirm: "Supprimer", cancel: "Annuler" }, confirmProps: { color: "red" },
    onConfirm: async () => {
      try { await del.mutateAsync(c.id); notifications.show({ color: "green", message: "Supprimé" }); }
      catch (e) {
        const msg = e instanceof Error ? e.message : "Erreur";
        notifications.show({ color: "red", message: msg });
      }
    },
  });

  return (
    <AppShell breadcrumbs={[{ label: "Accueil" }, { label: "Corps" }]}>
      <PageHeader title="Corps" description={`${data?.length ?? 0} corps définis`} actions={<Button leftSection={<IconPlus size={14} />} onClick={openCreate}>Nouveau corps</Button>} />
      <Paper withBorder radius="md" style={{ borderColor: "#e2e8f0", overflow: "hidden" }}>
        {isLoading ? <Box p="xl" ta="center"><Loader /></Box> : (
          <Table>
            <Table.Thead><Table.Tr><Table.Th>Libellé</Table.Th><Table.Th>Ordre</Table.Th><Table.Th style={{ width: 90, textAlign: "right" }}></Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>
              {data?.map((c) => (
                <Table.Tr key={c.id}>
                  <Table.Td>{c.libelle}</Table.Td>
                  <Table.Td>{c.ordre}</Table.Td>
                  <Table.Td><Group gap={4} justify="flex-end"><ActionIcon variant="subtle" onClick={() => openEdit(c)}><IconPencil size={14} /></ActionIcon><ActionIcon variant="subtle" color="red" onClick={() => remove(c)}><IconTrash size={14} /></ActionIcon></Group></Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Paper>
      <Modal opened={opened} onClose={close} title={editing ? "Modifier le corps" : "Nouveau corps"} size="md">
        <Stack>
          <TextInput label="Libellé" required value={libelle} onChange={(e) => setLibelle(e.currentTarget.value)} />
          <NumberInput label="Ordre" value={ordre} onChange={(v) => setOrdre(typeof v === "number" ? v : 0)} />
          <Group justify="flex-end"><Button variant="default" onClick={close}>Annuler</Button><Button onClick={save} loading={create.isPending || update.isPending}>Enregistrer</Button></Group>
        </Stack>
      </Modal>
    </AppShell>
  );
}
