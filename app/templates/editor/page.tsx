"use client";

import dynamic from "next/dynamic";
import { useState, useEffect, useCallback, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Box,
  Paper,
  Button,
  Group,
  Tabs,
  ActionIcon,
  Tooltip,
  TextInput,
  NumberInput,
  ColorInput,
  Stack,
  Text,
  Modal,
  ScrollArea,
  Alert,
  Loader,
  Popover,
  Switch,
  Divider,
  SegmentedControl,
  Select,
  Badge,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import {
  IconDeviceFloppy,
  IconDownload,
  IconFileTypePdf,
  IconPlus,
  IconX,
  IconPhoto,
  IconInfoCircle,
  IconArrowBackUp,
  IconArrowForwardUp,
  IconMinus,
  IconLayoutGrid,
  IconRulerOff,
  IconPrinter,
} from "@tabler/icons-react";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import type { TemplateDoc, ElementDoc, TextElement, PageDoc } from "@/types/template-editor";
import type { Guide } from "@/components/template-editor/editor-canvas";
import { HorizontalRuler, VerticalRuler, RulerCorner } from "@/components/template-editor/canvas-rulers";
import { newTemplate, newElementId } from "@/lib/template-editor/defaults";
import { templateDocToHtml } from "@/lib/template-editor/to-html";
import { Toolbox } from "@/components/template-editor/toolbox";
import { Inspector } from "@/components/template-editor/inspector";
import { useTemplate, useCreateTemplate, useUpdateTemplate, useTemplateAssets } from "@/hooks/use-templates";
import { detectCustomFonts, loadFontsIntoDocument } from "@/lib/template-editor/fonts";
import type { CustomFont } from "@/lib/template-editor/fonts";
import { templatesApi } from "@/lib/api/templates";
import { generateCardPdf, downloadPdf } from "@/lib/card-pdf-generator";
import { useHistory } from "@/lib/template-editor/use-history";
import { useAgents } from "@/hooks/use-agents";
import { buildTemplateVars } from "@/lib/template-engine";
import type { TemplateVars } from "@/lib/template-engine";
import { TEMPLATE_PRESETS } from "@/lib/template-editor/presets";
import type { TemplatePreset } from "@/lib/template-editor/presets";

const EditorCanvas = dynamic(
  () => import("@/components/template-editor/editor-canvas").then((m) => m.EditorCanvas),
  { ssr: false }
);

const BASE_PX_PER_MM = 6;

// ── Asset Picker Modal (reused for page background) ──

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

// ── Page Properties (shown in inspector when no element selected) ──

function PageProperties({
  page,
  onUpdatePage,
}: {
  page: PageDoc;
  onUpdatePage: (patch: Partial<PageDoc>) => void;
}) {
  const [bgPickerOpen, setBgPickerOpen] = useState(false);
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
      <Box px="sm" py="xs" style={{ borderBottom: "1px solid var(--mantine-color-gray-3)" }}>
        <Text size="xs" fw={600}>Propriétés de la page</Text>
      </Box>
      <ScrollArea style={{ flex: 1 }}>
        <Box p="sm">
          <Stack gap="sm">
            <TextInput
              label="Nom"
              value={page.name}
              onChange={(e) => onUpdatePage({ name: e.currentTarget.value })}
            />
            <Group gap="xs" grow>
              <NumberInput
                label="Largeur (mm)"
                value={page.widthMm}
                onChange={(v) => typeof v === "number" && onUpdatePage({ widthMm: v })}
                min={10}
                max={500}
                step={0.5}
                decimalScale={1}
              />
              <NumberInput
                label="Hauteur (mm)"
                value={page.heightMm}
                onChange={(v) => typeof v === "number" && onUpdatePage({ heightMm: v })}
                min={10}
                max={500}
                step={0.5}
                decimalScale={1}
              />
            </Group>
            <ColorInput
              label="Couleur de fond"
              value={page.backgroundColor ?? "#ffffff"}
              onChange={(v) => onUpdatePage({ backgroundColor: v })}
              format="hex"
            />
            <Box>
              <Text size="xs" fw={500} mb={4}>Image de fond (asset)</Text>
              <Group gap="xs">
                <TextInput
                  value={page.backgroundAsset ?? ""}
                  onChange={(e) => onUpdatePage({ backgroundAsset: e.currentTarget.value || undefined })}
                  placeholder="Aucun"
                  style={{ flex: 1 }}
                  size="xs"
                />
                <ActionIcon variant="default" size="sm" onClick={() => setBgPickerOpen(true)}>
                  <IconPhoto size={13} />
                </ActionIcon>
                {page.backgroundAsset && (
                  <ActionIcon variant="subtle" color="red" size="sm" onClick={() => onUpdatePage({ backgroundAsset: undefined })}>
                    <IconX size={13} />
                  </ActionIcon>
                )}
              </Group>
            </Box>
          </Stack>
        </Box>
      </ScrollArea>
      <AssetPickerModal
        opened={bgPickerOpen}
        onClose={() => setBgPickerOpen(false)}
        onSelect={(f) => onUpdatePage({ backgroundAsset: f })}
      />
    </Box>
  );
}

// ── Save Name Modal ──

function SaveNameModal({
  opened,
  onClose,
  onSave,
}: {
  opened: boolean;
  onClose: () => void;
  onSave: (nom: string) => void;
}) {
  const [nom, setNom] = useState("");
  return (
    <Modal opened={opened} onClose={onClose} title="Nommer le template" size="sm">
      <Stack gap="sm">
        <TextInput
          label="Nom du template"
          placeholder="Mon template"
          value={nom}
          onChange={(e) => setNom(e.currentTarget.value)}
          autoFocus
          onKeyDown={(e) => {
            if (e.key === "Enter" && nom.trim()) onSave(nom.trim());
          }}
        />
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={onClose}>Annuler</Button>
          <Button disabled={!nom.trim()} onClick={() => onSave(nom.trim())}>Créer</Button>
        </Group>
      </Stack>
    </Modal>
  );
}

// ── Preset Picker Modal ──

function PresetPickerModal({
  opened,
  onClose,
  onSelect,
}: {
  opened: boolean;
  onClose: () => void;
  onSelect: (preset: TemplatePreset | null) => void;
}) {
  return (
    <Modal
      opened={opened}
      onClose={() => onSelect(null)}
      title="Choisir un modèle de départ"
      size="md"
      closeOnClickOutside={false}
      closeOnEscape={false}
      withCloseButton={false}
    >
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          Sélectionnez un modèle pour démarrer ou commencez avec un document vide.
        </Text>
        <Stack gap="xs">
          {TEMPLATE_PRESETS.map((preset) => (
            <Box
              key={preset.id}
              style={{
                padding: "10px 14px",
                borderRadius: 8,
                border: "1px solid var(--mantine-color-gray-3)",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 12,
              }}
              onClick={() => onSelect(preset)}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--mantine-color-gray-0)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = ""; }}
            >
              <Text style={{ fontSize: 28, lineHeight: 1 }}>{preset.thumbnail ?? "📄"}</Text>
              <Box style={{ flex: 1 }}>
                <Text size="sm" fw={600}>{preset.name}</Text>
                <Text size="xs" c="dimmed">{preset.description}</Text>
              </Box>
            </Box>
          ))}
        </Stack>
        <Divider />
        <Group justify="flex-end">
          <Button variant="default" onClick={() => onSelect(null)}>
            Commencer vide
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

// ── Zoom Controls ──

function ZoomControls({
  zoom,
  onZoomChange,
}: {
  zoom: number;
  onZoomChange: (z: number) => void;
}) {
  return (
    <Group gap={2} align="center">
      <Tooltip label="Zoom arrière (Ctrl −)">
        <ActionIcon
          variant="default"
          size="sm"
          onClick={() => onZoomChange(Math.max(0.25, parseFloat((zoom - 0.1).toFixed(2))))}
        >
          <IconMinus size={12} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label="Réinitialiser zoom (Ctrl 0)">
        <Button
          variant="default"
          size="compact-xs"
          px={8}
          miw={54}
          onClick={() => onZoomChange(1.0)}
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {Math.round(zoom * 100)}%
        </Button>
      </Tooltip>
      <Tooltip label="Zoom avant (Ctrl +)">
        <ActionIcon
          variant="default"
          size="sm"
          onClick={() => onZoomChange(Math.min(3.0, parseFloat((zoom + 0.1).toFixed(2))))}
        >
          <IconPlus size={12} />
        </ActionIcon>
      </Tooltip>
    </Group>
  );
}

// ── Grid Settings Popover ──

interface GridSettings {
  snapEnabled: boolean;
  gridStepMm: number;
  gridVisible: boolean;
}

function GridSettingsPopover({
  settings,
  onChange,
}: {
  settings: GridSettings;
  onChange: (patch: Partial<GridSettings>) => void;
}) {
  return (
    <Popover position="bottom-end" shadow="md" withArrow>
      <Popover.Target>
        <Tooltip label="Paramètres de grille">
          <ActionIcon variant="default" size="md">
            <IconLayoutGrid size={16} />
          </ActionIcon>
        </Tooltip>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="sm" style={{ minWidth: 220 }}>
          <Text size="xs" fw={600} c="dimmed">GRILLE &amp; ACCROCHAGE</Text>
          <Switch
            label="Snap to grid"
            checked={settings.snapEnabled}
            onChange={(e) => onChange({ snapEnabled: e.currentTarget.checked })}
            size="sm"
          />
          <NumberInput
            label="Pas de grille (mm)"
            value={settings.gridStepMm}
            onChange={(v) => typeof v === "number" && onChange({ gridStepMm: v })}
            min={0.25}
            max={10}
            step={0.25}
            decimalScale={2}
            size="xs"
            disabled={!settings.snapEnabled}
          />
          <Divider />
          <Switch
            label="Afficher la grille"
            checked={settings.gridVisible}
            onChange={(e) => onChange({ gridVisible: e.currentTarget.checked })}
            size="sm"
          />
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}

// ── Inner editor (receives resolved templateId) ──

function EditorInner({ templateId }: { templateId: number | null }) {
  const router = useRouter();
  const { data: existingTemplate, isLoading } = useTemplate(templateId);
  const createTemplate = useCreateTemplate();
  const updateTemplate = useUpdateTemplate();

  // ── History-backed doc state ──
  const { doc: rawDoc, setDoc, undo, redo, canUndo, canRedo, reset } = useHistory(newTemplate());
  const [docReady, setDocReady] = useState(false);

  const [currentPageId, setCurrentPageId] = useState<string>("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [noJson, setNoJson] = useState(false);
  const [saveModalOpen, { open: openSaveModal, close: closeSaveModal }] = useDisclosure();
  const [presetModalOpen, setPresetModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPdfGenerating, setIsPdfGenerating] = useState(false);
  const [zoom, setZoom] = useState(1.0);
  const [gridSettings, setGridSettings] = useState<GridSettings>({
    snapEnabled: false,
    gridStepMm: 1,
    gridVisible: true,
  });

  // Persistent ruler guides — editor-session only, NOT saved to the template doc.
  const [guides, setGuides] = useState<Guide[]>([]);

  // Mouse position for ruler cursor indicators (px relative to canvas top-left)
  const [mouseCanvasPx, setMouseCanvasPx] = useState<{ x: number; y: number } | null>(null);

  // Drag-out guide state
  const dragGuideRef = useRef<{
    axis: "h" | "v";
    id: string;
    committed: boolean;
  } | null>(null);
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  // Ref keeps pxPerMm accessible inside pointer-event callbacks without stale closures
  const pxPerMmRef = useRef<number>(BASE_PX_PER_MM);

  // ── Preview mode ──
  const [previewMode, setPreviewMode] = useState<"edit" | "preview" | "print">(() => {
    if (typeof window !== "undefined") {
      return (localStorage.getItem("editor.previewMode") as "edit" | "preview" | "print") ?? "edit";
    }
    return "edit";
  });
  const [previewAgentId, setPreviewAgentId] = useState<number | null>(() => {
    if (typeof window !== "undefined") {
      const v = localStorage.getItem("editor.previewAgentId");
      return v ? parseInt(v, 10) : null;
    }
    return null;
  });

  // ── Custom fonts from assets ──
  const { data: assets } = useTemplateAssets();
  const customFonts: CustomFont[] = detectCustomFonts(assets);
  const [fontVersion, setFontVersion] = useState(0);
  // Stable key for the font list — changes only when the set of font URLs changes
  const customFontsKey = customFonts.map((f) => f.url).join(",");

  useEffect(() => {
    if (customFonts.length === 0) return;
    loadFontsIntoDocument(customFonts).then(() => setFontVersion((v) => v + 1));
  }, [customFontsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data: agentsList } = useAgents({ page: 1, page_size: 25 });
  const agentItems = (agentsList?.items ?? []).map((a) => ({
    value: String(a.id),
    label: `${a.matricule} — ${a.nom} ${a.prenom}`,
  }));

  // Default to first agent when list loads and none selected
  useEffect(() => {
    if (previewMode === "preview" && previewAgentId == null && agentsList?.items?.length) {
      setPreviewAgentId(agentsList.items[0].id);
    }
  }, [previewMode, previewAgentId, agentsList]);

  const previewAgent = agentsList?.items?.find((a) => a.id === previewAgentId) ?? null;
  const previewVars: Record<string, string> | null =
    previewMode === "preview" && previewAgent != null
      ? (buildTemplateVars(previewAgent, undefined, undefined, { lieu_emission: "Niamey" }) as unknown as Record<string, string>)
      : null;

  const handlePreviewModeChange = (val: string) => {
    const mode = val as "edit" | "preview" | "print";
    setPreviewMode(mode);
    localStorage.setItem("editor.previewMode", mode);
    if (mode === "preview" && previewAgentId == null && agentsList?.items?.length) {
      setPreviewAgentId(agentsList.items[0].id);
    }
  };

  const handlePreviewAgentChange = (val: string | null) => {
    const id = val ? parseInt(val, 10) : null;
    setPreviewAgentId(id);
    if (id != null) localStorage.setItem("editor.previewAgentId", String(id));
    else localStorage.removeItem("editor.previewAgentId");
  };

  const doc = docReady ? rawDoc : null;

  // ── Initialize doc from existing template or create new ──
  useEffect(() => {
    if (templateId === null) {
      const d = newTemplate();
      d.pages[0].backgroundColor = "#f8fafc";
      reset(d);
      setCurrentPageId(d.pages[0].id);
      setNoJson(false);
      setDocReady(true);
      setPresetModalOpen(true);
      return;
    }
    if (!existingTemplate) return;

    if (existingTemplate.json) {
      try {
        const parsed: TemplateDoc = JSON.parse(existingTemplate.json);
        reset(parsed);
        setCurrentPageId(parsed.pages[0]?.id ?? "");
        setNoJson(false);
      } catch {
        const d = newTemplate();
        d.pages[0].backgroundColor = "#f8fafc";
        reset(d);
        setCurrentPageId(d.pages[0].id);
        setNoJson(true);
        notifications.show({
          color: "orange",
          message: "JSON corrompu — édition repartie de l'état actuel.",
        });
      }
    } else {
      const d = newTemplate();
      d.pages[0].backgroundColor = "#f8fafc";
      reset(d);
      setCurrentPageId(d.pages[0].id);
      setNoJson(true);
    }
    setDocReady(true);
  }, [templateId, existingTemplate]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Derived state ──
  const currentPage = doc?.pages.find((p) => p.id === currentPageId) ?? doc?.pages[0] ?? null;
  // Single-selected element (for inspector single-prop editing)
  const singleSelectedElement = selectedIds.length === 1 && currentPage
    ? currentPage.elements.find((e) => e.id === selectedIds[0]) ?? null
    : null;
  // All selected elements (for inspector)
  const selectedElements = currentPage
    ? currentPage.elements.filter((e) => selectedIds.includes(e.id))
    : [];
  // Convenience — used in a few places expecting a single element
  const selectedElement = singleSelectedElement;

  // ── Page mutations ──
  const updatePage = useCallback((pageId: string, patch: Partial<PageDoc>) => {
    setDoc((prev) => ({
      ...prev,
      pages: prev.pages.map((p) => p.id === pageId ? { ...p, ...patch } : p),
    }));
  }, [setDoc]);

  const addPage = useCallback(() => {
    setDoc((prev) => {
      const ref = prev.pages.find((p) => p.id === currentPageId) ?? prev.pages[0];
      const n = prev.pages.length + 1;
      const newPage: PageDoc = {
        id: `p_${Date.now().toString(36)}`,
        name: `Page ${n}`,
        widthMm: ref?.widthMm ?? 54,
        heightMm: ref?.heightMm ?? 85.6,
        elements: [],
      };
      const pages = [...prev.pages, newPage];
      setTimeout(() => {
        setCurrentPageId(newPage.id);
        setSelectedIds([]);
      }, 0);
      return { ...prev, pages };
    });
  }, [currentPageId, setDoc]);

  const deletePage = useCallback((pageId: string) => {
    setDoc((prev) => {
      if (prev.pages.length <= 1) return prev;
      const pages = prev.pages.filter((p) => p.id !== pageId);
      if (pageId === currentPageId) {
        setCurrentPageId(pages[0]?.id ?? "");
        setSelectedIds([]);
      }
      return { ...prev, pages };
    });
  }, [currentPageId, setDoc]);

  // ── Element mutations ──
  const currentPageId_ref = useRef(currentPageId);
  useEffect(() => { currentPageId_ref.current = currentPageId; }, [currentPageId]);

  const updateElement = useCallback((id: string, patch: Partial<ElementDoc>) => {
    setDoc((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id !== currentPageId_ref.current ? p : {
          ...p,
          elements: p.elements.map((el) => el.id === id ? ({ ...el, ...patch } as ElementDoc) : el),
        }
      ),
    }));
  }, [setDoc]);

  const addElement = useCallback((el: ElementDoc) => {
    setDoc((prev) => {
      const page = prev.pages.find((p) => p.id === currentPageId_ref.current);
      const maxZ = page ? Math.max(0, ...page.elements.map((e) => e.zIndex ?? 0)) : 0;
      const elWithZ: ElementDoc = { ...el, zIndex: maxZ + 1 };
      return {
        ...prev,
        pages: prev.pages.map((p) =>
          p.id !== currentPageId_ref.current ? p : { ...p, elements: [...p.elements, elWithZ] }
        ),
      };
    });
    setSelectedIds([el.id]);
  }, [setDoc]);

  const deleteSelected = useCallback((idsToDelete?: string[]) => {
    const ids = idsToDelete ?? selectedIds;
    if (ids.length === 0) return;
    setDoc((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id !== currentPageId_ref.current ? p : {
          ...p,
          elements: p.elements.filter((el) => !ids.includes(el.id)),
        }
      ),
    }));
    setSelectedIds([]);
  }, [selectedIds, setDoc]);

  const duplicateSelected = useCallback((idsOverride?: string[]) => {
    const ids = idsOverride ?? selectedIds;
    if (ids.length === 0) return;
    const newIds: string[] = [];
    setDoc((prev) => {
      const page = prev.pages.find((p) => p.id === currentPageId_ref.current);
      if (!page) return prev;
      const maxZ = Math.max(0, ...page.elements.map((e) => e.zIndex ?? 0));
      const toDuplicate = page.elements.filter((e) => ids.includes(e.id));
      const copies = toDuplicate.map((el, i) => {
        const nid = newElementId();
        newIds.push(nid);
        return { ...el, id: nid, x: el.x + 2, y: el.y + 2, zIndex: maxZ + i + 1 } as ElementDoc;
      });
      return {
        ...prev,
        pages: prev.pages.map((p) =>
          p.id !== currentPageId_ref.current ? p : { ...p, elements: [...p.elements, ...copies] }
        ),
      };
    });
    // Select the new copies after state update
    setTimeout(() => setSelectedIds(newIds), 0);
  }, [selectedIds, setDoc]);

  const moveLayer = useCallback((ids: string[], direction: "up" | "down" | "top" | "bottom") => {
    if (ids.length === 0) return;
    setDoc((prev) => ({
      ...prev,
      pages: prev.pages.map((p) => {
        if (p.id !== currentPageId_ref.current) return p;
        // Move the first id (for multi, move all as group — simplified: move first)
        const id = ids[0];
        const idx = p.elements.findIndex((e) => e.id === id);
        if (idx === -1) return p;
        const arr = [...p.elements];
        const [item] = arr.splice(idx, 1);
        if (direction === "up") arr.splice(Math.min(idx + 1, arr.length), 0, item);
        else if (direction === "down") arr.splice(Math.max(idx - 1, 0), 0, item);
        else if (direction === "top") arr.push(item);
        else arr.unshift(item);
        return { ...p, elements: arr };
      }),
    }));
  }, [setDoc]);

  // Reorder elements (from LayersPanel drag reorder via up/down buttons)
  const reorderElements = useCallback((newOrder: ElementDoc[]) => {
    setDoc((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id !== currentPageId_ref.current ? p : { ...p, elements: newOrder }
      ),
    }));
  }, [setDoc]);

  // Align selected elements relative to each other (bounding box)
  const alignSelected = useCallback((axis: "left" | "centerH" | "right" | "top" | "centerV" | "bottom") => {
    if (selectedIds.length < 2) return;
    setDoc((prev) => {
      const page = prev.pages.find((p) => p.id === currentPageId_ref.current);
      if (!page) return prev;
      const sel = page.elements.filter((e) => selectedIds.includes(e.id));
      if (sel.length < 2) return prev;

      const minX = Math.min(...sel.map((e) => e.x));
      const maxX = Math.max(...sel.map((e) => e.x + e.w));
      const minY = Math.min(...sel.map((e) => e.y));
      const maxY = Math.max(...sel.map((e) => e.y + e.h));
      const centerX = (minX + maxX) / 2;
      const centerY = (minY + maxY) / 2;

      const updatedElements = page.elements.map((el) => {
        if (!selectedIds.includes(el.id)) return el;
        switch (axis) {
          case "left":    return { ...el, x: minX };
          case "centerH": return { ...el, x: centerX - el.w / 2 };
          case "right":   return { ...el, x: maxX - el.w };
          case "top":     return { ...el, y: minY };
          case "centerV": return { ...el, y: centerY - el.h / 2 };
          case "bottom":  return { ...el, y: maxY - el.h };
          default:        return el;
        }
      }) as ElementDoc[];

      return {
        ...prev,
        pages: prev.pages.map((p) =>
          p.id !== currentPageId_ref.current ? p : { ...p, elements: updatedElements }
        ),
      };
    });
  }, [selectedIds, setDoc]);

  // Distribute selected elements evenly
  const distributeSelected = useCallback((axis: "horizontal" | "vertical") => {
    if (selectedIds.length < 3) return;
    setDoc((prev) => {
      const page = prev.pages.find((p) => p.id === currentPageId_ref.current);
      if (!page) return prev;
      const sel = page.elements.filter((e) => selectedIds.includes(e.id));
      if (sel.length < 3) return prev;

      if (axis === "horizontal") {
        const sorted = [...sel].sort((a, b) => a.x - b.x);
        const totalGap = sorted[sorted.length - 1].x - sorted[0].x - sorted.slice(1, -1).reduce((s, e) => s + e.w, 0);
        const step = totalGap / (sorted.length - 1);
        let cursor = sorted[0].x + sorted[0].w;
        const positions = new Map<string, number>();
        positions.set(sorted[0].id, sorted[0].x);
        for (let i = 1; i < sorted.length - 1; i++) {
          positions.set(sorted[i].id, cursor + step - sorted[i].w / 2);
          cursor += step + sorted[i].w;
        }
        positions.set(sorted[sorted.length - 1].id, sorted[sorted.length - 1].x);
        const updated = page.elements.map((el) => {
          const newX = positions.get(el.id);
          return newX !== undefined ? { ...el, x: newX } as ElementDoc : el;
        });
        return { ...prev, pages: prev.pages.map((p) => p.id !== currentPageId_ref.current ? p : { ...p, elements: updated }) };
      } else {
        const sorted = [...sel].sort((a, b) => a.y - b.y);
        const totalGap = sorted[sorted.length - 1].y - sorted[0].y - sorted.slice(1, -1).reduce((s, e) => s + e.h, 0);
        const step = totalGap / (sorted.length - 1);
        let cursor = sorted[0].y + sorted[0].h;
        const positions = new Map<string, number>();
        positions.set(sorted[0].id, sorted[0].y);
        for (let i = 1; i < sorted.length - 1; i++) {
          positions.set(sorted[i].id, cursor + step - sorted[i].h / 2);
          cursor += step + sorted[i].h;
        }
        positions.set(sorted[sorted.length - 1].id, sorted[sorted.length - 1].y);
        const updated = page.elements.map((el) => {
          const newY = positions.get(el.id);
          return newY !== undefined ? { ...el, y: newY } as ElementDoc : el;
        });
        return { ...prev, pages: prev.pages.map((p) => p.id !== currentPageId_ref.current ? p : { ...p, elements: updated }) };
      }
    });
  }, [selectedIds, setDoc]);

  const insertVariable = useCallback((varKey: string) => {
    const placeholder = `{{${varKey}}}`;
    if (selectedElement?.type === "text") {
      const sep = selectedElement.content && !selectedElement.content.endsWith(" ") ? " " : "";
      updateElement(selectedElement.id, { content: selectedElement.content + sep + placeholder });
      return;
    }
    const newEl: TextElement = {
      id: newElementId(),
      type: "text",
      x: 10, y: 10, w: 30, h: 8,
      rotation: 0,
      content: placeholder,
      fontFamily: "system-ui",
      fontSize: 10,
      fontWeight: 600,
      color: "#0f172a",
      align: "left",
    };
    addElement(newEl);
  }, [selectedElement, updateElement, addElement]);

  // ── Zoom handler ──
  const handleZoomChange = useCallback((z: number) => {
    setZoom(parseFloat(z.toFixed(2)));
  }, []);

  // ── Drag-out guide handlers ──
  // Uses pxPerMmRef so pointer callbacks always see the current zoom without stale closure issues.
  const handleRulerPointerDown = useCallback(
    (axis: "h" | "v") => (e: React.PointerEvent) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      const id = `guide_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      dragGuideRef.current = { axis, id, committed: false };

      const onMove = (ev: PointerEvent) => {
        const container = canvasContainerRef.current;
        if (!container || !dragGuideRef.current) return;
        const rect = container.getBoundingClientRect();
        const px = pxPerMmRef.current;
        const posMm =
          axis === "h"
            ? (ev.clientY - rect.top) / px
            : (ev.clientX - rect.left) / px;

        if (!dragGuideRef.current.committed) {
          dragGuideRef.current.committed = true;
          setGuides((prev) => [...prev, { id, axis, positionMm: posMm }]);
        } else {
          setGuides((prev) =>
            prev.map((g) => (g.id === id ? { ...g, positionMm: posMm } : g))
          );
        }
      };

      const onUp = (ev: PointerEvent) => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        if (!dragGuideRef.current) return;
        const container = canvasContainerRef.current;
        if (container) {
          const rect = container.getBoundingClientRect();
          const px = pxPerMmRef.current;
          const posMm =
            axis === "h"
              ? (ev.clientY - rect.top) / px
              : (ev.clientX - rect.left) / px;
          const limit = axis === "h" ? currentPage!.heightMm : currentPage!.widthMm;
          // Discard if dropped outside canvas bounds
          if (posMm < 0 || posMm > limit) {
            setGuides((prev) => prev.filter((g) => g.id !== id));
          }
        }
        dragGuideRef.current = null;
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [currentPage] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ── Keyboard shortcuts ──
  useEffect(() => {
    function isInputFocused(e: KeyboardEvent): boolean {
      const target = e.target as HTMLElement | null;
      if (!target) return false;
      const tag = target.tagName.toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
      if (target.isContentEditable) return true;
      return false;
    }

    function handleKeyDown(e: KeyboardEvent) {
      const isMac = navigator.platform.toUpperCase().includes("MAC");
      const ctrl = isMac ? e.metaKey : e.ctrlKey;
      const isReadOnly = previewMode === "preview" || previewMode === "print";

      // Delete / Backspace (skip inputs, skip read-only modes)
      if ((e.key === "Delete" || e.key === "Backspace") && !isInputFocused(e) && !isReadOnly) {
        deleteSelected();
        return;
      }

      // Escape → deselect
      if (e.key === "Escape" && !isInputFocused(e)) {
        setSelectedIds([]);
        return;
      }

      // Arrow key nudge (skip if input focused or read-only mode)
      if (!ctrl && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key) && !isInputFocused(e) && !isReadOnly) {
        e.preventDefault();
        if (selectedIds.length === 0) return;
        const step = e.shiftKey ? 5 : (gridSettings.snapEnabled ? gridSettings.gridStepMm : 0.5);
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        setDoc((prev) => ({
          ...prev,
          pages: prev.pages.map((p) =>
            p.id !== currentPageId_ref.current ? p : {
              ...p,
              elements: p.elements.map((el) => {
                if (!selectedIds.includes(el.id)) return el;
                let newX = el.x + dx;
                let newY = el.y + dy;
                if (gridSettings.snapEnabled) {
                  newX = Math.round(newX / gridSettings.gridStepMm) * gridSettings.gridStepMm;
                  newY = Math.round(newY / gridSettings.gridStepMm) * gridSettings.gridStepMm;
                }
                return { ...el, x: newX, y: newY } as ElementDoc;
              }),
            }
          ),
        }));
        return;
      }

      if (!ctrl) return;

      // Ctrl/Cmd + Z → undo, Ctrl/Cmd + Shift + Z → redo (blocked in read-only modes)
      if ((e.key === "z" || e.key === "Z") && !isReadOnly) {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      // Ctrl/Cmd + Y → redo (blocked in read-only modes)
      if ((e.key === "y" || e.key === "Y") && !isReadOnly) {
        e.preventDefault();
        redo();
        return;
      }

      // Ctrl/Cmd + A → select all
      if ((e.key === "a" || e.key === "A") && !isInputFocused(e)) {
        e.preventDefault();
        if (currentPage) {
          setSelectedIds(currentPage.elements.map((el) => el.id));
        }
        return;
      }

      // Ctrl/Cmd + D → duplicate (blocked in read-only modes)
      if ((e.key === "d" || e.key === "D") && !isInputFocused(e) && !isReadOnly) {
        e.preventDefault();
        duplicateSelected();
        return;
      }

      // Ctrl/Cmd + Shift + [ → send to back (blocked in read-only modes)
      if (e.key === "[" && e.shiftKey && !isInputFocused(e) && !isReadOnly) {
        e.preventDefault();
        if (selectedIds.length > 0) moveLayer(selectedIds, "bottom");
        return;
      }

      // Ctrl/Cmd + Shift + ] → bring to front (blocked in read-only modes)
      if (e.key === "]" && e.shiftKey && !isInputFocused(e) && !isReadOnly) {
        e.preventDefault();
        if (selectedIds.length > 0) moveLayer(selectedIds, "top");
        return;
      }

      // Ctrl/Cmd + [ → send backward (blocked in read-only modes)
      if (e.key === "[" && !e.shiftKey && !isInputFocused(e) && !isReadOnly) {
        e.preventDefault();
        if (selectedIds.length > 0) moveLayer(selectedIds, "down");
        return;
      }

      // Ctrl/Cmd + ] → bring forward (blocked in read-only modes)
      if (e.key === "]" && !e.shiftKey && !isInputFocused(e) && !isReadOnly) {
        e.preventDefault();
        if (selectedIds.length > 0) moveLayer(selectedIds, "up");
        return;
      }

      // Ctrl/Cmd + + → zoom in
      if (e.key === "=" || e.key === "+") {
        e.preventDefault();
        setZoom((z) => Math.min(3.0, parseFloat((z + 0.1).toFixed(2))));
        return;
      }

      // Ctrl/Cmd + - → zoom out
      if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        setZoom((z) => Math.max(0.25, parseFloat((z - 0.1).toFixed(2))));
        return;
      }

      // Ctrl/Cmd + 0 → reset zoom
      if (e.key === "0") {
        e.preventDefault();
        setZoom(1.0);
        return;
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [deleteSelected, duplicateSelected, moveLayer, undo, redo, selectedIds, setDoc, currentPage, gridSettings]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Save ──
  const doSave = useCallback(async (nomOverride?: string) => {
    if (!doc) return;
    const html = templateDocToHtml(doc, { customFonts });
    const jsonStr = JSON.stringify(doc);

    try {
      setIsSaving(true);
      if (templateId !== null) {
        await updateTemplate.mutateAsync({ id: templateId, data: { html, json: jsonStr } });
        notifications.show({ color: "green", message: "Template sauvegardé." });
      } else {
        const nom = nomOverride ?? doc.meta?.name ?? "Nouveau template";
        const created = await createTemplate.mutateAsync({ nom, html, json: jsonStr });
        router.replace(`/templates/editor?id=${created.id}`);
        notifications.show({ color: "green", message: "Template créé." });
        closeSaveModal();
      }
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur lors de la sauvegarde." });
    } finally {
      setIsSaving(false);
    }
  }, [doc, templateId, updateTemplate, createTemplate, router, closeSaveModal]);

  const handleSave = useCallback(() => {
    if (templateId === null) {
      openSaveModal();
    } else {
      doSave();
    }
  }, [templateId, openSaveModal, doSave]);

  // ── Export HTML ──
  const handleExportHtml = useCallback(() => {
    if (!doc) return;
    const html = templateDocToHtml(doc, { customFonts });
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${existingTemplate?.nom ?? doc.meta?.name ?? "template"}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [doc, existingTemplate?.nom]);

  // ── Export PDF preview ──
  const handleExportPdf = useCallback(async () => {
    if (!doc || !currentPage) return;
    try {
      setIsPdfGenerating(true);
      const html = templateDocToHtml(doc, { customFonts });
      const bytes = await generateCardPdf(html, {
        pageWidthMm: currentPage.widthMm,
        pageHeightMm: currentPage.heightMm,
      });
      downloadPdf(bytes, "apercu-editeur.pdf");
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur génération PDF." });
    } finally {
      setIsPdfGenerating(false);
    }
  }, [doc, currentPage]);

  const handlePresetSelect = useCallback((preset: TemplatePreset | null) => {
    setPresetModalOpen(false);
    if (preset) {
      // Deep-clone to avoid sharing object references between multiple uses
      const cloned: typeof preset.doc = JSON.parse(JSON.stringify(preset.doc));
      reset(cloned);
      setCurrentPageId(cloned.pages[0]?.id ?? "");
      setSelectedIds([]);
    }
    // If null (blank), keep the newTemplate() that was already set
  }, [reset]);

  const hasTextSelected = singleSelectedElement?.type === "text";
  const pxPerMm = BASE_PX_PER_MM * zoom;
  // Keep the ref in sync so drag callbacks always have the latest value
  pxPerMmRef.current = pxPerMm;

  if (isLoading || !doc || !currentPage) {
    return (
      <AppShell breadcrumbs={[{ label: "Templates", href: "/templates" }, { label: "Éditeur" }]}>
        <Box ta="center" py="xl"><Loader /></Box>
      </AppShell>
    );
  }

  return (
    <AppShell breadcrumbs={[{ label: "Templates", href: "/templates" }, { label: "Éditeur" }]}>
      <PageHeader
        title={existingTemplate?.nom ? `Éditeur — ${existingTemplate.nom}` : "Éditeur visuel"}
        description="Cliquer pour sélectionner · Glisser pour déplacer · Poignées pour redimensionner / tourner"
        actions={
          <Group gap="sm">
            {/* Preview mode toggle */}
            <SegmentedControl
              size="xs"
              value={previewMode}
              onChange={handlePreviewModeChange}
              data={[
                { label: "Édition", value: "edit" },
                { label: "Aperçu données", value: "preview" },
                {
                  label: (
                    <Group gap={4} wrap="nowrap">
                      <IconPrinter size={13} />
                      <span>Impression</span>
                    </Group>
                  ),
                  value: "print",
                },
              ]}
            />

            {/* Agent selector (only in preview mode) */}
            {previewMode === "preview" && (
              agentItems.length === 0 ? (
                <Text size="xs" c="dimmed">Aucun agent disponible</Text>
              ) : (
                <Select
                  size="xs"
                  placeholder="Choisir un agent…"
                  searchable
                  data={agentItems}
                  value={previewAgentId != null ? String(previewAgentId) : null}
                  onChange={handlePreviewAgentChange}
                  style={{ minWidth: 220 }}
                />
              )
            )}

            {/* Undo / Redo */}
            <Group gap="xs">
              <Tooltip label="Annuler (Ctrl Z)">
                <ActionIcon
                  variant="default"
                  disabled={!canUndo || previewMode === "preview" || previewMode === "print"}
                  onClick={undo}
                  size="md"
                >
                  <IconArrowBackUp size={16} />
                </ActionIcon>
              </Tooltip>
              <Tooltip label="Rétablir (Ctrl Shift Z)">
                <ActionIcon
                  variant="default"
                  disabled={!canRedo || previewMode === "preview" || previewMode === "print"}
                  onClick={redo}
                  size="md"
                >
                  <IconArrowForwardUp size={16} />
                </ActionIcon>
              </Tooltip>
            </Group>

            {/* Zoom controls */}
            <ZoomControls zoom={zoom} onZoomChange={handleZoomChange} />

            {/* Grid / snap settings */}
            <GridSettingsPopover
              settings={gridSettings}
              onChange={(patch) => setGridSettings((prev) => ({ ...prev, ...patch }))}
            />

            {/* Clear guides */}
            <Tooltip label="Effacer les repères">
              <ActionIcon
                variant="default"
                size="md"
                disabled={guides.length === 0}
                onClick={() => setGuides([])}
              >
                <IconRulerOff size={16} />
              </ActionIcon>
            </Tooltip>

            <Button
              leftSection={<IconFileTypePdf size={14} />}
              variant="light"
              loading={isPdfGenerating}
              onClick={handleExportPdf}
            >
              Aperçu PDF
            </Button>
            <Button
              leftSection={<IconDownload size={14} />}
              variant="light"
              onClick={handleExportHtml}
            >
              Exporter HTML
            </Button>
            <Button
              leftSection={<IconDeviceFloppy size={14} />}
              loading={isSaving}
              onClick={handleSave}
            >
              Sauvegarder
            </Button>
          </Group>
        }
      />

      {noJson && (
        <Alert icon={<IconInfoCircle size={16} />} color="blue" mb="sm">
          Ce template n&apos;a pas de version visuelle — un nouveau document vide a été créé.
          Les modifications dans l&apos;éditeur remplaceront le HTML actuel à la sauvegarde.
        </Alert>
      )}

      {/* 3-column editor layout */}
      <Box
        style={{
          display: "flex",
          flexDirection: "column",
          height: "calc(100vh - 200px)",
          minHeight: 500,
          border: "1px solid var(--mantine-color-gray-3)",
          borderRadius: 8,
          overflow: "hidden",
        }}
      >
        {/* Page tabs */}
        <Box
          style={{
            borderBottom: "1px solid var(--mantine-color-gray-3)",
            background: "var(--mantine-color-gray-0)",
            display: "flex",
            alignItems: "center",
            paddingLeft: 8,
            paddingRight: 8,
            gap: 4,
            flexShrink: 0,
          }}
        >
          <Tabs
            value={currentPageId}
            onChange={(v) => {
              if (v) {
                setCurrentPageId(v);
                setSelectedIds([]);
              }
            }}
            style={{ flex: 1 }}
          >
            <Tabs.List style={{ borderBottom: "none", flexWrap: "nowrap", overflow: "auto" }}>
              {doc.pages.map((page) => (
                <Tabs.Tab
                  key={page.id}
                  value={page.id}
                  rightSection={
                    doc.pages.length > 1 ? (
                      <span
                        role="button"
                        aria-label={`Supprimer la page ${page.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          modals.openConfirmModal({
                            title: `Supprimer la page « ${page.name} » ?`,
                            children: <Text size="sm">Cette action supprimera tous les éléments de la page.</Text>,
                            labels: { confirm: "Supprimer", cancel: "Annuler" },
                            confirmProps: { color: "red" },
                            onConfirm: () => deletePage(page.id),
                          });
                        }}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: 16,
                          height: 16,
                          borderRadius: 4,
                          cursor: "pointer",
                          color: "var(--mantine-color-gray-6)",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = "var(--mantine-color-gray-2)";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = "transparent";
                        }}
                      >
                        <IconX size={10} />
                      </span>
                    ) : undefined
                  }
                  fz="xs"
                >
                  {page.name}
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </Tabs>
          <Tooltip label="Ajouter une page">
            <ActionIcon variant="subtle" size="sm" onClick={addPage}>
              <IconPlus size={14} />
            </ActionIcon>
          </Tooltip>
        </Box>

        {/* Editor columns */}
        <Box style={{ flex: 1, display: "flex", overflow: "hidden" }}>
          {/* Left: Toolbox */}
          <Toolbox
            onAddElement={addElement}
            onInsertVariable={insertVariable}
            hasTextSelected={hasTextSelected}
          />

          {/* Center: Canvas */}
          <Box
            style={{
              flex: 1,
              overflow: "auto",
              display: "flex",
              justifyContent: "center",
              alignItems: "flex-start",
              padding: 24,
              background: "#e2e8f0",
            }}
            onMouseMove={(e) => {
              const container = canvasContainerRef.current;
              if (!container) return;
              const rect = container.getBoundingClientRect();
              setMouseCanvasPx({
                x: e.clientX - rect.left,
                y: e.clientY - rect.top,
              });
            }}
            onMouseLeave={() => setMouseCanvasPx(null)}
          >
            <Box style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
              {/* Preview badge */}
              {previewMode === "preview" && (
                <Badge color="blue" variant="light" size="sm">
                  Aperçu : {previewAgent ? `${previewAgent.nom} ${previewAgent.prenom}` : "aucun agent"}
                </Badge>
              )}
              {previewMode === "print" && (
                <Badge color="gray" variant="light" size="sm" leftSection={<IconPrinter size={11} />}>
                  Mode Impression — fond perdu 3mm
                </Badge>
              )}

              {/* Ruler + Canvas grid layout */}
              <Box
                style={{
                  display: "grid",
                  gridTemplateColumns: "24px auto",
                  gridTemplateRows: "24px auto",
                  alignSelf: "start",
                  boxShadow: previewMode === "preview"
                    ? "0 0 0 2px var(--mantine-color-blue-5), 0 8px 32px rgba(0,0,0,0.18)"
                    : previewMode === "print"
                    ? "0 0 0 2px var(--mantine-color-gray-5), 0 8px 32px rgba(0,0,0,0.18)"
                    : "0 8px 32px rgba(0,0,0,0.18), 0 2px 8px rgba(0,0,0,0.12)",
                  borderRadius: 4,
                  overflow: "hidden",
                }}
              >
                {/* Top-left corner */}
                <RulerCorner />

                {/* Horizontal ruler (top) — in print mode, offset ruler by bleed so "0" aligns with page edge */}
                <HorizontalRuler
                  widthPx={previewMode === "print"
                    ? currentPage.widthMm * pxPerMm + 2 * 3 * pxPerMm
                    : currentPage.widthMm * pxPerMm}
                  pxPerMm={pxPerMm}
                  offsetMm={previewMode === "print" ? -3 : 0}
                  mouseXPx={mouseCanvasPx?.x ?? null}
                  onPointerDown={previewMode === "print" ? undefined : handleRulerPointerDown("h")}
                />

                {/* Vertical ruler (left) — in print mode, offset ruler by bleed */}
                <VerticalRuler
                  heightPx={previewMode === "print"
                    ? currentPage.heightMm * pxPerMm + 2 * 3 * pxPerMm
                    : currentPage.heightMm * pxPerMm}
                  pxPerMm={pxPerMm}
                  offsetMm={previewMode === "print" ? -3 : 0}
                  mouseYPx={mouseCanvasPx?.y ?? null}
                  onPointerDown={previewMode === "print" ? undefined : handleRulerPointerDown("v")}
                />

                {/* Canvas */}
                <div
                  ref={canvasContainerRef}
                  style={{ overflow: "hidden", display: "block" }}
                >
                  <Paper
                    shadow="none"
                    radius={0}
                    style={{
                      display: "inline-block",
                      overflow: "hidden",
                    }}
                  >
                    <EditorCanvas
                      key={`${currentPage.id}-f${fontVersion}`}
                      page={currentPage}
                      pxPerMm={pxPerMm}
                      selectedIds={selectedIds}
                      onSelect={setSelectedIds}
                      onUpdateElement={updateElement}
                      snapEnabled={gridSettings.snapEnabled}
                      gridStepMm={gridSettings.gridStepMm}
                      gridVisible={gridSettings.gridVisible}
                      previewVars={previewVars}
                      previewMode={previewMode === "preview"}
                      printMode={previewMode === "print"}
                      guides={guides}
                      onGuidesChange={setGuides}
                    />
                  </Paper>
                </div>
              </Box>
            </Box>
          </Box>

          {/* Right: Inspector (always shown — has Propriétés + Calques tabs) */}
          <Inspector
            elements={selectedElements}
            page={currentPage}
            selectedIds={selectedIds}
            onSelect={setSelectedIds}
            onChange={(id, patch) => updateElement(id, patch)}
            onDelete={(ids) => deleteSelected(ids)}
            onDuplicate={(ids) => duplicateSelected(ids)}
            onMoveLayer={moveLayer}
            onAlign={alignSelected}
            onDistribute={distributeSelected}
            onUpdateElement={updateElement}
            onReorderElements={reorderElements}
            previewMode={previewMode === "preview" || previewMode === "print"}
            customFonts={customFonts}
          />
        </Box>
      </Box>

      {/* Save name modal (for new templates) */}
      <SaveNameModal
        opened={saveModalOpen}
        onClose={closeSaveModal}
        onSave={(nom) => doSave(nom)}
      />

      {/* Preset picker modal (shown on new template creation) */}
      <PresetPickerModal
        opened={presetModalOpen}
        onClose={() => setPresetModalOpen(false)}
        onSelect={handlePresetSelect}
      />
    </AppShell>
  );
}

// ── Wrapper that reads search params ──

function EditorWithParams() {
  const searchParams = useSearchParams();
  const idParam = searchParams.get("id");
  const templateId = idParam ? parseInt(idParam, 10) : null;

  return <EditorInner templateId={templateId} />;
}

export default function TemplateEditorPage() {
  return (
    <Suspense fallback={
      <Box ta="center" py="xl"><Loader /></Box>
    }>
      <EditorWithParams />
    </Suspense>
  );
}
