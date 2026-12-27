// Northreach, and the raids that come for it now and then.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Skater, STEP, emptyInput } from '../src/core/physics.js';
import { buildWorld } from '../src/world/index.js';
import { OCEAN, WATER_Y } from '../src/world/layout.js';
import { ISLES } from '../src/world/isle.js';
import { War, RAID, FRONT } from '../src/core/war.js';

const d = await buildWorld({}), w = d.world, I = ISLES.find((q) => q.id === 'north');
const bystander = (dx = 0, dz = 138) => ({ p: [FRONT.x + dx, 3.1, FRONT.z + dz], v: [0, 0, 0], mode: 'ground', _bail() { this.mode = 'bail'; } });
const run = (war, sk, secs, each = () => {}) => { const seen = []; for (let n = 0; n < secs * 60; n++) { war.update(1 / 60, sk); for (const e of war.drain()) seen.push(e); each(n / 60); } return seen; };
const none = (war) => ['ships', 'landers', 'tanks', 'ru', 'ua', 'missiles', 'drones', 'inter', 'quads', 'bombers', 'bombs', 'boats', 'fires'].every((k) => war[k].length === 0);

test('Northreach is far to the north of everything, and Port Sunflower can be skated', () => {
  for (const q of ISLES) if (q !== I) assert.ok(I.z + I.r < q.z - q.r - 500, `${q.id} is too near`);
  const spawn = d.spawns.find((q) => q.id === 'north'); assert.ok(spawn);
  const s = new Skater(w, { swims: true, bounds: OCEAN }), i = emptyInput(); s.reset([...spawn.p], spawn.yaw * Math.PI / 180, 6);
  for (let n = 0; n < 3 / STEP; n++) s.step(STEP, i);
  assert.ok(s.p[1] > 2, 'fell through the square'); assert.ok(Math.hypot(s.p[0] - spawn.p[0], s.p[2] - spawn.p[2]) > 8, 'did not roll');
});

test('there is nobody there until a raid, and no raid without somebody near', () => {
  const war = new War(w), away = { ...bystander(), p: [0, 0, 0] };
  run(war, away, 600); assert.ok(!war.active && none(war));
});

test('raids come now and then: an attack, a defence, and quiet again', () => {
  const war = new War(w), sk = bystander(), peak = {}; let began = [], ended = [], knocked = 0, landed = 0, shots = 0;
  const count = (k, list) => { peak[k] = Math.max(peak[k] || 0, list.length); };
  for (let n = 0; n < 700 * 60; n++) {
    war.update(1 / 60, sk); if (sk.mode === 'bail') sk.mode = 'ground';
    for (const e of war.drain()) { if (e.type === 'raid') began.push(n / 60); if (e.type === 'raidOver') { ended.push(n / 60); assert.ok(none(war), 'something was left behind'); } if (e.type === 'knockedOut') knocked++; if (e.type === 'shot') shots++; }
    if (war.active) { count('missiles', war.missiles); count('drones', war.drones); count('quads', war.quads.filter((q) => q.st !== 'wait')); count('boats', war.boats.filter((q) => q.st === 'run')); count('ru', war.ru); count('tanks', war.tanks); landed = Math.max(landed, war.tanks.filter((q) => q.z > FRONT.z - 240).length); }
  }
  assert.ok(Math.abs(began[0] - RAID.first) < 1, `first at ${began[0]}`); assert.ok(began.length >= 2 && ended.length >= 2);
  for (let k = 1; k < began.length; k++) assert.ok(began[k] - ended[k - 1] > RAID.again - 1, 'no quiet between raids');
  assert.ok(peak.missiles >= 8, `${peak.missiles} missiles at once`); assert.ok(peak.drones >= 14, `${peak.drones} attack drones`); assert.ok(peak.quads >= 20, `${peak.quads} defending drones`); assert.ok(peak.boats >= 2);
  assert.ok(peak.ru >= 16 && peak.tanks >= 4, 'not much of a landing'); assert.ok(landed >= 2, 'no tank ever got up the beach'); assert.ok(knocked >= 4, `${knocked} tanks knocked out`); assert.ok(shots > 200);
});

test('switching raids off ends one, but asking for one still works', () => {
  const war = new War(w), sk = bystander(); run(war, sk, RAID.first + 2); assert.ok(war.active);
  war.on = false; run(war, sk, 1); assert.ok(!war.active && none(war));
  run(war, sk, 400); assert.ok(!war.active);
  war.call(); run(war, sk, 3); assert.ok(war.active);
});

test('what goes off near a skater knocks them over, once, and soldiers run rather than fall', () => {
  const war = new War(w), sk = bystander(); war.call(); war.grace = 0;
  war._blast(sk.p[0] + 2, sk.p[1], sk.p[2], 3, sk); assert.equal(sk.mode, 'bail'); assert.ok(sk.v[1] > 4);
  sk.mode = 'ground'; war._blast(sk.p[0] + 2, sk.p[1], sk.p[2], 3, sk); assert.equal(sk.mode, 'ground', 'knocked over again straight away');
  run(war, sk, 50); const man = war.ru.find((m) => m.st !== 'gone'); assert.ok(man);
  war._blast(man.x, man.y, man.z, 3, bystander(500)); war._blast(man.x, man.y, man.z, 3, bystander(500)); assert.equal(man.st, 'flee');
});

test('craft come in from the sea and stop at the beach', () => {
  const war = new War(w), sk = bystander(); war.call(); run(war, sk, 34);
  assert.equal(war.landers.length, 3); for (const c of war.landers) { assert.ok(Math.abs(c.z - c.stop) < 1, `stopped short at ${c.z - c.stop}`); const h = {}; assert.ok(w.raycast(c.x, 40, c.z + 16, 0, -1, 0, 60, h) && h.y > WATER_Y - 0.5, 'nowhere to step off'); }
});
