"use client";

import { Group, Text, Box, Kbd } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import { spotlight } from "@mantine/spotlight";

interface TopBarProps {
  breadcrumbs: { label: string; href?: string }[];
}

export function TopBar({ breadcrumbs }: TopBarProps) {
  return (
    <Group justify="space-between" px="xl" pt="md" pb={0}>
      <Group gap={6}>
        {breadcrumbs.map((b, i) => (
          <Group key={i} gap={6}>
            <Text size="xs" c={i === breadcrumbs.length - 1 ? "#0f172a" : "#64748b"} fw={i === breadcrumbs.length - 1 ? 600 : 400}>
              {b.label}
            </Text>
            {i < breadcrumbs.length - 1 && <Text size="xs" c="#cbd5e1">/</Text>}
          </Group>
        ))}
      </Group>
      <Box
        onClick={() => spotlight.open()}
        style={{
          padding: "7px 12px",
          background: "#f8fafc",
          border: "1px solid #e2e8f0",
          borderRadius: 7,
          display: "flex",
          alignItems: "center",
          gap: 8,
          color: "#94a3b8",
          fontSize: 13,
          cursor: "pointer",
          minWidth: 280,
        }}
      >
        <IconSearch size={14} />
        <span>Rechercher partout…</span>
        <Group gap={2} ml="auto">
          <Kbd size="xs">⌘</Kbd><Kbd size="xs">K</Kbd>
        </Group>
      </Box>
    </Group>
  );
}
