// The radio: plays the tunes in stations.js. Drums and keys are short drawn samples, basses, leads and guitars are live oscillators.
// Notes are scheduled a little ahead of the clock, so a slow frame never makes the band stumble.
import { hz } from './dsp.js';
import { room, keyAt, keyNames } from './instruments.js';
import { STATIONS } from './stations.js';

const AHEAD = 0.4;                  // seconds scheduled in advance
const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const CHORDS = { m9: [0, 3, 7, 10, 14], m11: [0, 3, 7, 10, 17], m7: [0, 3, 7, 10], maj9: [0, 4, 7, 11, 14], maj7: [0, 4, 7, 11], 9: [0, 4, 7, 10, 14], 13: [0, 4, 10, 14, 21], '7#9': [0, 4, 10, 15], '9sus': [0, 5, 7, 10, 14], 69: [0, 4, 7, 9, 14], 5: [0, 7, 12], '': [0, 4, 7], m: [0, 3, 7] };
const LOUD = { x: 1, X: 1.2, o: 0.6, '-': 0.3 };

// ---------------------------------------------------------------- reading the score
const memo = (fn) => { const m = new Map(); return (s) => { if (!m.has(s)) m.set(s, fn(s)); return m.get(s); }; };
const pc = (s) => PC[s[0].toLowerCase()] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);
export const chord = memo((s) => { const [, root, q] = /^([A-G][b#]?)(.*)$/.exec(s), iv = CHORDS[q]; if (!iv) throw new Error(`unknown chord ${s}`); return { root: (pc(root) + 12) % 12, iv, t: iv[1], s: iv.find((v) => v === 10 || v === 11) ?? 9 }; });
/** 'Fm9 Bbm9/C13' -> chords per half bar. */
export const prog = memo((s) => s.trim().split(/\s+/).flatMap((b) => { const [a, c] = b.split('/'); return [chord(a), chord(c || a)]; }));
/** 'x..o|....': one letter per sixteenth, '_' holds. Returns {len, at:[event or undefined]}. */
export const beat = memo((s) => { const c = s.replace(/[|\s]/g, ''), at = []; let last = null; for (let i = 0; i < c.length; i++) { if (c[i] === '_' && last) last.dur++; else if (c[i] !== '.') at[i] = last = { ch: c[i], vel: LOUD[c[i]] ?? 1, dur: 1 }; else last = null; } return { len: c.length, at }; });
/** Melodies: bars split by '|', any even number of tokens per bar. '_' holds, '.' rests, '~' slides, '!' leans on a note, ',' ghosts it. */
export const line = memo((s) => {
  const at = []; let n = 0, last = null;
  for (const bar of s.split('|')) { const tk = bar.trim().split(/\s+/), k = 16 / tk.length; if (!Number.isInteger(k)) throw new Error(`bar of ${tk.length}: ${bar}`); for (const w of tk) { if (w === '_') { if (last) last.dur += k; } else if (w === '.') last = null; else { const [, sl, name, ac] = /^(~?)([a-zA-Z][#b]?\d?)([!,]?)$/.exec(w), oct = /\d$/.exec(name); at[n] = last = { slide: !!sl, dur: k, vel: ac === '!' ? 1.2 : ac === ',' ? 0.5 : 0.9, midi: oct ? pc(name) + 12 * (Number(oct[0]) + 1) : null, deg: oct ? null : name }; } n += k; } }
  return { len: n, at };
});
const into = (p, lo) => lo + (((p - lo) % 12) + 12) % 12;
/** Close voicing inside one octave from `lo`; the bass has the root, so rich chords leave it out. */
const voice = (c, tr, lo) => (c.iv.length > 3 && c.iv.includes(14) ? c.iv.slice(1) : c.iv).map((i) => into(c.root + tr + i, lo)).sort((a, b) => a - b);

// ---------------------------------------------------------------- live instruments
const curve = (k, bias = 0) => { const c = new Float32Array(1025), z = Math.tanh(bias * k); for (let i = 0; i < 1025; i++) c[i] = (Math.tanh(((i / 512) - 1) * k + bias * k) - z) / Math.tanh(k); return c; };
const gain = (ctx, v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
const filter = (ctx, type, f, q, to, db = 0) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = db; if (to) b.connect(to); return b; };
const pan = (ctx, v, to) => { if (!v || !ctx.createStereoPanner) return to; const p = ctx.createStereoPanner(); p.pan.value = v; p.connect(to); return p; };

/** One-voice synth that can slide. o: { osc: [[type, semitones, level, cents]], cut, env, q, att, dec, sus, rel, glide, drive, vib, talk } */
class Mono {
  constructor(ctx, out, o, t) {
    this.o = o; const post = gain(ctx, o.level ?? 1, out), tone = filter(ctx, 'lowpass', o.cut, o.q ?? 1, post); let head = tone;
    if (o.talk) { this.f1 = filter(ctx, 'bandpass', 400, 3.2, post); this.f2 = filter(ctx, 'bandpass', 1100, 4.5, gain(ctx, 0.8, post)); }
    if (o.drive) { head = ctx.createWaveShaper(); head.curve = curve(o.drive, 0.12); head.connect(tone); if (o.talk) { head.connect(this.f1); head.connect(this.f2); } }
    this.tone = tone.frequency; const src = gain(ctx, 0, head); this.amp = src.gain;
    this.osc = o.osc.map(([type, semi, lv, cents = 0]) => { const s = ctx.createOscillator(); s.type = type; s.detune.value = cents; s.connect(gain(ctx, lv, src)); s.start(t); return { s, k: 2 ** (semi / 12) }; });
    if (o.vib) { this.lfo = ctx.createOscillator(); this.lfo.frequency.value = 5.3; this.dep = gain(ctx, 0); this.lfo.connect(this.dep); for (const v of this.osc) this.dep.connect(v.s.detune); this.lfo.start(t); }
  }
  note(t, dur, midi, vel, slide, say = 0) {
    const o = this.o, f = hz(midi), att = o.att ?? 0.004;
    for (const { s, k } of this.osc) { if (slide) s.frequency.setTargetAtTime(f * k, t, o.glide ?? 0.04); else s.frequency.setValueAtTime(f * k, t); }
    this.amp.setTargetAtTime(vel * (slide ? o.sus ?? 0.7 : 1), t, att); if (!slide) this.amp.setTargetAtTime(vel * (o.sus ?? 0.7), t + att * 4, o.dec ?? 0.12); this.amp.setTargetAtTime(0, t + dur, o.rel ?? 0.02);
    if (o.env && !slide) { this.tone.setTargetAtTime(o.cut + o.env * vel, t, 0.004); this.tone.setTargetAtTime(o.cut, t + 0.02, o.dec ?? 0.12); }
    if (this.f1) { const [a, b, c, d] = TALK[say % TALK.length]; this.f1.frequency.setValueAtTime(a, t); this.f1.frequency.setTargetAtTime(c, t + 0.015, 0.045); this.f2.frequency.setValueAtTime(b, t); this.f2.frequency.setTargetAtTime(d, t + 0.015, 0.055); }
    if (this.dep) { this.dep.gain.setTargetAtTime(0, t, 0.02); if (dur > 0.32) this.dep.gain.setTargetAtTime(o.vib, t + 0.2, 0.14); }
  }
  stop(t) { for (const { s } of this.osc) s.stop(t); this.lfo?.stop(t); }
}
/** Mouth shapes for the talking bass: first and second resonance, from and to. */
const TALK = [[310, 760, 690, 1180], [660, 1150, 330, 820], [300, 900, 420, 1950], [420, 1800, 640, 1100]];

/** Two guitars, one in each ear, a shade out of tune with each other, both through a cooked amplifier. */
class Fuzz {
  constructor(ctx, out, level, t) {
    this.gate = []; this.cab = []; this.osc = [];
    for (const [side, cents] of [[-0.75, -5], [0.75, 6]]) {
      const post = gain(ctx, level, pan(ctx, side, out)), low = filter(ctx, 'highpass', 105, 0.7, post), body = filter(ctx, 'peaking', 1900, 0.8, low, 4), cab = filter(ctx, 'lowpass', 4300, 0.8, body), amp = ctx.createWaveShaper(); amp.curve = curve(5.5, 0.07); amp.oversample = '2x'; amp.connect(cab);
      const pre = gain(ctx, 0, amp); this.gate.push(pre.gain); this.cab.push(cab.frequency);
      for (const [semi, lv, c] of [[0, 0.5, 0], [7.02, 0.4, 2], [12, 0.26, -3]]) { const s = ctx.createOscillator(); s.type = 'sawtooth'; s.detune.value = cents + c; s.connect(gain(ctx, lv, pre)); s.start(t); this.osc.push({ s, k: 2 ** (semi / 12) }); }
    }
  }
  strike(t, dur, midi, vel, mute) {
    const f = hz(midi); for (const { s, k } of this.osc) s.frequency.setValueAtTime(f * k, t);
    this.gate.forEach((g, i) => { const at = t + i * 0.007; g.setTargetAtTime(vel, at, 0.002); if (mute) g.setTargetAtTime(0, at + 0.03, 0.035); else { g.setTargetAtTime(vel * 0.6, at + 0.05, 0.5); g.setTargetAtTime(0, t + dur - 0.012, 0.006); } this.cab[i].setTargetAtTime(mute ? 1100 : 4300, at, 0.004); });
  }
  stop(t) { for (const { s } of this.osc) s.stop(t); }
}

// ---------------------------------------------------------------- one tune playing
class Deck {
  constructor(radio, song, st, turn, t0) {
    const { ctx } = radio, S = st.sound; this.r = radio; this.ctx = ctx; this.song = song; this.st = st; this.t0 = t0; this.sd = 15 / song.bpm; this.i = 0; this.turn = turn; this.tr = [0, 2, -2, 3][turn % 4]; this.rnd = 7 + turn * 13; this.say = 0;
    this.out = gain(ctx, (S.level ?? 1) * (song.level ?? 1), radio.bus); this.tone = filter(ctx, 'lowpass', 19000, 0.9, this.out); this.wet = gain(ctx, 1, radio.verb); this.pump = gain(ctx, 1, this.tone); this.drums = gain(ctx, S.drums ?? 1, this.tone); this.lanes = {}; this.buses = {};
    this.delay = ctx.createDelay(1.2); this.delay.delayTime.value = this.sd * 3; const fb = gain(ctx, 0.34, this.delay), dl = filter(ctx, 'lowpass', 2300, 0.5, fb); this.delay.connect(dl); dl.connect(this.pump); dl.connect(gain(ctx, 0.4, this.wet));
    const bus = (g, p, verb, echo) => { const b = gain(ctx, g), q = pan(ctx, p, this.pump); b.connect(q); if (verb) b.connect(gain(ctx, verb, this.wet)); if (echo) b.connect(gain(ctx, echo, this.delay)); return b; };
    this.live = []; const start = Math.max(t0, ctx.currentTime);
    if (S.bass) this.live.push(this.bass = new Mono(ctx, bus(1, 0, 0, 0), { ...S.bass, ...song.bassSound }, start));
    if (S.lead) this.live.push(this.lead = new Mono(ctx, bus(S.leadGain ?? 0.3, 0.12, 0.3, 0.32), { ...S.lead, ...song.leadSound }, start));
    if (S.fuzz) this.live.push(this.fuzz = new Fuzz(ctx, bus(1, 0, 0.1, 0), S.fuzz, start));
    this.keysBus = (inst) => (this.buses[inst] ??= bus(...S.keys[inst]));
    let bars = 0; this.form = song.form.map((x) => { const f = { ...x, from: bars * 16 }; bars += x.n; return f; }); this.steps = bars * 16; this.sec = 0; this.end = t0 + this.steps * this.sd;
    if (S.dust) { this.dust = ctx.createBufferSource(); this.dust.buffer = radio.bank.get(ctx, 'vinyl'); this.dust.loop = true; this.dust.connect(gain(ctx, S.dust, this.out)); this.dust.start(start); }
  }
  /** Every drawn sound this tune needs. */
  static needs(song, st) {
    const S = st.sound, set = new Set(Object.values(S.kit).map((k) => k[0])); if (S.dust) set.add('vinyl'); if (song.form.some((f) => f.rise)) set.add('riser'); for (const k of [song.keys, song.pad, song.top, S.hit]) if (k) for (const n of keyNames(k)) set.add(n); return [...set];
  }
  _r() { this.rnd = (this.rnd * 16807) % 2147483647; return this.rnd / 2147483647; }
  _src(name, t, rate, to, stop) { const s = this.ctx.createBufferSource(); s.buffer = this.r.bank.get(this.ctx, name); s.playbackRate.value = rate; s.connect(to); s.start(t); if (stop) s.stop(stop); this.r.live++; s.onended = () => { this.r.live--; s.disconnect(); }; return s; }
  hit(ln, t, vel) {
    const k = this.st.sound.kit[ln]; if (!k) return; const [name, g, p = 0, verb = 0] = k;
    let L = this.lanes[ln]; if (!L) { L = this.lanes[ln] = { in: gain(this.ctx, g) }; L.in.connect(pan(this.ctx, p, this.drums)); if (verb) L.in.connect(gain(this.ctx, verb, this.wet)); }
    const v = gain(this.ctx, vel * (0.92 + 0.16 * this._r()), L.in); this._src(name, t, 1 + (this._r() - 0.5) * 0.03, v);
    if (ln === 'o') this.open = v.gain; else if (ln === 'h' && this.open) { this.open.setTargetAtTime(0, t, 0.012); this.open = null; }
    if (ln === 'k') { const d = this.st.sound.pump; if (d) { this.pump.gain.setTargetAtTime(1 - d, t, 0.005); this.pump.gain.setTargetAtTime(1, t + 0.07, this.sd * 0.75); } }
  }
  /** Notes together on a drawn keyboard; one envelope for the whole hand. */
  hand(inst, t, dur, notes, vel) {
    const g = this.ctx.createGain(); g.connect(this.keysBus(inst)); g.gain.setValueAtTime(vel, t); g.gain.setTargetAtTime(0, t + dur, 0.05);
    for (const m of notes) { const [n, rate] = keyAt(inst, m); this._src(n, t + this._r() * 0.006, rate, g, t + dur + 0.35); }
  }
  /** Bass notes are written relative to the chord, so one line fits every bar. */
  low(c, next, d) { const S = this.st.sound, r = into(c.root + this.tr, this.song.low ?? S.low ?? 31); switch (d) { case 'r': return r; case 'o': return r + 12; case 'f': return r + 7; case 't': return r + c.t; case 's': return r + c.s; case 'F': return r - 5; case 'S': return r + c.s - 12; default: { let q = into(next.root + this.tr, r - 6); if (d === 'N') q += 2; else q -= 1; return q; } } }
  chordAt(i) { const f = this.form.filter((x) => x.from <= i).pop() || this.form[0], p = prog(this.song.prog[f.p]); return p[Math.floor((i - f.from) / 8) % p.length]; }
  get section() { return this.form[this.sec]; }

  /** Schedule sixteenth number i at its time. */
  step(i) {
    const { song, sd } = this; while (this.sec < this.form.length - 1 && i >= this.form[this.sec + 1].from) this.sec++;
    const f = this.form[this.sec], n = i - f.from, left = f.n * 16 - n, sw = song.swing ?? 0.5, t = this.t0 + i * sd + (i & 1 ? (sw - 0.5) * 2 * sd : 0), hum = this.st.sound.loose ? (this._r() - 0.4) * this.st.sound.loose : 0;
    const p = prog(song.prog[f.p]), c = p[Math.floor(n / 8) % p.length], next = p[(Math.floor(n / 8) + 1) % p.length];
    if (n === 0) this._enter(f, t);
    if (f.rise && left === Math.round(3.6 / sd / 4) * 4) { const g = gain(this.ctx, f.rise, this.out); this._src('riser', t, 3.6 / (left * sd), g); }
    const fill = f.fill && left <= 8 ? song.fills[f.fill] : null;
    for (const d of fill ? [fill] : (f.d || '').split(' ')) { const lanes = typeof d === 'string' ? song.drums[d] : d; if (lanes) for (const ln in lanes) { const b = beat(lanes[ln]), e = b.at[(fill ? 8 - left : n) % b.len]; if (e) this.hit(ln, Math.max(0, t + hum * (ln === 'k' ? 0.4 : 1)), e.vel * (fill ? 0.75 + 0.05 * (8 - left) : 1)); } }
    if (f.b) { const b = line(song.bass[f.b]), e = b.at[n % b.len]; if (e) this.bass.note(t, e.dur * sd * 0.94, e.deg ? this.low(c, next, e.deg) : e.midi + this.tr, e.vel, e.slide, this.say++ * 5 + (e.dur > 2 ? 2 : 0)); }
    if (f.k) { const b = beat(song.comp[f.k]), e = b.at[n % b.len]; if (e) this.hand(song.keys, t + Math.abs(hum), e.dur * sd * 0.95 + 0.02, voice(c, this.tr, song.mid ?? 55), e.vel * 0.5); }
    if (f.v && n % 16 === 0) { const two = p[(Math.floor(n / 8) + 1) % p.length] !== c, V = (q) => voice(q, this.tr, (song.mid ?? 55) - 2); this.hand(song.pad, t, sd * (two ? 8 : 16) * 0.99, V(c), 0.4 * f.v); if (two) this.hand(song.pad, t + sd * 8, sd * 7.9, V(next), 0.4 * f.v); }
    if (f.m) { const b = line(song.tops[f.m]), e = b.at[n % b.len]; if (e) this.hand(song.top, t, Math.max(0.12, e.dur * sd), [e.midi + this.tr], e.vel * 0.7); }
    if (f.l) { const b = line(song.leads[f.l]), e = b.at[n % b.len]; if (e) this.lead.note(t, e.dur * sd * 0.96, e.midi + this.tr, e.vel, e.slide); }
    if (f.g) this._guitar(f, n, t, c);
  }
  _guitar(f, n, t, c) { const g = beat(this.song.riffs[f.g]), at = n % g.len, e = g.at[at]; if (!e || e.ch === '-') return; let d = 1; while (d < 32 && at + d < g.len && !g.at[at + d]) d++; d = Math.min(d, f.n * 16 - n); this.fuzz.strike(t, d * this.sd, into(c.root + this.tr, 40), e.ch === 'm' ? 0.75 : 1, e.ch === 'm'); }
  _enter(f, t) {
    const p = this.tone.frequency, end = t + f.n * 16 * this.sd; if (f.cut) { p.setValueAtTime(f.cut[0], t); p.exponentialRampToValueAtTime(f.cut[1], end - 0.05); } else p.setValueAtTime(19000, t);
    if (f.crash) this.hit('z', t, f.crash);
  }
  /** Fade (or let ring) and take the nodes apart. */
  stop(t, tail = 0.25) { if (this.dead) return; this.dead = true; this.out.gain.setTargetAtTime(0, t, tail / 4); this.wet.gain.setTargetAtTime(0, t, tail / 4); const end = t + tail * 1.6; for (const v of this.live) v.stop(end); this.dust?.stop(end); const last = this.live[0]?.osc[0].s; if (last) last.onended = () => { this.out.disconnect(); this.wet.disconnect(); this.delay.disconnect(); }; }
}

// ---------------------------------------------------------------- the radio
/** Each visit starts on a different tune. */
const FIRST = STATIONS.map((s) => Math.floor(Math.random() * s.songs.length));
/** Draw the first tune's sounds while the game loads, so the radio plays as soon as it is switched on. */
export const warm = (bank, i) => { const s = STATIONS[i]; if (s) bank.want(Deck.needs(s.songs[FIRST[i]], s)); };
export class Radio {
  constructor(ctx, out, bank) {
    this.ctx = ctx; this.bank = bank; this.live = 0; this.st = -1; this.deck = null; this.pos = [...FIRST]; this.turns = STATIONS.map(() => 0);
    this.vol = gain(ctx, 0.5, out); this.dim = filter(ctx, 'lowpass', 15000, 0.6, this.vol); this.shelf = filter(ctx, 'highshelf', 3000, 0.7, this.dim, 2); this.bus = filter(ctx, 'highpass', 32, 0.7, this.shelf);
    this.verb = ctx.createConvolver(); this.verb.normalize = false; const [l, r] = room(), b = ctx.createBuffer(2, l.length, ctx.sampleRate); b.getChannelData(0).set(l); b.getChannelData(1).set(r); this.verb.buffer = b; this.wetOut = gain(ctx, 0.75, this.bus); this.verb.connect(this.wetOut);
  }
  /** i: station number, or -1 for off. */
  tune(i, now = this.ctx.currentTime) { if (i === this.st) return; this.st = STATIONS[i] ? i : -1; if (this.deck) { this.deck.stop(now); this.deck = null; } this.gap = now + 0.45; if (this.st >= 0) this._line(); }
  /** Draw what the current and the next tune need. */
  _line() { const s = STATIONS[this.st], k = this.pos[this.st]; this.song = s.songs[k % s.songs.length]; this.bank.want(Deck.needs(s.songs[(k + 1) % s.songs.length], s)).want(this.needs = Deck.needs(this.song, s), true).start(); }
  skip(now = this.ctx.currentTime) { if (this.st < 0) return; this.deck?.stop(now); this.deck = null; this.gap = now + 0.3; this._advance(); }
  _advance() { const s = STATIONS[this.st]; if (++this.pos[this.st] % s.songs.length === 0) this.turns[this.st]++; this._line(); }
  get playing() { return this.st < 0 ? null : { station: STATIONS[this.st].name, track: this.song.name }; }
  pump(now = this.ctx.currentTime, ahead = AHEAD) {
    if (this.st < 0) return;
    if (!this.deck) { if (now + ahead < this.gap || !this.bank.ready(this.needs)) return; this.deck = new Deck(this, this.song, STATIONS[this.st], this.turns[this.st], Math.max(this.gap, now + 0.08)); }
    const d = this.deck, due = d.t0 + d.i * d.sd; if (due < now - 0.02) { const late = now + 0.05 - due; d.t0 += late; d.end += late; }     // we were asleep: pick up from here, do not cram
    while (d.i < d.steps && d.t0 + d.i * d.sd < now + ahead) d.step(d.i++);
    if (d.i >= d.steps && now > d.end - 0.1) { d.stop(d.end + 0.9, 1.1); this.deck = null; this.gap = d.end + d.sd * 8; this._advance(); }
  }
  duck(on, t = this.ctx.currentTime) { this.dim.frequency.setTargetAtTime(on ? 520 : 15000, t, on ? 0.09 : 0.16); }
  /** 0..1: brighter and a touch wetter while hanging in the air. */
  air(k, t = this.ctx.currentTime) { this.shelf.gain.setTargetAtTime(2 + k * 4, t, 0.12); this.wetOut.gain.setTargetAtTime(0.75 + k * 0.5, t, 0.12); }
  /** A big combo gets a chord from the band, on the next eighth. */
  stab(size, now = this.ctx.currentTime) {
    const d = this.deck; if (!d) return; const i = Math.ceil((now + 0.03 - d.t0) / d.sd / 2) * 2; if (i < 0 || i >= d.steps) return; const t = d.t0 + i * d.sd, S = d.st.sound;
    if (S.hit) d.hand(S.hit, t, 0.28, voice(d.chordAt(i), d.tr, 62), 0.5 * size); if (S.kit.y) d.hit('y', t, size); if (S.kit.z) d.hit('z', t, 0.55 * size);
  }
  /** Notes for effects that should sit in tune with the radio: step n of a five-note scale. */
  scale(n) { const s = this.st >= 0 ? this.song : null, k = s ? pc(s.key) + (this.deck?.tr ?? 0) : 0, minor = s ? s.key.endsWith('m') : false, five = minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9]; return into(k, 0) + five[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5); }
}
