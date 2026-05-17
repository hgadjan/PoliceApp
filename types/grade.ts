export interface Grade {
  id: number;
  libelle: string;
  corps_id: number | null;
  ordre: number;
  created_at: string;
}
export interface GradeInput {
  libelle: string;
  corps_id?: number | null;
  ordre?: number;
}
