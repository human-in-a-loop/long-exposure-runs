// Lists every script of the game in index.html, so the browser fetches them all at once instead of level by level.
// Usage: node tools/preload.mjs          rewrites the list; run it whenever a script was added, renamed or removed
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), page = resolve(root, 'index.html'), LINK = /<link rel="modulepreload"[^>]*>\n/g;
/** Every script main.js leads to, itself left out, in the order it is met. */
export function modules() {
  const seen = new Set(), main = resolve(root, 'src/main.js'), visit = (f) => { if (seen.has(f) || !existsSync(f)) return; seen.add(f); for (const m of readFileSync(f, 'utf8').matchAll(/\b(?:from|import|file:)\s*\(?'(\.[^']+\.js)'/g)) visit(resolve(dirname(f), m[1])); };
  visit(main); seen.delete(main); return [...seen].map((f) => relative(root, f));
}
export const listed = () => [...readFileSync(page, 'utf8').matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map((m) => m[1]);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const list = modules(), html = readFileSync(page, 'utf8').replace(LINK, ''); writeFileSync(page, html.replace('<link rel="stylesheet" href="style.css">\n', (l) => l + list.map((f) => `<link rel="modulepreload" href="${f}">\n`).join(''))); console.log(`${list.length} scripts listed`);
}
