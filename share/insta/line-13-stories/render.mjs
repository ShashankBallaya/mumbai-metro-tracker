// Renders story.html to out/story-1.png ... (1080 x 1920) and sheet.png. Run from the repo root.
// Uses Playwright's Chromium; set CHROME to use another browser binary.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const DIR = 'share/insta/line-13-stories/';
mkdirSync(DIR + 'out', { recursive: true });
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
await p.goto(pathToFileURL(resolve(DIR + 'story.html')).href, { waitUntil: 'networkidle' });
await p.evaluate(() => document.fonts.ready);
let i = 0;
for (const s of await p.$$('.s')) await s.screenshot({ path: `${DIR}out/story-${++i}.png` });
await p.setViewportSize({ width: 1700, height: 1000 });
await p.addStyleTag({ content: 'body{display:flex;gap:20px;zoom:.49}.s{flex:none}' });
await p.screenshot({ path: DIR + 'sheet.png' });
await b.close();
