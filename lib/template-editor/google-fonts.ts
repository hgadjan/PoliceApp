export interface GoogleFont {
  family: string;
  importUrl: string;
  variants: number[];
  category: "sans-serif" | "serif" | "display" | "monospace" | "handwriting";
}

export const GOOGLE_FONTS: GoogleFont[] = [
  // Sans-serif
  { family: "Inter", importUrl: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap", variants: [400, 500, 600, 700, 800], category: "sans-serif" },
  { family: "Roboto", importUrl: "https://fonts.googleapis.com/css2?family=Roboto:wght@300;400;500;700;900&display=swap", variants: [300, 400, 500, 700, 900], category: "sans-serif" },
  { family: "Open Sans", importUrl: "https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;500;600;700&display=swap", variants: [400, 500, 600, 700], category: "sans-serif" },
  { family: "Lato", importUrl: "https://fonts.googleapis.com/css2?family=Lato:wght@300;400;700;900&display=swap", variants: [300, 400, 700, 900], category: "sans-serif" },
  { family: "Montserrat", importUrl: "https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;600;700;800;900&display=swap", variants: [300, 400, 500, 600, 700, 800, 900], category: "sans-serif" },
  { family: "Poppins", importUrl: "https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700;800&display=swap", variants: [300, 400, 500, 600, 700, 800], category: "sans-serif" },
  { family: "Source Sans 3", importUrl: "https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;500;600;700;900&display=swap", variants: [400, 500, 600, 700, 900], category: "sans-serif" },
  { family: "Nunito", importUrl: "https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800;900&display=swap", variants: [400, 500, 600, 700, 800, 900], category: "sans-serif" },
  { family: "Work Sans", importUrl: "https://fonts.googleapis.com/css2?family=Work+Sans:wght@400;500;600;700;800&display=swap", variants: [400, 500, 600, 700, 800], category: "sans-serif" },
  // Serif
  { family: "Merriweather", importUrl: "https://fonts.googleapis.com/css2?family=Merriweather:wght@300;400;700;900&display=swap", variants: [300, 400, 700, 900], category: "serif" },
  { family: "Playfair Display", importUrl: "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600;700;800;900&display=swap", variants: [400, 500, 600, 700, 800, 900], category: "serif" },
  { family: "Lora", importUrl: "https://fonts.googleapis.com/css2?family=Lora:wght@400;500;600;700&display=swap", variants: [400, 500, 600, 700], category: "serif" },
  { family: "PT Serif", importUrl: "https://fonts.googleapis.com/css2?family=PT+Serif:wght@400;700&display=swap", variants: [400, 700], category: "serif" },
  // Display
  { family: "Oswald", importUrl: "https://fonts.googleapis.com/css2?family=Oswald:wght@300;400;500;600;700&display=swap", variants: [300, 400, 500, 600, 700], category: "display" },
  { family: "Bebas Neue", importUrl: "https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap", variants: [400], category: "display" },
  { family: "Anton", importUrl: "https://fonts.googleapis.com/css2?family=Anton&display=swap", variants: [400], category: "display" },
  // Monospace
  { family: "JetBrains Mono", importUrl: "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700;800&display=swap", variants: [400, 500, 600, 700, 800], category: "monospace" },
  { family: "Fira Code", importUrl: "https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600;700&display=swap", variants: [400, 500, 600, 700], category: "monospace" },
];

/** Build a single combined @import statement for the given Google Fonts. */
export function googleFontsImportCss(families: string[]): string {
  if (families.length === 0) return "";
  const used = GOOGLE_FONTS.filter((f) => families.includes(f.family));
  if (used.length === 0) return "";
  return used.map((f) => `@import url('${f.importUrl}');`).join("\n");
}

/** Build a <link rel="stylesheet"> URL for use at runtime. Returns null if no fonts. */
export function googleFontsLinkUrl(families: string[]): string | null {
  const used = GOOGLE_FONTS.filter((f) => families.includes(f.family));
  if (used.length === 0) return null;
  const familyParams = used.map((f) => {
    const weights = f.variants.join(";");
    return `family=${encodeURIComponent(f.family)}:wght@${weights}`;
  });
  return `https://fonts.googleapis.com/css2?${familyParams.join("&")}&display=swap`;
}
