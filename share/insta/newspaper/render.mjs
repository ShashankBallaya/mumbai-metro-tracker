// Renders slides.html to out/slide-1.png ... slide-4.png (1080 x 1350) and sheet.png (all four, side by side).
// Run from the repo root: node share/insta/newspaper/render.mjs
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const DIR = 'share/insta/newspaper/';
mkdirSync(DIR + 'out', { recursive: true });
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: process.env.CI_NO_SANDBOX ? ['--no-sandbox'] : [] });
const p = await b.newPage();
await p.setViewport({ width: 4320, height: 1350 });
await p.goto(pathToFileURL(resolve(DIR + 'slides.html')).href, { waitUntil: 'networkidle0' });
await p.waitForSelector('body[data-ready]');
await p.evaluate(() => document.fonts.ready);
for (let i = 0; i < 4; i++) await p.screenshot({ path: `${DIR}out/slide-${i + 1}.png`, clip: { x: i * 1080, y: 0, width: 1080, height: 1350 } });
await p.setViewport({ width: 4320, height: 1350, deviceScaleFactor: 0.5 });
await p.screenshot({ path: DIR + 'sheet.png' });
await b.close();
