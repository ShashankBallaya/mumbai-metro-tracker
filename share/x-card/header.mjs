// Renders the X profile header (1500 x 500, and a 3000 x 1000 master) into share/x-card/:
//   header.png      upload this one to X
//   header@2x.png   the same at 2x, for a sharper re-crop later
//   header-check.png  the header with X's avatar circle and the phone crop drawn on, to check the safe zones
// The art is the site's own back page drawing (BackPageScene.astro), taken from the live site at its foot,
// so the train has arrived and the light trails are drawn. Text uses the site's fonts.
// Run from the repo root: node share/x-card/header.mjs
import puppeteer from 'puppeteer-core';

const SITE = process.env.SITE ?? 'https://www.mumbaimetrotracker.com';
const OUT = 'share/x-card/';
const b = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});

// 1. The drawing, night edition, at 3x so it stays sharp when scaled.
const p = await b.newPage();
await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 3 });
await p.evaluateOnNewDocument(() => {
  localStorage.setItem('l12-theme', 'dark');
  sessionStorage.setItem('l12-seen', '1');
});
await p.goto(SITE + '/', { waitUntil: 'networkidle2', timeout: 90000 });
// The drawing's layers load lazily: load them now. Then bring it into view, so the light trails draw
// and the train brakes to a stop (back-page.ts), and wait for that to finish.
await p.evaluate(async () => {
  const f = document.querySelector('[data-scene-frame]');
  const imgs = [...f.querySelectorAll('img')];
  imgs.forEach((i) => (i.loading = 'eager'));
  await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
  f.scrollIntoView({ block: 'center' });
});
await p.evaluate(() => document.fonts.ready);
await new Promise((r) => setTimeout(r, 9000));
// Fixed and sticky page furniture (the hub's colour rule, the masthead) would sit over the capture.
await p.evaluate(() => {
  const f = document.querySelector('[data-scene-frame]');
  for (const el of document.querySelectorAll('body *')) {
    if (f.contains(el) || el.contains(f)) continue;
    const pos = getComputedStyle(el).position;
    if (pos === 'fixed' || pos === 'sticky') el.style.visibility = 'hidden';
  }
});
await new Promise((r) => setTimeout(r, 300));
// Puppeteer's element screenshot scrolls by itself, which the site's smooth scroll (Lenis) blocks.
// So scroll the page here and capture the drawing by page coordinates.
const box = await p.evaluate(async () => {
  const f = document.querySelector('[data-scene-frame]');
  const top = f.getBoundingClientRect().top + scrollY;
  scrollTo(0, top - 100);
  await new Promise((r) => setTimeout(r, 1500));
  const r = f.getBoundingClientRect();
  return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height };
});
await p.screenshot({ path: `${OUT}header-scene.png`, clip: box });
const scene = (await import('node:fs')).readFileSync(`${OUT}header-scene.png`).toString('base64');
await p.close();

// 2. The header, laid out in HTML with the site's fonts (loaded from the live page's CSS).
const W = 1500;
const H = 500;
const html = `
<div id="hdr">
  <div class="art"><img src="data:image/png;base64,${scene}"></div>
  <div class="mast">
    <div class="name">Mumbai Metro<br>Tracker</div>
    <div class="mr">मुंबई मेट्रो</div>
    <div class="url">mumbaimetrotracker.com</div>
  </div>
</div>`;
const css = `
  html, body { margin: 0; background: #162034 !important; }
  body > *:not(#hdr) { display: none !important; }
  #hdr { position: fixed; inset: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #162034; }
  /* The whole drawing (1600 x 640) fitted to the header's height on the right: train, viaduct and the
     light trails all show. Its left edge fades into the ink, where X puts the avatar. */
  .art { position: absolute; right: 0; bottom: 0; height: ${H}px; width: ${Math.round((H * 1600) / 640)}px;
         -webkit-mask-image: linear-gradient(to right, transparent 0, #000 22%); mask-image: linear-gradient(to right, transparent 0, #000 22%); }
  .art img { width: 100%; height: 100%; display: block; }
  /* The masthead stacks on the left, above where X puts the avatar (bottom left), clear of the strips a phone may crop. */
  .mast { position: absolute; left: 60px; top: 70px; color: #efe9de; }
  .name { font-family: 'Anek Latin Variable', sans-serif; font-weight: 800; font-stretch: 75%; font-size: 76px;
          line-height: 0.86; text-transform: uppercase; letter-spacing: -0.005em; }
  .mr { font-family: 'Anek Devanagari Text', sans-serif; font-weight: 700; font-size: 46px; line-height: 1;
        color: #f26b1d; margin-top: 10px; }
  .url { font-family: 'Mukta', sans-serif; font-size: 24px; font-weight: 600; margin-top: 8px; letter-spacing: 0.01em;
         padding-top: 10px; border-top: 3px solid #f26b1d; display: inline-block; }
`;
const q = await b.newPage();
await q.setViewport({ width: W, height: H, deviceScaleFactor: 2 });
await q.goto(SITE + '/', { waitUntil: 'networkidle2', timeout: 90000 });
await q.addStyleTag({ content: css });
await q.evaluate((html) => document.body.insertAdjacentHTML('beforeend', html), html);
await q.evaluate(() => document.fonts.ready);
await q.evaluate(() => Promise.all([...document.querySelectorAll('#hdr img')].map((i) => i.decode())));
await q.screenshot({ path: `${OUT}header@2x.png` });

// The upload: 1500 x 500.
await q.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
await new Promise((r) => setTimeout(r, 500));
await q.screenshot({ path: `${OUT}header.png` });

// A check copy: X's avatar circle (desktop, bottom left) and the strip a phone may crop at top and bottom.
await q.evaluate(() => {
  const g = document.createElement('div');
  g.innerHTML =
    '<div style="position:fixed;left:44px;top:322px;width:300px;height:300px;border-radius:50%;border:4px solid #ff3b3b;background:rgba(255,59,59,.18)"></div>' +
    '<div style="position:fixed;left:0;right:0;top:0;height:60px;background:rgba(255,59,59,.22)"></div>' +
    '<div style="position:fixed;left:0;right:0;bottom:0;height:60px;background:rgba(255,59,59,.22)"></div>';
  document.getElementById('hdr').appendChild(g);
});
await q.screenshot({ path: `${OUT}header-check.png` });
await b.close();
console.log(`Wrote ${OUT}header.png, header@2x.png, header-check.png`);
