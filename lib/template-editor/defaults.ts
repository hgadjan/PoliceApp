import type { TemplateDoc } from "@/types/template-editor";

/**
 * Returns a fresh empty TemplateDoc with two default pages (Recto / Verso).
 */
export function newTemplate(): TemplateDoc {
  return {
    version: 1,
    pages: [
      { id: "p1", name: "Recto", widthMm: 54, heightMm: 85.6, elements: [] },
      { id: "p2", name: "Verso", widthMm: 54, heightMm: 85.6, elements: [] },
    ],
  };
}

/**
 * Generate a unique element ID.
 */
export function newElementId(): string {
  return `el_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
