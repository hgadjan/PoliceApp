"use client";
import { useState } from "react";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import type { Agent } from "@/types/agent";
import { useGrades } from "@/hooks/use-grades";
import { useCorps } from "@/hooks/use-corps";
import { useGenerateCard } from "@/hooks/use-agents";
import { templatesApi } from "@/lib/api/templates";
import { renderAgentTemplate } from "@/lib/template-engine";
import { generateCardPdf, downloadPdf } from "@/lib/card-pdf-generator";
import { CardPreviewModal } from "../card-preview-modal";
import { DossierHero } from "./dossier-hero";
import { DossierKpis } from "./dossier-kpis";
import { DossierInfoPanel } from "./dossier-info-panel";
import { DossierCardPreview } from "./dossier-card-preview";
import styles from "./dossier.module.css";

export function AgentDetailDossier({ agent }: { agent: Agent }) {
  const { data: grades } = useGrades();
  const { data: corps } = useCorps();
  const grade = grades?.find((g) => g.id === agent.grade_id);
  const corpsObj = grade?.corps_id ? corps?.find((c) => c.id === grade.corps_id) : undefined;

  const [previewOpen, { open: openPreview, close: closePreview }] = useDisclosure(false);
  const generate = useGenerateCard();
  const [generating, setGenerating] = useState(false);

  const handleRegenerate = async () => {
    setGenerating(true);
    try {
      const updated = await generate.mutateAsync(agent.id);
      let template;
      try {
        template = await templatesApi.getDefault();
      } catch {
        notifications.show({
          color: "red",
          title: "Aucun template",
          message: "Aucun template par défaut. Importez-en un dans /templates et marquez-le par défaut.",
        });
        return;
      }
      const html = renderAgentTemplate(template.html, updated, grade, corpsObj);
      const pdfBytes = await generateCardPdf(html, { pageWidthMm: 54, pageHeightMm: 85.6 });
      downloadPdf(pdfBytes, `carte-${updated.matricule}.pdf`);
      notifications.show({ color: "green", message: `Carte ${updated.num_carte} générée` });
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className={styles.dossier}>
      <DossierHero
        agent={agent}
        grade={grade}
        corps={corpsObj}
        onOpenPreview={openPreview}
        onRegenerate={handleRegenerate}
        regenerating={generating}
      />

      <DossierKpis agent={agent} />

      <div className={styles.twoCol}>
        <DossierInfoPanel agent={agent} grade={grade} corps={corpsObj} />
        <DossierCardPreview
          agent={agent}
          grade={grade}
          corps={corpsObj}
          onOpenPreview={openPreview}
          onRegenerate={handleRegenerate}
          regenerating={generating}
        />
      </div>

      <CardPreviewModal
        agent={agent}
        grade={grade}
        corps={corpsObj}
        opened={previewOpen}
        onClose={closePreview}
      />
    </div>
  );
}
