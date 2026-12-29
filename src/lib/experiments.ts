/**
 * The experiments (/experiments/): new ideas that readers can try before they reach the main pages.
 * An experiment is noindex, stays out of the sitemap, and says on the page what we have not checked yet.
 * When it is ready: move it to its real page, then set `state: 'moved'` and `movedTo` here.
 */
export interface Experiment {
  slug: string;
  title: string;
  what: string;
  /** The stations or lines it covers so far. */
  covers: string;
  /** ISO date it opened to readers. */
  since: string;
  state: 'testing' | 'moved';
  movedTo?: string;
  /** What must be true before it moves to the main pages. */
  toCheck: string;
  cta: string;
}
export const experiments: Experiment[] = [
  {
    slug: 'exits',
    title: 'Marol Naka and CSMT exits: which one do I take?',
    what: 'Choose where you want to go, and the sign shows your exit. The map shows where it comes out on the street.',
    covers: 'Marol Naka and CSMT, Line 3',
    since: '2026-12-29',
    state: 'testing',
    toCheck: 'We still have to walk the exits, find two doors at CSMT and see which exits have a lift.',
    cta: 'Try the exit map',
  },
];
export const experimentPath = (e: Pick<Experiment, 'slug'>) => `/experiments/${e.slug}/`;
