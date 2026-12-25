// Plays the real game with two real fingers, through the browser's own multi-touch path and at true speed, and saves pictures.
// node tools/thumbs.mjs [--size 844x390] [--safe t,r,b,l] [--dpr 1] [--parts terrain,...] [--at spawnId | --p x,y,z,yawDeg,speed] [--tod golden]
//                       --plan "push 0-6; turn 0.5 2-3; pull 1-1.4; flick U 1.6; flick DL>UR 3; grab L 4-4.6; tap 0.5 0.4 5" --shots 1.8,4.3 --out <scratch>/name
// Between pictures the game runs without drawing, because software 3D is far too slow to skate in. Prints every event the player would see.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { open, fingers } from './browser.mjs';

const A = process.argv.slice(2), one = (k, d) => { const i = A.lastIndexOf(`--${k}`); return i < 0 ? d : A[i + 1]; };
const [W, H] = one('size', '844x390').split('x').map(Number), wide = W > H, safe = one('safe', wide ? '0,59,21,59' : '59,0,34,0').split(',').map(Number), out = resolve(one('out', '/tmp/windy-palms-thumbs')), parts = one('parts', '');
mkdirSync(dirname(out), { recursive: true });
const V = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0], UL: [-0.71, -0.71], UR: [0.71, -0.71], DL: [-0.71, 0.71], DR: [0.71, 0.71] };
const home = { 1: [safe[3] + (wide ? 118 : W * 0.24), H - safe[2] - 104], 2: [W - safe[1] - (wide ? 118 : W * 0.24), H - safe[2] - 104] };

// Turn the plan into finger positions over time: [seconds, finger, 'down' | 'move' | 'up', dx, dy] from that thumb's resting place.
const ev = [], glide = (f, a, b, from, to, n = 6) => { for (let k = 1; k <= n; k++) ev.push([a + (b - a) * k / n, f, 'move', from[0] + (to[0] - from[0]) * k / n, from[1] + (to[1] - from[1]) * k / n]); };
const span = (s) => s.split('-').map(Number), plan = one('plan', 'push 0-4').split(';').map((s) => s.trim().split(/\s+/)).filter((p) => p[0]);
const left = plan.filter((p) => p[0] === 'push' || p[0] === 'turn' || p[0] === 'brake'), cuts = [...new Set(left.flatMap((p) => span(p[p.length - 1])))].sort((a, b) => a - b); let on = false;
for (let i = 0; i < cuts.length; i++) {          // the left thumb does several jobs at once: work out where it rests in every stretch
  const t = cuts[i], now = left.filter((p) => { const [a, b] = span(p[p.length - 1]); return t >= a && t < b; }); if (!now.length) { if (on) ev.push([t, 1, 'up']); on = false; continue; }
  const y = now.some((p) => p[0] === 'push') ? -48 : now.some((p) => p[0] === 'brake') ? 52 : 0, x = now.filter((p) => p[0] === 'turn').reduce((s, p) => s + Number(p[1]) * 56, 0); if (!on) ev.push([t, 1, 'down', 0, 0]); on = true; ev.push([t + 0.04, 1, 'move', x, y]);
}
for (const p of plan) {
  const at = p[p.length - 1]; if (p[0] === 'pull') { const [a, b] = span(at); ev.push([a, 2, 'down', 0, 0]); glide(2, a, a + 0.1, [0, 0], [0, 50]); ev.push([b, 2, 'up']); }
  else if (p[0] === 'flick') { const t = Number(at), [load, dir] = p[1].includes('>') ? p[1].split('>') : ['D', p[1]], s = V[load].map((q) => q * 50), e = V[dir]; ev.push([t - 0.32, 2, 'down', 0, 0]); glide(2, t - 0.32, t - 0.2, [0, 0], s); glide(2, t, t + 0.08, s, [s[0] + e[0] * 95, s[1] + e[1] * 95]); ev.push([t + 0.1, 2, 'up']); }
  else if (p[0] === 'grab') { const [a, b] = span(at), e = V[p[1]].map((q) => q * 50); ev.push([a, 2, 'down', 0, 0]); glide(2, a, a + 0.09, [0, 0], e); ev.push([b, 2, 'up']); }
  else if (p[0] === 'tap') { const x = Number(p[1]) * W, y = Number(p[2]) * H, t = Number(p[3]); ev.push([t, 3, 'down', x, y, 1], [t + 0.08, 3, 'up']); }
}
ev.sort((a, b) => a[0] - b[0]);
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
