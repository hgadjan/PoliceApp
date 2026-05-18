import type { TemplateDoc } from "@/types/template-editor";

/**
 * Parse an HTML string back into a TemplateDoc.
 * TODO: implement full parsing. Out of scope for E1.
 * For now, returns null — the UI gracefully falls back to "HTML-only" templates.
 */
export function htmlToTemplateDoc(_html: string): TemplateDoc | null {
  // TODO: parse HTML back into TemplateDoc. Out of scope for E1.
  return null;
}
