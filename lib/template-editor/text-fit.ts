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

  /** Returns the actual rendered height of the text glyphs at this font size,
   *  using TextMetrics actualBoundingBox properties when available. */
  function glyphHeight(text: string, fontPx: number): number {
    const m = ctx.measureText(text);
    const ascent = (m as unknown as { actualBoundingBoxAscent?: number }).actualBoundingBoxAscent;
    const descent = (m as unknown as { actualBoundingBoxDescent?: number }).actualBoundingBoxDescent;
    if (typeof ascent === "number" && typeof descent === "number" && ascent + descent > 0) {
      return ascent + descent;
    }
    // Fallback for browsers without TextMetrics — approximates cap height + descent
    return fontPx * 0.95;
  }

  return (fontPx: number) => {
    ctx.font = `${opts.fontStyle} ${fontPx}px ${opts.fontFamily}`;
    if (!opts.wrap) {
      // Single line: use exact glyph bounding box for tighter fit
      const m = ctx.measureText(opts.text);
      const spacing = (opts.letterSpacing ?? 0) * fontPx * Math.max(0, opts.text.length - 1);
      const width = m.width + Math.max(0, spacing);
      const height = glyphHeight(opts.text, fontPx);
      return { width, height };
    }
    // Wrap: word-based, count lines. Inter-line spacing uses lineHeight.
    const lineH = (opts.lineHeight ?? 1.2) * fontPx;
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
    // Height: (n-1) line gaps + last line glyph height (more accurate than n × lineH)
    const lastLineGlyphH = glyphHeight(opts.text, fontPx);
    const height = lines > 0 ? (lines - 1) * lineH + lastLineGlyphH : 0;
    return { width: maxWidth, height };
  };
}

/**
 * Build a DOM-based measurer. Creates a hidden span with the actual CSS
 * properties that will be applied to the rendered element, then reads
 * offsetWidth/offsetHeight after browser layout. The most reliable measurement
 * because it IS what the browser renders.
 *
 * Returns a function with a `.cleanup()` method — call it when done.
 *
 * Note: this is slower than canvas measurement (each call triggers layout),
 * so use it for a final verification step, not the inner binary search loop.
 */
export function makeDomMeasurer(opts: {
  text: string;
  fontFamily: string;
  fontWeight: number;
  italic?: boolean;
  letterSpacing?: number; // em
  lineHeight?: number; // unitless multiplier
  wrap: boolean;
  boxWidth: number;
}) {
  if (typeof document === "undefined") {
    const fn = (fontPx: number) => ({
      width: opts.text.length * fontPx * 0.5,
      height: fontPx * 1.2,
    });
    return Object.assign(fn, { cleanup: () => {} });
  }

  const span = document.createElement("span");
  span.style.cssText = [
    "position: fixed",
    "visibility: hidden",
    "top: 0",
    "left: 0",
    "pointer-events: none",
    "display: inline-block",
    `font-family: ${opts.fontFamily}, sans-serif`,
    `font-weight: ${opts.fontWeight}`,
    `font-style: ${opts.italic ? "italic" : "normal"}`,
    `letter-spacing: ${opts.letterSpacing ?? 0}em`,
    `line-height: ${opts.lineHeight ?? 1.2}`,
    `white-space: ${opts.wrap ? "normal" : "nowrap"}`,
    opts.wrap ? `max-width: ${opts.boxWidth}px` : "",
  ]
    .filter(Boolean)
    .join("; ");
  span.textContent = opts.text;
  document.body.appendChild(span);

  const fn = (fontPx: number) => {
    span.style.fontSize = `${fontPx}px`;
    return { width: span.offsetWidth, height: span.offsetHeight };
  };

  return Object.assign(fn, {
    cleanup: () => {
      try {
        document.body.removeChild(span);
      } catch {
        // already removed
      }
    },
  });
}
