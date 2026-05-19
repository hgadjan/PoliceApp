"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Modal, Grid, Box, Button, Group, Loader, Alert } from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";
import { notifications } from "@mantine/notifications";
import Konva from "konva";
import type { Action, CropRect } from "./types";
import { usePhotoEditorState } from "./use-photo-editor-state";
import { PhotoCanvas, STAGE_WIDTH, STAGE_HEIGHT } from "./photo-canvas";
import { PhotoControls } from "./photo-controls";
import { PhotoToolbar } from "./photo-toolbar";
import { exportToFile } from "@/lib/photo/export";
import { agentsApi } from "@/lib/api/agents";

interface Props {
  opened: boolean;
  onClose: () => void;
  source: File | string;
  matricule: string;
  onSaved: () => void;
}

export function PhotoEditorModal({ opened, onClose, source, matricule, onSaved }: Props) {
  const { state, dispatch } = usePhotoEditorState();
  const stageRef = useRef<Konva.Stage | null>(null);

  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  /**
   * Wrap dispatch so that after a `reset`, the crop is immediately re-inscribed
   * to the current stage dimensions. Without this, the crop overlay would
   * disappear (state.crop.width === 0) until the user manually drags a handle,
   * which would also disable the Save button.
   */
  const wrappedDispatch = useCallback<React.Dispatch<Action>>((action) => {
    dispatch(action);
    if (action.type === "reset" || action.type === "rotate") {
      // After reset/rotate, the reducer sets crop to {0,0,0,0}; re-init it.
      dispatch({ type: "initCrop", stageWidth: STAGE_WIDTH, stageHeight: STAGE_HEIGHT });
    }
  }, [dispatch]);

  // Reset state + recompute object URL whenever the modal opens or the source changes.
  useEffect(() => {
    if (!opened) return;
    setLoadError(null);
    dispatch({ type: "reset" });

    if (source instanceof File) {
      const url = URL.createObjectURL(source);
      setImgUrl(url);
      return () => URL.revokeObjectURL(url);
    }

    // Remote URL — fetch as blob to avoid CORS-tainted canvas surprises.
    let cancelled = false;
    let objectUrl: string | null = null;
    fetch(source)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.blob();
      })
      .then((b) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(b);
        setImgUrl(objectUrl);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setLoadError(e instanceof Error ? e.message : "Échec du chargement");
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [opened, source, dispatch]);

  const handleSave = async () => {
    if (!stageRef.current) return;
    setSaving(true);
    try {
      const file = await exportToFile(stageRef.current, state.crop, matricule);
      await agentsApi.uploadPhoto(matricule, file);
      notifications.show({ color: "green", message: "Photo enregistrée" });
      onSaved();
      onClose();
    } catch (e) {
      notifications.show({
        color: "red",
        message: e instanceof Error ? e.message : "Erreur à l'enregistrement",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCropChange = useCallback(
    (rect: CropRect) => dispatch({ type: "setCrop", rect }),
    [dispatch]
  );
  const handleImageLoaded = useCallback(
    (w: number, h: number) => dispatch({ type: "initCrop", stageWidth: w, stageHeight: h }),
    [dispatch]
  );

  const canSave = useMemo(
    () => Boolean(imgUrl) && state.crop.width > 0 && state.crop.height > 0,
    [imgUrl, state.crop.width, state.crop.height]
  );

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={`Éditeur photo — ${matricule}`}
      size="xl"
      centered
      closeOnClickOutside={!saving}
      closeOnEscape={!saving}
    >
      {loadError && (
        <Alert color="red" icon={<IconAlertCircle size={16} />} mb="md">
          Échec du chargement de la photo : {loadError}
        </Alert>
      )}

      <Grid gap="md">
        <Grid.Col span={8}>
          <Box style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            {imgUrl ? (
              <PhotoCanvas
                src={imgUrl}
                state={state}
                onImageLoaded={handleImageLoaded}
                onCropChange={handleCropChange}
                stageRef={stageRef}
              />
            ) : (
              <Box style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Loader />
              </Box>
            )}
            <PhotoToolbar dispatch={wrappedDispatch} mirrorActive={state.mirror} />
          </Box>
        </Grid.Col>

        <Grid.Col span={4}>
          <Box style={{ border: "1px solid var(--mantine-color-gray-2)", borderRadius: 8 }}>
            <PhotoControls state={state} dispatch={dispatch} />
          </Box>
        </Grid.Col>
      </Grid>

      <Group justify="flex-end" mt="md">
        <Button variant="default" onClick={onClose} disabled={saving}>
          Annuler
        </Button>
        <Button onClick={handleSave} loading={saving} disabled={!canSave}>
          Enregistrer la photo
        </Button>
      </Group>
    </Modal>
  );
}
