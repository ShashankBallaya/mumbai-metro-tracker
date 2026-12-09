// Traces the Water Metro's routes over water and puts each terminal on the shore:
//   scripts/data/water-metro-trace.json   (terminal points on the shore; each leg's line over water)
// scripts/build-water-metro.py reads it.
//
// Water comes from the map tiles the site draws (OpenFreeMap, OpenMapTiles schema, from OpenStreetMap): the "water"
// polygons and the "waterway" river lines, read at zoom 14 into a grid of 0.001 deg cells (about 105 m). Tiles are
// cached in the system temp folder. The tracing itself is src/scripts/water-trace.ts (shore snap, mid-channel path,
// fewest straight runs, rounding that stays on water).
//
// Run from the repo root: node scripts/trace-water-metro.mjs   (then python scripts/build-water-metro.py)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { PbfReader as Pbf } from 'pbf';
import { VectorTile } from '@mapbox/vector-tile';
import { GRID, trace } from '../src/scripts/water-trace.ts';

const ZOOMS = [14, 12]; // street zoom first (value 2); then the hub's zoom fills what street zoom maps as mangrove (1)
const TILEJSON = 'https://tiles.openfreemap.org/planet';
const UA = { 'User-Agent': 'mumbai-metro-tracker build script (github.com/ShashankBallaya/mumbai-metro-tracker)' };
const CACHE = join(tmpdir(), 'mmt-water-tiles');
const OUT = 'scripts/data/water-metro-trace.json';
const SEEDS = 'src/data/water-metro.geojson';
const RIVER_M = 45; // a waterway line counts as water this far either side

const { W0, S0, STEP, NX, NY } = GRID;
let Z = 14;
let n = 2 ** Z;
const tx = (lng) => ((lng + 180) / 360) * n;
const ty = (lat) => { const r = (lat * Math.PI) / 180; return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n; };

async function tile(url, x, y) {
  mkdirSync(CACHE, { recursive: true });
  const f = join(CACHE, `${Z}-${x}-${y}.pbf`);
  if (existsSync(f)) return readFileSync(f);
  for (let a = 0; a < 4; a++) {
    const r = await fetch(url.replace('{z}', Z).replace('{x}', x).replace('{y}', y), { headers: UA });
    if (r.status === 204 || r.status === 404) { writeFileSync(f, Buffer.alloc(0)); return Buffer.alloc(0); }
    if (r.ok) { const b = Buffer.from(await r.arrayBuffer()); writeFileSync(f, b); return b; }
    await new Promise((s) => setTimeout(s, 1500 * (a + 1)));
  }
  throw new Error(`tile ${x}/${y} failed`);
}

async function main() {
  const tj = await (await fetch(TILEJSON, { headers: UA })).json();
  const url = tj.tiles[0];
  const water = new Uint8Array(NX * NY);
  for (const z of ZOOMS) {
  Z = z;
  n = 2 ** Z;
  const val = z === 14 ? 2 : 1;
  const x1 = Math.floor(tx(W0)), x2 = Math.floor(tx(W0 + NX * STEP));
  const y1 = Math.floor(ty(S0 + NY * STEP)), y2 = Math.floor(ty(S0));
  const jobs = [];
  for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) jobs.push([x, y]);
  let doneTiles = 0;
  const work = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [x, y] = job;
      const buf = await tile(url, x, y);
      doneTiles++;
      if (!buf.length) continue;
      const vt = new VectorTile(new Pbf(buf));
      // Grid cells inside this tile, in tile units (0..extent).
      const cells = [];
      for (let j = 0; j < NY; j++) {
        const fy = ty(S0 + j * STEP) - y;
        if (fy < 0 || fy >= 1) continue;
        for (let i = 0; i < NX; i++) {
          const fx = tx(W0 + i * STEP) - x;
          if (fx < 0 || fx >= 1) continue;
          cells.push([i, j, fx, fy]);
        }
      }
      if (!cells.length) continue;
      const wl = vt.layers.water;
      if (wl) {
        const E = wl.extent;
        for (let f = 0; f < wl.length; f++) {
          const rings = wl.feature(f).loadGeometry();
          for (const [i, j, fx, fy] of cells) {
            const k = j * NX + i;
            if (water[k]) continue;
            const px = fx * E, py = fy * E;
            let inside = false;
            for (const ring of rings) {
              for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
                const A = ring[a], B = ring[b];
                if ((A.y > py) !== (B.y > py) && px < ((B.x - A.x) * (py - A.y)) / (B.y - A.y) + A.x) inside = !inside;
              }
            }
            if (inside) water[k] = val;
          }
        }
      }
      const ww = vt.layers.waterway;
      if (ww) {
        const E = ww.extent;
        const mPerUnit = (40_075_016 * Math.cos((19.1 * Math.PI) / 180)) / n / E;
        const r = RIVER_M / mPerUnit;
        for (let f = 0; f < ww.length; f++) {
          const feat = ww.feature(f);
          if (!['river', 'canal'].includes(feat.properties.class)) continue;
          for (const line of feat.loadGeometry()) {
            for (const [i, j, fx, fy] of cells) {
              const k = j * NX + i;
              if (water[k]) continue;
              const px = fx * E, py = fy * E;
              for (let a = 1; a < line.length; a++) {
                const A = line[a - 1], B = line[a];
                const dx = B.x - A.x, dy = B.y - A.y;
                const t = Math.max(0, Math.min(1, ((px - A.x) * dx + (py - A.y) * dy) / (dx * dx + dy * dy || 1)));
                if (Math.hypot(A.x + t * dx - px, A.y + t * dy - py) <= r) { water[k] = val; break; }
              }
            }
          }
        }
      }
    }
  };
  const total = jobs.length;
  await Promise.all(Array.from({ length: 6 }, work));
  console.log(`read ${total} tiles at zoom ${Z}; water cells ${water.reduce((s, v) => s + (v ? 1 : 0), 0)} of ${NX * NY}`);
  }

  if (process.env.WATER_GRID) writeFileSync(process.env.WATER_GRID, Buffer.from(water));
  const gj = JSON.parse(readFileSync(SEEDS, 'utf8'));
  const seeds = {};
  const legs = new Map();
  for (const f of gj.features) {
    const p = f.properties;
    if (p.kind === 'terminal') seeds[p.id] = p.seed ?? f.geometry.coordinates;
    if (p.kind === 'route') for (let i = 1; i < p.stops.length; i++) legs.set(`${p.stops[i - 1]}|${p.stops[i]}`, [p.stops[i - 1], p.stops[i]]);
  }
  const res = trace(water, seeds, [...legs.values()]);
  writeFileSync(OUT, JSON.stringify({ _note: 'Written by scripts/trace-water-metro.mjs. Do not edit by hand.', tiles: url, zooms: ZOOMS, ...res }, null, 1) + '\n');
  for (const [k, v] of Object.entries(res.land_cells)) console.log(`  ${k.padEnd(34)} land cells ${v}`);
  for (const [k, v] of Object.entries(res.terminals)) if (v.moved_m > 300) console.log(`  ${k} moved ${v.moved_m} m to the shore`);
}

main();
