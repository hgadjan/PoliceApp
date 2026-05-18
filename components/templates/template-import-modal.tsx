"use client";
import { useState } from "react";
import { Modal, Tabs, TextInput, FileInput, Textarea, Button, Group, Text } from "@mantine/core";
import { IconUpload, IconFileImport } from "@tabler/icons-react";
import { notifications } from "@mantine/notifications";
import { useImportTemplateHtml, useImportTemplateJson } from "@/hooks/use-templates";

interface Props { opened: boolean; onClose: () => void; }

export function TemplateImportModal({ opened, onClose }: Props) {
  const [tab, setTab] = useState<string | null>("html");
  const [nom, setNom] = useState("");
  const [description, setDescription] = useState("");
  const [htmlFile, setHtmlFile] = useState<File | null>(null);
  const [jsonFile, setJsonFile] = useState<File | null>(null);

  const importHtml = useImportTemplateHtml();
  const importJson = useImportTemplateJson();
  const busy = importHtml.isPending || importJson.isPending;

  const handleHtml = async () => {
    if (!nom.trim() || !htmlFile) {
      notifications.show({ color: "red", message: "Saisissez un nom et choisissez un fichier .html." });
      return;
    }
    try {
      await importHtml.mutateAsync({ nom: nom.trim(), file: htmlFile, description: description.trim() || undefined });
      notifications.show({ color: "green", message: "Template importé" });
      setNom(""); setDescription(""); setHtmlFile(null);
      onClose();
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    }
  };

  const handleJson = async () => {
    if (!jsonFile) {
      notifications.show({ color: "red", message: "Choisissez un fichier .json." });
      return;
    }
    try {
      await importJson.mutateAsync(jsonFile);
      notifications.show({ color: "green", message: "Template + assets importés" });
      setJsonFile(null);
      onClose();
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    }
  };

  return (
    <Modal opened={opened} onClose={onClose} title="Importer un template" size="md">
      <Tabs value={tab} onChange={setTab}>
        <Tabs.List>
          <Tabs.Tab value="html" leftSection={<IconFileImport size={14} />}>HTML (raw)</Tabs.Tab>
          <Tabs.Tab value="json" leftSection={<IconUpload size={14} />}>JSON (avec assets)</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="html" pt="md">
          <TextInput label="Nom" required value={nom} onChange={(e) => setNom(e.currentTarget.value)} mb="sm" />
          <Textarea label="Description (optionnel)" value={description} onChange={(e) => setDescription(e.currentTarget.value)} mb="sm" rows={2} />
          <FileInput label="Fichier .html" placeholder="Sélectionnez un fichier" accept=".html,.htm,text/html" value={htmlFile} onChange={setHtmlFile} required mb="md" />
          <Text size="xs" c="dimmed" mb="md">Les assets (images de fond) sont à téléverser séparément depuis la section Assets après l'import.</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Annuler</Button>
            <Button onClick={handleHtml} loading={busy}>Importer HTML</Button>
          </Group>
        </Tabs.Panel>

        <Tabs.Panel value="json" pt="md">
          <FileInput label="Fichier .json" placeholder="Sélectionnez un pack JSON exporté" accept=".json,application/json" value={jsonFile} onChange={setJsonFile} required mb="md" />
          <Text size="xs" c="dimmed" mb="md">Le pack JSON contient le HTML + les assets base64. Un seul fichier portable.</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Annuler</Button>
            <Button onClick={handleJson} loading={busy}>Importer JSON</Button>
          </Group>
        </Tabs.Panel>
      </Tabs>
    </Modal>
  );
}
