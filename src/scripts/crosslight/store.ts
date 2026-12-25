/** What the prototype remembers between screens and visits: settings, the avatar, best scores, the campaign. */
export const SCHEMES = [
  { name: 'Neon', left: '#ff3a4c', right: '#2f9dff', note: 'The house colours' },
  { name: 'Ember and ice', left: '#ff8a1f', right: '#35e0ff', note: 'Warm against cold' },
  { name: 'Orchid and lime', left: '#d765ff', right: '#b4f33a', note: 'Soft and bright' },
  { name: 'High contrast', left: '#ffd23f', right: '#4a7dff', note: 'Easy to tell apart with any colour vision' },
];
export const WORLDS = [
  { name: 'Arches', note: 'Hoops of light over still water' },
  { name: 'Reeds', note: 'Two banks that play like a level meter' },
  { name: 'Chapel', note: 'Pointed vaults, wide and slow' },
];
export type Settings = { scheme: number; world: number; speed: number; music: number; fx: number; calm: boolean; sparks: boolean; auto: boolean };
export type Me = { name: string; shape: number; visor: number; colour: number };
export type Store = { set: Settings; me: Me; best: Record<string, { s: number; q: number; c: number }>; camp: number[] };

const KEY = 'bs-redesign';
const fresh = (): Store => ({
  set: { scheme: 0, world: 0, speed: 15, music: 0.8, fx: 0.6, calm: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches, sparks: true, auto: false },
  me: { name: 'You', shape: 0, visor: 0, colour: 0 },
  best: {},
  camp: [],
});
const load = (): Store => {
  const f = fresh();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { set: { ...f.set, ...s.set }, me: { ...f.me, ...s.me }, best: s.best ?? {}, camp: Array.isArray(s.camp) ? s.camp : [] };
  } catch { return f; }
};
export const store = load();
// (the pages are built on a server, where there is neither storage nor a screen: the defaults stand in)
export const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* private window: it lasts for the visit */ }
  document.dispatchEvent(new CustomEvent('xl:store'));
};

export const AV = {
  colours: ['#4cc9ff', '#ff4f8b', '#ffb02e', '#7ce86a', '#b98cff', '#eef4f8'],
  shapes: ['Dome', 'Block', 'Fin', 'Halo'],
  visors: ['Band', 'Eyes', 'Bolt', 'Smile'],
};
/** A small visored head, drawn from the avatar's three choices. */
export const face = (m: { shape: number; visor: number; colour: number }) => {
  const c = AV.colours[m.colour % 6];
  const shell = [
    'M20 58V44a30 30 0 0 1 60 0v14q0 22-30 24Q20 80 20 58z',
    'M20 32q0-12 12-12h36q12 0 12 12v32q0 16-16 16H36q-16 0-16-16z',
    'M20 58V46Q22 22 50 18l8-12 4 15q18 8 18 27v10q0 22-30 24Q20 80 20 58z',
    'M23 58V46a27 27 0 0 1 54 0v12q0 20-27 22Q23 78 23 58z',
  ][m.shape % 4];
  const extra = m.shape % 4 === 3 ? `<ellipse cx="50" cy="13" rx="21" ry="5" fill="none" stroke="${c}" stroke-width="4"/>` : '';
  const visor = [
    `<rect x="29" y="44" width="42" height="13" rx="6.500" fill="${c}"/>`,
    `<circle cx="39" cy="51" r="6.500" fill="${c}"/><circle cx="61" cy="51" r="6.500" fill="${c}"/>`,
    `<path d="M29 56l12-12 7 8 9-9 14 11" fill="none" stroke="${c}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`,
    `<path d="M33 48q17 18 34 0" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`,
  ][m.visor % 4];
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M26 100q2-17 24-17t24 17z" fill="${c}" opacity=".55"/><path d="${shell}" fill="#dfeaf1"/><path d="${shell}" fill="${c}" opacity=".2"/><rect x="25" y="37" width="50" height="28" rx="13" fill="#07121d"/>${visor}${extra}</svg>`;
};
export const RIVALS = [
  { name: 'Marta', shape: 1, visor: 1, colour: 1, skill: 0.93 },
  { name: 'Jonas K.', shape: 2, visor: 2, colour: 2, skill: 0.86 },
  { name: 'Priya', shape: 3, visor: 0, colour: 4, skill: 0.8 },
  { name: 'Leo', shape: 0, visor: 3, colour: 3, skill: 0.7 },
];

export type Play = {
  title: string; img: string; bpm: number; diff: number; mode: string;
  mods: string[]; mult: number; top: number; practice?: boolean;
  from: { kind: 'solo' | 'campaign' | 'lobby' | 'party' | 'help'; label?: string; mission?: number; goal?: { kind: 'combo' | 'miss' | 'quality' | 'clear'; n: number }; player?: string };
};
export type Done = { play: Play; score: number; q: number; rank: string; combo: number; full: boolean; cleared: boolean; won: boolean; auto: boolean; xp: number; place: number; best: boolean };
export const bestKey = (title: string, diff: number) => `${title}|${diff}`;

/** Tonight's party: who is playing, whose turn it is, and the scores so far. It lasts for the visit. */
export const party: { on: boolean; names: string[]; turn: number; table: { name: string; title: string; rank: string; s: number }[] } = { on: false, names: ['Ana', 'Leo'], turn: 0, table: [] };
