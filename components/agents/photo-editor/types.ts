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
