"use client";

import { useState } from "react";
import {
  Box,
  Text,
  ActionIcon,
  Group,
  ScrollArea,
  TextInput,
  Tooltip,
  Stack,
} from "@mantine/core";
import {
  IconLetterT,
  IconPhoto,
  IconUser,
  IconRectangle,
  IconMinus,
  IconEye,
  IconEyeOff,
  IconLock,
  IconLockOpen,
  IconArrowUp,
  IconArrowDown,
  IconArrowBarToUp,
  IconArrowBarToDown,
} from "@tabler/icons-react";
import type { ElementDoc, PageDoc } from "@/types/template-editor";

interface LayersPanelProps {
  page: PageDoc;
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  onUpdateElement: (id: string, patch: Partial<ElementDoc>) => void;
  onReorderElements: (newOrder: ElementDoc[]) => void;
}

/* ── Type icon ── */

function TypeIcon({ type }: { type: ElementDoc["type"] }) {
  const size = 12;
  switch (type) {
    case "text":   return <IconLetterT size={size} />;
    case "image":  return <IconPhoto size={size} />;
    case "photo":  return <IconUser size={size} />;
    case "rect":   return <IconRectangle size={size} />;
    case "line":   return <IconMinus size={size} />;
  }
}

const TYPE_SHORT: Record<ElementDoc["type"], string> = {
  text:  "Texte",
  image: "Image",
  photo: "Photo",
  rect:  "Rect",
  line:  "Ligne",
};

/** Compute a default display name for an element given its index in the list */
function defaultName(el: ElementDoc, index: number): string {
  return el.name ?? `${TYPE_SHORT[el.type]} #${index + 1}`;
}

/* ── Single layer row ── */

function LayerRow({
  el,
  displayIndex,
  isSelected,
  onRowClick,
  onToggleVisible,
  onToggleLocked,
  onRename,
  onMoveUp,
  onMoveDown,
  onMoveTop,
  onMoveBottom,
  isFirst,
  isLast,
}: {
  el: ElementDoc;
  displayIndex: number;
  isSelected: boolean;
  onRowClick: (shiftKey: boolean) => void;
  onToggleVisible: () => void;
  onToggleLocked: () => void;
  onRename: (name: string) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onMoveTop: () => void;
  onMoveBottom: () => void;
  isFirst: boolean;
  isLast: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState("");

  const label = defaultName(el, displayIndex);

  function startEdit(e: React.MouseEvent) {
    e.stopPropagation();
    setEditValue(label);
    setEditing(true);
  }

  function commitEdit() {
    const trimmed = editValue.trim();
    onRename(trimmed || label);
    setEditing(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") commitEdit();
    if (e.key === "Escape") setEditing(false);
  }

  return (
    <Box
      onClick={(e: React.MouseEvent) => onRowClick(e.shiftKey)}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 4,
        padding: "3px 6px",
        cursor: "pointer",
        background: isSelected
          ? "var(--mantine-color-blue-0)"
          : "transparent",
        borderLeft: isSelected
          ? "2px solid var(--mantine-color-blue-5)"
          : "2px solid transparent",
        opacity: el.visible === false ? 0.45 : 1,
        borderRadius: 4,
        userSelect: "none",
      }}
    >
      {/* Type icon */}
      <Box style={{ color: "var(--mantine-color-gray-6)", flexShrink: 0, width: 16 }}>
        <TypeIcon type={el.type} />
      </Box>

      {/* Name (editable on double-click) */}
      <Box style={{ flex: 1, minWidth: 0, overflow: "hidden" }}>
        {editing ? (
          <TextInput
            autoFocus
            value={editValue}
            size="xs"
            variant="unstyled"
            onChange={(e) => setEditValue(e.currentTarget.value)}
            onBlur={commitEdit}
            onKeyDown={handleKeyDown}
            onClick={(e) => e.stopPropagation()}
            styles={{ input: { padding: 0, fontSize: 11, height: 18, minHeight: 18 } }}
          />
        ) : (
          <Text
            size="xs"
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              fontSize: 11,
              lineHeight: "18px",
            }}
            title={label}
            onDoubleClick={startEdit}
          >
            {label}
          </Text>
        )}
      </Box>

      {/* Locked indicator badge */}
      {el.locked && (
        <Box style={{ color: "var(--mantine-color-orange-6)", flexShrink: 0 }}>
          <IconLock size={10} />
        </Box>
      )}

      {/* Action buttons — always on hover (visible via CSS) */}
      <Group gap={2} wrap="nowrap" style={{ flexShrink: 0 }}>
        <Tooltip label={el.visible === false ? "Afficher" : "Masquer"} position="top" withArrow>
          <ActionIcon
            size={16}
            variant="subtle"
            color={el.visible === false ? "gray" : "blue"}
            onClick={(e: React.MouseEvent) => {
              e.stopPropagation();
              onToggleVisible();
            }}
          >
            {el.visible === false ? <IconEyeOff size={11} /> : <IconEye size={11} />}
          </ActionIcon>
        </Tooltip>
        <Tooltip label={el.locked ? "Déverrouiller" : "Verrouiller"} position="top" withArrow>
          <ActionIcon
            size={16}
            variant="subtle"
            color={el.locked ? "orange" : "gray"}
            onClick={(e: React.MouseEvent) => {
              e.stopPropagation();
              onToggleLocked();
            }}
          >
            {el.locked ? <IconLock size={11} /> : <IconLockOpen size={11} />}
          </ActionIcon>
        </Tooltip>
      </Group>

      {/* Order buttons */}
      <Group gap={1} wrap="nowrap" style={{ flexShrink: 0 }}>
        <Tooltip label="Monter" position="top" withArrow>
          <ActionIcon
            size={16}
            variant="subtle"
            disabled={isFirst}
            onClick={(e: React.MouseEvent) => { e.stopPropagation(); onMoveUp(); }}
          >
            <IconArrowUp size={10} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Descendre" position="top" withArrow>
          <ActionIcon
            size={16}
            variant="subtle"
            disabled={isLast}
            onClick={(e: React.MouseEvent) => { e.stopPropagation(); onMoveDown(); }}
          >
            <IconArrowDown size={10} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Devant tout" position="top" withArrow>
          <ActionIcon
            size={16}
            variant="subtle"
            disabled={isFirst}
            onClick={(e: React.MouseEvent) => { e.stopPropagation(); onMoveTop(); }}
          >
            <IconArrowBarToUp size={10} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label="Derrière tout" position="top" withArrow>
          <ActionIcon
            size={16}
            variant="subtle"
            disabled={isLast}
            onClick={(e: React.MouseEvent) => { e.stopPropagation(); onMoveBottom(); }}
          >
            <IconArrowBarToDown size={10} />
          </ActionIcon>
        </Tooltip>
      </Group>
    </Box>
  );
}

/* ── Main LayersPanel ── */

export function LayersPanel({
  page,
  selectedIds,
  onSelect,
  onUpdateElement,
  onReorderElements,
}: LayersPanelProps) {
  // Display order: highest zIndex first (top of list = front)
  const sorted = [...page.elements].sort(
    (a, b) => (b.zIndex ?? 0) - (a.zIndex ?? 0)
  );

  function moveElement(id: string, direction: "up" | "down" | "top" | "bottom") {
    // Work in the sorted display array (front = index 0)
    const idx = sorted.findIndex((e) => e.id === id);
    if (idx === -1) return;

    const arr = [...sorted];
    const [item] = arr.splice(idx, 1);

    if (direction === "up") {
      // "up" in display = towards index 0 = higher zIndex
      arr.splice(Math.max(idx - 1, 0), 0, item);
    } else if (direction === "down") {
      arr.splice(Math.min(idx + 1, arr.length), 0, item);
    } else if (direction === "top") {
      arr.unshift(item);
    } else {
      arr.push(item);
    }

    // Re-assign zIndex: last item in arr (lowest in list = bottom) gets zIndex 1, first gets highest
    const reindexed = arr.map((el, i) => ({
      ...el,
      zIndex: arr.length - i,
    })) as ElementDoc[];

    onReorderElements(reindexed);
  }

  if (page.elements.length === 0) {
    return (
      <Box p="sm">
        <Text size="xs" c="dimmed" ta="center">
          Aucun élément sur cette page.
        </Text>
      </Box>
    );
  }

  return (
    <ScrollArea style={{ flex: 1 }}>
      <Stack gap={2} p="xs">
        {sorted.map((el, i) => (
          <LayerRow
            key={el.id}
            el={el}
            displayIndex={page.elements.indexOf(el)}
            isSelected={selectedIds.includes(el.id)}
            isFirst={i === 0}
            isLast={i === sorted.length - 1}
            onRowClick={(shiftKey) => {
              if (shiftKey) {
                if (selectedIds.includes(el.id)) {
                  onSelect(selectedIds.filter((x) => x !== el.id));
                } else {
                  onSelect([...selectedIds, el.id]);
                }
              } else {
                onSelect([el.id]);
              }
            }}
            onToggleVisible={() =>
              onUpdateElement(el.id, { visible: el.visible === false ? true : false })
            }
            onToggleLocked={() =>
              onUpdateElement(el.id, { locked: !el.locked })
            }
            onRename={(name) =>
              onUpdateElement(el.id, { name })
            }
            onMoveUp={() => moveElement(el.id, "up")}
            onMoveDown={() => moveElement(el.id, "down")}
            onMoveTop={() => moveElement(el.id, "top")}
            onMoveBottom={() => moveElement(el.id, "bottom")}
          />
        ))}
      </Stack>
    </ScrollArea>
  );
}
