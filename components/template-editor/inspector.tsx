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
  IconLayoutDistributeHorizontal,
  IconLayoutDistributeVertical,
  IconLayoutAlignLeft,
  IconLayoutAlignRight,
  IconLayoutAlignCenter,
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
import type { CustomFont } from "@/lib/template-editor/fonts";
import { TEMPLATE_VARIABLES } from "@/lib/template-editor/variables";
import { GOOGLE_FONTS } from "@/lib/template-editor/google-fonts";
import { LayersPanel } from "./layers-panel";
import { IconStack2 } from "@tabler/icons-react";

export interface InspectorProps {
  elements: ElementDoc[];
  page: PageDoc;
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  onChange: (id: string, patch: Partial<ElementDoc>) => void;
  onDelete: (ids: string[]) => void;
  onDuplicate: (ids: string[]) => void;
  onMoveLayer: (ids: string[], direction: "up" | "down" | "top" | "bottom") => void;
  onAlign: (axis: "left" | "centerH" | "right" | "top" | "centerV" | "bottom") => void;
  onDistribute: (axis: "horizontal" | "vertical") => void;
  onUpdateElement: (id: string, patch: Partial<ElementDoc>) => void;
  onReorderElements: (newOrder: ElementDoc[]) => void;
  /** When true, show a notice that edits won't affect the preview */
  previewMode?: boolean;
  /** Custom fonts detected from uploaded assets */
  customFonts?: CustomFont[];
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

const SYSTEM_FONTS = [
  { value: "system-ui", label: "System UI" },
  { value: "Arial", label: "Arial" },
  { value: "Helvetica", label: "Helvetica" },
  { value: "Georgia", label: "Georgia" },
  { value: "Times New Roman", label: "Times New Roman" },
  { value: "Courier New", label: "Courier New" },
];

// Filter out any Google Font that's also in SYSTEM_FONTS to avoid Mantine
// "Duplicate options" runtime error.
const SYSTEM_FONT_VALUES = new Set(SYSTEM_FONTS.map((f) => f.value));
const GOOGLE_FONT_ITEMS = GOOGLE_FONTS
  .filter((f) => !SYSTEM_FONT_VALUES.has(f.family))
  .map((f) => ({ value: f.family, label: f.family }));

/** Grouped data for the "Cacher si vide" Select — Mantine 9 requires
 *  either all-flat items or all-grouped {group, items} entries. */
const SHOW_IF_DATA = (() => {
  const groups = new Map<string, { value: string; label: string }[]>();
  for (const tv of TEMPLATE_VARIABLES) {
    const arr = groups.get(tv.group) ?? [];
    arr.push({ value: tv.key, label: `${tv.label} (${tv.key})` });
    groups.set(tv.group, arr);
  }
  return Array.from(groups.entries()).map(([group, items]) => ({ group, items }));
})();

function TextProps({
  el,
  onUpdate,
  customFonts = [],
}: {
  el: TextElement;
  onUpdate: (p: Partial<TextElement>) => void;
  customFonts?: CustomFont[];
}) {
  // Dedupe customFonts against system + Google to prevent Mantine "Duplicate
  // options" runtime errors when a user uploads a font that shares a family
  // name with one already in the system or Google list.
  const builtInNames = new Set<string>([
    ...SYSTEM_FONTS.map((f) => f.value),
    ...GOOGLE_FONT_ITEMS.map((f) => f.value),
  ]);
  const customFontItems = customFonts
    .filter((f) => !builtInNames.has(f.familyName))
    .map((f) => ({ value: f.familyName, label: f.familyName }));

  const fontData = [
    { group: "Système", items: SYSTEM_FONTS },
    ...(customFontItems.length > 0
      ? [{ group: "Personnalisées", items: customFontItems }]
      : []),
    { group: "Google Fonts", items: GOOGLE_FONT_ITEMS },
  ];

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
        data={fontData}
        renderOption={({ option }) => (
          <span style={{ fontFamily: option.value }}>{option.label}</span>
        )}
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
      <Box>
        <Text size="xs" fw={500} mb={4}>
          Taille auto
        </Text>
        <SegmentedControl
          fullWidth
          size="xs"
          value={el.fitMode ?? "fixed"}
          onChange={(v) => onUpdate({ fitMode: v as TextElement["fitMode"] })}
          data={[
            { label: "Fixe", value: "fixed" },
            { label: "Réduire", value: "shrink" },
            { label: "Remplir", value: "fill" },
          ]}
        />
      </Box>
      <Text size="xs" c="dimmed">
        Fixe : taille exacte. Réduire : la taille définie est le maximum, le texte rétrécit s&apos;il déborde. Remplir : le texte est toujours dimensionné pour occuper toute la box (sans wrap).
      </Text>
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
  ids,
  onUpdate,
  onMoveLayer,
}: {
  el: ElementDoc;
  ids: string[];
  onUpdate: (p: Partial<ElementDoc>) => void;
  onMoveLayer: (ids: string[], direction: "up" | "down" | "top" | "bottom") => void;
}) {
  return (
    <Stack gap="sm">
      <Text size="xs" fw={500} c="dimmed" tt="uppercase">
        Ordre des calques
      </Text>
      <Group gap="xs" wrap="wrap">
        <Tooltip label="Vers le haut">
          <ActionIcon variant="default" onClick={() => onMoveLayer(ids, "up")}>
            <IconArrowUp size={14} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Vers le bas">
          <ActionIcon variant="default" onClick={() => onMoveLayer(ids, "down")}>
            <IconArrowDown size={14} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Devant tout">
          <ActionIcon variant="default" onClick={() => onMoveLayer(ids, "top")}>
            <IconArrowBarToUp size={14} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Derrière tout">
          <ActionIcon variant="default" onClick={() => onMoveLayer(ids, "bottom")}>
            <IconArrowBarToDown size={14} />
          </ActionIcon>
        </Tooltip>
      </Group>
      <Group gap="xs">
        <Button size="xs" variant="default" onClick={() => onMoveLayer(ids, "up")}>
          Vers le haut
        </Button>
        <Button size="xs" variant="default" onClick={() => onMoveLayer(ids, "down")}>
          Vers le bas
        </Button>
      </Group>
      <Group gap="xs">
        <Button size="xs" variant="default" onClick={() => onMoveLayer(ids, "top")}>
          Devant tout
        </Button>
        <Button size="xs" variant="default" onClick={() => onMoveLayer(ids, "bottom")}>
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
      <Divider />
      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
        Affichage conditionnel
      </Text>
      <Select
        label="Cacher si vide"
        placeholder="(jamais cacher)"
        clearable
        value={el.showIf?.variable ?? null}
        onChange={(v) => onUpdate({ showIf: v ? { variable: v } : undefined })}
        data={SHOW_IF_DATA}
        size="xs"
      />
    </Stack>
  );
}

/* ── Multi-select panel ── */

function MultiSelectPanel({
  elements,
  onDelete,
  onAlign,
  onDistribute,
  onMoveLayer,
}: {
  elements: ElementDoc[];
  onDelete: (ids: string[]) => void;
  onAlign: (axis: "left" | "centerH" | "right" | "top" | "centerV" | "bottom") => void;
  onDistribute: (axis: "horizontal" | "vertical") => void;
  onMoveLayer: (ids: string[], direction: "up" | "down" | "top" | "bottom") => void;
}) {
  const ids = elements.map((e) => e.id);
  const canDistribute = elements.length >= 3;

  return (
    <ScrollArea style={{ flex: 1 }}>
      <Box p="sm">
        <Stack gap="sm">
          <Text size="xs" c="dimmed" fs="italic">
            {elements.length} éléments sélectionnés
          </Text>

          <Divider label="Aligner" />
          <Text size="xs" c="dimmed">Horizontal</Text>
          <Group gap="xs" wrap="wrap">
            <Tooltip label="Aligner à gauche">
              <ActionIcon variant="default" onClick={() => onAlign("left")}>
                <IconLayoutAlignLeft size={14} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Centrer horizontalement">
              <ActionIcon variant="default" onClick={() => onAlign("centerH")}>
                <IconLayoutAlignCenter size={14} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Aligner à droite">
              <ActionIcon variant="default" onClick={() => onAlign("right")}>
                <IconLayoutAlignRight size={14} />
              </ActionIcon>
            </Tooltip>
          </Group>
          <Text size="xs" c="dimmed">Vertical</Text>
          <Group gap="xs" wrap="wrap">
            <Tooltip label="Aligner en haut">
              <ActionIcon variant="default" onClick={() => onAlign("top")}>
                <IconLayoutAlignTop size={14} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Centrer verticalement">
              <ActionIcon variant="default" onClick={() => onAlign("centerV")}>
                <IconLayoutAlignMiddle size={14} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Aligner en bas">
              <ActionIcon variant="default" onClick={() => onAlign("bottom")}>
                <IconLayoutAlignBottom size={14} />
              </ActionIcon>
            </Tooltip>
          </Group>

          <Divider label="Distribuer" />
          <Group gap="xs">
            <Tooltip label={canDistribute ? "Distribuer horizontalement" : "Nécessite au moins 3 éléments"}>
              <ActionIcon
                variant="default"
                disabled={!canDistribute}
                onClick={() => onDistribute("horizontal")}
              >
                <IconLayoutDistributeHorizontal size={14} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label={canDistribute ? "Distribuer verticalement" : "Nécessite au moins 3 éléments"}>
              <ActionIcon
                variant="default"
                disabled={!canDistribute}
                onClick={() => onDistribute("vertical")}
              >
                <IconLayoutDistributeVertical size={14} />
              </ActionIcon>
            </Tooltip>
            <Text size="xs" c="dimmed">
              {canDistribute ? "Espacer" : "3 éléments min."}
            </Text>
          </Group>

          <Divider label="Ordre" />
          <Group gap="xs" wrap="wrap">
            <Tooltip label="Vers le haut">
              <ActionIcon variant="default" onClick={() => onMoveLayer(ids, "up")}>
                <IconArrowUp size={14} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Vers le bas">
              <ActionIcon variant="default" onClick={() => onMoveLayer(ids, "down")}>
                <IconArrowDown size={14} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Devant tout">
              <ActionIcon variant="default" onClick={() => onMoveLayer(ids, "top")}>
                <IconArrowBarToUp size={14} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Derrière tout">
              <ActionIcon variant="default" onClick={() => onMoveLayer(ids, "bottom")}>
                <IconArrowBarToDown size={14} />
              </ActionIcon>
            </Tooltip>
          </Group>

          <Divider />
          <Button
            size="xs"
            color="red"
            variant="light"
            leftSection={<IconTrash size={13} />}
            onClick={() => onDelete(ids)}
          >
            Supprimer la sélection
          </Button>
        </Stack>
      </Box>
    </ScrollArea>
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

export function TypeIcon({ type }: { type: ElementDoc["type"] }) {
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
  elements,
  page,
  selectedIds,
  onSelect,
  onChange,
  onDelete,
  onDuplicate,
  onMoveLayer,
  onAlign,
  onDistribute,
  onUpdateElement,
  onReorderElements,
  previewMode = false,
  customFonts = [],
}: InspectorProps) {
  const singleElement = elements.length === 1 ? elements[0] : null;

  /** Inner content for the "Propriétés" tab */
  function PropertiesContent() {
    /* Empty state */
    if (elements.length === 0) {
      return (
        <Box
          style={{
            flex: 1,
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

    /* Multi-select state */
    if (elements.length > 1) {
      return (
        <>
          <Box
            px="sm"
            py="xs"
            style={{ borderBottom: "1px solid var(--mantine-color-gray-3)", flexShrink: 0 }}
          >
            <Text size="xs" fw={600}>
              Sélection multiple
            </Text>
          </Box>
          <MultiSelectPanel
            elements={elements}
            onDelete={onDelete}
            onAlign={onAlign}
            onDistribute={onDistribute}
            onMoveLayer={onMoveLayer}
          />
        </>
      );
    }

    /* Single element state */
    const element = singleElement!;
    const ids = [element.id];

    return (
      <>
        {/* Header */}
        <Box
          px="sm"
          py="xs"
          style={{ borderBottom: "1px solid var(--mantine-color-gray-3)", flexShrink: 0 }}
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
                <ActionIcon size="sm" variant="subtle" onClick={() => onDuplicate(ids)}>
                  <IconCopy size={13} />
                </ActionIcon>
              </Tooltip>
              <Tooltip label="Supprimer">
                <ActionIcon size="sm" variant="subtle" color="red" onClick={() => onDelete(ids)}>
                  <IconTrash size={13} />
                </ActionIcon>
              </Tooltip>
            </Group>
          </Group>
        </Box>

        {/* Sub-Tabs */}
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
                    onUpdate={(p) => onChange(element.id, p as Partial<ElementDoc>)}
                    customFonts={customFonts}
                  />
                )}
                {element.type === "image" && (
                  <ImageProps
                    el={element}
                    onUpdate={(p) => onChange(element.id, p as Partial<ElementDoc>)}
                  />
                )}
                {element.type === "photo" && (
                  <PhotoProps
                    el={element}
                    onUpdate={(p) => onChange(element.id, p as Partial<ElementDoc>)}
                  />
                )}
                {element.type === "rect" && (
                  <RectProps
                    el={element}
                    onUpdate={(p) => onChange(element.id, p as Partial<ElementDoc>)}
                  />
                )}
                {element.type === "line" && (
                  <LineProps
                    el={element}
                    onUpdate={(p) => onChange(element.id, p as Partial<ElementDoc>)}
                  />
                )}
              </Tabs.Panel>

              <Tabs.Panel value="position">
                <PositionTab
                  el={element}
                  page={page}
                  onUpdate={(p) => onChange(element.id, p)}
                />
              </Tabs.Panel>

              <Tabs.Panel value="layer">
                <LayerTab
                  el={element}
                  ids={ids}
                  onUpdate={(p) => onChange(element.id, p)}
                  onMoveLayer={onMoveLayer}
                />
              </Tabs.Panel>
            </Box>
          </ScrollArea>
        </Tabs>
      </>
    );
  }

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
      {/* Preview mode notice */}
      {previewMode && (
        <Box
          px="sm"
          py={6}
          style={{
            background: "var(--mantine-color-blue-0)",
            borderBottom: "1px solid var(--mantine-color-blue-2)",
            flexShrink: 0,
          }}
        >
          <Text size="xs" c="blue.7">
            Aperçu actif — les modifications ne s&apos;appliquent pas tant que le mode Édition est inactif.
          </Text>
        </Box>
      )}

      {/* Top-level Tabs: Propriétés | Calques */}
      <Tabs
        defaultValue="properties"
        style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}
      >
        <Tabs.List px="xs" style={{ flexShrink: 0 }}>
          <Tabs.Tab value="properties" fz="xs">
            Propriétés
          </Tabs.Tab>
          <Tabs.Tab value="layers" fz="xs" leftSection={<IconStack2 size={12} />}>
            Calques
          </Tabs.Tab>
        </Tabs.List>

        {/* ── PROPRIÉTÉS panel ── */}
        <Tabs.Panel
          value="properties"
          style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}
        >
          {PropertiesContent()}
        </Tabs.Panel>

        {/* ── CALQUES panel ── */}
        <Tabs.Panel
          value="layers"
          style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}
        >
          <Box
            px="sm"
            py="xs"
            style={{ borderBottom: "1px solid var(--mantine-color-gray-3)", flexShrink: 0 }}
          >
            <Text size="xs" fw={600} c="dimmed" tt="uppercase">
              {page.elements.length} élément{page.elements.length !== 1 ? "s" : ""}
            </Text>
          </Box>
          <LayersPanel
            page={page}
            selectedIds={selectedIds}
            onSelect={onSelect}
            onUpdateElement={onUpdateElement}
            onReorderElements={onReorderElements}
          />
        </Tabs.Panel>
      </Tabs>
    </Box>
  );
}
