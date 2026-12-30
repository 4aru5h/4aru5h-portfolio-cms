/*
  Rebuilds the icons in public/ from favicon.svg. Run `npm run assets` after changing it, and commit the result. It needs
  Chrome or Edge; set BROWSER to its path if it isn't found. The normal build does not run this.
  The share card and the stills come from scripts/stills.mjs. The résumé is Aarush's own file: nothing here writes it.
*/
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = (file) => path.join(root, 'public', file);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'assets-'));
const run = promisify(execFile);

const browser = [
  process.env.BROWSER,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((file) => file && fs.existsSync(file));
if (!browser) throw new Error('Chrome or Edge not found. Set BROWSER to its path.');

const chrome = (url, ...args) =>
  run(browser, ['--headless=new', '--no-first-run', '--hide-scrollbars', `--user-data-dir=${path.join(temp, 'profile')}`, ...args, url], {
    timeout: 60_000,
  });
const page = (name, html) => {
  const file = path.join(temp, name);
  fs.writeFileSync(file, html);
  return pathToFileURL(file).href;
};
try {
  const icon = fs.readFileSync(out('favicon.svg'), 'utf8');
  for (const [file, size] of [['favicon-32x32.png', 32], ['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) {
    // Chrome won't open a window as small as an icon, so open one of 512 and shrink the pixels
    const html = `<!doctype html><style>*{margin:0}svg{display:block;width:512px;height:512px}</style>${icon}`;
    await chrome(page('icon.html', html), '--window-size=512,512', `--force-device-scale-factor=${size / 512}`, `--screenshot=${out(file)}`);
  }
  console.log('Wrote the icons to public/');
} finally {
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
