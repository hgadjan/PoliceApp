"use client";
import { useState, useMemo, useEffect } from "react";
import { Button, Paper, Group, TextInput, Select, Box, Loader } from "@mantine/core";
import { IconPlus, IconSearch } from "@tabler/icons-react";
import { useDebouncedValue } from "@mantine/hooks";
import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/layout/page-header";
import { AgentsTable } from "@/components/agents/agents-table";
import { BulkActionBar } from "@/components/agents/bulk-action-bar";
import { useAgents } from "@/hooks/use-agents";
import { useGrades } from "@/hooks/use-grades";
import type { Statut } from "@/types/agent";

export default function AgentsPage() {
  const [search, setSearch] = useState("");
  const [debounced] = useDebouncedValue(search, 250);
  const [gradeFilter, setGradeFilter] = useState<string | null>(null);
  const [statutFilter, setStatutFilter] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const params = useMemo(() => ({
    search: debounced || undefined,
    grade: gradeFilter ? Number(gradeFilter) : undefined,
    statut: (statutFilter as Statut) || undefined,
    page: 1, page_size: 100,
  }), [debounced, gradeFilter, statutFilter]);
  const { data, isLoading } = useAgents(params);
  const { data: grades } = useGrades();

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") setSelected(new Set()); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const allSelected = !!data?.items.length && data.items.every((a) => selected.has(a.id));
  const toggle = (id: number) => {
    const n = new Set(selected); n.has(id) ? n.delete(id) : n.add(id); setSelected(n);
  };
  const toggleAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(data?.items.map((a) => a.id) ?? []));
  };

  return (
    <AppShell breadcrumbs={[{ label: "Accueil" }, { label: "Agents" }]}>
      <PageHeader
        title="Agents"
        description={`${data?.total ?? 0} agents enregistrés`}
        actions={
          <Button component={Link} href="/agents/nouveau" leftSection={<IconPlus size={16} />}>
            Nouvel agent
          </Button>
        }
      />

      <Paper withBorder p="md" radius="md" mb="md" style={{ borderColor: "#e2e8f0" }}>
        <Group gap="sm">
          <TextInput
            placeholder="Rechercher par nom, matricule, téléphone…"
            leftSection={<IconSearch size={14} />}
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            style={{ flex: 1 }}
          />
          <Select
            placeholder="Grade"
            data={grades?.map((g) => ({ value: String(g.id), label: g.libelle })) ?? []}
            value={gradeFilter}
            onChange={setGradeFilter}
            clearable w={180}
          />
          <Select
            placeholder="Statut"
            data={[{ value: "ACTIF", label: "Actif" }, { value: "RETRAITE", label: "Retraité" }, { value: "SUSPENDU", label: "Suspendu" }]}
            value={statutFilter}
            onChange={setStatutFilter}
            clearable w={140}
          />
        </Group>
      </Paper>

      <Paper withBorder radius="md" p={0} style={{ borderColor: "#e2e8f0", overflow: "hidden" }}>
        {isLoading ? (
          <Box p="xl" style={{ textAlign: "center" }}><Loader /></Box>
        ) : (
          <>
            <AgentsTable
              agents={data?.items ?? []}
              selectedIds={selected}
              onToggle={toggle}
              onToggleAll={toggleAll}
              allSelected={allSelected}
            />
            <BulkActionBar ids={Array.from(selected)} onClear={() => setSelected(new Set())} />
          </>
        )}
      </Paper>
    </AppShell>
  );
}
