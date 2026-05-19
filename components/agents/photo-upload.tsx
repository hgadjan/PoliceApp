"use client";
import { useState } from "react";
import { Box, Text, FileButton, Group, Avatar, Button } from "@mantine/core";
import { IconCamera, IconUpload, IconAdjustmentsAlt } from "@tabler/icons-react";
import { agentsApi } from "@/lib/api/agents";
import { PhotoEditorModal } from "./photo-editor/photo-editor-modal";

interface Props { matricule: string; initialPath: string | null; }

export function PhotoUpload({ matricule, initialPath }: Props) {
  const [path, setPath] = useState<string | null>(initialPath);
  const [preview, setPreview] = useState<string | null>(
    initialPath ? agentsApi.photoUrl(matricule) : null
  );
  const [editorSource, setEditorSource] = useState<File | string | null>(null);

  const handleFile = (file: File | null) => {
    if (!file) return;
    setEditorSource(file);
  };

  const handleEditExisting = () => {
    setEditorSource(agentsApi.photoUrl(matricule));
  };

  const handleSaved = () => {
    // The editor uploaded the file itself — refresh the preview with a cache-bust.
    setPath(matricule);
    setPreview(`${agentsApi.photoUrl(matricule)}?t=${Date.now()}`);
  };

  void path;

  return (
    <Box>
      <Group align="flex-start" gap="md">
        <Avatar src={preview ?? undefined} size={120} radius="md">
          <IconCamera size={32} />
        </Avatar>
        <Box style={{ flex: 1 }}>
          <Text size="sm" fw={500} mb={6}>Photo de l&apos;agent</Text>
          <Group gap="xs">
            <FileButton onChange={handleFile} accept="image/jpeg,image/png,image/webp">
              {(props) => (
                <Button {...props} leftSection={<IconUpload size={14} />} variant="default">
                  Choisir un fichier
                </Button>
              )}
            </FileButton>
            {preview && (
              <Button
                variant="default"
                leftSection={<IconAdjustmentsAlt size={14} />}
                onClick={handleEditExisting}
              >
                Éditer
              </Button>
            )}
          </Group>
          <Text size="xs" c="dimmed" mt={6}>JPG, PNG ou WebP, max 5 MB.</Text>
        </Box>
      </Group>

      {editorSource !== null && (
        <PhotoEditorModal
          opened={true}
          onClose={() => setEditorSource(null)}
          source={editorSource}
          matricule={matricule}
          onSaved={handleSaved}
        />
      )}
    </Box>
  );
}
