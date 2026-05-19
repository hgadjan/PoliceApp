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
