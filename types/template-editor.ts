export type Unit = "mm";

export interface PageDoc {
  id: string;
  name: string;                   // "Recto" | "Verso"
  widthMm: number;                // 54
  heightMm: number;               // 85.6
  backgroundAsset?: string;       // filename in /templates/assets/, e.g. "recto.png"
  backgroundColor?: string;       // fallback if no asset
  elements: ElementDoc[];
}

export type ElementDoc =
  | TextElement
  | ImageElement
  | PhotoPlaceholder
  | RectElement
  | LineElement;

interface BaseElement {
  id: string;
  type: ElementDoc["type"];
  name?: string;     // user-facing label shown in the layer panel
  x: number;        // mm
  y: number;        // mm
  w: number;        // mm
  h: number;        // mm
  rotation: number; // degrees
  locked?: boolean;
  visible?: boolean;
  zIndex?: number;
  /** When set, the element is hidden if showIf.variable resolves to an empty string. */
  showIf?: { variable: string };
}

export interface TextElement extends BaseElement {
  type: "text";
  content: string;          // raw text, may contain {{var}} placeholders
  fontFamily: string;
  fontSize: number;         // pt
  fontWeight: 400 | 500 | 600 | 700 | 800;
  italic?: boolean;
  color: string;
  align: "left" | "center" | "right";
  letterSpacing?: number;   // em
  lineHeight?: number;      // unitless multiplier
  textTransform?: "none" | "uppercase" | "lowercase";
  /** Auto-fit mode: "fixed" (default) respects fontSize, "shrink" reduces if
   *  content overflows, "fill" scales to fill the entire box. */
  fitMode?: "fixed" | "shrink" | "fill";
}

export interface ImageElement extends BaseElement {
  type: "image";
  assetFilename: string;    // filename in templates assets dir
  fit: "cover" | "contain" | "fill";
  border?: { color: string; widthMm: number };
}

export interface PhotoPlaceholder extends BaseElement {
  type: "photo";            // bound to agent photo at render time
  fit: "cover" | "contain";
  border?: { color: string; widthMm: number };
}

export interface RectElement extends BaseElement {
  type: "rect";
  fill?: string;
  stroke?: string;
  strokeWidthMm?: number;
  cornerRadiusMm?: number;
}

export interface LineElement extends BaseElement {
  type: "line";
  stroke: string;
  strokeWidthMm: number;
}

export interface TemplateDoc {
  version: 1;
  pages: PageDoc[];
  meta?: { name?: string; description?: string };
}
