"use client";
import { Paper, Text } from "@mantine/core";

interface KpiCardProps { label: string; value: number | string; color?: string; hint?: string; }
export function KpiCard({ label, value, color = "#0f172a", hint }: KpiCardProps) {
  return (
    <Paper withBorder p="md" radius="md" style={{ borderColor: "#e2e8f0" }}>
      <Text size="xs" tt="uppercase" fw={600} c="#64748b" style={{ letterSpacing: "0.06em" }}>{label}</Text>
      <Text size="32px" fw={700} mt={8} c={color} lh={1} style={{ letterSpacing: "-0.03em" }}>{value}</Text>
      {hint && <Text size="xs" mt={6} c="#64748b">{hint}</Text>}
    </Paper>
  );
}
