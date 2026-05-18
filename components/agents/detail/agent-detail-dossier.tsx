"use client";
import type { Agent } from "@/types/agent";
import { DossierKpis } from "./dossier-kpis";
import styles from "./dossier.module.css";

export function AgentDetailDossier({ agent }: { agent: Agent }) {
  return (
    <div className={styles.dossier}>
      <h1 style={{ fontFamily: "var(--mono)", margin: 0 }}>
        {agent.nom} {agent.prenom}
      </h1>
      <DossierKpis agent={agent} />
    </div>
  );
}
