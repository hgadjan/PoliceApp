"use client";
import Link from "next/link";
import dayjs from "dayjs";
import { IconPencil, IconEye, IconId } from "@tabler/icons-react";
import type { Agent } from "@/types/agent";
import type { Grade } from "@/types/grade";
import type { Corps } from "@/types/corps";
import { agentsApi } from "@/lib/api/agents";
import { initials } from "@/lib/format";
import styles from "./dossier.module.css";

interface Props {
  agent: Agent;
  grade?: Grade;
  corps?: Corps;
  onOpenPreview: () => void;
  onRegenerate: () => void;
  regenerating: boolean;
}

const STATUS_LABEL: Record<Agent["statut"], string> = {
  ACTIF: "● EN SERVICE",
  RETRAITE: "RETRAITÉ",
  SUSPENDU: "SUSPENDU",
};

export function DossierHero({
  agent,
  grade,
  corps,
  onOpenPreview,
  onRegenerate,
  regenerating,
}: Props) {
  const photoSrc = agent.photo_path ? agentsApi.photoUrl(agent.matricule) : null;
  const dossierNum = `DOSS-${agent.matricule}-PN`;
  const filedOn = agent.created_at ? dayjs(agent.created_at).format("DD.MM.YYYY") : "—";

  return (
    <>
      <div className={styles.stamp} aria-hidden="true">
        CONFIDENTIEL
        <span className={styles.stampSub}>POLICE NATIONALE</span>
      </div>

      <div className={styles.ministry}>
        République du Niger · Ministère de l&apos;Intérieur · Direction Générale
      </div>

      <div className={styles.bandeau}>
        <div className={styles.bandeauTitle}>DOSSIER PERSONNEL</div>
        <div className={styles.bandeauDno}>N° {dossierNum} · {filedOn}</div>
      </div>

      <div className={styles.hero}>
        <div>
          <div className={styles.photoCard}>
            <div className={styles.photoFrame}>
              {photoSrc ? (
                <img src={photoSrc} alt={`${agent.nom} ${agent.prenom}`} />
              ) : (
                <span>{initials(agent.nom, agent.prenom)}</span>
              )}
            </div>
            <div className={styles.photoCaption}>— ID PHOTO —</div>
          </div>
        </div>

        <div>
          <h1 className={styles.heroName}>
            {agent.nom}, {agent.prenom}
          </h1>
          <p className={styles.heroGrade}>
            {grade?.libelle ?? "Grade inconnu"}
            {corps ? ` — ${corps.libelle}` : ""}
          </p>
          <p className={styles.heroIds}>
            MATRICULE : <strong>{agent.matricule}</strong>
            {agent.num_carte ? <> &nbsp;|&nbsp; CARTE : <strong>{agent.num_carte}</strong></> : null}
          </p>
          <span className={styles.statusPill} data-statut={agent.statut}>
            {STATUS_LABEL[agent.statut]}
          </span>

          <div className={styles.heroActions}>
            <Link
              href={`/agents/modifier?id=${agent.id}`}
              className={styles.btn}
              style={{ textDecoration: "none" }}
            >
              <IconPencil size={14} /> Modifier
            </Link>
            <button type="button" className={styles.btn} onClick={onOpenPreview}>
              <IconEye size={14} /> Aperçu
            </button>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnPrim}`}
              onClick={onRegenerate}
              disabled={regenerating}
            >
              <IconId size={14} /> Générer carte
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
