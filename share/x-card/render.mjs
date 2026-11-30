// Renders the X images for the domain announcement into share/x-card/:
//   map-drawing.png  the hub's street map of every line (night edition), placed on the card
//   domain-card.png  the announcement card, 1600 by 900
//   hub-front.png    the hub's map front page, 1600 by 900
//   thane-ring.png   the Thane Ring page's front, 1600 by 900
// Needs `npm run build && npm run preview` on :4321 and a local Chrome.
// Run from the repo root: node share/x-card/render.mjs
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const OUT = 'share/x-card/';
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const p = await b.newPage();
await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
// Night edition, and skip the once-per-visit preloader.
await p.evaluateOnNewDocument(() => {
  localStorage.setItem('l12-theme', 'dark');
  sessionStorage.setItem('l12-seen', '1');
});
await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);

const settle = async () => {
  await p.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 1500));
};

await p.goto('http://localhost:4321/', { waitUntil: 'networkidle0' });
await settle();
// The hub front: wait for the street map to replace the drawing, then take the map frame for the card.
await new Promise((r) => setTimeout(r, 5000));
// The card shows the map as a picture: no zoom buttons on it.
await p.addStyleTag({ content: '.maplibregl-ctrl-top-right, .maplibregl-ctrl-top-left { display: none !important; }' });
await (await p.$('.front__map')).screenshot({ path: `${OUT}map-drawing.png` });
await p.evaluate(() => document.querySelector('style:last-of-type')?.remove());
console.log(`Wrote ${OUT}map-drawing.png`);
await p.screenshot({ path: `${OUT}hub-front.png` });
console.log(`Wrote ${OUT}hub-front.png`);

await p.goto('http://localhost:4321/thane-ring/', { waitUntil: 'networkidle0' });
await settle();
await p.screenshot({ path: `${OUT}thane-ring.png` });
console.log(`Wrote ${OUT}thane-ring.png`);

await p.goto(pathToFileURL(resolve(`${OUT}card.html`)).href, { waitUntil: 'networkidle0' });
await settle();
await p.screenshot({ path: `${OUT}domain-card.png` });
console.log(`Wrote ${OUT}domain-card.png`);
await b.close();
