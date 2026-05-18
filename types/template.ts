// types/template.ts
export interface Template {
  id: number;
  nom: string;
  description: string | null;
  html: string;
  json: string | null;
  par_defaut: boolean;
  created_at: string;
  updated_at: string;
}

export interface TemplateInput {
  nom: string;
  description?: string | null;
  html: string;
  json?: string | null;
  par_defaut?: boolean;
}

export interface TemplatePatch {
  nom?: string;
  description?: string | null;
  html?: string;
  json?: string | null;
  par_defaut?: boolean;
}

export interface TemplateAsset {
  filename: string;
  size: number;
}
