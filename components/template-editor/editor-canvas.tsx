"use client";

import { Stage, Layer, Rect, Text, Image as KonvaImage, Line } from "react-konva";
import useImage from "use-image";
import type { PageDoc, ElementDoc, TextElement, ImageElement, PhotoPlaceholder, RectElement, LineElement } from "@/types/template-editor";
import { mmToPx, ptToPx } from "@/lib/template-editor/coords";
import { templatesApi } from "@/lib/api/templates";

interface EditorCanvasProps {
  page: PageDoc;
  pxPerMm: number;
}

/* ── Background layer ── */

function BackgroundImage({ url, width, height }: { url: string; width: number; height: number }) {
  const [img] = useImage(url, "anonymous");
  if (!img) return <Rect width={width} height={height} fill="#e2e8f0" />;
  return <KonvaImage image={img} width={width} height={height} />;
}

/* ── Element renderers ── */

function RenderText({ el, pxPerMm }: { el: TextElement; pxPerMm: number }) {
  const x = mmToPx(el.x, pxPerMm);
  const y = mmToPx(el.y, pxPerMm);
  const w = mmToPx(el.w, pxPerMm);
  const h = mmToPx(el.h, pxPerMm);
  const fontSize = ptToPx(el.fontSize, pxPerMm);

  const fontStyle = [
    el.italic ? "italic" : "",
    el.fontWeight >= 600 ? "bold" : el.fontWeight >= 500 ? "bold" : "",
  ]
    .filter(Boolean)
    .join(" ") || "normal";

  let displayText = el.content;
  if (el.textTransform === "uppercase") displayText = displayText.toUpperCase();
  else if (el.textTransform === "lowercase") displayText = displayText.toLowerCase();

  return (
    <Text
      x={x}
      y={y}
      width={w}
      height={h}
      rotation={el.rotation}
      text={displayText}
      fontSize={fontSize}
      fontFamily={el.fontFamily}
      fontStyle={fontStyle}
      fill={el.color}
      align={el.align}
      verticalAlign="middle"
      letterSpacing={el.letterSpacing ? el.letterSpacing * fontSize : 0}
      lineHeight={el.lineHeight ?? 1.2}
      wrap="word"
    />
  );
}

function RenderImageElement({ el, pxPerMm }: { el: ImageElement; pxPerMm: number }) {
  const url = templatesApi.assetUrl(el.assetFilename);
  const [img] = useImage(url, "anonymous");

  const x = mmToPx(el.x, pxPerMm);
  const y = mmToPx(el.y, pxPerMm);
  const w = mmToPx(el.w, pxPerMm);
  const h = mmToPx(el.h, pxPerMm);

  if (!img) {
    return <Rect x={x} y={y} width={w} height={h} rotation={el.rotation} fill="#cbd5e1" />;
  }

  return (
    <KonvaImage
      x={x}
      y={y}
      width={w}
      height={h}
      rotation={el.rotation}
      image={img}
    />
  );
}

function RenderPhotoPlaceholder({ el, pxPerMm }: { el: PhotoPlaceholder; pxPerMm: number }) {
  const x = mmToPx(el.x, pxPerMm);
  const y = mmToPx(el.y, pxPerMm);
  const w = mmToPx(el.w, pxPerMm);
  const h = mmToPx(el.h, pxPerMm);

  return (
    <>
      <Rect
        x={x}
        y={y}
        width={w}
        height={h}
        rotation={el.rotation}
        fill="#94a3b8"
        stroke={el.border?.color}
        strokeWidth={el.border ? mmToPx(el.border.widthMm, pxPerMm) : 0}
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
      />
    </>
  );
}

function RenderRect({ el, pxPerMm }: { el: RectElement; pxPerMm: number }) {
  return (
    <Rect
      x={mmToPx(el.x, pxPerMm)}
      y={mmToPx(el.y, pxPerMm)}
      width={mmToPx(el.w, pxPerMm)}
      height={mmToPx(el.h, pxPerMm)}
      rotation={el.rotation}
      fill={el.fill}
      stroke={el.stroke}
      strokeWidth={el.strokeWidthMm ? mmToPx(el.strokeWidthMm, pxPerMm) : 0}
      cornerRadius={el.cornerRadiusMm ? mmToPx(el.cornerRadiusMm, pxPerMm) : 0}
    />
  );
}

function RenderLine({ el, pxPerMm }: { el: LineElement; pxPerMm: number }) {
  const x = mmToPx(el.x, pxPerMm);
  const y = mmToPx(el.y, pxPerMm);
  const w = mmToPx(el.w, pxPerMm);

  return (
    <Line
      x={x}
      y={y}
      points={[0, 0, w, 0]}
      rotation={el.rotation}
      stroke={el.stroke}
      strokeWidth={mmToPx(el.strokeWidthMm, pxPerMm)}
    />
  );
}

function RenderElement({ el, pxPerMm }: { el: ElementDoc; pxPerMm: number }) {
  if (el.visible === false) return null;

  switch (el.type) {
    case "text":
      return <RenderText el={el} pxPerMm={pxPerMm} />;
    case "image":
      return <RenderImageElement el={el} pxPerMm={pxPerMm} />;
    case "photo":
      return <RenderPhotoPlaceholder el={el} pxPerMm={pxPerMm} />;
    case "rect":
      return <RenderRect el={el} pxPerMm={pxPerMm} />;
    case "line":
      return <RenderLine el={el} pxPerMm={pxPerMm} />;
    default:
      return null;
  }
}

/* ── Main canvas component ── */

export function EditorCanvas({ page, pxPerMm }: EditorCanvasProps) {
  const stageWidth = mmToPx(page.widthMm, pxPerMm);
  const stageHeight = mmToPx(page.heightMm, pxPerMm);

  const sortedElements = [...page.elements].sort(
    (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)
  );

  return (
    <Stage width={stageWidth} height={stageHeight}>
      {/* Layer 1: background */}
      <Layer>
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

      {/* Layer 2: elements */}
      <Layer>
        {sortedElements.map((el) => (
          <RenderElement key={el.id} el={el} pxPerMm={pxPerMm} />
        ))}
      </Layer>
    </Stage>
  );
}
