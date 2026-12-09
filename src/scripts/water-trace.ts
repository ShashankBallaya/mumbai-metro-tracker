/**
 * Traces the Water Metro over water, in the browser, from the map tiles' own water shapes (OpenMapTiles "water").
 * Used once by the lab page (/lab/water-metro/) to write scripts/data/water-metro-trace.json, which
 * scripts/build-water-metro.py reads. Not part of any live page.
 *
 *   1. readWater(map): reads a grid of 0.001 deg cells (about 105 m) at zoom 12: water or land.
 *   2. trace(grid, terminals, legs):
 *      - each terminal moves to the shore: the water's edge nearest the named place (land cell next to water);
 *      - each leg is the cheapest path over water between two terminals, with a cost that rises near the shore,
 *        so a route keeps to mid-channel;
 *      - the path is cut to the fewest straight runs that stay on water, then rounded (Chaikin) where the
 *        rounded line still stays on water.
 */
import type { Map as MlMap } from 'maplibre-gl';

export const GRID = { W0: 72.76, S0: 18.88, STEP: 0.001, NX: 400, NY: 480 };
type Pt = [number, number];
export type Grid = Uint8Array; // 2 water at street zoom, 1 water only at the hub's zoom (12), 0 land

const sleep = (t: number) => new Promise((r) => setTimeout(r, t));

export async function readWater(map: MlMap, onView?: (n: number) => void): Promise<Grid> {
  const { W0, S0, STEP, NX, NY } = GRID;
  const g = new Uint8Array(NX * NY);
  const seen = new Uint8Array(NX * NY);
  let views = 0;
  for (;;) {
    const k0 = seen.indexOf(0);
    if (k0 < 0) break;
    map.jumpTo({ center: [W0 + (k0 % NX) * STEP, S0 + Math.floor(k0 / NX) * STEP], zoom: 12 });
    await sleep(300);
    await new Promise<void>((r) => (map.loaded() && map.areTilesLoaded() ? r() : map.once('idle', () => r())));
    await sleep(400);
    onView?.(++views);
    const c = map.getCanvas();
    const w = c.clientWidth;
    const h = c.clientHeight;
    let got = 0;
    for (let k = 0; k < NX * NY; k++) {
      if (seen[k]) continue;
      const p = map.project([W0 + (k % NX) * STEP, S0 + Math.floor(k / NX) * STEP]);
      if (p.x < 1 || p.y < 1 || p.x > w - 1 || p.y > h - 1) continue;
      g[k] = map.queryRenderedFeatures([p.x, p.y], { layers: ['water'] }).length ? 1 : 0;
      seen[k] = 1;
      got++;
    }
    if (!got) seen[k0] = 1;
  }
  return g;
}

export function trace(water: Grid, terminals: Record<string, Pt>, legs: [string, string][]) {
  const { W0, S0, STEP, NX, NY } = GRID;
  const KX = Math.cos((19.1 * Math.PI) / 180);
  const cellOf = (p: Pt): [number, number] => [Math.round((p[0] - W0) / STEP), Math.round((p[1] - S0) / STEP)];
  const at = (i: number, j: number): Pt => [W0 + i * STEP, S0 + j * STEP];
  const inside = (i: number, j: number) => i >= 0 && j >= 0 && i < NX && j < NY;
  const wet = (i: number, j: number) => inside(i, j) && water[j * NX + i] > 0;

  // The main water bodies: 8-connected groups of at least 400 cells (about 4 sq km). Ponds and tanks are left out
  // when a terminal looks for its shore.
  const group = new Int32Array(NX * NY).fill(-1);
  const size: number[] = [];
  for (let k0 = 0; k0 < NX * NY; k0++) {
    if (!water[k0] || group[k0] >= 0) continue;
    const id = size.length;
    const stack = [k0];
    group[k0] = id;
    let count = 0;
    while (stack.length) {
      const k = stack.pop()!;
      count++;
      const i = k % NX, j = (k - i) / NX;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const a = i + di, b = j + dj;
        if (!wet(a, b)) continue;
        const nk = b * NX + a;
        if (group[nk] < 0) { group[nk] = id; stack.push(nk); }
      }
    }
    size.push(count);
  }
  const main = (i: number, j: number) => wet(i, j) && size[group[j * NX + i]] >= 400;

  // Distance from the shore, in cells (breadth first from every land cell).
  const dist = new Int32Array(NX * NY).fill(1e9);
  const queue: number[] = [];
  for (let k = 0; k < NX * NY; k++) if (!water[k]) { dist[k] = 0; queue.push(k); }
  for (let h = 0; h < queue.length; h++) {
    const k = queue[h];
    const i = k % NX;
    const j = (k - i) / NX;
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (!inside(a, b)) continue;
      const n = b * NX + a;
      if (dist[n] > dist[k] + 1) { dist[n] = dist[k] + 1; queue.push(n); }
    }
  }

  // Shore: the water's edge nearest the place. The terminal sits on the edge between a land cell and its water.
  const shore: Record<string, { pt: Pt; water: [number, number]; moved_m: number }> = {};
  for (const [id, p] of Object.entries(terminals)) {
    const [i0, j0] = cellOf(p);
    let best: { d: number; land: [number, number]; wetCell: [number, number] } | null = null;
    for (let r = 0; r < 30 && !best; r++) {
      for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) {
        if (!inside(i, j) || water[j * NX + i]) continue;
        for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
          if (!main(a, b)) continue;
          const d = Math.hypot((i - i0) * KX, j - j0);
          if (!best || d < best.d) best = { d, land: [i, j], wetCell: [a, b] };
        }
      }
    }
    if (!best) throw new Error(`no shore near ${id}`);
    const [li, lj] = best.land;
    const [wi, wj] = best.wetCell;
    const pt: Pt = [W0 + ((li + wi) / 2) * STEP, S0 + ((lj + wj) / 2) * STEP];
    shore[id] = { pt, water: [wi, wj], moved_m: Math.round(Math.hypot((pt[0] - p[0]) * 105_000, (pt[1] - p[1]) * 111_000)) };
  }

  const clear = (p: Pt, q: Pt) => {
    const n = Math.ceil(Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1])) / (STEP / 3)) + 1;
    for (let t = 0; t <= n; t++) {
      const [i, j] = cellOf([p[0] + ((q[0] - p[0]) * t) / n, p[1] + ((q[1] - p[1]) * t) / n]);
      if (!wet(i, j)) return false;
    }
    return true;
  };

  function path(a: [number, number], b: [number, number]): Pt[] {
    const start = a[1] * NX + a[0];
    const goal = b[1] * NX + b[0];
    const g = new Float64Array(NX * NY).fill(Infinity);
    const prev = new Int32Array(NX * NY).fill(-1);
    const hx = (k: number) => Math.hypot(((k % NX) - b[0]) * KX, Math.floor(k / NX) - b[1]);
    // Binary heap of [f, k].
    const heap: [number, number][] = [];
    const push = (x: [number, number]) => {
      heap.push(x);
      let i = heap.length - 1;
      while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1, r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return top;
    };
    g[start] = 0;
    push([hx(start), start]);
    while (heap.length) {
      const [, k] = pop();
      if (k === goal) break;
      const i = k % NX;
      const j = (k - i) / NX;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        if (!di && !dj) continue;
        const a2 = i + di, b2 = j + dj;
        if (!inside(a2, b2)) continue;
        // No corner cutting across land.
        if (di && dj && wet(a2, b2) && (!wet(i + di, j) || !wet(i, j + dj))) continue;
        const n = b2 * NX + a2;
        const d = dist[n];
        // Land (a bridge, or a creek the tiles break) costs 60 times water: crossed only for short gaps.
        const pen = d === 0 ? 60 : (1 + (d < 8 ? 10 / d : 0)) * (water[n] === 1 ? 3 : 1);
        const c = g[k] + Math.hypot(di * KX, dj) * pen;
        if (c < g[n]) { g[n] = c; prev[n] = k; push([c + hx(n), n]); }
      }
    }
    if (prev[goal] < 0 && goal !== start) throw new Error('no water path');
    const out: Pt[] = [];
    for (let k = goal; k !== -1; k = prev[k]) { out.push(at(k % NX, Math.floor(k / NX))); if (!water[k]) dry++; }
    return out.reverse();
  }

  // Fewest straight runs that stay on water, then rounding where it still stays on water.
  const simplify = (pts: Pt[]): Pt[] => {
    const out = [pts[0]];
    let k = 0;
    while (k < pts.length - 1) {
      let next = k + 1;
      for (let m = pts.length - 1; m > k + 1; m--) if (clear(pts[k], pts[m])) { next = m; break; }
      out.push(pts[next]);
      k = next;
    }
    return out;
  };
  // One round of corner cutting (Chaikin), corner by corner: a corner is cut only where both new runs stay on water.
  const round = (pts: Pt[]): Pt[] => {
    if (pts.length < 3) return pts;
    const out: Pt[] = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const [p, c, q] = [pts[i - 1], pts[i], pts[i + 1]];
      const a: Pt = [0.25 * p[0] + 0.75 * c[0], 0.25 * p[1] + 0.75 * c[1]];
      const b: Pt = [0.75 * c[0] + 0.25 * q[0], 0.75 * c[1] + 0.25 * q[1]];
      if (clear(out[out.length - 1], a) && clear(a, b)) out.push(a, b);
      else out.push(c);
    }
    out.push(pts[pts.length - 1]);
    return out;
  };

  const result: Record<string, Pt[]> = {};
  const land: Record<string, number> = {};
  let dry = 0;
  for (const [a, b] of legs) {
    dry = 0;
    let pts = simplify(path(shore[a].water, shore[b].water));
    land[`${a}|${b}`] = dry;
    for (let r = 0; r < 5; r++) pts = round(pts);
    const r5 = (p: Pt): Pt => [Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5];
    result[`${a}|${b}`] = [shore[a].pt, ...pts, shore[b].pt].map(r5);
  }
  return {
    terminals: Object.fromEntries(Object.entries(shore).map(([id, s]) => [id, { lng: Math.round(s.pt[0] * 1e5) / 1e5, lat: Math.round(s.pt[1] * 1e5) / 1e5, moved_m: s.moved_m }])),
    legs: result,
    land_cells: land,
  };
}
