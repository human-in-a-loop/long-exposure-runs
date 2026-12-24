// Visits every start point in the real game: one picture each, plus draw calls and triangles against the budget.
// node tools/tour.mjs [--size 844x390] [--dpr 1] [--tod golden] [--slice 0/2] [--only dome,ditch] [--ride 0] [--hud] --out /tmp/x/tour
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { open } from './browser.mjs';
const A = process.argv.slice(2), one = (k, d) => { const i = A.lastIndexOf(`--${k}`); return i < 0 ? d : A[i + 1]; };
const out = resolve(one('out', '/tmp/windy-palms-tour')), size = one('size', '844x390').split('x').map(Number), [part, of] = one('slice', '0/1').split('/').map(Number), only = one('only', '').split(',').filter(Boolean), secs = Number(one('ride', 0)); mkdirSync(dirname(out), { recursive: true });
const b = await open('index.html?shot=1', { size, dpr: Number(one('dpr', 1)), touch: true, wait: "globalThis.__wp && ['title','play'].includes(__wp.state)" });
try {
  const ids = await b.page.evaluate(([tod, hud]) => { const g = __wp; g.manual = true; if (g.state !== 'play') g.start(); g.settings.tips = false; g.r.setTime(tod); if (!hud) document.getElementById('ui').style.visibility = 'hidden'; return g.spawns.map((s) => s.id); }, [one('tod', 'golden'), A.includes('--hud')]);
  for (const id of ids.filter((x, i) => (only.length ? only.includes(x) : i % of === part))) {
    const st = await b.page.evaluate(([id, secs]) => { const g = __wp; g.place({ spawn: id }); g.life.update(0.5, g.view); for (let i = 0; i < Math.max(4, secs * 60); i++) { if (secs) dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' })); g.tick(1 / 60); g.body.update(1 / 60, g.view); g.cam.update(1 / 60, g.view, { portrait: g.portrait }); g.life.update(1 / 60, g.view); } if (secs) dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' })); g.draw(1 / 60); return { calls: g.r.stats.calls, tris: g.r.stats.tris, speed: +g.view.speed.toFixed(1), mode: g.view.mode }; }, [id, secs]);
    const f = `${out}-${id}.png`; await b.page.screenshot({ path: f }); console.log(`${id.padEnd(14)} ${JSON.stringify(st)}${st.calls > 150 ? ' MANY CALLS' : ''}${st.tris > 300000 ? ' MANY TRIANGLES' : ''}`);
  }
} finally { for (const e of b.errors) console.log('PAGE', e); await b.close(); }
