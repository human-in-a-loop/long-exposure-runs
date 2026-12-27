// The whole game, booted without a screen: its own frame loop, everything a player can do in any state, and what is remembered.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ready, boot, run, frame, store, on } from '../tools/stage.mjs';
import { masher } from '../tools/bot.mjs';
import { rng } from '../src/core/math.js';
import { LOOKS } from '../src/skater/index.js';

const skip = ready ? false : 'needs Node 22.15 or newer', push = (inp) => { inp.drive = 1; };
let g; if (ready) g = await boot({ parts: ['terrain', 'city', 'parks/chrome', 'parks/lowend'] });

test('the frame loop moves, draws and listens', { skip }, () => {
  assert.equal(g.state, 'title'); run(g, 0.5); assert.ok(g.r.frames > 20, 'the title is drawn'); g.start(); const p = [...g.view.p], n = g.r.frames; run(g, 4, push);
  assert.ok(Math.hypot(g.view.p[0] - p[0], g.view.p[2] - p[2]) > 12, 'four seconds of pushing lead nowhere'); assert.equal(g.r.frames - n, 240); assert.ok(g.ui.log.some((e) => e.type === 'push')); assert.equal(g.audio.ctx.state, 'running');
});

test('anything, at any moment, without an error or anything left behind', { skip }, () => {
  const r = rng(5), pick = (l) => l[Math.floor(r.range(0, l.length - 1e-6))]; let t = 0, plan = masher(5); g.set('tips', false); g.start(); g.clearDrops(); run(g, 2, push);
  g.ui.plan = (i, v, dt) => { t += dt; i.flick = null; if (v.mode === 'foot') { i.padOn = false; const a = Math.sin(t * 0.7) * 2; i.mx = Math.sin(a); i.my = Math.cos(a); i.lift = Math.max(-1, Math.min(1, 0.3 + Math.sin(t * 0.4) * 1.5)); if (r.chance(0.01)) i.jump = true; if (r.chance(0.004)) i.hop = true; if (r.chance(0.03)) i.ride = true; return; } const was = i.padOn; plan(t, g.sk, i); i.padT = i.padOn ? (was ? i.padT + dt : dt) : 0; if (r.chance(0.002)) i.hop = true; if (r.chance(0.02)) g.ui.up = true; };
  // (a trouble's models are made the first time it happens and kept for the next: they are not left-overs. Nor is an
  // island the player happens to have ended up beside, so places are unloaded before counting: that also checks they go cleanly)
  const count = () => (g.walk.clear(), g.places.clear(), { scene: g.r.scene.children.length - (g.packs?.herds.size || 0), actors: g.r.actors.children.length, chunks: g.r.chunks.length, extra: g.world.extra.length, edges: g.world.edges.length, listeners: [...Object.values(on.window), ...Object.values(on.document)].flat().length });
  const acts = {
    travel: () => g.place({ spawn: pick(g.spawns).id }), flag: () => g.setMarker(), back: () => g.place({ marker: true }), dare: () => g.toDare(pick(g.goals.all).id), ramp: () => g.drop(pick(g.drops).id), clear: () => g.clearDrops(), tray: () => { g.slow = g.slow < 1 ? 1 : 0.12; }, pause: () => (g.state === 'pause' ? g.resume() : g.pause()),
    replay: () => (g.state === 'replay' ? g.stopReplay() : g.startReplay()), slide: () => g.replaySet({ t: r.range(-1, 14) }), play: () => g.replaySet({ playing: r.chance(0.6) }), speed: () => g.replaySet({ speed: pick([1, 0.5, 0.25]) }), cam: () => g.replaySet({ cam: pick(g.replayCams).id }),
    drake: () => g.toDrake(), walk: () => g.toWalk(r.range(0, 20)), horse: () => g.toHorse(), car: () => g.toRide('car'), heli: () => g.toRide('heli'), roof: () => g.toRoof(), leap: () => { g.toRoof(); if (g.sk.foot) { g.sk.reset([...g.sk.p], r.range(-3, 3), 7); g.sk.p[1] += 3; } }, whales: () => g.rainWhales(), weather: () => g.set('whales', !g.settings.whales), swim: () => g.toWater(), river: () => g.place({ p: [r.range(-280, 170), -4.4, 24], yaw: Math.PI, speed: 9 }), top: () => g.set('top', pick(['holiday', 'own'])), look: () => g.set('look', pick(LOOKS).id), goofy: () => g.set('goofy', !g.settings.goofy), time: () => g.set('time', pick(Object.keys(g.times))), quality: () => g.set('quality', pick(['auto', 'high', 'low'])), traffic: () => g.set('traffic', !g.settings.traffic), others: () => g.set('locals', !g.settings.locals), assist: () => g.set('assist', !g.settings.assist), music: () => g.set('music', r.range(0, 1)), station: () => g.set('station', Math.floor(r.range(0, 3))),
    turn: () => { [globalThis.innerWidth, globalThis.innerHeight] = pick([[844, 390], [390, 844], [667, 375]]); for (const f of on.window.resize) f(); }, away: () => { for (const h of [true, false]) { document.hidden = h; for (const f of on.document.visibilitychange) f(); } }, slam: () => { if (g.sk.mode === 'ground') g.sk._bail('trick', 6); }, wipe: () => { if (r.chance(0.1)) g.resetRecords(); },
  };
  const names = Object.keys(acts), before = count(), last = [], bad = (o) => Object.entries(o).find(([, v]) => (typeof v === 'number' && !Number.isFinite(v)) || (Array.isArray(v) && v.some((q) => typeof q === 'number' && !Number.isFinite(q))))?.[0]; let ms = g.last || 1000, down = 0;
  for (let i = 0; i < 700; i++) {
    const a = pick(names); last.push(a); const where = () => `${last.slice(-6).join(', ')}; ${g.state}, ${g.sk.mode}`; try { acts[a](); } catch (e) { throw new Error(`${where()}: ${e.stack}`); } if (r.chance(0.04)) plan = masher(Math.floor(r.range(0, 1e6)), { calm: r.range(0.1, 0.8) });
    for (let n = Math.floor(r.range(1, 34)); n > 0; n--) { try { frame(g, ms += r.chance(0.02) ? 300 : 16.7); } catch (e) { throw new Error(`${where()}: ${e.stack}`); } const w = bad(g.state === 'replay' ? g.rec.view : g.view) || bad(g.records); assert.ok(!w, `${w} is not a number after ${where()}`); down = g.state === 'play' && g.slow === 1 && g.sk.mode === 'bail' ? down + 1 : 0; assert.ok(down < 60 * 14, `still lying there after ${where()}`); }
  }
  if (g.state === 'replay') g.stopReplay(); if (g.state === 'pause') g.resume(); g.clearDrops(); g.set('chaos', false); g.slow = 1; run(g, 3, push); assert.deepEqual(count(), before); g.set('chaos', true);
});

test('what was reached is still there after a reload', { skip }, async () => {
  Object.assign(g.settings, { swap: true, tips: false }); g.records.best = 4321; g.records.dares.pier = 1; g.save(); g = await boot(); assert.equal(g.records.best, 4321); assert.equal(g.settings.swap, true); assert.ok(g.dares.find((d) => d.id === 'pier').done);
});

test('the copy kept with the page is read before anything is written, and the better of both survives', { skip }, async () => {
  const sets = [], save = (goofy) => JSON.stringify({ settings: { goofy }, records: { best: 9000, gaps: { 'Over Halsted': 2 }, dares: { loop: 1 } } }), kept = { save: save(true) }, snap = (fromCache) => ({ exists: !fromCache, metadata: { fromCache }, data: () => kept }); let answer = null;
  const doc = { onSnapshot(ok) { ok(snap(true)); answer = () => ok(snap(false)); return () => {}; }, set: async (o) => { sets.push(JSON.parse(o.save)); } }; globalThis.claude = { use: async (k) => (k === 'db' ? { doc: (path) => { assert.equal(path, 'data/users/me/windy-palms'); return doc; } } : { id: async () => 'me' }) };
  try {
    g = await boot(); assert.equal(g.records.best, 4321, 'nothing usable has arrived yet'); const own = g.settings.goofy; kept.save = save(!own); g.save(); await new Promise((r) => setTimeout(r, 30)); assert.equal(sets.length, 0, 'wrote before it had read'); answer(); await new Promise((r) => setTimeout(r, 30));
    assert.equal(g.records.best, 9000); assert.ok(g.records.dares.pier && g.records.dares.loop); assert.equal(g.records.gaps['Over Halsted'], 2); assert.equal(g.settings.goofy, own, 'this browser had its own settings'); g.save(); await new Promise((r) => setTimeout(r, 30)); assert.equal(sets.at(-1).records.best, 9000); assert.ok(sets.at(-1).records.dares.pier);
  } finally { delete globalThis.claude; }
});

test.after(() => { store.clear(); setTimeout(() => process.exit(process.exitCode || 0), 50).unref(); });

test('one button puts you aboard in the middle of the Drake, pointed the right way', { skip }, () => {
  g.settings.weather = true; g.start(); assert.ok(g.toDrake()); assert.equal(g.sk.foot?.horse?.id, 'mortgage'); run(g, 8);
  assert.equal(g.sk.foot?.horse?.id, 'mortgage', 'thrown off while pointing into it'); assert.ok(g.weather.wild > 0.9, `${g.weather.wild}`); assert.ok(g.toDrake(), 'pressing it again is fine');
});

test('out on the Long Walk nothing goes wrong, and ashore it still does', { skip }, () => {
  if (g.state === 'pause') g.resume(); Object.assign(g.settings, { weather: true, chaos: true, whales: true, tsunami: true, sharks: true, tips: false }); g.start();
  // everything already under way when somebody gets there is called off
  g.place({ spawn: g.spawns[0].id }); run(g, 1); assert.ok(g.causeChaos('bubbles')); g.weather.call('storm'); g.weather.k = 1; assert.ok(g.callTsunami()); g.rainWhales(); run(g, 1);
  assert.ok(g.chaos.has('bubbles') && g.tsunami.active && g.whales.queue + g.whales.list.length > 0, 'the trouble never started ashore');
  g.toWalk(5); run(g, 4); assert.ok(g.peace);
  assert.equal(g.chaos.now.length, 0, 'bubbles followed'); assert.equal(g.tsunami.active, false, 'the wave followed'); assert.equal(g.whales.queue, 0); assert.ok(!g.whales.list.some((f) => Math.hypot(f.x - g.sk.p[0], f.z - g.sk.p[2]) < 200), 'a whale came too');
  assert.equal(g.weather.kind, 'clear', 'still storming'); assert.equal(g.weather.k, 0);
  // and nothing new starts, asked for or not
  g.ui.log.length = 0; assert.equal(g.causeChaos('bubbles'), false); assert.equal(g.causeChaos(), false); assert.equal(g.callTsunami(), false); g.rainWhales(); assert.equal(g.weather.call('storm'), false); assert.equal(g.weather.call('rain'), false);
  assert.ok(g.ui.log.some((e) => e.type === 'note' && /peace/.test(e.text)), 'nothing said why');
  for (let i = 0; i < 4; i++) assert.ok(['mist', 'clear'].includes(g.weather.next()));
  g.weather.call('clear'); Object.assign(g.chaos, { wait: 0 }); Object.assign(g.whales, { wait: 0 }); Object.assign(g.tsunami, { wait: 0 }); g.weather.left = 0; g.hunters.wild = 0; run(g, 6);
  assert.equal(g.chaos.now.length, 0); assert.equal(g.tsunami.active, false); assert.equal(g.whales.queue + g.whales.list.length, 0); assert.ok(!['storm', 'rain'].includes(g.weather.kind));
  // over the side among the creatures: nothing picks a fight, however long you stay in
  const x = g.sk.p[0], before = g.records.stamps?.trouble?.predator; g.place({ p: [x, -12, g.sk.p[2] + 40], yaw: 0, foot: true }); g.hunters.wild = 0; g.hunters.told = -99; g.ui.log.length = 0; run(g, 12);
  assert.ok(g.peace); assert.ok(!g.ui.log.some((e) => ['stalked', 'chomp', 'frenzy', 'quake', 'gust', 'scald', 'zap'].includes(e.type)), JSON.stringify(g.ui.log.map((e) => e.type).slice(0, 20))); assert.equal(g.hunters.hearts, 3); assert.equal(g.records.stamps?.trouble?.predator, before);
  // back ashore the town is as lively as ever
  g.place({ spawn: g.spawns[0].id }); run(g, 1); assert.ok(!g.peace); assert.ok(g.causeChaos('bubbles')); assert.ok(g.tsunami.active || g.callTsunami()); assert.ok(g.weather.call('storm')); g.chaos.stop(g.sk); g.tsunami.calm(); g.weather.call('clear'); g.whales.hush(g.sk.p);
});
