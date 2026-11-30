import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage();
p.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.setViewport({ width: 1400, height: 1000 });
await p.evaluateOnNewDocument(() => { sessionStorage.setItem('l12-seen', '1'); });
await p.goto('http://localhost:4321/line-5/', { waitUntil: 'networkidle2', timeout: 90000 });
const sel = await p.evaluate(() => { const c = document.querySelector('.maplibregl-canvas, [data-map], #map, .map'); return c ? null : 'none'; });
// scroll to the map section to trigger its lazy load
await p.evaluate(() => { const s = [...document.querySelectorAll('section, div')].find((e) => /map/i.test(e.id || '') ); (s || document.body).scrollIntoView(); });
await new Promise((r) => setTimeout(r, 9000));
const el = await p.$('.maplibregl-map');
if (el) { await el.scrollIntoView(); await new Promise((r) => setTimeout(r, 6000)); await el.screenshot({ path: 'tenders/_x/site-map.png' }); console.log('map shot'); }
else { await p.screenshot({ path: 'tenders/_x/site-map.png' }); console.log('no map element; page shot'); }
await b.close();
