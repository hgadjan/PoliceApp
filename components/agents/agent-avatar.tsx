"use client";
import { Avatar } from "@mantine/core";
import { agentsApi } from "@/lib/api/agents";
import { initials } from "@/lib/format";

interface Props { nom: string; prenom: string; matricule: string; photoPath: string | null; size?: number; }
export function AgentAvatar({ nom, prenom, matricule, photoPath, size = 32 }: Props) {
  const src = photoPath ? agentsApi.photoUrl(matricule) : undefined;
  return (
    <Avatar src={src} radius="xl" size={size} color="initials" name={`${prenom} ${nom}`}>
      {initials(nom, prenom)}
    </Avatar>
  );
}
