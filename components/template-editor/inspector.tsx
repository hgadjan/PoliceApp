"use client";

import { useState } from "react";
import {
  Box,
  Text,
  Tabs,
  NumberInput,
  Select,
  Switch,
  ColorInput,
  SegmentedControl,
  Textarea,
  TextInput,
  Button,
  Group,
  Stack,
  Modal,
  ScrollArea,
  Divider,
  ActionIcon,
  Tooltip,
} from "@mantine/core";
import {
  IconAlignLeft,
  IconAlignCenter,
  IconAlignRight,
  IconAlignBoxLeftTop,
  IconAlignBoxCenterMiddle,
  IconAlignBoxRightBottom,
  IconLayoutAlignTop,
  IconLayoutAlignMiddle,
  IconLayoutAlignBottom,
} from "@tabler/icons-react";
import type {
  ElementDoc,
  TextElement,
  ImageElement,
  PhotoPlaceholder,
  RectElement,
  LineElement,
} from "@/types/template-editor";
import { useTemplateAssets } from "@/hooks/use-templates";
import { templatesApi } from "@/lib/api/templates";

interface InspectorProps {
  element: ElementDoc | null;
  onUpdate: (patch: Partial<ElementDoc>) => void;
  pageWidthMm: number;
  pageHeightMm: number;
  allElements: ElementDoc[];
}

/* ── Asset Picker Modal ── */

function AssetPickerModal({
  opened,
  onClose,
  onSelect,
}: {
  opened: boolean;
  onClose: () => void;
  onSelect: (filename: string) => void;
}) {
  const { data: assets } = useTemplateAssets();

  return (
    <Modal opened={opened} onClose={onClose} title="Choisir un asset" size="md">
      <ScrollArea h={320}>
        <Stack gap="xs">
          {!assets?.length && (
            <Text c="dimmed" size="sm" ta="center" py="md">
              Aucun asset disponible.
            </Text>
          )}
          {assets?.map((asset) => (
            <Group
              key={asset.filename}
              gap="sm"
              style={{
                cursor: "pointer",
                padding: "6px 8px",
                borderRadius: 6,
                border: "1px solid var(--mantine-color-gray-3)",
              }}
              onClick={() => {
                onSelect(asset.filename);
                onClose();
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={templatesApi.assetUrl(asset.filename)}
                alt={asset.filename}
                style={{ width: 40, height: 40, objectFit: "cover", borderRadius: 4 }}
              />
              <Text size="sm" style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {asset.filename}
              </Text>
            </Group>
          ))}
        </Stack>
      </ScrollArea>
    </Modal>
  );
}

/* ── Props Tab ── */

function TextProps({ el, onUpdate }: { el: TextElement; onUpdate: (p: Partial<TextElement>) => void }) {
  return (
    <Stack gap="sm">
      <Textarea
        label="Contenu"
        value={el.content}
        onChange={(e) => onUpdate({ content: e.currentTarget.value })}
        autosize
        minRows={2}
        maxRows={5}
      />
      <NumberInput
        label="Taille police (pt)"
        value={el.fontSize}
        onChange={(v) => typeof v === "number" && onUpdate({ fontSize: v })}
        min={1}
        max={200}
        step={0.5}
      />
      <Select
        label="Police"
        value={el.fontFamily}
        onChange={(v) => v && onUpdate({ fontFamily: v })}
        data={[
          { value: "system-ui", label: "System UI" },
          { value: "Inter", label: "Inter" },
          { value: "Arial", label: "Arial" },
          { value: "Helvetica", label: "Helvetica" },
          { value: "Times", label: "Times" },
          { value: "Courier", label: "Courier" },
        ]}
      />
      <Select
        label="Graisse"
        value={String(el.fontWeight)}
        onChange={(v) => v && onUpdate({ fontWeight: Number(v) as TextElement["fontWeight"] })}
        data={[
          { value: "400", label: "Normal (400)" },
          { value: "500", label: "Medium (500)" },
          { value: "600", label: "SemiBold (600)" },
          { value: "700", label: "Bold (700)" },
          { value: "800", label: "ExtraBold (800)" },
        ]}
      />
      <Switch
        label="Italique"
        checked={el.italic ?? false}
        onChange={(e) => onUpdate({ italic: e.currentTarget.checked })}
      />
      <ColorInput
        label="Couleur"
        value={el.color}
        onChange={(v) => onUpdate({ color: v })}
        format="hex"
      />
      <Box>
        <Text size="xs" fw={500} mb={4}>
          Alignement
        </Text>
        <SegmentedControl
          fullWidth
          size="xs"
          value={el.align}
          onChange={(v) => onUpdate({ align: v as TextElement["align"] })}
          data={[
            { label: "G", value: "left" },
            { label: "C", value: "center" },
            { label: "D", value: "right" },
          ]}
        />
      </Box>
      <NumberInput
        label="Interlettrage (em)"
        value={el.letterSpacing ?? 0}
        onChange={(v) => typeof v === "number" && onUpdate({ letterSpacing: v })}
        step={0.01}
        decimalScale={2}
        min={-1}
        max={5}
      />
      <NumberInput
        label="Interligne"
        value={el.lineHeight ?? 1.2}
        onChange={(v) => typeof v === "number" && onUpdate({ lineHeight: v })}
        step={0.1}
        decimalScale={2}
        min={0.5}
        max={5}
      />
      <Select
        label="Casse"
        value={el.textTransform ?? "none"}
        onChange={(v) => v && onUpdate({ textTransform: v as TextElement["textTransform"] })}
        data={[
          { value: "none", label: "Normal" },
          { value: "uppercase", label: "MAJUSCULES" },
          { value: "lowercase", label: "minuscules" },
        ]}
      />
    </Stack>
  );
}

function ImageProps({ el, onUpdate }: { el: ImageElement; onUpdate: (p: Partial<ImageElement>) => void }) {
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <Stack gap="sm">
      <AssetPickerModal
        opened={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(f) => onUpdate({ assetFilename: f })}
      />
      <Group gap="xs" align="flex-end">
        <TextInput
          label="Fichier asset"
          value={el.assetFilename}
          onChange={(e) => onUpdate({ assetFilename: e.currentTarget.value })}
          style={{ flex: 1 }}
        />
        <Button size="xs" variant="default" onClick={() => setPickerOpen(true)}>
          Parcourir…
        </Button>
      </Group>
      <Select
        label="Ajustement"
        value={el.fit}
        onChange={(v) => v && onUpdate({ fit: v as ImageElement["fit"] })}
        data={[
          { value: "cover", label: "Cover" },
          { value: "contain", label: "Contain" },
          { value: "fill", label: "Fill" },
        ]}
      />
      <Divider label="Bordure" />
      <ColorInput
        label="Couleur bordure"
        value={el.border?.color ?? "#000000"}
        onChange={(v) => onUpdate({ border: { color: v, widthMm: el.border?.widthMm ?? 0.3 } })}
        format="hex"
      />
      <NumberInput
        label="Épaisseur bordure (mm)"
        value={el.border?.widthMm ?? 0}
        onChange={(v) =>
          typeof v === "number" && onUpdate({ border: { color: el.border?.color ?? "#000000", widthMm: v } })
        }
        min={0}
        step={0.1}
        decimalScale={2}
      />
    </Stack>
  );
}

function PhotoProps({ el, onUpdate }: { el: PhotoPlaceholder; onUpdate: (p: Partial<PhotoPlaceholder>) => void }) {
  return (
    <Stack gap="sm">
      <Select
        label="Ajustement"
        value={el.fit}
        onChange={(v) => v && onUpdate({ fit: v as PhotoPlaceholder["fit"] })}
        data={[
          { value: "cover", label: "Cover" },
          { value: "contain", label: "Contain" },
        ]}
      />
      <Divider label="Bordure" />
      <ColorInput
        label="Couleur bordure"
        value={el.border?.color ?? "#000000"}
        onChange={(v) => onUpdate({ border: { color: v, widthMm: el.border?.widthMm ?? 0.3 } })}
        format="hex"
      />
      <NumberInput
        label="Épaisseur bordure (mm)"
        value={el.border?.widthMm ?? 0}
        onChange={(v) =>
          typeof v === "number" && onUpdate({ border: { color: el.border?.color ?? "#000000", widthMm: v } })
        }
        min={0}
        step={0.1}
        decimalScale={2}
      />
    </Stack>
  );
}

function RectProps({ el, onUpdate }: { el: RectElement; onUpdate: (p: Partial<RectElement>) => void }) {
  return (
    <Stack gap="sm">
      <ColorInput
        label="Remplissage"
        value={el.fill ?? "#ffffff"}
        onChange={(v) => onUpdate({ fill: v })}
        format="hex"
      />
      <ColorInput
        label="Contour"
        value={el.stroke ?? "#000000"}
        onChange={(v) => onUpdate({ stroke: v })}
        format="hex"
      />
      <NumberInput
        label="Épaisseur contour (mm)"
        value={el.strokeWidthMm ?? 0}
        onChange={(v) => typeof v === "number" && onUpdate({ strokeWidthMm: v })}
        min={0}
        step={0.1}
        decimalScale={2}
      />
      <NumberInput
        label="Rayon coins (mm)"
        value={el.cornerRadiusMm ?? 0}
        onChange={(v) => typeof v === "number" && onUpdate({ cornerRadiusMm: v })}
        min={0}
        step={0.5}
        decimalScale={2}
      />
    </Stack>
  );
}

function LineProps({ el, onUpdate }: { el: LineElement; onUpdate: (p: Partial<LineElement>) => void }) {
  return (
    <Stack gap="sm">
      <ColorInput
        label="Couleur"
        value={el.stroke}
        onChange={(v) => onUpdate({ stroke: v })}
        format="hex"
      />
      <NumberInput
        label="Épaisseur (mm)"
        value={el.strokeWidthMm}
        onChange={(v) => typeof v === "number" && onUpdate({ strokeWidthMm: v })}
        min={0.1}
        step={0.1}
        decimalScale={2}
      />
    </Stack>
  );
}

/* ── Position Tab ── */

function PositionTab({
  el,
  onUpdate,
  pageWidthMm,
  pageHeightMm,
}: {
  el: ElementDoc;
  onUpdate: (p: Partial<ElementDoc>) => void;
  pageWidthMm: number;
  pageHeightMm: number;
}) {
  return (
    <Stack gap="sm">
      <Group gap="xs" grow>
        <NumberInput
          label="X (mm)"
          value={el.x}
          onChange={(v) => typeof v === "number" && onUpdate({ x: v })}
          step={0.5}
          decimalScale={2}
        />
        <NumberInput
          label="Y (mm)"
          value={el.y}
          onChange={(v) => typeof v === "number" && onUpdate({ y: v })}
          step={0.5}
          decimalScale={2}
        />
      </Group>
      <Group gap="xs" grow>
        <NumberInput
          label="L (mm)"
          value={el.w}
          onChange={(v) => typeof v === "number" && onUpdate({ w: v })}
          min={0.1}
          step={0.5}
          decimalScale={2}
        />
        <NumberInput
          label="H (mm)"
          value={el.h}
          onChange={(v) => typeof v === "number" && onUpdate({ h: v })}
          min={0}
          step={0.5}
          decimalScale={2}
        />
      </Group>
      <NumberInput
        label="Rotation (°)"
        value={el.rotation}
        onChange={(v) => typeof v === "number" && onUpdate({ rotation: v })}
        min={0}
        max={359}
        step={1}
      />
      <Divider label="Alignement sur la page" />
      <Text size="xs" c="dimmed">
        Horizontal
      </Text>
      <Group gap="xs">
        <Tooltip label="Gauche">
          <ActionIcon variant="default" onClick={() => onUpdate({ x: 0 })}>
            <IconAlignLeft size={14} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Centrer">
          <ActionIcon
            variant="default"
            onClick={() => onUpdate({ x: (pageWidthMm - el.w) / 2 })}
          >
            <IconAlignCenter size={14} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Droite">
          <ActionIcon
            variant="default"
            onClick={() => onUpdate({ x: pageWidthMm - el.w })}
          >
            <IconAlignRight size={14} />
          </ActionIcon>
        </Tooltip>
      </Group>
      <Text size="xs" c="dimmed">
        Vertical
      </Text>
      <Group gap="xs">
        <Tooltip label="Haut">
          <ActionIcon variant="default" onClick={() => onUpdate({ y: 0 })}>
            <IconLayoutAlignTop size={14} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Milieu">
          <ActionIcon
            variant="default"
            onClick={() => onUpdate({ y: (pageHeightMm - el.h) / 2 })}
          >
            <IconLayoutAlignMiddle size={14} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Bas">
          <ActionIcon
            variant="default"
            onClick={() => onUpdate({ y: pageHeightMm - el.h })}
          >
            <IconLayoutAlignBottom size={14} />
          </ActionIcon>
        </Tooltip>
      </Group>
    </Stack>
  );
}

/* ── Layer Tab ── */

function LayerTab({
  el,
  onUpdate,
  allElements,
}: {
  el: ElementDoc;
  onUpdate: (p: Partial<ElementDoc>) => void;
  allElements: ElementDoc[];
}) {
  const currentZ = el.zIndex ?? 0;
  const allZ = allElements.map((e) => e.zIndex ?? 0);
  const maxZ = Math.max(...allZ, currentZ);
  const minZ = Math.min(...allZ, currentZ);

  return (
    <Stack gap="sm">
      <Switch
        label="Visible"
        checked={el.visible !== false}
        onChange={(e) => onUpdate({ visible: e.currentTarget.checked })}
      />
      <Switch
        label="Verrouillé"
        checked={el.locked === true}
        onChange={(e) => onUpdate({ locked: e.currentTarget.checked })}
      />
      <NumberInput
        label="Ordre (zIndex)"
        value={currentZ}
        onChange={(v) => typeof v === "number" && onUpdate({ zIndex: v })}
        step={1}
      />
      <Group gap="xs">
        <Button
          variant="default"
          size="xs"
          onClick={() => onUpdate({ zIndex: currentZ + 1 })}
        >
          Avancer
        </Button>
        <Button
          variant="default"
          size="xs"
          onClick={() => onUpdate({ zIndex: Math.max(0, currentZ - 1) })}
        >
          Reculer
        </Button>
        <Button
          variant="default"
          size="xs"
          onClick={() => onUpdate({ zIndex: maxZ + 1 })}
        >
          Premier plan
        </Button>
        <Button
          variant="default"
          size="xs"
          onClick={() => onUpdate({ zIndex: Math.max(0, minZ - 1) })}
        >
          Arrière plan
        </Button>
      </Group>
    </Stack>
  );
}

/* ── Main Inspector ── */

export function Inspector({
  element,
  onUpdate,
  pageWidthMm,
  pageHeightMm,
  allElements,
}: InspectorProps) {
  if (!element) {
    return (
      <Box
        style={{
          width: 260,
          flexShrink: 0,
          borderLeft: "1px solid var(--mantine-color-gray-3)",
          background: "var(--mantine-color-gray-0)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 16,
        }}
      >
        <Text size="sm" c="dimmed" ta="center">
          Sélectionnez un élément pour voir ses propriétés.
        </Text>
      </Box>
    );
  }

  const typeLabel: Record<ElementDoc["type"], string> = {
    text: "Texte",
    image: "Image",
    photo: "Photo",
    rect: "Rectangle",
    line: "Ligne",
  };

  return (
    <Box
      style={{
        width: 260,
        flexShrink: 0,
        borderLeft: "1px solid var(--mantine-color-gray-3)",
        background: "var(--mantine-color-gray-0)",
        display: "flex",
        flexDirection: "column",
        height: "100%",
      }}
    >
      <Box px="sm" py="xs" style={{ borderBottom: "1px solid var(--mantine-color-gray-3)" }}>
        <Text size="xs" fw={600} tt="uppercase" c="dimmed">
          {typeLabel[element.type]}
        </Text>
        <Text size="xs" c="dimmed" style={{ fontFamily: "monospace" }}>
          {element.id}
        </Text>
      </Box>

      <Tabs defaultValue="props" style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <Tabs.List px="sm">
          <Tabs.Tab value="props" fz="xs">
            Props
          </Tabs.Tab>
          <Tabs.Tab value="position" fz="xs">
            Position
          </Tabs.Tab>
          <Tabs.Tab value="layer" fz="xs">
            Calque
          </Tabs.Tab>
        </Tabs.List>

        <ScrollArea style={{ flex: 1 }}>
          <Box p="sm">
            <Tabs.Panel value="props">
              {element.type === "text" && (
                <TextProps
                  el={element}
                  onUpdate={(p) => onUpdate(p as Partial<ElementDoc>)}
                />
              )}
              {element.type === "image" && (
                <ImageProps
                  el={element}
                  onUpdate={(p) => onUpdate(p as Partial<ElementDoc>)}
                />
              )}
              {element.type === "photo" && (
                <PhotoProps
                  el={element}
                  onUpdate={(p) => onUpdate(p as Partial<ElementDoc>)}
                />
              )}
              {element.type === "rect" && (
                <RectProps
                  el={element}
                  onUpdate={(p) => onUpdate(p as Partial<ElementDoc>)}
                />
              )}
              {element.type === "line" && (
                <LineProps
                  el={element}
                  onUpdate={(p) => onUpdate(p as Partial<ElementDoc>)}
                />
              )}
            </Tabs.Panel>

            <Tabs.Panel value="position">
              <PositionTab
                el={element}
                onUpdate={onUpdate}
                pageWidthMm={pageWidthMm}
                pageHeightMm={pageHeightMm}
              />
            </Tabs.Panel>

            <Tabs.Panel value="layer">
              <LayerTab
                el={element}
                onUpdate={onUpdate}
                allElements={allElements}
              />
            </Tabs.Panel>
          </Box>
        </ScrollArea>
      </Tabs>
    </Box>
  );
}
