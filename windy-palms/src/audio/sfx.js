// Everything you hear that is not the radio: wheels, wood, steel, weather, traffic and the little rewards.
// Loops keep running and are steered by a few smoothed controls; short hits borrow one of a fixed set of channel strips.
import { SURF } from '../world/materials.js';
import { CITY, SOUTH, RIVER } from '../world/layout.js';
import { PITCH } from './sounds.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ramp = (a, b, v) => clamp((v - a) / (b - a)), rnd = (a, b) => a + Math.random() * (b - a), semi = (n) => 2 ** (n / 12);
const TICK = 1 / 30, STRIPS = 18, WHEELBASE = 0.44, SOUND_SPEED = 343;

/** Wheels per surface: loop, level, metres between cracks (0 for none), crack level, brightness. */
const ROLL = {
  [SURF.CONCRETE]: ['rollConcrete', 0.5, 4, 0.5, 1], [SURF.ASPHALT]: ['rollAsphalt', 0.6, 9, 0.35, 1], [SURF.WOOD]: ['rollWood', 0.62, 1.2, 0.28, 0.8], [SURF.METAL]: ['rollMetal', 0.5, 3, 0.4, 1.1], [SURF.GRASS]: ['rollSoft', 0.6, 0, 0, 0.5], [SURF.SAND]: ['rollSoft', 0.55, 0, 0, 0.8],
  [SURF.BRICK]: ['rollBrick', 0.6, 0, 0, 1], [SURF.PAINT]: ['rollPaint', 0.6, 2.4, 0.22, 1.2], [SURF.STAIRS]: ['rollStairs', 0.75, 0, 0, 1], [SURF.ROCK]: ['rollSoft', 0.7, 0, 0, 1.1], [SURF.SOFT]: ['rollSoft', 0.4, 0, 0, 0.4], [SURF.NORIDE]: ['rollMetal', 0.4, 0, 0, 0.8],
};
const LANDS = { [SURF.WOOD]: 'landWood', [SURF.PAINT]: 'landWood', [SURF.METAL]: 'landMetal', [SURF.NORIDE]: 'landMetal', [SURF.GRASS]: 'landSoft', [SURF.SAND]: 'landSoft', [SURF.ROCK]: 'landSoft', [SURF.SOFT]: 'landSoft' };
const POPS = { [SURF.WOOD]: 'popWood', [SURF.PAINT]: 'popWood', [SURF.METAL]: 'popMetal', [SURF.NORIDE]: 'popMetal' };
const NIGHT = { night: 1, dusk: 0.55, golden: 0.06, noon: 0 };

/** A smoothed control. Skips changes too small to hear, and now and then clears its own history, which some browsers never do. */
class Knob {
  constructor(p, ctx) { this.p = p; this.ctx = ctx; this.v = p.value; this.n = 0; }
  to(v, tau = 0.05) {
    if (v > this.p.maxValue) v = this.p.maxValue;                          // nothing above what the ear, or the filter, can do
    if (Math.abs(v - this.v) <= Math.abs(this.v) * 0.01 + 1e-5 && (v !== 0 || this.v === 0)) return; const t = this.ctx.currentTime; this.v = v;
    if (++this.n > 240) { this.n = 0; const now = this.p.value; this.p.cancelScheduledValues(0); this.p.setValueAtTime(now, t); } this.p.setTargetAtTime(v, t, tau);
  }
}
const panner = (ctx, to) => { const p = ctx.createStereoPanner?.(); if (p) p.connect(to); return p || to; };

/** A looping texture that cross-fades when it is given a different sound. Silent loops are taken off the desk. */
class Loop {
  constructor(fx, to) { this.fx = fx; const c = fx.ctx; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 0.5; this.lp.frequency.value = 3000; this.lp.connect(to); this.cut = new Knob(this.lp.frequency, c); this.cur = null; this.held = 0; }
  set(name, gain, rate, cut, tau = 0.045) {
    const now = this.fx.ctx.currentTime; if (gain <= 0) name = null;
    if (this.cur && name !== this.cur.name && now - this.held > 0.08) { const o = this.cur; this.cur = null; o.g.to(0, 0.022); o.src.stop(now + 0.2); }
    if (!name) return;
    if (!this.cur) { const src = this.fx.loop(name), node = this.fx.gain(0, this.lp); src.connect(node); this.cur = { name, src, g: new Knob(node.gain, this.fx.ctx), r: new Knob(src.playbackRate, this.fx.ctx) }; src.onended = () => { this.fx.live--; node.disconnect(); }; this.held = now; tau = Math.min(tau, 0.025); }
    this.cur.g.to(gain, tau); this.cur.r.to(rate, 0.06); this.cut.to(cut, 0.05);
  }
}

/** The add-on vehicles: getting on is [sound, loudness, speed, when]; engines are [loudness, +with speed, pitch, +with speed, tone, +with speed]. */
const MOUNTS = { monster: [['thud', 0.4, 0.8, 0], ['honk', 0.36, 0.55, 0.3]], dirtbike: [['clack', 0.35, 0.9, 0], ['honk', 0.2, 1.5, 0.25]], hovercraft: [['thud', 0.3, 1.2, 0], ['whoosh', 0.3, 0.7, 0.15]], jetski: [['thud', 0.3, 1.4, 0], ['whoosh', 0.25, 1.3, 0.2]],
  seaplane: [['clack', 0.4, 0.8, 0], ['wings', 0.35, 0.7, 0.2]], submarine: [['clack', 0.45, 0.6, 0], ['thud', 0.3, 0.7, 0.25]], balloon: [['whoosh', 0.4, 0.6, 0], ['whoosh', 0.35, 0.55, 0.5]], pelican: [['wings', 0.5, 0.8, 0], ['gull', 0.3, 0.55, 0.3]],
  cannon: [['clack', 0.4, 0.7, 0], ['thud', 0.3, 0.8, 0.15]], catapult: [['clack', 0.45, 0.55, 0], ['thud', 0.3, 0.7, 0.2]], bubble: [['boing', 0.35, 1.1, 0], ['boing', 0.25, 1.5, 0.18]], dragon: [['whomp', 0.35, 0.6, 0], ['wings', 0.45, 0.5, 0.25]],
  snail: [['clack', 0.2, 0.5, 0], ['boing', 0.18, 0.55, 0.12]], pogo: [['clack', 0.35, 1.25, 0], ['boing', 0.35, 1.0, 0.12]],
  zip: [['clack', 0.45, 1.15, 0], ['clack', 0.3, 1.5, 0.14]], coaster: [['clack', 0.45, 0.8, 0], ['clack', 0.35, 1, 0.16], ['whoosh', 0.2, 0.8, 0.3]] };
const VOICES = { monster: [0.42, 0.28, 0.4, 0.6, 500, 1500], dirtbike: [0.2, 0.3, 1.05, 1.5, 900, 3600], hovercraft: [0.34, 0.2, 0.75, 0.5, 600, 1200], jetski: [0.26, 0.4, 0.85, 1.0, 700, 2400], submarine: [0.18, 0.14, 0.3, 0.25, 260, 500], seaplane: [0.32, 0.3, 1.0, 0.8, 800, 2600] };

/** What each busker plays: steps of the radio's scale, or for the two with drums, which thing gets hit. */
const BUSK = { guitar: [[0, 2, 3, 2, 0, 2, 3, 4], [1, 3, 4, 3, 1, 3, 4, 5]], sax: [[3, null, 4, 5, null, 4, 3, null], [2, null, 3, 1, null, 0, null, null]], buckets: [[0, 2, 1, 2, 0, 0, 1, 2], [0, 1, 2, 1, 0, 1, 1, 1]], dance: [[0, null, 1, null, 0, 0, 1, null], [0, null, 1, 2, 0, null, 1, 2]] };

/** Four bars for the parade band, in steps of whatever key the radio is in; an eighth note each. */
const MARCH = [[0, null, 0, 1, 2, null, 2, null], [3, null, 2, 1, 0, null, null, null], [4, null, 4, 3, 2, 1, 2, null], [3, 1, 2, null, 0, null, null, null]];

export class Sfx {
  constructor(ctx, out, bank, radio) {
    this.ctx = ctx; this.bank = bank; this.radio = radio; this.live = 0; this.acc = 0; this.t = 0; this.count = 0; this.odo = 0; this.next = 2; this.enc = 0; this.probeT = 0; this.pickT = 0; this.gullT = rnd(2, 5); this.honkT = rnd(12, 30); this.hit3 = {}; this.horns = new WeakSet();
    this.bus = this.gain(1, out); this.world = this.gain(0, this.bus); this.worldG = new Knob(this.world.gain, ctx); this.close = this.gain(1, this.bus);
    this._tunnel();
    this.strips = Array.from({ length: STRIPS }, () => { const p = panner(ctx, this.close); return { g: this.gain(0, p), p: p.pan, end: 0, src: null }; });
    this.wheels = new Loop(this, this.close); this.edge = new Loop(this, this.close); this.ride = new Loop(this, this.close);
    const hiss = this.loop('hiss'); this.wind = this._band(hiss, 420, 0.55, this.bus); this.hum = this._band(hiss, 400, 6, this.close); this.rainBed = this._band(hiss, 3200, 0.3, this.bus);
    this.beds = Object.fromEntries(['surf', 'crickets', 'city'].map((n) => { const p = panner(ctx, this.world), g = this.gain(0, p); this.loop(n).connect(g); return [n, { g: new Knob(g.gain, ctx), p: p.pan && new Knob(p.pan, ctx) }]; }));
    this.motors = ['engine', 'engine', 'train'].map((n) => { const p = panner(ctx, this.world), g = this.gain(0, p), src = this.loop(n); src.connect(g); return { train: n === 'train', g: new Knob(g.gain, ctx), p: p.pan && new Knob(p.pan, ctx), r: new Knob(src.playbackRate, ctx), box: null, tone: 1 }; });
  }
  gain(v, to) { const n = this.ctx.createGain(); n.gain.value = v; n.connect(to); return n; }
  loop(name) { const s = this.ctx.createBufferSource(); s.buffer = this.bank.get(this.ctx, name); s.loop = true; s.start(0, Math.random() * s.buffer.duration * 0.8); this.live++; return s; }
  _band(src, f, q, to) { const n = this.ctx.createBiquadFilter(), g = this.gain(0, to); n.type = 'bandpass'; n.frequency.value = f; n.Q.value = q; src.connect(n); n.connect(g); return { f: new Knob(n.frequency, this.ctx), g: new Knob(g.gain, this.ctx) }; }
  /** Two short delays feeding each other, opened up only when there is a roof overhead. */
  _tunnel() {
    const c = this.ctx, a = c.createDelay(0.3), b = c.createDelay(0.3), lp = c.createBiquadFilter(), send = this.gain(0, a), back = this.gain(0.52, a); a.delayTime.value = 0.057; b.delayTime.value = 0.083; lp.frequency.value = 1900; lp.Q.value = 0.4;
    a.connect(lp); lp.connect(b); b.connect(back); const wet = this.gain(0.8, this.bus); lp.connect(wet); b.connect(wet); this.close.connect(send); this.echo = new Knob(send.gain, c);
  }

  /** Rain on everything, 0..1; heavier in a storm. */
  weather(rain, storm = 0) { if (!this.rainBed) return; const k = `${rain.toFixed(2)},${storm.toFixed(2)}`; if (k === this.rainK) return; this.rainK = k; this.rainBed.g.to(0.16 * rain + 0.08 * storm, 0.3); this.rainBed.f.to(3200 - 900 * storm, 0.5); }

  /** Play a short sound. g level, rate pitch, pan -1..1, at seconds from now. */
  hit(name, { g = 1, rate = 1, pan = 0, at = 0 } = {}) {
    const buf = this.bank.get(this.ctx, name); if (!buf || g < 0.004) return; const now = this.ctx.currentTime; let t = now + at, s = this.strips[0]; for (const x of this.strips) if (x.end < s.end) s = x;
    const q = s.g.gain; q.cancelScheduledValues(0);
    if (s.end > now) { q.setValueAtTime(s.v || 0, now); q.setTargetAtTime(0, now, 0.003); try { s.src.stop(now + 0.014); } catch { /* already over */ } t = Math.max(t, now + 0.015); }      // all strips busy: borrow the one nearest its end
    q.setValueAtTime(g, t); s.v = g; if (s.p) s.p.setValueAtTime(clamp(pan, -1, 1), t);
    const src = this.ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate; src.connect(s.g); src.start(t); s.src = src; s.end = t + buf.duration / rate; this.live++; src.onended = () => { this.live--; src.disconnect(); };
  }
  /** Pitched sound at step n of the scale the radio is in. */
  note(name, n, o = {}) { this.hit(name, { ...o, rate: semi(this.radio.scale(n) + 72 + (o.oct || 0) * 12 - PITCH[name]) }); }
  run(name, steps, gap, g, at = 0, oct = 0) { steps.forEach((n, i) => this.note(name, n, { g, at: at + i * gap, oct, pan: (i / steps.length - 0.4) * 0.5 })); }

  // ------------------------------------------------------------------ what happens
  event(e, v) {
    const s = v?.surf ?? 0, j = rnd(0.95, 1.06), metal = (x) => x === SURF.METAL || x === SURF.NORIDE;
    switch (e.type) {
      case 'pop': this.hit(POPS[s] || 'pop', { g: 0.62 + 0.36 * (e.power ?? 0.6), rate: j * (e.nollie ? 1.08 : 1) }); break;
      case 'trick': if (e.id !== 'ollie') this.hit('flick', { g: 0.45, rate: j * (/tre|laser|360|double/.test(e.id) ? 0.85 : 1.05), at: 0.03 }); break;
      case 'catch': this.hit('catch', { g: 0.4, rate: j }); break;
      case 'land': {
        if (e.onGrind) break; const w = clamp(e.speed / 12); this.hit(LANDS[e.surf ?? s] || 'land', { g: 0.24 + 0.62 * w ** 0.8, rate: j * (1.12 - 0.24 * w) });
        if (e.speed > 6.5) this.hit('thud', { g: 0.5 * ramp(5, 12, e.speed), rate: 0.9 }); if (e.sketchy) this.hit('scrape', { g: 0.5, rate: j, at: 0.03 }); break;
      }
      case 'settle': this.hit(LANDS[e.surf ?? s] || 'land', { g: 0.1 + 0.07 * e.speed, rate: j * 1.15 }); break;
      case 'push': this.hit('push', { g: 0.32, rate: j * (0.9 + 0.03 * (e.speed || 0)), pan: v?.goofy ? 0.15 : -0.15 }); break;
      case 'dive': { const k = ramp(1, 13, (e.drop || 0) + e.speed * 0.5); this.hit('splash', { g: 0.24 + 0.6 * k, rate: j * (1.25 - 0.3 * k) }); break; }
      case 'splashdown': { const k = ramp(2, 20, e.speed); this.hit('splash', { g: 0.35 + 0.6 * k, rate: j * (1.2 - 0.5 * k) }); if (k > 0.55) this.hit('whomp', { g: 0.4 * k, rate: j * 1.2 }); this.hit('stroke', { g: 0.2, rate: j * 0.6, at: 0.22 }); break; }
      case 'skip': this.hit('slap', { g: 0.45, rate: j * 0.8 }); this.hit('splash', { g: 0.3, rate: j * 1.5 }); break;
      case 'stroke': this.hit('stroke', { g: e.big ? 0.4 : 0.2, rate: j * (e.big ? 0.8 : 1), pan: 0.25 * (e.side || 0) }); break;
      case 'cast': this.hit('whoosh', { g: 0.22, rate: j * 1.6 }); break; case 'plop': this.hit('stroke', { g: 0.3, rate: j * 1.7 }); break; case 'reelIn': this.hit('flick', { g: 0.3, rate: j * 0.7 }); break;
      case 'bite': this.hit('splash', { g: 0.3, rate: j * 1.6 }); for (let i = 0; i < 3; i++) this.note('ding', 4, { g: 0.26, at: i * 0.11, oct: 1 }); break;
      case 'caught': this.hit('splash', { g: 0.5, rate: j }); [0, 2, 4, 6].forEach((n, i) => this.note('ding', n, { g: 0.24, at: 0.15 + i * 0.09, oct: 1 })); break;
      case 'stalked': this.note('ding', 0, { g: 0.22, oct: -2 }); this.note('ding', 1, { g: 0.26, at: 0.42, oct: -2 }); this.note('ding', 0, { g: 0.22, at: 0.84, oct: -2 }); break;
      case 'chomp': this.hit('crunch', { g: 0.7, rate: j * 0.7 }); this.hit('splash', { g: 0.6, rate: j * 0.6, at: 0.03 }); this.hit('thud', { g: 0.5, rate: 0.7 }); break;
      case 'scald': this.hit('whoosh', { g: 0.7, rate: j * 2.2 }); this.hit('thud', { g: 0.4, rate: 0.8 }); break;
      case 'chomped': this.hit('crunch', { g: 0.8, rate: 0.5 }); [4, 2, 0].forEach((n, i) => this.note('ding', n, { g: 0.3, at: 0.2 + i * 0.22, oct: -1 })); break;
      case 'ram': this.hit('thud', { g: 0.8, rate: 0.55 }); this.hit('clatter', { g: 0.3, rate: 0.6, at: 0.04 }); break;
      case 'frenzy': for (let i = 0; i < 6; i++) this.note('ding', i % 2, { g: 0.28, at: i * 0.16, oct: -2 }); break;
      case 'quake': for (let i = 0; i < 7; i++) this.hit('whomp', { g: 0.6 - i * 0.05, rate: 0.35 + rnd(0, 0.2), at: i * 0.5 }); this.hit('whoosh', { g: 0.5, rate: 0.25 }); break;
      case 'gust': this.hit('whoosh', { g: 0.6, rate: 0.35 }); break; case 'current': case 'dragged': this.hit('whoosh', { g: 0.3, rate: 0.5 }); break; case 'dunked': this.hit('splash', { g: 0.8, rate: 0.45 }); this.hit('whomp', { g: 0.3, rate: 0.9 }); break;
      case 'tsunami': for (let i = 0; i < 6; i++) this.note('ding', i % 2 ? 0 : 5, { g: 0.3, at: i * 0.28 }); this.hit('whoosh', { g: 0.5, rate: 0.3, at: 0.3 }); break;
      case 'tsunamiHere': case 'washed': for (let i = 0; i < 5; i++) this.hit('splash', { g: 0.85 - i * 0.1, rate: 0.32 + i * 0.05, at: i * 0.34 }); this.hit('whoosh', { g: 0.7, rate: 0.24 }); break;
      case 'belugaSong': this.hit('whalecall', { g: 0.6, rate: 0.62 }); this.hit('whalecall', { g: 0.3, rate: 0.9, at: 0.9, pan: 0.4 }); break;
      case 'trainCome': this.note('ding', 7, { g: 0.2 }); this.note('ding', 3, { g: 0.2, at: 0.25 }); break; case 'trainAt': case 'trainNext': this.note('ding', 3, { g: 0.22 }); this.note('ding', 0, { g: 0.22, at: 0.3 }); break;
      case 'ink': this.hit('whoosh', { g: 0.5, rate: j * 0.5 }); this.hit('splash', { g: 0.25, rate: j * 0.55, at: 0.05 }); break; case 'squidCave': [0, 3, 5, 7, 10].forEach((n, i) => this.note('ding', n, { g: 0.2, at: i * 0.22 })); break;
      case 'gotRod': [0, 3, 5].forEach((n, i) => this.note('ding', n, { g: 0.24, at: i * 0.1, oct: 1 })); break;
      case 'swimOut': this.hit('stroke', { g: 0.35, rate: j * 0.75 }); this.hit('slap', { g: 0.3, rate: j * 0.8, at: 0.12 }); this.hit('stroke', { g: 0.2, rate: j * 1.3, at: 0.4 }); break;
      case 'carHop': this.hit('hydro', { g: 0.5, rate: j }); this.hit('boing', { g: 0.16, rate: j * 0.7, at: 0.04 }); if (e.wet) this.hit('splash', { g: 0.3, rate: j }); break;
      case 'carLand': { const w = clamp(e.speed / 16); this.hit(e.wet ? 'splash' : 'thud', { g: 0.25 + 0.6 * w, rate: j * 0.8 }); this.hit('clatter', { g: 0.1 + 0.34 * w, rate: j * 0.8 }); if (e.speed > 9 && !e.wet) this.hit('scrape', { g: 0.4, rate: j * 0.8, at: 0.02 }); break; }
      case 'chomp': this.hit('crunch', { g: 0.55, rate: 0.6 }); this.hit('thud', { g: 0.5, rate: 0.7 }); break;
      case 'catch': this.hit('boing', { g: 0.35, rate: 1.5 }); this.hit('ding', { g: 0.3, rate: 1.4, at: 0.08 }); break;
      case 'squeak': this.hit('ding', { g: 0.22, rate: 2.3 }); this.hit('ding', { g: 0.2, rate: 2.7, at: 0.07 }); break;
      case 'horn': this.hit('ding', { g: 0.5, rate: 0.42 }); this.hit('ding', { g: 0.5, rate: 0.53 }); break;
      case 'zip': this.hit('whoosh', { g: 0.45, rate: j * 1.15 }); this.hit('clack', { g: 0.3, rate: j * 1.6, at: 0.1 }); break;
      case 'honk': this.hit('quack', { g: 0.7, rate: j * 0.6 }); this.hit('quack', { g: 0.55, rate: j * 0.52, at: 0.17 }); break;
      case 'crash': { const w = clamp((e.speed ?? 8) / 20); this.hit('crunch', { g: 0.3 + 0.5 * w, rate: j * 0.8 }); this.hit('clatter', { g: 0.24 + 0.4 * w, rate: j * 0.9, at: 0.03 }); this.hit('thud', { g: 0.3 + 0.4 * w, rate: 0.8 }); break; }
      case 'stab': this.hit('whoosh', { g: 0.22, rate: j * 1.9 }); break;
      case 'speared': this.hit('slap', { g: 0.4, rate: j * 1.3 }); [2, 5].forEach((n, i) => this.note('ding', n, { g: 0.22, at: 0.08 + i * 0.09, oct: 1 })); break;
      case 'bounced': this.hit('thud', { g: 0.6, rate: 1.4 }); break; case 'startled': this.hit('whoosh', { g: 0.4, rate: 0.6 }); break;
      case 'skyburst': this.hit('whomp', { g: 0.35, rate: j * 1.5 }); for (let i = 0; i < 4; i++) this.note('ding', 2 + i * 2, { g: 0.07, at: 0.08 + i * 0.05, oct: 1 }); break;
      case 'cannon': this.hit('whomp', { g: 0.9, rate: j * 0.7 }); this.hit('thud', { g: 0.8, rate: j * 0.55 }); this.hit('whoosh', { g: 0.55, rate: j * 0.8, at: 0.07 }); this.hit('boing', { g: 0.2, rate: j * 0.5, at: 0.2 }); break;
      case 'fireworks': this.hit('whoosh', { g: 0.4, rate: 1.6 }); break;
      case 'boing': this.hit('boing', { g: 0.6, rate: j * 0.8 }); break;
      // asked for by add-on places, rides and troubles (life() has its own of some of these)
      case 'thud': this.hit('thud', { g: 0.45, rate: j * 0.9 }); break;
      case 'cheer': this.hit('cheer', { g: 0.45, rate: j }); break;
      case 'splat': this.hit('crunch', { g: 0.22, rate: j * 1.7 }); this.hit('thud', { g: 0.3, rate: j * 1.6 }); break;
      case 'flame': this.hit('whoosh', { g: 0.35, rate: j * 0.7 }); break;
      case 'chime': [0, 4, 7].forEach((n, i) => this.note('ding', n, { g: 0.22, at: i * 0.36, oct: -1 })); break;
      case 'roar': this.hit('whomp', { g: 0.6, rate: 0.5 }); this.hit('whalecall', { g: 0.35, rate: 0.75 }); this.hit('whoosh', { g: 0.75, rate: j * 0.55, at: 0.05 }); break;
      case 'thunder': { const n = e.near ?? 0.4; for (let i = 0; i < 5; i++) this.hit('whomp', { g: (0.3 + 0.6 * n) * (1 - i * 0.15), rate: 0.28 + 0.06 * ((i * 7) % 3), at: i * 0.22, pan: ((i % 3) - 1) * 0.4 }); if (n > 0.55) this.hit('crunch', { g: 0.5 * n, rate: 0.6 }); break; }
      case 'boots': this.hit('boing', { g: 0.35, rate: 1.3 }); [0, 3, 5].forEach((n, i) => this.note('ding', n, { g: 0.2, at: i * 0.09, oct: 1 })); break;
      case 'skydive': this.hit('whoosh', { g: 0.5, rate: 0.7 }); this.hit('whoosh', { g: 0.35, rate: 0.55, at: 0.6 }); break;
      case 'chute': this.hit('wings', { g: 0.7, rate: 0.5 }); this.hit('thud', { g: 0.3, rate: 1.5, at: 0.08 }); break;
      case 'takeoff': this.hit(e.wet ? 'stroke' : 'whoosh', { g: 0.24, rate: j * 0.8 }); break; case 'touchdown': this.hit(e.wet ? 'splash' : 'land', { g: 0.4, rate: j * 0.8 }); break;
      case 'mount': if (MOUNTS[e.kind]) { for (const [n, g, rate, at] of MOUNTS[e.kind]) this.hit(n, { g, rate: j * rate, at }); break; } if (e.kind === 'car') { this.hit('thud', { g: 0.35, rate: j * 1.4 }); this.hit('honk', { g: 0.3, rate: 0.86, at: 0.35 }); this.hit('honk', { g: 0.3, rate: 0.86, at: 0.52 }); break; } if (e.kind === 'heli') { this.hit('clack', { g: 0.4, rate: j * 0.8 }); this.hit('wings', { g: 0.4, rate: j * 0.8, at: 0.2 }); break; } this.hit('push', { g: 0.24, rate: j * 0.8 }); this.hit('snort', { g: 0.32, rate: j, at: 0.25 }); this.hit('neigh', { g: 0.34, rate: j, at: 0.6 }); break;
      case 'dismount': if (e.kind === 'car' || e.kind === 'heli' || MOUNTS[e.kind]) { this.hit(e.drop ? 'whoosh' : 'thud', { g: 0.4, rate: j * (e.drop ? 0.9 : 1.4) }); if (e.drop) this.hit('wings', { g: 0.5, rate: 0.6, at: 0.35 }); break; } this.hit('step', { g: 0.36, rate: j * 0.85, at: 0.1 }); this.hit(e.fell ? 'neigh' : 'snort', { g: 0.3, rate: j, at: 0.3 }); break;
      case 'hoof': { const soft = e.surf === SURF.SAND || e.surf === SURF.GRASS || e.surf === SURF.ROCK, w = clamp(e.speed / 13.5); if (e.deep) this.hit('stroke', { g: 0.16 + 0.12 * w, rate: j * 1.2 }); else if (soft) this.hit('thud', { g: 0.1 + 0.14 * w, rate: j * 1.6 }); else this.hit('hoof', { g: (e.first ? 0.28 : 0.2) + 0.2 * w, rate: j * (e.surf === SURF.WOOD ? 0.75 : 1) * (e.first ? 0.92 : 1.04), pan: rnd(-0.15, 0.15) }); break; }
      case 'horseJump': this.hit('snort', { g: 0.2, rate: j * 1.2 }); this.hit('whoosh', { g: 0.12, rate: 1.1, at: 0.05 }); break;
      case 'horseLand': for (const at of [0, 0.06, 0.13, 0.17]) this.hit('hoof', { g: clamp(0.25 + 0.03 * e.speed, 0, 0.6), rate: rnd(0.8, 1), at }); this.hit('thud', { g: clamp(0.045 * e.speed, 0, 0.6), rate: 0.95 }); break;
      case 'whoa': this.hit('neigh', { g: 0.4, rate: j * 1.1 }); this.hit('thud', { g: 0.3 }); break;
      case 'step': { if (e.wet) { this.hit('stroke', { g: 0.16, rate: j * 1.5, pan: 0.1 * e.side }); break; } const w = clamp(e.speed / 5.6), soft = e.surf === SURF.SAND || e.surf === SURF.GRASS; this.hit(soft ? 'landSoft' : 'step', { g: (soft ? 0.13 : 0.16) + 0.16 * w, rate: j * (soft ? 1.7 : 0.92 + 0.12 * w), pan: 0.1 * e.side }); if (e.surf === SURF.WOOD || e.surf === SURF.METAL) this.hit(e.surf === SURF.WOOD ? 'landWood' : 'landMetal', { g: 0.05 + 0.05 * w, rate: j * 1.5 }); break; }
      case 'hopOff': this.hit('clack', { g: 0.3, rate: j * 0.9 }); this.hit('catch', { g: 0.4, rate: j, at: 0.16 }); break;
      case 'hopOn': this.hit(LANDS[s] || 'land', { g: 0.3, rate: j * 1.15 }); this.hit('push', { g: 0.2, rate: j, at: 0.05 }); break;
      case 'footJump': this.hit('push', { g: 0.2, rate: j * 1.25 }); break;
      case 'footLand': this.hit('step', { g: 0.3 + 0.04 * e.speed, rate: j * 0.85 }); if (e.speed > 6) this.hit('thud', { g: 0.05 * e.speed, rate: 1.1 }); break;
      case 'climb': this.hit('slap', { g: 0.3, rate: j }); this.hit('push', { g: 0.22, rate: j * 0.8, at: 0.12 }); break;
      case 'curb': this.hit('kerb', { g: clamp(0.18 + e.h * 1.6 + e.speed * 0.025, 0, 0.8), rate: j * 1.05 }); break;
      case 'bump': this.hit('clack', { g: clamp(0.1 + e.speed * 0.12, 0, 0.6), rate: j * 0.85 }); break;
      case 'wall': this.hit('landWood', { g: clamp(0.15 + e.speed * 0.08, 0, 0.7), rate: j * 1.2 }); this.hit('slap', { g: 0.25, at: 0.02 }); break;
      case 'manualOn': this.hit('clack', { g: 0.16, rate: 0.8 }); break;
      case 'manualOff': this.hit('clack', { g: 0.34, rate: j }); break;
      case 'slideOn': this.hit('scrape', { g: 0.35, rate: 1.25 }); break;
      case 'grindOn': if (metal(e.surf) || e.kind === 'coping') this.hit('grindOnMetal', { g: 0.62, rate: j * (e.kind === 'coping' ? 0.82 : 1) }); else this.hit('grindOnStone', { g: 0.62, rate: j }); break;
      case 'grindOff': this.hit('clack', { g: 0.22, rate: j * 1.2 }); break;
      case 'towOn': this.hit('slap', { g: 0.5, rate: 0.8 }); this.hit('clack', { g: 0.4, rate: 0.7, at: 0.03 }); this.hit('honk', { g: 0.12, at: 0.45, rate: e.kind === 'bus' ? 0.72 : 1.05 }); break;
      case 'towOff': this.hit('catch', { g: 0.35, rate: 0.9 }); if (e.dist > 6) this.hit('whoosh', { g: 0.16, rate: 1.1 }); break;
      case 'stall': this.hit('clink', { g: 0.55, rate: j }); break;
      case 'dropin': this.hit('kerb', { g: 0.5, rate: 0.9 }); this.hit('clink', { g: 0.2, rate: 1.1 }); break;
      case 'wallrideOn': this.hit('kerb', { g: 0.4, rate: 1.1 }); break;
      case 'grab': this.hit('slap', { g: 0.35, rate: j }); break;
      case 'launch': if (e.vert || e.speed > 9) this.hit('whoosh', { g: clamp((e.speed - 4) * 0.022, 0, 0.3), rate: clamp(0.85 / Math.max(0.5, Math.min(1.6, e.hang || 1)), 0.6, 1.4) }); break;
      case 'bail': this._slam(e); break;
      case 'splash': this.hit('splash', { g: 0.6 + 0.3 * ramp(3, 14, e.speed || 5), rate: j }); break;
      case 'bonk': this.hit('bonk', { g: 0.75, rate: e.kind === 'bus' ? 0.75 : j }); if (e.kind !== 'train') this.hit('honk', { g: 0.24, at: 0.32, rate: e.kind === 'bus' ? 0.72 : rnd(0.92, 1.12), pan: 0.2 }); break;
      case 'lift': this.hit('whoosh', { g: 0.45, rate: 0.9 }); this.note('ding', 2, { g: 0.22, at: 0.35, oct: 1 }); this.note('ding', 5, { g: 0.24, at: 0.5, oct: 1 }); break;
      case 'gap': this.run('brass', [0, 2, 3], 0.085, 0.2, 0, -1); for (const n of [0, 3, 5]) this.note('brass', n, { g: 0.2, at: 0.27, oct: -1, pan: (n - 3) * 0.12 }); this.note('coin', 5, { g: 0.12, at: 0.3, oct: 1 }); break;
      case 'dare': this.run('ding', [0, 3, 2, 5, 7], 0.1, 0.2, 0, 1); if (e.left === 0) this.run('brass', [0, 2, 3, 5], 0.11, 0.22, 0.6, -1); break;
      case 'busk': { const k = e.near ?? 1, set = BUSK[e.kind] || BUSK.guitar, drums = e.kind === 'buckets' || e.kind === 'dance'; set[(e.bar || 0) % set.length].forEach((n, i) => { if (n === null) return; if (drums) this.hit(['thud', 'clack', 'tick'][n], { g: [0.24, 0.16, 0.2][n] * k, rate: n ? 1 : 1.15, at: i * 0.15 }); else this.note(e.kind === 'sax' ? 'brass' : 'ding', n, { g: (e.kind === 'sax' ? 0.13 : 0.11) * k, at: i * 0.2, oct: e.kind === 'sax' ? 0 : -1 }); }); break; }
      case 'march': { const k = e.near ?? 1; for (let i = 0; i < 4; i++) this.hit(i % 2 ? 'clack' : 'thud', { g: (i % 2 ? 0.16 : 0.3) * k, rate: i % 2 ? 1.3 : 0.65, at: i * 0.5 }); MARCH[(e.bar || 0) % MARCH.length].forEach((n, i) => { if (n !== null) this.note('brass', n, { g: 0.17 * k, at: i * 0.25, oct: -1 }); }); break; }
      case 'boing': this.hit('boing', { g: 0.4, rate: clamp(1.5 - (e.speed || 10) / 40, 0.6, 1.3) }); break;
      case 'pullup': for (let i = 0; i < 7; i++) this.hit('beep', { g: 0.6, rate: i % 2 ? 1.5 : 1.15, at: i * 0.17 }); break;
      case 'respawn': this.hit('catch', { g: 0.3, rate: 1.1 }); break;
      case 'lost': this.hit('whoosh', { g: 0.4, rate: 0.7 }); break;
      case 'marker': this.note('ding', 0, { g: 0.2, oct: 1 }); this.note('ding', 3, { g: 0.2, at: 0.08, oct: 1 }); break;
      case 'skyrail': this.hit('whoosh', { g: 0.55, rate: 0.75 }); this.hit('ding', { g: 0.2 }); break;
      case 'bottle': this.hit('splash', { g: 0.35, rate: 1.6 }); this.hit('ding', { g: 0.35, rate: 1.33, at: 0.2 }); this.hit('ding', { g: 0.3, rate: 1.78, at: 0.34 }); break;
      case 'dug': for (let i = 0; i < 6; i++) this.hit('ding', { g: 0.35, rate: 1.4 + i * 0.16, at: i * 0.07 }); this.hit('thud', { g: 0.5, rate: 0.8 }); break;
      case 'race-start': this.hit('ding', { g: 0.45, rate: 0.75 }); this.hit('ding', { g: 0.4, rate: 1.12, at: 0.16 }); break;
      case 'race-gate': this.hit('ding', { g: 0.35, rate: 1 + 0.04 * Math.min(12, e.i) }); break;
      case 'race-done': this.hit('ding', { g: 0.5 }); this.hit('ding', { g: 0.45, rate: 1.26, at: 0.14 }); this.hit('ding', { g: 0.45, rate: 1.5, at: 0.28 }); if (e.medal === 'gold') this.hit('ding', { g: 0.5, rate: 2, at: 0.46 }); break;
      default:
    }
  }
  /** People, birds and trains around the skater: { type, p, n }. Car horns are heard through the cars themselves. */
  life(m) {
    const L = this.earAt; if (!L) return; const dx = m.p[0] - L.p[0], dz = m.p[2] - L.p[2], d = Math.max(1, Math.hypot(dx, m.p[1] - L.p[1], dz)), pan = clamp((dx * L.r[0] + dz * L.r[2]) / d * 0.85 * clamp(d / 5), -1, 1), near = (k) => 1 / (1 + (d / k) ** 2), rest = (this.rest ||= {});
    if (this.t < (rest[m.type] || 0)) return;
    switch (m.type) {
      // the raids on Northreach
      case 'raid': for (let i = 0; i < 4; i++) this.hit('warble', { g: 0.6, rate: 0.5, at: i * 0.95 }); break;
      case 'landing': this.hit('beep', { g: 0.35, rate: 0.7 }); this.hit('beep', { g: 0.35, rate: 0.7, at: 0.22 }); break;
      case 'repelled': this.hit('cheer', { g: 0.5 }); this.hit('cheer', { g: 0.35, rate: 1.15, at: 0.5 }); break;
      case 'blast': rest.blast = this.t + 0.1; this.hit('whomp', { g: (0.5 + 0.2 * m.size) * near(30 + 20 * m.size), rate: rnd(1.3, 1.6) - 0.22 * m.size, pan }); if (m.size > 1) this.hit('crunch', { g: 0.4 * near(30), rate: rnd(0.55, 0.75), pan }); break;
      case 'gun': rest.gun = this.t + 0.15; this.hit('whomp', { g: 0.8 * near(70), rate: rnd(1.9, 2.2), pan }); break;
      case 'shot': rest.shot = this.t + 0.09; this.hit('catch', { g: 0.3 * near(25), rate: rnd(1.9, 2.5), pan }); break;
      case 'missile': rest.missile = this.t + 0.4; this.hit('whoosh', { g: 0.6 * near(260), rate: rnd(0.6, 0.75), pan }); break;
      case 'buzz': rest.buzz = this.t + 0.5; this.hit('warble', { g: 0.22 * near(22), rate: rnd(2.1, 2.6), pan }); break;
      case 'knockedOut': this.hit('crunch', { g: 0.6 * near(60), rate: 0.5, pan }); break;
      case 'cheer': rest.cheer = this.t + 1.3; this.hit('cheer', { g: clamp(0.14 + 0.04 * (m.n || 1), 0, 0.42) * near(18), rate: rnd(0.94, 1.07), pan }); break;
      case 'dodge': rest.dodge = this.t + 0.9; this.hit('shout', { g: 0.34 * near(9), rate: rnd(0.78, 1.3), pan }); break;
      case 'breach': this.hit('splash', { g: 0.9 * near(90), rate: rnd(0.45, 0.6), pan }); this.hit('whomp', { g: 0.5 * near(90), rate: 0.45, pan }); break;
      // island wildlife
      case 'cluck': this.hit('cluck', { g: 0.5 * near(14), rate: rnd(0.9, 1.15), pan }); break;
      case 'oink': this.hit('snort', { g: 0.4 * near(14), rate: rnd(1.3, 1.6), pan }); break;
      case 'baa': this.hit('baa', { g: 0.55 * near(20), rate: rnd(0.85, 1.15), pan }); break;
      case 'ribbit': this.hit('ribbit', { g: 0.45 * near(12), rate: rnd(0.9, 1.2), pan }); break;
      case 'squawk': this.hit('warble', { g: 0.3 * near(22), rate: rnd(1.5, 1.9), pan }); break;
      case 'woof': rest.woof = this.t + 0.4; this.hit('snort', { g: 0.5, rate: rnd(1.9, 2.2) }); this.hit('thud', { g: 0.2, rate: 2.2 }); this.hit('snort', { g: 0.42, rate: rnd(2, 2.3), at: 0.17 }); break;
      case 'squeak': this.hit('boing', { g: 0.22, rate: rnd(2.1, 2.5) }); break;
      case 'penguin': this.hit('quack', { g: 0.35 * near(16), rate: rnd(0.62, 0.75), pan }); break;
      case 'alien': this.hit('warble', { g: 0.45 * near(16), rate: rnd(2.1, 2.5), pan }); break;
      case 'ghost': this.hit('whalecall', { g: 0.3 * near(18), rate: rnd(1.9, 2.4), pan }); break;
      case 'birds': rest.birds = this.t + 0.7; this.hit('wings', { g: 0.4 * near(10), rate: rnd(0.92, 1.1), pan }); break;
      case 'local': { rest.local = this.t + 0.05; if (d > 40) break; const g = near(7);      // the other skaters
        if (m.what === 'pop') this.hit('pop', { g: 0.5 * g, rate: rnd(0.92, 1.08), pan }); else if (m.what === 'land') this.hit('catch', { g: 0.55 * g, rate: rnd(0.72, 0.85), pan }); else if (m.what === 'grindOn') this.hit(m.surf === SURF.METAL ? 'grindOnMetal' : 'grindOnStone', { g: 0.4 * g, rate: rnd(0.95, 1.05), pan });
        else { this.hit('thud', { g: 0.5 * g, pan }); this.hit('clatter', { g: 0.4 * g, at: 0.08, rate: rnd(0.92, 1.08), pan }); } break; }
      case 'chaos': this.hit('beep', { g: 0.4, rate: 0.8 }); this.hit('beep', { g: 0.4, rate: 1.05, at: 0.18 }); this.hit('beep', { g: 0.45, rate: 1.3, at: 0.36 });
        if (m.id === 'riot') for (let i = 0; i < 4; i++) this.hit('honk', { g: 0.22, at: 0.5 + i * 0.3, rate: 0.8 + i * 0.13, pan: rnd(-0.8, 0.8) }); else if (m.id === 'rocket') this.hit('whoosh', { g: 0.55, rate: 0.6, at: 0.4 }); else if (m.id === 'bounce') this.hit('boing', { g: 0.45, rate: 0.7, at: 0.45 }); else if (m.id === 'moon') this.hit('warble', { g: 0.3, rate: 0.6, at: 0.4 }); else if (m.id === 'twister') for (let i = 0; i < 6; i++) this.hit('whoosh', { g: 0.4, rate: 0.42 + 0.05 * (i % 3), at: 0.3 + i * 0.55 }); break;
      case 'quack': rest.quack = this.t + 0.8; this.hit('quack', { g: clamp(0.25 + 0.6 * near(30), 0, 0.85), rate: rnd(0.9, 1.08), pan }); break;
      case 'thud': this.hit('whomp', { g: 0.7 * near(20), rate: 1.3, pan }); break;
      case 'boom': rest.boom = this.t + 0.08; this.hit('whomp', { g: 0.9 * near(24), rate: rnd(1.5, 1.8) - 0.4 * m.size, pan }); this.hit('crunch', { g: 0.45 * near(18), rate: rnd(0.6, 0.8), pan }); break;
      case 'beamOn': case 'abducted': this.hit('warble', { g: 0.55 * near(30), rate: m.type === 'abducted' ? 1.4 : 1, pan }); this.hit('warble', { g: 0.35 * near(30), rate: m.type === 'abducted' ? 1.7 : 1.2, at: 0.9, pan }); break;
      case 'dropped': this.hit('slump', { g: 0.4 }); break;
      case 'swept': this.hit('whoosh', { g: 0.8, rate: 0.5 }); this.hit('boing', { g: 0.35, rate: 0.6, at: 0.1 }); break;
      case 'whales': this.hit('whalecall', { g: 0.5, rate: 0.8 }); this.hit('whalecall', { g: 0.3, rate: 1.1, at: 0.7, pan: 0.5 }); break;
      case 'whale': { rest.whale = this.t + 0.11; const g = near(14 * m.size); this.hit(m.wet ? 'splash' : 'whomp', { g: 0.95 * g, rate: rnd(0.95, 1.06) * (1.25 - 0.3 * m.size), pan }); if (!m.wet) this.hit('splash', { g: 0.3 * g, rate: 0.8, pan }); this.hit('whalecall', { g: 0.45 * g, rate: 1.4 - 0.45 * m.size, at: 0.35, pan }); break; }
      case 'whaleSplash': rest.whaleSplash = this.t + 0.14; this.hit('splash', { g: 0.3 * near(8), rate: rnd(0.95, 1.06) * (m.up ? 1.1 : 0.85), pan }); break;
      case 'spout': rest.spout = this.t + 0.4; this.hit('spout', { g: 0.4 * near(10), rate: rnd(0.95, 1.06) * (1.3 - 0.35 * m.size), pan }); break;
      case 'trainStop': this.hit('brakes', { g: 0.3 * near(30), rate: rnd(0.95, 1.04), pan }); break;
      case 'trainGo': [4, 2, 5].forEach((n, i) => this.note('ding', n, { g: 0.16 * near(24), at: i * 0.17, pan })); break;
      default:
    }
  }
  /** Slams stay slapstick: a thump, a clattering board, and a boing or a crunch depending on how silly it was. */
  _slam(e) {
    const k = clamp((e.impact || 3) / 14); this.hit('thud', { g: 0.45 + 0.45 * k, rate: rnd(0.92, 1.05) - 0.12 * k }); this.hit('clatter', { g: 0.3 + 0.25 * k, rate: rnd(0.92, 1.08), at: 0.07, pan: rnd(-0.5, 0.5) });
    if (e.why === 'traffic') { this.hit('bonk', { g: 0.6 }); this.hit('honk', { g: 0.26, at: 0.4, rate: rnd(0.9, 1.1), pan: 0.3 }); }
    if (k > 0.55) { this.hit('crunch', { g: 0.3 + 0.25 * k, at: 0.02, rate: rnd(0.9, 1.1) }); this.hit('thud', { g: 0.35, at: 0.3, rate: 1.15 }); }
    if (k > 0.8 || k <= 0.55 && Math.random() < 0.6) this.hit('boing', { g: 0.2 + 0.1 * k, at: k > 0.8 ? 0.16 : 0.03, rate: rnd(0.85, 1.2) }); this.hit('scrape', { g: 0.18, at: 0.12, rate: 0.7 });
  }
  combo(e) {
    if (e.type === 'add') { const n = Math.min(this.count++, 11); if (e.kind !== 'gap') this.note('tick', n, { g: 0.32 + 0.01 * n }); return; }
    this.count = 0; const v = e.value || 0;
    if (e.type === 'lose') { if (v > 150) this.hit('slump', { g: 0.16 + 0.12 * ramp(150, 5000, v), at: 0.3 }); return; }
    const k = clamp(Math.log2(Math.max(v, 60) / 60) / 9), n = 1 + Math.round(k * 7); this.run('coin', Array.from({ length: n }, (_, i) => i + (i === n - 1 ? 1 : 0)), 0.055, 0.17 + 0.1 * k, 0, k > 0.7 ? 0 : 1);
    if (v > 1200) for (const s of [0, 2, 3]) this.note('ding', s, { g: 0.1 + 0.08 * k, at: n * 0.055, pan: (s - 1.6) * 0.3 }); if (e.isBest && v > 400) this.run('ding', [3, 5, 7], 0.09, 0.15, n * 0.055 + 0.12, 1);
    if (v > 2500) this.radio.stab(clamp(0.6 + v / 25000));
  }
  ui(kind) {
    if (kind === 'open') { this.hit('tap', { g: 0.36, rate: 0.9 }); this.hit('tap', { g: 0.36, rate: 1.2, at: 0.05 }); } else if (kind === 'close') { this.hit('tap', { g: 0.36, rate: 1.1 }); this.hit('tap', { g: 0.34, rate: 0.8, at: 0.05 }); } else if (kind === 'travel') { this.hit('whoosh', { g: 0.4, rate: 1.15 }); this.run('ding', [0, 2, 5], 0.09, 0.12, 0.12, 1); } else if (kind === 'stamp') { this.hit('tap', { g: 0.5, rate: 0.55 }); this.run('ding', [4, 9], 0.08, 0.1, 0.1, 1); } else if (kind === 'error') this.hit('error', { g: 0.22 }); else this.hit('tap', { g: 0.42, rate: rnd(0.97, 1.03) });
  }
  /** The scratch between radio stations. */
  dial() { this.hit('flick', { g: 0.2, rate: 0.6 }); this.hit('scrape', { g: 0.12, rate: 2.2, at: 0.06 }); }

  // ------------------------------------------------------------------ what goes on
  update(dt, v, game) {
    this.acc += dt; if (this.acc < TICK) return; const h = Math.min(this.acc, 0.1); this.acc = 0; this.t += h;
    const st = game.state, rp = st === 'replay' ? game.replay : null, live = st === 'play' || !!rp && rp.playing !== false, slow = clamp(rp ? Math.abs(rp.speed ?? 1) : game.slow ?? 1, 0.2, 1.5);
    this.worldG.to(st === 'pause' ? 0.3 : 1, 0.15); this._ear(v, game); this._board(h, v, live, slow); this._weather(h, v, game, live); this._traffic(h, v, game);
    if (live && (this.probeT -= h) < 0) { this.probeT = 0.25; this._roof(v.p, game.world); } this.echo.to(live ? this.enc * 0.38 : 0, 0.2);
    this.air = live && v.mode === 'air' && v.airT > 0.45 ? ramp(0.45, 1.3, v.airT) : 0;
  }
  /** Where the listener is and which way is right. */
  _ear(v, game) { const m = game.r?.camera?.matrixWorld?.elements, L = this.earAt || (this.earAt = { p: [0, 0, 0], r: [1, 0, 0] }); if (m) { for (let i = 0; i < 3; i++) { L.p[i] = m[12 + i]; L.r[i] = m[i]; } } else { L.p = [...v.p]; L.r = [-v.f[2], 0, v.f[0]]; } }
  _board(h, v, live, slow) {
    const s = live ? v.speed * slow : 0, roll = v.mode === 'ground' && s > 0.25, R = ROLL[v.surf] || ROLL[0], pitch = clamp(0.62 + 0.052 * s, 0.6, 1.75) * (v.manual ? 1.1 : 1);
    if (roll) {
      const side = v.slide ? 0.5 : 1, lv = R[1] * (s < 11 ? (s / 11) ** 0.8 : 1 + (s - 11) * 0.018) * (v.manual ? 0.62 : 1) * side * 0.46;
      this.wheels.set(R[0], lv, pitch, clamp((900 + s * 620) * R[4], 500, 14000)); this.odo += s * h;
      if (R[2] && this.odo >= this.next && s > 0.8) {                                        // front truck, then back truck
        this.odo = 0; const even = v.surf === SURF.CONCRETE || v.surf === SURF.PAINT; this.next = Math.max(s * 0.11, R[2] * (even ? rnd(0.97, 1.03) : rnd(0.4, 1.7)));
        const g = R[3] * clamp(0.2 + s / 12, 0, 1.1) * 0.52, r = rnd(0.94, 1.08); if (v.manual >= 0) this.hit('clack', { g: v.manual ? g * 1.3 : g, rate: r }); if (v.manual <= 0) this.hit('clack', { g: g * 0.8, rate: r * 0.94, at: WHEELBASE / s });
      }
    } else this.wheels.set(null, 0);
    const car = live && v.kind === 'car', boat = live && v.kind === 'boat', heli = live && v.kind === 'heli', vr = clamp(Math.abs(v.pace) / 27), own = live && VOICES[v.kind]; if (own) this.ride.set('engine', own[0] + own[1] * vr, own[2] + own[3] * vr + (v.footAir > 0 ? 0.18 : 0), own[4] + own[5] * vr, 0.1); else if (boat) this.ride.set('engine', 0.3 + 0.36 * vr, 0.4 + 0.7 * vr + (v.footAir > 0 ? 0.4 : 0), 500 + 1500 * vr, 0.12); else if (car) this.ride.set('engine', 0.34 + 0.3 * vr, 0.62 + 1.05 * vr + (v.footAir > 0 ? 0.22 : 0), 700 + 2600 * vr, 0.08); else if (heli) this.ride.set('rotor', 0.12 + 0.5 * v.pace, 0.55 + 0.42 * v.pace + clamp(v.speed / 27) * 0.1 + clamp(v.v[1] / 10, -1, 1) * 0.06, 500 + 3000 * v.pace, 0.12); else if (live && v.kind === 'jet') { const k = clamp(Math.abs(v.pace) / 89), up = v.footAir > 0; this.ride.set('engine', up ? 0.34 + 0.3 * k : 0.14, up ? 1.7 + 1.1 * k : 0.9, 900 + 4200 * k, 0.1); } else this.ride.set(null, 0);
    const smooth = { rollConcrete: 1, rollPaint: 1.4, rollMetal: 0.8, rollWood: 0.6 }[R[0]] || 0; this.hum.g.to(roll ? 0.3 * smooth * ramp(2.5, 16, s) : 0, 0.05); this.hum.f.to(clamp(240 + 88 * s, 200, 3200), 0.06);
    if (live && v.mode === 'grind') {
      const wide = /^(L|R|UR|DR)$/.test(v.grind || ''), steel = v.surf === SURF.METAL, name = v.grindKind === 'coping' && !wide ? 'grindCoping' : wide ? 'slideWood' : steel ? 'grindMetal' : 'grindStone';
      this.edge.set(name, (0.2 + 0.4 * ramp(1, 10, s)) * (name === 'grindMetal' ? 0.56 : 0.66), clamp(0.74 + 0.036 * s, 0.7, 1.5), 1800 + 700 * s, 0.03);
    } else if (car) this.edge.set(v.skid ? 'slideWheels' : null, v.skid ? 0.34 : 0, 0.62, 1900, 0.04); else if (live && v.skid) this.edge.set('slideWheels', 0.08 + 0.12 * ramp(0.5, 6, s), 0.6 + 0.03 * s, 900 + 200 * s, 0.05); else if (roll && v.slide) this.edge.set('slideWheels', 0.1 + 0.34 * ramp(1.5, 11, s), clamp(0.8 + 0.03 * s, 0.8, 1.4), 1600 + 500 * s, 0.03); else this.edge.set(null, 0);
  }
  _weather(h, v, game, live) {
    const [x, y, z] = v.p, night = NIGHT[game.settings?.time] ?? 0, sp = live ? v.speed : 0, gust = 0.75 + 0.25 * Math.sin(this.t * 0.7) * Math.sin(this.t * 0.31 + 1), fall = live && v.mode === 'air' ? ramp(7, 24, -v.v[1]) : 0;
    const inside = clamp(1 - Math.max(CITY.x0 - x, x - CITY.x1, CITY.z0 - z, z - CITY.z1, 0) / 90), town = Math.max(inside, 0.8 * clamp(1 - Math.max(0, SOUTH.z0 - z) / 60) * (x < 300 ? 1 : 0)) * clamp(1.15 - y / 110), hill = clamp(y / 85) * (1 - inside * 0.4);
    this.wind.g.to((0.4 * ramp(4, 30, sp) ** 1.5 + 0.2 * fall + 0.03 + 0.13 * hill * gust + 0.05 * clamp((-250 - x) / 60)) * (live ? 1 : 0.6), 0.12); this.wind.f.to(300 + 34 * sp + 420 * fall + 90 * gust, 0.15);
    const shore = clamp(1 - Math.max(0, x + 366) / 175), river = 0.3 * clamp(1 - Math.max(0, RIVER.z0 - z, z - RIVER.z1, x - RIVER.x1) / 26) * clamp(1 - y / 12), r = this.earAt.r;
    this.beds.surf.g.to(0.27 * Math.max(shore ** 1.6, river) * clamp(1.2 - y / 90), 0.4); this.beds.surf.p?.to(clamp(-r[0], -1, 1) * 0.65 * (1 - river), 0.2);
    this.beds.city.g.to(0.085 * town * (1 - 0.35 * night), 0.5); this.beds.crickets.g.to(night > 0.1 ? 0.24 * night * clamp(1.05 - inside * 0.85 - shore * 0.7) : 0, 0.8);
    if ((this.gullT -= h) < 0) { this.gullT = rnd(4, 13); if (shore > 0.15 && night < 0.5) this.hit(Math.random() < 0.6 ? 'gull' : 'gull2', { g: 0.12 * shore * rnd(0.5, 1), rate: rnd(0.88, 1.15), pan: rnd(-0.9, 0.9) }); }
    if ((this.honkT -= h) < 0) { this.honkT = rnd(18, 55); if (town > 0.4 && y < 20) this.hit(Math.random() < 0.3 ? 'horn' : 'honk', { g: 0.035 * town, rate: rnd(0.75, 1.1), pan: rnd(-0.9, 0.9) }); }
  }
  /** The two nearest engines and the nearest train car: level, side and a little doppler. */
  _traffic(h, v, game) {
    const boxes = game.data?.world?.boxes || game.world?.boxes || [], L = this.earAt, still = game.state === 'pause', far = (b) => Math.hypot(b.x - L.p[0], b.y - L.p[1], b.z - L.p[2]);
    if ((this.pickT -= h) < 0) {
      this.pickT = 0.15; const best = [null, null, null], bd = [55, 55, 150];
      for (const b of boxes) { const d = far(b); if (b.horn > 0 && !still) { if (!this.horns.has(b)) { this.horns.add(b); this._horn(b, d, L); } } else this.horns.delete(b); if (b.kind === 'whale' || b.kind === 'duck') continue; if (b.kind === 'train') { if (d < bd[2]) { bd[2] = d; best[2] = b; } } else if (d < bd[0]) { best[1] = best[0]; bd[1] = bd[0]; best[0] = b; bd[0] = d; } else if (d < bd[1]) { best[1] = b; bd[1] = d; } }
      for (const m of this.motors) {
        const list = m.train ? [best[2]] : [best[0], best[1]]; if (m.train && list[0]) { m.box = list[0]; continue; }        // carriages all sound alike: hop between them freely
        if (m.box && list.includes(m.box)) continue; if (m.box && m.g.v > 0.004) { m.box = null; m.g.to(0, 0.08); continue; }
        m.box = list.find((b) => b && !this.motors.some((o) => o !== m && o.box === b)) || null; if (m.box) m.tone = m.box.kind === 'bus' ? 0.66 : m.box.kind === 'boat' ? 0.5 : 0.88 + ((m.box.hx * 97 + m.box.hz * 31) % 1) * 0.3;
      }
    }
    for (const m of this.motors) {
      const b = m.box; if (!b) { m.g.to(0, 0.1); continue; } const d = Math.max(1, far(b)), ux = (b.x - L.p[0]) / d, uz = (b.z - L.p[2]) / d, sp = Math.hypot(b.vx || 0, b.vz || 0), away = still ? 0 : ((b.vx || 0) - v.v[0]) * ux + ((b.vz || 0) - v.v[2]) * uz;
      const near = m.train ? 1 / (1 + (d / 26) ** 2) : 1 / (1 + (d / 7) ** 2), g = m.train ? 0.85 * near * (0.15 + 0.85 * ramp(0.5, 9, sp)) : 0.42 * near * (0.4 + 0.6 * ramp(0, 10, sp)) * (b.kind === 'bus' ? 1.4 : 1);
      m.g.to(still ? g * 0.5 : g, 0.09); m.p?.to(clamp((ux * L.r[0] + uz * L.r[2]) * 0.85 * clamp(d / 5), -1, 1), 0.08); m.r.to(clamp((m.train ? 0.55 + 0.045 * sp : m.tone * (0.7 + 0.045 * sp)) * SOUND_SPEED / (SOUND_SPEED + clamp(away, -40, 40) * 1.6), 0.4, 2), 0.08);
    }
  }
  _horn(b, d, L) { if (d < 60) this.hit('honk', { g: 0.3 / (1 + (d / 12) ** 2), rate: (b.kind === 'bus' ? 0.7 : 0.9 + ((b.hx * 53 + b.hz * 17) % 1) * 0.28), pan: ((b.x - L.p[0]) * L.r[0] + (b.z - L.p[2]) * L.r[2]) / Math.max(4, d) }); }
  /** Rays up and to both sides: bridges, tunnels and pipes answer back. */
  _roof(p, w) { if (!w?.raycast) return; let e = 0; for (const [dx, dy, k] of [[0, 1, 0.55], [0.64, 0.768, 0.22], [-0.64, 0.768, 0.22]]) if (w.raycast(p[0], p[1] + 1.1, p[2], dx, dy, 0, 13, this.hit3)) e += k * (1 - this.hit3.t / 15); this.enc = clamp(e * 1.15); }
}
