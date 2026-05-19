"use client";
import { Avatar } from "@mantine/core";
import { agentsApi } from "@/lib/api/agents";
import { initials } from "@/lib/format";

interface Props {
  nom: string;
  prenom: string;
  matricule: string;
  photoPath: string | null;
  /** Used as a cache-bust query param so a refreshed photo isn't served from the browser cache. */
  updatedAt?: string;
  size?: number;
}
export function AgentAvatar({ nom, prenom, matricule, photoPath, updatedAt, size = 32 }: Props) {
  const src = photoPath
    ? `${agentsApi.photoUrl(matricule)}${updatedAt ? `?t=${encodeURIComponent(updatedAt)}` : ""}`
    : undefined;
  return (
    <Avatar src={src} radius="xl" size={size} color="initials" name={`${prenom} ${nom}`}>
      {initials(nom, prenom)}
    </Avatar>
  );
}
