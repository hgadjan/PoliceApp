"use client";
import { Box, Text, Button } from "@mantine/core";
import { IconTrash } from "@tabler/icons-react";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { useDeleteAgent } from "@/hooks/use-agents";

interface Props { ids: number[]; onClear: () => void; }
export function BulkActionBar({ ids, onClear }: Props) {
  const del = useDeleteAgent();
  if (ids.length === 0) return null;
  const handleDelete = () => {
    modals.openConfirmModal({
      title: `Supprimer ${ids.length} agent${ids.length > 1 ? "s" : ""} ?`,
      children: <Text size="sm">Cette action est irréversible.</Text>,
      labels: { confirm: "Supprimer", cancel: "Annuler" },
      confirmProps: { color: "red" },
      onConfirm: async () => {
        for (const id of ids) {
          try { await del.mutateAsync(id); } catch (e: any) { notifications.show({ color: "red", message: e.message }); }
        }
        notifications.show({ color: "green", message: `${ids.length} supprimé(s)` });
        onClear();
      },
    });
  };
  return (
    <Box style={{ background: "#0f172a", color: "white", padding: "8px 14px", display: "flex", alignItems: "center", gap: 10, fontSize: 13 }}>
      <Text c="white" fw={600} size="sm">{ids.length} sélectionné{ids.length > 1 ? "s" : ""}</Text>
      <Text c="#475569">|</Text>
      <Button leftSection={<IconTrash size={14} />} size="xs" color="red" variant="filled" onClick={handleDelete}>
        Supprimer
      </Button>
      <Text size="xs" c="#94a3b8" ml="auto">Échap pour désélectionner</Text>
    </Box>
  );
}
