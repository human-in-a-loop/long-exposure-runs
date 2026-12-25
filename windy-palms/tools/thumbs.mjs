// Plays the real game with two real fingers, through the browser's own multi-touch path and at true speed, and saves pictures.
// node tools/thumbs.mjs [--size 844x390] [--safe t,r,b,l] [--dpr 1] [--parts terrain,...] [--at spawnId | --p x,y,z,yawDeg,speed] [--tod golden]
//                       --plan "push 0-6; turn 0.5 2-3; pull 1-1.4; flick U 1.6; flick DL>UR 3; grab L 4-4.6; tap 0.5 0.4 5" --shots 1.8,4.3 --out <scratch>/name
// Between pictures the game runs without drawing, because software 3D is far too slow to skate in. Prints every event the player would see.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { open, fingers } from './browser.mjs';
import { moves, homes, insets } from './plan.mjs';

const A = process.argv.slice(2), one = (k, d) => { const i = A.lastIndexOf(`--${k}`); return i < 0 ? d : A[i + 1]; };
const [W, H] = one('size', '844x390').split('x').map(Number), safe = one('safe', insets([W, H]).join()).split(',').map(Number), out = resolve(one('out', '/tmp/windy-palms-thumbs')), parts = one('parts', '');
mkdirSync(dirname(out), { recursive: true });
const home = homes([W, H], safe), ev = moves(one('plan', 'push 0-4'), [W, H]);
const shots = one('shots', '1').split(',').map(Number).sort((a, b) => a - b), end = Math.max(Number(one('secs', 0)), shots[shots.length - 1] || 0, ev.length ? ev[ev.length - 1][0] : 0) + 0.05;

const b = await open(`index.html?shot=1${parts ? `&parts=${encodeURIComponent(parts)}` : ''}`, { size: [W, H], dpr: Number(one('dpr', 1)), touch: true, wait: "globalThis.__wp && ['title','play'].includes(__wp.state)" });
try {
  const { page } = b, touch = await fingers(page);
  await page.evaluate(([[t, r, bt, l], at, p, tod, tips]) => {
    const s = document.documentElement.style, g = __wp; for (const [k, v] of [['t', t], ['r', r], ['b', bt], ['l', l]]) s.setProperty(`--s${k}`, `${v}px`); g.resize(); g.manual = true; if (!tips) { g.settings.tips = false; } if (g.state !== 'play') g.ui.begin(); if (g.state !== 'play') g.start(); if (!tips) g.ui.tutor.finish?.(); if (tod) g.r.setTime(tod);
    if (at) g.ui.travel(g.spawns.find((q) => q.id === at)); if (p) { const [x, y, z, yaw = 0, speed = 0] = p.split(',').map(Number); g.place({ p: [x, y, z], yaw: yaw * Math.PI / 180, speed }); }
    globalThis.__log = []; const E = g.ui.event.bind(g.ui), C = g.ui.combo.bind(g.ui), T = () => (globalThis.__t || 0).toFixed(2); g.ui.event = (e) => { __log.push(`${T()} ${e.type}${e.name ? ` "${e.name}"` : ''}${e.why ? ` (${e.why})` : ''}${e.height ? ` h ${e.height.toFixed(1)}` : ''}`); E(e); }; g.ui.combo = (e) => { __log.push(`${T()} combo ${e.type} ${e.name || e.value}`); C(e); };
    globalThis.__t = 0; globalThis.__hold = true; let last = performance.now(); globalThis.__run = setInterval(() => { const n = performance.now(); if (globalThis.__hold) { last = n; return; } const dt = Math.min(0.05, (n - last) / 1000); last = n; globalThis.__t += dt; g.tick(dt); if (g.state === 'play') { g.body.update(dt, g.view); g.cam.update(dt, g.view, { focus: g.view.mode === 'bail' ? g.body.focus : null, portrait: g.portrait }); } g.ui.frame(dt, g.view); }, 8);
  }, [safe, one('at', ''), one('p', ''), one('tod', ''), A.includes('--tips')]);
  const clock = () => page.evaluate(() => globalThis.__t), sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)); let i = 0, k = 0, t = 0;
  await page.evaluate(() => { globalThis.__hold = false; });
  while (t < end) {
    t = await clock();
    while (i < ev.length && ev[i][0] <= t) { const [, f, kind, dx = 0, dy = 0, abs] = ev[i++], o = abs ? [0, 0] : home[f]; if (kind === 'up') await touch.up(f); else await touch[kind](f, o[0] + dx, o[1] + dy); }
    if (k < shots.length && t >= shots[k]) {
      const f = `${out}-${String(++k).padStart(2, '0')}.png`, info = await page.evaluate(() => { globalThis.__hold = true; const g = __wp, v = g.view; g.life.update(0.016, v); g.fx.update(0.016, v); g.r.render(0.016, { x: v.p[0], y: v.p[1], z: v.p[2] }); return { t: +__t.toFixed(2), mode: v.mode, speed: +v.speed.toFixed(1), p: v.p.map((q) => +q.toFixed(1)), height: +(v.height || 0).toFixed(1) }; });
      await page.screenshot({ path: f }); console.log(f, JSON.stringify(info)); await page.evaluate(() => { globalThis.__hold = false; });
    }
    await sleep(4);
  }
  await page.evaluate(() => clearInterval(globalThis.__run)); for (const l of await page.evaluate(() => __log)) console.log(' ', l);
} finally { for (const e of b.errors) console.log('PAGE', e); await b.close(); }
