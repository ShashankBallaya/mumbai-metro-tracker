// Renders story.html to out/story-1.png ... story-4.png (1080 x 1920) and sheet.png. Run from the repo root.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const DIR = 'share/insta/photo-drive/';
mkdirSync(DIR + 'out', { recursive: true });
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const p = await b.newPage();
await p.setViewport({ width: 1080, height: 1920 });
await p.goto(pathToFileURL(resolve(DIR + 'story.html')).href, { waitUntil: 'networkidle0' });
await p.evaluate(() => document.fonts.ready);
let i = 0;
for (const s of await p.$$('.s')) await s.screenshot({ path: `${DIR}out/story-${++i}.png` });
await p.setViewport({ width: 2200, height: 1000 });
await p.addStyleTag({ content: 'body{display:flex;gap:20px;zoom:.49}.s{flex:none}' });
await p.screenshot({ path: DIR + 'sheet.png' });
await b.close();
