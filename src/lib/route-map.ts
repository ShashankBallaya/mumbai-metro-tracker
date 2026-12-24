/**
 * The downloadable route maps (/maps/ and /maps/<line>/), in the "front page" style the owner chose on
 * 2026-12-10 (prototype: src/pages/lab/route-map.astro, local only).
 *
 * Two views:
 *   - network: every line on one map, with a register of lines by stage;
 *   - line: one line zoomed to its own extent, every station named, the rest of the network faint behind,
 *     and the stations listed in order with the lines you can change to.
 * Three frames, drawn at the size they ship:
 *   post 1080 x 1350 (Instagram 4:5), wall 1080 x 1920 (phone 9:16; the top quarter stays clear for the
 *   lock-screen clock), a4 1240 x 1754 (A4 at 150 dpi; scripts/route-maps.mjs prints it as a PDF).
 * Positions are geographic (Web Mercator) from src/data/network-geometry.geojson, the hub's own drawing.
 * The network view adds a gentle fisheye on the crowded core. Station names come from each line's own
 * station data (tracked lines), open-stations.json (OpenStreetMap) or planned-stations.json.
 * The SVG carries its colours and fonts by name, so it stands alone when a script captures it.
 */
import { lines, getLine, type LineId } from './data';
import { network, type NetworkLine, type Stage } from './network';
import geometryRaw from '../data/network-geometry.geojson?raw';
import openStations from '../data/open-stations.json';
import plannedStations from '../data/planned-stations.json';
import waterRaw from '../data/water-metro.geojson?raw';

export type Frame = 'post' | 'wall' | 'a4';
export const FRAMES: Record<Frame, { w: number; h: number; label: string }> = {
  post: { w: 1080, h: 1350, label: 'Instagram post (4:5)' },
  wall: { w: 1080, h: 1920, label: 'Phone wallpaper (9:16)' },
  a4: { w: 1240, h: 1754, label: 'A4 print' },
};
/** The month the maps show. Change it when the maps are captured again. */
export const AS_OF = 'Dec 2026';
export const AS_OF_ISO = '2026-12-24';
const SITE = 'mumbaimetrotracker.com';

/* Colours: the tokens.css values, written out so the SVG stands alone as a file. */
const HEX: Record<string, string> = {
  'line-4': '#1d7a3a',
  'line-6': '#c2306e',
  'line-7a': '#c0272b',
  'line-9': '#c0272b',
  'thane-ring': '#6a3fb0',
  'line-2b': '#f2c11d',
  'line-orange': '#f26b1d',
  'net-blue': '#2f6fd6',
  'net-red': '#d42e2e',
  'net-aqua': '#36b7c9',
  'net-gold': '#d9a521',
};
/** Line colours that take navy text (tokens.css on- values). */
const NAVY_ON = new Set(['line-2b', 'line-orange', 'net-aqua', 'net-gold']);
/** Morning paper. */
// water: the Water Metro's sea blue (tokens.css --water, morning paper); waterGlow: its night blue, as a soft band.
const C = { water: '#0d4d78', waterGlow: '#9bd3f5', paper: '#efe9de', paper3: '#d9d0c0', ink: '#111a28', ink2: '#4a453e', ink3: '#5f584f', rule: '#bdb3a2', navy: '#0c1422', faint: '#cfc5b3' };

const DISPLAY = `font-family:'Anek Latin Variable',system-ui,sans-serif;font-weight:800;font-stretch:75%;text-transform:uppercase`;
const DISPLAY_MID = `font-family:'Anek Latin Variable',system-ui,sans-serif;font-weight:640;font-stretch:80%`;
const BODY = `font-family:'Mukta',system-ui,sans-serif`;
const NUM = `font-variant-numeric:tabular-nums lining-nums`;
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const f1 = (v: number) => v.toFixed(1);

/* ---------- Data ---------- */

export interface MapStation {
  name: string;
  lat: number;
  lng: number;
  /** Other lines with a station within 400 m: where you can change. */
  changes: string[];
  /** False where no source gives the station's position yet: listed and counted, not drawn. */
  placed: boolean;
  /** True where the map spaces the station evenly along the route between its placed neighbours. */
  spaced: boolean;
}
export interface MapLine {
  id: string;
  /** X handles of readers whose station lists give some of the names shown. */
  namesBy: string[];
  mark: string;
  label: string;
  route: string;
  token: string | null;
  colour: string | null;
  stage: Stage;
  open: 'all' | 'part' | 'none';
  pieces: { stage: Stage; coords: number[][] }[];
  /** Every station, in order. */
  stations: MapStation[];
  /** The stations with a position, in order: the ones the map draws. */
  onMap: MapStation[];
  /** The line's tracker on this site, if it has one. */
  href: string | null;
  /** Where the station list comes from, for the page's source line. */
  stationSource: 'tracker' | 'osm' | 'planned' | null;
}

const geometry = JSON.parse(geometryRaw) as GeoJSON.FeatureCollection;
const info = (l: NetworkLine) => lines.find((x) => x.id === l.trackedId);
const tokenOf = (l: NetworkLine): string | null => l.colour ?? (info(l)?.colour as string | undefined) ?? null;
const markOf = (l: NetworkLine) => l.number.replace(/^NM/, 'N');
const routeOf = (l: NetworkLine) => info(l)?.route_short ?? (l.system ? l.name.split(', ').slice(1).join(', ') || l.name : l.name);
const labelOf = (l: NetworkLine) => info(l)?.label ?? (l.system ? l.name.split(', ')[0] : `Line ${l.number}`);
const clean = (n: string) => n.replace(/\s*\(.*\)$/, '').replace(/ Metro$/, '').trim();

type Raw = { name: string; lat: number | null; lng: number | null; name_by?: string };
function stationsOf(l: NetworkLine): { list: Raw[]; source: MapLine['stationSource'] } {
  if (l.trackedId) {
    const line = getLine(l.trackedId as LineId);
    // Every station, with or without a position: the list and the count must match the line's own page.
    const list = [...line.stations].sort((a, b) => a.order - b.order).map((s) => ({ name: s.name, lat: s.location.lat, lng: s.location.lng, name_by: (s as { name_by?: string }).name_by }));
    return { list, source: 'tracker' };
  }
  const open = (openStations.lines as Record<string, { stations: Raw[] }>)[l.id];
  if (open) return { list: open.stations.map((s) => ({ name: s.name, lat: s.lat, lng: s.lng, name_by: s.name_by })), source: 'osm' };
  const planned = (plannedStations.lines as Record<string, { stations: Raw[] }>)[l.id];
  if (planned) return { list: planned.stations.map((s) => ({ name: s.name, lat: s.lat, lng: s.lng })), source: 'planned' };
  return { list: [], source: null };
}

const hasPos = (s: Raw): s is { name: string; lat: number; lng: number } => s.lat !== null && s.lng !== null;
const km = (a: Raw, b: Raw) => (hasPos(a) && hasPos(b) ? Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 105) : Infinity);

const built = network.map((l) => {
  const pieces: MapLine['pieces'] = [];
  for (const f of geometry.features) {
    const p = f.properties as { line: string; stage?: Stage };
    if (p.line !== l.id || f.geometry.type === 'Point') continue;
    const g = f.geometry;
    const ls = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    for (const c of ls) pieces.push({ stage: p.stage ?? 'planned', coords: c as number[][] });
  }
  const opParts = l.parts.filter((p) => p.stage === 'operational').length;
  const token = tokenOf(l);
  const st = stationsOf(l);
  return {
    id: l.id,
    mark: markOf(l),
    label: labelOf(l),
    route: routeOf(l),
    token,
    colour: token ? HEX[token] ?? null : null,
    stage: l.stage,
    open: (opParts === 0 ? 'none' : opParts === l.parts.length ? 'all' : 'part') as MapLine['open'],
    pieces,
    raw: st.list,
    href: l.href ?? null,
    stationSource: st.source,
  };
});
/** The route as one polyline in metres, with the distance along it at each vertex. */
function routeLine(pieces: MapLine['pieces']) {
  const kx = 111_319.49 * Math.cos((19.1 * Math.PI) / 180);
  const ky = 111_132.954;
  const pts = pieces.flatMap((p) => p.coords).map(([x, y]) => [x * kx, y * ky]);
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const along = (lng: number, lat: number) => {
    const q = [lng * kx, lat * ky];
    let best = Infinity;
    let d = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1];
      const vx = pts[i][0] - ax;
      const vy = pts[i][1] - ay;
      const L2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((q[0] - ax) * vx + (q[1] - ay) * vy) / L2));
      const e = Math.hypot(ax + vx * t - q[0], ay + vy * t - q[1]);
      if (e < best) [best, d] = [e, at[i - 1] + t * Math.sqrt(L2)];
    }
    return d;
  };
  const point = (d: number) => {
    let i = 1;
    while (i < pts.length - 1 && at[i] < d) i++;
    const t = (d - at[i - 1]) / (at[i] - at[i - 1] || 1);
    return { lng: (pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t) / kx, lat: (pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t) / ky };
  };
  return { along, point };
}

/** Stations with no position, between two that have one, are spaced evenly along the route between them. */
function spaceOut(raw: Raw[], pieces: MapLine['pieces']): (Raw & { spaced: boolean })[] {
  const out = raw.map((s) => ({ ...s, spaced: false }));
  if (!pieces.length) return out;
  const r = routeLine(pieces);
  for (let i = 0; i < out.length; i++) {
    if (hasPos(out[i])) continue;
    const a = i - 1;
    let b = i;
    while (b < out.length && !hasPos(out[b])) b++;
    if (a < 0 || b >= out.length) { i = b; continue; }
    const da = r.along(out[a].lng as number, out[a].lat as number);
    const db = r.along(out[b].lng as number, out[b].lat as number);
    for (let k = a + 1; k < b; k++) {
      const p = r.point(da + ((db - da) * (k - a)) / (b - a));
      out[k] = { ...out[k], lat: p.lat, lng: p.lng, spaced: true };
    }
    i = b;
  }
  return out;
}

export const mapLines: MapLine[] = built.map((l) => {
  const stations = spaceOut(l.raw, l.pieces).map((s) => ({
    name: clean(s.name),
    lat: s.lat ?? 0,
    lng: s.lng ?? 0,
    placed: hasPos(s),
    spaced: s.spaced,
    // Interchanges only from real positions: a spaced station is a guess.
    changes: s.spaced ? [] : built.filter((o) => o.id !== l.id && o.raw.some((t) => km(s, t) < 0.4)).map((o) => o.id),
  }));
  // Readers whose station lists give some of the names (stations name_by), credited on the image and the page.
  const namesBy = [...new Set(l.raw.map((s) => s.name_by).filter((h): h is string => !!h))];
  return { ...l, stations, onMap: stations.filter((s) => s.placed), namesBy };
});
const byId = new Map(mapLines.map((l) => [l.id, l]));
const drawn = mapLines.filter((l) => l.pieces.length);
/** Lines with a drawn route and at least two named stations get a map of their own. */
export const lineMaps = drawn.filter((l) => l.onMap.length >= 2);
export const undrawn = mapLines.filter((l) => !l.pieces.length);
export const lineById = (id: string) => byId.get(id);

/* ---------- Projection ---------- */

const mercRaw = ([lng, lat]: number[]) => [lng, Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * (180 / Math.PI)];
// The network view's fisheye around the island's middle (near Kurla): the crowded core grows and the far
// ends of Lines 5, 12 and 13 come closer. Directions stay true; distance from the core goes as r^0.72.
const CORE = mercRaw([72.885, 19.075]);
const RMAX = Math.max(...drawn.flatMap((l) => l.pieces.flatMap((p) => p.coords.map(mercRaw))).map((c) => Math.hypot(c[0] - CORE[0], c[1] - CORE[1])));
const fisheye = (c: number[]) => {
  const [x, y] = mercRaw(c);
  const dx = x - CORE[0];
  const dy = y - CORE[1];
  const r = Math.hypot(dx, dy);
  if (!r) return [x, y];
  const f = (RMAX * Math.pow(r / RMAX, 0.72)) / r;
  return [CORE[0] + dx * f, CORE[1] + dy * f];
};

interface Box { x: number; y: number; w: number; h: number }
type XY = (c: number[]) => [number, number];
function projector(box: Box, pts: number[][], proj: (c: number[]) => number[], margin = 0): XY {
  const ms = pts.map(proj);
  let x0 = Math.min(...ms.map((c) => c[0]));
  let x1 = Math.max(...ms.map((c) => c[0]));
  let y0 = Math.min(...ms.map((c) => c[1]));
  let y1 = Math.max(...ms.map((c) => c[1]));
  const mx = (x1 - x0) * margin;
  const my = (y1 - y0) * margin;
  [x0, x1, y0, y1] = [x0 - mx, x1 + mx, y0 - my, y1 + my];
  const k = Math.min(box.w / (x1 - x0 || 1e-9), box.h / (y1 - y0 || 1e-9));
  const ox = box.x + (box.w - (x1 - x0) * k) / 2;
  const oy = box.y + (box.h - (y1 - y0) * k) / 2;
  return (c) => {
    const [x, y] = proj(c);
    return [ox + (x - x0) * k, oy + (y1 - y) * k];
  };
}
const pathD = (coords: number[][], xy: XY, step = 2) =>
  [...coords.filter((_, i) => i % step === 0), coords.at(-1)!].map((c, i) => `${i ? 'L' : 'M'}${xy(c).map(f1).join(' ')}`).join('');

/* ---------- Drawing parts ---------- */

interface Rect { x: number; y: number; w: number; h: number }
const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** Width of a run of Mukta at a size; a little generous, so labels never touch. */
const textW = (t: string, size: number, k = 0.5) => t.length * size * k;
const ORDER: Stage[] = ['future', 'proposed', 'planned', 'under_construction', 'operational'];

function stroke(stage: Stage, sw: number) {
  if (stage === 'operational') return `stroke-width="${f1(sw)}" stroke-linecap="round" stroke-linejoin="round"`;
  if (stage === 'under_construction') return `stroke-width="${f1(sw)}" stroke-dasharray="${f1(sw * 1.6)} ${f1(sw * 0.8)}" stroke-linejoin="round"`;
  return `stroke-width="${f1(sw * 0.5)}" stroke-dasharray="0 ${f1(sw * 0.95)}" stroke-linecap="round"`;
}
const lineColour = (l: MapLine) => l.colour ?? C.ink3;

function mark(x: number, y: number, l: MapLine, r: number) {
  const fill = l.colour ?? C.paper;
  const text = l.colour ? (l.token && NAVY_ON.has(l.token) ? C.navy : '#ffffff') : C.ink;
  const fs = l.mark.length > 2 ? r * 0.8 : r * 1.05;
  return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${fill}"${l.colour ? '' : ` stroke="${C.ink}" stroke-width="${f1(Math.max(1.5, r * 0.11))}"`}/><text x="${f1(x)}" y="${f1(y + fs * 0.36)}" text-anchor="middle" style="${DISPLAY};font-size:${f1(fs)}px;fill:${text}">${esc(l.mark)}</text>`;
}

/** Tries a label at four spots round a point; keeps the first that is free and inside the box. */
function placeLabel(out: string[], taken: Rect[], box: Box, x: number, y: number, t: string, size: number, gap: number, weight = 700) {
  const w = textW(t, size);
  const tries: [number, number, 'start' | 'end' | 'middle'][] = [
    [x + gap, y + size * 0.34, 'start'],
    [x - gap, y + size * 0.34, 'end'],
    [x, y - gap - size * 0.15, 'middle'],
    [x, y + gap + size * 0.8, 'middle'],
    [x + gap * 0.7, y - gap * 0.9, 'start'],
    [x - gap * 0.7, y - gap * 0.9, 'end'],
    [x + gap * 0.7, y + gap * 0.9 + size * 0.6, 'start'],
    [x - gap * 0.7, y + gap * 0.9 + size * 0.6, 'end'],
  ];
  for (const [tx, ty, anchor] of tries) {
    const rx = anchor === 'start' ? tx : anchor === 'end' ? tx - w : tx - w / 2;
    const rect = { x: rx - 2, y: ty - size * 0.78, w: w + 4, h: size * 1.0 };
    if (rect.x < box.x || rect.x + rect.w > box.x + box.w || rect.y < box.y || rect.y + rect.h > box.y + box.h) continue;
    if (taken.some((r) => hit(r, rect))) continue;
    taken.push(rect);
    out.push(`<text x="${f1(tx)}" y="${f1(ty)}" text-anchor="${anchor}" paint-order="stroke" stroke="${C.paper}" stroke-width="${f1(size * 0.28)}" stroke-linejoin="round" style="${BODY};font-weight:${weight};font-size:${size}px;fill:${C.ink}">${esc(t)}</text>`);
    return true;
  }
  return false;
}

/** Rings where lines meet: one for each cluster of stations of different lines within 400 m. */
function rings(ls: MapLine[], xy: XY, minGap: number) {
  const out: { x: number; y: number }[] = [];
  for (const l of ls)
    for (const s of l.onMap) {
      if (!s.changes.length) continue;
      const [x, y] = xy([s.lng, s.lat]);
      if (out.some((r) => Math.hypot(r.x - x, r.y - y) < minGap)) continue;
      out.push({ x, y });
    }
  return out;
}

/** The whole network, every line in its own colour, one mark per line, end-of-line names. */
/** The Water Metro's proposed routes and terminals (KMRL's figure, traced; src/data/water-metro.geojson). */
const water = (JSON.parse(waterRaw) as GeoJSON.FeatureCollection).features;

function networkMap(box: Box, sw: number) {
  const xy = projector(box, drawn.flatMap((l) => l.pieces.flatMap((p) => p.coords)), fisheye);
  const out: string[] = [`<defs><clipPath id="net-clip"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}"/></clipPath></defs>`];
  // The Water Metro first, under the metro: a pale band on the water with a fine sea-blue dotted line on it.
  out.push('<g clip-path="url(#net-clip)">');
  for (const f of water) {
    if (f.geometry.type !== 'LineString') continue;
    const d = pathD(f.geometry.coordinates as number[][], xy);
    out.push(`<path d="${d}" fill="none" stroke="${C.waterGlow}" stroke-opacity="0.55" stroke-width="${f1(sw * 1.5)}" stroke-linecap="round" stroke-linejoin="round"/>`);
    out.push(`<path d="${d}" fill="none" stroke="${C.water}" stroke-width="${f1(sw * 0.42)}" stroke-dasharray="${f1(sw * 0.9)} ${f1(sw * 0.7)}" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  for (const f of water) {
    if (f.geometry.type !== 'Point') continue;
    const [x, y] = xy(f.geometry.coordinates as number[]);
    out.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(sw * 0.5)}" fill="${C.water}"/>`);
  }
  out.push('</g>');
  const pieces = drawn.flatMap((l) => l.pieces.map((p) => ({ l, p }))).sort((a, b) => ORDER.indexOf(a.p.stage) - ORDER.indexOf(b.p.stage));
  // A paper casing under built and open lines, so crossings read as one line over another.
  for (const { p } of pieces) if (p.stage === 'operational' || p.stage === 'under_construction') out.push(`<path d="${pathD(p.coords, xy)}" fill="none" stroke="${C.paper}" stroke-width="${f1(sw + 4)}" stroke-linecap="round" stroke-linejoin="round"/>`);
  for (const { l, p } of pieces) out.push(`<path d="${pathD(p.coords, xy)}" fill="none" stroke="${lineColour(l)}" ${stroke(p.stage, sw)}/>`);

  const taken: Rect[] = [];
  const rr = sw * 0.95;
  for (const r of rings(drawn, xy, sw * 1.6)) {
    out.push(`<circle cx="${f1(r.x)}" cy="${f1(r.y)}" r="${f1(rr)}" fill="${C.paper}" stroke="${C.ink}" stroke-width="${f1(Math.max(2, sw * 0.38))}"/>`);
    taken.push({ x: r.x - rr - 1, y: r.y - rr - 1, w: rr * 2 + 2, h: rr * 2 + 2 });
  }
  // One mark per line, at the drawn point nearest its middle that is free; else just beside the line.
  const r = sw * 2.3;
  for (const l of drawn) {
    const cs = l.pieces.flatMap((p) => p.coords.map(xy));
    const cx = cs.reduce((t, c) => t + c[0], 0) / cs.length;
    const cy = cs.reduce((t, c) => t + c[1], 0) / cs.length;
    const near = [...cs].sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
    const off = r * 2.4;
    const cand = [...near, ...near.flatMap((c) => [[c[0] + off, c[1]], [c[0] - off, c[1]], [c[0], c[1] - off], [c[0], c[1] + off]])];
    const free = (c: number[]) => !taken.some((t) => hit(t, { x: c[0] - r, y: c[1] - r, w: r * 2, h: r * 2 }));
    const at = cand.find(free) ?? cand[0];
    taken.push({ x: at[0] - r - 2, y: at[1] - r - 2, w: r * 2 + 4, h: r * 2 + 4 });
    out.push(mark(at[0], at[1], l, r));
  }
  // End-of-line names, where they fit. A name two lines share is written once.
  const size = Math.round(sw * 1.9);
  const done: { t: string; x: number; y: number }[] = [];
  for (const l of drawn) {
    for (const s of [l.onMap[0], l.onMap.at(-1)].filter(Boolean) as MapStation[]) {
      const [x, y] = xy([s.lng, s.lat]);
      if (done.some((d) => d.t === s.name && Math.hypot(d.x - x, d.y - y) < 90)) continue;
      if (placeLabel(out, taken, { x: box.x - 30, y: box.y - 10, w: box.w + 60, h: box.h + 20 }, x, y, s.name, size, sw * 1.6)) done.push({ t: s.name, x, y });
    }
  }
  return out.join('');
}

/** One line, zoomed to its extent; the rest of the network faint behind; every station named. */
function lineMap(l: MapLine, box: Box, sw: number, id: string) {
  const pts = [...l.pieces.flatMap((p) => p.coords), ...l.onMap.map((s) => [s.lng, s.lat])];
  const xy = projector(box, pts, mercRaw, 0.06);
  const out: string[] = [`<defs><clipPath id="${id}"><rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}"/></clipPath></defs><g clip-path="url(#${id})">`];
  // The rest of the network, faint, for context.
  for (const o of drawn) {
    if (o.id === l.id) continue;
    for (const p of o.pieces) out.push(`<path d="${pathD(p.coords, xy, 1)}" fill="none" stroke="${C.faint}" ${stroke(p.stage === 'operational' ? 'operational' : p.stage === 'under_construction' ? 'under_construction' : 'planned', sw * 0.45)}/>`);
  }
  for (const p of [...l.pieces].sort((a, b) => ORDER.indexOf(a.stage) - ORDER.indexOf(b.stage))) {
    out.push(`<path d="${pathD(p.coords, xy, 1)}" fill="none" stroke="${C.paper}" stroke-width="${f1(sw + 5)}" stroke-linecap="round" stroke-linejoin="round"/>`);
    out.push(`<path d="${pathD(p.coords, xy, 1)}" fill="none" stroke="${lineColour(l)}" ${stroke(p.stage, sw)}/>`);
  }
  out.push('</g>');
  const taken: Rect[] = [];
  const dot = sw * 0.62;
  const pos = l.onMap.map((s) => xy([s.lng, s.lat]));
  pos.forEach(([x, y], i) => {
    const s = l.onMap[i];
    const rr = s.changes.length ? dot * 1.45 : dot;
    out.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(rr)}" fill="${C.paper}" stroke="${C.ink}" stroke-width="${f1(s.changes.length ? sw * 0.42 : sw * 0.34)}"/>`);
    taken.push({ x: x - rr - 1, y: y - rr - 1, w: rr * 2 + 2, h: rr * 2 + 2 });
  });
  // Names: the two ends first (bold), then the rest in order; a smaller size if a name does not fit.
  const size = Math.round(sw * 2.25);
  const order = [0, l.onMap.length - 1, ...l.onMap.map((_, i) => i).slice(1, -1)];
  for (const i of order) {
    const [x, y] = pos[i];
    const end = i === 0 || i === l.onMap.length - 1;
    const t = l.onMap[i].name;
    if (!placeLabel(out, taken, box, x, y, t, size, sw * 1.5, end ? 700 : 500)) placeLabel(out, taken, box, x, y, t, Math.round(size * 0.8), sw * 1.3, end ? 700 : 500);
  }
  return out.join('');
}

function legend(x: number, y: number, sw: number, size: number, withWater = false) {
  const items: [Stage, string][] = [
    ['operational', 'Open'],
    ['under_construction', 'Being built'],
    ['planned', 'Approved or proposed'],
  ];
  let cx = x;
  const parts = items.map(([s, t]) => {
    const g = `<path d="M${f1(cx)} ${f1(y)} h${f1(sw * 5)}" fill="none" stroke="${C.ink2}" ${stroke(s, sw)}/><text x="${f1(cx + sw * 5 + 12)}" y="${f1(y + size * 0.34)}" style="${BODY};font-size:${size}px;fill:${C.ink2}">${t}</text>`;
    cx += sw * 5 + 12 + textW(t, size, 0.47) + 28;
    return g;
  });
  let tail = `<circle cx="${f1(cx + sw)}" cy="${f1(y)}" r="${f1(sw * 0.95)}" fill="none" stroke="${C.ink}" stroke-width="${f1(Math.max(2, sw * 0.38))}"/><text x="${f1(cx + sw * 2 + 12)}" y="${f1(y + size * 0.34)}" style="${BODY};font-size:${size}px;fill:${C.ink2}">Change here</text>`;
  if (withWater) {
    cx += sw * 2 + 12 + textW('Change here', size, 0.47) + 28;
    const d = `M${f1(cx)} ${f1(y)} h${f1(sw * 5)}`;
    tail += `<path d="${d}" fill="none" stroke="${C.waterGlow}" stroke-opacity="0.55" stroke-width="${f1(sw * 1.5)}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${C.water}" stroke-width="${f1(sw * 0.42)}" stroke-dasharray="${f1(sw * 0.9)} ${f1(sw * 0.7)}" stroke-linecap="round"/><text x="${f1(cx + sw * 5 + 12)}" y="${f1(y + size * 0.34)}" style="${BODY};font-size:${size}px;fill:${C.ink2}">Water Metro</text>`;
  }
  return parts.join('') + tail;
}

const svgOpen = (w: number, h: number, title: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title><rect width="${w}" height="${h}" fill="${C.paper}"/>`;

/** Sizes for each frame: the clock gap, the type scale and the map box. */
const LAYOUT: Record<Frame, { pad: number; top: number; head: number; s: number }> = {
  post: { pad: 56, top: 56, head: 132, s: 1 },
  wall: { pad: 56, top: 440, head: 124, s: 1 },
  a4: { pad: 72, top: 72, head: 150, s: 1.12 },
};

/** The paper's head: a heavy rule, the nameplate and the date, a thin rule, the headline. */
function head(out: string[], w: number, L: (typeof LAYOUT)[Frame], headline: string, sub: string) {
  const { pad, top, s } = L;
  out.push(`<rect x="${pad}" y="${top}" width="${w - pad * 2}" height="${f1(6 * s)}" fill="${C.ink}"/>`);
  out.push(`<text x="${pad}" y="${f1(top + 44 * s)}" style="${DISPLAY_MID};font-size:${f1(26 * s)}px;fill:${C.ink}">Mumbai Metro Tracker</text>`);
  out.push(`<text x="${w - pad}" y="${f1(top + 44 * s)}" text-anchor="end" style="${BODY};font-size:${f1(22 * s)}px;fill:${C.ink2};${NUM}">${esc(sub)} · As of ${AS_OF}</text>`);
  out.push(`<rect x="${pad}" y="${f1(top + 62 * s)}" width="${w - pad * 2}" height="1" fill="${C.ink}"/>`);
  // The headline shrinks to fit the width (squeezed Anek: about 0.4 em a letter).
  const size = Math.min(L.head, (w - pad * 2) / (headline.length * 0.42));
  out.push(`<text x="${pad - 4}" y="${f1(top + 62 * s + 16 + size * 0.86)}" style="${DISPLAY};font-size:${f1(size)}px;fill:${C.ink};letter-spacing:-0.01em">${esc(headline)}</text>`);
  return top + 62 * s + 16 + size * 0.86;
}
function foot(out: string[], w: number, h: number, L: (typeof LAYOUT)[Frame], note: string) {
  const { pad, s } = L;
  out.push(`<rect x="${pad}" y="${f1(h - 76 * s)}" width="${w - pad * 2}" height="1" fill="${C.ink}"/>`);
  out.push(`<text x="${pad}" y="${f1(h - 38 * s)}" style="${DISPLAY_MID};font-size:${f1(26 * s)}px;fill:${C.ink}">${SITE}</text>`);
  out.push(`<text x="${w - pad}" y="${f1(h - 38 * s)}" text-anchor="end" style="${BODY};font-size:${f1(18 * s)}px;fill:${C.ink3}">${esc(note)}</text>`);
}
const NOTE = 'Planned routes are indicative. Map data © OpenStreetMap contributors';

const STAGE_GROUPS: { title: string; test: (l: MapLine) => boolean }[] = [
  { title: 'Open', test: (l) => l.open === 'all' },
  { title: 'Open in part', test: (l) => l.open === 'part' },
  { title: 'Being built', test: (l) => l.open === 'none' && l.stage === 'under_construction' },
  { title: 'Approved', test: (l) => l.open === 'none' && l.stage === 'planned' },
  { title: 'Proposed', test: (l) => l.open === 'none' && (l.stage === 'proposed' || l.stage === 'future') },
];
export const stageGroups = STAGE_GROUPS.map((g) => ({ title: g.title, lines: mapLines.filter(g.test) })).filter((g) => g.lines.length);

export const networkTitle = `Mumbai Metro route map, every line, as of ${AS_OF}`;
export const lineTitle = (l: MapLine) => `Mumbai Metro ${l.label} route map, ${l.route}, as of ${AS_OF}`;

/** The network map on a front page, with the register of lines by stage. */
export function networkArt(frame: Frame) {
  const { w, h } = FRAMES[frame];
  const L = LAYOUT[frame];
  const { pad, s } = L;
  const out = [svgOpen(w, h, networkTitle)];
  const base = head(out, w, L, 'The metro map', 'Route map');
  const regH = 230 * s;
  const mapTop = base + 34 * s;
  const mapBottom = h - 76 * s - 30 * s - regH - 66 * s;
  out.push(networkMap({ x: pad, y: mapTop, w: w - pad * 2, h: mapBottom - mapTop }, 7 * s));
  let y = mapBottom + 34 * s;
  out.push(legend(pad, y, 6 * s, Math.round(20 * s), true));
  y += 30 * s;
  out.push(`<rect x="${pad}" y="${f1(y)}" width="${w - pad * 2}" height="1" fill="${C.rule}"/>`);
  y += 20 * s;
  // The register: every line by stage, in three columns (open; being built; approved and proposed).
  const colW = (w - pad * 2) / 3;
  const COL: Record<string, number> = { Open: 0, 'Open in part': 0, 'Being built': 1, Approved: 2, Proposed: 2 };
  const tops = [y, y, y];
  const r = 18 * s;
  const step = 46 * s;
  const per = Math.max(1, Math.floor((colW - 8) / step));
  for (const g of stageGroups) {
    const col = COL[g.title];
    const x = pad + col * colW;
    const cy = tops[col];
    out.push(`<text x="${f1(x)}" y="${f1(cy + 22 * s)}" style="${DISPLAY};font-size:${f1(26 * s)}px;fill:${C.ink}">${g.title}</text>`);
    g.lines.forEach((l, i) => out.push(mark(x + r + (i % per) * step, cy + 54 * s + Math.floor(i / per) * 42 * s, l, r)));
    tops[col] = cy + (34 + Math.ceil(g.lines.length / per) * 42 + 16) * s;
  }
  foot(out, w, h, L, NOTE);
  out.push('</svg>');
  return out.join('');
}

/** One line on a front page: the line's mark and route, its map, and its stations in order. */
export function lineArt(l: MapLine, frame: Frame) {
  const { w, h } = FRAMES[frame];
  const L = LAYOUT[frame];
  const { pad, s } = L;
  const out = [svgOpen(w, h, lineTitle(l))];
  const base = head(out, w, L, `${l.label} route map`, `${l.stations.length} stations`);
  // The route under the headline, after the line's mark.
  const mr = 22 * s;
  const ry = base + 30 * s + mr;
  out.push(mark(pad + mr, ry, l, mr));
  const status = l.open === 'all' ? 'Open' : l.open === 'part' ? 'Open in part' : l.stage === 'under_construction' ? 'Being built' : l.stage === 'planned' ? 'Approved' : 'Proposed';
  out.push(`<text x="${f1(pad + mr * 2 + 14)}" y="${f1(ry + 9 * s)}" style="${BODY};font-size:${f1(26 * s)}px;fill:${C.ink2}">${esc(l.route)} · <tspan style="font-weight:700;fill:${C.ink}">${status}</tspan></text>`);

  // The station list: columns of names in order, with the lines you can change to.
  const n = l.stations.length;
  const cols = frame === 'post' ? 3 : frame === 'a4' ? 3 : 2;
  const rows = Math.ceil(n / cols);
  const rowH = Math.min(30 * s, Math.max(21 * s, (frame === 'wall' ? 520 : frame === 'a4' ? 470 : 330) * s / rows));
  const listH = rows * rowH + 36 * s;
  const listTop = h - 76 * s - 26 * s - listH;
  const mapTop = ry + mr + 24 * s;
  const mapBottom = listTop - 56 * s;
  out.push(lineMap(l, { x: pad, y: mapTop, w: w - pad * 2, h: mapBottom - mapTop }, 8 * s, `clip-${l.id}-${frame}`));
  out.push(legend(pad, mapBottom + 26 * s, 6 * s, Math.round(19 * s)));
  out.push(`<rect x="${pad}" y="${f1(listTop - 4 * s)}" width="${w - pad * 2}" height="1" fill="${C.rule}"/>`);
  const colW = (w - pad * 2) / cols;
  const fs = Math.min(20 * s, rowH * 0.7);
  l.stations.forEach((st, i) => {
    const col = Math.floor(i / rows);
    const row = i % rows;
    const x = pad + col * colW;
    const y = listTop + 28 * s + row * rowH;
    const num = String(i + 1);
    out.push(`<text x="${f1(x + 22 * s)}" y="${f1(y)}" text-anchor="end" style="${BODY};font-size:${f1(fs * 0.8)}px;fill:${C.ink3};${NUM}">${num}</text>`);
    // A long name first gets a smaller size (to 80 %), and is cut only if it still does not fit.
    const room = colW - 56 * s - st.changes.length * fs * 1.38;
    const nfs = Math.max(fs * 0.8, Math.min(fs, room / (st.name.length * 0.5)));
    const maxChars = Math.floor(room / (nfs * 0.5));
    const name = st.name.length > maxChars ? st.name.slice(0, Math.max(4, maxChars - 1)) + '…' : st.name;
    const end = i === 0 || i === n - 1;
    out.push(`<text x="${f1(x + 32 * s)}" y="${f1(y)}" style="${BODY};font-weight:${end ? 700 : 500};font-size:${f1(nfs)}px;fill:${C.ink}">${esc(name)}</text>`);
    // Change marks sit in a column of their own at the right of the list column, so they never touch a name.
    let cx = x + colW - 24 * s - fs * 0.62;
    for (const id of [...st.changes].reverse()) {
      const o = byId.get(id);
      if (!o) continue;
      out.push(mark(cx, y - fs * 0.34, o, fs * 0.62));
      cx -= fs * 1.38;
    }
  });
  const unplaced = l.stations.filter((st) => !st.placed).length;
  const spaced = l.stations.filter((st) => st.spaced).length;
  // A station list from a person's post carries their name on the image, which travels without the page.
  const src = (plannedStations.lines as Record<string, { sources?: { list_by?: string; list_label?: string } }>)[l.id]?.sources;
  const by = src?.list_by;
  foot(
    out, w, h, L,
    by
      ? `Stations: ${by.replace(/ on X$/, '')} on X. Route indicative. Map data © OpenStreetMap contributors`
      : src?.list_label
        ? `Stations: ${src.list_label.replace(/^MMRDA's .* DPR/, 'MMRDA DPR')}. Route indicative. © OpenStreetMap contributors`
        : unplaced
      ? `${unplaced} stations not on the map yet: no published position. Map data © OpenStreetMap contributors`
      : spaced
        ? `${spaced} station positions estimated. Map data © OpenStreetMap contributors`
        : l.namesBy.length
          ? `Names: ${l.namesBy.join(", ")} on X. Planned routes indicative. © OpenStreetMap contributors`
          : NOTE,
  );
  out.push('</svg>');
  return out.join('');
}

/* ---------- Files ---------- */

/** The served file names: stable, so links and image search keep working when the maps are redrawn. */
export const files = (view: 'network' | string) => {
  const stem = view === 'network' ? 'mumbai-metro-route-map' : `mumbai-metro-${view}-route-map`;
  return { post: `/maps/${stem}.png`, wall: `/maps/${stem}-wallpaper.png`, pdf: `/maps/${stem}-a4.pdf` };
};

/** A line's mark colours for HTML: its fill and text, or an outline when it has no sourced colour. */
export const markVars = (l: MapLine) =>
  l.colour ? `--mk:${l.colour};--on-mk:${l.token && NAVY_ON.has(l.token) ? C.navy : '#ffffff'}` : `--mk:transparent;--on-mk:var(--ink);--mk-ring:var(--ink)`;
export const statusOf = (l: MapLine) =>
  l.open === 'all' ? 'Open' : l.open === 'part' ? 'Open in part' : l.stage === 'under_construction' ? 'Being built' : l.stage === 'planned' ? 'Approved' : 'Proposed';
