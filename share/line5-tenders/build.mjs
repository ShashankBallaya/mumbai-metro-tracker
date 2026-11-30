// Draws the X cards for the three Line 5 civil tenders into share/line5-tenders/.
// Run from the repo root: node share/line5-tenders/build.mjs
// Needs a local Chrome (CHROME_PATH, or the default Windows path).
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
import { tenders, dates } from './data.mjs';

const OUT = 'share/line5-tenders/';
const C = {
  paper: '#0c1422', paper2: '#121d31', paper3: '#1a2740', ink: '#ece5d8', ink2: '#bfb7a9', ink3: '#978f82',
  rule: '#2d3a55', signal: '#f26b1d', concrete: '#a69e91', water: '#36b7c9', ground: '#5f584f',
};
const fmt = (n) => n.toLocaleString('en-IN');

// One package strip as a schematic profile. Returns SVG markup.
function strip({ from, to, segments, stations }, { x0, w, top, label }) {
  const x = (ch) => x0 + ((ch - from) / (to - from)) * w;
  const G = top + 150;            // ground line
  const M = G - 74;               // metro track level (elevated)
  const R = G - 34;               // road deck of a shared structure
  const T = G + 62;               // tunnel track level
  let s = '';
  // ground and water
  s += `<line x1="${x0 - 10}" y1="${G}" x2="${x0 + w + 10}" y2="${G}" stroke="${C.ground}" stroke-width="2"/>`;
  for (const g of segments) {
    const a = x(g.from), b = x(g.to);
    if (g.kind === 'bridge') {
      s += `<rect x="${a}" y="${G - 2}" width="${b - a}" height="18" fill="${C.water}" opacity="0.55"/>`;
    }
  }
  // piers every ~28 m would be too dense; draw one every 40 px under elevated pieces
  for (const g of segments) {
    if (!['elevated', 'integrated', 'bridge', 'special'].includes(g.kind)) continue;
    const a = x(g.from), b = x(g.to);
    for (let px = a + 14; px < b - 6; px += 40) {
      s += `<line x1="${px}" y1="${M + 8}" x2="${px}" y2="${G}" stroke="${C.ink3}" stroke-width="2" opacity="0.6"/>`;
    }
  }
  for (const g of segments) {
    const a = x(g.from), b = x(g.to), wd = Math.max(b - a, 1.5);
    switch (g.kind) {
      case 'elevated':
      case 'special':
        s += `<rect x="${a}" y="${M}" width="${wd}" height="9" fill="${C.signal}"/>`;
        break;
      case 'bridge':
        s += `<rect x="${a}" y="${M}" width="${wd}" height="9" fill="${C.signal}"/>`;
        {
          // balanced cantilever: deepest over the two main piers
          const p1 = a + (b - a) * 0.36, p2 = a + (b - a) * 0.64, mid = (a + b) / 2;
          s += `<polygon points="${a},${M + 9} ${p1},${M + 30} ${mid},${M + 13} ${p2},${M + 30} ${b},${M + 9}" fill="${C.signal}" opacity="0.8"/>`;
          s += `<line x1="${p1}" y1="${M + 30}" x2="${p1}" y2="${G}" stroke="${C.ink3}" stroke-width="4"/><line x1="${p2}" y1="${M + 30}" x2="${p2}" y2="${G}" stroke="${C.ink3}" stroke-width="4"/>`;
        }
        break;
      case 'integrated':
        s += `<rect x="${a}" y="${M}" width="${wd}" height="9" fill="${C.signal}"/>`;
        s += `<rect x="${a}" y="${R}" width="${wd}" height="9" fill="${C.concrete}"/>`;
        break;
      case 'ramp': {
        // from metro level down to tunnel level, or up again, by neighbours
        const down = segments.findIndex((q) => q === g) < segments.findIndex((q) => q.kind === 'tunnel');
        const y1 = down ? M : T, y2 = down ? T : M;
        s += `<polygon points="${a},${y1} ${b},${y2} ${b},${y2 + 9} ${a},${y1 + 9}" fill="${C.signal}"/>`;
        break;
      }
      case 'cutcover':
        s += `<rect x="${a}" y="${T - 10}" width="${wd}" height="29" fill="none" stroke="${C.signal}" stroke-width="3"/>`;
        s += `<rect x="${a}" y="${T}" width="${wd}" height="9" fill="${C.signal}"/>`;
        break;
      case 'tunnel':
        s += `<rect x="${a}" y="${T - 12}" width="${wd}" height="33" rx="16" fill="${C.paper3}" stroke="${C.signal}" stroke-width="2.5" stroke-dasharray="10 7"/>`;
        s += `<rect x="${a + 6}" y="${T}" width="${wd - 12}" height="9" fill="${C.signal}"/>`;
        break;
    }
  }
  // segment labels (below the ground line)
  for (const g of segments) {
    if (!g.label) continue;
    const a = x(g.from), b = x(g.to);
    const y = g.kind === 'tunnel' || g.kind === 'cutcover' ? T + 44 : G + 34;
    s += `<text x="${(a + b) / 2}" y="${y}" text-anchor="middle" class="seg">${g.label}</text>`;
  }
  // stations: 145 m boxes on the track, names above
  let lastRight = -1e9, lift = 0;
  for (const st of stations) {
    if (st.at == null) continue;
    const under = segments.some((g) => g.kind === 'tunnel' && st.at > g.from && st.at < g.to);
    const yT = under ? T : M;
    const half = (st.len ?? 145) / 2, a = x(st.at - half), b = x(st.at + half);
    s += `<rect x="${a - 3}" y="${yT - 9}" width="${Math.max(b - a, 10) + 6}" height="27" rx="3" fill="${C.ink}" stroke="${C.paper}" stroke-width="3"/>`;
    const cx = x(st.at);
    const est = st.name.length * 15.5;
    lift = cx - est / 2 < lastRight + 18 ? (lift ? 0 : 40) : 0;
    const ny = (under ? M : M) - 30 - lift;
    s += `<line x1="${cx}" y1="${ny + 8}" x2="${cx}" y2="${yT - 10}" stroke="${C.ink3}" stroke-width="1.5"/>`;
    s += `<text x="${cx}" y="${ny}" text-anchor="middle" class="stn">${st.name}</text>`;
    if (!lift) lastRight = cx + est / 2;
  }
  // chainage ticks: start and end
  s += `<text x="${x0}" y="${G + 72}" class="ch">ch. ${fmt(from)}</text>`;
  s += `<text x="${x0 + w}" y="${G + 72}" text-anchor="end" class="ch">ch. ${fmt(to)}</text>`;
  if (label) s += `<text x="${x0}" y="${top + 4}" class="part">${label}</text>`;
  return s;
}

// The whole extension, Dhamankar Naka to Kalyan, with the spur. Highlights one tender.
function overview(active) {
  const W = 470, x = (ch) => 10 + ((ch - 12200) / (29400 - 12200)) * (W - 20);
  const y = 34, bx = x(26177), sy = 112;
  const on = (k) => (k === active ? C.signal : C.rule);
  const sx = (ch) => bx + 40 + ((ch - 26560) / (31448 - 26560)) * (W - 20 - bx - 40);
  let s = `<svg width="${W}" height="150" viewBox="0 0 ${W} 150" xmlns="http://www.w3.org/2000/svg">`;
  s += `<line x1="${x(12200)}" y1="${y}" x2="${x(17860)}" y2="${y}" stroke="${on('ca-317')}" stroke-width="10"/>`;
  s += `<line x1="${x(17860)}" y1="${y}" x2="${x(26140)}" y2="${y}" stroke="${on('ca-318')}" stroke-width="10"/>`;
  s += `<line x1="${x(26140)}" y1="${y}" x2="${x(29065)}" y2="${y}" stroke="${on('ca-314')}" stroke-width="10"/>`;
  s += `<line x1="${x(29065)}" y1="${y}" x2="${x(29400)}" y2="${y}" stroke="${C.rule}" stroke-width="10" stroke-dasharray="4 4"/>`;
  s += `<polyline points="${bx},${y} ${bx + 40},${sy} ${sx(31448)},${sy}" fill="none" stroke="${on('ca-314')}" stroke-width="10" stroke-linejoin="round"/>`;
  for (const [ch, name, anchor] of [[12200, 'Dhamankar Naka', 'start'], [29400, 'Kalyan', 'end']]) {
    s += `<text x="${x(ch)}" y="${y - 16}" text-anchor="${anchor}" class="ov">${name}</text>`;
  }
  s += `<text x="${sx(31448)}" y="${sy + 32}" text-anchor="end" class="ov">Ulhasnagar</text>`;
  s += `<text x="${bx}" y="${y - 16}" text-anchor="end" class="ov">Bhoirwadi</text>`;
  s += `<circle cx="${bx}" cy="${y}" r="7" fill="${C.ink}" stroke="${C.paper}" stroke-width="3"/>`;
  s += `<text x="${x(15000)}" y="${y + 34}" text-anchor="middle" class="ov ${active === 'ca-317' ? 'hot' : ''}">CA-317</text>`;
  s += `<text x="${x(22000)}" y="${y + 34}" text-anchor="middle" class="ov ${active === 'ca-318' ? 'hot' : ''}">CA-318</text>`;
  s += `<text x="${bx + 12}" y="${sy - 4}" text-anchor="end" class="ov ${active === 'ca-314' ? 'hot' : ''}">CA-314</text>`;
  return s + '</svg>';
}

function legend(t) {
  const kinds = new Set((t.parts ? t.parts.flatMap((q) => q.segments) : t.segments).map((g) => g.kind));
  const items = [`<i style="background:${C.signal}"></i>Metro`];
  if (kinds.has('integrated')) items.push(`<i style="background:${C.concrete}"></i>Road flyover on the same piers`);
  if (kinds.has('bridge')) items.push(`<i style="background:${C.water}"></i>River or creek`);
  if (kinds.has('tunnel')) items.push(`<i class="dash"></i>Tunnel, with the station box`);
  return items.join(' ');
}

function page(id) {
  const t = tenders[id];
  const W = 1440, x0 = 80;
  let svgH, body = '';
  if (t.parts) {
    svgH = 520;
    // Both parts on one chainage scale per row, each scaled to its own length so labels fit.
    body += strip(t.parts[0], { x0: x0 + 20, w: W * 0.36, top: 40, label: `${t.parts[0].name}: ${t.parts[0].sub}` });
    body += strip(t.parts[1], { x0: x0 + W * 0.42, w: W * 0.58 - 20, top: 40, label: `${t.parts[1].name}: ${t.parts[1].sub}` });
    svgH = 290;
  } else {
    svgH = t.segments.some((g) => g.kind === 'tunnel') ? 302 : 290;
    body = strip(t, { x0: x0 + 20, w: W - 40, top: 40 });
  }
  const stats = [
    [`${t.lengthKm} km`, 'length of the package'],
    [t.stationsLine, t.stationsSub],
    [t.estimateCr ? `about ₹${fmt(t.estimateCr)} cr` : 'to come', 'estimate, worked out from the bid rules*'],
    [dates.due.replace(', 3 PM', ''), 'last date for bids'],
  ];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>${t.ref}</title>
<style>
  @font-face { font-family: 'Anek Latin Variable'; src: url('../../node_modules/@fontsource-variable/anek-latin/files/anek-latin-latin-wdth-normal.woff2') format('woff2'); font-weight: 100 800; font-stretch: 75% 125%; }
  @font-face { font-family: 'Mukta'; src: url('../../node_modules/@fontsource/mukta/files/mukta-latin-400-normal.woff2') format('woff2'); font-weight: 400; }
  @font-face { font-family: 'Mukta'; src: url('../../node_modules/@fontsource/mukta/files/mukta-latin-700-normal.woff2') format('woff2'); font-weight: 700; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1600px; height: 900px; background: ${C.paper}; color: ${C.ink}; overflow: hidden; }
  body { font-family: 'Mukta', sans-serif; display: flex; flex-direction: column; }
  .d { font-family: 'Anek Latin Variable', sans-serif; font-weight: 800; font-stretch: 75%; text-transform: uppercase; }
  .band { background: ${C.signal}; color: ${C.paper}; padding: 22px 80px 18px; display: flex; align-items: baseline; gap: 24px; }
  .band b { font-size: 50px; line-height: 0.85; }
  .band span { margin-left: auto; font-family: 'Anek Latin Variable'; font-weight: 600; font-stretch: 87.5%; font-size: 26px; }
  header { display: flex; justify-content: space-between; align-items: flex-start; padding: 30px 80px 0; }
  .kicker { font-size: 24px; letter-spacing: 0.08em; text-transform: uppercase; color: ${C.ink2}; }
  h1 { font-size: ${t.title.length > 40 ? 64 : 80}px; line-height: 0.9; letter-spacing: -0.015em; margin-top: 10px; max-width: 950px; }
  h1 em { font-style: normal; color: ${C.signal}; }
  body > svg { flex-shrink: 0; }
  svg text { font-family: 'Mukta', sans-serif; fill: ${C.ink}; }
  .stn { font-size: 26px; font-weight: 700; }
  .seg { font-size: 19px; fill: ${C.ink2}; }
  .ch { font-size: 17px; fill: ${C.ink3}; }
  .part { font-family: 'Anek Latin Variable'; font-weight: 700; font-stretch: 87.5%; font-size: 24px; fill: ${C.ink2}; text-transform: uppercase; letter-spacing: 0.04em; }
  .ov { font-size: 17px; fill: ${C.ink3}; }
  .ov.hot { fill: ${C.signal}; font-weight: 700; }
  .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; margin: 0 80px; border-top: 3px solid ${C.ink}; }
  .stat { padding: 16px 20px 0 0; }
  .stat b { display: block; font-family: 'Anek Latin Variable'; font-weight: 800; font-stretch: 75%; font-size: 44px; line-height: 1; font-variant-numeric: tabular-nums lining-nums; }
  .stat span { font-size: 19px; color: ${C.ink2}; }
  .legend { margin: -6px 80px 18px; display: flex; gap: 10px; align-items: center; font-size: 19px; color: ${C.ink2}; }
  .legend i { width: 26px; height: 9px; display: inline-block; margin-left: 18px; }
  .legend i:first-child { margin-left: 0; }
  .legend i.dash { border: 2px dashed ${C.signal}; height: 14px; border-radius: 7px; }
  .facts { margin: 22px 80px 0; list-style: none; display: grid; gap: 6px; font-size: 22px; color: ${C.ink2}; }
  .facts li::before { content: ''; display: inline-block; width: 9px; height: 9px; background: ${C.signal}; margin-right: 12px; vertical-align: 3px; }
  footer { margin: auto 80px 24px; border-top: 1px solid ${C.rule}; padding-top: 12px; display: flex; justify-content: space-between; font-size: 18px; color: ${C.ink3}; }
</style></head><body>
<div class="band d"><b>Mumbai Metro Tracker</b><span>Line 5 tenders</span></div>
<header><div><p class="kicker">Metro Line 5 · ${t.pkg} · MMRDA ${t.ref}</p>
<h1 class="d">${t.title}</h1></div>${overview(id)}</header>
<svg width="1600" height="${svgH}" viewBox="0 0 1600 ${svgH}" xmlns="http://www.w3.org/2000/svg">${body}</svg>
<div class="legend">${legend(t)}</div>
<section class="stats">${stats.map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join('')}</section>
<ul class="facts">${(t.facts ?? []).map((f) => `<li>${f}</li>`).join('')}</ul>
<footer><span>Source: MMRDA tender documents, Oct 2026, and ${dates.corrigendum}. Drawn to chainage; heights not to scale. *Our working, not an MMRDA figure.</span><span>mumbaimetrotracker.com</span></footer>
</body></html>`;
}

const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(tenders);
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const p = await b.newPage();
await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
for (const id of ids) {
  const html = `${OUT}${id}.html`;
  writeFileSync(html, page(id));
  await p.goto(pathToFileURL(resolve(html)).href, { waitUntil: 'networkidle0' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: `${OUT}${id}.png` });
  console.log(`Wrote ${OUT}${id}.png`);
}
await b.close();
