import type {
  TemplateDoc,
  PageDoc,
  ElementDoc,
  TextElement,
  ImageElement,
  PhotoPlaceholder,
  RectElement,
  LineElement,
} from "@/types/template-editor";
import { buildFontFaceCss } from "@/lib/template-editor/fonts";
import type { CustomFont } from "@/lib/template-editor/fonts";
import { GOOGLE_FONTS, googleFontsImportCss } from "@/lib/template-editor/google-fonts";

const ASSETS_BASE = "http://127.0.0.1:8765/api/templates/assets";

// ─── Page background ─────────────────────────────────────────────────────────

function pageStyle(page: PageDoc): string {
  const parts: string[] = [
    `position: relative`,
    `width: ${page.widthMm}mm`,
    `height: ${page.heightMm}mm`,
    `overflow: hidden`,
    `box-sizing: border-box`,
    `background-size: 100% 100%`,
    `background-repeat: no-repeat`,
  ];

  if (page.backgroundAsset) {
    parts.push(
      `background-image: url('${ASSETS_BASE}/${page.backgroundAsset}')`
    );
  } else if (page.backgroundColor) {
    parts.push(`background-color: ${page.backgroundColor}`);
  }

  return parts.join("; ");
}

// ─── Base positioning ─────────────────────────────────────────────────────────

function baseStyle(el: ElementDoc): string {
  const parts: string[] = [
    `position: absolute`,
    `left: ${el.x}mm`,
    `top: ${el.y}mm`,
    `width: ${el.w}mm`,
    `height: ${el.h}mm`,
    `box-sizing: border-box`,
  ];

  if (el.rotation !== 0) {
    parts.push(
      `transform: rotate(${el.rotation}deg)`,
      `transform-origin: top left`
    );
  }

  if (el.zIndex !== undefined && el.zIndex !== 0) {
    parts.push(`z-index: ${el.zIndex}`);
  }

  return parts.join("; ");
}

// ─── Element renderers ────────────────────────────────────────────────────────

function renderText(el: TextElement): string {
  const justifyContent =
    el.align === "center"
      ? "center"
      : el.align === "right"
      ? "flex-end"
      : "flex-start";

  const isFitActive = el.fitMode === "shrink" || el.fitMode === "fill";

  const innerStyles: string[] = [
    `font-family: ${el.fontFamily}, sans-serif`,
    `font-size: ${el.fontSize}pt`,
    `font-weight: ${el.fontWeight}`,
    `color: ${el.color}`,
    `text-align: ${el.align}`,
    `display: flex`,
    `align-items: center`,
    `justify-content: ${justifyContent}`,
    `width: 100%`,
    `height: 100%`,
    `overflow: hidden`,
  ];

  if (el.italic) {
    innerStyles.push(`font-style: italic`);
  }
  if (el.letterSpacing !== undefined) {
    innerStyles.push(`letter-spacing: ${el.letterSpacing}em`);
  }
  if (el.lineHeight !== undefined) {
    innerStyles.push(`line-height: ${el.lineHeight}`);
  }
  if (el.textTransform && el.textTransform !== "none") {
    innerStyles.push(`text-transform: ${el.textTransform}`);
  }
  // fill mode: prevent wrapping
  if (el.fitMode === "fill") {
    innerStyles.push(`white-space: nowrap`);
  }

  const outerStyle = baseStyle(el);
  const inner = innerStyles.join("; ");

  // Emit fit attributes on the inner div when auto-fit is active
  const fitAttrs = isFitActive
    ? ` data-fit-mode="${el.fitMode}" data-max-font-pt="${el.fontSize}"`
    : "";

  return `<div style="${outerStyle}"><div${fitAttrs} style="${inner}">${el.content}</div></div>`;
}

function borderStyle(border?: { color: string; widthMm: number }): string {
  if (!border) return "";
  return `border: ${border.widthMm}mm solid ${border.color}`;
}

function renderImage(el: ImageElement): string {
  const styles: string[] = [
    baseStyle(el),
    `object-fit: ${el.fit}`,
  ];
  const brd = borderStyle(el.border);
  if (brd) styles.push(brd);

  return `<img src="${ASSETS_BASE}/${el.assetFilename}" style="${styles.join("; ")}" />`;
}

function renderPhoto(el: PhotoPlaceholder): string {
  const styles: string[] = [
    baseStyle(el),
    `object-fit: ${el.fit}`,
  ];
  const brd = borderStyle(el.border);
  if (brd) styles.push(brd);

  return `<img src="{{photo_url}}" style="${styles.join("; ")}" />`;
}

function renderRect(el: RectElement): string {
  const styles: string[] = [baseStyle(el)];

  if (el.fill) {
    styles.push(`background-color: ${el.fill}`);
  }
  if (el.stroke && el.strokeWidthMm) {
    styles.push(`border: ${el.strokeWidthMm}mm solid ${el.stroke}`);
  }
  if (el.cornerRadiusMm) {
    styles.push(`border-radius: ${el.cornerRadiusMm}mm`);
  }

  return `<div style="${styles.join("; ")}"></div>`;
}

function renderLine(el: LineElement): string {
  // Override height to strokeWidthMm; width stays as element w
  const parts: string[] = [
    `position: absolute`,
    `left: ${el.x}mm`,
    `top: ${el.y}mm`,
    `width: ${el.w}mm`,
    `height: ${el.strokeWidthMm}mm`,
    `background-color: ${el.stroke}`,
    `box-sizing: border-box`,
  ];

  if (el.rotation !== 0) {
    parts.push(
      `transform: rotate(${el.rotation}deg)`,
      `transform-origin: top left`
    );
  }

  if (el.zIndex !== undefined && el.zIndex !== 0) {
    parts.push(`z-index: ${el.zIndex}`);
  }

  return `<div style="${parts.join("; ")}"></div>`;
}

function renderElement(el: ElementDoc): string {
  let elementHtml: string;
  switch (el.type) {
    case "text":
      elementHtml = renderText(el as TextElement);
      break;
    case "image":
      elementHtml = renderImage(el as ImageElement);
      break;
    case "photo":
      elementHtml = renderPhoto(el as PhotoPlaceholder);
      break;
    case "rect":
      elementHtml = renderRect(el as RectElement);
      break;
    case "line":
      elementHtml = renderLine(el as LineElement);
      break;
    default:
      return "";
  }
  const open = el.showIf ? `{{#if ${el.showIf.variable}}}` : "";
  const close = el.showIf ? `{{/if}}` : "";
  return `${open}${elementHtml}${close}`;
}

// ─── Fit script ──────────────────────────────────────────────────────────────

const FIT_TEXT_SCRIPT = `
<script>
(function() {
  var canvas = document.createElement('canvas');
  var ctx = canvas.getContext('2d');

  function glyphHeight(text, fontPx) {
    var m = ctx.measureText(text);
    if (typeof m.actualBoundingBoxAscent === 'number' && typeof m.actualBoundingBoxDescent === 'number') {
      var h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
      if (h > 0) return h;
    }
    return fontPx * 0.95;
  }

  function measureSingle(text, fontPx, fontStr, letterSpacingEm) {
    ctx.font = fontStr;
    var m = ctx.measureText(text);
    var spacing = (letterSpacingEm || 0) * fontPx * Math.max(0, text.length - 1);
    return { width: m.width + Math.max(0, spacing), height: glyphHeight(text, fontPx) };
  }

  function measureWrap(text, fontPx, fontStr, letterSpacingEm, lineHeight, boxW) {
    ctx.font = fontStr;
    var words = text.split(/\\s+/);
    var line = '';
    var lines = 0;
    var maxWidth = 0;
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      var tryLine = line ? (line + ' ' + w) : w;
      var m = ctx.measureText(tryLine);
      var spacing = (letterSpacingEm || 0) * fontPx * Math.max(0, tryLine.length - 1);
      var widthWithSpacing = m.width + spacing;
      if (widthWithSpacing > boxW && line) {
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
    var lineH = (lineHeight || 1.2) * fontPx;
    var lastH = glyphHeight(text, fontPx);
    var height = lines > 0 ? (lines - 1) * lineH + lastH : 0;
    return { width: maxWidth, height: height };
  }

  function parseLetterSpacingEm(cssValue, fontPx) {
    if (!cssValue || cssValue === 'normal') return 0;
    var num = parseFloat(cssValue);
    if (cssValue.indexOf('em') >= 0) return num;
    return num / fontPx; // px to em
  }

  function parseLineHeight(cssValue, fontPx) {
    if (!cssValue || cssValue === 'normal') return 1.2;
    var num = parseFloat(cssValue);
    if (cssValue.indexOf('px') >= 0) return num / fontPx;
    return num;
  }

  function fit(el) {
    var mode = el.getAttribute('data-fit-mode');
    var maxPt = parseFloat(el.getAttribute('data-max-font-pt') || '10');
    var maxPx = maxPt * 96 / 72;
    var boxW = el.offsetWidth;
    var boxH = el.offsetHeight;
    if (boxW <= 0 || boxH <= 0) return;

    var style = window.getComputedStyle(el);
    var fontFamily = style.fontFamily;
    var fontWeight = style.fontWeight;
    var fontStyle = style.fontStyle;
    var letterSpacingEm = parseLetterSpacingEm(style.letterSpacing, maxPx);
    var lineHeight = parseLineHeight(style.lineHeight, maxPx);
    var text = el.textContent || '';
    var wrap = mode !== 'fill';

    var lo = 4;
    var hi = mode === 'fill' ? Math.max(maxPx, 200) : maxPx;
    for (var i = 0; i < 20; i++) {
      var mid = (lo + hi) / 2;
      var fontStr = fontStyle + ' ' + fontWeight + ' ' + mid + 'px ' + fontFamily;
      var m = wrap
        ? measureWrap(text, mid, fontStr, letterSpacingEm, lineHeight, boxW)
        : measureSingle(text, mid, fontStr, letterSpacingEm);
      if (m.width <= boxW && m.height <= boxH) lo = mid;
      else hi = mid;
    }

    // Safety net: verify the chosen size really fits and scale down if not.
    var SAFETY = 0.99;
    var verifyStr = fontStyle + ' ' + fontWeight + ' ' + lo + 'px ' + fontFamily;
    var verifyM = wrap
      ? measureWrap(text, lo, verifyStr, letterSpacingEm, lineHeight, boxW)
      : measureSingle(text, lo, verifyStr, letterSpacingEm);
    if (verifyM.width > boxW * SAFETY) {
      lo = lo * (boxW * SAFETY) / verifyM.width;
    }
    if (verifyM.height > boxH * SAFETY) {
      lo = Math.min(lo, lo * (boxH * SAFETY) / verifyM.height);
    }

    el.style.fontSize = lo + 'px';
    // Constrain line-height so the rendered line-box matches the glyph height.
    var finalFontStr = fontStyle + ' ' + fontWeight + ' ' + lo + 'px ' + fontFamily;
    if (mode === 'fill') {
      var finalH = measureSingle(text, lo, finalFontStr, letterSpacingEm).height;
      el.style.lineHeight = (finalH / lo) + '';
      el.style.whiteSpace = 'nowrap';
    } else {
      var capLH = boxH / lo;
      if (capLH < lineHeight) el.style.lineHeight = capLH + '';
    }
  }

  function runFit() {
    var els = document.querySelectorAll('[data-fit-mode]');
    for (var i = 0; i < els.length; i++) fit(els[i]);
    document.body.setAttribute('data-fit-done', '1');
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(runFit);
  } else if (document.readyState === 'complete') {
    runFit();
  } else {
    window.addEventListener('load', runFit);
  }
})();
</script>
`;

/** Returns true if any text element in the doc uses a non-fixed fitMode. */
function docHasFitElements(doc: TemplateDoc): boolean {
  for (const page of doc.pages) {
    for (const el of page.elements) {
      if (el.type === "text") {
        const mode = (el as TextElement).fitMode;
        if (mode && mode !== "fixed") return true;
      }
    }
  }
  return false;
}

// ─── Page renderer ────────────────────────────────────────────────────────────

function renderPage(page: PageDoc): string {
  // Filter invisible elements, then sort by zIndex (stable, preserving insertion order)
  const visible = page.elements.filter((el) => el.visible !== false);
  const sorted = [...visible].sort(
    (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)
  );

  const inner = sorted.map(renderElement).join("\n  ");
  return `<section class="page" style="${pageStyle(page)}">\n  ${inner}\n</section>`;
}

// ─── Global styles ────────────────────────────────────────────────────────────

const GLOBAL_CSS = `
* { margin: 0; padding: 0; box-sizing: border-box; }
body { background: white; }
.page { page-break-after: always; }
.page:last-child { page-break-after: auto; }
`;

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Convert a TemplateDoc (JSON editor format) to an HTML string compatible
 * with the existing PDF pipeline (card-pdf-generator.ts).
 *
 * {{var}} placeholders inside TextElement.content are passed through unchanged;
 * they are substituted later by lib/template-engine.ts at render time.
 *
 * Pass `opts.customFonts` to inject @font-face declarations for custom fonts
 * uploaded as assets. The font URLs are absolute so they work in iframes.
 */
/** Walk the doc and collect Google Font families referenced by text elements. */
function googleFontImportsForDoc(doc: TemplateDoc): string {
  const referenced = new Set<string>();
  const googleFamilies = new Set(GOOGLE_FONTS.map((f) => f.family));
  for (const page of doc.pages) {
    for (const el of page.elements) {
      if (el.type === "text") {
        const family = (el as TextElement).fontFamily;
        if (googleFamilies.has(family)) referenced.add(family);
      }
    }
  }
  return googleFontsImportCss(Array.from(referenced));
}

export function templateDocToHtml(doc: TemplateDoc, opts?: { customFonts?: CustomFont[] }): string {
  const pages = doc.pages.map(renderPage).join("\n");
  const customFonts = opts?.customFonts ?? [];
  const fontFaceCss = buildFontFaceCss(customFonts);
  const googleImports = googleFontImportsForDoc(doc);
  const prefixCss = [googleImports, fontFaceCss].filter(Boolean).join("\n");
  const styleBlock = prefixCss ? `${prefixCss}\n${GLOBAL_CSS}` : GLOBAL_CSS;

  // Only emit the fit script when at least one element needs it
  const fitScript = docHasFitElements(doc) ? FIT_TEXT_SCRIPT : "";

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>${styleBlock}</style>
</head>
<body>
${pages}
${fitScript}</body>
</html>`;
}
