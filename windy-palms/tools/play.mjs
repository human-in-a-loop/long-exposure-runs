// Plays the real game headlessly for a moment and saves pictures.
// node tools/play.mjs [--parts terrain,...] [--size 844x390] [--dpr 1] [--at spawnId | --p x,y,z,yawDeg,speed] [--keys "w:0-3,space:1-1.4"] [--every 0.5] [--secs 4] [--tod golden] --out /tmp/x/play
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { open } from './browser.mjs';
const A = process.argv.slice(2), one = (k, d) => { const i = A.lastIndexOf(`--${k}`); return i < 0 ? d : A[i + 1]; };
const out = resolve(one('out', '/tmp/windy-palms-play')), size = one('size', '844x390').split('x').map(Number), parts = one('parts', ''); mkdirSync(dirname(out), { recursive: true });
const b = await open(`index.html?shot=1${parts ? `&parts=${encodeURIComponent(parts)}` : ''}`, { size, dpr: Number(one('dpr', 1)), touch: true, wait: "globalThis.__wp && ['title','play'].includes(__wp.state)" });
try {
  // Drive the loop by hand so the run is the same on a slow machine: `manual` stops the page's own clock.
  await b.page.evaluate(([at, p, tod]) => { const g = __wp; g.manual = true; if (g.state !== 'play') g.start(); if (tod) g.r.setTime(tod); if (at) g.place({ spawn: at }); if (p) { const [x, y, z, yaw = 0, speed = 0] = p.split(',').map(Number); g.place({ p: [x, y, z], yaw: yaw * Math.PI / 180, speed }); } }, [one('at', ''), one('p', ''), one('tod', '')]);
  const keys = (one('keys', '') || '').split(',').filter(Boolean).map((k) => { const [n, t] = k.split(':'), [a, c] = t.split('-').map(Number); return { code: n === 'space' ? 'Space' : n.length === 1 ? 'Key' + n.toUpperCase() : n, a, b: c }; }), secs = Number(one('secs', 4)), every = Number(one('every', 1)); let n = 0;
  for (let t = 0; t <= secs + 1e-6; t += every) {
    const info = await b.page.evaluate(([t, every, keys, first]) => { const g = __wp, dt = 1 / 60; const key = (c, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code: c, key: c, bubbles: true })); if (!first) for (let s = 0; s < Math.round(every / dt); s++) { const T = t - every + s * dt; for (const k of keys) { if (!k.on && T >= k.a && T < k.b) { k.on = 1; key(k.code, true); } if (k.on === 1 && T >= k.b) { k.on = 2; key(k.code, false); } } g.tick(dt); if (s < Math.round(every / dt) - 1) { g.body.update(dt, g.view); g.cam.update(dt, g.view, { focus: g.view.mode === 'bail' ? g.body.focus : null, portrait: g.portrait }); g.ui.hud.frame(dt, g.view); } } g.draw(dt); return { keys, t: +t.toFixed(2), mode: g.sk.mode, p: g.sk.p.map((v) => +v.toFixed(1)), speed: +g.sk.speed.toFixed(1), total: g.combo.total, ...g.r.stats }; }, [t, every, keys, t === 0]);
    info.keys.forEach((k, i) => { keys[i].on = k.on; }); delete info.keys; const f = `${out}-${String(++n).padStart(2, '0')}.png`; await b.page.screenshot({ path: f }); console.log(f, JSON.stringify(info));
  }
} finally { for (const e of b.errors) console.log('PAGE', e); await b.close(); }
