# Visual Template Editor — Design

**Goal:** WYSIWYG editor for card templates. Drag/drop/resize/rotate elements directly on a canvas that mirrors the final print output. Replaces hand-written HTML for most users; HTML import/export remains for power users.

**Stack:** `konva` + `react-konva` for the canvas. JSON data model for editing, HTML generated on save for compat with existing PDF pipeline.

---

## Data model (`types/template-editor.ts`)

```ts
export type Unit = "mm";

export interface PageDoc {
  id: string;
  name: string;                   // "Recto" | "Verso"
  widthMm: number;                // 54
  heightMm: number;               // 85.6
  backgroundAsset?: string;       // filename in /templates/assets/, e.g. "recto.png"
  backgroundColor?: string;       // fallback if no asset
  elements: ElementDoc[];
}

export type ElementDoc =
  | TextElement
  | ImageElement
  | PhotoPlaceholder
  | RectElement
  | LineElement;

interface BaseElement {
  id: string;
  type: ElementDoc["type"];
  x: number;        // mm
  y: number;        // mm
  w: number;        // mm
  h: number;        // mm
  rotation: number; // degrees
  locked?: boolean;
  visible?: boolean;
  zIndex?: number;
}

export interface TextElement extends BaseElement {
  type: "text";
  content: string;          // raw text, may contain {{var}} placeholders
  fontFamily: string;
  fontSize: number;         // pt
  fontWeight: 400 | 500 | 600 | 700 | 800;
  italic?: boolean;
  color: string;
  align: "left" | "center" | "right";
  letterSpacing?: number;   // em
  lineHeight?: number;      // unitless multiplier
  textTransform?: "none" | "uppercase" | "lowercase";
}

export interface ImageElement extends BaseElement {
  type: "image";
  assetFilename: string;    // filename in templates assets dir
  fit: "cover" | "contain" | "fill";
  border?: { color: string; widthMm: number };
}

export interface PhotoPlaceholder extends BaseElement {
  type: "photo";            // bound to agent photo at render time
  fit: "cover" | "contain";
  border?: { color: string; widthMm: number };
}

export interface RectElement extends BaseElement {
  type: "rect";
  fill?: string;
  stroke?: string;
  strokeWidthMm?: number;
  cornerRadiusMm?: number;
}

export interface LineElement extends BaseElement {
  type: "line";
  stroke: string;
  strokeWidthMm: number;
}

export interface TemplateDoc {
  version: 1;
  pages: PageDoc[];
  meta?: { name?: string; description?: string };
}
```

## Editor layout

```
┌─────────────────────────────────────────────────────────────┐
│  Topbar: Template name · Save · Export HTML · Preview · …   │
├─────────┬─────────────────────────────────────────┬─────────┤
│         │                                         │         │
│ Toolbox │     Canvas (zoomable, snap to grid)     │ Inspect │
│         │                                         │         │
│  Text   │     ┌────────────────────────┐          │ Props   │
│  Image  │     │                        │          │ Bind    │
│  Photo  │     │   page content here    │          │ Layer   │
│  Rect   │     │   (54 x 85.6 mm)       │          │         │
│  Line   │     │                        │          │         │
│ Vars    │     └────────────────────────┘          │         │
│         │                                         │         │
│         │  Pages: [Recto] [Verso] [+]             │         │
└─────────┴─────────────────────────────────────────┴─────────┘
```

- **Toolbox (left, 180px)**: element palette + variables list (click to insert as TextElement with content `{{var}}`)
- **Canvas (center)**: react-konva Stage scaled to fit, with a Layer per page + background image. Zoom controls.
- **Inspector (right, 240px)**: properties of selected element. Tabs: Props | Bind (for text) | Layer.

## Coordinate system

Internal: millimeters everywhere. Rendering: `pxPerMm = stageWidth / page.widthMm` at the current zoom. Konva uses px, so a helper converts on read/write.

## Pages

Two by default (Recto, Verso). User can add more or remove. Switch via tabs below the canvas.

## Variable binding

Text elements may contain `{{var}}` placeholders. Right inspector "Bind" tab shows available variables (matricule, nom, prenom, etc.) — click to insert at cursor position in the textarea.

Render-time substitution uses the existing `lib/template-engine.ts` after HTML generation.

## Save / Load

- Backend: extend `template` table with new column `json TEXT NULL` storing the serialized `TemplateDoc`. The `html` column stays — generated from JSON on save.
- API: existing `PATCH /api/templates/:id` accepts both `html` and `json`. New helper `POST /api/templates/:id/render` regenerates HTML from JSON (idempotent).
- On editor save: serialize JSON → backend → backend stores JSON + regenerates HTML → PDF pipeline keeps working.

## JSON → HTML converter (`lib/template-editor/to-html.ts`)

Produces the same `<section class="page">` structure consumed by `card-pdf-generator.ts`. Each element renders to an absolutely-positioned div / img / shape. Backgrounds become CSS `background-image` URLs.

## Phasing

- **E1 (foundations)**: data model, JSON↔HTML converters, dependencies, base editor route shell
- **E2 (canvas)**: render pages + elements (no interaction yet)
- **E3 (interaction)**: select / drag / resize / rotate via Konva transformers
- **E4 (sidebars)**: toolbox (add elements) + inspector (edit props + bind vars)
- **E5 (persistence)**: multi-page tabs, save/load JSON, HTML export, hook into existing /templates list
- **E6 (V2 polish)**: undo/redo, snap-to-grid, alignment guides, multi-select, layer panel, keyboard shortcuts, zoom
- **E7+ (advanced)**: font uploader integration, color picker, print preview with bleed, presets

## Out-of-scope (initial release)
- Collaborative editing
- Animations / interactive elements
- Custom code injection (the HTML import flow already covers this for power users)
- Vector drawing tools beyond rect/line
- Conditional element visibility based on data
