/**
 * Shared font-size fitting utilities used by both the Konva editor preview
 * (render-element.tsx) and the HTML output (to-html.ts / card-pdf-generator.ts).
 */

/**
 * Compute the largest font size (in px) such that `text` fits inside
 * boxWidth × boxHeight using the given font properties.
 *
 * @param maxFontPx   Upper bound (the user's fontSize converted to px).
 * @param minFontPx   Lower bound (we won't shrink below this).
 * @param wrap        true → text wraps; false → single line.
 * @param measure     callback that returns { width, height } for a given fontPx.
 *                    Caller supplies this because measurement differs in
 *                    Konva vs DOM contexts.
 */
export function fitFontSize(opts: {
  text: string;
  boxWidth: number;
  boxHeight: number;
  maxFontPx: number;
  minFontPx?: number;
  wrap: boolean;
  measure: (fontPx: number) => { width: number; height: number };
}): number {
  const min = opts.minFontPx ?? 4;
  let lo = min;
  let hi = opts.maxFontPx;
  // Binary search the largest font size that fits — 20 iterations → sub-px precision
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    const m = opts.measure(mid);
    if (m.width <= opts.boxWidth && m.height <= opts.boxHeight) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return lo;
}

/** Build a canvas-based measurer for a given font configuration. Returns a
 *  function that, given a fontPx, returns the text dimensions. */
export function makeCanvasMeasurer(opts: {
  text: string;
  fontFamily: string;
  fontStyle: string; // e.g. "bold", "italic", "italic bold"
  letterSpacing?: number; // em
  lineHeight?: number; // unitless multiplier
  wrap: boolean;
  boxWidth: number;
}) {
  if (typeof document === "undefined") {
    // SSR fallback — return naive measurement
    return (fontPx: number) => ({ width: opts.text.length * fontPx * 0.5, height: fontPx * 1.2 });
  }
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  return (fontPx: number) => {
    ctx.font = `${opts.fontStyle} ${fontPx}px ${opts.fontFamily}`;
    const lineH = (opts.lineHeight ?? 1.2) * fontPx;
    if (!opts.wrap) {
      const m = ctx.measureText(opts.text);
      // Letter-spacing approximation (canvas API doesn't expose it directly)
      const spacing = (opts.letterSpacing ?? 0) * fontPx * Math.max(0, opts.text.length - 1);
      return { width: m.width + Math.max(0, spacing), height: lineH };
    }
    // Wrap: word-based, count lines
    const words = opts.text.split(/\s+/);
    let line = "";
    let lines = 0;
    let maxWidth = 0;
    for (const w of words) {
      const tryLine = line ? `${line} ${w}` : w;
      const m = ctx.measureText(tryLine);
      const spacing = (opts.letterSpacing ?? 0) * fontPx * Math.max(0, tryLine.length - 1);
      const widthWithSpacing = m.width + spacing;
      if (widthWithSpacing > opts.boxWidth && line) {
        lines++;
        maxWidth = Math.max(maxWidth, ctx.measureText(line).width);
        line = w;
      } else {
        line = tryLine;
      }
    }
    if (line) {
      lines++;
      maxWidth = Math.max(maxWidth, ctx.measureText(line).width);
    }
    return { width: maxWidth, height: lines * lineH };
  };
}
