/**
 * Snap-to-grid helpers for the visual template editor.
 * All public functions work in millimetres; conversion to/from px happens at call sites.
 */

/**
 * Snap a value (in mm) to the nearest grid step.
 * If stepMm is 0 or negative, the value is returned unchanged.
 */
export function snapMm(value: number, stepMm: number): number {
  if (stepMm <= 0) return value;
  return Math.round(value / stepMm) * stepMm;
}

/**
 * Snap a px value to the nearest grid step (given stepPx).
 */
export function snapPx(valuePx: number, stepPx: number): number {
  if (stepPx <= 0) return valuePx;
  return Math.round(valuePx / stepPx) * stepPx;
}
