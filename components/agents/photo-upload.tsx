"use client";
import { useState } from "react";
import { Box, Text, FileButton, Group, Avatar, Button } from "@mantine/core";
import { IconCamera, IconUpload } from "@tabler/icons-react";
import { agentsApi } from "@/lib/api/agents";
import { notifications } from "@mantine/notifications";

interface Props { matricule: string; initialPath: string | null; }
export function PhotoUpload({ matricule, initialPath }: Props) {
  const [path, setPath] = useState<string | null>(initialPath);
  const [preview, setPreview] = useState<string | null>(initialPath ? agentsApi.photoUrl(matricule) : null);
  const [busy, setBusy] = useState(false);

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
    try {
      const res = await agentsApi.uploadPhoto(matricule, file);
      setPath(res.photo_path);
      setPreview(`${agentsApi.photoUrl(matricule)}?t=${Date.now()}`);
      notifications.show({ color: "green", message: "Photo téléversée" });
    } catch (e: unknown) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    } finally { setBusy(false); }
  };

  // suppress unused warning
  void path;

  return (
    <Box>
      <Group align="flex-start" gap="md">
        <Avatar src={preview ?? undefined} size={120} radius="md">
          <IconCamera size={32} />
        </Avatar>
        <Box style={{ flex: 1 }}>
          <Text size="sm" fw={500} mb={6}>Photo de l&apos;agent</Text>
          <FileButton onChange={handleFile} accept="image/jpeg,image/png,image/webp">
            {(props) => <Button {...props} leftSection={<IconUpload size={14} />} loading={busy} variant="default">Choisir un fichier</Button>}
          </FileButton>
          <Text size="xs" c="dimmed" mt={6}>JPG, PNG ou WebP, max 5 MB.</Text>
        </Box>
      </Group>
    </Box>
  );
}
