// Pictures of the world without the game around it.
// node tools/shots.mjs --parts terrain,parks/deepdish --cam "160,30,220>160,0,160" [--cam ...] [--tod golden|noon|dusk|night] [--size 844x390] [--dpr 1] [--fov 60] [--extra src/dev/myscene.js] [--step 1.5] --out /tmp/x/dish
// --extra loads scratch modules (build / setup / step, see src/dev/viewer.js); --step runs them that many seconds before each picture.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { open } from './browser.mjs';

const A = process.argv.slice(2), all = (k) => A.flatMap((a, i) => (a === `--${k}` ? [A[i + 1]] : [])), one = (k, d) => all(k).at(-1) ?? d;
const size = one('size', '844x390').split('x').map(Number), parts = one('parts', ''), out = resolve(one('out', '/tmp/windy-palms-shot')); mkdirSync(dirname(out), { recursive: true });
const b = await open(`dev.html?parts=${encodeURIComponent(parts)}&extra=${encodeURIComponent(one('extra', ''))}`, { size, dpr: Number(one('dpr', 1)) });
try {
  const info = await b.page.evaluate(() => globalThis.viewer && { report: viewer.report, tris: viewer.tris, chunks: viewer.chunks }); console.log(JSON.stringify(info));
  let i = 0; const T = all('tod'); for (const c of all('cam')) { const [from, to] = c.split('>').map((s) => s.split(',').map(Number)), f = `${out}-${++i}.png`; const st = await b.page.evaluate((o) => { if (o.step) viewer.step(1 / 60, Math.round(o.step * 60)); return viewer.shot(o); }, { step: Number(one('step', 0)), from, to, tod: T[Math.min(i - 1, T.length - 1)] || 'golden', fov: Number(one('fov', 60)) }); await b.page.screenshot({ path: f }); console.log(f, JSON.stringify(st)); }
} finally { for (const e of b.errors) console.log('PAGE', e); await b.close(); }
