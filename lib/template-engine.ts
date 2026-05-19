// lib/template-engine.ts
import type { Agent } from "@/types/agent";
import type { Grade } from "@/types/grade";
import type { Corps } from "@/types/corps";
import { API_BASE } from "@/lib/api/client";
import { formatDate } from "./format";
import dayjs from "dayjs";

export interface TemplateVars {
  matricule: string;
  nom: string;
  prenom: string;
  sexe: string;
  sexe_code: string;
  date_naissance: string;
  date_naissance_iso: string;
  lieu_naissance: string;
  groupe_sanguin: string;
  telephone: string;
  age: string;
  grade_libelle: string;
  grade_libelle_upper: string;
  corps_libelle: string;
  service: string;
  statut: string;
  num_carte: string;
  date_emission: string;
  date_emission_iso: string;
  lieu_emission: string;
  photo_url: string;
}

const SEXE_LABEL: Record<string, string> = { M: "Masculin", F: "Féminin" };
const STATUT_LABEL: Record<string, string> = { ACTIF: "Actif", RETRAITE: "Retraité", SUSPENDU: "Suspendu" };

export function buildTemplateVars(
  agent: Agent,
  grade?: Grade,
  corps?: Corps,
  options?: { lieu_emission?: string }
): TemplateVars {
  const today = dayjs();
  const ageYears = agent.date_naissance ? today.diff(dayjs(agent.date_naissance), "year") : 0;
  return {
    matricule: agent.matricule ?? "",
    nom: agent.nom ?? "",
    prenom: agent.prenom ?? "",
    sexe: SEXE_LABEL[agent.sexe] ?? "",
    sexe_code: agent.sexe ?? "",
    date_naissance: formatDate(agent.date_naissance),
    date_naissance_iso: agent.date_naissance ?? "",
    lieu_naissance: agent.lieu_naissance ?? "",
    groupe_sanguin: agent.groupe_sanguin ?? "",
    telephone: agent.telephone ?? "",
    age: String(ageYears),
    grade_libelle: grade?.libelle ?? "",
    grade_libelle_upper: (grade?.libelle ?? "").toUpperCase(),
    corps_libelle: corps?.libelle ?? "",
    service: agent.service ?? "",
    statut: STATUT_LABEL[agent.statut] ?? "",
    num_carte: agent.num_carte ?? "",
    date_emission: today.format("DD/MM/YYYY"),
    date_emission_iso: today.format("YYYY-MM-DD"),
    lieu_emission: options?.lieu_emission ?? "Niamey",
    photo_url: agent.photo_path
      ? `${API_BASE}/api/photos/${encodeURIComponent(agent.matricule)}`
      : "",
  };
}

export function substituteVariables(html: string, vars: Record<string, string>): string {
  let result = html;
  // Pass 0 (NEW): {{#if var}}...{{/if}} blocks
  // Removes the entire block (including delimiters) if var is empty.
  result = result.replace(
    /\{\{\s*#if\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}([\s\S]*?)\{\{\s*\/if\s*\}\}/g,
    (_match, varName, inner) => {
      const val = Object.prototype.hasOwnProperty.call(vars, varName) ? vars[varName] : "";
      return String(val).trim() !== "" ? inner : "";
    }
  );
  // 1. {{ var }}
  result = result.replace(/\{\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}\}/g, (match, name) => {
    return Object.prototype.hasOwnProperty.call(vars, name) ? vars[name] : match;
  });
  // 2. ${var}
  result = result.replace(/\$\{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\}/g, (match, name) => {
    return Object.prototype.hasOwnProperty.call(vars, name) ? vars[name] : match;
  });
  // 3. $var with word boundary
  result = result.replace(/\$([a-zA-Z_][a-zA-Z0-9_]*)\b/g, (match, name) => {
    return Object.prototype.hasOwnProperty.call(vars, name) ? vars[name] : match;
  });
  return result;
}

export function renderAgentTemplate(
  html: string,
  agent: Agent,
  grade?: Grade,
  corps?: Corps,
  options?: { lieu_emission?: string }
): string {
  const vars = buildTemplateVars(agent, grade, corps, options);
  return substituteVariables(html, vars as unknown as Record<string, string>);
}
