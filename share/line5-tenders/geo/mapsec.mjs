import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [theme, w] of [['dark', 1400], ['light', 390]]) {
  const p = await b.newPage();
  p.on('pageerror', (e) => console.log('pageerror:', e.message));
  await p.setViewport({ width: w, height: 1000 });
  await p.evaluateOnNewDocument((t) => { sessionStorage.setItem('l12-seen', '1'); localStorage.setItem('l12-theme', t); }, theme);
  await p.goto('http://localhost:4321/line-5/', { waitUntil: 'networkidle2', timeout: 90000 });
  const info = await p.evaluate(() => { const d = document.querySelector('.mapsec__download'); return d && { text: d.innerText, href: d.querySelector('a').href, dl: d.querySelector('a').hasAttribute('download'), w: document.documentElement.scrollWidth }; });
  console.log(theme, JSON.stringify(info));
  const el = await p.$('.mapsec__map-wrap');
  await el.scrollIntoView(); await new Promise((r) => setTimeout(r, 6000));
  await el.screenshot({ path: `tenders/_x/mapsec-${theme}.png` });
  await p.close();
}
const r = await fetch('http://localhost:4321/downloads/line-5-tender-route-chainage.kml');
console.log('kml', r.status, r.headers.get('content-type'), (await r.text()).length);
await b.close();
