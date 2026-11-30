// Profile picture options for the @MumbaiMetroTracker Instagram (and YouTube) page.
// All four start from the site's own mark (public/favicon.svg): an "M" drawn as a metro line with stations.
// Instagram shows the picture as a circle, as small as 110 px, so the mark stays inside the circle and has no text.
// Run from the repo root: node share/insta/pfp.mjs  ->  share/insta/pfp-a.png ... pfp-d.png (1080 px) and pfp-sheet.png
import puppeteer from 'puppeteer-core';

const OUT = 'share/insta/';
const NAVY = '#0c1422';
const CREAM = '#ece5d8';
const PAPER = '#efe9de';
const ORANGE = '#f26b1d';
// Line colours from src/styles/tokens.css.
const L = { '2b': '#f2c11d', orange: '#f26b1d', 4: '#1d7a3a', 6: '#c2306e', '7a': '#c0272b', ring: '#6a3fb0', blue: '#2f6fd6', aqua: '#36b7c9' };

// The mark in a 100 box, sized for a circle: legs at x 27 and 73, the dip at the centre.
const P = { bl: [27, 72], tl: [27, 30], mid: [50, 53], tr: [73, 30], br: [73, 72] };
const W = 15;
const seg = (a, b, c) => `<path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" stroke="${c}" stroke-width="${W}" stroke-linecap="round" fill="none"/>`;
const dot = ([x, y], fill, r = 4.8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const M = (stroke) =>
  `<path d="M${P.bl} L${P.tl} L${P.mid} L${P.tr} L${P.br}" fill="none" stroke="${stroke}" stroke-width="${W}" stroke-linecap="round" stroke-linejoin="round"/>`;

// A polyline moved sideways by d (left of the direction of travel), with mitred corners, so each lane of a
// bundle keeps its own lane round every bend (DESIGN.md, The Bundle).
function offset(pts, d) {
  const n = (a, b) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy);
    return [dy / l, -dx / l];
  };
  return pts.map((p, i) => {
    if (i === 0) {
      const v = n(pts[0], pts[1]);
      return [p[0] + v[0] * d, p[1] + v[1] * d];
    }
    if (i === pts.length - 1) {
      const v = n(pts[i - 1], pts[i]);
      return [p[0] + v[0] * d, p[1] + v[1] * d];
    }
    const a = n(pts[i - 1], p);
    const b = n(p, pts[i + 1]);
    const m = [a[0] + b[0], a[1] + b[1]];
    const k = d / (1 + a[0] * b[0] + a[1] * b[1]);
    return [p[0] + m[0] * k, p[1] + m[1] * k];
  });
}
const path = (pts) => 'M' + pts.map((q) => `${q[0].toFixed(2)} ${q[1].toFixed(2)}`).join('L');
const ROUTE = [P.bl, P.tl, P.mid, P.tr, P.br];

const options = {
  // A. Signal: the site's mark as it is. Orange M, cream stations, night navy.
  a: `<rect width="100" height="100" fill="${NAVY}"/>${M(ORANGE)}${dot(P.bl, CREAM)}${dot(P.br, CREAM)}${dot(P.mid, CREAM, 5.2)}`,

  // B. Bundle: the M drawn as the hub's bundle, one lane per line colour, a paper stop across each foot.
  b: (() => {
    const lanes = [L.blue, L['2b'], L.orange, L[4], L[6]];
    const pitch = 4.6;
    const w = 3.7;
    const strokes = lanes
      .map((c, i) => `<path d="${path(offset(ROUTE, (i - (lanes.length - 1) / 2) * pitch))}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="miter" stroke-linecap="butt"/>`)
      .join('');
    const width = (lanes.length - 1) * pitch + w;
    const stop = ([x, y]) => `<rect x="${x - width / 2 - 3}" y="${y - 4.2}" width="${width + 6}" height="8.4" rx="4.2" fill="${CREAM}" stroke="${NAVY}" stroke-width="2.2"/>`;
    // Smaller than the other marks: the mitred outer lanes reach further up.
    return `<rect width="100" height="100" fill="${NAVY}"/><g transform="translate(50 54) scale(0.8) translate(-50 -52)">${strokes}${stop(P.bl)}${stop(P.br)}</g>`;
  })(),

  // C. Roundel (the owner's choice, 2026-11-26): the mark inside a ring of the lines' colours.
  c: (() => {
    const cols = [L['2b'], L.orange, L[4], L[6], L['7a'], L.ring, L.blue, L.aqua];
    const r = 43;
    const C = 2 * Math.PI * r;
    const part = C / cols.length;
    const ring = cols
      .map((c, i) => `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${c}" stroke-width="5" stroke-dasharray="${part - 1.6} ${C}" stroke-dashoffset="${-i * part}" transform="rotate(-90 50 50)"/>`)
      .join('');
    const s = 0.8; // the mark a little smaller, inside the ring
    return `<rect width="100" height="100" fill="${NAVY}"/>${ring}<g transform="translate(50 50) scale(${s}) translate(-50 -51)">${M(ORANGE)}${dot(P.bl, CREAM)}${dot(P.br, CREAM)}${dot(P.mid, CREAM, 5.2)}</g>`;
  })(),

  // D. Masthead: the orange band as the field, the M in navy, cream stations. Loudest in a feed.
  d: `<rect width="100" height="100" fill="${ORANGE}"/>${M(NAVY)}${dot(P.bl, CREAM)}${dot(P.br, CREAM)}${dot(P.mid, CREAM, 5.2)}`,
};

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="1080" height="1080">${body}</svg>`;

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const page = await browser.newPage();
await page.setViewport({ width: 1080, height: 1080 });
for (const [k, body] of Object.entries(options)) {
  await page.setContent(`<html><body style="margin:0">${svg(body)}</body></html>`);
  await page.screenshot({ path: `${OUT}pfp-${k}.png`, clip: { x: 0, y: 0, width: 1080, height: 1080 } });
}

// The sheet: each option as Instagram shows it (a circle), at profile size (150 px) and feed size (32 px),
// on the app's light and dark backgrounds.
const row = (bg, fg) =>
  `<div style="display:flex;gap:40px;padding:36px 40px;background:${bg};color:${fg}">` +
  Object.keys(options)
    .map(
      (k) =>
        `<div style="text-align:center;font:600 22px system-ui"><img src="pfp-${k}.png" style="width:150px;height:150px;border-radius:50%;display:block">` +
        `<div style="display:flex;align-items:center;gap:8px;margin-top:14px;justify-content:center"><img src="pfp-${k}.png" style="width:32px;height:32px;border-radius:50%"><span style="font-size:16px">mumbaimetrotracker</span></div>` +
        `<div style="margin-top:8px">${k.toUpperCase()}</div></div>`,
    )
    .join('') +
  '</div>';
const sheet = `<html><body style="margin:0;width:max-content">${row('#ffffff', '#000')}${row('#000000', '#fff')}</body></html>`;
const { pathToFileURL } = await import('node:url');
const { writeFileSync } = await import('node:fs');
writeFileSync(`${OUT}sheet.html`, sheet);
await page.setViewport({ width: 900, height: 600, deviceScaleFactor: 2 });
await page.goto(pathToFileURL(`${OUT}sheet.html`).href);
const el = await page.$('body');
await el.screenshot({ path: `${OUT}pfp-sheet.png` });
await browser.close();
console.log('Wrote share/insta/pfp-a.png ... pfp-d.png and pfp-sheet.png');
