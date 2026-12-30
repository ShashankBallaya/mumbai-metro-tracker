// Renders post.html to out/post.png (1080 x 1350) and out/post@2x.png (2160 x 2700, the one to upload: the article keeps all its pixels). Run from the repo root: node share/insta/newspaper/render.mjs
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const DIR = 'share/insta/newspaper/';
mkdirSync(DIR + 'out', { recursive: true });
const b = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: process.env.CI_NO_SANDBOX ? ['--no-sandbox'] : [] });
const p = await b.newPage();
await p.setViewport({ width: 1080, height: 1350, deviceScaleFactor: 2 });
await p.goto(pathToFileURL(resolve(DIR + 'post.html')).href, { waitUntil: 'networkidle0' });
await p.waitForSelector('body[data-ready]');
await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: DIR + 'out/post@2x.png' });
await p.setViewport({ width: 1080, height: 1350, deviceScaleFactor: 1 });
await p.screenshot({ path: DIR + 'out/post.png' });
await b.close();
