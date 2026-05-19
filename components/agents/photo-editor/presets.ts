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
