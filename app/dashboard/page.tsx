"use client";
import { Button, SimpleGrid, Grid, Paper, Text, Skeleton } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { GradeBarChart } from "@/components/dashboard/grade-bar-chart";
import { useStats } from "@/hooks/use-stats";

export default function DashboardPage() {
  const { data, isLoading } = useStats();

  return (
    <AppShell breadcrumbs={[{ label: "Accueil" }, { label: "Tableau de bord" }]}>
      <PageHeader
        title="Tableau de bord"
        description={`Vue d'ensemble — ${data?.total ?? 0} agents enregistrés`}
        actions={
          <Button component={Link} href="/agents/nouveau" leftSection={<IconPlus size={16} />}>
            Nouvel agent
          </Button>
        }
      />

      {isLoading ? (
        <SimpleGrid cols={4} mb="lg"><Skeleton h={90} /><Skeleton h={90} /><Skeleton h={90} /><Skeleton h={90} /></SimpleGrid>
      ) : (
        <SimpleGrid cols={4} mb="lg">
          <KpiCard label="Total agents" value={data?.total ?? 0} />
          <KpiCard label="Actifs" value={data?.actifs ?? 0} color="#059669" />
          <KpiCard label="Retraités" value={data?.retraites ?? 0} color="#b91c1c" />
          <KpiCard label="Suspendus" value={data?.suspendus ?? 0} color="#92400e" />
        </SimpleGrid>
      )}

      <Grid>
        <Grid.Col span={8}>
          {data && <GradeBarChart data={data.par_grade} />}
        </Grid.Col>
        <Grid.Col span={4}>
          <Paper withBorder p="md" radius="md" style={{ borderColor: "#e2e8f0" }}>
            <Text fw={600} size="sm" mb="sm">Activité récente</Text>
            <Text size="xs" c="dimmed">À venir dans une prochaine version.</Text>
          </Paper>
        </Grid.Col>
      </Grid>
    </AppShell>
  );
}
