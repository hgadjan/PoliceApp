"use client";
import { Paper, Text, Group, Box } from "@mantine/core";
import type { Stats } from "@/lib/api/stats";

export function GradeBarChart({ data }: { data: Stats["par_grade"] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <Paper withBorder radius="md" style={{ borderColor: "#e2e8f0", overflow: "hidden" }}>
      <Box p="md" style={{ borderBottom: "1px solid #f1f5f9" }}>
        <Text fw={600} size="sm">Répartition par grade</Text>
      </Box>
      <Box p="md" pt="xl" pb="xl" style={{ height: 200 }}>
        <Group gap="md" align="flex-end" style={{ height: 140 }}>
          {data.map((g) => {
            const h = (g.count / max) * 100;
            return (
              <Box key={g.grade_id} style={{ flex: 1, position: "relative", height: "100%" }}>
                <Box style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: `${h}%`, background: "linear-gradient(180deg, #3b82f6 0%, #1e40af 100%)", borderRadius: "4px 4px 0 0" }}>
                  <Text size="xs" fw={600} style={{ position: "absolute", top: -22, left: 0, right: 0, textAlign: "center", color: "#0f172a" }}>{g.count}</Text>
                </Box>
                <Text size="xs" c="#64748b" style={{ position: "absolute", bottom: -22, left: 0, right: 0, textAlign: "center" }}>{g.libelle.slice(0, 12)}</Text>
              </Box>
            );
          })}
        </Group>
      </Box>
    </Paper>
  );
}
