"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { corpsApi } from "@/lib/api/corps";
import type { CorpsInput } from "@/types/corps";

export function useCorps() { return useQuery({ queryKey: ["corps"], queryFn: corpsApi.list }); }
export function useCreateCorps() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (d: CorpsInput) => corpsApi.create(d), onSuccess: () => qc.invalidateQueries({ queryKey: ["corps"] }) });
}
export function useUpdateCorps() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: ({ id, data }: { id: number; data: CorpsInput }) => corpsApi.patch(id, data), onSuccess: () => qc.invalidateQueries({ queryKey: ["corps"] }) });
}
export function useDeleteCorps() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (id: number) => corpsApi.remove(id), onSuccess: () => qc.invalidateQueries({ queryKey: ["corps"] }) });
}
