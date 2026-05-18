"use client";

import React, { useRef, useEffect } from "react";
import { Stage, Layer, Rect, Transformer } from "react-konva";
import useImage from "use-image";
import type Konva from "konva";
import type { PageDoc, ElementDoc } from "@/types/template-editor";
import { mmToPx } from "@/lib/template-editor/coords";
import { templatesApi } from "@/lib/api/templates";
import { RenderElement } from "@/lib/template-editor/render-element";

/* ── Props ── */

interface EditorCanvasProps {
  page: PageDoc;
  pxPerMm: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdateElement: (id: string, patch: Partial<ElementDoc>) => void;
}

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

/* ── Main canvas component ── */

export function EditorCanvas({
  page,
  pxPerMm,
  selectedId,
  onSelect,
  onUpdateElement,
}: EditorCanvasProps) {
  const stageRef = useRef<Konva.Stage | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);

  const stageWidth = mmToPx(page.widthMm, pxPerMm);
  const stageHeight = mmToPx(page.heightMm, pxPerMm);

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

      onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => {
        const node = e.target;
        onUpdateElement(el.id, {
          x: node.x() / pxPerMm,
          y: node.y() / pxPerMm,
        });
      },

      onTransformEnd: (e: Konva.KonvaEventObject<Event>) => {
        const node = e.target;
        const scaleX = node.scaleX();
        const scaleY = node.scaleY();
        // Commit scaled dimensions; reset scale to 1 on the node
        const newW = (node.width() * scaleX) / pxPerMm;
        const newH = (node.height() * scaleY) / pxPerMm;
        node.scaleX(1);
        node.scaleY(1);
        const patch: Partial<ElementDoc> = {
          x: node.x() / pxPerMm,
          y: node.y() / pxPerMm,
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

      {/* Layer 2: interactive elements + transformer */}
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
    </Stage>
  );
}
