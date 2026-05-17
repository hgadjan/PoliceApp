import { api } from "./client";

export interface Stats {
  total: number;
  actifs: number;
  retraites: number;
  suspendus: number;
  par_grade: { grade_id: number; libelle: string; count: number }[];
}
export const statsApi = {
  get: () => api<Stats>("/api/stats"),
};
