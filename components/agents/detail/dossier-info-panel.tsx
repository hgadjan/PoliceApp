"use client";
import dayjs from "dayjs";
import type { Agent } from "@/types/agent";
import type { Grade } from "@/types/grade";
import type { Corps } from "@/types/corps";
import styles from "./dossier.module.css";

interface Props {
  agent: Agent;
  grade?: Grade;
  corps?: Corps;
}

function fmt(iso?: string | null): string {
  return iso ? dayjs(iso).format("DD.MM.YYYY") : "—";
}

export function DossierInfoPanel({ agent, grade, corps }: Props) {
  return (
    <div className={styles.panel}>
      <h3 className={styles.panelTitle}>Identité &amp; Service</h3>

      <div className={styles.row}>
        <span className={styles.rowLabel}>Sexe</span>
        <span className={styles.rowValue}>{agent.sexe === "M" ? "Masculin" : agent.sexe === "F" ? "Féminin" : "—"}</span>
      </div>

      <div className={styles.row}>
        <span className={styles.rowLabel}>Né le</span>
        <span className={styles.rowValue}>
          {fmt(agent.date_naissance)}
          {agent.lieu_naissance ? ` — ${agent.lieu_naissance}` : ""}
        </span>
      </div>

      <div className={styles.row}>
        <span className={styles.rowLabel}>Groupe sang.</span>
        <span className={styles.rowValue}>{agent.groupe_sanguin ?? "—"}</span>
      </div>

      <div className={styles.row}>
        <span className={styles.rowLabel}>Grade</span>
        <span className={styles.rowValue}>{grade?.libelle ?? "—"}</span>
      </div>

      <div className={styles.row}>
        <span className={styles.rowLabel}>Corps</span>
        <span className={styles.rowValue}>{corps?.libelle ?? "—"}</span>
      </div>

      <div className={styles.row}>
        <span className={styles.rowLabel}>Affectation</span>
        <span className={styles.rowValue}>{agent.service ?? "—"}</span>
      </div>

      <div className={styles.row}>
        <span className={styles.rowLabel}>Téléphone</span>
        <span className={styles.rowValue}>{agent.telephone ?? "—"}</span>
      </div>

      <div className={styles.row}>
        <span className={styles.rowLabel}>Enregistré le</span>
        <span className={styles.rowValue}>{fmt(agent.created_at)}</span>
      </div>
    </div>
  );
}
