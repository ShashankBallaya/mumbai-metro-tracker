// Captures the route maps (src/pages/maps/art) into public/maps/: for the network and for each line,
// a PNG post (1080 x 1350), a PNG phone wallpaper (1080 x 1920) and an A4 PDF.
// Needs `npm run build && npm run preview` on :4321 and a local Chrome. Run it again when the data changes,
// after updating AS_OF in src/lib/route-map.ts.
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';

const BASE = process.env.SITE_URL ?? 'http://localhost:4321';
const OUT = 'public/maps';
mkdirSync(OUT, { recursive: true });
const ids = readdirSync('dist/maps/art').filter((d) => statSync(`dist/maps/art/${d}`).isDirectory());
const views = [...new Set(ids.map((id) => id.split('--')[0]))];
const stem = (v) => (v === 'network' ? 'mumbai-metro-route-map' : `mumbai-metro-${v}-route-map`);

// Four workers, each with its own browser, take the views from one queue.
const WORKERS = 4;
const queue = [...views.keys()];
async function work() {
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const p = await b.newPage();
const open = async (id, width, height, scale = 1) => {
  await p.setViewport({ width, height, deviceScaleFactor: scale });
  const res = await p.goto(`${BASE}/maps/art/${id}/`, { waitUntil: 'networkidle0' });
  if (!res || res.status() >= 400) throw new Error(`${id}: HTTP ${res?.status()}`);
  await p.evaluate(() => document.fonts.ready);
};
for (let i; (i = queue.shift()) !== undefined; ) {
  const v = views[i];
  for (const [frame, w, h, suffix] of [['post', 1080, 1350, ''], ['wall', 1080, 1920, '-wallpaper']]) {
    await open(`${v}--${frame}`, w, h);
    const png = await p.screenshot({ type: 'png' });
    // A palette PNG: flat colours and type, so 256 colours keep it sharp at a third of the size.
    await sharp(png).png({ palette: true, quality: 90, effort: 10 }).toFile(`${OUT}/${stem(v)}${suffix}.png`);
  }
  await open(`${v}--a4`, 1240, 1754);
  await p.addStyleTag({ content: 'body{width:210mm;height:297mm}svg{width:210mm;height:297mm}' });
  await p.pdf({ path: `${OUT}/${stem(v)}-a4.pdf`, width: '210mm', height: '297mm', printBackground: true, pageRanges: '1' });
  console.log(`Wrote ${stem(v)}: post, wallpaper, A4 PDF`);
}
await b.close();
}
await Promise.all(Array.from({ length: WORKERS }, work));
