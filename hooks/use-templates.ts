"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { templatesApi } from "@/lib/api/templates";
import type { TemplateInput, TemplatePatch } from "@/types/template";

export function useTemplates() {
  return useQuery({ queryKey: ["templates"], queryFn: templatesApi.list });
}

export function useDefaultTemplate() {
  return useQuery({
    queryKey: ["template", "default"],
    queryFn: templatesApi.getDefault,
    retry: false,
  });
}

export function useTemplate(id: number | null) {
  return useQuery({
    queryKey: ["template", id],
    queryFn: () => templatesApi.get(id!),
    enabled: id !== null,
    retry: false,
  });
}

export function useCreateTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: TemplateInput) => templatesApi.create(d),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["templates"] });
      qc.invalidateQueries({ queryKey: ["template", "default"] });
    },
  });
}

export function useUpdateTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: TemplatePatch }) => templatesApi.patch(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["templates"] });
      qc.invalidateQueries({ queryKey: ["template", "default"] });
    },
  });
}

export function useDeleteTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => templatesApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["templates"] });
      qc.invalidateQueries({ queryKey: ["template", "default"] });
    },
  });
}

export function useImportTemplateHtml() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ nom, file, description }: { nom: string; file: File; description?: string }) =>
      templatesApi.importHtml(nom, file, description),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["templates"] }),
  });
}

export function useImportTemplateJson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => templatesApi.importJson(file),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["templates"] }),
  });
}

export function useTemplateAssets() {
  return useQuery({ queryKey: ["template-assets"], queryFn: templatesApi.listAssets });
}

export function useUploadAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => templatesApi.uploadAsset(file),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["template-assets"] }),
  });
}

export function useDeleteAsset() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (filename: string) => templatesApi.removeAsset(filename),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["template-assets"] }),
  });
}
