// Measures the bounced light of the 3D interchange stations and saves src/assets/interchange/light-<id>.bin.
// The local site must run, with the page /lab/interchanges/. node scripts/bake-light.mjs <id> [passes] [address]
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import puppeteer from 'puppeteer-core';

const [id, passes = '3', base = 'http://localhost:4322'] = process.argv.slice(2);
const out = {};
await Promise.all([false, true].map(async (night) => {
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 1_800_000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage(), t = Date.now();
  await page.evaluateOnNewDocument(() => { window.WebSocket = class extends EventTarget { close() {} send() {} }; }); // the local site must not reload the page in the middle
  await page.setViewport({ width: 1200, height: 900 });
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: night ? 'dark' : 'light' }]);
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  page.on('console', (m) => /^bake|rror/.test(m.text()) && console.log(night ? 'night' : 'day', m.text().slice(0, 300)));
  await page.goto(`${base}/lab/interchanges/?eye&bake`, { waitUntil: 'load' });
  const root = `[data-ix="${id}"]`;
  await page.evaluate((s) => document.querySelector(`${s} .ix__sign`).scrollIntoView({ behavior: 'instant' }), root);
  await page.waitForSelector(`${root}.is-3d`, { timeout: 60_000 });
  await page.evaluate((s) => document.querySelector(`${s} [data-steps]:not([hidden]) [data-step="0"]`).click(), root);
  await new Promise((r) => setTimeout(r, 2500));
  out[night ? 'night' : 'day'] = await page.evaluate((s, n) => { let last = ''; return document.querySelector(`${s} [data-canvas]`).bake(n, (x) => { if (x.replace(/\d+ %/, '') !== last || x.endsWith('100 %')) console.log(`bake ${x}`); last = x.replace(/\d+ %/, ''); }); }, root, +passes);
  console.log(id, night ? 'night' : 'day', JSON.stringify(out[night ? 'night' : 'day'].field.n), 'step', out[night ? 'night' : 'day'].field.step, 'top', out[night ? 'night' : 'day'].top.toFixed(2), `${Math.round((Date.now() - t) / 1000)} s`);
  await browser.close();
}));
const head = new TextEncoder().encode(JSON.stringify({ ...out.day.field, top: [out.day.top, out.night.top] })), n = Buffer.alloc(4);
n.writeUInt32LE(head.length);
const file = gzipSync(Buffer.concat([n, head, Buffer.from(out.day.bytes, 'base64'), Buffer.from(out.night.bytes, 'base64')]), { level: 9 });
writeFileSync(new URL(`../src/assets/interchange/light-${id}.bin`, import.meta.url), file);
console.log(`light-${id}.bin`, Math.round(file.length / 1024), 'KB');
