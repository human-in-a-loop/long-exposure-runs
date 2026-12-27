// The passport: everything collectable has its own stamp, and what the player is doing gets stamped once.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/packs/index.js';
import { Passport, catalogue, rankOf, RANKS, FEATS } from '../src/passport.js';

test('each page has its own stamps, all named', () => {
  for (const page of catalogue()) {
    const ids = page.items.map(([id]) => id);
    assert.equal(new Set(ids).size, ids.length, `${page.kind} has a repeat: ${ids}`);
    for (const [id, name] of page.items) assert.ok(id && typeof name === 'string' && name.length > 1, `${page.kind}:${id}`);
  }
});

test('a stamp counts once, and ranks climb', () => {
  const records = {}, p = new Passport(records);
  assert.equal(p.stamp('place', 'mesa'), true); assert.equal(p.stamp('place', 'mesa'), false);
  assert.equal(p.pages().got, 1); assert.equal(records.stamps['place:mesa'], 1);
  assert.equal(rankOf(0, 100), RANKS[0][1]); assert.equal(rankOf(100, 100), RANKS.at(-1)[1]);
  const book = p.pages(); assert.ok(book.next[0] > book.got && book.next[0] <= book.total);
});

test('looking at the game stamps what is going on', () => {
  const p = new Passport({}), g = { view: { p: [0, -60, 0], speed: 2, mount: 'b1', kind: 'boat', hull: 'yacht', dive: 0 }, records: {}, zoneWas: { id: 'ember' }, chaos: { now: [{ id: 'meteors' }] }, whales: { list: [] },
    weather: { k: 1, kind: 'rain', bow: 0, arc: { visible: false }, snow: 0, air: 'frost', moving: false, base: { night: 0, az: 248, el: 24 } } };
  const got = p.look(g).map((s) => `${s.kind}:${s.id}`).sort();
  assert.deepEqual(got, ['feat:deep', 'place:ember', 'ride:yacht', 'sky:rain', 'trouble:meteors']);
  assert.deepEqual(p.look(g), [], 'nothing new the second time');
});

test('feats can be checked without blowing up on a bare game', () => {
  for (const f of FEATS) assert.equal(typeof !!f.test({ p: [0, 0, 0], speed: 0 }, { records: {} }), 'boolean');
});
