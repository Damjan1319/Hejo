import type { Lang } from './i18n';

/** Tema dana: ista za sve tog dana, pa ljudi objavljuju na istu temu. */
const PROMPTS: [string, string][] = [
  ['Pogled sa tvog prozora', 'The view from your window'],
  ['Šta je danas na tvom tanjiru?', 'What’s on your plate today?'],
  ['Mesto u gradu koje voliš', 'A spot in town you love'],
  ['Tvoja šolja kafe ili čaja', 'Your cup of coffee or tea'],
  ['Nešto što te danas nasmejalo', 'Something that made you smile today'],
  ['Nebo iznad tebe, baš sad', 'The sky above you, right now'],
  ['Tvoj ljubimac (ili komšijin)', 'Your pet (or your neighbour’s)'],
  ['Stara fotka koju voliš', 'An old photo you love'],
  ['Šta trenutno slušaš?', 'What are you listening to right now?'],
  ['Gde danas radiš ili učiš', 'Where you’re working or studying today'],
  ['Najlepša boja koju si danas video', 'The best colour you saw today'],
  ['Preporuči nešto svojima', 'Recommend something to your people'],
  ['Nešto što si sam napravio', 'Something you made yourself'],
  ['Ulica kojom prolaziš svaki dan', 'The street you walk every day'],
  ['Knjiga, film ili serija za preporuku', 'A book, film or show you’d recommend'],
  ['Ko ti je danas ulepšao dan?', 'Who made your day better today?'],
  ['Mali detalj koji svi propuštaju', 'A small detail everyone misses'],
  ['Tvoj omiljeni kutak u kući', 'Your favourite corner at home'],
  ['Plan za vikend', 'Your weekend plan'],
  ['Pitanje za tvoje ljude', 'A question for your people'],
  ['Nešto zeleno', 'Something green'],
  ['Šta te danas čeka?', 'What’s ahead of you today?'],
  ['Najbolji zalogaj ove nedelje', 'The best bite of the week'],
  ['Mesto gde bi sad najradije bio', 'Where you’d rather be right now']
];

export function dayNumber(d = new Date()): number {
  return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
}
export function promptIndex(d = new Date()): number {
  return dayNumber(d) % PROMPTS.length;
}
export function promptText(i: number, lang: Lang): string {
  const p = PROMPTS[((i % PROMPTS.length) + PROMPTS.length) % PROMPTS.length];
  return lang === 'en' ? p[1] : p[0];
}
