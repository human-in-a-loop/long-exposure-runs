// Companions: you make friends by standing near one, it comes with you, and you can leave it where you met it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from '../tools/bot.mjs';
import { MAT } from '../src/world/materials.js';
import { Pets } from '../src/pets.js';

const DT = 1 / 60;
function game(secrets = []) {
  const { w } = makeWorld((b) => b.quad([-400, 0, 400], [400, 0, 400], [400, 0, -400], [-400, 0, -400], { mat: MAT.CONCRETE }));
  const events = [], sounds = [];
  return { world: w, sk: { speed: 0 }, settings: { pet: '' }, saved: 0, save() { this.saved++; }, records: { secrets: {} }, events, sounds,
    spawns: [{ id: 'chrome', p: [0, 0, 0], yaw: 0 }, { id: 'pier', p: [100, 0, 0], yaw: 90 }], places: { secrets: () => secrets },
    ui: { event: (e) => events.push(e) }, audio: { life: (e) => { assert.ok(e.p.every(Number.isFinite), `${e.type} from nowhere`); sounds.push(e.type); } } };
}
const view = (p, extra = {}) => ({ p, f: [0, 0, 1], mount: null, swim: 0, dive: 0, ...extra });
const run = (P, G, secs, at, extra) => { let p = at; for (let i = 0; i < secs / DT; i++) { const q = typeof at === 'function' ? at(i * DT) : at; G.sk.speed = Math.hypot(q[0] - p[0], q[2] - p[2]) / DT; p = q; P.update(DT, view(q, extra)); } };
const dog = (G) => new Pets(G, null);

test('every pet with a known home is waiting, and standing by the dog makes friends with it', () => {
  const G = game(), P = dog(G), B = P.homes.find((q) => q.id === 'biscuit');
  assert.ok(B && P.homes.some((q) => q.id === 'mango') && P.homes.some((q) => q.id === 'inky')); assert.equal(P.pet, null);
  run(P, G, 0.3, [B.home[0] + 1, 0, B.home[2]]); assert.equal(P.pet, null, 'too quick');
  run(P, G, 0.6, [B.home[0] + 1, 0, B.home[2]]); assert.equal(P.pet?.id, 'biscuit'); assert.equal(G.settings.pet, 'biscuit'); assert.ok(G.saved && G.sounds.includes('woof'));
  assert.ok(G.events.some((e) => e.type === 'note' && /Biscuit/.test(e.text)));
});

test('it follows you about and keeps up, and comes to you after a jump across the map', () => {
  const G = game(), P = dog(G), B = P.homes[0]; run(P, G, 1, [B.home[0] + 1, 0, B.home[2]]);
  const x0 = B.home[0] + 1, z0 = B.home[2]; run(P, G, 6, (t) => [x0 + t * 4, 0, z0]);
  const p = [x0 + 24, 0, z0]; assert.ok(Math.hypot(P.me.p[0] - p[0], P.me.p[2] - p[2]) < 4, `${P.me.p}`); assert.ok(P.me.p[0] < p[0], 'behind you');
  assert.ok(Math.abs(P.me.p[1]) < 0.3);
  run(P, G, 0.2, [-200, 0, -200]); assert.ok(Math.hypot(P.me.p[0] + 200, P.me.p[2] + 200) < 3, 'teleported after you');
});

test('standing still where you met it leaves it there, but only after you have been away', () => {
  const G = game(), P = dog(G), B = P.homes[0], at = [B.home[0] + 1, 0, B.home[2]];
  run(P, G, 6, at); assert.equal(P.pet?.id, 'biscuit', 'not sent home just after making friends');
  run(P, G, 3, (t) => [at[0] + t * 4, 0, at[2]]); run(P, G, 3, (t) => [at[0] + 12 - t * 4, 0, at[2]]);
  run(P, G, 4, at); assert.equal(P.pet, null); assert.equal(G.settings.pet, '');
  run(P, G, 2, at); assert.equal(P.pet, null, 'and not straight back again');
});

test('meeting another pet swaps them over', () => {
  const G = game(), P = dog(G), B = P.homes[0], M = P.homes.find((q) => q.id === 'mango');
  run(P, G, 1, [B.home[0], 0, B.home[2]]); run(P, G, 1, [50, 0, 0]); run(P, G, 1.2, [M.home[0] + 1, 0, M.home[2]]);
  assert.equal(P.pet?.id, 'mango');
  run(P, G, 2, [M.home[0] + 30, 0, M.home[2]]); assert.ok(P.me.p[1] > 1, 'the parrot flies');
});

test('the dog noses out an unfound golden doughnut and leads the way', () => {
  const secrets = [{ id: 's', p: [40, 1, 40] }], G = game(secrets), P = dog(G), B = P.homes[0];
  run(P, G, 1, [B.home[0], 0, B.home[2]]); G.sounds.length = 0;
  const p = [20, 0, 20]; run(P, G, 6, p);
  assert.ok(G.sounds.includes('woof'), 'no bark'); assert.ok(G.events.some((e) => /smell/.test(e.text || '')));
  assert.ok(P.me.p[0] > p[0] + 1 && P.me.p[2] > p[2] + 1, `not towards it: ${P.me.p}`);
  G.records.secrets.s = 1; G.sounds.length = 0; run(P, G, 6, p); assert.ok(!G.sounds.includes('woof'), 'still barking at a found one');
});

test('in the sea the dog paddles on top and the penguin dives with you', () => {
  const G = game(), P = dog(G), B = P.homes[0]; run(P, G, 1, [B.home[0], 0, B.home[2]]);
  run(P, G, 3, [60, -7.2, 60], { swim: 1 }); assert.ok(P.me.p[1] > -6.6 && P.me.p[1] < -5.8, `${P.me.p[1]}`); assert.ok(!P.me.air);
  G.settings.pet = 'inky'; run(P, G, 3, (t) => [70, -20 - t, 70], { swim: 1, dive: 1 }); assert.ok(P.me.p[1] < -18, 'Inky dives');
});
