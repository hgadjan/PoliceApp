"use client";
import type { Agent } from "@/types/agent";
import { useGrades } from "@/hooks/use-grades";
import { useCorps } from "@/hooks/use-corps";
import { DossierKpis } from "./dossier-kpis";
import { DossierInfoPanel } from "./dossier-info-panel";
import styles from "./dossier.module.css";

export function AgentDetailDossier({ agent }: { agent: Agent }) {
  const { data: grades } = useGrades();
  const { data: corps } = useCorps();
  const grade = grades?.find((g) => g.id === agent.grade_id);
  const corpsObj = grade?.corps_id ? corps?.find((c) => c.id === grade.corps_id) : undefined;

  return (
    <div className={styles.dossier}>
      <h1 style={{ fontFamily: "var(--mono)", margin: 0 }}>
        {agent.nom} {agent.prenom}
      </h1>
      <DossierKpis agent={agent} />
      <DossierInfoPanel agent={agent} grade={grade} corps={corpsObj} />
    </div>
  );
}
