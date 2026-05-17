import { api } from "./client";
import type { Grade, GradeInput } from "@/types/grade";

export const gradesApi = {
  list: () => api<Grade[]>("/api/grades"),
  create: (data: GradeInput) => api<Grade>("/api/grades", { method: "POST", body: JSON.stringify(data) }),
  patch: (id: number, data: GradeInput) => api<Grade>(`/api/grades/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  remove: (id: number) => api<void>(`/api/grades/${id}`, { method: "DELETE" }),
};
