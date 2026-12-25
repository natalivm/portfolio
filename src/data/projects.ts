/**
 * Every project on the site comes from this list. All of them are real.
 *
 * - caseStudy: true  → gets a full page at /work/<slug>
 * - caseStudy: false → opens in the quick-view lightbox from the work index
 * - featured: true   → shown on the homepage (keep it to 4–6)
 * - cover            → path under /public for a real image; while it is
 *                      missing, a generated placeholder poster is drawn from
 *                      `art` and `palette`.
 * - coverPosition    → which part of the image to keep when a frame crops it,
 *                      as CSS object-position (default: centre).
 * - link             → an outside page for the project, such as a store listing.
 */

const allDisciplines = [
  'Product design',
  'Game UI',
  'Art direction',
  'AI production',
  'Research',
  'Prototyping',
] as const;

export type Discipline = (typeof allDisciplines)[number];
export type Art = 'sun' | 'grid' | 'type' | 'stack' | 'waves' | 'arch' | 'label';

export interface Project {
  slug: string;
  title: string;
  client: string;
  year: number;
  /** The years shown on the case study, when the work ran longer than one year, such as '2021–2023'. */
  period?: string;
  disciplines: Discipline[];
  summary: string;
  role?: string;
  /**
   * The case study in short, for a reader with a minute: what you did, what made it hard,
   * the decision that shaped it and what changed. Say only what the case itself shows.
   */
  brief?: { part: string; challenge: string; decision: string; changed: string };
  caseStudy: boolean;
  featured?: boolean;
  cover?: string;
  coverAlt?: string;
  coverPosition?: string;
  link?: { label: string; href: string };
  /** A page theme for the case study, defined in global.css. */
  theme?: 'blue' | 'space' | 'river' | 'sky';
  /** Path under /public to an interactive prototype's HTML file (name the file: the dev server does not resolve a bare folder); shown on the case study page. */
  prototype?: string;
  art: Art;
  /** [ground, ink, accent] for the placeholder poster */
  palette: [string, string, string];
}

const raw: Project[] = [
  { slug: 'next-games', title: 'Next Games', client: 'Puzzle games app', year: 2023, disciplines: ['Product design', 'Game UI', 'Prototyping'], art: 'grid', palette: ['#eaf3ff', '#0b1a30', '#3a8dff'], caseStudy: true, featured: true, role: 'Product designer', cover: '/covers/next-games.png', coverAlt: 'Phone showing the Home screen with the recent games sheet pulled up', prototype: '/prototypes/next-games/index.html', summary: 'Puzzle cards on the Home screen: pick up the game you left, or pull the card up to see every game in progress.', brief: { part: 'Product design: the player stories, the card’s states and the rules of the Home list.', challenge: 'Players keep several puzzles going at once. Home has to say which game is which, and what to do next, at a glance.', decision: 'One card that keeps its format everywhere, and shows only what matters in the place it appears.', changed: 'The same card covers classic chapters, the daily puzzle and live events, from first tap to complete.' } },
  { slug: 'balloon-sprint', title: 'Balloon Sprint', client: 'Bluetile Games', year: 2025, disciplines: ['Art direction', 'AI production', 'Game UI'], art: 'sun', palette: ['#8fd3f5', '#06263f', '#f6b62a'], caseStudy: true, theme: 'sky', cover: '/covers/balloon-sprint.webp', coverAlt: 'Balloon Sprint key art: five hot-air balloons race over a flowery meadow toward gold, silver and purple treasure chests', link: { label: 'Sort Journey on Google Play', href: 'https://play.google.com/store/apps/details?id=com.playgames.sorting' }, summary: 'Balloon Sprint, a Sort Journey event: five players, one balloon each, and the first three to beat their levels win a chest.', brief: { part: 'The event’s art, its screens and popups, and how it shows on Home and at every level start.', challenge: 'Five players race while you are busy playing a puzzle. You should know who is winning without stopping to work it out.', decision: 'Five lanes side by side, a count over every balloon, and the prizes at the top, where the balloons are heading.', changed: 'The race follows the player: an icon on Home that carries your place, and a strip of everyone’s progress before each level.' } },
  { slug: 'beat-saber', title: 'Beat Saber', client: 'Beat Games, Meta', year: 2023, period: '2021–2023', disciplines: ['Game UI', 'Prototyping'], art: 'type', palette: ['#07070b', '#ff3a4c', '#2f9dff'], caseStudy: true, theme: 'space', cover: '/covers/beat-saber.svg', coverAlt: 'The Beat Saber logo in neon: BEAT in red above SABER in blue, on black', summary: 'Two and a half years at Beat Games, the Meta studio behind the VR rhythm game.' },
  { slug: 'sort-journey', title: 'Sort Journey', client: 'Bluetile Games', year: 2026, disciplines: ['Art direction', 'AI production', 'Game UI'], art: 'stack', palette: ['#c8622a', '#2b2f5e', '#f6a623'], caseStudy: true, featured: true, theme: 'blue', cover: '/covers/sort-journey.webp', coverAlt: 'Sort Journey key art for the Collections feature: the game logo, three sticker packs, a corgi and a stack of photo albums', link: { label: 'Sort Journey on Google Play', href: 'https://play.google.com/store/apps/details?id=com.playgames.sorting' }, summary: 'Collections for Sort Journey, a travel puzzle game by Bluetile Games: the art direction, and an AI pipeline that made around 180 cards a season.', brief: { part: 'Art direction, the feature’s screens and assets, and the AI pipeline behind the cards.', challenge: 'A season needs about 180 card illustrations, and art production took two to three months.', decision: 'Build a custom game style in Layer AI, let Claude write each card’s prompt, and render the cards in batches.', changed: 'Art production came down from two to three months to two weeks.' } },
  { slug: 'bestplay', title: 'BestPlay', client: 'BestPlay', year: 2026, disciplines: ['Art direction', 'Product design', 'Research'], art: 'arch', palette: ['#187ae3', '#f7f8ff', '#0bdd66'], caseStudy: true, featured: true, role: 'Visual development', cover: '/covers/bestplay.webp', coverAlt: 'The BestPlay home screen before and after the revamp, two phones side by side', link: { label: 'BestPlay on Google Play', href: 'https://play.google.com/store/apps/details?id=com.bestplay.app' }, summary: 'Visual development for a revamp of BestPlay, an app that pays people to play: a look that earns trust without losing the fun.', brief: { part: 'Visual development for the revamp, and the research behind it.', challenge: 'The look had drifted toward a casino, and its players have good reason to distrust apps that promise money.', decision: 'Look trustworthy without looking like a bank: calm the frame, keep the play inside it.', changed: 'A lighter Home, dollars in place of coin totals, plain promises in place of jackpots, and a fox with an everyday life.' } },
  { slug: 'river-race', title: 'River Race', client: 'Bluetile Games', year: 2026, disciplines: ['Art direction', 'AI production', 'Game UI'], art: 'waves', palette: ['#3ab5c3', '#04262e', '#f6b62a'], caseStudy: true, featured: true, theme: 'river', cover: '/covers/river-race.webp', coverAlt: 'River Race key art: a crowned corgi leads a pink and a purple pet up a path of lily pads toward three trophies on a jungle island, while more pets wait on a wooden dock', link: { label: 'Sort Journey on Google Play', href: 'https://play.google.com/store/apps/details?id=com.playgames.sorting' }, summary: 'River Race, a timed event in Sort Journey: hop up the river one won level at a time, and fall in on your first loss.', brief: { part: 'The race board and its art, the racers, rewards and popups, and how the event lives on Home.', challenge: 'One phone screen has to hold ten levels, a pack of racers and three prizes, and still read at a glance.', decision: 'Make the path the progress bar: one lily pad for every level, with the prizes in sight from the first second.', changed: 'A board of six separate layers, which the game puts together in code.' } },
];

/** Newest first; ties keep the order above. */
export const projects: Project[] = raw
  .map((p, i) => ({ p, i }))
  .sort((a, b) => b.p.year - a.p.year || a.i - b.i)
  .map(({ p }) => p);

export const caseStudies = projects.filter((p) => p.caseStudy);
export const featured = projects.filter((p) => p.featured);

/** The disciplines that have at least one project, for the work page's filters. */
export const disciplines = allDisciplines.filter((d) => projects.some((p) => p.disciplines.includes(d)));

export function countBy(d: Discipline) {
  return projects.filter((p) => p.disciplines.includes(d)).length;
}

export function slugify(d: string) {
  return d.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

export function related(p: Project, n = 3) {
  return projects
    .filter((o) => o.slug !== p.slug)
    .map((o) => ({ o, score: o.disciplines.filter((d) => p.disciplines.includes(d)).length * 10 - Math.abs(o.year - p.year) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map(({ o }) => o);
}
