"use client";
import dayjs from "dayjs";
import type { Agent } from "@/types/agent";
import styles from "./dossier.module.css";

function ageYears(iso?: string | null): number | null {
  if (!iso) return null;
  return dayjs().diff(dayjs(iso), "year");
}

export function DossierKpis({ agent }: { agent: Agent }) {
  const age = ageYears(agent.date_naissance);
  const seniority = ageYears(agent.created_at);
  const cardOk = Boolean(agent.num_carte);

  return (
    <div className={styles.kpis}>
      <div className={styles.kpi}>
        <div className={styles.kpiLabel}>Âge</div>
        <div className={styles.kpiValue}>{age != null ? `${age} ans` : "—"}</div>
        <div className={styles.kpiSub}>
          {agent.date_naissance ? `né le ${dayjs(agent.date_naissance).format("DD.MM.YYYY")}` : ""}
        </div>
      </div>

      <div className={styles.kpi}>
        <div className={styles.kpiLabel}>Ancienneté</div>
        <div className={styles.kpiValue}>{seniority != null ? `${seniority} ans` : "—"}</div>
        <div className={styles.kpiSub}>
          {agent.created_at ? `depuis ${dayjs(agent.created_at).format("DD.MM.YYYY")}` : ""}
        </div>
      </div>

      <div className={styles.kpi}>
        <div className={styles.kpiLabel}>Groupe sang.</div>
        <div className={styles.kpiValue}>{agent.groupe_sanguin ?? "—"}</div>
        <div className={styles.kpiSub}>&nbsp;</div>
      </div>

      <div className={styles.kpi}>
        <div className={styles.kpiLabel}>Carte</div>
        <div className={`${styles.kpiValue} ${cardOk ? styles.kpiValueOk : ""}`}>
          {cardOk ? "✓ OK" : "— Non émise"}
        </div>
        <div className={styles.kpiSub}>
          {cardOk ? agent.num_carte : "à générer"}
        </div>
      </div>
    </div>
  );
}
