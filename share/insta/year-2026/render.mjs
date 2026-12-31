// Renders story.html to out/story.png (1080 x 1920). Run from the repo root, after npm install.
// Needs Playwright. "node share/insta/year-2026/render.mjs guide.png" also saves a copy with the reel position marked.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = 'share/insta/year-2026/';
const url = pathToFileURL(resolve(DIR + 'story.html')).href;
const b = await chromium.launch();
const shoot = async (u, path) => {
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto(u);
  await p.evaluate(() => document.fonts.ready);
  const over = await p.$$eval('h1,li,.foot', (els) => els.map((e) => {
    const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect();
    return [e.textContent.slice(0, 24), Math.round(q.left), Math.round(q.right), Math.round(q.top), Math.round(q.bottom)].join(' | ');
  }));
  console.log(over.join('\n'));
  await p.locator('.s').screenshot({ path });
  await p.close();
};
await shoot(url, DIR + 'out/story.png');
if (process.argv[2]) await shoot(url + '#guide', process.argv[2]);
await b.close();
