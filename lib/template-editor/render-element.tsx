"use client";

/**
 * Per-element Konva renderers used by EditorCanvas.
 * Each renderer accepts interactive props (id, draggable, event handlers).
 */

import { Rect, Text, Image as KonvaImage, Line } from "react-konva";
import useImage from "use-image";
import type {
  TextElement,
  ImageElement,
  PhotoPlaceholder,
  RectElement,
  LineElement,
  ElementDoc,
} from "@/types/template-editor";
import { mmToPx, ptToPx } from "@/lib/template-editor/coords";
import { fitFontSize, makeCanvasMeasurer, makeDomMeasurer } from "@/lib/template-editor/text-fit";
import { templatesApi } from "@/lib/api/templates";
import { substituteVariables } from "@/lib/template-engine";
import type Konva from "konva";

export interface ElementRenderProps {
  pxPerMm: number;
  draggable: boolean;
  isSelected: boolean;
  /** Called with shiftKey flag for multi-select support */
  onSelect: (shiftKey: boolean) => void;
  onDragMove?: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onTransformEnd: (e: Konva.KonvaEventObject<Event>) => void;
  /** page bounds in px for dragBoundFunc */
  pageWidth: number;
  pageHeight: number;
  /** When provided, substitute {{vars}} in text and show real photo */
  previewVars?: Record<string, string> | null;
}

/* ── helpers ── */

function makeDragBound(
  nodeRef: React.RefObject<Konva.Node | null>,
  pageWidth: number,
  pageHeight: number
) {
  return function (pos: { x: number; y: number }) {
    const node = nodeRef.current;
    if (!node) return pos;
    const w = node.width() * node.scaleX();
    const h = node.height() * node.scaleY();
    return {
      x: Math.max(0, Math.min(pos.x, pageWidth - w)),
      y: Math.max(0, Math.min(pos.y, pageHeight - h)),
    };
  };
}

/* ── Text ── */

export function RenderText({
  el,
  pxPerMm,
  draggable,
  isSelected,
  onSelect,
  onDragMove,
  onDragEnd,
  onTransformEnd,
  pageWidth,
  pageHeight,
  previewVars,
}: { el: TextElement } & ElementRenderProps) {
  const nodeRef = React.useRef<Konva.Text | null>(null);
  const x = mmToPx(el.x, pxPerMm);
  const y = mmToPx(el.y, pxPerMm);
  const w = mmToPx(el.w, pxPerMm);
  const h = mmToPx(el.h, pxPerMm);
  const fontSize = ptToPx(el.fontSize, pxPerMm);

  const fontStyle =
    [
      el.italic ? "italic" : "",
      el.fontWeight >= 600 ? "bold" : el.fontWeight >= 500 ? "bold" : "",
    ]
      .filter(Boolean)
      .join(" ") || "normal";

  // In preview mode, substitute variables; otherwise show raw content
  const rawContent = previewVars != null ? substituteVariables(el.content, previewVars) : el.content;
  let displayText = rawContent;
  if (el.textTransform === "uppercase") displayText = displayText.toUpperCase();
  else if (el.textTransform === "lowercase")
    displayText = displayText.toLowerCase();

  // Compute effective font size based on fitMode
  const maxFontPx = fontSize; // user's fontSize already in px (from ptToPx)
  let effectiveFontPx = fontSize;
  let effectiveLineHeight = el.lineHeight ?? 1.2;

  if (el.fitMode === "shrink" || el.fitMode === "fill") {
    const isFill = el.fitMode === "fill";
    const measure = makeCanvasMeasurer({
      text: displayText,
      fontFamily: el.fontFamily,
      fontStyle,
      letterSpacing: el.letterSpacing,
      lineHeight: el.lineHeight ?? 1.2,
      wrap: !isFill, // fill is single-line; shrink wraps
      boxWidth: w,
    });
    effectiveFontPx = fitFontSize({
      text: displayText,
      boxWidth: w,
      boxHeight: h,
      maxFontPx: isFill ? Math.max(maxFontPx, 200) : maxFontPx,
      minFontPx: 4,
      wrap: !isFill,
      measure,
    });

    // Final verification with a real DOM span — this is exactly what the
    // browser will render, so it catches divergence between canvas
    // measureText and Konva's actual rendering. Scale fontPx down if the
    // DOM measurement says it overflows.
    const SAFETY = 0.98;
    const domMeasure = makeDomMeasurer({
      text: displayText,
      fontFamily: el.fontFamily,
      fontWeight: el.fontWeight,
      italic: el.italic,
      letterSpacing: el.letterSpacing,
      lineHeight: el.lineHeight ?? 1.2,
      wrap: !isFill,
      boxWidth: w,
    });
    const domVerify = domMeasure(effectiveFontPx);
    if (domVerify.width > w * SAFETY) {
      effectiveFontPx = effectiveFontPx * (w * SAFETY) / domVerify.width;
    }
    if (domVerify.height > h * SAFETY) {
      effectiveFontPx = Math.min(effectiveFontPx, effectiveFontPx * (h * SAFETY) / domVerify.height);
    }
    domMeasure.cleanup();

    // Constrain line-height so the rendered line-box matches the glyph
    // height (no leading padding that would overflow the box).
    const finalMetrics = measure(effectiveFontPx);
    if (isFill) {
      effectiveLineHeight = Math.max(0.1, finalMetrics.height / effectiveFontPx);
    } else {
      effectiveLineHeight = Math.min(el.lineHeight ?? 1.2, h / Math.max(effectiveFontPx, 1));
    }
  }

  return (
    <Text
      ref={nodeRef}
      id={el.id}
      x={x}
      y={y}
      width={w}
      height={h}
      rotation={el.rotation}
      text={displayText}
      fontSize={effectiveFontPx}
      fontFamily={el.fontFamily}
      fontStyle={fontStyle}
      fill={el.color}
      align={el.align}
      verticalAlign="middle"
      letterSpacing={el.letterSpacing ? el.letterSpacing * effectiveFontPx : 0}
      lineHeight={effectiveLineHeight}
      wrap={el.fitMode === "fill" ? "none" : "word"}
      draggable={draggable}
      onClick={(e) => onSelect(e.evt.shiftKey)}
      onTap={() => onSelect(false)}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onTransformEnd={onTransformEnd}
      dragBoundFunc={makeDragBound(nodeRef, pageWidth, pageHeight)}
      stroke={isSelected ? "#3b82f6" : undefined}
      strokeWidth={isSelected ? 1 : 0}
    />
  );
}

/* ── Image ── */

/**
 * Compute Konva image rendering params that emulate CSS object-fit.
 *
 * Returns:
 *  - `crop`: source rectangle to display (matches `object-fit: cover` cropping)
 *  - `renderW/renderH`: actual rendered size inside the box (matches `contain`)
 *  - `offsetX/offsetY`: offset to center the image within the box for `contain`
 */
function fitParams(
  img: HTMLImageElement,
  boxW: number,
  boxH: number,
  fit: "cover" | "contain" | "fill"
): {
  crop?: { x: number; y: number; width: number; height: number };
  renderW: number;
  renderH: number;
  offsetX: number;
  offsetY: number;
} {
  if (fit === "fill") {
    return { renderW: boxW, renderH: boxH, offsetX: 0, offsetY: 0 };
  }
  const imgAspect = img.width / img.height;
  const boxAspect = boxW / boxH;
  if (fit === "cover") {
    // Crop the source so its aspect matches the box, then stretch to box.
    if (imgAspect > boxAspect) {
      const cropW = img.height * boxAspect;
      return {
        crop: { x: (img.width - cropW) / 2, y: 0, width: cropW, height: img.height },
        renderW: boxW,
        renderH: boxH,
        offsetX: 0,
        offsetY: 0,
      };
    } else {
      const cropH = img.width / boxAspect;
      return {
        crop: { x: 0, y: (img.height - cropH) / 2, width: img.width, height: cropH },
        renderW: boxW,
        renderH: boxH,
        offsetX: 0,
        offsetY: 0,
      };
    }
  }
  // contain: shrink to fit, letterbox inside the box
  if (imgAspect > boxAspect) {
    const renderH = boxW / imgAspect;
    return { renderW: boxW, renderH, offsetX: 0, offsetY: (boxH - renderH) / 2 };
  }
  const renderW = boxH * imgAspect;
  return { renderW, renderH: boxH, offsetX: (boxW - renderW) / 2, offsetY: 0 };
}

export function RenderImageElement({
  el,
  pxPerMm,
  draggable,
  isSelected,
  onSelect,
  onDragMove,
  onDragEnd,
  onTransformEnd,
  pageWidth,
  pageHeight,
  // previewVars not used for image elements
}: { el: ImageElement } & ElementRenderProps) {
  const nodeRef = React.useRef<Konva.Image | null>(null);
  const url = templatesApi.assetUrl(el.assetFilename);
  const [img] = useImage(url, "anonymous");

  const x = mmToPx(el.x, pxPerMm);
  const y = mmToPx(el.y, pxPerMm);
  const w = mmToPx(el.w, pxPerMm);
  const h = mmToPx(el.h, pxPerMm);

  if (!img) {
    return (
      <Rect
        ref={nodeRef}
        id={el.id}
        x={x}
        y={y}
        width={w}
        height={h}
        rotation={el.rotation}
        fill="#cbd5e1"
        draggable={draggable}
        onClick={(e) => onSelect(e.evt.shiftKey)}
        onTap={() => onSelect(false)}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
        onTransformEnd={onTransformEnd}
        dragBoundFunc={makeDragBound(nodeRef, pageWidth, pageHeight)}
        stroke={isSelected ? "#3b82f6" : undefined}
        strokeWidth={isSelected ? 1 : 0}
      />
    );
  }

  const fit = el.fit ?? "fill";
  const params = fitParams(img, w, h, fit);
  const borderColor = el.border?.color;
  const borderWidthPx = el.border ? mmToPx(el.border.widthMm, pxPerMm) : 0;

  return (
    <KonvaImage
      ref={nodeRef}
      id={el.id}
      x={x + params.offsetX}
      y={y + params.offsetY}
      width={params.renderW}
      height={params.renderH}
      rotation={el.rotation}
      image={img}
      crop={params.crop}
      draggable={draggable}
      onClick={(e) => onSelect(e.evt.shiftKey)}
      onTap={() => onSelect(false)}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onTransformEnd={onTransformEnd}
      dragBoundFunc={makeDragBound(nodeRef, pageWidth, pageHeight)}
      stroke={isSelected ? "#3b82f6" : borderColor}
      strokeWidth={isSelected ? 1 : borderWidthPx}
    />
  );
}

/* ── Photo Placeholder ── */

function RenderPhotoPreviewImage({
  photoUrl,
  el,
  pxPerMm,
  draggable,
  isSelected,
  onSelect,
  onDragMove,
  onDragEnd,
  onTransformEnd,
  pageWidth,
  pageHeight,
}: { photoUrl: string; el: PhotoPlaceholder } & ElementRenderProps) {
  const nodeRef = React.useRef<Konva.Image | null>(null);
  const rectRef = React.useRef<Konva.Rect | null>(null);
  const [img, status] = useImage(photoUrl, "anonymous");
  const x = mmToPx(el.x, pxPerMm);
  const y = mmToPx(el.y, pxPerMm);
  const w = mmToPx(el.w, pxPerMm);
  const h = mmToPx(el.h, pxPerMm);

  const sharedProps = {
    x,
    y,
    width: w,
    height: h,
    rotation: el.rotation,
    draggable,
    onClick: (e: Konva.KonvaEventObject<MouseEvent>) => onSelect(e.evt.shiftKey),
    onTap: () => onSelect(false),
    onDragMove,
    onDragEnd,
    onTransformEnd,
    dragBoundFunc: makeDragBound(nodeRef as React.RefObject<Konva.Node | null>, pageWidth, pageHeight),
    stroke: isSelected ? "#3b82f6" : el.border?.color,
    strokeWidth: isSelected ? 1.5 : el.border ? mmToPx(el.border.widthMm, pxPerMm) : 0,
  };

  if (status === "loaded" && img) {
    // PhotoPlaceholder fit is "cover" | "contain" — apply Konva crop/offset
    // to match the HTML output's object-fit behaviour.
    const fit = el.fit ?? "cover";
    const params = fitParams(img, w, h, fit);
    return (
      <KonvaImage
        ref={nodeRef as React.RefObject<Konva.Image | null>}
        id={el.id}
        image={img}
        {...sharedProps}
        x={x + params.offsetX}
        y={y + params.offsetY}
        width={params.renderW}
        height={params.renderH}
        crop={params.crop}
      />
    );
  }

  // Fallback while loading or on error: gray placeholder
  return (
    <>
      <Rect
        ref={rectRef}
        id={el.id}
        fill={status === "failed" ? "#fca5a5" : "#94a3b8"}
        {...sharedProps}
        dragBoundFunc={makeDragBound(rectRef, pageWidth, pageHeight)}
      />
      <Text
        x={x}
        y={y}
        width={w}
        height={h}
        rotation={el.rotation}
        text={status === "failed" ? "ERR" : "…"}
        fontSize={Math.min(w, h) * 0.2}
        fontFamily="sans-serif"
        fill="white"
        align="center"
        verticalAlign="middle"
        listening={false}
      />
    </>
  );
}

export function RenderPhotoPlaceholder({
  el,
  pxPerMm,
  draggable,
  isSelected,
  onSelect,
  onDragMove,
  onDragEnd,
  onTransformEnd,
  pageWidth,
  pageHeight,
  previewVars,
}: { el: PhotoPlaceholder } & ElementRenderProps) {
  const nodeRef = React.useRef<Konva.Rect | null>(null);
  const x = mmToPx(el.x, pxPerMm);
  const y = mmToPx(el.y, pxPerMm);
  const w = mmToPx(el.w, pxPerMm);
  const h = mmToPx(el.h, pxPerMm);

  // In preview mode with a valid photo URL, show the real photo
  const photoUrl = previewVars?.photo_url ?? "";
  if (previewVars != null && photoUrl) {
    return (
      <RenderPhotoPreviewImage
        photoUrl={photoUrl}
        el={el}
        pxPerMm={pxPerMm}
        draggable={draggable}
        isSelected={isSelected}
        onSelect={onSelect}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
        onTransformEnd={onTransformEnd}
        pageWidth={pageWidth}
        pageHeight={pageHeight}
        previewVars={previewVars}
      />
    );
  }

  // Photo placeholder uses a group-like approach: Rect as main hit target
  return (
    <>
      <Rect
        ref={nodeRef}
        id={el.id}
        x={x}
        y={y}
        width={w}
        height={h}
        rotation={el.rotation}
        fill="#94a3b8"
        stroke={
          isSelected
            ? "#3b82f6"
            : el.border?.color
        }
        strokeWidth={
          isSelected
            ? 1.5
            : el.border
            ? mmToPx(el.border.widthMm, pxPerMm)
            : 0
        }
        draggable={draggable}
        onClick={(e) => onSelect(e.evt.shiftKey)}
        onTap={() => onSelect(false)}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
        onTransformEnd={onTransformEnd}
        dragBoundFunc={makeDragBound(nodeRef, pageWidth, pageHeight)}
      />
      <Text
        x={x}
        y={y}
        width={w}
        height={h}
        rotation={el.rotation}
        text="PHOTO"
        fontSize={Math.min(w, h) * 0.2}
        fontFamily="sans-serif"
        fill="white"
        align="center"
        verticalAlign="middle"
        listening={false}
      />
    </>
  );
}

/* ── Rect ── */

export function RenderRect({
  el,
  pxPerMm,
  draggable,
  isSelected,
  onSelect,
  onDragMove,
  onDragEnd,
  onTransformEnd,
  pageWidth,
  pageHeight,
  // previewVars not used for rect elements
}: { el: RectElement } & ElementRenderProps) {
  const nodeRef = React.useRef<Konva.Rect | null>(null);

  return (
    <Rect
      ref={nodeRef}
      id={el.id}
      x={mmToPx(el.x, pxPerMm)}
      y={mmToPx(el.y, pxPerMm)}
      width={mmToPx(el.w, pxPerMm)}
      height={mmToPx(el.h, pxPerMm)}
      rotation={el.rotation}
      fill={el.fill}
      stroke={isSelected ? "#3b82f6" : el.stroke}
      strokeWidth={
        isSelected
          ? 1.5
          : el.strokeWidthMm
          ? mmToPx(el.strokeWidthMm, pxPerMm)
          : 0
      }
      cornerRadius={el.cornerRadiusMm ? mmToPx(el.cornerRadiusMm, pxPerMm) : 0}
      draggable={draggable}
      onClick={(e) => onSelect(e.evt.shiftKey)}
      onTap={() => onSelect(false)}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onTransformEnd={onTransformEnd}
      dragBoundFunc={makeDragBound(nodeRef, pageWidth, pageHeight)}
    />
  );
}

/* ── Line ── */

export function RenderLine({
  el,
  pxPerMm,
  draggable,
  isSelected,
  onSelect,
  onDragMove,
  onDragEnd,
  onTransformEnd,
  pageWidth,
  pageHeight,
  // previewVars not used for line elements
}: { el: LineElement } & ElementRenderProps) {
  const nodeRef = React.useRef<Konva.Line | null>(null);
  const x = mmToPx(el.x, pxPerMm);
  const y = mmToPx(el.y, pxPerMm);
  const w = mmToPx(el.w, pxPerMm);

  return (
    <Line
      ref={nodeRef}
      id={el.id}
      x={x}
      y={y}
      points={[0, 0, w, 0]}
      rotation={el.rotation}
      stroke={isSelected ? "#3b82f6" : el.stroke}
      strokeWidth={mmToPx(el.strokeWidthMm, pxPerMm)}
      hitStrokeWidth={12}
      draggable={draggable}
      onClick={(e) => onSelect(e.evt.shiftKey)}
      onTap={() => onSelect(false)}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onTransformEnd={onTransformEnd}
      dragBoundFunc={makeDragBound(nodeRef, pageWidth, pageHeight)}
    />
  );
}

/* ── Dispatcher ── */

export function RenderElement({
  el,
  pxPerMm,
  draggable,
  isSelected,
  onSelect,
  onDragMove,
  onDragEnd,
  onTransformEnd,
  pageWidth,
  pageHeight,
  previewVars,
}: { el: ElementDoc } & ElementRenderProps) {
  if (el.visible === false) return null;

  if (el.showIf && previewVars) {
    const val = previewVars[el.showIf.variable] ?? "";
    if (val.trim() === "") return null;
  }

  const shared: ElementRenderProps = {
    pxPerMm,
    draggable,
    isSelected,
    onSelect,
    onDragMove,
    onDragEnd,
    onTransformEnd,
    pageWidth,
    pageHeight,
    previewVars,
  };

  switch (el.type) {
    case "text":
      return <RenderText el={el} {...shared} />;
    case "image":
      return <RenderImageElement el={el} {...shared} />;
    case "photo":
      return <RenderPhotoPlaceholder el={el} {...shared} />;
    case "rect":
      return <RenderRect el={el} {...shared} />;
    case "line":
      return <RenderLine el={el} {...shared} />;
    default:
      return null;
  }
}

// Need React in scope for useRef/JSX
import React from "react";
