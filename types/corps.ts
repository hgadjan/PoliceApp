export interface Corps {
  id: number;
  libelle: string;
  ordre: number;
  created_at: string;
}
export interface CorpsInput {
  libelle: string;
  ordre?: number;
}
