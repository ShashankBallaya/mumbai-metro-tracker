// Captures the share picture of every station page (src/pages/og/station/) into public/og/stations/<line>/<station>.jpg.
// Run it after a station's name, first photo or neighbours change, or after a line is added. Needs a local Chrome.
// Steps (bash):
//   OG_STATIONS=1 npx astro build --outDir .og-build
//   npx astro preview --outDir .og-build --port 4330 &
//   BASE=http://localhost:4330 node scripts/og-stations.mjs [line] [station]
// Then delete .og-build.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
const BASE = process.env.BASE ?? 'http://localhost:4321';
const [onlyLine, onlyStation] = process.argv.slice(2);
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const jobs = json('src/data/lines.json').lines
  .filter((l) => !onlyLine || l.id === onlyLine)
  .flatMap((l) => {
    const f = json(`src/data/lines/${l.id}/stations.json`);
    return [...f.stations, ...(f.spur_stations ?? [])].filter((s) => !onlyStation || s.id === onlyStation).map((s) => [l.id, s.id]);
  });
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
let done = 0;
const failed = [];
// One tab: Chrome can stall when hidden tabs take pictures at the same time. For speed, run it once per line.
{
  const p = await b.newPage();
  await p.setViewport({ width: 1200, height: 630 });
  for (let job; (job = jobs.shift()); ) {
    const [line, id] = job;
    try {
      const res = await p.goto(`${BASE}/og/station/${line}/${id}/`, { waitUntil: 'load', timeout: 15000 });
      if (!res.ok()) throw new Error(`HTTP ${res.status()}`);
      const bad = await p.evaluate(async () => {
        document.querySelector('astro-dev-toolbar')?.remove();
        await window.fitted;
        await Promise.all([...document.images].map((i) => i.decode()));
        const w = document.querySelector('.words');
        return w.scrollHeight > w.clientHeight || w.scrollWidth > w.clientWidth ? 'words do not fit' : '';
      });
      if (bad) failed.push(`${line}/${id}: ${bad}`);
      mkdirSync(`public/og/stations/${line}`, { recursive: true });
      writeFileSync(`public/og/stations/${line}/${id}.jpg`, await sharp(await p.screenshot({ type: 'png' })).jpeg({ quality: 78, mozjpeg: true }).toBuffer());
      done++;
    } catch (e) { failed.push(`${line}/${id}: ${e.message}`); }
  }
}
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))]);
console.log(`${done} share pictures written.`);
if (failed.length) { console.error(failed.join('\n')); process.exitCode = 1; }
process.exit();
