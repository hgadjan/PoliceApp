export const MM_PER_INCH = 25.4;
export const PX_PER_MM_AT_96DPI = 96 / MM_PER_INCH; // ~3.78

export function mmToPx(mm: number, pxPerMm: number): number {
  return mm * pxPerMm;
}

export function ptToPx(pt: number, pxPerMm: number): number {
  // 1pt = 1/72 inch = 25.4/72 mm
  return (pt * (25.4 / 72)) * pxPerMm;
}
