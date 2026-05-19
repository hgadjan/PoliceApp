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
    const filters: Array<typeof Konva.Filters.Brighten> = [
      Konva.Filters.Brighten,
      Konva.Filters.Contrast,
      Konva.Filters.HSL,
      Konva.Filters.Enhance,
    ];
    if (state.grayscale) filters.push(Konva.Filters.Grayscale);
    node.filters(filters);
    // Re-apply numeric values too so a grayscale toggle during a slider drag
    // doesn't snap to stale values until the debounced cache fires.
    applyFilterValues(node, state);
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
            boundBoxFunc={(oldBox, newBox) => {
              if (newBox.width < 40) return oldBox;
              // ratio lock — width is the source of truth, height follows
              const height = newBox.width / (3 / 4);
              // refuse the resize if it would push the rect out of stage bounds
              if (newBox.x < 0 || newBox.y < 0) return oldBox;
              if (newBox.x + newBox.width > STAGE_WIDTH) return oldBox;
              if (newBox.y + height > STAGE_HEIGHT) return oldBox;
              return { ...newBox, height };
            }}
          />
        </Layer>
      )}
    </Stage>
  );
}

export { STAGE_WIDTH, STAGE_HEIGHT };
