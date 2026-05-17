import dayjs from "dayjs";
import "dayjs/locale/fr";
dayjs.locale("fr");

export function formatDate(iso?: string | null): string {
  if (!iso) return "—";
  return dayjs(iso).format("DD/MM/YYYY");
}
export function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  return dayjs(iso).format("DD/MM/YYYY HH:mm");
}
export function ageFromDate(iso?: string | null): string {
  if (!iso) return "";
  const age = dayjs().diff(dayjs(iso), "year");
  return `${age} ans`;
}
export function initials(nom: string, prenom: string): string {
  return `${(nom[0] ?? "").toUpperCase()}${(prenom[0] ?? "").toUpperCase()}`;
}
