# Photo Editor Modal — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A powerful in-app photo editor (Mantine modal) with sliders for brightness / contrast / saturation / hue / exposure / sharpness, four presets, 3:4 locked crop, rotation, mirror, and JPEG 600×800 export that re-uploads through the existing `agentsApi.uploadPhoto` endpoint. Reachable from both the agent form and the dossier hero photo.

**Architecture:** Six co-located components in `components/agents/photo-editor/` + one export helper in `lib/photo/`. State lives in a single reducer (`use-photo-editor-state.ts`). Rendering uses **Konva** (already in deps, same library as the template editor) with its native filters (`Brighten`, `Contrast`, `HSL`, `Enhance`, `Grayscale`). Export uses `stage.toCanvas({ x, y, width, height })` to crop the filtered region, then `canvas.toBlob` → `File`.

**Tech Stack:** Next.js 15 (static export), React 19, Mantine 9, `react-konva` 19, `konva` 10, `use-image` 1, `@tabler/icons-react`, TypeScript.

**Spec:** [docs/superpowers/specs/2026-05-19-photo-editor-modal-design.md](../specs/2026-05-19-photo-editor-modal-design.md)

**No test framework is installed in this project.** Verification per task is via `pnpm build` (TS + bundle). For UI tasks, manual visual check via `pnpm dev` (the user runs the dev server themselves — the implementer never starts it).

---

## File Structure

**Created:**

- `components/agents/photo-editor/types.ts` — shared TS types: `EditorState`, `Action`, `SliderKey`, `PresetName`, `CropRect`
- `components/agents/photo-editor/presets.ts` — the 4 preset definitions
- `components/agents/photo-editor/use-photo-editor-state.ts` — reducer + `usePhotoEditorState()` hook
- `components/agents/photo-editor/photo-canvas.tsx` — Konva Stage with image + filters + crop overlay
- `components/agents/photo-editor/photo-controls.tsx` — right-panel sliders, presets, B&W toggle (Mantine)
- `components/agents/photo-editor/photo-toolbar.tsx` — under-canvas toolbar (rotate, mirror, reset)
- `components/agents/photo-editor/photo-editor-modal.tsx` — modal orchestrator (load source, save flow, error states)
- `lib/photo/export.ts` — `exportToFile(stage, crop, matricule): Promise<File>`

**Modified:**

- `components/agents/photo-upload.tsx` — defer the upload, open the editor first
- `components/agents/detail/dossier-hero.tsx` — make `.photoCard` clickable, open the editor with current photo
- `components/agents/detail/dossier.module.css` — hover overlay for `.photoCard` indicating "Éditer la photo"

---

## Task 1: Types + reducer + presets

**Files:**
- Create: `components/agents/photo-editor/types.ts`
- Create: `components/agents/photo-editor/presets.ts`
- Create: `components/agents/photo-editor/use-photo-editor-state.ts`

This task lays down the pure logic — no UI, no Konva. Just types, the reducer, and a `usePhotoEditorState()` hook that returns `{ state, dispatch }`.

- [ ] **Step 1: Create the types file**

Create `components/agents/photo-editor/types.ts`:

```ts
export type SliderKey = "brightness" | "contrast" | "saturation" | "hue" | "exposure" | "sharpness";

export type PresetName = "studio" | "doux" | "punchy" | "nb";

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EditorState {
  brightness: number;   // -100..+100
  contrast: number;     // -100..+100
  saturation: number;   // -100..+100
  hue: number;          // -100..+100
  exposure: number;     // -100..+100
  sharpness: number;    // 0..+100
  grayscale: boolean;
  rotation: 0 | 90 | 180 | 270;
  mirror: boolean;
  crop: CropRect;
  activePreset: PresetName | null;
}

export type Action =
  | { type: "setSlider"; key: SliderKey; value: number }
  | { type: "applyPreset"; preset: PresetName }
  | { type: "rotate"; dir: "left" | "right" }
  | { type: "toggleMirror" }
  | { type: "toggleGrayscale" }
  | { type: "setCrop"; rect: CropRect }
  | { type: "initCrop"; stageWidth: number; stageHeight: number }
  | { type: "reset" };
```

- [ ] **Step 2: Create the presets file**

Create `components/agents/photo-editor/presets.ts`:

```ts
import type { EditorState, PresetName } from "./types";

type PresetValues = Pick<
  EditorState,
  "brightness" | "contrast" | "saturation" | "hue" | "exposure" | "sharpness" | "grayscale"
>;

export const PRESETS: Record<PresetName, PresetValues> = {
  studio: { brightness: 10, contrast: 15, saturation: 0, hue: 0, exposure: 5, sharpness: 20, grayscale: false },
  doux:   { brightness: 5,  contrast: -10, saturation: 10, hue: 0, exposure: 0, sharpness: 10, grayscale: false },
  punchy: { brightness: 10, contrast: 30, saturation: 25, hue: 0, exposure: 10, sharpness: 30, grayscale: false },
  nb:     { brightness: 0,  contrast: 15, saturation: 0, hue: 0, exposure: 0, sharpness: 20, grayscale: true },
};

export const PRESET_LABELS: Record<PresetName, string> = {
  studio: "Studio",
  doux: "Doux",
  punchy: "Punchy",
  nb: "Noir & blanc",
};
```

- [ ] **Step 3: Create the reducer + hook**

Create `components/agents/photo-editor/use-photo-editor-state.ts`:

```ts
"use client";
import { useReducer } from "react";
import { PRESETS } from "./presets";
import type { Action, CropRect, EditorState } from "./types";

const DEFAULT_CROP: CropRect = { x: 0, y: 0, width: 0, height: 0 };

export const INITIAL_STATE: EditorState = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  hue: 0,
  exposure: 0,
  sharpness: 0,
  grayscale: false,
  rotation: 0,
  mirror: false,
  crop: DEFAULT_CROP,
  activePreset: null,
};

/** Compute the largest centered 3:4 portrait rect that fits inside (stageWidth, stageHeight). */
function inscribe3by4(stageWidth: number, stageHeight: number): CropRect {
  const TARGET_RATIO = 3 / 4;
  const stageRatio = stageWidth / stageHeight;
  let width: number;
  let height: number;
  if (stageRatio >= TARGET_RATIO) {
    // stage is wider than 3:4 → crop height fills the stage
    height = stageHeight;
    width = height * TARGET_RATIO;
  } else {
    // stage is narrower → crop width fills the stage
    width = stageWidth;
    height = width / TARGET_RATIO;
  }
  return {
    x: (stageWidth - width) / 2,
    y: (stageHeight - height) / 2,
    width,
    height,
  };
}

export function reducer(state: EditorState, action: Action): EditorState {
  switch (action.type) {
    case "setSlider":
      return { ...state, [action.key]: action.value, activePreset: null };

    case "applyPreset":
      return { ...state, ...PRESETS[action.preset], activePreset: action.preset };

    case "rotate": {
      const delta = action.dir === "left" ? -90 : 90;
      const next = (((state.rotation + delta) % 360) + 360) % 360 as 0 | 90 | 180 | 270;
      return { ...state, rotation: next, crop: DEFAULT_CROP };
    }

    case "toggleMirror":
      return { ...state, mirror: !state.mirror };

    case "toggleGrayscale":
      return { ...state, grayscale: !state.grayscale, activePreset: null };

    case "setCrop":
      return { ...state, crop: action.rect };

    case "initCrop":
      return { ...state, crop: inscribe3by4(action.stageWidth, action.stageHeight) };

    case "reset":
      return INITIAL_STATE;
  }
}

export function usePhotoEditorState() {
  const [state, dispatch] = useReducer(reducer, INITIAL_STATE);
  return { state, dispatch };
}

export { inscribe3by4 };
```

- [ ] **Step 4: Verify it builds**

Run: `pnpm build`
Expected: compiles cleanly.

- [ ] **Step 5: Commit**

```bash
git add components/agents/photo-editor/types.ts \
        components/agents/photo-editor/presets.ts \
        components/agents/photo-editor/use-photo-editor-state.ts
git commit -m "feat(photo-editor): types, reducer, and presets"
```

---

## Task 2: Export helper

**Files:**
- Create: `lib/photo/export.ts`

Pure function that takes a Konva Stage + a crop rect (in stage coordinates) and produces a `File` with a JPEG of exactly 600×800 px at quality 0.9.

- [ ] **Step 1: Create the export helper**

Create `lib/photo/export.ts`:

```ts
import type Konva from "konva";
import type { CropRect } from "@/components/agents/photo-editor/types";

const TARGET_WIDTH = 600;
const TARGET_HEIGHT = 800;
const JPEG_QUALITY = 0.9;

/**
 * Export a cropped region of a Konva Stage to a JPEG File (600x800).
 *
 * @param stage  Konva.Stage reference (caller is responsible for filters already applied)
 * @param crop   crop rect in stage coordinates
 * @param matricule used to name the file (e.g. "12345.jpg")
 */
export async function exportToFile(
  stage: Konva.Stage,
  crop: CropRect,
  matricule: string
): Promise<File> {
  if (crop.width <= 0 || crop.height <= 0) {
    throw new Error("Crop rect has zero size — cannot export.");
  }

  const pixelRatio = TARGET_WIDTH / crop.width;

  const canvas = stage.toCanvas({
    x: crop.x,
    y: crop.y,
    width: crop.width,
    height: crop.height,
    pixelRatio,
  });

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Canvas → Blob conversion failed"))),
      "image/jpeg",
      JPEG_QUALITY
    );
  });

  return new File([blob], `${matricule}.jpg`, { type: "image/jpeg" });
}

export { TARGET_WIDTH, TARGET_HEIGHT };
```

- [ ] **Step 2: Build**

Run: `pnpm build`
Expected: compiles cleanly.

- [ ] **Step 3: Commit**

```bash
git add lib/photo/export.ts
git commit -m "feat(photo-editor): export helper for stage → JPEG File"
```

---

## Task 3: Photo canvas (image + filters, no crop overlay yet)

**Files:**
- Create: `components/agents/photo-editor/photo-canvas.tsx`

This task creates the Konva Stage that renders the source image with all 5 filters wired to state (Brighten, Contrast, HSL, Enhance, Grayscale conditionally). Rotation + mirror are applied as Konva transforms. **Crop overlay is added in Task 4**, not here.

- [ ] **Step 1: Create the canvas component**

Create `components/agents/photo-editor/photo-canvas.tsx`:

```tsx
"use client";
import { useEffect, useRef } from "react";
import { Stage, Layer, Image as KonvaImage } from "react-konva";
import useImage from "use-image";
import Konva from "konva";
import type { EditorState } from "./types";

const STAGE_WIDTH = 540;
const STAGE_HEIGHT = 540;

interface Props {
  /** URL of the image to edit (object URL for File source, or absolute URL for server source) */
  src: string;
  state: EditorState;
  onImageLoaded: (stageWidth: number, stageHeight: number) => void;
  /** Exposed ref to the Konva Stage, used by the parent for export */
  stageRef: React.MutableRefObject<Konva.Stage | null>;
}

/** Map slider values (-100..100) to Konva filter parameters. */
function applyFilterValues(image: Konva.Image, state: EditorState) {
  // Brighten: -1..+1 — luminosité + exposition cumulés
  const brightness = state.brightness / 100 + state.exposure / 200;
  image.brightness(brightness);
  // Contrast: Konva accepts -100..+100 directly
  image.contrast(state.contrast);
  // HSL: saturation -2..+2, hue -180..+180 degrees
  image.saturation(state.saturation / 50);
  image.hue(state.hue * 1.8);
  // Enhance: 0..+1
  image.enhance(state.sharpness / 100);
}

export function PhotoCanvas({ src, state, onImageLoaded, stageRef }: Props) {
  const [image] = useImage(src, "anonymous");
  const imageNodeRef = useRef<Konva.Image | null>(null);
  const cacheTimerRef = useRef<number | null>(null);

  // Compute the rendered size of the image so it fits in the stage while preserving aspect.
  const fit = (() => {
    if (!image) return { width: 0, height: 0, x: 0, y: 0 };
    const imgRatio = image.width / image.height;
    const stageRatio = STAGE_WIDTH / STAGE_HEIGHT;
    let w: number;
    let h: number;
    if (imgRatio >= stageRatio) {
      w = STAGE_WIDTH;
      h = w / imgRatio;
    } else {
      h = STAGE_HEIGHT;
      w = h * imgRatio;
    }
    return { width: w, height: h, x: (STAGE_WIDTH - w) / 2, y: (STAGE_HEIGHT - h) / 2 };
  })();

  // Notify parent once the image is loaded so it can init the crop rect.
  useEffect(() => {
    if (image) onImageLoaded(STAGE_WIDTH, STAGE_HEIGHT);
  }, [image, onImageLoaded]);

  // Set the filter list (one-time, depends only on grayscale toggle which changes the list itself).
  useEffect(() => {
    const node = imageNodeRef.current;
    if (!node || !image) return;
    const filters: Konva.Filter[] = [
      Konva.Filters.Brighten,
      Konva.Filters.Contrast,
      Konva.Filters.HSL,
      Konva.Filters.Enhance,
    ];
    if (state.grayscale) filters.push(Konva.Filters.Grayscale);
    node.filters(filters);
    node.cache();
    node.getLayer()?.batchDraw();
  }, [image, state.grayscale]);

  // Update filter parameters on every slider change (debounced cache).
  useEffect(() => {
    const node = imageNodeRef.current;
    if (!node || !image) return;
    applyFilterValues(node, state);
    if (cacheTimerRef.current !== null) window.clearTimeout(cacheTimerRef.current);
    cacheTimerRef.current = window.setTimeout(() => {
      node.cache();
      node.getLayer()?.batchDraw();
    }, 50);
    return () => {
      if (cacheTimerRef.current !== null) window.clearTimeout(cacheTimerRef.current);
    };
  }, [
    image,
    state.brightness,
    state.contrast,
    state.saturation,
    state.hue,
    state.exposure,
    state.sharpness,
  ]);

  // Rotation + mirror are applied as Konva attributes — no re-cache needed.
  const rotation = state.rotation;
  const scaleX = state.mirror ? -1 : 1;

  return (
    <Stage ref={stageRef} width={STAGE_WIDTH} height={STAGE_HEIGHT} style={{ background: "#f1f5f9" }}>
      <Layer>
        {image && (
          <KonvaImage
            ref={imageNodeRef}
            image={image}
            x={fit.x + fit.width / 2}
            y={fit.y + fit.height / 2}
            offsetX={fit.width / 2}
            offsetY={fit.height / 2}
            width={fit.width}
            height={fit.height}
            rotation={rotation}
            scaleX={scaleX}
          />
        )}
      </Layer>
    </Stage>
  );
}

export { STAGE_WIDTH, STAGE_HEIGHT };
```

Note: filters are applied via Konva attributes; rotation/mirror are applied via stage transforms. The image is positioned so its center is at the stage center to make rotation work correctly.

- [ ] **Step 2: Build**

Run: `pnpm build`
Expected: compiles cleanly.

- [ ] **Step 3: Commit**

```bash
git add components/agents/photo-editor/photo-canvas.tsx
git commit -m "feat(photo-editor): canvas with image, filters, rotation, mirror"
```

---

## Task 4: Crop overlay on the canvas

**Files:**
- Modify: `components/agents/photo-editor/photo-canvas.tsx`

Add a draggable + resizable 3:4 crop rectangle, the dark backdrop around it, and 4 corner handles via `Transformer`.

- [ ] **Step 1: Add crop overlay to the canvas**

Replace the `<Layer>` content of `PhotoCanvas` so it now renders, in order:
1. The image (existing)
2. Four dark rectangles forming the backdrop around the crop rect
3. The white-bordered crop rect itself
4. A `Transformer` attached to the crop rect with ratio lock + corner anchors only

Update `components/agents/photo-editor/photo-canvas.tsx`. Replace its complete contents with:

```tsx
"use client";
import { useEffect, useRef } from "react";
import { Stage, Layer, Image as KonvaImage, Rect, Transformer } from "react-konva";
import useImage from "use-image";
import Konva from "konva";
import type { EditorState, CropRect } from "./types";

const STAGE_WIDTH = 540;
const STAGE_HEIGHT = 540;

interface Props {
  src: string;
  state: EditorState;
  onImageLoaded: (stageWidth: number, stageHeight: number) => void;
  onCropChange: (rect: CropRect) => void;
  stageRef: React.MutableRefObject<Konva.Stage | null>;
}

function applyFilterValues(image: Konva.Image, state: EditorState) {
  const brightness = state.brightness / 100 + state.exposure / 200;
  image.brightness(brightness);
  image.contrast(state.contrast);
  image.saturation(state.saturation / 50);
  image.hue(state.hue * 1.8);
  image.enhance(state.sharpness / 100);
}

export function PhotoCanvas({ src, state, onImageLoaded, onCropChange, stageRef }: Props) {
  const [image] = useImage(src, "anonymous");
  const imageNodeRef = useRef<Konva.Image | null>(null);
  const cropRef = useRef<Konva.Rect | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const cacheTimerRef = useRef<number | null>(null);

  const fit = (() => {
    if (!image) return { width: 0, height: 0, x: 0, y: 0 };
    const imgRatio = image.width / image.height;
    const stageRatio = STAGE_WIDTH / STAGE_HEIGHT;
    let w: number;
    let h: number;
    if (imgRatio >= stageRatio) {
      w = STAGE_WIDTH;
      h = w / imgRatio;
    } else {
      h = STAGE_HEIGHT;
      w = h * imgRatio;
    }
    return { width: w, height: h, x: (STAGE_WIDTH - w) / 2, y: (STAGE_HEIGHT - h) / 2 };
  })();

  useEffect(() => {
    if (image) onImageLoaded(STAGE_WIDTH, STAGE_HEIGHT);
  }, [image, onImageLoaded]);

  useEffect(() => {
    const node = imageNodeRef.current;
    if (!node || !image) return;
    const filters: Konva.Filter[] = [
      Konva.Filters.Brighten,
      Konva.Filters.Contrast,
      Konva.Filters.HSL,
      Konva.Filters.Enhance,
    ];
    if (state.grayscale) filters.push(Konva.Filters.Grayscale);
    node.filters(filters);
    node.cache();
    node.getLayer()?.batchDraw();
  }, [image, state.grayscale]);

  useEffect(() => {
    const node = imageNodeRef.current;
    if (!node || !image) return;
    applyFilterValues(node, state);
    if (cacheTimerRef.current !== null) window.clearTimeout(cacheTimerRef.current);
    cacheTimerRef.current = window.setTimeout(() => {
      node.cache();
      node.getLayer()?.batchDraw();
    }, 50);
    return () => {
      if (cacheTimerRef.current !== null) window.clearTimeout(cacheTimerRef.current);
    };
  }, [
    image,
    state.brightness,
    state.contrast,
    state.saturation,
    state.hue,
    state.exposure,
    state.sharpness,
  ]);

  // Attach the transformer to the crop rect once both refs are ready.
  useEffect(() => {
    if (!transformerRef.current || !cropRef.current) return;
    transformerRef.current.nodes([cropRef.current]);
    transformerRef.current.getLayer()?.batchDraw();
  }, [image, state.crop]);

  const rotation = state.rotation;
  const scaleX = state.mirror ? -1 : 1;

  return (
    <Stage ref={stageRef} width={STAGE_WIDTH} height={STAGE_HEIGHT} style={{ background: "#f1f5f9" }}>
      <Layer>
        {image && (
          <KonvaImage
            ref={imageNodeRef}
            image={image}
            x={fit.x + fit.width / 2}
            y={fit.y + fit.height / 2}
            offsetX={fit.width / 2}
            offsetY={fit.height / 2}
            width={fit.width}
            height={fit.height}
            rotation={rotation}
            scaleX={scaleX}
          />
        )}
      </Layer>

      {image && state.crop.width > 0 && (
        <Layer>
          {/* Dark backdrop — 4 rectangles around the crop */}
          <Rect x={0} y={0} width={STAGE_WIDTH} height={state.crop.y} fill="rgba(15,23,42,0.55)" listening={false} />
          <Rect
            x={0}
            y={state.crop.y + state.crop.height}
            width={STAGE_WIDTH}
            height={STAGE_HEIGHT - (state.crop.y + state.crop.height)}
            fill="rgba(15,23,42,0.55)"
            listening={false}
          />
          <Rect
            x={0}
            y={state.crop.y}
            width={state.crop.x}
            height={state.crop.height}
            fill="rgba(15,23,42,0.55)"
            listening={false}
          />
          <Rect
            x={state.crop.x + state.crop.width}
            y={state.crop.y}
            width={STAGE_WIDTH - (state.crop.x + state.crop.width)}
            height={state.crop.height}
            fill="rgba(15,23,42,0.55)"
            listening={false}
          />

          {/* The crop rect itself */}
          <Rect
            ref={cropRef}
            x={state.crop.x}
            y={state.crop.y}
            width={state.crop.width}
            height={state.crop.height}
            stroke="#ffffff"
            strokeWidth={2}
            draggable
            dragBoundFunc={(pos) => ({
              x: Math.max(0, Math.min(pos.x, STAGE_WIDTH - state.crop.width)),
              y: Math.max(0, Math.min(pos.y, STAGE_HEIGHT - state.crop.height)),
            })}
            onDragEnd={(e) => {
              onCropChange({
                x: e.target.x(),
                y: e.target.y(),
                width: state.crop.width,
                height: state.crop.height,
              });
            }}
            onTransformEnd={(e) => {
              const node = e.target as Konva.Rect;
              const newWidth = Math.max(40, node.width() * node.scaleX());
              const newHeight = newWidth / (3 / 4); // ratio lock
              node.scaleX(1);
              node.scaleY(1);
              node.width(newWidth);
              node.height(newHeight);
              onCropChange({
                x: node.x(),
                y: node.y(),
                width: newWidth,
                height: newHeight,
              });
            }}
          />

          <Transformer
            ref={transformerRef}
            keepRatio
            rotateEnabled={false}
            enabledAnchors={["top-left", "top-right", "bottom-left", "bottom-right"]}
            anchorFill="#ffffff"
            anchorStroke="#1e293b"
            anchorSize={10}
            borderEnabled={false}
            boundBoxFunc={(_, newBox) => {
              if (newBox.width < 40) return _;
              // ratio lock — width is the source of truth, height follows
              return { ...newBox, height: newBox.width / (3 / 4) };
            }}
          />
        </Layer>
      )}
    </Stage>
  );
}

export { STAGE_WIDTH, STAGE_HEIGHT };
```

- [ ] **Step 2: Build**

Run: `pnpm build`
Expected: compiles cleanly.

- [ ] **Step 3: Commit**

```bash
git add components/agents/photo-editor/photo-canvas.tsx
git commit -m "feat(photo-editor): crop overlay with dark backdrop and 3:4 ratio lock"
```

---

## Task 5: Controls panel (sliders, presets, B&W toggle)

**Files:**
- Create: `components/agents/photo-editor/photo-controls.tsx`

Pure Mantine UI. Takes `{ state, dispatch }`, doesn't know about Konva.

- [ ] **Step 1: Create the controls component**

Create `components/agents/photo-editor/photo-controls.tsx`:

```tsx
"use client";
import { Box, Stack, Text, Slider, SimpleGrid, Switch, UnstyledButton } from "@mantine/core";
import type { Action, EditorState, PresetName, SliderKey } from "./types";
import { PRESETS, PRESET_LABELS } from "./presets";

interface Props {
  state: EditorState;
  dispatch: React.Dispatch<Action>;
}

const SLIDERS: { key: SliderKey; label: string; min: number; max: number }[] = [
  { key: "brightness", label: "Luminosité", min: -100, max: 100 },
  { key: "contrast", label: "Contraste", min: -100, max: 100 },
  { key: "saturation", label: "Saturation", min: -100, max: 100 },
  { key: "hue", label: "Teinte", min: -100, max: 100 },
  { key: "exposure", label: "Exposition", min: -100, max: 100 },
  { key: "sharpness", label: "Netteté", min: 0, max: 100 },
];

export function PhotoControls({ state, dispatch }: Props) {
  return (
    <Stack gap={0}>
      <Box px="md" py="sm" style={{ borderBottom: "1px solid var(--mantine-color-gray-2)" }}>
        <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb="xs" style={{ letterSpacing: "0.08em" }}>
          Presets
        </Text>
        <SimpleGrid cols={2} spacing="xs">
          {(Object.keys(PRESETS) as PresetName[]).map((p) => {
            const active = state.activePreset === p;
            return (
              <UnstyledButton
                key={p}
                onClick={() => dispatch({ type: "applyPreset", preset: p })}
                aria-pressed={active}
                style={{
                  padding: "8px 10px",
                  fontSize: 12,
                  fontWeight: 500,
                  borderRadius: 6,
                  border: `1px solid ${active ? "#0f172a" : "#e2e8f0"}`,
                  background: active ? "#0f172a" : "#fff",
                  color: active ? "#fff" : "#0f172a",
                  textAlign: "center",
                  cursor: "pointer",
                }}
              >
                {PRESET_LABELS[p]}
              </UnstyledButton>
            );
          })}
        </SimpleGrid>
      </Box>

      <Box px="md" py="sm" style={{ borderBottom: "1px solid var(--mantine-color-gray-2)" }}>
        <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb="xs" style={{ letterSpacing: "0.08em" }}>
          Ajustements
        </Text>
        <Stack gap="sm">
          {SLIDERS.map(({ key, label, min, max }) => (
            <Box key={key}>
              <Box style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }} mb={4}>
                <Text size="sm" c="dark.7">{label}</Text>
                <Text size="xs" c="dimmed" ff="monospace" style={{ minWidth: 30, textAlign: "right" }}>
                  {state[key] > 0 ? `+${state[key]}` : state[key]}
                </Text>
              </Box>
              <Slider
                value={state[key] as number}
                min={min}
                max={max}
                onChange={(v) => dispatch({ type: "setSlider", key, value: v })}
                label={null}
                aria-label={`Ajustement de ${label.toLowerCase()}`}
                size="sm"
              />
            </Box>
          ))}
        </Stack>
      </Box>

      <Box px="md" py="sm">
        <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb="xs" style={{ letterSpacing: "0.08em" }}>
          Options
        </Text>
        <Switch
          checked={state.grayscale}
          onChange={() => dispatch({ type: "toggleGrayscale" })}
          label="Noir & blanc"
          size="sm"
        />
      </Box>
    </Stack>
  );
}
```

- [ ] **Step 2: Build**

Run: `pnpm build`
Expected: compiles cleanly.

- [ ] **Step 3: Commit**

```bash
git add components/agents/photo-editor/photo-controls.tsx
git commit -m "feat(photo-editor): right-panel controls (presets, sliders, B&W toggle)"
```

---

## Task 6: Under-canvas toolbar

**Files:**
- Create: `components/agents/photo-editor/photo-toolbar.tsx`

Quick action buttons under the canvas: rotate left, rotate right, mirror, reset.

- [ ] **Step 1: Create the toolbar component**

Create `components/agents/photo-editor/photo-toolbar.tsx`:

```tsx
"use client";
import { Group, Button } from "@mantine/core";
import { IconRotate, IconRotateClockwise, IconFlipHorizontal, IconRefresh } from "@tabler/icons-react";
import type { Action } from "./types";

interface Props {
  dispatch: React.Dispatch<Action>;
  mirrorActive: boolean;
}

export function PhotoToolbar({ dispatch, mirrorActive }: Props) {
  return (
    <Group gap="xs" justify="space-between" mt="md" style={{ width: "100%" }}>
      <Group gap="xs">
        <Button
          size="xs"
          variant="default"
          leftSection={<IconRotate size={14} />}
          onClick={() => dispatch({ type: "rotate", dir: "left" })}
        >
          90° gauche
        </Button>
        <Button
          size="xs"
          variant="default"
          leftSection={<IconRotateClockwise size={14} />}
          onClick={() => dispatch({ type: "rotate", dir: "right" })}
        >
          90° droite
        </Button>
        <Button
          size="xs"
          variant={mirrorActive ? "filled" : "default"}
          color={mirrorActive ? "dark" : undefined}
          leftSection={<IconFlipHorizontal size={14} />}
          onClick={() => dispatch({ type: "toggleMirror" })}
        >
          Miroir
        </Button>
      </Group>
      <Button
        size="xs"
        variant="subtle"
        color="red"
        leftSection={<IconRefresh size={14} />}
        onClick={() => dispatch({ type: "reset" })}
      >
        Reset
      </Button>
    </Group>
  );
}
```

- [ ] **Step 2: Build**

Run: `pnpm build`
Expected: compiles cleanly.

- [ ] **Step 3: Commit**

```bash
git add components/agents/photo-editor/photo-toolbar.tsx
git commit -m "feat(photo-editor): under-canvas toolbar (rotate, mirror, reset)"
```

---

## Task 7: Modal orchestrator

**Files:**
- Create: `components/agents/photo-editor/photo-editor-modal.tsx`

Wires everything together. Handles source loading (`File` → object URL, or remote URL → fetch → object URL), error states, and the save flow.

- [ ] **Step 1: Create the modal**

Create `components/agents/photo-editor/photo-editor-modal.tsx`:

```tsx
"use client";
import { useEffect, useRef, useState } from "react";
import { Modal, Grid, Box, Button, Group, Loader, Alert } from "@mantine/core";
import { IconAlertCircle } from "@tabler/icons-react";
import { notifications } from "@mantine/notifications";
import Konva from "konva";
import type { CropRect } from "./types";
import { usePhotoEditorState } from "./use-photo-editor-state";
import { PhotoCanvas } from "./photo-canvas";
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

  const handleCropChange = (rect: CropRect) => dispatch({ type: "setCrop", rect });
  const handleImageLoaded = (w: number, h: number) =>
    dispatch({ type: "initCrop", stageWidth: w, stageHeight: h });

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

      <Grid gutter="md">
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
              <Box style={{ width: 540, height: 540, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Loader />
              </Box>
            )}
            <PhotoToolbar dispatch={dispatch} mirrorActive={state.mirror} />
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
        <Button onClick={handleSave} loading={saving} disabled={!imgUrl || state.crop.width <= 0}>
          Enregistrer la photo
        </Button>
      </Group>
    </Modal>
  );
}
```

- [ ] **Step 2: Build**

Run: `pnpm build`
Expected: compiles cleanly.

- [ ] **Step 3: Commit**

```bash
git add components/agents/photo-editor/photo-editor-modal.tsx
git commit -m "feat(photo-editor): modal orchestrator (source loading, save flow)"
```

---

## Task 8: Integrate with the agent form (PhotoUpload)

**Files:**
- Modify: `components/agents/photo-upload.tsx`

Defer the upload: when the user picks a file, open the editor instead of uploading immediately. Also add an "Éditer la photo actuelle" button when a photo already exists.

- [ ] **Step 1: Update PhotoUpload**

Replace the contents of `components/agents/photo-upload.tsx` entirely with:

```tsx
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
```

- [ ] **Step 2: Build**

Run: `pnpm build`
Expected: compiles cleanly.

- [ ] **Step 3: Commit**

```bash
git add components/agents/photo-upload.tsx
git commit -m "feat(photo-editor): open editor before upload in agent form"
```

---

## Task 9: Integrate with the dossier hero (clickable photo)

**Files:**
- Modify: `components/agents/detail/dossier-hero.tsx`
- Modify: `components/agents/detail/dossier.module.css` (append hover overlay styles)

Make the photo clickable from the dossier. Hover shows an "Éditer la photo" overlay so it's discoverable.

- [ ] **Step 1: Append hover overlay styles to the dossier CSS module**

Append to `components/agents/detail/dossier.module.css`:

```css
.photoEditTrigger {
  cursor: pointer;
  position: relative;
}

.photoEditTrigger::after {
  content: "Éditer la photo";
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(15, 23, 42, 0.55);
  color: #fff;
  font-family: var(--mono);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  opacity: 0;
  transition: opacity 150ms ease;
  pointer-events: none;
}

.photoEditTrigger:hover::after,
.photoEditTrigger:focus-visible::after {
  opacity: 1;
}
```

- [ ] **Step 2: Update dossier-hero.tsx to open the editor on click**

Read the current `components/agents/detail/dossier-hero.tsx`. Find the section that renders the photo card:

```tsx
        <div>
          <div className={styles.photoCard}>
            <div className={styles.photoFrame}>
              {photoSrc ? (
                <img src={photoSrc} alt={`${agent.nom} ${agent.prenom}`} />
              ) : (
                <span>{initials(agent.nom, agent.prenom)}</span>
              )}
            </div>
            <div className={styles.photoCaption}>— ID PHOTO —</div>
          </div>
        </div>
```

Replace it with a clickable wrapper that opens the editor. Also import `useState`, `useQueryClient`, and `PhotoEditorModal` at the top of the file.

**Specifically, change the imports section** at the top of `dossier-hero.tsx`. After the existing imports, add:

```tsx
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PhotoEditorModal } from "@/components/agents/photo-editor/photo-editor-modal";
```

**Add inside the `DossierHero` function**, just after the existing `const photoSrc = ...; const dossierNum = ...; const filedOn = ...;` lines, add:

```tsx
  const [editorOpen, setEditorOpen] = useState(false);
  const queryClient = useQueryClient();

  const handlePhotoSaved = () => {
    queryClient.invalidateQueries({ queryKey: ["agent", agent.id] });
    queryClient.invalidateQueries({ queryKey: ["agents"] });
  };
```

**Replace the photo card JSX** with this version that adds the `.photoEditTrigger` class + click/keyboard handlers + a11y attributes to the existing `.photoCard` div:

```tsx
        <div>
          <div
            className={`${styles.photoCard} ${styles.photoEditTrigger}`}
            onClick={() => setEditorOpen(true)}
            role="button"
            tabIndex={0}
            aria-label="Éditer la photo de l'agent"
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setEditorOpen(true);
              }
            }}
          >
            <div className={styles.photoFrame}>
              {photoSrc ? (
                <img src={photoSrc} alt={`${agent.nom} ${agent.prenom}`} />
              ) : (
                <span>{initials(agent.nom, agent.prenom)}</span>
              )}
            </div>
            <div className={styles.photoCaption}>— ID PHOTO —</div>
          </div>
        </div>
```

**Add the modal at the end of the returned fragment**, right before the closing `</>`:

```tsx
        {editorOpen && (
          <PhotoEditorModal
            opened={editorOpen}
            onClose={() => setEditorOpen(false)}
            source={agentsApi.photoUrl(agent.matricule)}
            matricule={agent.matricule}
            onSaved={handlePhotoSaved}
          />
        )}
```

- [ ] **Step 3: Build**

Run: `pnpm build`
Expected: compiles cleanly.

- [ ] **Step 4: Commit**

```bash
git add components/agents/detail/dossier-hero.tsx components/agents/detail/dossier.module.css
git commit -m "feat(photo-editor): clickable photo + hover overlay on dossier hero"
```

---

## Task 10: Final visual QA

This is a manual checklist the user runs in the browser. Open the app, exercise each scenario.

- [ ] **Step 1: Start dev server** (the user does this)

Run: `pnpm dev`

- [ ] **Step 2: Verify acceptance criteria from the spec**

For uploading a brand new photo via the agent form:
- [ ] Pick a JPG/PNG in the FileButton → editor opens with the picked image visible
- [ ] All 6 sliders update the preview in real time (under ~50 ms latency)
- [ ] Clicking each of the 4 presets updates the sliders + B&W toggle visually + highlights the preset button
- [ ] Touching any slider after a preset deselects the preset button
- [ ] The crop rect can be dragged inside the stage, and resized via corner handles, always staying 3:4
- [ ] Rotation 90° left/right transforms the image and resets the crop to a centered 3:4
- [ ] Mirror toggles the horizontal flip
- [ ] Reset returns everything to defaults
- [ ] Save → green notification → modal closes → preview avatar in the form updates with the new image
- [ ] The saved file is a JPEG that's exactly 600×800 px (verify by downloading it from `/api/photos/{matricule}` and checking dimensions)

For editing an existing photo from the dossier:
- [ ] Hover the photo card → "Éditer la photo" overlay appears
- [ ] Click → modal opens with the current photo preloaded
- [ ] Save → dossier hero photo refreshes (cache-busted)

Error handling:
- [ ] If the photo URL is unreachable (e.g., server down), an Alert appears in the modal and Cancel still works

- [ ] **Step 3: Commit any tweaks discovered**

If the QA pass surfaces issues, fix them with focused `fix(photo-editor): ...` commits.

---

## Notes for the implementer

- **Konva filters require `node.cache()` to take effect.** That's why every change to a filter parameter is followed by a re-cache. Without it, slider changes won't visibly update the rendered image.
- **Cache the image node, not the layer or stage.** Caching the layer would invalidate the crop overlay performance.
- **`stage.toCanvas({ x, y, width, height })` exports the region in stage coordinates** — that's exactly what we store in `state.crop`. No need to translate.
- **The dossier hero photo is now a `<div role="button">` rather than a plain div.** This means keyboard users (Enter/Space) can also open the editor, satisfying the same a11y pattern used elsewhere in this codebase.
- **No new dependencies are required.** `konva`, `react-konva`, `use-image`, `@tabler/icons-react`, `@tanstack/react-query`, and Mantine are already in the project.
- **No tests are written** because the project has no test framework. Verification is `pnpm build` + manual visual check, consistent with the previous dossier work.
