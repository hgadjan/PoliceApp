"use client";
import { Badge } from "@mantine/core";
import type { Statut } from "@/types/agent";

const COLOR: Record<Statut, string> = { ACTIF: "green", RETRAITE: "red", SUSPENDU: "yellow" };
const LABEL: Record<Statut, string> = { ACTIF: "Actif", RETRAITE: "Retraité", SUSPENDU: "Suspendu" };

export function StatusBadge({ statut }: { statut: Statut }) {
  return <Badge color={COLOR[statut]} variant="light" size="sm">{LABEL[statut]}</Badge>;
}
