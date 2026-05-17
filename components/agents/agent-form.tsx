"use client";
import { Paper, Stack, Group, TextInput, Select, Button, Text } from "@mantine/core";
import { useForm } from "@mantine/form";
import { DateInput } from "@mantine/dates";
import { useRouter } from "next/navigation";
import { useGrades } from "@/hooks/use-grades";
import { useCreateAgent, useUpdateAgent } from "@/hooks/use-agents";
import { notifications } from "@mantine/notifications";
import type { Agent, AgentInput, Sexe, Statut } from "@/types/agent";

interface Props { initial?: Agent; }
const SEXES = [{ value: "M", label: "Masculin" }, { value: "F", label: "Féminin" }];
const GROUPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((v) => ({ value: v, label: v }));
const STATUTS = [{ value: "ACTIF", label: "Actif" }, { value: "RETRAITE", label: "Retraité" }, { value: "SUSPENDU", label: "Suspendu" }];

export function AgentForm({ initial }: Props) {
  const router = useRouter();
  const { data: grades } = useGrades();
  const create = useCreateAgent();
  const update = useUpdateAgent();

  const form = useForm<AgentInput>({
    initialValues: initial ? {
      matricule: initial.matricule, nom: initial.nom, prenom: initial.prenom,
      date_naissance: initial.date_naissance, lieu_naissance: initial.lieu_naissance ?? "",
      sexe: initial.sexe, groupe_sanguin: initial.groupe_sanguin,
      grade_id: initial.grade_id, service: initial.service ?? "",
      telephone: initial.telephone ?? "", statut: initial.statut,
    } : {
      matricule: "", nom: "", prenom: "", date_naissance: "", lieu_naissance: "",
      sexe: "M" as Sexe, groupe_sanguin: null, grade_id: 0, service: "", telephone: "", statut: "ACTIF" as Statut,
    },
    validate: {
      matricule: (v) => v ? null : "Requis",
      nom: (v) => v ? null : "Requis",
      prenom: (v) => v ? null : "Requis",
      date_naissance: (v) => v ? null : "Requis",
      sexe: (v) => v ? null : "Requis",
      grade_id: (v) => v ? null : "Requis",
    },
  });

  const submit = form.onSubmit(async (values) => {
    try {
      if (initial) {
        await update.mutateAsync({ id: initial.id, data: values });
        notifications.show({ color: "green", message: "Agent mis à jour" });
        router.push(`/agents/detail?id=${initial.id}`);
      } else {
        const created = await create.mutateAsync(values);
        notifications.show({ color: "green", message: "Agent créé" });
        router.push(`/agents/detail?id=${created.id}`);
      }
    } catch (e: unknown) {
      notifications.show({ color: "red", message: e instanceof Error ? e.message : "Erreur" });
    }
  });

  return (
    <form onSubmit={submit}>
      <Stack gap="md">
        <Paper withBorder p="md" radius="md" style={{ borderColor: "#e2e8f0" }}>
          <Text fw={700} size="sm" tt="uppercase" c="#0f172a" mb="md" style={{ letterSpacing: "0.05em", borderBottom: "1px solid #e2e8f0", paddingBottom: 8 }}>Identité</Text>
          <Group grow mb="sm">
            <TextInput label="Matricule" required {...form.getInputProps("matricule")} />
            <Select label="Sexe" required data={SEXES} {...form.getInputProps("sexe")} />
            <Select label="Groupe sanguin" data={GROUPES} clearable {...form.getInputProps("groupe_sanguin")} />
          </Group>
          <Group grow>
            <TextInput label="Nom" required {...form.getInputProps("nom")} />
            <TextInput label="Prénom" required {...form.getInputProps("prenom")} />
          </Group>
        </Paper>

        <Paper withBorder p="md" radius="md" style={{ borderColor: "#e2e8f0" }}>
          <Text fw={700} size="sm" tt="uppercase" c="#0f172a" mb="md" style={{ letterSpacing: "0.05em", borderBottom: "1px solid #e2e8f0", paddingBottom: 8 }}>Naissance</Text>
          <Group grow>
            <DateInput
              label="Date de naissance"
              required
              valueFormat="DD/MM/YYYY"
              value={form.values.date_naissance ? new Date(form.values.date_naissance) : null}
              onChange={(d: string | Date | null) => form.setFieldValue("date_naissance", d ? new Date(d as string).toISOString().slice(0, 10) : "")}
              error={form.errors.date_naissance}
            />
            <TextInput label="Lieu de naissance" {...form.getInputProps("lieu_naissance")} />
          </Group>
        </Paper>

        <Paper withBorder p="md" radius="md" style={{ borderColor: "#e2e8f0" }}>
          <Text fw={700} size="sm" tt="uppercase" c="#0f172a" mb="md" style={{ letterSpacing: "0.05em", borderBottom: "1px solid #e2e8f0", paddingBottom: 8 }}>Affectation</Text>
          <Group grow mb="sm">
            <Select
              label="Grade"
              required
              data={grades?.map((g) => ({ value: String(g.id), label: g.libelle })) ?? []}
              value={form.values.grade_id ? String(form.values.grade_id) : null}
              onChange={(v) => form.setFieldValue("grade_id", v ? Number(v) : 0)}
              error={form.errors.grade_id}
            />
            <Select label="Statut" data={STATUTS} {...form.getInputProps("statut")} />
          </Group>
          <TextInput label="Service" placeholder="Commissariat Niamey 2" {...form.getInputProps("service")} />
        </Paper>

        <Paper withBorder p="md" radius="md" style={{ borderColor: "#e2e8f0" }}>
          <Text fw={700} size="sm" tt="uppercase" c="#0f172a" mb="md" style={{ letterSpacing: "0.05em", borderBottom: "1px solid #e2e8f0", paddingBottom: 8 }}>Contact</Text>
          <TextInput label="Téléphone" placeholder="+227 96 12 34 56" {...form.getInputProps("telephone")} />
        </Paper>

        <Group justify="flex-end">
          <Button variant="default" onClick={() => router.back()}>Annuler</Button>
          <Button type="submit" loading={create.isPending || update.isPending}>
            {initial ? "Enregistrer les modifications" : "Créer l'agent"}
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
