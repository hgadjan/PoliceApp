"use client";
import { useReducer } from "react";
import { PRESETS } from "./presets";
import type { Action, CropRect, EditorState } from "./types";

const DEFAULT_CROP: CropRect = { x: 0, y: 0, width: 0, height: 0 };

export const INITIAL_STATE: EditorState = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  hue: 0,
  exposure: 0,
  sharpness: 0,
  grayscale: false,
  rotation: 0,
  mirror: false,
  crop: DEFAULT_CROP,
  activePreset: null,
};

/** Compute the largest centered 3:4 portrait rect that fits inside (stageWidth, stageHeight). */
function inscribe3by4(stageWidth: number, stageHeight: number): CropRect {
  const TARGET_RATIO = 3 / 4;
  const stageRatio = stageWidth / stageHeight;
  let width: number;
  let height: number;
  if (stageRatio >= TARGET_RATIO) {
    // stage is wider than 3:4 → crop height fills the stage
    height = stageHeight;
    width = height * TARGET_RATIO;
  } else {
    // stage is narrower → crop width fills the stage
    width = stageWidth;
    height = width / TARGET_RATIO;
  }
  return {
    x: (stageWidth - width) / 2,
    y: (stageHeight - height) / 2,
    width,
    height,
  };
}

export function reducer(state: EditorState, action: Action): EditorState {
  switch (action.type) {
    case "setSlider":
      return { ...state, [action.key]: action.value, activePreset: null };

    case "applyPreset":
      return { ...state, ...PRESETS[action.preset], activePreset: action.preset };

    case "rotate": {
      const delta = action.dir === "left" ? -90 : 90;
      const next = (((state.rotation + delta) % 360) + 360) % 360 as 0 | 90 | 180 | 270;
      return { ...state, rotation: next, crop: DEFAULT_CROP };
    }

    case "toggleMirror":
      return { ...state, mirror: !state.mirror };

    case "toggleGrayscale":
      return { ...state, grayscale: !state.grayscale, activePreset: null };

    case "setCrop":
      return { ...state, crop: action.rect };

    case "initCrop":
      return { ...state, crop: inscribe3by4(action.stageWidth, action.stageHeight) };

    case "reset":
      return { ...INITIAL_STATE, crop: { ...INITIAL_STATE.crop } };
  }
}

export function usePhotoEditorState() {
  const [state, dispatch] = useReducer(reducer, INITIAL_STATE);
  return { state, dispatch };
}

export { inscribe3by4 };
