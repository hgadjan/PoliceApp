export type Sexe = "M" | "F";
export type GroupeSanguin = "A+" | "A-" | "B+" | "B-" | "AB+" | "AB-" | "O+" | "O-";
export type Statut = "ACTIF" | "RETRAITE" | "SUSPENDU";

export interface Agent {
  id: number;
  matricule: string;
  nom: string;
  prenom: string;
  date_naissance: string;
  lieu_naissance: string | null;
  sexe: Sexe;
  groupe_sanguin: GroupeSanguin | null;
  grade_id: number;
  service: string | null;
  telephone: string | null;
  photo_path: string | null;
  statut: Statut;
  num_carte: string | null;
  created_at: string;
  updated_at: string;
}

export interface AgentInput {
  matricule: string;
  nom: string;
  prenom: string;
  date_naissance: string;
  lieu_naissance?: string | null;
  sexe: Sexe;
  groupe_sanguin?: GroupeSanguin | null;
  grade_id: number;
  service?: string | null;
  telephone?: string | null;
  statut?: Statut;
}

export interface PaginatedAgents {
  items: Agent[];
  total: number;
  page: number;
  page_size: number;
}

export interface ListAgentsParams {
  search?: string;
  grade?: number;
  statut?: Statut;
  page?: number;
  page_size?: number;
}
