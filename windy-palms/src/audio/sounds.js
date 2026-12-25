// Recipes for every sound effect. Each returns samples (or {x, rate} when a dull sound is stored at a lower rate).
// Lengths are kept short: the whole set is about 8 MB on the phone.
import { SR, mono, noise, hz, filt, modes, burst, osc, sine, saw, pulse, drive, mix, env, finish, loop, noisy, thin, shape } from './dsp.js';

const TAU = Math.PI * 2;

/** Hard little knock of a wheel or tail: `f` moves the body of the sound, `w` how woody it rings. */
function knock(x, at, f, level, seed, w = 1) {
  modes(x, at, [[f * 0.5, 0.5, 0.07 * w], [f, 0.8, 0.055 * w], [f * 1.63, 0.55, 0.04 * w], [f * 2.71, 0.35, 0.025], [f * 4.3, 0.18, 0.016]], level);
  burst(x, at, { a: 1.5 * level, t60: 0.03, f: f * 2.4, q: 0.8, seed, att: 0.0004 }); burst(x, at, { a: 0.5 * level, t60: 0.012, type: 'hp', f: 3500, seed: seed + 1, att: 0.0002 });
}
/** Four wheels touching down a few milliseconds apart, with truck rattle. */
function wheels(x, at, level, seed, f = 520) {
  const r = noise(seed + 5); [0, 0.005, 0.013, 0.021].forEach((t, i) => knock(x, at + t, f * (1 + r() * 0.16), level * [1, 0.6, 0.85, 0.5][i], seed + i * 3, 0.8));
  for (let i = 0; i < 5; i++) modes(x, at + 0.018 + i * 0.013 + r() * 0.004, [[2450 + r() * 200, 0.1, 0.03], [3900 + r() * 300, 0.06, 0.02]], level * (1 - i * 0.18));
}
const land = (low, body) => () => { const x = mono(0.42); wheels(x, 0.001, 1.25, 11, body); burst(x, 0, { a: 0.9, t60: 0.1, type: 'lp', f: 520, q: 0.8, seed: 3 }); low(x); return finish(drive(x, 1.3), 0.95, 0.06); };
/** Grains: `n` tiny impacts per second scattered over noise. */
function grit(x, rate, f, q, a, seed, t60 = 0.008) { const r = noise(seed), g = mono(x.length / SR), n = rate * x.length / SR; for (let i = 0; i < n; i++) g[Math.floor((r() * 0.5 + 0.5) * (g.length - 1))] += r() * a * (0.4 + 0.6 * Math.abs(r())); const k = 0.001 ** (1 / (t60 * SR)); let e = 0; const u = noise(seed + 9); for (let i = 0; i < g.length; i++) { e = e * k + Math.abs(g[i]); g[i] = g[i] * 0.4 + e * u(); } filt(g, 'bp', f, q); return mix(x, g); }
const layer = (sec, seed, type, f, q, a) => { const x = noisy(sec, seed); filt(x, type, f, q); return shape(x, (v) => v * a); };
/** Nothing useful lives below 70 Hz in a wheel, and phones cannot play it. */
const roll = (x, rms) => loop(filt(x, 'hp', 75, 0.7), 0.25, rms);
/** Regular bumps (brick joints, stair edges): `every` seconds with a little human wobble. */
function bumps(x, every, f, a, seed) { const r = noise(seed), n = Math.round(x.length / SR / every); for (let i = 0; i < n; i++) knock(x, Math.max(0, (i + r() * 0.12) * every), f * (1 + r() * 0.2), a * (0.7 + 0.3 * r()), seed + i, 0.7); }

const call = (x, at, dur, f0, f1, f2, a, seed) => { const r = noise(seed), rough = 1 + r() * 0.05; osc(x, at, dur, (t) => { const u = t / dur; return rough * (u < 0.3 ? f0 + (f1 - f0) * (u / 0.3) : f1 + (f2 - f1) * ((u - 0.3) / 0.7)) * (1 + 0.012 * Math.sin(t * 260)); }, (t) => { const u = t / dur; return a * Math.min(1, u * 9) * Math.max(0, 1 - u) ** 0.7; }, (p, d) => pulse(0.3)(p, d) * 0.6 + sine(p) * 0.5); };

export const SOUNDS = {
  // ---------------------------------------------------------------- board and body
  pop: () => { const x = mono(0.24); knock(x, 0.001, 760, 1, 5, 1.15); burst(x, 0, { a: 1.6, t60: 0.05, f: 1500, q: 0.6, seed: 8, att: 0.0003 }); modes(x, 0.001, [[215, 0.7, 0.09], [330, 0.6, 0.08]]); burst(x, 0.03, { a: 0.12, t60: 0.14, type: 'hp', f: 2600, seed: 4, att: 0.02 }); return finish(drive(x, 1.5), 0.95); },
  popWood: () => { const x = mono(0.34); knock(x, 0.001, 560, 1.2, 6, 1.4); modes(x, 0.001, [[118, 0.6, 0.2], [196, 0.6, 0.16], [287, 0.5, 0.12]]); burst(x, 0, { a: 1.8, t60: 0.05, f: 1100, seed: 8 }); return finish(drive(x, 1.4), 0.95); },
  popMetal: () => { const x = mono(0.5); knock(x, 0.001, 820, 1, 7); modes(x, 0.001, [[640, 0.35, 0.3], [1010, 0.3, 0.35], [1720, 0.22, 0.28], [2660, 0.14, 0.2], [3980, 0.08, 0.15]]); return finish(drive(x, 1.3), 0.95, 0.05); },
  land: land((x) => modes(x, 0, [[88, 1.1, 0.16], [142, 0.6, 0.1]]), 560),
  landWood: land((x) => modes(x, 0, [[76, 1.2, 0.3], [121, 1, 0.26], [188, 0.7, 0.2], [305, 0.4, 0.13]]), 430),
  landMetal: land((x) => modes(x, 0, [[104, 0.8, 0.2], [388, 0.35, 0.32], [731, 0.3, 0.35], [1240, 0.2, 0.3], [2210, 0.12, 0.2]]), 620),
  landSoft: () => { const x = mono(0.4); burst(x, 0, { a: 2, t60: 0.2, type: 'lp', f: 380, seed: 3, att: 0.004 }); burst(x, 0.01, { a: 0.6, t60: 0.16, f: 1500, q: 0.5, seed: 6, att: 0.01 }); modes(x, 0, [[82, 0.8, 0.14]]); return finish(x, 0.9, 0.05); },
  catch: () => { const x = mono(0.16); burst(x, 0, { a: 1.2, t60: 0.05, type: 'lp', f: 700, seed: 2, att: 0.001 }); knock(x, 0.002, 640, 0.35, 4); burst(x, 0.021, { a: 0.9, t60: 0.05, type: 'lp', f: 900, seed: 7 }); knock(x, 0.022, 720, 0.25, 9); return finish(x, 0.8); },
  flick: () => { const x = mono(0.24), n = noisy(0.24, 12); filt(n, 'bp', (t) => 1400 + 9000 * t, 1.1); env(n, (t) => Math.min(1, t / 0.02) * Math.max(0, 1 - t / 0.23) ** 2); mix(x, n); burst(x, 0, { a: 0.7, t60: 0.03, type: 'hp', f: 3000, seed: 3, att: 0.004 }); return finish(x, 0.7); },
  scrape: () => { const x = mono(0.5), n = noisy(0.5, 21), r = noise(5); let g = 1; for (let i = 0; i < n.length; i++) { if (i % 420 === 0) g = 0.35 + 0.65 * Math.abs(r()); n[i] *= g; } filt(n, 'bp', (t) => 1900 - 1500 * t, 0.9); env(n, (t) => Math.min(1, t / 0.01) * Math.max(0, 1 - t / 0.48) ** 1.5); mix(x, n); modes(x, 0.01, [[930, 0.12, 0.2], [1490, 0.1, 0.16]]); return finish(x, 0.85); },
  push: () => { const x = mono(0.34); burst(x, 0, { a: 1.1, t60: 0.06, type: 'lp', f: 520, seed: 2, att: 0.003 }); const n = noisy(0.3, 14); filt(n, 'bp', (t) => 900 + 2600 * t, 0.8); env(n, (t) => Math.min(1, t / 0.07) * Math.max(0, 1 - t / 0.29) ** 1.6 * 0.55); mix(x, n, 1, 0.02); return finish(x, 0.8); },
  step: () => { const x = mono(0.17); burst(x, 0, { a: 1, t60: 0.04, type: 'lp', f: 640, seed: 2, att: 0.002 }); modes(x, 0, [[94, 0.55, 0.05]]); burst(x, 0.014, { a: 0.34, t60: 0.06, f: 2300, q: 0.7, seed: 9, att: 0.008 }); return finish(x, 0.8); },
  clack: () => { const x = mono(0.14); knock(x, 0, 610, 1, 31, 0.8); burst(x, 0, { a: 0.8, t60: 0.05, type: 'lp', f: 300, seed: 3 }); return finish(drive(x, 1.2), 0.9); },
  kerb: () => { const x = mono(0.3); knock(x, 0, 480, 1, 41); knock(x, 0.052, 560, 0.85, 47); modes(x, 0, [[96, 0.9, 0.12]]); modes(x, 0.05, [[2300, 0.12, 0.07], [3600, 0.08, 0.05]]); return finish(drive(x, 1.3), 0.92); },
  clink: () => { const x = mono(0.55); knock(x, 0, 700, 0.8, 51); modes(x, 0.001, [[1180, 0.3, 0.3], [1890, 0.35, 0.34], [2975, 0.26, 0.28], [4420, 0.14, 0.2]]); knock(x, 0.09, 520, 0.4, 55); return finish(x, 0.85, 0.06); },
  grindOnMetal: () => { const x = mono(0.6); knock(x, 0, 660, 0.9, 61); modes(x, 0, [[512, 0.35, 0.34], [842, 0.35, 0.4], [1377, 0.32, 0.4], [2216, 0.24, 0.34], [3551, 0.12, 0.22]]); burst(x, 0, { a: 0.8, t60: 0.05, type: 'hp', f: 2400, seed: 9 }); return finish(drive(x, 1.3), 0.92, 0.08); },
  grindOnStone: () => { const x = mono(0.3); knock(x, 0, 430, 1, 71); burst(x, 0, { a: 1, t60: 0.16, f: 950, q: 0.5, seed: 9 }); modes(x, 0, [[122, 0.8, 0.12]]); return finish(drive(x, 1.3), 0.92, 0.05); },
  thud: () => { const x = mono(0.45); modes(x, 0, [[61, 1.4, 0.26], [97, 0.9, 0.18], [158, 0.4, 0.1]]); burst(x, 0, { a: 1.8, t60: 0.13, type: 'lp', f: 420, seed: 5, att: 0.002 }); burst(x, 0.05, { a: 0.4, t60: 0.2, f: 1500, q: 0.5, seed: 6, att: 0.02 }); return finish(drive(x, 1.4), 0.95, 0.05); },
  crunch: () => { const x = mono(0.36), r = noise(81); for (let i = 0; i < 17; i++) burst(x, Math.abs(r()) * 0.2, { a: 0.5 + 0.5 * Math.abs(r()), t60: 0.018, f: 1300 + 1500 * Math.abs(r()), q: 2.2, seed: 90 + i, att: 0.0004 }); burst(x, 0, { a: 0.7, t60: 0.1, type: 'lp', f: 500, seed: 3 }); return finish(drive(x, 1.4), 0.85); },
  boing: () => { const x = mono(0.85); osc(x, 0, 0.84, (t) => 165 + 95 * t + (120 * Math.exp(-3.2 * t)) * Math.sin(TAU * (13 * t - 4 * t * t)), (t) => Math.min(1, t / 0.004) * Math.exp(-4.6 * t), (p) => sine(p) + 0.5 * sine(p * 3 % 1) + 0.24 * sine(p * 5 % 1)); return finish(drive(x, 1.6), 0.8, 0.1); },
  clatter: () => { const x = mono(1.25), r = noise(101); let t = 0.05, a = 0.9; while (t < 1.05) { knock(x, t, 480 + 420 * Math.abs(r()), a, 100 + Math.round(t * 200)); modes(x, t, [[2100 + 900 * r(), 0.13, 0.06]], a); t += 0.05 + 0.16 * Math.abs(r()) * (0.4 + a); a *= 0.8; } return finish(drive(x, 1.2), 0.85, 0.1); },
  slap: () => { const x = mono(0.12); burst(x, 0, { a: 1, t60: 0.045, f: 1250, q: 0.6, seed: 4, att: 0.001 }); burst(x, 0, { a: 0.6, t60: 0.05, type: 'lp', f: 350, seed: 5 }); return finish(x, 0.75); },
  whoosh: () => { const x = noisy(0.85, 111); filt(x, 'bp', (t) => 280 + 2100 * Math.sin(Math.min(1, t / 0.7) * 3.0) ** 2, 1.1); env(x, (t) => Math.sin(Math.min(1, t / 0.84) * Math.PI) ** 1.6); return finish(x, 0.8); },
  splash: () => { const x = mono(1.5), n = noisy(1.5, 121); filt(n, 'lp', (t) => 5200 * Math.exp(-2.4 * t) + 500, 0.6); env(n, (t) => Math.min(1, t / 0.012) * (Math.exp(-3.2 * t) + 0.35 * Math.exp(-((t - 0.36) ** 2) / 0.012))); mix(x, n); burst(x, 0, { a: 1.5, t60: 0.3, type: 'lp', f: 260, seed: 5, att: 0.004 }); const r = noise(9); for (let i = 0; i < 16; i++) { const at = 0.35 + 0.95 * Math.abs(r()), f = 380 + 700 * Math.abs(r()); osc(x, at, 0.07, (t) => f * (1 + 7 * t), (t) => 0.16 * Math.sin(Math.min(1, t / 0.07) * Math.PI) * (1.5 - at), sine); } return finish(x, 0.92, 0.2); },

  // ---------------------------------------------------------------- street
  bonk: () => { const x = mono(0.7); modes(x, 0, [[84, 1.1, 0.28], [171, 0.9, 0.3], [263, 0.7, 0.34], [418, 0.45, 0.3], [655, 0.3, 0.22]]); burst(x, 0, { a: 1.2, t60: 0.07, type: 'lp', f: 900, seed: 4 }); return finish(drive(x, 1.4), 0.92, 0.1); },
  honk: () => { const x = mono(0.62), g = (t) => (t < 0.012 ? t / 0.012 : t < 0.15 ? 1 : t < 0.18 ? (0.18 - t) / 0.03 : t < 0.24 ? 0 : t < 0.252 ? (t - 0.24) / 0.012 : t < 0.55 ? 1 : Math.max(0, (0.6 - t) / 0.05)); for (const f of [369, 465]) osc(x, 0, 0.61, () => f, g, pulse(0.28)); filt(x, 'lp', 2600, 0.7); filt(x, 'peak', 1150, 1.2, 7); return finish(drive(x, 1.2), 0.75); },
  // ---------------------------------------------------------------- people, birds and trains
  cheer: () => {
    const x = mono(1.7), c = mono(1.7), r = noise(61), u = () => Math.abs(r());
    for (let i = 0; i < 12; i++) { const at = 0.02 + u() * 0.22, d = 0.7 + u() * 0.6, f = (i % 3 ? 300 : 172) * (1 + r() * 0.2), up = 0.28 + r() * 0.2; osc(x, at, d, (t) => f * (1 + up * Math.sin(Math.min(1, t / d) * 2.5)) * (1 + 0.012 * Math.sin(t * 34 + i)), (t) => 0.2 * Math.min(1, t / 0.06) * Math.max(0, 1 - t / d) ** 0.7, saw); }
    filt(x, 'peak', 620, 2.2, 12); filt(x, 'peak', 1150, 2.4, 9); filt(x, 'lp', 2700, 0.6);
    for (let i = 0; i < 28; i++) burst(c, 0.12 + u() * 1.35, { a: 0.7 + 0.3 * r(), t60: 0.035, f: 1350 + 450 * r(), q: 1.1, seed: 70 + i, att: 0.0008 }); mix(x, c, 0.55); return finish(x, 0.8, 0.25);
  },
  shout: () => { const x = mono(0.42); osc(x, 0, 0.4, (t) => 175 + 95 * Math.sin(Math.min(1, t / 0.34) * 2.6), (t) => Math.min(1, t / 0.02) * Math.max(0, 1 - t / 0.38) ** 0.8, saw); const n = noisy(0.42, 23); env(n, (t) => 0.1 * Math.max(0, 1 - t / 0.09)); mix(x, n); filt(x, 'peak', (t) => 560 - 260 * t, 3, 13); filt(x, 'peak', (t) => 1750 + 900 * t, 4, 12); filt(x, 'hp', 160, 0.7); filt(x, 'lp', 3600, 0.6); return finish(x, 0.8, 0.05); },
  wings: () => { const x = noisy(1.1, 47), n = noisy(1.1, 48); filt(x, 'bp', 780, 0.7); filt(n, 'bp', 2100, 0.9); mix(x, n, 0.5); env(x, (t) => Math.max(0, 1 - t / 1.08) ** 1.4 * (0.12 + Math.max(0, Math.sin(TAU * (10.5 * t + 1.6 * t * t))) ** 2 + 0.7 * Math.max(0, Math.sin(TAU * 12.7 * t + 1.1)) ** 2) * Math.min(1, t / 0.01)); return finish(x, 0.8, 0.1); },
  brakes: () => { const x = mono(1.9), r = noise(77), w = (t) => 1 + 0.006 * Math.sin(t * 61); for (const [f, a] of [[1180, 0.5], [1790, 0.35], [2570, 0.2]]) osc(x, 0, 1.85, (t) => f * (1 - 0.11 * (t / 1.85) ** 2) * w(t), (t) => a * Math.min(1, t / 0.25) * Math.max(0, 1 - t / 1.85) ** 0.8, (p) => sine(p) + 0.25 * sine(p * 2 % 1)); const n = noisy(1.9, 78); filt(n, 'bp', 900, 0.6); env(n, (t) => 0.35 * Math.min(1, t / 0.1) * Math.max(0, 1 - t / 1.85)); mix(x, n); burst(x, 1.35, { a: 0.8, t60: 0.4, type: 'hp', f: 2400, seed: 9, att: 0.03 }); void r; return thin(finish(x, 0.7, 0.2), 2); },
  horn: () => { const x = mono(2.2); for (const [f, a] of [[277, 1], [329, 0.8], [415, 0.7]]) osc(x, 0, 2.1, (t) => f * (1 - 0.02 * Math.exp(-t * 14)), (t) => a * Math.min(1, t / 0.09) * Math.min(1, Math.max(0, 2.1 - t) / 0.5), saw); filt(x, 'lp', 1100, 0.7); return thin(finish(x, 0.8, 0.2), 2); },
  gull: () => { const x = mono(1.75); call(x, 0, 0.42, 900, 1420, 1010, 0.7, 1); [0.5, 0.74, 0.97, 1.19, 1.4].forEach((t, i) => call(x, t, 0.19, 1040, 1500 - i * 40, 980, 1 - i * 0.14, i + 2)); filt(x, 'bp', 1900, 0.5); return finish(x, 0.8, 0.1); },
  gull2: () => { const x = mono(0.75); call(x, 0, 0.7, 760, 1290, 830, 1, 8); filt(x, 'bp', 1700, 0.5); return finish(x, 0.8, 0.1); },

  hoof: () => { const x = mono(0.16); knock(x, 0, 395, 1, 131, 0.9); modes(x, 0, [[128, 0.7, 0.06], [212, 0.5, 0.05]]); burst(x, 0, { a: 0.5, t60: 0.04, type: 'lp', f: 420, seed: 7 }); return finish(drive(x, 1.2), 0.85); },
  neigh: () => { const x = mono(1.55), f = (t) => 1060 * Math.exp(-0.62 * t) * (1 + (0.05 + 0.05 * t) * Math.sin(TAU * (9.2 * t + 1.1 * t * t))) * Math.min(1, 0.72 + t * 2.4), a = (t) => Math.min(1, t / 0.07) * Math.min(1, Math.max(0, 1.5 - t) / 0.45) * (0.68 + 0.32 * Math.sin(TAU * (9.2 * t + 1.1 * t * t) + 1)); osc(x, 0, 1.5, f, a, (p, d) => pulse(0.36)(p, d) * 0.45 + sine(p) * 0.4 + sine(p * 2 % 1) * 0.2); const n = noisy(1.55, 141); filt(n, 'bp', 1900, 0.8); env(n, (t) => a(Math.min(t, 1.5)) * 0.26); mix(x, n); filt(x, 'peak', 1250, 1.8, 8); filt(x, 'peak', 2700, 2.2, 6); filt(x, 'lp', 5200, 0.6); return finish(x, 0.78, 0.15); },
  snort: () => { const x = noisy(0.6, 151); env(x, (t) => Math.min(1, t / 0.02) * Math.max(0, 1 - t / 0.58) ** 1.5 * (0.5 + 0.5 * Math.abs(Math.sin(TAU * 13 * t)))); filt(x, 'bp', (t) => 900 - 500 * t, 0.7); return finish(x, 0.75, 0.05); },
  hydro: () => { const x = noisy(0.42, 181); env(x, (t) => Math.min(1, t / 0.008) * Math.exp(-t * 9)); filt(x, 'bp', (t) => 2600 - 3800 * t, 0.9); osc(x, 0, 0.16, (t) => 150 + 900 * t, (t) => 0.55 * Math.exp(-t * 16), sine); return finish(x, 0.8, 0.03); },
  stroke: () => { const x = mono(0.55), n = noisy(0.55, 161); filt(n, 'bp', (t) => 700 + 1500 * Math.sin(Math.min(1, t / 0.5) * 3), 0.7); env(n, (t) => Math.sin(Math.min(1, t / 0.54) * Math.PI) ** 1.4); mix(x, n); const r = noise(19); for (let i = 0; i < 6; i++) { const at = 0.1 + 0.36 * Math.abs(r()), f = 480 + 700 * Math.abs(r()); osc(x, at, 0.05, (t) => f * (1 + t * 9), (t) => 0.22 * Math.sin(Math.min(1, t / 0.05) * Math.PI), sine); } return finish(x, 0.7, 0.05); },

  // ---------------------------------------------------------------- pitched, written at the notes in PITCH
  tick: () => { const x = mono(0.5), f = hz(72); modes(x, 0, [[f, 1, 0.42], [f * 2.0, 0.22, 0.25], [f * 3.93, 0.3, 0.1], [f * 9.1, 0.1, 0.03]]); burst(x, 0, { a: 0.2, t60: 0.01, f: 3000, seed: 3 }); return finish(x, 0.8, 0.05); },
  ding: () => { const x = mono(1.6), f = hz(72); modes(x, 0, [[f, 1, 1.5], [f * 1.002, 0.4, 1.5], [f * 2.003, 0.55, 1.1], [f * 3.01, 0.26, 0.7], [f * 4.21, 0.16, 0.45], [f * 6.8, 0.06, 0.2]]); return finish(x, 0.8, 0.3); },
  coin: () => { const x = mono(0.8), f = hz(84); modes(x, 0, [[f, 1, 0.7], [f * 1.004, 0.5, 0.7], [f * 2.41, 0.3, 0.3], [f * 3.9, 0.12, 0.12]]); burst(x, 0, { a: 0.25, t60: 0.008, type: 'hp', f: 5000, seed: 2 }); return finish(x, 0.8, 0.1); },
  brass: () => { const x = mono(0.75), f = hz(60); for (const d of [0.996, 1.004, 2.001]) osc(x, 0, 0.74, (t) => f * d * (1 - 0.03 * Math.exp(-t * 60)), (t) => (d > 1.5 ? 0.4 : 0.7) * Math.min(1, t / 0.012) * (0.55 + 0.45 * Math.exp(-t * 7)) * Math.min(1, Math.max(0, 0.72 - t) / 0.22), saw); filt(x, 'lp', (t) => 700 + 3000 * Math.min(1, t / 0.03) * Math.exp(-t * 3.4), 1); return finish(drive(x, 1.1), 0.85, 0.05); },
  slump: () => { const x = mono(1.15), f = (t) => 262 * 2 ** (-(t < 0.3 ? 0 : t < 0.55 ? 2 : 4 + (t - 0.55) * 7) / 12) * (1 + 0.012 * Math.sin(t * 36)); osc(x, 0, 1.12, f, (t) => Math.min(1, t / 0.02) * (t > 0.27 && t < 0.31 || t > 0.52 && t < 0.56 ? 0.25 : 1) * Math.min(1, Math.max(0, 1.1 - t) / 0.35), saw); filt(x, 'bp', (t) => 520 + 420 * Math.sin(t * 11.4) ** 2, 1.1); return finish(x, 0.8, 0.1); },
  tap: () => { const x = mono(0.09); modes(x, 0, [[1160, 1, 0.05], [1740, 0.4, 0.03]]); burst(x, 0, { a: 0.3, t60: 0.01, f: 2500, seed: 3 }); return finish(x, 0.7); },
  error: () => { const x = mono(0.32); for (const at of [0, 0.14]) osc(x, at, 0.12, () => 156, (t) => Math.min(1, t / 0.004) * Math.max(0, 1 - t / 0.115), pulse(0.4)); filt(x, 'lp', 1300, 0.7); return finish(x, 0.7); },

  // ---------------------------------------------------------------- loops: what the wheels hear at about 6 m/s
  rollConcrete: () => { const x = layer(2.6, 1, 'lp', 210, 0.7, 1.5); mix(x, layer(2.6, 2, 'bp', 820, 0.5, 0.75)); grit(x, 260, 2300, 0.7, 0.8, 3); return roll(x, 0.16); },
  rollAsphalt: () => { const x = layer(2.6, 4, 'lp', 260, 0.7, 1.4); mix(x, layer(2.6, 5, 'bp', 1050, 0.45, 1)); grit(x, 1500, 1900, 0.6, 1, 6); return roll(x, 0.2); },
  rollWood: () => { const x = layer(2.6, 7, 'lp', 400, 0.7, 0.7), s = noisy(2.6, 8); for (const [f, a] of [[108, 5], [187, 5], [306, 3.4], [512, 2.2]]) mix(x, filt(s.slice(), 'bp', f, 9), a); mix(x, layer(2.6, 9, 'bp', 1300, 0.5, 0.18)); return roll(x, 0.2); },
  rollMetal: () => { const x = layer(2.6, 10, 'lp', 300, 0.7, 0.8), s = noisy(2.6, 11); for (const [f, a] of [[393, 3.4], [742, 3.4], [1331, 2.8], [2087, 2], [3390, 1.2]]) mix(x, filt(s.slice(), 'bp', f, 26), a); return roll(x, 0.17); },
  rollBrick: () => { const x = layer(2.6, 12, 'lp', 300, 0.7, 0.9); mix(x, layer(2.6, 13, 'bp', 900, 0.5, 0.5)); bumps(x, 0.036, 560, 0.55, 200); return roll(x, 0.2); },
  rollPaint: () => { const x = layer(2.6, 14, 'lp', 190, 0.7, 1.1); mix(x, layer(2.6, 15, 'bp', 3300, 0.6, 0.42)); mix(x, layer(2.6, 16, 'bp', 480, 1.2, 0.5)); return roll(x, 0.13); },
  rollSoft: () => { const x = layer(2.6, 17, 'lp', 340, 0.7, 1.6); mix(x, layer(2.6, 18, 'bp', 1200, 0.5, 0.4)); grit(x, 130, 2600, 0.6, 1.6, 19, 0.03); return roll(x, 0.2); },
  rollStairs: () => { const x = layer(2.6, 20, 'lp', 300, 0.7, 0.4); bumps(x, 0.062, 430, 1, 300); return roll(x, 0.22); },
  // Rails sing because the trucks stick and slip: bright resonances whose level flutters.
  grindMetal: () => { const s = noisy(2.4, 22), x = mono(2.4), r = noise(23); let g = 1, h = 1; for (let i = 0; i < s.length; i++) { if (i % 340 === 0) h = 0.45 + 0.55 * Math.abs(r()); g += (h - g) * 0.01; s[i] *= g; } for (const [f, a, q] of [[640, 1.6, 9], [1180, 2.4, 16], [1905, 2.2, 20], [2790, 1.7, 22], [4120, 0.9, 18]]) mix(x, filt(s.slice(), 'bp', f, q), a); mix(x, filt(s.slice(), 'bp', 2400, 0.5), 0.5); mix(x, layer(2.4, 24, 'lp', 240, 0.7, 0.6)); return loop(x, 0.25, 0.2); },
  grindStone: () => { const x = layer(2.4, 25, 'bp', 760, 0.5, 1); mix(x, layer(2.4, 26, 'lp', 260, 0.7, 1.1)); grit(x, 700, 1500, 0.6, 1.5, 27, 0.012); return loop(x, 0.25, 0.22); },
  grindCoping: () => { const x = shape(SOUNDS.grindMetal(), (v) => v * 0.6); bumps(x, 0.045, 690, 0.4, 400); return loop(x, 0.2, 0.2); },
  slideWood: () => { const x = layer(2.4, 28, 'bp', 430, 0.7, 1.2), s = noisy(2.4, 29); for (const [f, a] of [[236, 3], [398, 3.2], [690, 2.2], [1170, 1.2]]) mix(x, filt(s.slice(), 'bp', f, 8), a); return loop(x, 0.25, 0.2); },
  slideWheels: () => { const x = noisy(2.2, 30), r = noise(31); let h = 1, g = 1; for (let i = 0; i < x.length; i++) { if (i % 300 === 0) h = Math.abs(r()); g += (h - g) * 0.02; x[i] *= 0.4 + g; } const y = filt(x.slice(), 'bp', 1450, 1.1); mix(y, filt(x, 'lp', 300, 0.7), 0.6); return loop(y, 0.25, 0.22); },
  hiss: () => { const x = noisy(3.2, 32); filt(x, 'lp', 6000, 0.5); return loop(x, 0.3, 0.25); },

  surf: () => { const a = noisy(11, 33), t = thin(a, 2), x = t.x, r = t.rate; let y = 0; for (let i = 0; i < x.length; i++) { const s = i / r, w = (q) => { const u = ((s / 5 + q) % 1); return u < 0.35 ? (u / 0.35) ** 2 : (1 - (u - 0.35) / 0.65) ** 1.6; }, g = 0.16 + 0.7 * w(0) + 0.4 * w(0.57), k = 0.05 + 0.4 * g; y += (x[i] - y) * k; x[i] = y * g; } return { x: loop(x, 0.5, 0.18), rate: r }; },
  crickets: () => { const x = mono(4.2), one = (f, every, off, a, p) => { for (let t = off; t < 4; t += every) for (let k = 0; k < p; k++) osc(x, t + k * 0.034, 0.024, () => f, (u) => a * Math.sin(Math.min(1, u / 0.024) * Math.PI) ** 2, sine); }; one(4350, 0.5, 0.02, 0.8, 3); one(3980, 0.8, 0.21, 0.5, 4); one(4720, 0.4, 0.13, 0.28, 2); const n = noisy(4.2, 35); filt(n, 'bp', 5200, 14); mix(x, n, 0.16); return loop(x, 0.2, 0.14); },
  city: () => { const x = noisy(8.6, 36), t = thin(x, 4); filt(t.x, 'lp', 2600, 0.6); let y = 0; for (let i = 0; i < t.x.length; i++) { y += (t.x[i] - y) * 0.12; t.x[i] = y * 1.4 + t.x[i] * 0.3; t.x[i] *= 1 + 0.3 * Math.sin(i / t.rate * 1.47) + 0.2 * Math.sin(i / t.rate * 2.94); } filt(t.x, 'hp', 420, 0.6); return { x: loop(t.x, 0.15, 0.2), rate: t.rate }; },
  engine: () => { const x = mono(2.05); osc(x, 0, 2.05, () => 54, () => 0.5, (p) => saw(p, 0.01) * 0.6 + sine(p * 2) * 0.6); filt(x, 'lp', 900, 0.7); filt(x, 'hp', 95, 0.7); mix(x, layer(2.05, 37, 'bp', 850, 0.5, 0.75)); const t = thin(x, 2); return { x: loop(t.x, 0.025, 0.2), rate: t.rate }; },
  // Four blades and a very large bee.
  rotor: () => { const L = 2, x = noisy(L, 171); filt(x, 'bp', 520, 0.6); for (let i = 0; i < x.length; i++) { const u = (i / x.length * 22 + 0.6) % 1; x[i] *= 0.15 + 1.5 * Math.exp(-u * 7); } osc(x, 0, L, () => 148, (t) => 0.2 + 0.06 * Math.sin(TAU * 3 * t), (p) => saw(p, 0.02) * 0.6 + sine(p * 2) * 0.3); osc(x, 0, L, () => 44, () => 0.4, sine); const t = thin(x, 2); return { x: loop(t.x, 0.04, 0.24), rate: t.rate }; },
  // An elevated train: pairs of wheels over rail joints, a steel deck booming underneath.
  train: () => { const x = layer(4.3, 38, 'lp', 170, 0.8, 1.6), s = noisy(4.3, 39); mix(x, filt(s.slice(), 'bp', 470, 5), 0.8); mix(x, filt(s, 'bp', 1450, 9), 0.35); for (let b = 0; b < 5; b++) for (const [d, a] of [[0, 1], [0.11, 0.8], [0.4, 0.9], [0.51, 0.7]]) { const at = b * 0.82 + d; if (at < 4.2) { modes(x, at, [[92, 0.9, 0.2], [183, 0.7, 0.16], [377, 0.5, 0.14], [811, 0.35, 0.12], [1530, 0.2, 0.09]], a); burst(x, at, { a: 0.8 * a, t60: 0.05, f: 1300, seed: 50 + b }); } } const t = thin(x, 2); return { x: loop(t.x, 0.1, 0.2), rate: t.rate }; },
};

/** The note each pitched sound was drawn at. */
export const PITCH = { tick: 72, ding: 72, coin: 84, brass: 60 };
