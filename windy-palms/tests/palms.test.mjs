// The game of P-A-L-M-S: turns, letters, the clock, and that every call is something the game can really make.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Palms, CALLS, RIVALS, WORD, answers, called, knownCall } from '../src/palms.js';

const land = (tricks = [], more = {}) => ({ type: 'land', tricks: tricks.map((id) => ({ id, name: id })), grabs: [], spin: 0, ...more });
function table(dice = 0) {
  const said = [], g = { records: {}, view: {}, ui: { event: (e) => said.push(e) }, audio: { event() {} }, fx: { party() {} }, save() {} };
  return { g, said, P: new Palms(g, () => dice) };
}

test('every call can be answered by something the game produces, and every local has their lines', () => {
  for (const c of CALLS) assert.ok(knownCall(c.id), c.id);
  for (const r of RIVALS) for (const k of ['who', 'hello', 'call', 'yes', 'no', 'win', 'lose']) assert.ok(r[k], `${r.id} ${k}`);
  assert.ok(answers('spin360', land([], { spin: -360 })) && !answers('spin360', land([], { spin: 180 })) && answers('spin180', land([], { spin: 180 })));
  assert.ok(answers('grab', land([], { grabs: [{ name: 'Melon' }] })) && answers('grind', { type: 'grindOn', name: '50-50' }) && answers('manual', { type: 'manualOff', time: 1.2 }) && !answers('manual', { type: 'manualOff', time: 0.3 }));
  assert.ok(answers('tre', land(['ollie', 'tre'])) && !answers('tre', land(['kickflip'])));
  assert.equal(called(land(['ollie'])), null); assert.equal(called(land(['ollie', 'kickflip', 'tre'])).id, 'tre'); assert.equal(called(land([], { spin: 180 })).id, 'spin180');
});

test('land the call, set your own, and a local who misses takes a letter', () => {
  const { P, said } = table(0.999); P.start('dot'); assert.equal(P.on.turn, 'you-copy'); assert.equal(P.status().who, 'Dot');
  P.event(land([P.on.call.id === 'grab' ? 'x' : P.on.call.id], { grabs: [{ name: 'Indy' }], spin: 360 })); if (P.on.turn === 'you-copy') P.event({ type: 'grindOn', name: '50-50' }); if (P.on.turn === 'you-copy') P.event({ type: 'manualOff', time: 2 });
  assert.equal(P.on.turn, 'you-set');
  P.event(land(['kickflip'])); assert.equal(P.on.turn, 'think'); P.step(3);                       // dice high: they miss
  assert.equal(P.on.them, 1); assert.equal(P.on.turn, 'you-set'); assert.equal(P.status().them, 'P');
  assert.ok(said.some((e) => e.type === 'talk'));
});

test('two bails or running out of time cost you a letter, and five letters end it', () => {
  const { P, g } = table(0); P.start('pete');
  P.event({ type: 'bail' }); assert.equal(P.on.you, 0); assert.equal(P.on.tries, 1); P.event({ type: 'bail' }); assert.equal(P.on.you, 1);
  for (let i = 1; i < WORD.length; i++) { assert.equal(P.on.turn, 'you-copy'); P.step(30); }
  assert.equal(P.on, null); assert.deepEqual(P.last, { who: 'pete', won: false }); assert.equal(g.records.palms || 0, 0);
});

test('beating them is remembered', () => {
  const { P, g } = table(0.999); P.start('frank');
  for (let i = 0; i < 40 && P.on; i++) {
    if (P.on.turn === 'you-copy') { const id = P.on.call.id; P.event(id === 'grind' ? { type: 'grindOn', name: '50-50' } : id === 'manual' ? { type: 'manualOff', time: 2 } : land([id], { grabs: id === 'grab' ? [{ name: 'Indy' }] : [], spin: id.startsWith('spin') ? 360 : 0 })); }
    else if (P.on.turn === 'you-set') P.event(land(['heelflip']));
    else P.step(5);
  }
  assert.equal(P.on, null); assert.deepEqual(P.last, { who: 'frank', won: true }); assert.equal(g.records.palms, 1);
});

test('walking away ends it quietly', () => { const { P } = table(); P.start(); assert.ok(P.status()); assert.equal(P.stop(), true); assert.equal(P.status(), null); assert.equal(P.stop(), false); });
