// Live phone shot for the photo drive story (a reader photo with its credit). Run from the repo root.
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument(() => {
  localStorage.setItem('l12-theme', 'dark');
  sessionStorage.setItem('l12-seen', '1');
});
await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await p.goto('https://www.mumbaimetrotracker.com/thane-ring/stations/wagle-circle/', { waitUntil: 'networkidle2' });
const text = await p.evaluate(() => {
  document.documentElement.style.scrollBehavior = 'auto';
  const im = [...document.images].find((i) => i.src.includes('wagle-circle-2026-11-14-a'));
  if (!im) throw new Error('photo not found');
  im.loading = 'eager';
  window.scrollTo(0, im.getBoundingClientRect().top + window.scrollY - 60);
  return im.closest('figure, li')?.innerText;
});
console.log(text);
await new Promise((r) => setTimeout(r, 3000));
await p.screenshot({ path: 'share/insta/photo-drive/credit.png' });
await b.close();
