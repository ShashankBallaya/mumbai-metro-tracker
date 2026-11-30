// Screenshots a local map page once MapLibre is idle. node shot.mjs page.html out.png [w] [h]
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const [, , page, out, w = 1600, h = 1100] = process.argv;
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage();
p.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
await p.setViewport({ width: +w, height: +h, deviceScaleFactor: 1 });
await p.goto(pathToFileURL(resolve(page)).href + (process.argv[6] ?? ''), { waitUntil: 'networkidle0', timeout: 90000 });
await p.waitForFunction('window.ready === true', { timeout: 60000 });
await p.evaluate(() => new Promise((r) => { if (window.map.loaded() && window.map.areTilesLoaded()) r(); else window.map.once('idle', r); }));
await new Promise((r) => setTimeout(r, 800));
await p.screenshot({ path: out });
await b.close();
console.log('Wrote', out);
