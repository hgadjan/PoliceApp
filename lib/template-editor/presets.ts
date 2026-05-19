import type { TemplateDoc } from "@/types/template-editor";

export interface TemplatePreset {
  id: string;            // stable slug, e.g. "carte-police-portrait"
  name: string;
  description: string;
  thumbnail?: string;    // optional emoji or short label shown as preview
  doc: TemplateDoc;
}

// ── Preset document factories ─────────────────────────────────────────────────
// We use counters instead of Date.now() so the preset can be safely serialised
// and cloned at use-time without id collisions.

function makeId(index: number): string {
  return `preset_el_${index.toString(36).padStart(4, "0")}`;
}

function nigerPolicePresetDoc(): TemplateDoc {
  // Layout mirrors sample-templates/carte-police-niger.html
  // Page 1 (POLICE side, background 'verso.png'): grade box + photo
  // Page 2 (CARTE D'IDENTITE side, background 'recto.png'): data rows

  // Vertical layout for page 2 rows
  // Free zone: top 14mm → ~58mm, left 4mm, width 46mm, row h 4mm, gap 1.6mm
  const ROW_TOP_START = 14;
  const ROW_LEFT = 4;
  const ROW_W = 46;
  const ROW_H = 4;
  const ROW_GAP = 1.6;

  function rowTop(i: number): number {
    return ROW_TOP_START + i * (ROW_H + ROW_GAP);
  }

  let idx = 0;

  return {
    version: 1,
    pages: [
      {
        id: "p1",
        name: "POLICE",
        widthMm: 54,
        heightMm: 85.6,
        backgroundAsset: "verso.png",
        elements: [
          // Grade box: bordered red, top 46mm, full-width, h 8.5mm
          {
            id: makeId(idx++),
            type: "rect",
            x: 0,
            y: 46,
            w: 54,
            h: 8.5,
            rotation: 0,
            stroke: "#c0392b",
            strokeWidthMm: 0.6,
            zIndex: 1,
          },
          {
            id: makeId(idx++),
            type: "text",
            x: 0,
            y: 46,
            w: 54,
            h: 8.5,
            rotation: 0,
            content: "{{grade_libelle_upper}}",
            fontFamily: "system-ui",
            fontSize: 11,
            fontWeight: 800,
            color: "#c0392b",
            align: "center",
            letterSpacing: 0.06,
            textTransform: "uppercase",
            zIndex: 2,
          },
          // Photo placeholder: bottom-right, 28x28mm
          {
            id: makeId(idx++),
            type: "photo",
            x: 26,
            y: 85.6 - 28,
            w: 28,
            h: 28,
            rotation: 0,
            fit: "cover",
            border: { color: "rgba(0,0,0,0.25)", widthMm: 0.4 },
            zIndex: 3,
          },
        ],
      },
      {
        id: "p2",
        name: "CARTE D'IDENTITE",
        widthMm: 54,
        heightMm: 85.6,
        backgroundAsset: "recto.png",
        elements: [
          // N° carte — centered, slightly larger, bold
          {
            id: makeId(idx++),
            type: "text",
            x: ROW_LEFT,
            y: rowTop(0),
            w: ROW_W,
            h: ROW_H + 0.5,
            rotation: 0,
            content: "N° {{num_carte}}",
            fontFamily: "system-ui",
            fontSize: 9,
            fontWeight: 800,
            color: "#0f172a",
            align: "center",
            letterSpacing: 0.03,
            zIndex: 1,
          },
          // Matricule
          {
            id: makeId(idx++),
            type: "text",
            x: ROW_LEFT,
            y: rowTop(1),
            w: ROW_W,
            h: ROW_H,
            rotation: 0,
            content: "Matricule : {{matricule}}",
            fontFamily: "system-ui",
            fontSize: 7.5,
            fontWeight: 600,
            color: "#1a1a1a",
            align: "left",
            zIndex: 2,
          },
          // Nom
          {
            id: makeId(idx++),
            type: "text",
            x: ROW_LEFT,
            y: rowTop(2),
            w: ROW_W,
            h: ROW_H,
            rotation: 0,
            content: "Nom : {{nom}}",
            fontFamily: "system-ui",
            fontSize: 7.5,
            fontWeight: 600,
            color: "#1a1a1a",
            align: "left",
            zIndex: 3,
          },
          // Prénom
          {
            id: makeId(idx++),
            type: "text",
            x: ROW_LEFT,
            y: rowTop(3),
            w: ROW_W,
            h: ROW_H,
            rotation: 0,
            content: "Prénom : {{prenom}}",
            fontFamily: "system-ui",
            fontSize: 7.5,
            fontWeight: 600,
            color: "#1a1a1a",
            align: "left",
            zIndex: 4,
          },
          // Date de naissance
          {
            id: makeId(idx++),
            type: "text",
            x: ROW_LEFT,
            y: rowTop(4),
            w: ROW_W,
            h: ROW_H,
            rotation: 0,
            content: "Né(e) le : {{date_naissance}}",
            fontFamily: "system-ui",
            fontSize: 7.5,
            fontWeight: 600,
            color: "#1a1a1a",
            align: "left",
            zIndex: 5,
          },
          // Lieu de naissance
          {
            id: makeId(idx++),
            type: "text",
            x: ROW_LEFT,
            y: rowTop(5),
            w: ROW_W,
            h: ROW_H,
            rotation: 0,
            content: "Lieu naiss. : {{lieu_naissance}}",
            fontFamily: "system-ui",
            fontSize: 7.5,
            fontWeight: 600,
            color: "#1a1a1a",
            align: "left",
            zIndex: 6,
          },
          // Groupe sanguin
          {
            id: makeId(idx++),
            type: "text",
            x: ROW_LEFT,
            y: rowTop(6),
            w: ROW_W,
            h: ROW_H,
            rotation: 0,
            content: "Gr. sanguin : {{groupe_sanguin}}",
            fontFamily: "system-ui",
            fontSize: 7.5,
            fontWeight: 600,
            color: "#1a1a1a",
            align: "left",
            zIndex: 7,
          },
          // Téléphone
          {
            id: makeId(idx++),
            type: "text",
            x: ROW_LEFT,
            y: rowTop(7),
            w: ROW_W,
            h: ROW_H,
            rotation: 0,
            content: "Contact : {{telephone}}",
            fontFamily: "system-ui",
            fontSize: 7.5,
            fontWeight: 600,
            color: "#1a1a1a",
            align: "left",
            zIndex: 8,
          },
          // Emission line
          {
            id: makeId(idx++),
            type: "text",
            x: ROW_LEFT,
            y: rowTop(8) + 1,
            w: ROW_W,
            h: ROW_H,
            rotation: 0,
            content: "{{lieu_emission}}, le {{date_emission}}",
            fontFamily: "system-ui",
            fontSize: 7.5,
            fontWeight: 700,
            color: "#1a1a1a",
            align: "left",
            zIndex: 9,
          },
        ],
      },
    ],
  };
}

export const TEMPLATE_PRESETS: TemplatePreset[] = [
  // ── Empty card ID-1 portrait ──
  {
    id: "blank-card-portrait",
    name: "Carte vierge (portrait)",
    description: "Une carte ID-1 vide en orientation portrait (54 × 85.6 mm).",
    thumbnail: "📇",
    doc: {
      version: 1,
      pages: [
        { id: "p1", name: "Recto", widthMm: 54, heightMm: 85.6, elements: [] },
        { id: "p2", name: "Verso", widthMm: 54, heightMm: 85.6, elements: [] },
      ],
    },
  },
  // ── Empty card ID-1 landscape ──
  {
    id: "blank-card-landscape",
    name: "Carte vierge (paysage)",
    description: "Une carte ID-1 vide en orientation paysage (85.6 × 54 mm).",
    thumbnail: "💳",
    doc: {
      version: 1,
      pages: [
        { id: "p1", name: "Recto", widthMm: 85.6, heightMm: 54, elements: [] },
        { id: "p2", name: "Verso", widthMm: 85.6, heightMm: 54, elements: [] },
      ],
    },
  },
  // ── Niger Police starter preset ──
  {
    id: "niger-police-portrait",
    name: "Police Niger (modèle)",
    description:
      "Modèle inspiré de la carte d'identité professionnelle de la Police Niger : photo, grade en cartouche rouge, champs sur le verso.",
    thumbnail: "🚓",
    doc: nigerPolicePresetDoc(),
  },
];
