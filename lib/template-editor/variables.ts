export interface TemplateVariable {
  key: string;
  label: string;
  group: "Identité" | "Affectation" | "Carte" | "Photo";
}

export const TEMPLATE_VARIABLES: TemplateVariable[] = [
  // Identité
  { key: "matricule", label: "Matricule", group: "Identité" },
  { key: "nom", label: "Nom", group: "Identité" },
  { key: "prenom", label: "Prénom", group: "Identité" },
  { key: "sexe", label: "Sexe", group: "Identité" },
  { key: "sexe_code", label: "Code sexe", group: "Identité" },
  { key: "date_naissance", label: "Date de naissance", group: "Identité" },
  { key: "date_naissance_iso", label: "Date naissance ISO", group: "Identité" },
  { key: "lieu_naissance", label: "Lieu de naissance", group: "Identité" },
  { key: "groupe_sanguin", label: "Groupe sanguin", group: "Identité" },
  { key: "telephone", label: "Téléphone", group: "Identité" },
  { key: "age", label: "Âge", group: "Identité" },
  // Affectation
  { key: "grade_libelle", label: "Grade", group: "Affectation" },
  { key: "grade_libelle_upper", label: "Grade (majuscules)", group: "Affectation" },
  { key: "corps_libelle", label: "Corps", group: "Affectation" },
  { key: "service", label: "Service", group: "Affectation" },
  { key: "statut", label: "Statut", group: "Affectation" },
  // Carte
  { key: "num_carte", label: "N° carte", group: "Carte" },
  { key: "date_emission", label: "Date d'émission", group: "Carte" },
  { key: "date_emission_iso", label: "Date émission ISO", group: "Carte" },
  { key: "lieu_emission", label: "Lieu d'émission", group: "Carte" },
  // Photo
  { key: "photo_url", label: "URL photo", group: "Photo" },
];
