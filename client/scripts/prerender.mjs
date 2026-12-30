import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, process.argv[2] ?? 'dist');
const ssrDir = path.join(root, 'dist-ssr');
const indexPath = path.join(distDir, 'index.html');

const entryUrl = pathToFileURL(path.join(ssrDir, 'entry-server.js')).href;
const { render } = await import(entryUrl);

let html = fs.readFileSync(indexPath, 'utf8');
const appHtml = render();

if (!html.includes('<div id="root"></div>')) {
  throw new Error('Could not find <div id="root"></div> in dist/index.html');
}
html = html.replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`);

// The styles go into the page, so the first paint waits for nothing but the HTML.
const files = fs.readdirSync(path.join(distDir, 'assets'));
const find = (re) => {
  const file = files.find((f) => re.test(f));
  if (!file) throw new Error(`Nothing in dist/assets matches ${re}`);
  return `/assets/${file}`;
};
const sheet = html.match(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/);
if (!sheet) throw new Error('No stylesheet in dist/index.html');
const css = fs.readFileSync(path.join(distDir, sheet[1]), 'utf8');
html = html.replace(sheet[0], () => `<style>${css}</style>`);
// The shaft is one of two, for a tall screen or a wide one. Its light would otherwise only be asked for once the code has
// run, and visitors who won't fall shouldn't be made to fetch any of it.
const need = Object.fromEntries(
  ['tall', 'wide'].map((kind) => [
    kind,
    [`fall-.*\\.js`, `${kind}-crown-[\\w-]{8}\\.js`, `${kind}-towers-.*\\.avif`, `${kind}-crown-sky-.*\\.avif`, `${kind}-crown-lamps-.*\\.avif`].map((re) => find(new RegExp(`^${re}$`))),
  ]),
);
const ahead = `(function(r,n){if(!r.classList.contains('falls'))return;n[innerWidth/innerHeight<.92?'tall':'wide'].forEach(function(h){var l=document.createElement('link'),js=/js$/.test(h);l.rel=js?'modulepreload':'preload';if(!js){l.as='fetch';l.crossOrigin='anonymous'}l.fetchPriority='low';l.href=h;document.head.appendChild(l)})})(document.documentElement,${JSON.stringify(need)})`;
const tags = [
  `<link rel="preload" as="font" type="font/woff2" href="${find(/^host-grotesk-latin-wght-normal-.*\.woff2$/)}" crossorigin />`,
  `<script>${ahead}</script>`,
];
html = html.replace('  </head>', `${tags.map((t) => `    ${t}\n`).join('')}  </head>`);

fs.writeFileSync(indexPath, html, 'utf8');
fs.rmSync(ssrDir, { recursive: true, force: true });
console.log('Prerendered dist/index.html (' + html.length + ' bytes)');
