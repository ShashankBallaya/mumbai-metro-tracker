/** How to change lines: src/data/interchanges-3d.json joined with the link's facts in connectors.json. */
import raw from '../data/interchanges-3d.json';
import connectorsRaw from '../data/connectors.json';
import type { Grade } from './data';

export interface Fact { value: string | number | null; status: Grade | null; source_url: string | null; note?: string }
/** x, z and the level, in the scene's metres. */
export type PathPoint = [number, number, string];
export interface Step { go: 'off' | 'down' | 'across' | 'up' | 'board'; title: string; tag: string; text: string; unknown?: string; status: Grade; source_url: string; path: PathPoint[] }
export interface Way { id: string; label: string; from: number; to: number; steps: Step[] }
export interface IxLine { name: string; sub: string; colour: string; state: 'open' | 'building' | 'planned' }
export interface Level { id: string; name: string; y: number; sheet: number }
type Span = [number, number];
export interface CheckSpot { level: string; at: Span; dir: Span; side: 1 | -1; gate: number; busy?: boolean; tail?: PathPoint[] }
export interface Building {
  line: number; built: boolean; at: Span; turn: number;
  platforms: { level: string; x: Span; z: Span; hole?: [number, number, number, number]; doors?: { z: number; first: number; count: number; open: number } }[];
  tracks: { level: string; x: Span; z: number; train?: number; open?: number; side?: number }[];
  floors: { level: string; x: Span; z: Span }[];
  stairs: { from: string; to: string; at: Span; dir: number; kind: string; run?: number }[];
  /** A line of ticket gates: across x at one x, or across z at one z. */
  gates: { level: string; x: number | Span; z: number | Span }[];
  /** Security checks. `at` is where the walk meets the start of the belt, `side` is the scanner's side, `gate` the metres to the ticket gates.
   *  A busy one has its own passengers, who go on along `tail`. */
  checks?: CheckSpot[];
  /** Glass railings that part the paid area from the hall. */
  rails?: { level: string; from: Span; to: Span }[];
  roofs: { level: string; x: Span; z: Span }[];
  numbers: { n: string; level: string; at: Span }[];
  pillars: PathPoint[];
  signs: { text: string; level: string; at: Span; way?: string; drop?: number }[];
}
/** The street between two entrances, drawn after a photo. */
export interface Street {
  level: string; source_url: string;
  /** The foot of the stairs under the arched roof, and the head of the stairs under the flat roof. */
  arch: Span; pavilion: { at: Span; label: string; name: string; name_hi: string }; sign: Span;
  shops: { x: Span; z: Span; h: number }[];
  /** Street lamps beside the way: place, and the side the arm points to. They are decoration, like the trees. */
  lamps?: [number, number, number, number][];
  /** The yellow guide strips. */
  strips: Span[][];
  wires: [[number, number, number], [number, number, number]][];
}
export interface SceneData {
  gap: number; az?: number; buildings: Building[];
  links: { kind: string; built: boolean; width: number; points: PathPoint[] }[];
  roads: { x: Span; z: Span }[];
  /** `hole` is where a stair goes down through it: x from, x to, z from, z to. */
  ground?: { level: string; x: Span; z: Span; hole?: [number, number, number, number] }[];
  street?: Street;
}
export interface Interchange {
  id: string; connector: string; place: string; layout: string; layout_checked: boolean; intro: string; layout_note: string; layout_source: string;
  stations: { line: string; id: string }[]; lines: IxLine[]; levels: Level[];
  links: { type: string; from: number; to: number; length_m: Fact }[];
  facts: { new_ticket: Fact; floors: Fact; step_free: Fact; paid_area: Fact };
  ways: Way[]; scene: SceneData;
  /** From connectors.json. */
  open: boolean; stateWord: string; link: { type: string; status: Grade; source_url: string };
}

/** The state of the link in the reader's words. Only "open" may ever read as open. */
const WORD: Record<string, string> = { open: 'Yes, open', construction: 'Not open yet. The link is being built', tendered: 'Not open yet. The link is out to tender', approved: 'Not open yet. The link is approved', planned: 'Not open yet. The link is only planned', proposed: 'Not open yet. The link is only proposed' };

const connectors = new Map((connectorsRaw.connectors as { id: string; type: string; work_status: string; status: string; source_url: string }[]).map((c) => [c.id, c]));
export const interchanges: Interchange[] = (raw.interchanges as unknown as Omit<Interchange, 'open' | 'stateWord' | 'link'>[]).map((x) => {
  const c = connectors.get(x.connector)!;
  return { ...x, open: c.work_status === 'open', stateWord: WORD[c.work_status] ?? 'Not open yet', link: { type: c.type, status: c.status as Grade, source_url: c.source_url } };
});
export const interchangeAt = (line: string, station: string) => interchanges.find((x) => x.stations.some((s) => s.line === line && s.id === station));
export const interchangesOn = (line: string) => interchanges.filter((x) => x.stations.some((s) => s.line === line));
