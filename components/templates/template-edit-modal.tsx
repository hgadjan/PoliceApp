"use client";
import { useEffect, useState } from "react";
import { Modal, TextInput, Textarea, Button, Group } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useUpdateTemplate } from "@/hooks/use-templates";
import type { Template } from "@/types/template";

interface Props { template: Template | null; opened: boolean; onClose: () => void; }

export function TemplateEditModal({ template, opened, onClose }: Props) {
  const [nom, setNom] = useState("");
  const [description, setDescription] = useState("");
  const [html, setHtml] = useState("");
  const update = useUpdateTemplate();

  useEffect(() => {
    if (template) {
      setNom(template.nom);
      setDescription(template.description ?? "");
      setHtml(template.html);
    }
  }, [template]);

  const save = async () => {
    if (!template) return;
    try {
      await update.mutateAsync({ id: template.id, data: { nom: nom.trim(), description: description.trim() || null, html } });
      notifications.show({ color: "green", message: "Template enregistré" });
      onClose();
    } catch (e) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    }
  };

  return (
    <Modal opened={opened} onClose={onClose} title="Modifier le template" size="xl">
      <TextInput label="Nom" required value={nom} onChange={(e) => setNom(e.currentTarget.value)} mb="sm" />
      <Textarea label="Description" value={description} onChange={(e) => setDescription(e.currentTarget.value)} mb="sm" rows={2} />
      <Textarea label="HTML" value={html} onChange={(e) => setHtml(e.currentTarget.value)} mb="md" rows={20} styles={{ input: { fontFamily: "JetBrains Mono, monospace", fontSize: 12 } }} />
      <Group justify="flex-end">
        <Button variant="default" onClick={onClose}>Annuler</Button>
        <Button onClick={save} loading={update.isPending}>Enregistrer</Button>
      </Group>
    </Modal>
  );
}
