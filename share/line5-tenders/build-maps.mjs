// Draws the map cards for the three Line 5 civil tenders: each package on an
// OpenStreetMap map (OpenFreeMap tiles), night edition, 1600 by 900.
// Route: scripts/data/line5-tender-route-2026.geojson (key plan placed on the map, stations from the
// tender's own coordinates or chainage). Run from the repo root:
//   node share/line5-tenders/build-maps.mjs [ca-317 ca-318 ca-314]
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
import { tenders, dates } from './data.mjs';

const OUT = 'share/line5-tenders/';
const route = JSON.parse(readFileSync('scripts/data/line5-tender-route-2026.geojson', 'utf8'));
const phase1 = JSON.parse(readFileSync('src/data/lines/line-5/alignment-mmrda-2025.geojson', 'utf8')).features[0];
const line12 = JSON.parse(readFileSync('src/data/lines/line-12/alignment-mmrda-2025.geojson', 'utf8')).features[0];
const fmt = (n) => n.toLocaleString('en-IN');

// Which route parts and stations belong to each card.
const CARD = {
  'ca-317': { parts: ['CA-317'], stations: ['Bhiwandi', 'Temghar'], ends: ['Dhamankar Naka', 'Rajnouli'] },
  'ca-318': { parts: ['CA-318'], stations: ['Rajnouli', 'Gove Gaon', 'Kon Gaon West', 'Kon Gaon East', 'Durgadi', 'Khadakpada', 'Bhoirwadi'], ends: ['Temghar'] },
  'ca-314': { parts: ['CA-314 Part A', 'CA-314 Part B'], stations: ['Shivaji Maharaj Path', 'Shanti Nagar', 'Shivaji Maharaj Chowk', 'Ulhasnagar'], ends: ['Bhoirwadi'] },
};
// Label side for each station, so labels clear the line: [dx, dy] in px from the dot.
const SIDE = {
  'Dhamankar Naka': 'left', Bhiwandi: 'right', Temghar: 'left', Rajnouli: 'left', 'Gove Gaon': 'left', 'Kon Gaon West': 'left',
  'Kon Gaon East': 'below', Durgadi: 'left', Khadakpada: 'above', Bhoirwadi: 'right', 'Shivaji Maharaj Path': 'below',
  'Shanti Nagar': 'left', 'Shivaji Maharaj Chowk': 'left', Ulhasnagar: 'left',
};

function page(id) {
  const t = tenders[id], c = CARD[id];
  const stationRows = route.features
    .filter((f) => f.geometry.type === 'Point' && c.stations.includes(f.properties.station))
    .map((f) => f.properties);
  const list = stationRows.map((s) => `<li><b>${s.station}</b><span>ch. ${fmt(Math.round(s.chainage))}</span></li>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>${t.ref} map</title>
<link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet">
<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
<style>
  @font-face { font-family: 'Anek Latin Variable'; src: url('../../node_modules/@fontsource-variable/anek-latin/files/anek-latin-latin-wdth-normal.woff2') format('woff2'); font-weight: 100 800; font-stretch: 75% 125%; }
  @font-face { font-family: 'Mukta'; src: url('../../node_modules/@fontsource/mukta/files/mukta-latin-400-normal.woff2') format('woff2'); font-weight: 400; }
  @font-face { font-family: 'Mukta'; src: url('../../node_modules/@fontsource/mukta/files/mukta-latin-700-normal.woff2') format('woff2'); font-weight: 700; }
  :root { --paper: #0c1422; --paper2: #121d31; --ink: #ece5d8; --ink2: #bfb7a9; --ink3: #978f82; --rule: #2d3a55; --signal: #f26b1d; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1600px; height: 900px; background: var(--paper); color: var(--ink); overflow: hidden; font-family: 'Mukta', sans-serif; }
  .d { font-family: 'Anek Latin Variable', sans-serif; font-weight: 800; font-stretch: 75%; text-transform: uppercase; }
  .band { background: var(--signal); color: var(--paper); padding: 22px 80px 18px; display: flex; align-items: baseline; }
  .band b { font-size: 50px; line-height: 0.85; }
  .band span { margin-left: auto; font-family: 'Anek Latin Variable'; font-weight: 600; font-stretch: 87.5%; font-size: 26px; }
  .grid { display: grid; grid-template-columns: 1020px 1fr; gap: 44px; padding: 26px 80px 0; height: 720px; }
  #m { position: relative; height: 680px; border-top: 4px solid var(--ink); }
  .maplibregl-ctrl-attrib { display: none; }
  .credit { position: absolute; right: 0; bottom: 0; z-index: 2; background: rgba(12,20,34,.85); color: var(--ink3); font-size: 14px; padding: 3px 8px; }
  .side { display: flex; flex-direction: column; min-width: 0; }
  .kicker { font-size: 21px; letter-spacing: 0.07em; text-transform: uppercase; color: var(--ink2); }
  h1 { font-size: 52px; line-height: 0.9; letter-spacing: -0.015em; margin-top: 8px; }
  ol { list-style: none; margin-top: 18px; border-top: 3px solid var(--ink); }
  ol li { display: flex; justify-content: space-between; align-items: baseline; padding: 5px 0 2px; border-bottom: 1px solid var(--rule); font-size: 23px; }
  ol li span { color: var(--ink3); font-size: 18px; font-variant-numeric: tabular-nums; }
  .facts { list-style: none; margin-top: 16px; display: grid; gap: 8px; font-size: 18px; line-height: 1.3; color: var(--ink2); }
  .facts li::before { content: ''; display: inline-block; width: 8px; height: 8px; background: var(--signal); margin-right: 9px; vertical-align: 2px; }
  .stats { margin-top: auto; display: grid; grid-template-columns: 1fr 1fr; gap: 14px 18px; padding-bottom: 6px; }
  .stats b { display: block; font-family: 'Anek Latin Variable'; font-weight: 800; font-stretch: 75%; font-size: 40px; line-height: 1; }
  .stats span { font-size: 17px; color: var(--ink2); }
  footer { position: absolute; left: 80px; right: 80px; bottom: 16px; display: flex; justify-content: space-between; font-size: 16px; color: var(--ink3); border-top: 1px solid var(--rule); padding-top: 9px; }
  .lab { font: 700 21px 'Mukta', sans-serif; color: var(--ink); text-shadow: 0 0 4px #0c1422, 0 0 8px #0c1422, 0 0 2px #0c1422; white-space: nowrap; pointer-events: none; }
  .lab.dim { color: var(--ink3); font-weight: 400; font-size: 18px; }
  .dot { width: 16px; height: 16px; border-radius: 50%; background: var(--ink); border: 3px solid var(--paper); box-shadow: 0 0 0 2px var(--signal); }
  .dot.dim { width: 11px; height: 11px; background: var(--ink3); box-shadow: none; }
</style></head><body>
<div class="band d"><b>Mumbai Metro Tracker</b><span>Line 5 tenders</span></div>
<div class="grid">
  <div id="m"><span class="credit">Map: OpenFreeMap, © OpenMapTiles, © OpenStreetMap contributors</span></div>
  <aside class="side">
    <p class="kicker">Line 5 · MMRDA ${t.ref}</p>
    <h1 class="d">${t.title}</h1>
    <ol>${list}</ol>
    <ul class="facts">${(t.facts ?? []).slice(0, c.stations.length > 4 ? 1 : 2).map((f) => `<li>${f}</li>`).join('')}</ul>
    <div class="stats">
      <div><b>${t.lengthKm} km</b><span>length${id === 'ca-317' ? ' (dashes: tunnel)' : ''}</span></div>
      <div><b>${t.estimateCr ? `~₹${fmt(t.estimateCr)} cr` : 'n/a'}</b><span>estimate, our working*</span></div>
      <div><b>${dates.due.replace(', 3 PM', '')}</b><span>last date for bids</span></div>
      <div><b>48 months</b><span>to build</span></div>
    </div>
  </aside>
</div>
<footer><span>Route traced from MMRDA's key plan in the tender (Oct 2026); stations from the tender's coordinates and chainages. *Not an MMRDA figure.</span><span>mumbaimetrotracker.com</span></footer>
<script>
const route = ${JSON.stringify(route)};
const phase1 = ${JSON.stringify(phase1)};
const line12 = ${JSON.stringify(line12)};
const parts = ${JSON.stringify(c.parts)};
const mine = ${JSON.stringify(c.stations)};
const ends = ${JSON.stringify(c.ends)};
const SIDE = ${JSON.stringify(SIDE)};
const map = new maplibregl.Map({ container: 'm', style: 'https://tiles.openfreemap.org/styles/dark', attributionControl: false, interactive: false, fadeDuration: 0 });
window.map = map;
map.on('load', () => {
  const recolour = { background: ['background-color', '#0c1422'], water: ['fill-color', '#16243d'], waterway: ['line-color', '#16243d'],
    landuse_residential: ['fill-color', '#101a2c'], landcover_wood: ['fill-color', '#101c28'], landuse_park: ['fill-color', '#101c28'], building: ['fill-color', '#141f33'],
    highway_minor: ['line-color', '#1d2a42'], highway_major_inner: ['line-color', '#2d3a55'], highway_major_casing: ['line-color', '#0c1422'], highway_major_subtle: ['line-color', '#2d3a55'],
    highway_motorway_inner: ['line-color', '#3a4866'], highway_motorway_casing: ['line-color', '#0c1422'], highway_motorway_subtle: ['line-color', '#3a4866'],
    railway: ['line-color', '#4a5570'], railway_dashline: ['line-color', '#0c1422'] };
  for (const [id, [prop, val]] of Object.entries(recolour)) if (map.getLayer(id)) map.setPaintProperty(id, prop, val);
  for (const l of map.getStyle().layers) {
    if (l.type === 'symbol' && !/^place_(suburb|village|town|city)/.test(l.id)) map.setLayoutProperty(l.id, 'visibility', 'none');
    if (l.type === 'symbol' && /^place_/.test(l.id)) { map.setPaintProperty(l.id, 'text-color', '#5f6b85'); map.setPaintProperty(l.id, 'text-halo-color', '#0c1422'); }
    if (/boundary|aeroway|path|pier/.test(l.id)) map.setLayoutProperty(l.id, 'visibility', 'none');
  }
  map.addSource('route', { type: 'geojson', data: route });
  map.addSource('p1', { type: 'geojson', data: phase1 });
  map.addSource('l12', { type: 'geojson', data: line12 });
  map.addLayer({ id: 'l12', type: 'line', source: 'l12', paint: { 'line-color': '#5a4a6a', 'line-width': 3, 'line-dasharray': [2, 1.5] } });
  map.addLayer({ id: 'p1', type: 'line', source: 'p1', paint: { 'line-color': '#7a5a46', 'line-width': 4 } });
  const lines = ['==', '$type', 'LineString'];
  map.addLayer({ id: 'other', type: 'line', source: 'route', filter: ['all', lines, ['!in', 'part', ...parts]], paint: { 'line-color': '#7a5a46', 'line-width': 4 } });
  map.addLayer({ id: 'mine-edge', type: 'line', source: 'route', filter: ['all', lines, ['in', 'part', ...parts]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#0c1422', 'line-width': 12 } });
  map.addLayer({ id: 'mine', type: 'line', source: 'route', filter: ['all', lines, ['in', 'part', ...parts]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#f26b1d', 'line-width': 7 } });
  if (parts.includes('CA-317')) {
    map.addLayer({ id: 'ug-gap', type: 'line', source: 'route', filter: ['==', 'part', 'Underground'], paint: { 'line-color': '#0c1422', 'line-width': 7 } });
    map.addLayer({ id: 'ug', type: 'line', source: 'route', filter: ['==', 'part', 'Underground'], paint: { 'line-color': '#f26b1d', 'line-width': 6, 'line-dasharray': [1.4, 1] } });
  }
  // fit to this package
  const pts = route.features.filter((f) => f.geometry.type === 'LineString' && parts.includes(f.properties.part)).flatMap((f) => f.geometry.coordinates);
  const lng = pts.map((p) => p[0]), lat = pts.map((p) => p[1]);
  map.fitBounds([[Math.min(...lng), Math.min(...lat)], [Math.max(...lng), Math.max(...lat)]], { padding: { top: 70, bottom: 70, left: 150, right: 150 }, duration: 0 });
  const off = { left: [-14, 0], right: [14, 0], above: [0, -14], below: [0, 14] };
  const anchor = { left: 'right', right: 'left', above: 'bottom', below: 'top' };
  for (const f of route.features.filter((f) => f.geometry.type === 'Point')) {
    const n = f.properties.station, isMine = mine.includes(n), isEnd = ends.includes(n);
    if (!isMine && !isEnd) continue;
    const dot = document.createElement('div'); dot.className = 'dot' + (isMine ? '' : ' dim');
    new maplibregl.Marker({ element: dot }).setLngLat(f.geometry.coordinates).addTo(map);
    const lab = document.createElement('div'); lab.className = 'lab' + (isMine ? '' : ' dim'); lab.textContent = n;
    const side = SIDE[n] ?? 'right';
    new maplibregl.Marker({ element: lab, anchor: anchor[side], offset: off[side] }).setLngLat(f.geometry.coordinates).addTo(map);
  }
  window.ready = true;
});
</script></body></html>`;
}

const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CARD);
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage();
p.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
for (const id of ids) {
  const html = `${OUT}${id}-map.html`;
  writeFileSync(html, page(id));
  await p.goto(pathToFileURL(resolve(html)).href, { waitUntil: 'networkidle0', timeout: 90000 });
  await p.waitForFunction('window.ready === true', { timeout: 60000 });
  await p.evaluate(() => new Promise((r) => { if (window.map.areTilesLoaded()) setTimeout(r, 300); else window.map.once('idle', r); }));
  await p.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 1000));
  await p.screenshot({ path: `${OUT}${id}-map.png` });
  console.log(`Wrote ${OUT}${id}-map.png`);
}
await b.close();
