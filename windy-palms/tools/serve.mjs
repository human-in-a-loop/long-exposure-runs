// Tiny static server for local play and tests. Usage: node tools/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
// PACKS=deep/thing.js,isles/other.js adds those add-on packs on the fly, so that a new one can be tried before it is listed.
const PACKS = (process.env.PACKS || '').split(',').filter(Boolean), INDEX = join(ROOT, 'src/packs/index.js');
const withPacks = (body) => Buffer.concat([body, Buffer.from(PACKS.filter((x) => !body.includes(`'./${x}'`)).map((x) => `\nimport './${x}';`).join(''))]);
export function serve(port = 0, host = '127.0.0.1') {
  const s = createServer(async (req, res) => {
    try { let p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)); if (p.endsWith('/')) p += 'index.html'; const f = join(ROOT, p); if (!f.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) throw 0; if (!(await stat(f)).isFile()) throw 0; res.writeHead(200, { 'content-type': TYPE[extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); const body = await readFile(f); res.end(PACKS.length && f === INDEX ? withPacks(body) : body); }
    catch { res.writeHead(404); res.end('Not found'); }
  });
  return new Promise((ok) => s.listen(port, host, () => ok({ port: s.address().port, close: () => new Promise((r) => { s.closeAllConnections?.(); s.close(r); }) })));
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) { const { port } = await serve(Number(process.argv[2]) || 8080, process.argv[3] || '127.0.0.1'); console.log(`Windy Palms on http://localhost:${port}`); }
