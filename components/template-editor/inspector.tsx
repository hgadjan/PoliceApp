"use client";

import { useState } from "react";
import {
  Box,
  Text,
  Tabs,
  NumberInput,
  Select,
  Checkbox,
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
  IconLayoutAlignTop,
  IconLayoutAlignMiddle,
  IconLayoutAlignBottom,
  IconLetterT,
  IconPhoto,
  IconUser,
  IconRectangle,
  IconMinus,
  IconCopy,
  IconTrash,
  IconArrowUp,
  IconArrowDown,
  IconArrowBarToUp,
  IconArrowBarToDown,
} from "@tabler/icons-react";
import type {
  ElementDoc,
  PageDoc,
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
  page: PageDoc;
  onChange: (patch: Partial<ElementDoc>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onMoveLayer: (direction: "up" | "down" | "top" | "bottom") => void;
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
              <Text
                size="sm"
                style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
              >
                {asset.filename}
              </Text>
            </Group>
          ))}
        </Stack>
      </ScrollArea>
    </Modal>
  );
}

/* ── Props Tab sub-components ── */

function TextProps({
  el,
  onUpdate,
}: {
  el: TextElement;
  onUpdate: (p: Partial<TextElement>) => void;
}) {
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
      <Select
        label="Police"
        value={el.fontFamily}
        onChange={(v) => v && onUpdate({ fontFamily: v })}
        data={[
          { value: "system-ui", label: "System UI" },
          { value: "Inter", label: "Inter" },
          { value: "Arial", label: "Arial" },
          { value: "Helvetica", label: "Helvetica" },
          { value: "Georgia", label: "Georgia" },
          { value: "Times New Roman", label: "Times New Roman" },
          { value: "Courier New", label: "Courier New" },
          { value: "JetBrains Mono", label: "JetBrains Mono" },
        ]}
      />
      <NumberInput
        label="Taille (pt)"
        value={el.fontSize}
        onChange={(v) => typeof v === "number" && onUpdate({ fontSize: v })}
        min={4}
        max={72}
        step={0.5}
        decimalScale={1}
      />
      <Box>
        <Text size="xs" fw={500} mb={4}>
          Graisse
        </Text>
        <SegmentedControl
          fullWidth
          size="xs"
          value={String(el.fontWeight)}
          onChange={(v) => onUpdate({ fontWeight: Number(v) as TextElement["fontWeight"] })}
          data={[
            { label: "400", value: "400" },
            { label: "500", value: "500" },
            { label: "600", value: "600" },
            { label: "700", value: "700" },
            { label: "800", value: "800" },
          ]}
        />
      </Box>
      <Checkbox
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
            { label: <IconAlignLeft size={14} />, value: "left" },
            { label: <IconAlignCenter size={14} />, value: "center" },
            { label: <IconAlignRight size={14} />, value: "right" },
          ]}
        />
      </Box>
      <NumberInput
        label="Interlettrage (em)"
        value={el.letterSpacing ?? 0}
        onChange={(v) => typeof v === "number" && onUpdate({ letterSpacing: v })}
        step={0.01}
        decimalScale={2}
        min={-0.1}
        max={0.5}
      />
      <NumberInput
        label="Interligne"
        value={el.lineHeight ?? 1.2}
        onChange={(v) => typeof v === "number" && onUpdate({ lineHeight: v })}
        step={0.05}
        decimalScale={2}
        min={0.8}
        max={2.5}
      />
      <Box>
        <Text size="xs" fw={500} mb={4}>
          Casse
        </Text>
        <SegmentedControl
          fullWidth
          size="xs"
          value={el.textTransform ?? "none"}
          onChange={(v) => onUpdate({ textTransform: v as TextElement["textTransform"] })}
          data={[
            { label: "Aa", value: "none" },
            { label: "AA", value: "uppercase" },
            { label: "aa", value: "lowercase" },
          ]}
        />
      </Box>
    </Stack>
  );
}

function ImageProps({
  el,
  onUpdate,
}: {
  el: ImageElement;
  onUpdate: (p: Partial<ImageElement>) => void;
}) {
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
      {el.assetFilename && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={templatesApi.assetUrl(el.assetFilename)}
          alt={el.assetFilename}
          style={{ width: "100%", maxHeight: 80, objectFit: "contain", borderRadius: 4, border: "1px solid var(--mantine-color-gray-3)" }}
        />
      )}
      <Box>
        <Text size="xs" fw={500} mb={4}>
          Ajustement
        </Text>
        <SegmentedControl
          fullWidth
          size="xs"
          value={el.fit}
          onChange={(v) => onUpdate({ fit: v as ImageElement["fit"] })}
          data={[
            { label: "Cover", value: "cover" },
            { label: "Contain", value: "contain" },
            { label: "Fill", value: "fill" },
          ]}
        />
      </Box>
      <Divider label="Bordure" />
      <ColorInput
        label="Couleur bordure"
        value={el.border?.color ?? "#000000"}
        onChange={(v) => onUpdate({ border: { color: v, widthMm: el.border?.widthMm ?? 0 } })}
        format="hex"
      />
      <NumberInput
        label="Épaisseur bordure (mm)"
        value={el.border?.widthMm ?? 0}
        onChange={(v) =>
          typeof v === "number" &&
          onUpdate({ border: { color: el.border?.color ?? "#000000", widthMm: v } })
        }
        min={0}
        max={5}
        step={0.1}
        decimalScale={2}
      />
    </Stack>
  );
}

function PhotoProps({
  el,
  onUpdate,
}: {
  el: PhotoPlaceholder;
  onUpdate: (p: Partial<PhotoPlaceholder>) => void;
}) {
  return (
    <Stack gap="sm">
      <Box
        style={{
          padding: "8px 12px",
          background: "var(--mantine-color-blue-0)",
          borderRadius: 6,
          border: "1px solid var(--mantine-color-blue-2)",
        }}
      >
        <Text size="xs" c="blue">
          Cet emplacement affichera la photo de l&apos;agent lors du rendu.
        </Text>
      </Box>
      <Box>
        <Text size="xs" fw={500} mb={4}>
          Ajustement
        </Text>
        <SegmentedControl
          fullWidth
          size="xs"
          value={el.fit}
          onChange={(v) => onUpdate({ fit: v as PhotoPlaceholder["fit"] })}
          data={[
            { label: "Cover", value: "cover" },
            { label: "Contain", value: "contain" },
          ]}
        />
      </Box>
      <Divider label="Bordure" />
      <ColorInput
        label="Couleur bordure"
        value={el.border?.color ?? "#000000"}
        onChange={(v) => onUpdate({ border: { color: v, widthMm: el.border?.widthMm ?? 0 } })}
        format="hex"
      />
      <NumberInput
        label="Épaisseur bordure (mm)"
        value={el.border?.widthMm ?? 0}
        onChange={(v) =>
          typeof v === "number" &&
          onUpdate({ border: { color: el.border?.color ?? "#000000", widthMm: v } })
        }
        min={0}
        max={5}
        step={0.1}
        decimalScale={2}
      />
    </Stack>
  );
}

function RectProps({
  el,
  onUpdate,
}: {
  el: RectElement;
  onUpdate: (p: Partial<RectElement>) => void;
}) {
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
        max={5}
        step={0.1}
        decimalScale={2}
      />
      <NumberInput
        label="Rayon coins (mm)"
        value={el.cornerRadiusMm ?? 0}
        onChange={(v) => typeof v === "number" && onUpdate({ cornerRadiusMm: v })}
        min={0}
        max={20}
        step={0.5}
        decimalScale={2}
      />
    </Stack>
  );
}

function LineProps({
  el,
  onUpdate,
}: {
  el: LineElement;
  onUpdate: (p: Partial<LineElement>) => void;
}) {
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
        max={10}
        step={0.1}
        decimalScale={2}
      />
    </Stack>
  );
}

/* ── Position Tab ── */

function PositionTab({
  el,
  page,
  onUpdate,
}: {
  el: ElementDoc;
  page: PageDoc;
  onUpdate: (p: Partial<ElementDoc>) => void;
}) {
  return (
    <Stack gap="sm">
      <Group gap="xs" grow>
        <NumberInput
          label="X (mm)"
          value={el.x}
          onChange={(v) => typeof v === "number" && onUpdate({ x: v })}
          min={0}
          step={0.5}
          decimalScale={2}
        />
        <NumberInput
          label="Y (mm)"
          value={el.y}
          onChange={(v) => typeof v === "number" && onUpdate({ y: v })}
          min={0}
          step={0.5}
          decimalScale={2}
        />
      </Group>
      <Group gap="xs" grow>
        <NumberInput
          label="L (mm)"
          value={el.w}
          onChange={(v) => typeof v === "number" && onUpdate({ w: v })}
          min={1}
          step={0.5}
          decimalScale={2}
        />
        <NumberInput
          label="H (mm)"
          value={el.h}
          onChange={(v) => typeof v === "number" && onUpdate({ h: v })}
          min={1}
          step={0.5}
          decimalScale={2}
        />
      </Group>
      <NumberInput
        label="Rotation (°)"
        value={el.rotation}
        onChange={(v) => typeof v === "number" && onUpdate({ rotation: v })}
        min={-180}
        max={180}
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
            onClick={() => onUpdate({ x: (page.widthMm - el.w) / 2 })}
          >
            <IconAlignCenter size={14} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Droite">
          <ActionIcon
            variant="default"
            onClick={() => onUpdate({ x: page.widthMm - el.w })}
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
            onClick={() => onUpdate({ y: (page.heightMm - el.h) / 2 })}
          >
            <IconLayoutAlignMiddle size={14} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Bas">
          <ActionIcon
            variant="default"
            onClick={() => onUpdate({ y: page.heightMm - el.h })}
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
  onMoveLayer,
}: {
  el: ElementDoc;
  onUpdate: (p: Partial<ElementDoc>) => void;
  onMoveLayer: (direction: "up" | "down" | "top" | "bottom") => void;
}) {
  return (
    <Stack gap="sm">
      <Text size="xs" fw={500} c="dimmed" tt="uppercase">
        Ordre des calques
      </Text>
      <Group gap="xs" wrap="wrap">
        <Tooltip label="Vers le haut">
          <ActionIcon variant="default" onClick={() => onMoveLayer("up")}>
            <IconArrowUp size={14} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Vers le bas">
          <ActionIcon variant="default" onClick={() => onMoveLayer("down")}>
            <IconArrowDown size={14} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Devant tout">
          <ActionIcon variant="default" onClick={() => onMoveLayer("top")}>
            <IconArrowBarToUp size={14} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Derrière tout">
          <ActionIcon variant="default" onClick={() => onMoveLayer("bottom")}>
            <IconArrowBarToDown size={14} />
          </ActionIcon>
        </Tooltip>
      </Group>
      <Group gap="xs">
        <Button size="xs" variant="default" onClick={() => onMoveLayer("up")}>
          Vers le haut
        </Button>
        <Button size="xs" variant="default" onClick={() => onMoveLayer("down")}>
          Vers le bas
        </Button>
      </Group>
      <Group gap="xs">
        <Button size="xs" variant="default" onClick={() => onMoveLayer("top")}>
          Devant tout
        </Button>
        <Button size="xs" variant="default" onClick={() => onMoveLayer("bottom")}>
          Derrière tout
        </Button>
      </Group>
      <Divider />
      <Checkbox
        label="Verrouillé"
        checked={el.locked === true}
        onChange={(e) => onUpdate({ locked: e.currentTarget.checked })}
      />
      <Checkbox
        label="Visible"
        checked={el.visible !== false}
        onChange={(e) => onUpdate({ visible: e.currentTarget.checked })}
      />
    </Stack>
  );
}

/* ── Type label + icon helpers ── */

const TYPE_LABEL: Record<ElementDoc["type"], string> = {
  text: "Texte",
  image: "Image",
  photo: "Photo agent",
  rect: "Rectangle",
  line: "Ligne",
};

function TypeIcon({ type }: { type: ElementDoc["type"] }) {
  const size = 14;
  switch (type) {
    case "text":
      return <IconLetterT size={size} />;
    case "image":
      return <IconPhoto size={size} />;
    case "photo":
      return <IconUser size={size} />;
    case "rect":
      return <IconRectangle size={size} />;
    case "line":
      return <IconMinus size={size} />;
  }
}

/* ── Main Inspector ── */

export function Inspector({
  element,
  page,
  onChange,
  onDelete,
  onDuplicate,
  onMoveLayer,
}: InspectorProps) {
  /* Empty state */
  if (!element) {
    return (
      <Box
        style={{
          width: 240,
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
          Sélectionnez un élément sur le canvas pour modifier ses propriétés.
        </Text>
      </Box>
    );
  }

  return (
    <Box
      style={{
        width: 240,
        flexShrink: 0,
        borderLeft: "1px solid var(--mantine-color-gray-3)",
        background: "var(--mantine-color-gray-0)",
        display: "flex",
        flexDirection: "column",
        height: "100%",
      }}
    >
      {/* Header */}
      <Box
        px="sm"
        py="xs"
        style={{ borderBottom: "1px solid var(--mantine-color-gray-3)" }}
      >
        <Group justify="space-between" align="center">
          <Group gap={6} align="center">
            <TypeIcon type={element.type} />
            <Text size="xs" fw={600}>
              {TYPE_LABEL[element.type]}
            </Text>
          </Group>
          <Group gap={4}>
            <Tooltip label="Dupliquer">
              <ActionIcon size="sm" variant="subtle" onClick={onDuplicate}>
                <IconCopy size={13} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Supprimer">
              <ActionIcon size="sm" variant="subtle" color="red" onClick={onDelete}>
                <IconTrash size={13} />
              </ActionIcon>
            </Tooltip>
          </Group>
        </Group>
      </Box>

      {/* Tabs */}
      <Tabs
        defaultValue="props"
        style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}
      >
        <Tabs.List px="xs">
          <Tabs.Tab value="props" fz="xs">
            Propriétés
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
                  onUpdate={(p) => onChange(p as Partial<ElementDoc>)}
                />
              )}
              {element.type === "image" && (
                <ImageProps
                  el={element}
                  onUpdate={(p) => onChange(p as Partial<ElementDoc>)}
                />
              )}
              {element.type === "photo" && (
                <PhotoProps
                  el={element}
                  onUpdate={(p) => onChange(p as Partial<ElementDoc>)}
                />
              )}
              {element.type === "rect" && (
                <RectProps
                  el={element}
                  onUpdate={(p) => onChange(p as Partial<ElementDoc>)}
                />
              )}
              {element.type === "line" && (
                <LineProps
                  el={element}
                  onUpdate={(p) => onChange(p as Partial<ElementDoc>)}
                />
              )}
            </Tabs.Panel>

            <Tabs.Panel value="position">
              <PositionTab el={element} page={page} onUpdate={onChange} />
            </Tabs.Panel>

            <Tabs.Panel value="layer">
              <LayerTab el={element} onUpdate={onChange} onMoveLayer={onMoveLayer} />
            </Tabs.Panel>
          </Box>
        </ScrollArea>
      </Tabs>
    </Box>
  );
}
