/*
  Rebuilds the files in public/ that are made from the site's own data: the résumé PDF, the share card and the icons.
  Run `npm run assets` after editing src/data/portfolio.ts, and commit the result. It needs Chrome or Edge; set BROWSER
  to its path if it isn't found. The normal build does not run this.
*/
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { createServer } from 'vite';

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
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const bare = (url) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
const link = (url, text = bare(url)) => `<a href="${esc(url)}">${esc(text)}</a>`;
const list = (items) => (items.length ? `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '');

function resume({ IDENTITY, EDUCATION, EXPERIENCE, PROJECTS, CORE_SKILLS, ACCESSORY_SKILLS }) {
  const font = fs.readFileSync(path.join(root, 'node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2'));
  const row = (left, right) => `<div class="row"><h3>${left}</h3><span>${esc(right)}</span></div>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(IDENTITY.name)}, résumé</title><style>
    @font-face { font-family: Archivo; src: url(data:font/woff2;base64,${font.toString('base64')}); font-weight: 100 900; font-stretch: 62% 125%; }
    @page { size: A4; margin: 10mm 14mm; }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font: 400 8.7pt/1.33 Archivo; color: #0a0a0a; font-kerning: none; word-spacing: .04em; }
    a { color: inherit; text-decoration: none; }
    h1 { font-size: 25pt; font-weight: 750; font-stretch: 125%; letter-spacing: -.035em; line-height: 1; }
    .role { margin: 5pt 0 3pt; font-size: 10.5pt; font-weight: 600; color: #1f3bff; }
    .links { display: flex; gap: 14pt; color: #444; }
    h2 { margin: 8pt 0 3.5pt; padding-top: 4.5pt; border-top: 1.4pt solid #0a0a0a; font-size: 10.5pt; font-weight: 700; }
    .row { display: flex; justify-content: space-between; gap: 12pt; }
    h3 { font-size: 9.6pt; font-weight: 700; } h3 em { font-style: normal; font-weight: 450; }
    .row span, .meta { color: #555; } .row span { white-space: nowrap; }
    article + article { margin-top: 5.5pt; }
    ul { padding-left: 11pt; } li::marker { color: #1f3bff; }
  </style></head><body>
    <h1>${esc(IDENTITY.name)}</h1>
    <p class="role">${esc(IDENTITY.role)}. ${esc(IDENTITY.discipline)}, ${esc(IDENTITY.location)}.</p>
    <p class="links">${link(`mailto:${IDENTITY.email}`, IDENTITY.email)}${link(IDENTITY.liveSite)}${link(IDENTITY.github)}${link(IDENTITY.linkedin)}</p>
    <h2>Profile</h2><p>${esc(IDENTITY.resumeSummary)}</p>
    <h2>Experience</h2>${EXPERIENCE.map((e) => `<article>${row(`${esc(e.role)} <em>${esc(e.org)}</em>`, e.period)}
      <p class="meta">${e.kind ? `${esc(e.kind)} · ` : ''}${esc(e.location)}${e.url ? ` · ${link(e.url)}` : ''}</p><p>${esc(e.summary)}</p>${list(e.highlights)}</article>`).join('')}
    <h2>Other work</h2>${PROJECTS.map((p) => `<article>${row(`${esc(p.title)}`, p.stack.slice(0, 5).join(', '))}
      <p>${esc(p.shortSummary)} <span class="meta">${link(p.repoUrl)}</span></p></article>`).join('')}
    <h2>Skills</h2><p><b>Security engineering:</b> ${esc(CORE_SKILLS.map((s) => s.name).join(', '))}</p>
    ${ACCESSORY_SKILLS.map((g) => `<p><b>${esc(g.title)}:</b> ${esc(g.items.join(', '))}</p>`).join('')}
    <h2>Education</h2>${row(`${esc(EDUCATION.degree)} <em>${esc(EDUCATION.school)}, ${esc(EDUCATION.location)}</em>`, EDUCATION.period)}
  </body></html>`;
}

const server = await createServer({ root, logLevel: 'error', server: { port: 5290, host: '127.0.0.1' } });
try {
  await server.listen();
  const base = server.resolvedUrls.local[0];
  const data = await server.ssrLoadModule('/src/data/portfolio.ts');

  await chrome(page('resume.html', resume(data)), '--no-pdf-header-footer', `--print-to-pdf=${out('Aarush-Sharma-Resume.pdf')}`);

  // Reduced motion makes the shell draw its one still frame.
  await chrome(`${base}scripts/og.html`, '--force-prefers-reduced-motion', '--window-size=1200,630', '--virtual-time-budget=15000', `--screenshot=${out('og.png')}`);

  const icon = fs.readFileSync(out('favicon.svg'), 'utf8');
  for (const [file, size] of [['favicon-32x32.png', 32], ['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) {
    // Chrome won't open a window as small as an icon, so open one of 512 and shrink the pixels
    const html = `<!doctype html><style>*{margin:0}svg{display:block;width:512px;height:512px}</style>${icon}`;
    await chrome(page('icon.html', html), '--window-size=512,512', `--force-device-scale-factor=${size / 512}`, `--screenshot=${out(file)}`);
  }
  console.log('Wrote the résumé, share card and icons to public/');
} finally {
  await server.close();
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
