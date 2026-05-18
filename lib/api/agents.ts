import { api, buildQs, API_BASE } from "./client";
import type { Agent, AgentInput, PaginatedAgents, ListAgentsParams } from "@/types/agent";

export const agentsApi = {
  list: (params: ListAgentsParams = {}) => api<PaginatedAgents>(`/api/agents${buildQs(params)}`),
  get: (id: number) => api<Agent>(`/api/agents/${id}`),
  getByMatricule: (m: string) => api<Agent>(`/api/agents/by-matricule/${encodeURIComponent(m)}`),
  create: (data: AgentInput) => api<Agent>("/api/agents", { method: "POST", body: JSON.stringify(data) }),
  patch: (id: number, data: Partial<AgentInput>) => api<Agent>(`/api/agents/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  remove: (id: number) => api<void>(`/api/agents/${id}`, { method: "DELETE" }),
  uploadPhoto: (matricule: string, file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return api<{ photo_path: string }>(`/api/photos/${encodeURIComponent(matricule)}`, { method: "POST", body: fd });
  },
  photoUrl: (matricule: string) => `${API_BASE}/api/photos/${encodeURIComponent(matricule)}`,
  generateCard: (id: number) =>
    api<Agent>(`/api/agents/${id}/generate-card`, { method: "POST" }),
};
