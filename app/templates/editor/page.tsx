"use client";

import dynamic from "next/dynamic";
import { useState, useEffect, useCallback } from "react";
import { Box, Paper, Button, Group } from "@mantine/core";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import type { TemplateDoc, ElementDoc, TextElement } from "@/types/template-editor";
import { newTemplate, newElementId } from "@/lib/template-editor/defaults";
import { Toolbox } from "@/components/template-editor/toolbox";
import { Inspector } from "@/components/template-editor/inspector";

const EditorCanvas = dynamic(
  () => import("@/components/template-editor/editor-canvas").then((m) => m.EditorCanvas),
  { ssr: false }
);

const PX_PER_MM = 6; // 54mm × 6 → 324px wide; 85.6mm × 6 → 514px tall

export default function TemplateEditorPage() {
  const [doc, setDoc] = useState<TemplateDoc>(() => {
    const d = newTemplate();
    d.pages[0].backgroundColor = "#f8fafc";
    return d;
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const page = doc.pages[0];

  /* Derive selected element */
  const selectedElement = selectedId
    ? page.elements.find((e) => e.id === selectedId) ?? null
    : null;

  /* Update a single element immutably */
  const updateElement = useCallback(
    (id: string, patch: Partial<ElementDoc>) => {
      setDoc((prev) => {
        const pages = prev.pages.map((p, pi) => {
          if (pi !== 0) return p;
          return {
            ...p,
            elements: p.elements.map((el) =>
              el.id === id ? ({ ...el, ...patch } as ElementDoc) : el
            ),
          };
        });
        return { ...prev, pages };
      });
    },
    []
  );

  /* Add an element to the current page */
  const addElement = useCallback((el: ElementDoc) => {
    setDoc((prev) => {
      const pages = prev.pages.map((p, pi) => {
        if (pi !== 0) return p;
        return { ...p, elements: [...p.elements, el] };
      });
      return { ...prev, pages };
    });
    setSelectedId(el.id);
  }, []);

  /* Delete selected element */
  const deleteSelected = useCallback(() => {
    if (!selectedId) return;
    setDoc((prev) => {
      const pages = prev.pages.map((p, pi) => {
        if (pi !== 0) return p;
        return {
          ...p,
          elements: p.elements.filter((el) => el.id !== selectedId),
        };
      });
      return { ...prev, pages };
    });
    setSelectedId(null);
  }, [selectedId]);

  /* Insert a variable into selected text element, or create a new one */
  const insertVariable = useCallback(
    (varKey: string) => {
      if (selectedId) {
        const el = page.elements.find((e) => e.id === selectedId);
        if (el && el.type === "text") {
          updateElement(selectedId, { content: el.content + `{{${varKey}}}` });
          return;
        }
      }
      // No text selected → add new text element with the variable
      const newEl: TextElement = {
        id: newElementId(),
        type: "text",
        x: 10, y: 10, w: 30, h: 8, rotation: 0,
        content: `{{${varKey}}}`,
        fontFamily: "system-ui",
        fontSize: 10,
        fontWeight: 600,
        color: "#0f172a",
        align: "left",
      };
      addElement(newEl);
    },
    [selectedId, page.elements, updateElement, addElement]
  );

  /* Keyboard: Delete / Backspace removes selected element (skip if input focused) */
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      const isContentEditable = (e.target as HTMLElement)?.isContentEditable;
      if (isContentEditable) return;
      deleteSelected();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [deleteSelected]);

  const hasTextSelected = selectedElement?.type === "text";

  return (
    <AppShell
      breadcrumbs={[
        { label: "Templates", href: "/templates" },
        { label: "Éditeur" },
      ]}
    >
      <PageHeader
        title="Éditeur visuel"
        description="Cliquer pour sélectionner · Glisser pour déplacer · Poignées pour redimensionner / tourner"
      />

      {/* Action bar */}
      <Group mb="md" gap="sm">
        <Button
          variant="light"
          color="red"
          size="sm"
          disabled={!selectedId}
          onClick={deleteSelected}
        >
          Supprimer l&apos;élément
        </Button>
        {selectedId && (
          <Button
            variant="subtle"
            color="gray"
            size="sm"
            onClick={() => setSelectedId(null)}
          >
            Désélectionner
          </Button>
        )}
      </Group>

      {/* 3-column editor layout */}
      <Box
        style={{
          display: "flex",
          height: "calc(100vh - 220px)",
          minHeight: 500,
          border: "1px solid var(--mantine-color-gray-3)",
          borderRadius: 8,
          overflow: "hidden",
        }}
      >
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
              boxShadow:
                "0 8px 32px rgba(0,0,0,0.18), 0 2px 8px rgba(0,0,0,0.12)",
            }}
          >
            <EditorCanvas
              page={page}
              pxPerMm={PX_PER_MM}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onUpdateElement={updateElement}
            />
          </Paper>
        </Box>

        {/* Right: Inspector */}
        <Inspector
          element={selectedElement}
          onUpdate={(patch) => selectedId && updateElement(selectedId, patch)}
          pageWidthMm={page.widthMm}
          pageHeightMm={page.heightMm}
          allElements={page.elements}
        />
      </Box>
    </AppShell>
  );
}
