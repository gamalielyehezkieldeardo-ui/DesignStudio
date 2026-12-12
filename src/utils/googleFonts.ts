export interface FontOption {
  name: string;
  category: 'Sans' | 'Serif' | 'Display' | 'Mono';
}

export const STUDIO_FONTS: FontOption[] = [
  { name: 'Plus Jakarta Sans', category: 'Sans' },
  { name: 'DM Sans', category: 'Sans' },
  { name: 'Outfit', category: 'Display' },
  { name: 'Manrope', category: 'Sans' },
  { name: 'Bricolage Grotesque', category: 'Display' },
  { name: 'Poppins', category: 'Sans' },
  { name: 'Montserrat', category: 'Sans' },
  { name: 'Archivo', category: 'Display' },
  { name: 'Oswald', category: 'Display' },
  { name: 'Playfair Display', category: 'Serif' },
  { name: 'Fraunces', category: 'Serif' },
  { name: 'Lora', category: 'Serif' },
  { name: 'Cormorant Garamond', category: 'Serif' },
  { name: 'JetBrains Mono', category: 'Mono' },
  { name: 'Space Mono', category: 'Mono' },
];

const loadedFonts = new Set<string>([
  'Plus Jakarta Sans',
  'DM Sans',
  'Outfit',
  'Playfair Display',
  'JetBrains Mono',
]);

export function loadGoogleFont(fontName: string): void {
  if (!fontName || loadedFonts.has(fontName)) return;
  loadedFonts.add(fontName);
  const encoded = fontName.replace(/\s+/g, '+');
  const linkId = `ds-font-${encoded}`;
  if (document.getElementById(linkId)) return;

  const link = document.createElement('link');
  link.id = linkId;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encoded}:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,700&display=swap`;
  document.head.appendChild(link);
}

export function loadAllStudioFonts(): void {
  STUDIO_FONTS.forEach((f) => loadGoogleFont(f.name));
}
