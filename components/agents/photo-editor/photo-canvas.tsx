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
    const filters: Array<typeof Konva.Filters.Brighten> = [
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
