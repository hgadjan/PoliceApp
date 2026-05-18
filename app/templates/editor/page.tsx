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
} from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import {
  IconArrowLeft,
  IconDeviceFloppy,
  IconDownload,
  IconFileTypePdf,
  IconPlus,
  IconX,
  IconPhoto,
  IconInfoCircle,
} from "@tabler/icons-react";
import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import type { TemplateDoc, ElementDoc, TextElement, PageDoc } from "@/types/template-editor";
import { newTemplate, newElementId } from "@/lib/template-editor/defaults";
import { templateDocToHtml } from "@/lib/template-editor/to-html";
import { Toolbox } from "@/components/template-editor/toolbox";
import { Inspector } from "@/components/template-editor/inspector";
import { useTemplate, useCreateTemplate, useUpdateTemplate, useTemplateAssets } from "@/hooks/use-templates";
import { templatesApi } from "@/lib/api/templates";
import { generateCardPdf, downloadPdf } from "@/lib/card-pdf-generator";

const EditorCanvas = dynamic(
  () => import("@/components/template-editor/editor-canvas").then((m) => m.EditorCanvas),
  { ssr: false }
);

const PX_PER_MM = 6;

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

// ── Inner editor (receives resolved templateId) ──

function EditorInner({ templateId }: { templateId: number | null }) {
  const router = useRouter();
  const { data: existingTemplate, isLoading } = useTemplate(templateId);
  const createTemplate = useCreateTemplate();
  const updateTemplate = useUpdateTemplate();

  const [doc, setDoc] = useState<TemplateDoc | null>(null);
  const [currentPageId, setCurrentPageId] = useState<string>("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [noJson, setNoJson] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPdfGenerating, setIsPdfGenerating] = useState(false);
  const [templateName, setTemplateName] = useState("Nouveau template");
  const [templateDescription, setTemplateDescription] = useState("");

  // ── Initialize doc from existing template or create new ──
  useEffect(() => {
    if (templateId === null) {
      const d = newTemplate();
      d.pages[0].backgroundColor = "#f8fafc";
      setDoc(d);
      setCurrentPageId(d.pages[0].id);
      setNoJson(false);
      return;
    }
    if (!existingTemplate) return;

    setTemplateName(existingTemplate.nom);
    setTemplateDescription(existingTemplate.description ?? "");

    if (existingTemplate.json) {
      try {
        const parsed: TemplateDoc = JSON.parse(existingTemplate.json);
        setDoc(parsed);
        setCurrentPageId(parsed.pages[0]?.id ?? "");
        setNoJson(false);
      } catch {
        const d = newTemplate();
        d.pages[0].backgroundColor = "#f8fafc";
        setDoc(d);
        setCurrentPageId(d.pages[0].id);
        setNoJson(true);
      }
    } else {
      const d = newTemplate();
      d.pages[0].backgroundColor = "#f8fafc";
      setDoc(d);
      setCurrentPageId(d.pages[0].id);
      setNoJson(true);
    }
  }, [templateId, existingTemplate]);

  // ── Derived state ──
  const currentPage = doc?.pages.find((p) => p.id === currentPageId) ?? doc?.pages[0] ?? null;
  const selectedElement = selectedId && currentPage
    ? currentPage.elements.find((e) => e.id === selectedId) ?? null
    : null;

  // ── Page mutations ──
  const updatePage = useCallback((pageId: string, patch: Partial<PageDoc>) => {
    setDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        pages: prev.pages.map((p) => p.id === pageId ? { ...p, ...patch } : p),
      };
    });
  }, []);

  const addPage = useCallback(() => {
    setDoc((prev) => {
      if (!prev) return prev;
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
        setSelectedId(null);
      }, 0);
      return { ...prev, pages };
    });
  }, [currentPageId]);

  const deletePage = useCallback((pageId: string) => {
    setDoc((prev) => {
      if (!prev || prev.pages.length <= 1) return prev;
      const pages = prev.pages.filter((p) => p.id !== pageId);
      if (pageId === currentPageId) {
        setCurrentPageId(pages[0]?.id ?? "");
        setSelectedId(null);
      }
      return { ...prev, pages };
    });
  }, [currentPageId]);

  // ── Element mutations ──
  const currentPageId_ref = useRef(currentPageId);
  useEffect(() => { currentPageId_ref.current = currentPageId; }, [currentPageId]);

  const updateElement = useCallback((id: string, patch: Partial<ElementDoc>) => {
    setDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        pages: prev.pages.map((p) =>
          p.id !== currentPageId_ref.current ? p : {
            ...p,
            elements: p.elements.map((el) => el.id === id ? ({ ...el, ...patch } as ElementDoc) : el),
          }
        ),
      };
    });
  }, []);

  const addElement = useCallback((el: ElementDoc) => {
    setDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        pages: prev.pages.map((p) =>
          p.id !== currentPageId_ref.current ? p : { ...p, elements: [...p.elements, el] }
        ),
      };
    });
    setSelectedId(el.id);
  }, []);

  const deleteSelected = useCallback(() => {
    if (!selectedId) return;
    setDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        pages: prev.pages.map((p) =>
          p.id !== currentPageId_ref.current ? p : {
            ...p,
            elements: p.elements.filter((el) => el.id !== selectedId),
          }
        ),
      };
    });
    setSelectedId(null);
  }, [selectedId]);

  const duplicateSelected = useCallback(() => {
    if (!selectedElement) return;
    const copy = { ...selectedElement, id: newElementId(), x: selectedElement.x + 2, y: selectedElement.y + 2 } as ElementDoc;
    addElement(copy);
  }, [selectedElement, addElement]);

  const moveLayer = useCallback((direction: "up" | "down" | "top" | "bottom") => {
    if (!selectedElement) return;
    setDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        pages: prev.pages.map((p) => {
          if (p.id !== currentPageId_ref.current) return p;
          const idx = p.elements.findIndex((e) => e.id === selectedElement.id);
          if (idx === -1) return p;
          const arr = [...p.elements];
          const [item] = arr.splice(idx, 1);
          if (direction === "up") arr.splice(Math.min(idx + 1, arr.length), 0, item);
          else if (direction === "down") arr.splice(Math.max(idx - 1, 0), 0, item);
          else if (direction === "top") arr.push(item);
          else arr.unshift(item);
          return { ...p, elements: arr };
        }),
      };
    });
  }, [selectedElement]);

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

  // ── Keyboard delete ──
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if ((e.target as HTMLElement)?.isContentEditable) return;
      deleteSelected();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [deleteSelected]);

  // ── Save ──
  const handleSave = useCallback(async () => {
    if (!doc) return;
    const html = templateDocToHtml(doc);
    const jsonStr = JSON.stringify(doc);
    const nom = templateName.trim() || "Nouveau template";
    const description = templateDescription.trim() || null;

    try {
      setIsSaving(true);
      if (templateId !== null) {
        await updateTemplate.mutateAsync({
          id: templateId,
          data: { nom, description, html, json: jsonStr },
        });
        notifications.show({ color: "green", message: "Template sauvegardé." });
        setNoJson(false);
      } else {
        const created = await createTemplate.mutateAsync({ nom, description, html, json: jsonStr, par_defaut: false });
        notifications.show({ color: "green", message: "Template créé." });
        setNoJson(false);
        router.replace(`/templates/editor?id=${created.id}`);
      }
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur lors de la sauvegarde." });
    } finally {
      setIsSaving(false);
    }
  }, [doc, templateId, templateName, templateDescription, updateTemplate, createTemplate, router]);

  // ── Export HTML ──
  const handleExportHtml = useCallback(() => {
    if (!doc) return;
    const html = templateDocToHtml(doc);
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${templateName || "template"}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [doc, templateName]);

  // ── Export PDF preview ──
  const handleExportPdf = useCallback(async () => {
    if (!doc || !currentPage) return;
    try {
      setIsPdfGenerating(true);
      const html = templateDocToHtml(doc);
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

  const hasTextSelected = selectedElement?.type === "text";

  if (isLoading || !doc || !currentPage) {
    return (
      <AppShell breadcrumbs={[{ label: "Templates", href: "/templates" }, { label: "Éditeur" }]}>
        <Box ta="center" py="xl"><Loader /></Box>
      </AppShell>
    );
  }

  return (
    <AppShell breadcrumbs={[{ label: "Templates", href: "/templates" }, { label: "Éditeur" }]}>

      {/* ── Topbar ── */}
      <Paper
        withBorder
        px="md"
        py="xs"
        mb="sm"
        radius="md"
        style={{ borderColor: "var(--mantine-color-gray-3)" }}
      >
        <Group gap="sm" wrap="nowrap">
          <Button
            component={Link}
            href="/templates"
            variant="subtle"
            size="sm"
            leftSection={<IconArrowLeft size={14} />}
            px="xs"
          >
            Templates
          </Button>

          <TextInput
            placeholder="Nom du template"
            value={templateName}
            onChange={(e) => setTemplateName(e.currentTarget.value)}
            size="sm"
            style={{ flex: 1, maxWidth: 280 }}
          />

          <TextInput
            placeholder="Description (optionnelle)"
            value={templateDescription}
            onChange={(e) => setTemplateDescription(e.currentTarget.value)}
            size="sm"
            style={{ flex: 2 }}
          />

          <Group gap="xs" wrap="nowrap">
            <Tooltip label="Aperçu PDF" withArrow>
              <Button
                leftSection={<IconFileTypePdf size={14} />}
                variant="light"
                size="sm"
                loading={isPdfGenerating}
                onClick={handleExportPdf}
              >
                PDF
              </Button>
            </Tooltip>
            <Tooltip label="Exporter HTML" withArrow>
              <Button
                leftSection={<IconDownload size={14} />}
                variant="light"
                size="sm"
                onClick={handleExportHtml}
              >
                HTML
              </Button>
            </Tooltip>
            <Button
              leftSection={<IconDeviceFloppy size={14} />}
              size="sm"
              loading={isSaving}
              onClick={handleSave}
            >
              Enregistrer
            </Button>
          </Group>
        </Group>
      </Paper>

      {noJson && (
        <Alert icon={<IconInfoCircle size={16} />} color="blue" mb="sm">
          Ce template n&apos;a pas encore de structure visuelle. Un canevas vide est utilisé —
          votre première sauvegarde créera la structure JSON.
        </Alert>
      )}

      {/* 3-column editor layout */}
      <Box
        style={{
          display: "flex",
          flexDirection: "column",
          height: "calc(100vh - 220px)",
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
                setSelectedId(null);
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
                      <ActionIcon
                        size={14}
                        variant="subtle"
                        color="gray"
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
                      >
                        <IconX size={10} />
                      </ActionIcon>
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
          >
            <Paper
              shadow="xl"
              radius="sm"
              style={{
                display: "inline-block",
                overflow: "hidden",
                boxShadow: "0 8px 32px rgba(0,0,0,0.18), 0 2px 8px rgba(0,0,0,0.12)",
              }}
            >
              <EditorCanvas
                key={currentPage.id}
                page={currentPage}
                pxPerMm={PX_PER_MM}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onUpdateElement={updateElement}
              />
            </Paper>
          </Box>

          {/* Right: Inspector or Page Properties */}
          {selectedElement ? (
            <Inspector
              element={selectedElement}
              page={currentPage}
              onChange={(patch) => selectedId && updateElement(selectedId, patch)}
              onDelete={deleteSelected}
              onDuplicate={duplicateSelected}
              onMoveLayer={moveLayer}
            />
          ) : (
            <PageProperties
              page={currentPage}
              onUpdatePage={(patch) => updatePage(currentPage.id, patch)}
            />
          )}
        </Box>
      </Box>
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
