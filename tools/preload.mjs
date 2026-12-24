// Writes the list of files the first minute needs into index.html, so that the browser asks for all of them at once.
// node tools/preload.mjs          run it again after adding a module, or a file that the opening needs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), read = (f) => readFileSync(path.join(root, f), 'utf8');

/** Every module that can be reached from the start, dynamic imports of the eight parts included. */
export function modules() {
  const seen = new Set(), todo = ['src/main.js', ...read('src/main.js').match(/MAKE = \[(.*?)\]/)[1].split(',').map((n) => `src/${n.trim().slice(1, -1)}/index.js`)];
  while (todo.length) { const f = todo.pop(); if (seen.has(f) || !existsSync(path.join(root, f))) continue; seen.add(f); if (f.startsWith('vendor/')) continue; for (const m of read(f).matchAll(/^\s*(?:import|export)\b[^'"]*?from\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]|\bimport\(['"](\.[^'"]+)['"]\)/gm)) todo.push(path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1] ?? m[2] ?? m[3]))); }
  return [...seen].sort();
}
/** Seen on the wire before the bell can be rung (tools/first.json is that list). */
export const files = () => JSON.parse(read('tools/first.json'));
const kind = (f) => (/\.(webp|png|jpg)$/.test(f) ? 'image' : 'fetch');
export const block = () => [...modules().map((f) => `  <link rel="modulepreload" data-first href="${f}">`), ...files().map((f) => `  <link rel="preload" data-first as="${kind(f)}" crossorigin href="${f}">`)].join('\n');
if (process.argv[1] === import.meta.filename) {
  const html = read('index.html'), out = html.replace(/(<!-- first:.*?-->\n)[\s\S]*?(  <!-- \/first -->)/, (_, a, b) => `${a}${block()}\n${b}`)
    // The plate is part of the page, picture and all, so that no queue can hold it up.
    .replace(/src="[^"]*"( alt="" data-inline="([^"]+)")/, (_, rest, f) => `src="data:image/webp;base64,${readFileSync(path.join(root, f)).toString('base64')}"${rest}`);
  writeFileSync(path.join(root, 'index.html'), out); console.log(modules().length, 'modules,', files().length, 'files');
}
