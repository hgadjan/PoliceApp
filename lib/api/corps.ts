import { api } from "./client";
import type { Corps, CorpsInput } from "@/types/corps";

export const corpsApi = {
  list: () => api<Corps[]>("/api/corps"),
  create: (data: CorpsInput) => api<Corps>("/api/corps", { method: "POST", body: JSON.stringify(data) }),
  patch: (id: number, data: CorpsInput) => api<Corps>(`/api/corps/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  remove: (id: number) => api<void>(`/api/corps/${id}`, { method: "DELETE" }),
};
