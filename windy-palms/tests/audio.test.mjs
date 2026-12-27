// Sound checks that need no speaker: the drawn samples, the written tunes, and the mixing desk on a pretend audio context.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SR, hz } from '../src/audio/dsp.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { DRUMS, NOTES, keyNames, keyAt } from '../src/audio/instruments.js';
import { STATIONS as TUNES } from '../src/audio/stations.js';
import { beat, line, prog, chord } from '../src/audio/music.js';
import { AudioEngine } from '../src/audio/engine.js';
import { STATIONS } from '../src/audio/index.js';

const wave = (o) => ({ x: o.x || o, rate: o.rate || SR }), isLoop = (n) => /^(roll|grind(?!On)|slide|hiss|surf|crickets|city|engine|rotor|train|vinyl)/.test(n);

test('every drawn sound is clean: finite, not clipped, centred, no click at the ends or at the loop point', () => {
  let bytes = 0;
  for (const [name, fn] of Object.entries({ ...SOUNDS, ...DRUMS, ...NOTES })) {
    const { x } = wave(fn()); let pk = 0, dc = 0, sq = 0, step = 0; for (let i = 0; i < x.length; i++) { const v = x[i]; assert.ok(Number.isFinite(v), `${name} is not finite at ${i}`); pk = Math.max(pk, Math.abs(v)); dc += v; sq += v * v; if (i) step = Math.max(step, Math.abs(v - x[i - 1])); }
    bytes += x.length * 4; assert.ok(pk <= 1 && pk > 0.3, `${name} peak ${pk}`); assert.ok(Math.abs(dc / x.length) < 0.01, `${name} dc ${dc / x.length}`); assert.ok(Math.sqrt(sq / x.length) > 0.02, `${name} is nearly silent`);
    if (isLoop(name)) assert.ok(Math.abs(x[0] - x[x.length - 1]) <= step * 1.05, `${name} jumps at the loop`); else { assert.ok(Math.abs(x[0]) < 0.01, `${name} starts with a click`); assert.ok(Math.abs(x[x.length - 1]) < 0.01, `${name} ends with a click`); }
  }
  assert.ok(bytes < 30e6, `samples take ${(bytes / 1e6).toFixed(1)} MB`);
});

test('keyboards play in tune', () => {
  for (const inst of ['tines', 'organ', 'pad', 'vox', 'vibes', 'clav']) for (const midi of [55, 66, 77]) {
    const [n, r] = keyAt(inst, midi); assert.ok(keyNames(inst).includes(n)); const { x, rate } = wave(NOTES[n]()), f0 = hz(midi) / r, from = Math.round(rate * 0.15), N = Math.round(rate * 0.35);
    const at = (f) => { let a = 0, b = 0; for (let i = 0; i < N; i++) { const w = 2 * Math.PI * f * i / rate, h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N); a += x[from + i] * h * Math.cos(w); b += x[from + i] * h * Math.sin(w); } return Math.hypot(a, b); };
    const near = Math.max(at(f0 * 0.994), at(f0), at(f0 * 1.006)); assert.ok(near > 2 * at(f0 * 1.06) && near > 2 * at(f0 / 1.06), `${inst} ${midi} is off pitch`);
  }
});

test('every tune is complete and long enough', () => {
  assert.equal(TUNES.length, 3); assert.equal(STATIONS.length, 4); const names = new Set();
  for (const st of TUNES) {
    let total = 0; assert.ok(st.songs.length >= 4);
    for (const g of st.songs) {
      assert.ok(!names.has(g.name)); names.add(g.name); assert.ok(!/[\u2013\u2014]/.test(g.name + st.name + st.tag)); const secs = g.form.reduce((a, f) => a + f.n, 0) * 240 / g.bpm; total += secs; assert.ok(secs > 120, `${g.name} lasts ${secs}`); assert.ok(g.form.length >= 7);
      for (const f of g.form) { for (const [k, table] of [['p', 'prog'], ['b', 'bass'], ['k', 'comp'], ['m', 'tops'], ['l', 'leads'], ['g', 'riffs'], ['fill', 'fills']]) if (f[k]) assert.ok(g[table]?.[f[k]], `${g.name}: ${table}.${f[k]}`); for (const d of (f.d || '').split(' ').filter(Boolean)) assert.ok(g.drums[d], `${g.name}: drums.${d}`); }
      for (const p of Object.values(g.prog)) prog(p); for (const t of ['bass', 'tops', 'leads']) for (const l of Object.values(g[t] || {})) assert.equal(line(l).len % 16, 0);
      for (const t of ['comp', 'riffs']) for (const b of Object.values(g[t] || {})) assert.equal(beat(b).len % 16, 0); for (const d of [...Object.values(g.drums), ...Object.values(g.fills)]) for (const ln in d) { assert.ok(st.sound.kit[ln], `${g.name}: no drum ${ln}`); assert.equal(beat(d[ln]).len % 8, 0); }
    }
    assert.ok(total > 600, `${st.name} repeats after ${total} s`);
  }
  assert.deepEqual(chord('Bbm9').iv, [0, 3, 7, 10, 14]);
});

// ---------------------------------------------------------------- a pretend audio context that checks every number it is given
class Param {
  constructor(c, v) { this.c = c; this.value = v; this.n = 0; }
  _ok(v, t) { assert.ok(Number.isFinite(v), 'bad value'); assert.ok(Number.isFinite(t) && t >= 0, 'bad time'); this.n++; }
  setValueAtTime(v, t) { this._ok(v, t); this.value = v; } setTargetAtTime(v, t, k) { this._ok(v, t); assert.ok(k > 0); this.value = v; } exponentialRampToValueAtTime(v, t) { this._ok(v, t); assert.ok(v > 0); this.value = v; } linearRampToValueAtTime(v, t) { this._ok(v, t); this.value = v; } cancelScheduledValues() { this.n = 0; }
}
class FakeContext {
  constructor() { this.currentTime = 0; this.sampleRate = 48000; this.state = 'suspended'; this.made = 0; this.playing = new Set(); this.starts = []; this.destination = {}; }
  _node(params = {}) { this.made++; const n = { connect(to) { assert.ok(to, 'connected to nothing'); return to; }, disconnect() {} }; for (const k in params) n[k] = new Param(this, params[k]); return n; }
  _source(params) { const c = this, n = this._node(params); n.end = Infinity; n.start = (t = 0) => { assert.ok(!n.on, 'started twice'); n.on = true; n.at = Math.max(t, c.currentTime); c.starts.push(n); c.playing.add(n); if (n.buffer && !n.loop) n.end = n.at + n.buffer.duration / n.playbackRate.value; }; n.stop = (t = 0) => { assert.ok(n.on, 'stopped before start'); n.end = Math.min(n.end, Math.max(t, c.currentTime)); }; return n; }
  createGain() { return this._node({ gain: 1 }); } createBiquadFilter() { return this._node({ frequency: 350, Q: 1, gain: 0, detune: 0 }); } createStereoPanner() { return this._node({ pan: 0 }); } createDelay() { return this._node({ delayTime: 0 }); } createConvolver() { return this._node(); } createWaveShaper() { return this._node(); } createDynamicsCompressor() { return this._node({ threshold: 0, knee: 0, ratio: 1, attack: 0, release: 0 }); }
  createOscillator() { return this._source({ frequency: 440, detune: 0 }); } createBufferSource() { return this._source({ playbackRate: 1 }); }
  createBuffer(ch, n, rate) { const d = Array.from({ length: ch }, () => new Float32Array(n)); return { duration: n / rate, length: n, sampleRate: rate, getChannelData: (i) => d[i] }; }
  resume() { this.state = 'running'; return Promise.resolve(); } suspend() { this.state = 'suspended'; return Promise.resolve(); }
  tick(dt) { if (this.state !== 'running') return; this.currentTime += dt; for (const n of [...this.playing]) if (n.end <= this.currentTime) { this.playing.delete(n); n.onended?.(); } }
}
const stage = () => { globalThis.AudioContext = FakeContext; const game = { state: 'play', settings: { music: 0.7, sfx: 0.9, station: 0, time: 'golden' }, data: { world: { boxes: [] } } }; const a = new AudioEngine(game); delete globalThis.AudioContext; clearTimeout(a.bank.timer); a.bank.timer = 1; a.bank.flush(); return { a, game }; };
const view = (o = {}) => ({ mode: 'ground', speed: 7, surf: 0, p: [50, 0, 50], v: [0, 0, 7], f: [0, 0, 1], manual: 0, slide: 0, airT: 0, grind: null, grindKind: null, ...o });
const noFaults = (a) => { const warn = console.warn; let bad = null; console.warn = (...m) => { bad = m; }; return () => { console.warn = warn; assert.equal(a.faults, 0, `fault: ${bad?.[1]?.stack}`); }; };

test('without Web Audio, or when it refuses, the game runs on in silence', () => {
  const use = (a) => { a.unlock(); a.volumes({ music: 0.5, sfx: 0.5 }); a.station(2); a.duck(true); a.event({ type: 'land', speed: 5 }, view()); a.combo({ type: 'add', kind: 'trick' }); a.ui('tap'); a.update(0.016, view(), {}); a.suspend(true); a.suspend(false); a.skip(); assert.equal(a.nowPlaying, null); };
  use(new AudioEngine({ settings: {} })); use(new AudioEngine());
  globalThis.AudioContext = class { constructor() { throw new Error('no'); } }; const warn = console.warn; console.warn = () => {}; const b = new AudioEngine({ settings: {} }); clearTimeout(b.bank.timer); b.bank.timer = 1; use(b); console.warn = warn; delete globalThis.AudioContext;
});

test('a long session: no faults, no pile-up of nodes, notes never late', () => {
  const { a, game } = stage(), done = noFaults(a); a.unlock(); const c = a.ctx; assert.equal(c.state, 'running'); const kinds = ['land', 'pop', 'trick', 'catch', 'push', 'curb', 'bump', 'wall', 'settle', 'manualOn', 'manualOff', 'slideOn', 'slideOff', 'grindOn', 'grindOff', 'stall', 'dropin', 'wallrideOn', 'grab', 'launch', 'bail', 'splash', 'bonk', 'lift', 'gap', 'dare', 'respawn', 'lost', 'marker', 'placed', 'nonsense'];
  const live = []; let made = 0; game.data.world.boxes = [{ x: 60, y: 1, z: 40, hx: 1, hy: 1, hz: 2, vx: 0, vz: 9, kind: 'car' }, { x: 50, y: 8, z: 120, hx: 1.5, hy: 2, hz: 8, vx: 12, vz: 0, kind: 'train' }, { x: 44, y: 1, z: 60, hx: 1, hy: 2, hz: 5, vx: 0, vz: -7, kind: 'bus' }];
  for (let i = 0; i < 60 * 900; i++) {
    const t = i / 60, phase = Math.floor(t) % 6, v = view({ speed: 3 + (i % 900) / 60, surf: Math.floor(t / 7) % 12, mode: phase === 4 ? 'air' : phase === 5 ? 'grind' : 'ground', airT: phase === 4 ? t % 1 : 0, slide: phase === 3 ? 1 : 0, grind: phase === 5 ? 'C' : null, grindKind: phase === 5 ? 'rail' : null });
    if (i % 37 === 0) a.event({ type: kinds[(i / 37) % kinds.length], speed: 4 + i % 9, h: 0.15, impact: i % 16, why: i % 2 ? 'traffic' : 'drop', power: 0.7, kind: 'car', id: 'tre', surf: v.surf, left: 0, hang: 1 }, v); if (i % 90 === 0) a.combo({ type: 'add', kind: 'trick' }); if (i % 700 === 0) a.combo({ type: 'bank', value: i % 30000, isBest: i % 1400 === 0 }); if (i % 1900 === 0) a.combo({ type: 'lose', value: 3000 });
    if (i % 60 === 0) { a.station(Math.floor(i / 13500) % 4); a.bank.flush(); } game.data.world.boxes[0].z += 0.1; a.update(1 / 60, v, game); c.tick(1 / 60); if (i % 1500 === 1499) { live.push(c.playing.size); if (i < 60 * 60) made = c.made; }
  }
  done(); const rate = (c.made - made) / 850; assert.ok(Math.max(...live) < 90, `sources alive: ${live}`); assert.ok(live.at(-1) < live[0], `the radio is off again, yet more is playing: ${live}`); assert.ok(rate > 20 && rate < 110, `${rate.toFixed(0)} nodes a second`);
  for (const n of c.starts) assert.ok(n.at >= 0);
});

test('the band keeps to its grid, swings, and picks up cleanly after a stall', () => {
  const { a } = stage(); a.unlock(); const c = a.ctx, R = a.radio; R.pos[0] = 0; R.turns[0] = 0; R.st = -1; R.deck = null; R.tune(0); a.bank.flush(); const run = (s) => { for (let i = 0; i < s * 60; i++) { R.pump(); c.tick(1 / 60); } };
  run(1); const d = R.deck, hit = []; d.hit = (ln, t) => hit.push([ln, t]); run(30); const g = TUNES[0].songs[0], sd = 15 / g.bpm, sw = (g.swing - 0.5) * 2 * sd; assert.ok(hit.length > 150);
  for (const [, t] of hit) { const u = (t - d.t0) / sd, i = Math.floor(u + 1e-6), off = (u - i) * sd; assert.ok(Math.abs(off - (i & 1 ? sw : 0)) < 1e-6, `off the grid by ${off}`); }
  hit.length = 0; c.currentTime += 9; const before = d.i; R.pump(); assert.ok(d.i - before < 12, 'crammed the missed notes in'); for (const [, t] of hit) assert.ok(t > c.currentTime, 'scheduled in the past');
});

test('phone calls, hidden pages and pausing', () => {
  const { a } = stage(), done = noFaults(a); a.unlock(); const c = a.ctx; a.suspend(true); assert.equal(c.state, 'suspended'); a.update(0.016, view(), a.g); a.suspend(false); assert.equal(c.state, 'running');
  c.state = 'interrupted'; a.update(0.016, view(), a.g); a.unlock(); assert.equal(c.state, 'running'); const same = a.ctx; a.unlock(); assert.equal(a.ctx, same);
  a.duck(true); assert.ok(a.radio.dim.frequency.value < 1000); a.duck(false); assert.ok(a.radio.dim.frequency.value > 10000); a.volumes({ music: 0, sfx: 0 }); assert.equal(a.radio.vol.gain.value, 0); a.volumes({ music: 9, sfx: 1 }); assert.equal(a.vol.music, 1);
  a.station(2); assert.equal(a.nowPlaying.station, 'Garage Door'); a.station(3); assert.equal(a.nowPlaying, null); a.station(0); assert.ok(a.nowPlaying.track); for (let i = 0; i < 200; i++) { a.update(0.016, view(), a.g); c.tick(0.016); } done();
});

test('whales can be heard coming, landing, splashing and blowing', () => {
  const { a } = stage(), done = noFaults(a); a.unlock(); const c = a.ctx; a.sfx.earAt = { p: [50, 1, 50], r: [1, 0, 0] };
  for (const m of [{ type: 'whales' }, { type: 'whale', size: 1, wet: false }, { type: 'whale', size: 0.8, wet: true }, { type: 'whaleSplash', size: 1, up: true }, { type: 'spout', size: 1.2 }]) { const n = c.starts.length; a.life({ p: [52, 0, 53], ...m }); assert.ok(c.starts.length > n, `${m.type} is silent`); c.tick(3); a.sfx.t += 3; }
  done();
});

test('every sound that a place, a ride, a trouble or a pet asks for is one the game can play', () => {
  const src = readFileSync(new URL('../src/audio/sfx.js', import.meta.url), 'utf8').split('\n');
  const from = src.findIndex((l) => /^  event\(e, v\)/.test(l)), to = src.findIndex((l) => /^  life\(m\)/.test(l)); assert.ok(from > 0 && to > from);
  const cases = (lines) => new Set(lines.flatMap((l) => [...l.matchAll(/case '([\w-]+)'/g)].map((m) => m[1]))), known = cases(src.slice(from, to)), placed = cases(src.slice(to));
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(new URL(`${e.name}/`, d)) : [new URL(e.name, d)]));
  const asked = new Map(), pets = [], ask = (name, file) => asked.set(name, file.pathname.split('/src/')[1]);
  for (const f of walk(new URL('../src/', import.meta.url))) {
    if (!f.pathname.endsWith('.js') || /\/(vendor|audio|ui)\//.test(f.pathname)) continue;       // (the menus have sounds of their own)
    const s = readFileSync(f, 'utf8');
    for (const m of s.matchAll(/\bsound(?:\?\.)?\(\s*'([\w-]+)'/g)) ask(m[1], f);
    if (f.pathname.endsWith('/pets.js')) for (const m of s.matchAll(/say: '([\w-]+)'/g)) pets.push(m[1]);
  }
  assert.ok(asked.size > 8, `${asked.size}`); assert.deepEqual([...asked].filter(([n]) => !known.has(n)), []);
  assert.equal(pets.length, 5); assert.deepEqual(pets.filter((n) => !placed.has(n)), [], 'a silent pet');
});
