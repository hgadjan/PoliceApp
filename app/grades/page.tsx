"use client";
import { useState } from "react";
import { Button, Paper, Table, ActionIcon, Group, TextInput, NumberInput, Modal, Select, Stack, Text, Loader, Box } from "@mantine/core";
import { IconPlus, IconPencil, IconTrash } from "@tabler/icons-react";
import { useDisclosure } from "@mantine/hooks";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { useGrades, useCreateGrade, useUpdateGrade, useDeleteGrade } from "@/hooks/use-grades";
import { useCorps } from "@/hooks/use-corps";
import type { Grade } from "@/types/grade";

export default function GradesPage() {
  const { data, isLoading } = useGrades();
  const { data: corps } = useCorps();
  const create = useCreateGrade();
  const update = useUpdateGrade();
  const del = useDeleteGrade();
  const [opened, { open, close }] = useDisclosure();
  const [editing, setEditing] = useState<Grade | null>(null);
  const [libelle, setLibelle] = useState("");
  const [corpsId, setCorpsId] = useState<string | null>(null);
  const [ordre, setOrdre] = useState(0);

  const openCreate = () => { setEditing(null); setLibelle(""); setCorpsId(null); setOrdre(0); open(); };
  const openEdit = (g: Grade) => { setEditing(g); setLibelle(g.libelle); setCorpsId(g.corps_id ? String(g.corps_id) : null); setOrdre(g.ordre); open(); };

  const save = async () => {
    const payload = { libelle, corps_id: corpsId ? Number(corpsId) : null, ordre };
    try {
      if (editing) await update.mutateAsync({ id: editing.id, data: payload });
      else await create.mutateAsync(payload);
      notifications.show({ color: "green", message: "Grade enregistré" });
      close();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erreur";
      notifications.show({ color: "red", message: msg });
    }
  };

  const remove = (g: Grade) => modals.openConfirmModal({
    title: `Supprimer ${g.libelle} ?`,
    children: <Text size="sm">Suppression refusée si des agents utilisent ce grade.</Text>,
    labels: { confirm: "Supprimer", cancel: "Annuler" },
    confirmProps: { color: "red" },
    onConfirm: async () => {
      try { await del.mutateAsync(g.id); notifications.show({ color: "green", message: "Grade supprimé" }); }
      catch (e) {
        const msg = e instanceof Error ? e.message : "Erreur";
        notifications.show({ color: "red", message: msg });
      }
    },
  });

  return (
    <AppShell breadcrumbs={[{ label: "Accueil" }, { label: "Grades" }]}>
      <PageHeader title="Grades" description={`${data?.length ?? 0} grades définis`} actions={<Button leftSection={<IconPlus size={14} />} onClick={openCreate}>Nouveau grade</Button>} />
      <Paper withBorder radius="md" style={{ borderColor: "#e2e8f0", overflow: "hidden" }}>
        {isLoading ? <Box p="xl" ta="center"><Loader /></Box> : (
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Libellé</Table.Th>
                <Table.Th>Corps</Table.Th>
                <Table.Th>Ordre</Table.Th>
                <Table.Th style={{ width: 90, textAlign: "right" }}></Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data?.map((g) => (
                <Table.Tr key={g.id}>
                  <Table.Td>{g.libelle}</Table.Td>
                  <Table.Td>{corps?.find((c) => c.id === g.corps_id)?.libelle ?? "—"}</Table.Td>
                  <Table.Td>{g.ordre}</Table.Td>
                  <Table.Td>
                    <Group gap={4} justify="flex-end">
                      <ActionIcon variant="subtle" onClick={() => openEdit(g)}><IconPencil size={14} /></ActionIcon>
                      <ActionIcon variant="subtle" color="red" onClick={() => remove(g)}><IconTrash size={14} /></ActionIcon>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Paper>

      <Modal opened={opened} onClose={close} title={editing ? "Modifier le grade" : "Nouveau grade"} size="md">
        <Stack>
          <TextInput label="Libellé" required value={libelle} onChange={(e) => setLibelle(e.currentTarget.value)} />
          <Select label="Corps" data={corps?.map((c) => ({ value: String(c.id), label: c.libelle })) ?? []} value={corpsId} onChange={setCorpsId} clearable />
          <NumberInput label="Ordre" value={ordre} onChange={(v) => setOrdre(typeof v === "number" ? v : 0)} />
          <Group justify="flex-end"><Button variant="default" onClick={close}>Annuler</Button><Button onClick={save} loading={create.isPending || update.isPending}>Enregistrer</Button></Group>
        </Stack>
      </Modal>
    </AppShell>
  );
}
