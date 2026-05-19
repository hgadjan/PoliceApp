"use client";

import React, { useRef, useEffect, useState } from "react";
import { Stage, Layer, Rect, Line as KonvaLine, Transformer, Text as KonvaText } from "react-konva";
import useImage from "use-image";
import type Konva from "konva";
import type { PageDoc, ElementDoc } from "@/types/template-editor";
import { mmToPx } from "@/lib/template-editor/coords";
import { templatesApi } from "@/lib/api/templates";
import { RenderElement } from "@/lib/template-editor/render-element";
import { snapMm } from "@/lib/template-editor/snap";

/* ── Props ── */

/** A persistent ruler guide (editor-session only, not saved to the doc). */
export interface Guide {
  id: string;
  axis: "h" | "v";      // h = horizontal line at positionMm Y; v = vertical line at positionMm X
  positionMm: number;
}

interface EditorCanvasProps {
  page: PageDoc;
  pxPerMm: number;
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  onUpdateElement: (id: string, patch: Partial<ElementDoc>) => void;
  /** Snap-to-grid options */
  snapEnabled?: boolean;
  gridStepMm?: number;
  gridVisible?: boolean;
  /** When non-null, preview mode: substitute vars in text / show real photo */
  previewVars?: Record<string, string> | null;
  /** When true, elements are not draggable/transformable */
  previewMode?: boolean;
  /** Persistent ruler guides (editor-session only) */
  guides?: Guide[];
  onGuidesChange?: (guides: Guide[]) => void;
  /** When true, render bleed area + crop marks; disable editing */
  printMode?: boolean;
}

/* ── Guide lines state ── */

interface Guides {
  v: number[]; // x positions in px
  h: number[]; // y positions in px
}

const EMPTY_GUIDES: Guides = { v: [], h: [] };

/* ── Box-select state ── */

interface BoxSelect {
  active: boolean;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  additive: boolean; // shift held
}

const EMPTY_BOX: BoxSelect = { active: false, startX: 0, startY: 0, endX: 0, endY: 0, additive: false };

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

/* ── Snap-to-guides helper ── */

const SNAP_PX = 6; // tolerance in pixels

interface SnapResult {
  xPx: number;
  yPx: number;
  activeGuideIds: string[]; // guides that caused a snap (for highlighting)
}

/**
 * Try to snap element position to the nearest persistent guide.
 * Returns snapped px coords and the set of active guide ids.
 * elementSize is { w, h } in px.
 */
function snapToGuides(
  xPx: number,
  yPx: number,
  elementW: number,
  elementH: number,
  guides: Guide[],
  pxPerMm: number
): SnapResult {
  let snappedX = xPx;
  let snappedY = yPx;
  const activeGuideIds: string[] = [];

  let bestDX = SNAP_PX + 1;
  let bestDY = SNAP_PX + 1;

  for (const g of guides) {
    const gPx = g.positionMm * pxPerMm;
    if (g.axis === "v") {
      // Vertical guide — snap left/center/right of element to guide X
      for (const offset of [0, elementW / 2, elementW]) {
        const d = Math.abs((xPx + offset) - gPx);
        if (d < SNAP_PX && d < bestDX) {
          bestDX = d;
          snappedX = gPx - offset;
          activeGuideIds.push(g.id);
        }
      }
    } else {
      // Horizontal guide — snap top/center/bottom of element to guide Y
      for (const offset of [0, elementH / 2, elementH]) {
        const d = Math.abs((yPx + offset) - gPx);
        if (d < SNAP_PX && d < bestDY) {
          bestDY = d;
          snappedY = gPx - offset;
          activeGuideIds.push(g.id);
        }
      }
    }
  }

  return { xPx: snappedX, yPx: snappedY, activeGuideIds };
}

/* ── Print mode constants ── */

const BLEED_MM = 3;
const CROP_GAP_MM = 1; // gap between crop mark and page edge (mm)

/* ── Main canvas component ── */

export function EditorCanvas({
  page,
  pxPerMm,
  selectedIds,
  onSelect,
  onUpdateElement,
  snapEnabled = false,
  gridStepMm = 1,
  gridVisible = false,
  previewVars = null,
  previewMode = false,
  guides = [],
  onGuidesChange,
  printMode = false,
}: EditorCanvasProps) {
  const stageRef = useRef<Konva.Stage | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const [alignmentGuides, setAlignmentGuides] = useState<Guides>(EMPTY_GUIDES);
  const [box, setBox] = useState<BoxSelect>(EMPTY_BOX);
  // Guides currently highlighted because an element is snapping to them
  const [activeGuideIds, setActiveGuideIds] = useState<string[]>([]);

  const stageWidth = mmToPx(page.widthMm, pxPerMm);
  const stageHeight = mmToPx(page.heightMm, pxPerMm);
  const gridStepPx = mmToPx(gridStepMm, pxPerMm);

  // Print mode — bleed dimensions
  const bleedPx = printMode ? mmToPx(BLEED_MM, pxPerMm) : 0;
  const printStageWidth = stageWidth + bleedPx * 2;
  const printStageHeight = stageHeight + bleedPx * 2;
  const cropGapPx = mmToPx(CROP_GAP_MM, pxPerMm);
  const cropStrokeWidth = mmToPx(0.25, pxPerMm);

  /* Attach / detach transformer when selection changes */
  useEffect(() => {
    const tr = transformerRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;

    if (selectedIds.length === 0) {
      tr.nodes([]);
      tr.getLayer()?.batchDraw();
      return;
    }

    if (selectedIds.length === 1) {
      const id = selectedIds[0];
      const node = stage.findOne<Konva.Node>(`#${id}`);
      if (node) {
        const el = page.elements.find((e) => e.id === id);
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
      return;
    }

    // Multi-select: attach all non-locked nodes
    const nodes: Konva.Node[] = [];
    for (const id of selectedIds) {
      const el = page.elements.find((e) => e.id === id);
      if (el?.locked) continue;
      const node = stage.findOne<Konva.Node>(`#${id}`);
      if (node) nodes.push(node);
    }
    // For multi-select allow all anchors
    tr.enabledAnchors([
      "top-left", "top-center", "top-right",
      "middle-right", "bottom-right", "bottom-center",
      "bottom-left", "middle-left",
    ]);
    tr.nodes(nodes);
    tr.getLayer()?.batchDraw();
  }, [selectedIds, page.elements]);

  /* ── Stage mouse events for box-select ── */

  function handleStageMouseDown(e: Konva.KonvaEventObject<MouseEvent>) {
    const isStage = e.target === e.target.getStage();
    if (!isStage) return; // element was clicked, handled by element's onClick

    const stage = stageRef.current;
    if (!stage) return;
    const pos = stage.getPointerPosition();
    if (!pos) return;

    // Start box select
    setBox({
      active: true,
      startX: pos.x,
      startY: pos.y,
      endX: pos.x,
      endY: pos.y,
      additive: e.evt.shiftKey,
    });
  }

  function handleStageMouseMove(e: Konva.KonvaEventObject<MouseEvent>) {
    if (!box.active) return;
    const stage = stageRef.current;
    if (!stage) return;
    const pos = stage.getPointerPosition();
    if (!pos) return;
    setBox((prev) => ({ ...prev, endX: pos.x, endY: pos.y }));
  }

  function handleStageMouseUp(e: Konva.KonvaEventObject<MouseEvent>) {
    if (!box.active) {
      // If click on empty stage with no box drag → clear selection
      if (e.target === e.target.getStage()) {
        onSelect([]);
      }
      return;
    }

    const { startX, startY, endX, endY, additive } = box;
    setBox(EMPTY_BOX);

    // If box is tiny (user just clicked on empty area), clear selection
    const minBoxPx = 4;
    if (Math.abs(endX - startX) < minBoxPx && Math.abs(endY - startY) < minBoxPx) {
      if (!additive) onSelect([]);
      return;
    }

    // Compute box bounds in mm
    const boxX1 = Math.min(startX, endX) / pxPerMm;
    const boxY1 = Math.min(startY, endY) / pxPerMm;
    const boxX2 = Math.max(startX, endX) / pxPerMm;
    const boxY2 = Math.max(startY, endY) / pxPerMm;

    const intersected = page.elements
      .filter((el) => el.visible !== false)
      .filter((el) => {
        // Simple AABB intersection (ignoring rotation for simplicity)
        const elX2 = el.x + el.w;
        const elY2 = el.y + el.h;
        return el.x < boxX2 && elX2 > boxX1 && el.y < boxY2 && elY2 > boxY1;
      })
      .map((el) => el.id);

    if (additive) {
      const merged = Array.from(new Set([...selectedIds, ...intersected]));
      onSelect(merged);
    } else {
      onSelect(intersected);
    }
  }

  const sortedElements = [...page.elements].sort(
    (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)
  );

  /* Build per-element callbacks */
  function makeElementHandlers(el: ElementDoc) {
    return {
      onSelect: (shiftKey: boolean) => {
        if (shiftKey) {
          // Toggle
          if (selectedIds.includes(el.id)) {
            onSelect(selectedIds.filter((x) => x !== el.id));
          } else {
            onSelect([...selectedIds, el.id]);
          }
        } else {
          // If already in selection (multi), keep multi (don't reduce to 1)
          if (selectedIds.includes(el.id) && selectedIds.length > 1) {
            // keep as is — user may want to drag the group
            return;
          }
          onSelect([el.id]);
        }
      },

      onDragMove: (e: Konva.KonvaEventObject<DragEvent>) => {
        // Compute live alignment guides (only for single-selection)
        if (selectedIds.length !== 1) return;
        const node = e.target;
        const xMm = node.x() / pxPerMm;
        const yMm = node.y() / pxPerMm;
        const liveEl: ElementDoc = { ...el, x: xMm, y: yMm };
        const newGuides = computeGuides(liveEl, page.elements, page.widthMm, page.heightMm, pxPerMm);
        setAlignmentGuides(newGuides);

        // Highlight persistent guides that are within snap tolerance
        if (snapEnabled && guides.length > 0) {
          const elWpx = mmToPx(el.w, pxPerMm);
          const elHpx = mmToPx(el.h, pxPerMm);
          const snapResult = snapToGuides(node.x(), node.y(), elWpx, elHpx, guides, pxPerMm);
          setActiveGuideIds(snapResult.activeGuideIds);
        } else {
          setActiveGuideIds([]);
        }
      },

      onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => {
        setAlignmentGuides(EMPTY_GUIDES);
        setActiveGuideIds([]);
        const node = e.target;
        let xPx = node.x();
        let yPx = node.y();

        if (snapEnabled) {
          // Snap-to-guides takes precedence over snap-to-grid
          if (guides.length > 0) {
            const elWpx = mmToPx(el.w, pxPerMm);
            const elHpx = mmToPx(el.h, pxPerMm);
            const snapResult = snapToGuides(xPx, yPx, elWpx, elHpx, guides, pxPerMm);
            const snappedToGuide =
              snapResult.xPx !== xPx || snapResult.yPx !== yPx;
            if (snappedToGuide) {
              xPx = snapResult.xPx;
              yPx = snapResult.yPx;
            } else {
              // Fall back to grid snap
              xPx = mmToPx(snapMm(xPx / pxPerMm, gridStepMm), pxPerMm);
              yPx = mmToPx(snapMm(yPx / pxPerMm, gridStepMm), pxPerMm);
            }
          } else {
            xPx = mmToPx(snapMm(xPx / pxPerMm, gridStepMm), pxPerMm);
            yPx = mmToPx(snapMm(yPx / pxPerMm, gridStepMm), pxPerMm);
          }
          node.x(xPx);
          node.y(yPx);
        }

        onUpdateElement(el.id, { x: xPx / pxPerMm, y: yPx / pxPerMm });
      },

      onTransformEnd: (e: Konva.KonvaEventObject<Event>) => {
        const node = e.target;
        const scaleX = node.scaleX();
        const scaleY = node.scaleY();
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
        if (el.type !== "line") {
          patch.h = newH;
        }
        onUpdateElement(el.id, patch);
      },
    };
  }

  // Compute box-select rectangle
  const boxRect = box.active
    ? {
        x: Math.min(box.startX, box.endX),
        y: Math.min(box.startY, box.endY),
        width: Math.abs(box.endX - box.startX),
        height: Math.abs(box.endY - box.startY),
      }
    : null;

  // In print mode the stage is larger (bleed on all sides) and interactions are disabled
  const isInteractive = !previewMode && !printMode;

  return (
    <Stage
      ref={stageRef}
      width={printMode ? printStageWidth : stageWidth}
      height={printMode ? printStageHeight : stageHeight}
      onMouseDown={isInteractive ? handleStageMouseDown : undefined}
      onMouseMove={isInteractive ? handleStageMouseMove : undefined}
      onMouseUp={isInteractive ? handleStageMouseUp : undefined}
    >
      {/* ── Print mode: bleed background (extends past page edge) ── */}
      {printMode && (
        <Layer listening={false}>
          {page.backgroundAsset ? (
            <BackgroundImage
              url={templatesApi.assetUrl(page.backgroundAsset)}
              width={printStageWidth}
              height={printStageHeight}
            />
          ) : (
            <Rect
              width={printStageWidth}
              height={printStageHeight}
              fill={page.backgroundColor ?? "#ffffff"}
            />
          )}
        </Layer>
      )}

      {/* Layer 1: background (normal mode) */}
      {!printMode && (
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
      )}

      {/* Layer 2: grid overlay (when gridVisible is true, edit mode only) */}
      {gridVisible && gridStepPx > 1 && !printMode && (
        <GridOverlay
          stageWidth={stageWidth}
          stageHeight={stageHeight}
          stepPx={gridStepPx}
          gridStepMm={gridStepMm}
        />
      )}

      {/* Layer 3: interactive elements + transformer */}
      <Layer
        x={printMode ? bleedPx : 0}
        y={printMode ? bleedPx : 0}
      >
        {sortedElements.map((el) => {
          const handlers = makeElementHandlers(el);
          return (
            <RenderElement
              key={el.id}
              el={el}
              pxPerMm={pxPerMm}
              draggable={!el.locked && isInteractive}
              isSelected={selectedIds.includes(el.id)}
              onSelect={handlers.onSelect}
              onDragMove={handlers.onDragMove}
              onDragEnd={handlers.onDragEnd}
              onTransformEnd={handlers.onTransformEnd}
              pageWidth={stageWidth}
              pageHeight={stageHeight}
              previewVars={previewVars}
            />
          );
        })}
        {!printMode && (
          <Transformer
            ref={transformerRef}
            rotateEnabled={!previewMode}
            borderStroke="#3b82f6"
            borderStrokeWidth={1.5}
            anchorStroke="#3b82f6"
            anchorFill="#ffffff"
            anchorSize={8}
            anchorCornerRadius={2}
          />
        )}
      </Layer>

      {/* Layer 4: alignment guides (top, non-interactive) */}
      {!printMode && (alignmentGuides.v.length > 0 || alignmentGuides.h.length > 0) && (
        <Layer listening={false}>
          {alignmentGuides.v.map((x, i) => (
            <KonvaLine
              key={`guide-v-${i}`}
              points={[x, 0, x, stageHeight]}
              stroke="#3b82f6"
              strokeWidth={1}
              dash={[3, 3]}
              listening={false}
            />
          ))}
          {alignmentGuides.h.map((y, i) => (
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

      {/* Layer 5: persistent ruler guides — draggable, cyan (edit mode only) */}
      {guides.length > 0 && !printMode && (
        <Layer>
          {guides.map((g) => {
            const posPx = g.positionMm * pxPerMm;
            const isH = g.axis === "h";
            const isActive = activeGuideIds.includes(g.id);
            return (
              <KonvaLine
                key={g.id}
                points={
                  isH
                    ? [0, posPx, stageWidth, posPx]
                    : [posPx, 0, posPx, stageHeight]
                }
                stroke={isActive ? "#00e5ff" : "#06b6d4"}
                strokeWidth={isActive ? 2 : 1}
                dash={[4, 4]}
                hitStrokeWidth={10}
                draggable
                dragBoundFunc={(pos) => {
                  // Lock axis: only move along the perpendicular
                  if (isH) return { x: 0, y: pos.y };
                  return { x: pos.x, y: 0 };
                }}
                onDragEnd={(e) => {
                  if (!onGuidesChange) return;
                  const node = e.target;
                  let newPosMm: number;
                  if (isH) {
                    newPosMm = node.y() / pxPerMm;
                  } else {
                    newPosMm = node.x() / pxPerMm;
                  }
                  // Drop outside canvas → delete guide
                  if (newPosMm < 0 || newPosMm > (isH ? page.heightMm : page.widthMm)) {
                    onGuidesChange(guides.filter((x) => x.id !== g.id));
                    return;
                  }
                  // Snap to grid if enabled
                  if (snapEnabled) {
                    newPosMm = snapMm(newPosMm, gridStepMm);
                  }
                  onGuidesChange(
                    guides.map((x) =>
                      x.id === g.id ? { ...x, positionMm: newPosMm } : x
                    )
                  );
                  // Reset node position so Konva doesn't drift
                  if (isH) {
                    node.y(newPosMm * pxPerMm);
                    node.x(0);
                  } else {
                    node.x(newPosMm * pxPerMm);
                    node.y(0);
                  }
                }}
                onMouseEnter={(e) => {
                  const stage = e.target.getStage();
                  if (stage) stage.container().style.cursor = isH ? "ns-resize" : "ew-resize";
                }}
                onMouseLeave={(e) => {
                  const stage = e.target.getStage();
                  if (stage) stage.container().style.cursor = "default";
                }}
              />
            );
          })}
        </Layer>
      )}

      {/* Layer 6: box-select rectangle overlay */}
      {boxRect && !printMode && (
        <Layer listening={false}>
          <Rect
            x={boxRect.x}
            y={boxRect.y}
            width={boxRect.width}
            height={boxRect.height}
            fill="rgba(59, 130, 246, 0.1)"
            stroke="#3b82f6"
            strokeWidth={1}
            dash={[4, 3]}
            listening={false}
          />
        </Layer>
      )}

      {/* Layer 7: print mode crop marks + bleed label */}
      {printMode && (
        <Layer listening={false}>
          {/* Top-left crop marks */}
          {/* vertical: from top of stage to (bleedPx - gap) */}
          <KonvaLine
            points={[bleedPx, 0, bleedPx, bleedPx - cropGapPx]}
            stroke="#000000"
            strokeWidth={cropStrokeWidth}
            listening={false}
          />
          {/* horizontal: from left of stage to (bleedPx - gap) */}
          <KonvaLine
            points={[0, bleedPx, bleedPx - cropGapPx, bleedPx]}
            stroke="#000000"
            strokeWidth={cropStrokeWidth}
            listening={false}
          />

          {/* Top-right crop marks */}
          <KonvaLine
            points={[printStageWidth - bleedPx, 0, printStageWidth - bleedPx, bleedPx - cropGapPx]}
            stroke="#000000"
            strokeWidth={cropStrokeWidth}
            listening={false}
          />
          <KonvaLine
            points={[printStageWidth - bleedPx + cropGapPx, bleedPx, printStageWidth, bleedPx]}
            stroke="#000000"
            strokeWidth={cropStrokeWidth}
            listening={false}
          />

          {/* Bottom-left crop marks */}
          <KonvaLine
            points={[bleedPx, printStageHeight - bleedPx + cropGapPx, bleedPx, printStageHeight]}
            stroke="#000000"
            strokeWidth={cropStrokeWidth}
            listening={false}
          />
          <KonvaLine
            points={[0, printStageHeight - bleedPx, bleedPx - cropGapPx, printStageHeight - bleedPx]}
            stroke="#000000"
            strokeWidth={cropStrokeWidth}
            listening={false}
          />

          {/* Bottom-right crop marks */}
          <KonvaLine
            points={[printStageWidth - bleedPx, printStageHeight - bleedPx + cropGapPx, printStageWidth - bleedPx, printStageHeight]}
            stroke="#000000"
            strokeWidth={cropStrokeWidth}
            listening={false}
          />
          <KonvaLine
            points={[printStageWidth - bleedPx + cropGapPx, printStageHeight - bleedPx, printStageWidth, printStageHeight - bleedPx]}
            stroke="#000000"
            strokeWidth={cropStrokeWidth}
            listening={false}
          />

          {/* Bleed label */}
          <KonvaText
            x={2}
            y={2}
            text={`Bleed ${BLEED_MM}mm`}
            fontSize={Math.max(8, mmToPx(2.5, pxPerMm))}
            fontFamily="Inter, system-ui, sans-serif"
            fill="#64748b"
            listening={false}
          />
        </Layer>
      )}
    </Stage>
  );
}
