"use client";
import { useEffect, useRef, useState } from "react";
import { IconEye, IconId } from "@tabler/icons-react";
import type { Agent } from "@/types/agent";
import type { Grade } from "@/types/grade";
import type { Corps } from "@/types/corps";
import { templatesApi } from "@/lib/api/templates";
import { renderAgentTemplate } from "@/lib/template-engine";
import styles from "./dossier.module.css";

interface Props {
  agent: Agent;
  grade?: Grade;
  corps?: Corps;
  onOpenPreview: () => void;
  onRegenerate: () => void;
  regenerating: boolean;
}

export function DossierCardPreview({
  agent,
  grade,
  corps,
  onOpenPreview,
  onRegenerate,
  regenerating,
}: Props) {
  const [html, setHtml] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "no-template">("loading");
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    let cancelled = false;
    setState("loading");
    templatesApi
      .getDefault()
      .then((tpl) => {
        if (cancelled) return;
        const previewAgent = { ...agent, num_carte: agent.num_carte ?? "NE-POL-XXXXXXX" };
        const rendered = renderAgentTemplate(tpl.html, previewAgent, grade, corps);
        // Lay the two pages (recto/verso) side-by-side instead of stacked
        const sideBySideCss = `<style>
          body { display: flex; flex-direction: row; gap: 10px; margin: 0; padding: 0; align-items: flex-start; }
          .page { page-break-after: auto !important; break-after: auto !important; flex-shrink: 0; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.12); }
        </style>`;
        const withLayout = rendered.includes("</head>")
          ? rendered.replace("</head>", `${sideBySideCss}</head>`)
          : `${sideBySideCss}${rendered}`;
        setHtml(withLayout);
        setState("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setState("no-template");
      });
    return () => {
      cancelled = true;
    };
  }, [agent, grade, corps]);

  useEffect(() => {
    if (state !== "ready" || !html || !iframeRef.current) return;
    const doc = iframeRef.current.contentDocument;
    if (!doc) return;
    doc.open();
    doc.write(html);
    doc.close();
  }, [html, state]);

  return (
    <div className={styles.panel}>
      <h3 className={styles.panelTitle}>Carte officielle</h3>

      <div
        className={styles.cardSlot}
        onClick={state === "ready" ? onOpenPreview : undefined}
        role={state === "ready" ? "button" : undefined}
        tabIndex={state === "ready" ? 0 : undefined}
        onKeyDown={state === "ready" ? (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpenPreview();
          }
        } : undefined}
        style={state === "ready" ? undefined : { cursor: "default" }}
      >
        {state === "loading" && (
          <div className={styles.cardPlaceholder}>Chargement…</div>
        )}
        {state === "ready" && (
          <iframe
            ref={iframeRef}
            className={styles.cardIframe}
            title="Aperçu carte"
            sandbox="allow-same-origin"
          />
        )}
        {state === "no-template" && (
          <div className={styles.cardPlaceholder}>
            Aucun template par défaut.
            <br />
            <a href="/templates/" style={{ color: "var(--stamp)", textDecoration: "underline" }}>
              Configurer un template →
            </a>
          </div>
        )}
      </div>

      <div className={styles.cardActions}>
        <button
          type="button"
          className={styles.btn}
          onClick={onOpenPreview}
          disabled={state !== "ready"}
        >
          <IconEye size={14} /> Aperçu
        </button>
        <button
          type="button"
          className={`${styles.btn} ${styles.btnPrim}`}
          onClick={onRegenerate}
          disabled={regenerating}
        >
          <IconId size={14} /> {agent.num_carte ? "Réimprimer" : "Générer"}
        </button>
      </div>
    </div>
  );
}
