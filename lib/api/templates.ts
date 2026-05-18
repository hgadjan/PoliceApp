// lib/api/templates.ts
import { api, API_BASE } from "@/lib/api/client";
import type { Template, TemplateInput, TemplatePatch, TemplateAsset } from "@/types/template";

export const templatesApi = {
  list: () => api<Template[]>("/api/templates"),
  get: (id: number) => api<Template>(`/api/templates/${id}`),
  getDefault: () => api<Template>("/api/templates/default"),
  create: (data: TemplateInput) =>
    api<Template>("/api/templates", { method: "POST", body: JSON.stringify(data) }),
  patch: (id: number, data: TemplatePatch) =>
    api<Template>(`/api/templates/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  remove: (id: number) => api<void>(`/api/templates/${id}`, { method: "DELETE" }),
  importHtml: (nom: string, file: File, description?: string) => {
    const fd = new FormData();
    fd.append("nom", nom);
    if (description) fd.append("description", description);
    fd.append("file", file);
    return api<Template>("/api/templates/import-html", { method: "POST", body: fd });
  },
  importJson: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return api<Template>("/api/templates/import-json", { method: "POST", body: fd });
  },
  exportHtmlUrl: (id: number) => `${API_BASE}/api/templates/${id}/export-html`,
  exportJsonUrl: (id: number) => `${API_BASE}/api/templates/${id}/export-json`,
  listAssets: () => api<TemplateAsset[]>("/api/templates/assets"),
  uploadAsset: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return api<{ filename: string }>("/api/templates/assets", { method: "POST", body: fd });
  },
  removeAsset: (filename: string) =>
    api<void>(`/api/templates/assets/${encodeURIComponent(filename)}`, { method: "DELETE" }),
  assetUrl: (filename: string) =>
    `${API_BASE}/api/templates/assets/${encodeURIComponent(filename)}`,
};
