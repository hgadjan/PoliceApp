import { templatesApi } from "@/lib/api/templates";
import type { TemplateAsset } from "@/types/template";

const FONT_EXTS = [".woff", ".woff2", ".ttf", ".otf"] as const;

export interface CustomFont {
  filename: string;    // e.g. "Roboto-Bold.woff2"
  familyName: string;  // derived: "Roboto-Bold"
  formatHint: string;  // e.g. "woff2" — used in the @font-face src declaration
  url: string;
}

export function isFontFile(filename: string): boolean {
  const lower = filename.toLowerCase();
  return FONT_EXTS.some((ext) => lower.endsWith(ext));
}

export function fontFromAsset(asset: { filename: string }): CustomFont {
  const dotIdx = asset.filename.lastIndexOf(".");
  const ext = dotIdx >= 0 ? asset.filename.slice(dotIdx + 1).toLowerCase() : "";
  const familyName = dotIdx >= 0 ? asset.filename.slice(0, dotIdx) : asset.filename;
  return {
    filename: asset.filename,
    familyName,
    formatHint: ext === "ttf" ? "truetype" : ext === "otf" ? "opentype" : ext,
    url: templatesApi.assetUrl(asset.filename),
  };
}

export function detectCustomFonts(assets: TemplateAsset[] | undefined): CustomFont[] {
  return (assets ?? []).filter((a) => isFontFile(a.filename)).map(fontFromAsset);
}

/** Build a CSS @font-face block referencing the given fonts. */
export function buildFontFaceCss(fonts: CustomFont[]): string {
  if (fonts.length === 0) return "";
  return fonts
    .map(
      (f) => `@font-face {
  font-family: '${f.familyName}';
  src: url('${f.url}') format('${f.formatHint}');
  font-display: swap;
}`
    )
    .join("\n");
}

/**
 * Load the given fonts into document.fonts so Konva (which uses a hidden
 * canvas to measure text) and html2canvas can render them.
 * Returns a promise that resolves when all are loaded (or failed).
 */
export async function loadFontsIntoDocument(fonts: CustomFont[]): Promise<void> {
  if (typeof document === "undefined") return;
  await Promise.all(
    fonts.map((f) =>
      (async () => {
        try {
          const face = new FontFace(f.familyName, `url(${f.url}) format('${f.formatHint}')`);
          await face.load();
          document.fonts.add(face);
        } catch (e) {
          console.warn(`Custom font ${f.familyName} failed to load`, e);
        }
      })()
    )
  );
}
