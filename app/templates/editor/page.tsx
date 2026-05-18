"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Box, Paper } from "@mantine/core";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import type { TemplateDoc } from "@/types/template-editor";
import { newTemplate, newElementId } from "@/lib/template-editor/defaults";

const EditorCanvas = dynamic(
  () => import("@/components/template-editor/editor-canvas").then((m) => m.EditorCanvas),
  { ssr: false }
);

const PX_PER_MM = 6; // 54mm × 6 → 324px wide; 85.6mm × 6 → 514px tall

function seedDoc(): TemplateDoc {
  const doc = newTemplate();
  const page = doc.pages[0];

  // Background color
  page.backgroundColor = "#f8fafc";

  // Blue header rect
  page.elements.push({
    id: newElementId(),
    type: "rect",
    x: 0,
    y: 0,
    w: 54,
    h: 18,
    rotation: 0,
    fill: "#1e3a5f",
    zIndex: 1,
  });

  // Title text
  page.elements.push({
    id: newElementId(),
    type: "text",
    x: 2,
    y: 2,
    w: 50,
    h: 14,
    rotation: 0,
    content: "RÉPUBLIQUE DU NIGER",
    fontFamily: "Arial",
    fontSize: 8,
    fontWeight: 700,
    color: "#ffffff",
    align: "center",
    zIndex: 2,
  });

  // Photo placeholder
  page.elements.push({
    id: newElementId(),
    type: "photo",
    x: 3,
    y: 22,
    w: 20,
    h: 26,
    rotation: 0,
    fit: "cover",
    border: { color: "#1e3a5f", widthMm: 0.5 },
    zIndex: 3,
  });

  // Name field text
  page.elements.push({
    id: newElementId(),
    type: "text",
    x: 26,
    y: 22,
    w: 26,
    h: 8,
    rotation: 0,
    content: "{{nom_complet}}",
    fontFamily: "Arial",
    fontSize: 7,
    fontWeight: 600,
    color: "#1e293b",
    align: "left",
    zIndex: 4,
  });

  // Grade text
  page.elements.push({
    id: newElementId(),
    type: "text",
    x: 26,
    y: 32,
    w: 26,
    h: 6,
    rotation: 0,
    content: "{{grade}}",
    fontFamily: "Arial",
    fontSize: 6,
    fontWeight: 400,
    italic: true,
    color: "#475569",
    align: "left",
    zIndex: 5,
  });

  // Separator line
  page.elements.push({
    id: newElementId(),
    type: "line",
    x: 3,
    y: 52,
    w: 48,
    h: 0,
    rotation: 0,
    stroke: "#1e3a5f",
    strokeWidthMm: 0.3,
    zIndex: 6,
  });

  // Bonjour sample text
  page.elements.push({
    id: newElementId(),
    type: "text",
    x: 3,
    y: 56,
    w: 48,
    h: 8,
    rotation: 0,
    content: "Bonjour · Police Nationale du Niger",
    fontFamily: "Arial",
    fontSize: 5,
    fontWeight: 400,
    color: "#64748b",
    align: "center",
    textTransform: "uppercase",
    zIndex: 7,
  });

  // Footer rect
  page.elements.push({
    id: newElementId(),
    type: "rect",
    x: 0,
    y: 78,
    w: 54,
    h: 7.6,
    rotation: 0,
    fill: "#1e3a5f",
    zIndex: 8,
  });

  return doc;
}

export default function TemplateEditorPage() {
  const [doc] = useState<TemplateDoc>(seedDoc);
  const page = doc.pages[0];

  return (
    <AppShell
      breadcrumbs={[
        { label: "Templates", href: "/templates" },
        { label: "Éditeur" },
      ]}
    >
      <PageHeader
        title="Éditeur visuel"
        description="Rendu du canvas — phase E2"
      />

      <Box
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "flex-start",
          padding: "24px 0",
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
          <EditorCanvas page={page} pxPerMm={PX_PER_MM} />
        </Paper>
      </Box>
    </AppShell>
  );
}
