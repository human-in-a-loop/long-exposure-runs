// The band: drum hits and keyboard notes drawn into arrays, like the sound effects. Basses, leads and guitars are live
// oscillators in music.js because they slide.
import { SR, mono, noise, hz, filt, modes, burst, osc, sine, saw, pulse, drive, mix, env, finish, loop, noisy, thin, shape } from './dsp.js';

const kick = (f0, f1, tau, len, click, k) => () => { const x = mono(len); osc(x, 0, len, (t) => f1 + (f0 - f1) * Math.exp(-t / tau), (t) => Math.min(1, t / 0.0015) * Math.exp(-t / (len * 0.34)), sine); burst(x, 0, { a: click, t60: 0.014, f: 2600, q: 0.6, seed: 3, att: 0.0003 }); burst(x, 0, { a: click * 0.7, t60: 0.03, type: 'lp', f: 700, seed: 4 }); return finish(drive(x, k), 0.95, 0.04); };
const snare = (f, tone, t60, bright, seed) => () => { const x = mono(t60 + 0.12); modes(x, 0, [[f, tone, 0.12], [f * 1.61, tone * 0.6, 0.08]]); burst(x, 0, { a: 1, t60, type: 'hp', f: 1400, seed }); burst(x, 0, { a: bright, t60: t60 * 0.55, f: 4300, q: 0.7, seed: seed + 1 }); burst(x, 0, { a: 0.9, t60: 0.02, f: 1900, seed: seed + 2, att: 0.0003 }); return finish(drive(x, 1.3), 0.9, 0.04); };
/** Cymbals and hats: clashing square partials with hiss, everything low cut away. */
const metal = (len, t60, hp, seed, hiss = 0.7, att = 0.0005) => () => { const x = mono(len), r = noise(seed); for (const f of [317, 421.7, 546.3, 688.1, 803.9, 1044.7]) osc(x, 0, len, () => f * (1 + r() * 0.01) * 5.1, () => 0.22, pulse(0.5)); mix(x, noisy(len, seed), hiss); filt(x, 'hp', hp, 0.8); filt(x, 'hp', hp * 0.8, 0.7); env(x, (t) => Math.min(1, t / att) * 0.001 ** (t / t60)); return finish(x, 0.8, len * 0.2); };
const clap = (seed) => () => { const x = mono(0.32); for (const [at, a] of [[0, 0.7], [0.011, 0.8], [0.021, 0.75], [0.031, 1]]) burst(x, at, { a, t60: at > 0.03 ? 0.2 : 0.018, f: 1350, q: 0.9, seed: seed + at * 1e3, att: 0.0004 }); burst(x, 0.031, { a: 0.3, t60: 0.13, type: 'hp', f: 4200, seed: seed + 7 }); return finish(drive(x, 1.4), 0.85, 0.05); };
const skin = (f, t60, slap) => () => { const x = mono(t60 + 0.08); osc(x, 0, t60 + 0.06, (t) => f * (1 + 0.28 * Math.exp(-t / 0.02)), (t) => Math.min(1, t / 0.001) * 0.001 ** (t / t60), sine); modes(x, 0, [[f * 1.59, 0.35, t60 * 0.5], [f * 2.3, 0.18, t60 * 0.35]]); burst(x, 0, { a: slap, t60: 0.02, f: 1700, seed: 6 }); return finish(drive(x, 1.2), 0.85, 0.04); };

export const DRUMS = {
  kickH: kick(230, 53, 0.026, 0.36, 0.55, 1.8), kickF: kick(170, 57, 0.02, 0.3, 0.7, 1.7), kickP: kick(230, 62, 0.014, 0.22, 1.1, 1.9),
  snareH: snare(196, 0.6, 0.16, 0.5, 20), snareF: snare(178, 0.9, 0.19, 0.35, 30), snareP: snare(212, 1, 0.2, 0.7, 40),
  clap: clap(50), hatH: metal(0.07, 0.05, 7600, 60), openH: metal(0.34, 0.3, 7000, 61), hatF: metal(0.06, 0.045, 6800, 62, 0.9), openF: metal(0.3, 0.26, 6200, 63, 0.9),
  hatP: metal(0.13, 0.11, 5600, 64), openP: metal(0.42, 0.42, 5000, 65), ride: metal(0.7, 0.75, 5200, 66, 0.25), crash: metal(1.9, 1.7, 3300, 67, 1.1, 0.002),
  shaker: () => { const x = noisy(0.12, 70); filt(x, 'bp', 6200, 1); env(x, (t) => Math.min(1, t / 0.022) * Math.max(0, 1 - t / 0.115) ** 2); return finish(x, 0.7); },
  tamb: () => { const x = mono(0.16), r = noise(71); for (let i = 0; i < 9; i++) burst(x, 0.012 * Math.abs(r()) + i * 0.004, { a: 0.6, t60: 0.05 + 0.05 * Math.abs(r()), f: 7600 + 1900 * r(), q: 5, seed: 72 + i }); return finish(x, 0.75, 0.04); },
  rim: () => { const x = mono(0.09); modes(x, 0, [[486, 0.5, 0.04], [1690, 1, 0.035], [2480, 0.4, 0.025]]); burst(x, 0, { a: 0.5, t60: 0.008, type: 'hp', f: 2500, seed: 5 }); return finish(x, 0.8); },
  block: () => { const x = mono(0.14); modes(x, 0, [[742, 1, 0.09], [1318, 0.45, 0.05], [2203, 0.15, 0.03]]); return finish(x, 0.8); },
  hiConga: skin(318, 0.2, 0.7), loConga: skin(212, 0.28, 0.4), tomHi: skin(172, 0.3, 0.7), tomLo: skin(112, 0.38, 0.6),
  /** A few friends in the garage shouting one syllable: rough voices through an "ey" shaped mouth. */
  hey: () => { const x = mono(0.4), r = noise(80); for (let i = 0; i < 6; i++) { const f = 165 * (1 + 0.32 * r()), at = 0.012 * Math.abs(r()); osc(x, at, 0.38, (t) => f * (1.12 - 0.45 * t) * (1 + 0.02 * Math.sin(t * 190 + i)), (t) => Math.min(1, t / 0.02) * Math.max(0, 1 - t / 0.37) ** 1.3 * 0.4, saw); } mix(x, noisy(0.38, 81), 0.12); env(x, (t) => Math.min(1, t / 0.01) * Math.max(0, 1 - t / 0.39)); const y = filt(x.slice(), 'bp', (t) => 640 - 380 * t, 3.5), z = filt(x.slice(), 'bp', (t) => 1750 + 900 * t, 5); mix(y, z, 0.8); mix(y, filt(x, 'bp', 2900, 4), 0.5); return finish(drive(y, 1.5), 0.85, 0.05); },
  riser: () => { const x = noisy(3.6, 83); filt(x, 'bp', (t) => 300 * 2 ** (t * 1.35), 1.3); env(x, (t) => (t / 3.6) ** 2.2); return finish(x, 0.7, 0.03); },
  vinyl: () => { const x = noisy(4.2, 84), r = noise(85); filt(x, 'bp', 2600, 0.4); shape(x, (v) => v * 0.05); for (let i = 0; i < 46; i++) burst(x, Math.abs(r()) * 4.1, { a: 0.25 + 0.75 * Math.abs(r()) ** 3, t60: 0.004, f: 2300 + 1500 * r(), seed: 90 + i, att: 0.0002 }); return loop(x, 0.2, 0.05); },
};

/** Keyboard voices: one note at `f` hertz. Drawn every five semitones and shifted in between. */
const KEYS = {
  tines: (f) => { const x = mono(2.4), k = Math.min(1, 300 / f); modes(x, 0, [[f, 1, 2.4], [f * 1.0022, 0.5, 2.2], [f * 2.001, 0.42 * k + 0.12, 1.3], [f * 3.0, 0.26 * k, 0.9], [f * 4.01, 0.16 * k, 0.6], [f * 7.13, 0.2, 0.2], [f * 11.9, 0.09, 0.08]]); burst(x, 0, { a: 0.08, t60: 0.02, f: 1400, seed: 3 }); shape(x, (v) => Math.tanh(v * 1.35 + 0.2)); filt(x, 'peak', 1700, 0.7, 3); filt(x, 'lp', 5600, 0.6); return thin(finish(x, 0.8, 0.5, 0.001), 2); },
  organ: (f) => { const x = mono(1.8); modes(x, 0, [[0.5, 0.55], [1, 1], [1.5, 0.5], [2, 0.5], [3, 0.3], [4, 0.28], [6, 0.14], [8, 0.08]].map(([m, a]) => [f * m, a, 12])); modes(x, 0, [[f * 3, 0.5, 0.4]]); burst(x, 0, { a: 0.18, t60: 0.008, f: 2800, seed: 3 }); drive(x, 0.8); filt(x, 'lp', 4600, 0.6); return thin(finish(x, 0.8, 0.3, 0.003), 2); },
  // Drawn an octave up and played at half speed: half the work for a sound that has no top end anyway.
  pad: (f) => { const x = mono(2), g = (t) => Math.min(1, t / 0.08) * Math.min(1, Math.max(0, 2 - t) / 0.6) * 0.33; [0.9945, 1.0005, 1.0062].forEach((d, i) => osc(x, 0, 2, (t) => 2 * f * d * (1 + 0.0016 * Math.sin(t * 8.2 + i * 2)), g, saw)); filt(x, 'lp', 2 * Math.min(2600, 900 + f * 3), 0.6); filt(x, 'hp', 300, 0.7); return { x: finish(x, 0.8, 0.2, 0.002), rate: SR / 2 }; },
  vox: (f) => { const x = mono(0.75); for (const d of [0.996, 1.005]) osc(x, 0, 0.74, (t) => f * d * (1 - 0.05 * Math.exp(-t * 28)), (t) => Math.min(1, t / 0.022) * Math.min(1, Math.max(0, 0.72 - t) / 0.4) * 0.5, saw); const y = filt(x.slice(), 'bp', (t) => 520 + 260 * Math.min(1, t * 9), 4.5); mix(y, filt(x.slice(), 'bp', 1180, 6), 0.7); mix(y, filt(x, 'bp', 2650, 7), 0.32); return thin(finish(drive(y, 1.4), 0.8, 0.05), 2); },
  vibes: (f) => { const x = mono(1.8); modes(x, 0, [[f, 1, 1.7], [f * 3.98, 0.24, 0.35], [f * 9.7, 0.08, 0.06]]); env(x, (t) => 0.84 + 0.16 * Math.cos(t * 34)); burst(x, 0, { a: 0.09, t60: 0.01, f: 2200, seed: 4 }); return thin(finish(x, 0.8, 0.4, 0.001), 2); },
  clav: (f) => { const x = mono(0.6); osc(x, 0, 0.6, () => f, (t) => Math.min(1, t / 0.0015) * Math.exp(-t * 7.5), pulse(0.17)); filt(x, 'bp', (t) => 1150 + 1700 * Math.exp(-t * 16), 0.75); filt(x, 'hp', 240, 0.7); return finish(drive(x, 1.3), 0.8, 0.08); },
};
const FIRST = 43, STEP = 5, COUNT = 9;
/** Name and playback rate of the nearest drawn note. */
export const keyAt = (inst, midi) => { const i = Math.max(0, Math.min(COUNT - 1, Math.round((midi - FIRST) / STEP))), n = FIRST + i * STEP; return [`${inst}${n}`, 2 ** ((midi - n) / 12)]; };
export const keyNames = (inst) => Array.from({ length: COUNT }, (_, i) => `${inst}${FIRST + i * STEP}`);
export const NOTES = Object.fromEntries(Object.entries(KEYS).flatMap(([k, fn]) => Array.from({ length: COUNT }, (_, i) => [`${k}${FIRST + i * STEP}`, () => fn(hz(FIRST + i * STEP))])));

/** Stereo room for the band: [left, right], diffuse noise that gets duller as it dies. */
export const room = (sec = 1.5) => [91, 92].map((seed) => { const x = noisy(sec, seed); let y = 0; for (let i = 0; i < x.length; i++) { const t = i / SR, k = 0.5 * Math.exp(-t * 2.2) + 0.06; y += (x[i] - y) * k; x[i] = y * Math.exp(-4.6 * t / sec * 1.5) * Math.min(1, t / 0.008); } filt(x, 'hp', 260, 0.7); let e = 0; for (const v of x) e += v * v; const g = 1 / Math.sqrt(e); return shape(x, (v) => v * g); });
