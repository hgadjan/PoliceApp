"use client";

import { Box, Text, Group, Badge, Stack } from "@mantine/core";
import {
  IconLayoutDashboard, IconUsers, IconId, IconStar, IconBuilding, IconSettings, IconPlug, IconFileText,
} from "@tabler/icons-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStats } from "@/hooks/use-stats";

const SECTIONS: { label: string; items: { href: string; label: string; icon: React.ElementType }[] }[] = [
  {
    label: "Principal",
    items: [
      { href: "/dashboard", label: "Tableau de bord", icon: IconLayoutDashboard },
      { href: "/agents", label: "Agents", icon: IconUsers },
      { href: "/cartes", label: "Cartes", icon: IconId },
    ],
  },
  {
    label: "Référentiels",
    items: [
      { href: "/grades", label: "Grades", icon: IconStar },
      { href: "/templates", label: "Templates", icon: IconFileText },
      { href: "/corps", label: "Corps", icon: IconBuilding },
    ],
  },
  {
    label: "Système",
    items: [
      { href: "/parametres", label: "Paramètres", icon: IconSettings },
      { href: "/api-mobile", label: "API mobile", icon: IconPlug },
    ],
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { data: stats } = useStats();

  return (
    <Box
      w={240}
      h="100vh"
      style={{
        background: "linear-gradient(180deg, #0f172a 0%, #1e293b 100%)",
        color: "#cbd5e1",
        display: "flex",
        flexDirection: "column",
        padding: "18px 0",
        flexShrink: 0,
      }}
    >
      <Box px="md" pb="md" style={{ borderBottom: "1px solid rgba(255,255,255,.06)" }}>
        <Box
          w={32} h={32}
          style={{
            background: "linear-gradient(135deg, #3b82f6, #1e40af)",
            borderRadius: 8,
            display: "flex", alignItems: "center", justifyContent: "center",
            color: "white", fontWeight: 800, fontSize: 14,
            boxShadow: "0 4px 12px rgba(59,130,246,.3)",
          }}
        >
          PN
        </Box>
        <Text c="white" fw={700} size="sm" mt={8}>Police Niger</Text>
        <Text c="#64748b" size="xs">v0.1.0 · local</Text>
      </Box>

      <Stack gap="md" mt="md" style={{ flex: 1, overflowY: "auto", padding: "0 12px" }}>
        {SECTIONS.map((sec) => (
          <Box key={sec.label}>
            <Text size="xs" tt="uppercase" fw={600} c="#475569" px={6} pb={4} style={{ letterSpacing: "0.08em" }}>
              {sec.label}
            </Text>
            {sec.items.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname?.startsWith(`${item.href}/`);
              const counter = item.href === "/agents" ? stats?.total : undefined;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  style={{
                    display: "flex", alignItems: "center", gap: 10,
                    padding: "7px 8px", borderRadius: 6,
                    color: active ? "white" : "#94a3b8",
                    background: active ? "rgba(59,130,246,.12)" : "transparent",
                    fontWeight: active ? 500 : 400,
                    fontSize: 13, textDecoration: "none", margin: "1px 0",
                  }}
                >
                  <Icon size={16} stroke={1.8} />
                  <span>{item.label}</span>
                  {counter !== undefined && (
                    <Badge size="xs" variant="filled" style={{ background: "rgba(255,255,255,.04)", color: "#64748b", marginLeft: "auto" }}>
                      {counter}
                    </Badge>
                  )}
                </Link>
              );
            })}
          </Box>
        ))}
      </Stack>

      <Group gap="sm" px="md" pt="md" style={{ borderTop: "1px solid rgba(255,255,255,.06)" }}>
        <Box
          w={28} h={28}
          style={{
            background: "linear-gradient(135deg, #f59e0b, #ef4444)",
            borderRadius: "50%",
            display: "flex", alignItems: "center", justifyContent: "center",
            color: "white", fontWeight: 700, fontSize: 11,
          }}
        >
          AD
        </Box>
        <Box>
          <Text c="white" size="xs" fw={500}>Admin</Text>
          <Text c="#64748b" size="xs">poste-01</Text>
        </Box>
      </Group>
    </Box>
  );
}
