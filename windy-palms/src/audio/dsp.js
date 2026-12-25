// A small offline synth. Every sound in the game is drawn into plain arrays by these functions, once, when the game loads.
// No Web Audio here, so all of it can be measured in Node.
export const SR = 44100;
const TAU = Math.PI * 2;

export const mono = (sec) => new Float32Array(Math.round(sec * SR));
/** Fast repeatable noise, -1..1. */
export const noise = (seed = 1) => { let s = (seed * 2654435761) | 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s / 2147483648; }; };
export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** RBJ filter coefficients: lp hp bp peak hs ls. */
function coef(type, f, q, db) {
  const w = TAU * Math.min(f, SR * 0.47) / SR, c = Math.cos(w), a = Math.sin(w) / (2 * q), A = 10 ** (db / 40);
  let b0, b1, b2, a0 = 1 + a, a1 = -2 * c, a2 = 1 - a;
  if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (type === 'hp') { b1 = -1 - c; b0 = b2 = -b1 / 2; } else if (type === 'bp') { b0 = a; b1 = 0; b2 = -a; } else if (type === 'peak') { b0 = 1 + a * A; b1 = -2 * c; b2 = 1 - a * A; a0 = 1 + a / A; a2 = 1 - a / A; } else {
    const s = type === 'hs' ? 1 : -1, r = 2 * Math.sqrt(A) * a;
    b0 = A * (A + 1 + s * (A - 1) * c + r); b1 = -2 * s * A * (A - 1 + s * (A + 1) * c); b2 = A * (A + 1 + s * (A - 1) * c - r); a0 = A + 1 - s * (A - 1) * c + r; a1 = 2 * s * (A - 1 - s * (A + 1) * c); a2 = A + 1 - s * (A - 1) * c - r;
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
/** Filter in place. f may be a function of time in seconds for sweeps. */
export function filt(x, type, f, q = 0.7, db = 0) {
  const live = typeof f === 'function'; let [b0, b1, b2, a1, a2] = coef(type, live ? f(0) : f, q, db), x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    if (live && (i & 31) === 0) [b0, b1, b2, a1, a2] = coef(type, f(i / SR), q, db);
    const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y;
  }
  return x;
}

/** Struck object: a list of [frequency, level, seconds to fall 60 dB] rings from time `at`. */
export function modes(out, at, list, level = 1) {
  const i0 = Math.round(at * SR);
  for (const [f, a, t60] of list) {
    if (f > SR * 0.45) continue; const w = TAU * f / SR, r = 0.001 ** (1 / (t60 * SR)), k = 2 * r * Math.cos(w), r2 = r * r; let y1 = 0, y2 = -Math.sin(w) / r * a * level;
    for (let i = i0, n = Math.min(out.length, i0 + Math.ceil(t60 * SR * 1.2)); i < n; i++) { const y = k * y1 - r2 * y2; y2 = y1; y1 = y; out[i] += y; }
  }
  return out;
}
/** Filtered noise with a soft attack and an exponential tail (t60 seconds). */
export function burst(out, at, { a = 1, att = 0.001, t60 = 0.1, type = 'bp', f = 1000, q = 0.7, seed = 1, hold = 0 }) {
  const n = Math.ceil((att + hold + t60 * 1.15) * SR), x = new Float32Array(n), r = noise(seed), d = 0.001 ** (1 / (t60 * SR)); let e = 1;
  for (let i = 0; i < n; i++) x[i] = r(); filt(x, type, f, q);
  const i0 = Math.round(at * SR), A = att * SR, H = A + hold * SR;
  for (let i = 0; i < n && i0 + i < out.length; i++) { const g = i < A ? i / A : i < H ? 1 : (e *= d); out[i0 + i] += x[i] * g * a; }
  return out;
}
/** One oscillator with free pitch f(t) and level g(t). shape: phase 0..1 -> sample. */
export function osc(out, at, dur, f, g, shape = sine) {
  const i0 = Math.round(at * SR), n = Math.min(out.length - i0, Math.round(dur * SR)); let p = 0, fr = f(0), am = g(0), dam = 0;
  for (let i = 0; i < n; i++) { if ((i & 15) === 0) { const t = i / SR; fr = f(t); const am2 = g(t + 16 / SR); am = g(t); dam = (am2 - am) / 16; } p += fr / SR; p -= Math.floor(p); out[i0 + i] += shape(p, fr / SR) * am; am += dam; }
  return out;
}
export const sine = (p) => Math.sin(TAU * p);
/** Band-limited saw: the step is rounded off over one sample either side. */
export const saw = (p, d) => { let v = 2 * p - 1; if (p < d) { const t = p / d; v -= t + t - t * t - 1; } else if (p > 1 - d) { const t = (p - 1) / d; v -= t * t + t + t + 1; } return v; };
export const pulse = (w) => (p, d) => (saw(p, d) - saw((p + 1 - w) % 1, d)) * 0.5;

export function shape(x, fn) { for (let i = 0; i < x.length; i++) x[i] = fn(x[i]); return x; }
export const drive = (x, k) => shape(x, (v) => Math.tanh(v * k));
export function mix(out, x, g = 1, at = 0) { const o = Math.round(at * SR); for (let i = 0; i < x.length && i + o < out.length; i++) out[i + o] += x[i] * g; return out; }
export const env = (x, g) => { for (let i = 0; i < x.length; i++) x[i] *= g(i / SR); return x; };

/** Remove DC, set the peak and make sure both ends sit at zero so nothing clicks. */
export function finish(x, peak = 0.9, out = 0.02, inn = 0.0004) {
  const p = -TAU * 18 / SR, k = Math.exp(p); let x1 = 0, y = 0; for (let i = 0; i < x.length; i++) { const v = x[i]; y = v - x1 + k * y; x1 = v; x[i] = y; }
  let m = 0; for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i])); const g = m > 0 ? peak / m : 0, a = Math.max(1, inn * SR), b = Math.max(1, out * SR), n = x.length;
  for (let i = 0; i < n; i++) x[i] *= g * Math.min(1, i / a, (n - 1 - i) / b); return x;
}
/** Turn a take into a loop by folding its end over its start. Levels are set by RMS so all loops sit alike; stray peaks are rounded off. */
export function loop(x, fold = 0.25, rms = 0.2) {
  const k = Math.round(fold * SR), n = x.length - k, o = new Float32Array(n);
  let mean = 0; for (const v of x) mean += v; mean /= x.length;
  for (let i = 0; i < n; i++) { const v = x[i] - mean; o[i] = i < k ? v * Math.sin(i / k * Math.PI / 2) + (x[n + i] - mean) * Math.cos(i / k * Math.PI / 2) : v; }
  let s = 0; for (const v of o) s += v * v; const g = rms / Math.sqrt(s / n || 1); return shape(o, (v) => { v *= g; const a = Math.abs(v); return a < 0.5 ? v : Math.sign(v) * (0.5 + 0.45 * Math.tanh((a - 0.5) / 0.45)); });
}
export const noisy = (sec, seed) => { const x = mono(sec), r = noise(seed); for (let i = 0; i < x.length; i++) x[i] = r(); return x; };
/** Keep every second or fourth sample of a dull sound to save memory. Returns {x, rate}. */
export function thin(x, by) { filt(x, 'lp', SR / by * 0.42, 0.6); filt(x, 'lp', SR / by * 0.42, 0.9); const o = new Float32Array(Math.floor(x.length / by)); for (let i = 0; i < o.length; i++) o[i] = x[i * by]; return { x: o, rate: SR / by }; }
