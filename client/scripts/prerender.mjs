import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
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

// Preload the primary Archivo headline font woff2 for faster LCP.
const assetsDir = path.join(distDir, 'assets');
if (fs.existsSync(assetsDir)) {
  const archivoFont = fs
    .readdirSync(assetsDir)
    .find((f) => /^archivo-latin-wdth-normal-.*\.woff2$/i.test(f));
  if (archivoFont) {
    const preloadTag = `    <link rel="preload" as="font" type="font/woff2" href="/assets/${archivoFont}" crossorigin />\n`;
    html = html.replace('  </head>', `${preloadTag}  </head>`);
  }
}

fs.writeFileSync(indexPath, html, 'utf8');
fs.rmSync(ssrDir, { recursive: true, force: true });
console.log('Prerendered dist/index.html (' + html.length + ' bytes)');
