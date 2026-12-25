// Sit down and play, one look at a time: keeps the real game open with its own loop, moves two real fingers and shows what happened as a strip of pictures.
//   node tools/seat.mjs --port 7101 --out <scratch>/me [--size 844x390] [--safe t,r,b,l] [--tod golden] [--at spawnId] [--skip] [--parts terrain,...] &
//        --skip goes past the title and the lessons; without it you start where every player starts. Then, from another command:
//   curl -s localhost:7101 -d "push 0-2; turn 0.4 1-2; flick U 2.2 | 3"      moves as in tools/plan.mjs | seconds to play (at most 20). Between two commands the game stands still.
//   curl -s localhost:7101 -d "press Pocket ramps"      press the button with this label or text        -d "touch 420 200"   tap this spot        -d "slide 400 300 400 120"   drag one finger
//   curl -s localhost:7101 -d "go riverwalk"            travel there, as from the map                   -d "js __wp.view.p"  look something up    -d "look"   one large picture    -d "quit"
// Answers with the picture to open, what every frame in it shows, and every event the player saw or heard. In a strip time runs left to right, then down.
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { open, fingers } from './browser.mjs';
import { moves, homes, insets } from './plan.mjs';

const A = process.argv.slice(2), one = (k, d) => { const i = A.lastIndexOf(`--${k}`); return i < 0 ? d : A[i + 1]; }, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const size = one('size', '844x390').split('x').map(Number), [W, H] = size, safe = one('safe', insets(size).join()).split(',').map(Number), out = resolve(one('out', '/tmp/windy-palms-seat')), parts = one('parts', ''); mkdirSync(dirname(out), { recursive: true });
const b = await open(`index.html?shot=1${parts ? `&parts=${encodeURIComponent(parts)}` : ''}`, { size, touch: true, wait: "globalThis.__wp && ['title','play'].includes(__wp.state)" }), { page } = b, touch = await fingers(page); let n = 0;
await page.evaluate(([[t, r, bt, l], skip, tod, at]) => {
  const s = document.documentElement.style, g = __wp, real = g.r.render.bind(g.r); for (const [k, v] of [['t', t], ['r', r], ['b', bt], ['l', l]]) s.setProperty(`--s${k}`, `${v}px`); g.resize(); g.manual = true; g.r.render = (...a) => { if (g.show) real(...a); }; if (tod) g.set('time', tod);
  if (skip) { g.settings.tips = false; if (g.state !== 'play') g.ui.begin(); if (g.state !== 'play') g.start(); g.ui.tutor.finish?.(); } if (at) g.ui.travel(g.spawns.find((q) => q.id === at));
  g.log = []; g.t = 0; const E = g.ui.event.bind(g.ui), C = g.ui.combo.bind(g.ui), T = () => g.t.toFixed(1), F = g.tick.bind(g); g.tick = (dt) => { g.t += dt; F(dt); };
  g.ui.event = (e) => { if (e.type !== 'step') g.log.push(`${T()} ${e.type}${e.name ? ` "${e.name}"` : ''}${e.why ? ` (${e.why})` : ''}${e.height ? ` h ${e.height.toFixed(1)}` : ''}`); E(e); }; g.ui.combo = (e) => { g.log.push(`${T()} combo ${e.type} ${e.name || e.value}`); C(e); };
}, [safe, A.includes('--skip'), one('tod', ''), one('at', '')]); b.rest();

const run = (on) => page.evaluate((on) => { __wp.last = 0; __wp.manual = !on; }, on), state = () => page.evaluate(() => { const g = __wp, v = g.view; return `${g.t.toFixed(1)} s, ${g.state}${g.state === 'play' ? `, ${v.mode}, ${v.speed.toFixed(1)} m/s, ${(v.height || 0).toFixed(1)} m up` : ''}, at ${v.p.map((q) => q.toFixed(0)).join(' ')}, heading ${Math.round(g.cam.heading * 180 / Math.PI)}`; });
const shot = async () => { await page.evaluate(() => { const g = __wp; g.show = true; try { g.draw(1e-4); } finally { g.show = false; } }); return [await page.screenshot({ type: 'jpeg', quality: 88 }), await state()]; };
async function strip(list) {
  const f = `${out}-${String(++n).padStart(3, '0')}.jpg`, tall = H > W, cols = Math.min(list.length, tall ? 6 : list.length > 1 ? 2 : 1), w = list.length === 1 ? W : tall ? 240 : 640, h = Math.round(w * H / W), rows = Math.ceil(list.length / cols), q = await page.context().newPage();
  try { await q.setViewportSize({ width: cols * w + (cols - 1) * 4, height: rows * h + (rows - 1) * 4 }); await q.setContent(`<body style="margin:0;background:#fff;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:4px">${list.map(([p]) => `<img style="width:${w}px;height:${h}px;display:block" src="data:image/jpeg;base64,${p.toString('base64')}">`).join('')}</body>`); await q.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); writeFileSync(f, await q.screenshot({ type: 'jpeg', quality: 86 })); } finally { await q.close(); }
  return `picture ${f}\n${list.map(([, s], i) => ` ${i + 1}: ${s}`).join('\n')}\n`;
}
/** Let the game run in real time while the fingers do what the list says. */
async function play(ev, secs, at) {
  const home = homes(size, safe, await page.evaluate(() => { __wp.log.length = 0; __wp.t0 = performance.now(); return __wp.settings.swap; })), seen = []; let i = 0, lost = 0; const t0 = performance.now(), clock = () => (performance.now() - t0 - lost) / 1000; await run(true);
  for (let t = 0; t < secs || i < ev.length;) {
    t = clock(); while (i < ev.length && ev[i][0] <= t) { const [, f, kind, dx = 0, dy = 0, abs] = ev[i++], o = abs ? [0, 0] : home[f]; if (kind === 'up') await touch.up(f); else await touch[kind](f, o[0] + dx, o[1] + dy); }
    if (seen.length < at.length && t >= at[seen.length]) { const s = performance.now(); await run(false); seen.push(await shot()); await run(true); lost += performance.now() - s; } await sleep(4);
  }
  await run(false); while (seen.length < at.length) seen.push(await shot()); return seen;
}
const events = () => page.evaluate(() => __wp.log.splice(0).join('\n  ')).then((s) => (s ? `events:\n  ${s}\n` : ''));
const tapAt = (x, y) => play([[0.02, 3, 'down', x, y, 1], [0.1, 3, 'up']], 0.7, [0.65]);
async function act(line) {
  const [, word, rest = ''] = /^(\S+)\s*([^]*)$/.exec(line.trim()) || [];
  if (word === 'js') return `${JSON.stringify(await page.evaluate((s) => { const v = (0, eval)(s); return v === undefined ? null : v; }, rest))}\n`; if (word === 'quit') { setTimeout(async () => { await b.close(); process.exit(0); }, 50); return 'bye\n'; }
  await b.work(); try {
    if (word === 'look') return await strip([await shot()]); if (word === 'go') { await page.evaluate((id) => { const s = __wp.spawns.find((q) => q.id === id); if (!s) throw new Error(`starts: ${__wp.spawns.map((q) => q.id).join(' ')}`); __wp.ui.travel(s); }, rest); return await strip(await play([], 0.6, [0.55])) + await events(); }
    if (word === 'touch') { const [x, y] = rest.split(/[\s,]+/).map(Number); return await strip(await tapAt(x, y)) + await events(); }
    if (word === 'slide') { const [x, y, u, v] = rest.split(/[\s,]+/).map(Number), ev = [[0.02, 3, 'down', x, y, 1]]; for (let k = 1; k <= 12; k++) ev.push([0.02 + k * 0.025, 3, 'move', x + (u - x) * k / 12, y + (v - y) * k / 12, 1]); return await strip(await play([...ev, [0.36, 3, 'up']], 1, [0.95])) + await events(); }
    if (word === 'press') {
      const q = await page.evaluate((want) => { const say = (e) => (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' '), all = [...document.querySelectorAll('button, [role=button], [role=tab], [role=switch], input, a')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility !== 'hidden'; }), low = want.toLowerCase(), e = all.find((e) => say(e).toLowerCase() === low) || all.find((e) => say(e).toLowerCase().includes(low)); if (!e) return { none: all.map(say).filter(Boolean).join(' | ') }; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y); return { x, y, w: Math.round(r.width), h: Math.round(r.height), hit: top === e || e.contains(top) }; }, rest);
      if (q.none !== undefined) return `no such button. There are: ${q.none}\n`; return `${q.hit ? '' : 'COVERED by something else! '}button of ${q.w} x ${q.h} at ${Math.round(q.x)} ${Math.round(q.y)}\n${await strip(await tapAt(q.x, q.y))}${await events()}`;
    }
    const [text, s = '2'] = line.split('|'), secs = Math.min(20, Number(s)), ev = moves(text, size), k = Math.max(1, Math.min(6, Math.round(secs / 0.5))), seen = await play(ev, secs, Array.from({ length: k }, (_, i) => secs * (i + 1) / k)); return await strip(seen) + await events();
  } finally { b.rest(); }
}
let queue = Promise.resolve();
createServer((q, a) => { let s = ''; q.on('data', (d) => { s += d; }); q.on('end', () => { queue = queue.then(async () => { let r; try { r = await act(s); } catch (e) { r = `problem: ${e.message.split('\n')[0]}\n`; } for (const e of b.errors.splice(0)) if (!/parallel_shader/.test(e)) r += `PAGE ${e}\n`; a.end(r); }); }); }).listen(Number(one('port', 7101)), '127.0.0.1', () => console.log('take a seat'));
