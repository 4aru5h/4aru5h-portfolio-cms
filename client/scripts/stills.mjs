/*
  Photographs the fall, for the share card (public/og.jpg) and for visitors who don't get to fall: no WebGL2, or motion
  turned off (public/still/).
  Run after changing how anything in src/fall looks: start `npm run dev`, then
  `node scripts/stills.mjs <dev url> <folder holding puppeteer-core>`. The build does not run this.
*/
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const [base = 'http://localhost:5173/', kit = '.'] = process.argv.slice(2);
const puppeteer = createRequire(path.resolve(kit, 'x.js'))('puppeteer-core');
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/still');
fs.mkdirSync(out, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.BROWSER ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [shape, width, height, deviceScaleFactor] of [['tall', 390, 844, 2], ['wide', 1440, 900, 1]]) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor });
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForFunction(() => performance.getEntriesByName('fall:all').length);
  await page.addStyleTag({ content: 'main, footer, .dock, .pins { visibility: hidden !important }' });
  const shoot = (name) => page.screenshot({ path: path.join(out, `${name}-${shape}.webp`), type: 'webp', quality: 62 });
  await page.mouse.click(width / 2, height * 0.45);
  await wait(9200); // until the last piece is out of sight
  await shoot('name');
  for (const [gate, at] of [['shell', 0.35], ['doors', 0.62], ['strings', 0.35], ['storm', 0.35]]) {
    await page.evaluate((id, f) => { const r = document.querySelector(`[data-gate=${id}]`).getBoundingClientRect(); scrollTo({ top: r.top + scrollY + f * innerHeight, behavior: 'instant' }); }, gate, at);
    await wait(gate === 'storm' ? 700 : 1600);
    await shoot(gate);
  }
  await page.close();
}
const card = await browser.newPage();
await card.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
await card.goto(new URL('scripts/og.html', base).href, { waitUntil: 'load' });
await card.waitForFunction(() => performance.getEntriesByName('fall:shaft').length && document.documentElement.dataset.beat === 'broken');
await wait(4200);
// a jpeg: some messengers drop a preview picture that is much over 300 KB
await card.screenshot({ path: path.join(out, '../og.jpg'), type: 'jpeg', quality: 82 });
await browser.close();
console.log(fs.readdirSync(out).map((f) => `${f} ${Math.round(fs.statSync(path.join(out, f)).size / 1024)} KB`).join('\n'));
