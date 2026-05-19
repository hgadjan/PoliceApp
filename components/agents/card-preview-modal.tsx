"use client";
import { useEffect, useRef, useState } from "react";
import { Modal, Loader, Box, Text, Group, Button, Alert } from "@mantine/core";
import { IconDownload, IconAlertCircle } from "@tabler/icons-react";
import { notifications } from "@mantine/notifications";
import { templatesApi } from "@/lib/api/templates";
import { renderAgentTemplate } from "@/lib/template-engine";
import { generateCardPdf, downloadPdf } from "@/lib/card-pdf-generator";
import type { Agent } from "@/types/agent";
import type { Grade } from "@/types/grade";
import type { Corps } from "@/types/corps";

interface Props {
  agent: Agent;
  grade?: Grade;
  corps?: Corps;
  opened: boolean;
  onClose: () => void;
}

export function CardPreviewModal({ agent, grade, corps, opened, onClose }: Props) {
  const [html, setHtml] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!opened) {
      setHtml(null);
      setErr(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setErr(null);
    templatesApi
      .getDefault()
      .then((tpl) => {
        if (cancelled) return;
        const previewAgent = { ...agent, num_carte: agent.num_carte ?? "NE-POL-XXXXXXX" };
        const rendered = renderAgentTemplate(tpl.html, previewAgent, grade, corps);
        // Lay the two pages (recto/verso) side-by-side instead of stacked
        const sideBySideCss = `<style>
          body { display: flex; flex-direction: row; gap: 12px; margin: 0; padding: 0; align-items: flex-start; justify-content: center; }
          .page { page-break-after: auto !important; break-after: auto !important; flex-shrink: 0; box-shadow: 0 2px 10px rgba(15, 23, 42, 0.15); }
        </style>`;
        const withLayout = rendered.includes("</head>")
          ? rendered.replace("</head>", `${sideBySideCss}</head>`)
          : `${sideBySideCss}${rendered}`;
        setHtml(withLayout);
      })
      .catch(() => {
        if (cancelled) return;
        setErr("Aucun template par défaut. Importez-en un dans /templates et marquez-le par défaut.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [opened, agent, grade, corps]);

  useEffect(() => {
    if (!html || !iframeRef.current) return;
    const doc = iframeRef.current.contentDocument;
    if (!doc) return;
    doc.open();
    doc.write(html);
    doc.close();
    const resize = () => {
      const iframe = iframeRef.current;
      if (!iframe || !iframe.contentDocument) return;
      iframe.style.height = `${iframe.contentDocument.body.scrollHeight + 8}px`;
    };
    iframeRef.current.onload = resize;
    setTimeout(resize, 250);
  }, [html]);

  const handleDownload = async () => {
    if (!html) return;
    setDownloading(true);
    try {
      const bytes = await generateCardPdf(html, { pageWidthMm: 54, pageHeightMm: 85.6 });
      downloadPdf(bytes, `apercu-${agent.matricule}.pdf`);
      notifications.show({ color: "green", message: "PDF d'aperçu téléchargé" });
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Modal opened={opened} onClose={onClose} title="Aperçu de la carte" size="xl" centered>
      {!agent.num_carte && (
        <Alert color="blue" variant="light" icon={<IconAlertCircle size={16} />} mb="md">
          Numéro de carte non assigné. L'aperçu utilise un placeholder « NE-POL-XXXXXXX ». Cliquez sur « Générer carte » pour assigner un numéro réel.
        </Alert>
      )}

      {loading && (
        <Box ta="center" py="xl"><Loader /></Box>
      )}

      {err && !loading && (
        <Alert color="red" variant="light" icon={<IconAlertCircle size={16} />}>
          {err}
        </Alert>
      )}

      {html && !loading && (
        <>
          <Box
            style={{
              background: "#f1f5f9",
              padding: "20px",
              borderRadius: 8,
              display: "flex",
              justifyContent: "center",
            }}
          >
            <iframe
              ref={iframeRef}
              style={{
                width: "100%",
                maxWidth: 440,
                minHeight: "90mm",
                border: "none",
                background: "transparent",
              }}
              title="Aperçu carte"
              sandbox="allow-same-origin"
            />
          </Box>
          <Text size="xs" c="dimmed" ta="center" mt="xs">
            Recto &amp; verso côte à côte (54 × 85.6 mm chacune). Rendu PDF identique.
          </Text>
          <Group justify="flex-end" mt="md">
            <Button variant="default" onClick={onClose}>Fermer</Button>
            <Button
              leftSection={<IconDownload size={14} />}
              variant="default"
              onClick={handleDownload}
              loading={downloading}
            >
              Télécharger l'aperçu (PDF)
            </Button>
          </Group>
        </>
      )}
    </Modal>
  );
}
