"use client";

import React, { useRef, useEffect, useState } from "react";
import { Stage, Layer, Rect, Line as KonvaLine, Transformer } from "react-konva";
import useImage from "use-image";
import type Konva from "konva";
import type { PageDoc, ElementDoc } from "@/types/template-editor";
import { mmToPx } from "@/lib/template-editor/coords";
import { templatesApi } from "@/lib/api/templates";
import { RenderElement } from "@/lib/template-editor/render-element";
import { snapMm } from "@/lib/template-editor/snap";

/* ── Props ── */

interface EditorCanvasProps {
  page: PageDoc;
  pxPerMm: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdateElement: (id: string, patch: Partial<ElementDoc>) => void;
  /** Snap-to-grid options */
  snapEnabled?: boolean;
  gridStepMm?: number;
  gridVisible?: boolean;
}

/* ── Guide lines state ── */

interface Guides {
  v: number[]; // x positions in px
  h: number[]; // y positions in px
}

const EMPTY_GUIDES: Guides = { v: [], h: [] };

/* ── Background ── */

function BackgroundImage({
  url,
  width,
  height,
}: {
  url: string;
  width: number;
  height: number;
}) {
  const [img] = useImage(url, "anonymous");
  if (!img) return <Rect width={width} height={height} fill="#e2e8f0" />;
  const { Image: KonvaImage } = require("react-konva");
  return <KonvaImage image={img} width={width} height={height} />;
}

/* ── Grid overlay ── */

function GridOverlay({
  stageWidth,
  stageHeight,
  stepPx,
  gridStepMm,
}: {
  stageWidth: number;
  stageHeight: number;
  stepPx: number;
  gridStepMm: number;
}) {
  const lines: React.ReactNode[] = [];

  // Determine major line interval (every 5 or 10 grid steps)
  const majorEvery = gridStepMm >= 1 ? 5 : 10;

  let vIndex = 0;
  for (let x = stepPx; x < stageWidth; x += stepPx) {
    vIndex++;
    const isMajor = vIndex % majorEvery === 0;
    lines.push(
      <KonvaLine
        key={`v-${x}`}
        points={[x, 0, x, stageHeight]}
        stroke={isMajor ? "rgba(15, 23, 42, 0.18)" : "rgba(15, 23, 42, 0.08)"}
        strokeWidth={isMajor ? 0.75 : 0.5}
        listening={false}
      />
    );
  }

  let hIndex = 0;
  for (let y = stepPx; y < stageHeight; y += stepPx) {
    hIndex++;
    const isMajor = hIndex % majorEvery === 0;
    lines.push(
      <KonvaLine
        key={`h-${y}`}
        points={[0, y, stageWidth, y]}
        stroke={isMajor ? "rgba(15, 23, 42, 0.18)" : "rgba(15, 23, 42, 0.08)"}
        strokeWidth={isMajor ? 0.75 : 0.5}
        listening={false}
      />
    );
  }

  return <Layer listening={false}>{lines}</Layer>;
}

/* ── Transformer anchors by element type ── */

function anchorsForType(type: ElementDoc["type"]): string[] {
  if (type === "text")
    return [
      "top-left",
      "top-right",
      "bottom-left",
      "bottom-right",
      "middle-left",
      "middle-right",
    ];
  if (type === "line") return ["middle-left", "middle-right"];
  return [
    "top-left",
    "top-center",
    "top-right",
    "middle-right",
    "bottom-right",
    "bottom-center",
    "bottom-left",
    "middle-left",
  ];
}

/* ── Alignment guide computation ── */

const GUIDE_TOLERANCE_PX = 4; // ~0.5–0.7mm at pxPerMm=6

function computeGuides(
  dragged: ElementDoc,
  others: ElementDoc[],
  pageWidthMm: number,
  pageHeightMm: number,
  pxPerMm: number
): Guides {
  const vGuides = new Set<number>();
  const hGuides = new Set<number>();

  const dLeft = mmToPx(dragged.x, pxPerMm);
  const dRight = mmToPx(dragged.x + dragged.w, pxPerMm);
  const dCenterX = mmToPx(dragged.x + dragged.w / 2, pxPerMm);
  const dTop = mmToPx(dragged.y, pxPerMm);
  const dBottom = mmToPx(dragged.y + dragged.h, pxPerMm);
  const dCenterY = mmToPx(dragged.y + dragged.h / 2, pxPerMm);

  const pageW = mmToPx(pageWidthMm, pxPerMm);
  const pageH = mmToPx(pageHeightMm, pxPerMm);
  const pageCenterX = pageW / 2;
  const pageCenterY = pageH / 2;

  // Page edge + center targets (vertical / x-axis)
  const vTargets = [0, pageCenterX, pageW];
  for (const o of vTargets) {
    for (const d of [dLeft, dRight, dCenterX]) {
      if (Math.abs(d - o) <= GUIDE_TOLERANCE_PX) vGuides.add(o);
    }
  }

  // Page edge + center targets (horizontal / y-axis)
  const hTargets = [0, pageCenterY, pageH];
  for (const o of hTargets) {
    for (const d of [dTop, dBottom, dCenterY]) {
      if (Math.abs(d - o) <= GUIDE_TOLERANCE_PX) hGuides.add(o);
    }
  }

  // Other elements
  for (const other of others) {
    if (other.id === dragged.id) continue;

    const oLeft = mmToPx(other.x, pxPerMm);
    const oRight = mmToPx(other.x + other.w, pxPerMm);
    const oCenterX = mmToPx(other.x + other.w / 2, pxPerMm);
    const oTop = mmToPx(other.y, pxPerMm);
    const oBottom = mmToPx(other.y + other.h, pxPerMm);
    const oCenterY = mmToPx(other.y + other.h / 2, pxPerMm);

    // Vertical (x-axis) guides
    for (const d of [dLeft, dRight, dCenterX]) {
      for (const o of [oLeft, oRight, oCenterX]) {
        if (Math.abs(d - o) <= GUIDE_TOLERANCE_PX) vGuides.add(o);
      }
    }
    // Horizontal (y-axis) guides
    for (const d of [dTop, dBottom, dCenterY]) {
      for (const o of [oTop, oBottom, oCenterY]) {
        if (Math.abs(d - o) <= GUIDE_TOLERANCE_PX) hGuides.add(o);
      }
    }
  }

  return { v: Array.from(vGuides), h: Array.from(hGuides) };
}

/* ── Main canvas component ── */

export function EditorCanvas({
  page,
  pxPerMm,
  selectedId,
  onSelect,
  onUpdateElement,
  snapEnabled = false,
  gridStepMm = 1,
  gridVisible = false,
}: EditorCanvasProps) {
  const stageRef = useRef<Konva.Stage | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const [guides, setGuides] = useState<Guides>(EMPTY_GUIDES);

  const stageWidth = mmToPx(page.widthMm, pxPerMm);
  const stageHeight = mmToPx(page.heightMm, pxPerMm);
  const gridStepPx = mmToPx(gridStepMm, pxPerMm);

  /* Attach / detach transformer when selection changes */
  useEffect(() => {
    const tr = transformerRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;

    if (selectedId) {
      const node = stage.findOne<Konva.Node>(`#${selectedId}`);
      if (node) {
        const el = page.elements.find((e) => e.id === selectedId);
        // Don't attach transformer to locked elements
        if (el?.locked) {
          tr.nodes([]);
        } else {
          tr.nodes([node]);
          if (el) {
            tr.enabledAnchors(anchorsForType(el.type));
          }
        }
        tr.getLayer()?.batchDraw();
      } else {
        tr.nodes([]);
        tr.getLayer()?.batchDraw();
      }
    } else {
      tr.nodes([]);
      tr.getLayer()?.batchDraw();
    }
  }, [selectedId, page.elements]);

  /* Click on empty stage area → deselect */
  function handleStageMouseDown(e: Konva.KonvaEventObject<MouseEvent>) {
    if (e.target === e.target.getStage()) {
      onSelect(null);
    }
  }

  const sortedElements = [...page.elements].sort(
    (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)
  );

  /* Build per-element callbacks */
  function makeElementHandlers(el: ElementDoc) {
    return {
      onSelect: () => onSelect(el.id),

      onDragMove: (e: Konva.KonvaEventObject<DragEvent>) => {
        // Compute live alignment guides
        const node = e.target;
        const xMm = node.x() / pxPerMm;
        const yMm = node.y() / pxPerMm;
        const liveEl: ElementDoc = { ...el, x: xMm, y: yMm };
        const newGuides = computeGuides(liveEl, page.elements, page.widthMm, page.heightMm, pxPerMm);
        setGuides(newGuides);
      },

      onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => {
        setGuides(EMPTY_GUIDES);
        const node = e.target;
        let xMm = node.x() / pxPerMm;
        let yMm = node.y() / pxPerMm;
        if (snapEnabled) {
          xMm = snapMm(xMm, gridStepMm);
          yMm = snapMm(yMm, gridStepMm);
          // Sync node position to snapped value
          node.x(mmToPx(xMm, pxPerMm));
          node.y(mmToPx(yMm, pxPerMm));
        }
        onUpdateElement(el.id, { x: xMm, y: yMm });
      },

      onTransformEnd: (e: Konva.KonvaEventObject<Event>) => {
        const node = e.target;
        const scaleX = node.scaleX();
        const scaleY = node.scaleY();
        // Commit scaled dimensions; reset scale to 1 on the node
        let newW = (node.width() * scaleX) / pxPerMm;
        let newH = (node.height() * scaleY) / pxPerMm;
        let xMm = node.x() / pxPerMm;
        let yMm = node.y() / pxPerMm;
        if (snapEnabled) {
          newW = snapMm(newW, gridStepMm);
          newH = snapMm(newH, gridStepMm);
          xMm = snapMm(xMm, gridStepMm);
          yMm = snapMm(yMm, gridStepMm);
        }
        node.scaleX(1);
        node.scaleY(1);
        const patch: Partial<ElementDoc> = {
          x: xMm,
          y: yMm,
          w: newW,
          rotation: node.rotation(),
        };
        // Don't update height for lines (h is always 0)
        if (el.type !== "line") {
          patch.h = newH;
        }
        onUpdateElement(el.id, patch);
      },
    };
  }

  return (
    <Stage
      ref={stageRef}
      width={stageWidth}
      height={stageHeight}
      onMouseDown={handleStageMouseDown}
    >
      {/* Layer 1: background */}
      <Layer listening={false}>
        {page.backgroundAsset ? (
          <BackgroundImage
            url={templatesApi.assetUrl(page.backgroundAsset)}
            width={stageWidth}
            height={stageHeight}
          />
        ) : (
          <Rect
            width={stageWidth}
            height={stageHeight}
            fill={page.backgroundColor ?? "#ffffff"}
          />
        )}
      </Layer>

      {/* Layer 2: grid overlay (when gridVisible is true) */}
      {gridVisible && gridStepPx > 1 && (
        <GridOverlay
          stageWidth={stageWidth}
          stageHeight={stageHeight}
          stepPx={gridStepPx}
          gridStepMm={gridStepMm}
        />
      )}

      {/* Layer 3: interactive elements + transformer */}
      <Layer>
        {sortedElements.map((el) => {
          const handlers = makeElementHandlers(el);
          return (
            <RenderElement
              key={el.id}
              el={el}
              pxPerMm={pxPerMm}
              draggable={!el.locked}
              isSelected={el.id === selectedId}
              onSelect={handlers.onSelect}
              onDragMove={handlers.onDragMove}
              onDragEnd={handlers.onDragEnd}
              onTransformEnd={handlers.onTransformEnd}
              pageWidth={stageWidth}
              pageHeight={stageHeight}
            />
          );
        })}
        <Transformer
          ref={transformerRef}
          rotateEnabled={true}
          borderStroke="#3b82f6"
          borderStrokeWidth={1.5}
          anchorStroke="#3b82f6"
          anchorFill="#ffffff"
          anchorSize={8}
          anchorCornerRadius={2}
        />
      </Layer>

      {/* Layer 4: alignment guides (top, non-interactive) */}
      {(guides.v.length > 0 || guides.h.length > 0) && (
        <Layer listening={false}>
          {guides.v.map((x, i) => (
            <KonvaLine
              key={`guide-v-${i}`}
              points={[x, 0, x, stageHeight]}
              stroke="#3b82f6"
              strokeWidth={1}
              dash={[3, 3]}
              listening={false}
            />
          ))}
          {guides.h.map((y, i) => (
            <KonvaLine
              key={`guide-h-${i}`}
              points={[0, y, stageWidth, y]}
              stroke="#3b82f6"
              strokeWidth={1}
              dash={[3, 3]}
              listening={false}
            />
          ))}
        </Layer>
      )}
    </Stage>
  );
}
