// The other skaters: do their written-down runs still work in today's city, and do they behave around you?
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorld } from '../src/world/index.js';
import { LINES } from '../src/world/lines.js';
import { Rider } from '../src/core/rider.js';
import { Locals } from '../src/locals.js';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';
import { BOUNDS } from '../src/world/layout.js';
import { shaken } from '../tools/lines.mjs';

const d = await buildWorld({ strict: true }), HELP = 'the city or the physics changed: run  node tools/lines.mjs  again';
test('every run still ends on its feet, whoever rides it', () => {
  const bad = []; for (const l of LINES) { if (shaken(d.world, l, [[0, 0, 0], [1e-9, -1e-9, 1e-9], [3e-4, -3e-4, 1e-5]]) < 1) bad.push(l.at); } assert.deepEqual(bad, [], HELP);
  const R = new Rider(d.world, { bounds: BOUNDS, goofy: true }); for (const l of LINES) { R.start(l); let fell = ''; for (let i = 0; i < 120 * 28 && !R.done && !fell; i++) { R.step(); for (const e of R.sk.drain()) if (e.type === 'bail' || e.type === 'splash') fell = `${l.at} ${e.why} ${R.seconds.toFixed(1)} s`; } assert.equal(fell, '', HELP); }
});
test('there is something to watch nearly everywhere, and it is small', () => {
  const at = new Set(LINES.map((l) => l.at)), none = d.spawns.filter((s) => !s.isle && !at.has(s.id)).map((s) => s.id); assert.ok(none.length <= 2, `no run from ${none}`); assert.ok(JSON.stringify(LINES).length < 70e3);
  for (const l of LINES) assert.ok(d.spawns.some((s) => s.id === l.at && Math.hypot(s.p[0] - l.p[0], s.p[2] - l.p[2]) < 6), `${l.at} is not where it was: ${HELP}`);
});

const stage = () => ({ scene: { add() {} }, particles: { burst() {} } }), camera = () => ({ position: { x: 0, y: 0, z: 0 }, matrixWorld: { elements: new Float64Array(16) } });
/** Behind the skater, looking the way they go. */
const look = (cam, v) => { const l = Math.hypot(v.f[0], v.f[2]) || 1, x = v.f[0] / l, z = v.f[2] / l, e = cam.matrixWorld.elements; cam.position.x = v.p[0] - x * 4; cam.position.y = v.p[1] + 2; cam.position.z = v.p[2] - z * 4; e[8] = -x; e[9] = 0; e[10] = -z; };
test('nobody pops up before your eyes, nobody meets themselves, and they do not chatter', () => {
  const L = new Locals(stage(), d, { look: 'dot' }), cam = camera(), sk = new Skater(d.world, { bounds: BOUNDS }), inp = emptyInput(), v = sk.snapshot({}); let talk = 0, rides = 0, arrived = 0; L.onEvent = (m) => { if (m.type === 'talk') { talk++; assert.ok(m.who && m.text.length < 60 && !/[\u2013\u2014]/.test(m.text)); } };
  for (let i = 0; i < 60 * 150; i++) {
    if (i % 1500 === 0) { const s = d.spawns[(i / 1500 * 3) % d.spawns.length]; sk.reset([...s.p], s.yaw * Math.PI / 180, 0); arrived = i; } inp.drive = 1; inp.steer = Math.sin(i / 70) * 0.5; const was = L.list.map((l) => l.state);
    for (let k = 0; k < 2; k++) { sk.step(STEP, inp); sk.drain(); if (sk.mode === 'bail' && sk.bailT > 1) sk.respawn('here'); L.step(sk); } sk.snapshot(v); look(cam, v); L.update(1 / 60, 0.5, v, cam);
    L.list.forEach((l, j) => { if (was[j] === 'gone' && l.state !== 'gone') { rides++; if (i - arrived > 30) assert.ok(!L._seen(l.sk.p, cam) || Math.hypot(l.sk.p[0] - v.p[0], l.sk.p[2] - v.p[2]) > 68, `${l.look.id} appeared in view`); } assert.ok(l.sk.p.every(Number.isFinite)); assert.notEqual(l.look.id, 'dot'); });
  }
  assert.ok(rides > 12, `${rides} rides`); assert.ok(talk < 11, `${talk} remarks in 150 s`); L.me(L.list[1].look.id); assert.ok(L.list.every((l) => l.look.id !== L.mine)); assert.equal(new Set(L.list.map((l) => l.look.id)).size, 3);
});
test('run into one and they go down, get up again and are never stuck', () => {
  const L = new Locals(stage(), d, { look: 'marz' }), cam = camera(), sk = new Skater(d.world, { bounds: BOUNDS }), v = sk.snapshot({}), s = d.spawns[0]; sk.reset([...s.p], s.yaw * Math.PI / 180, 0); sk.snapshot(v); look(cam, v); const said = []; L.onEvent = (m) => said.push(m.what || m.type); L.update(1 / 60, 0, v, cam);
  const l = L.list.find((q) => q.state === 'wait'); assert.ok(l, 'somebody waits at the first start'); const a = Math.atan2(l.sk.p[0] - sk.p[0], l.sk.p[2] - sk.p[2]); sk.reset([l.sk.p[0] - Math.sin(a) * 2, l.sk.p[1], l.sk.p[2] - Math.cos(a) * 2], a, 6);
  let down = -1, up = -1; for (let i = 0; i < 120 * 12 && up < 0; i++) { if (down < 0) sk.step(STEP, emptyInput()); L.step(sk); if (i % 2) { sk.snapshot(v); L.update(1 / 60, 0.5, v, cam); } if (l.state === 'down' && down < 0) down = i; if (down >= 0 && l.state !== 'down') up = i; }
  assert.ok(down >= 0, 'fell'); assert.ok(up > down && (up - down) / 120 < 8, `up after ${(up - down) / 120} s`); assert.ok(said.includes('bail') && said.includes('talk')); assert.notEqual(sk.mode, 'bail');
});
