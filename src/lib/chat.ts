import type { Dict } from './i18n';

/** Ugrađene pozadine čata. Ključ se čuva u bazi; sopstvena slika se čuva kao "img:<putanja u chat bucketu>". */
export const BACKGROUNDS: { key: string; label: (t: Dict) => string; css: string; dark?: boolean }[] = [
  { key: 'none', label: (t) => t.bgNone, css: '#EFEEE9' },
  { key: 'sand', label: (t) => t.bgSand, css: '#F4EBD6' },
  { key: 'lilac', label: (t) => t.bgLilac, css: '#E6DFFA' },
  { key: 'sky', label: (t) => t.bgSky, css: 'radial-gradient(circle at 80% 15%, #F0B43C 0 32px, transparent 33px), #CFE0EE' },
  { key: 'sea', label: (t) => t.bgSea, css: 'linear-gradient(#CFE0EE 0 55%, #5B8DB8 55% 58%, #2C5C8A 58%)' },
  { key: 'night', label: (t) => t.bgNight, css: 'radial-gradient(circle at 75% 20%, #F6E2C4 0 26px, transparent 27px), #23263F', dark: true }
];

export function backgroundFor(key: string | null | undefined) {
  return BACKGROUNDS.find((b) => b.key === key) ?? BACKGROUNDS[0];
}
