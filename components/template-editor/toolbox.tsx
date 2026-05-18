"use client";

import {
  Stack,
  Button,
  Text,
  Accordion,
  Badge,
  Box,
  Divider,
  Group,
  ScrollArea,
} from "@mantine/core";
import {
  IconLetterT,
  IconPhoto,
  IconUser,
  IconRectangle,
  IconMinus,
} from "@tabler/icons-react";
import type { ElementDoc, TextElement, ImageElement, PhotoPlaceholder, RectElement, LineElement } from "@/types/template-editor";
import { newElementId } from "@/lib/template-editor/defaults";
import { TEMPLATE_VARIABLES } from "@/lib/template-editor/variables";

interface ToolboxProps {
  onAddElement: (el: ElementDoc) => void;
  onInsertVariable: (key: string) => void;
  hasTextSelected: boolean;
}

const GROUP_ORDER = ["Identité", "Affectation", "Carte", "Photo"] as const;

export function Toolbox({ onAddElement, onInsertVariable, hasTextSelected }: ToolboxProps) {
  function addText() {
    const el: TextElement = {
      id: newElementId(),
      type: "text",
      x: 10, y: 10, w: 30, h: 8, rotation: 0,
      content: "Nouveau texte",
      fontFamily: "system-ui",
      fontSize: 10,
      fontWeight: 600,
      color: "#0f172a",
      align: "left",
    };
    onAddElement(el);
  }

  function addImage() {
    const el: ImageElement = {
      id: newElementId(),
      type: "image",
      x: 10, y: 20, w: 20, h: 20, rotation: 0,
      assetFilename: "",
      fit: "cover",
    };
    onAddElement(el);
  }

  function addPhoto() {
    const el: PhotoPlaceholder = {
      id: newElementId(),
      type: "photo",
      x: 10, y: 15, w: 22, h: 28, rotation: 0,
      fit: "cover",
    };
    onAddElement(el);
  }

  function addRect() {
    const el: RectElement = {
      id: newElementId(),
      type: "rect",
      x: 10, y: 10, w: 30, h: 15, rotation: 0,
      fill: "#ffffff",
      stroke: "#0f172a",
      strokeWidthMm: 0.3,
      cornerRadiusMm: 1,
    };
    onAddElement(el);
  }

  function addLine() {
    const el: LineElement = {
      id: newElementId(),
      type: "line",
      x: 10, y: 30, w: 30, h: 0.3, rotation: 0,
      stroke: "#0f172a",
      strokeWidthMm: 0.3,
    };
    onAddElement(el);
  }

  const grouped = GROUP_ORDER.map((g) => ({
    group: g,
    vars: TEMPLATE_VARIABLES.filter((v) => v.group === g),
  }));

  return (
    <Box
      style={{
        width: 200,
        flexShrink: 0,
        borderRight: "1px solid var(--mantine-color-gray-3)",
        background: "var(--mantine-color-gray-0)",
        display: "flex",
        flexDirection: "column",
        height: "100%",
      }}
    >
      <ScrollArea style={{ flex: 1 }}>
        <Box p="sm">
          {/* Section Ajouter */}
          <Text fw={600} size="xs" tt="uppercase" c="dimmed" mb="xs">
            Ajouter
          </Text>
          <Stack gap="xs" mb="md">
            <Button
              variant="default"
              size="xs"
              justify="start"
              leftSection={<IconLetterT size={14} />}
              onClick={addText}
              fullWidth
            >
              Texte
            </Button>
            <Button
              variant="default"
              size="xs"
              justify="start"
              leftSection={<IconPhoto size={14} />}
              onClick={addImage}
              fullWidth
            >
              Image
            </Button>
            <Button
              variant="default"
              size="xs"
              justify="start"
              leftSection={<IconUser size={14} />}
              onClick={addPhoto}
              fullWidth
            >
              Photo (agent)
            </Button>
            <Button
              variant="default"
              size="xs"
              justify="start"
              leftSection={<IconRectangle size={14} />}
              onClick={addRect}
              fullWidth
            >
              Rectangle
            </Button>
            <Button
              variant="default"
              size="xs"
              justify="start"
              leftSection={<IconMinus size={14} />}
              onClick={addLine}
              fullWidth
            >
              Ligne
            </Button>
          </Stack>

          <Divider mb="sm" />

          {/* Section Variables */}
          <Text fw={600} size="xs" tt="uppercase" c="dimmed" mb="xs">
            Variables
          </Text>
          {!hasTextSelected && (
            <Text size="xs" c="dimmed" mb="xs" fs="italic">
              Sélectionnez un texte pour insérer, sinon un nouveau texte est créé.
            </Text>
          )}

          <Accordion variant="contained" radius="sm" chevronSize={12}>
            {grouped.map(({ group, vars }) => (
              <Accordion.Item key={group} value={group}>
                <Accordion.Control>
                  <Text size="xs" fw={500}>
                    {group}
                  </Text>
                </Accordion.Control>
                <Accordion.Panel>
                  <Group gap={4} wrap="wrap">
                    {vars.map((v) => (
                      <Badge
                        key={v.key}
                        variant="outline"
                        size="sm"
                        style={{ cursor: "pointer", userSelect: "none" }}
                        onClick={() => onInsertVariable(v.key)}
                        title={`{{${v.key}}}`}
                      >
                        {v.label}
                      </Badge>
                    ))}
                  </Group>
                </Accordion.Panel>
              </Accordion.Item>
            ))}
          </Accordion>
        </Box>
      </ScrollArea>
    </Box>
  );
}
