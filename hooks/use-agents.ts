"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { agentsApi } from "@/lib/api/agents";
import type { AgentInput, ListAgentsParams } from "@/types/agent";

export function useAgents(params: ListAgentsParams = {}) {
  return useQuery({ queryKey: ["agents", params], queryFn: () => agentsApi.list(params) });
}
export function useAgent(id: number | null) {
  return useQuery({ queryKey: ["agent", id], queryFn: () => agentsApi.get(id!), enabled: id != null });
}
export function useCreateAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: AgentInput) => agentsApi.create(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["agents"] }); qc.invalidateQueries({ queryKey: ["stats"] }); },
  });
}
export function useUpdateAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<AgentInput> }) => agentsApi.patch(id, data),
    onSuccess: (_, vars) => { qc.invalidateQueries({ queryKey: ["agents"] }); qc.invalidateQueries({ queryKey: ["agent", vars.id] }); },
  });
}
export function useDeleteAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => agentsApi.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["agents"] }); qc.invalidateQueries({ queryKey: ["stats"] }); },
  });
}
export function useGenerateCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => agentsApi.generateCard(id),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ["agents"] });
      qc.invalidateQueries({ queryKey: ["agent", id] });
    },
  });
}
