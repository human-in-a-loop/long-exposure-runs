// Textures made at start-up: tiling noise and the map of lamp light on the ground. Signs are in signs.js.
import { DataTexture, Color, RGBAFormat, HalfFloatType, UnsignedByteType, RepeatWrapping, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, DataUtils } from '../../vendor/three.min.js';
import { hash2, clamp, smooth, lerp } from '../core/math.js';

/** 256 x 256 tiling noise. r: speckle, g: soft clouds, b: ridges, a: fine grain. */
export function noiseTexture(N = 256) {
  const lat = (p, seed) => { const a = new Float32Array(p * p); for (let i = 0; i < a.length; i++) a[i] = hash2(i % p + seed * 131, (i / p | 0) + seed * 57); return a; };
  const layer = (p, seed) => { const L = lat(p, seed), o = new Float32Array(N * N); for (let y = 0; y < N; y++) { const v = y / N * p, j = v | 0, fy = smooth(v - j), j1 = (j + 1) % p; for (let x = 0; x < N; x++) { const u = x / N * p, i = u | 0, fx = smooth(u - i), i1 = (i + 1) % p; o[y * N + x] = lerp(lerp(L[j * p + i], L[j * p + i1], fx), lerp(L[j1 * p + i], L[j1 * p + i1], fx), fy); } } return o; };
  const mix = (list) => { const o = new Float32Array(N * N); let w = 0; for (const [p, a, s] of list) { const l = layer(p, s); w += a; for (let i = 0; i < o.length; i++) o[i] += l[i] * a; } for (let i = 0; i < o.length; i++) o[i] /= w; return o; };
  const R = mix([[32, 0.35, 1], [64, 0.3, 2], [128, 0.35, 3]]), Gc = mix([[4, 0.5, 4], [8, 0.27, 5], [16, 0.15, 6], [32, 0.08, 7]]), B = mix([[6, 0.5, 8], [12, 0.3, 9], [24, 0.2, 10]]), A = layer(128, 11), d = new Uint8Array(N * N * 4);
  const st = (a) => { let mn = 9, mx = -9; for (const v of a) { if (v < mn) mn = v; if (v > mx) mx = v; } return (v) => clamp((v - mn) / (mx - mn), 0, 1) * 255; }, r = st(R), g = st(Gc);
  for (let i = 0; i < N * N; i++) { d[i * 4] = r(R[i]); d[i * 4 + 1] = g(Gc[i]); d[i * 4 + 2] = (1 - Math.abs(B[i] - 0.5) * 3.2) * 255; d[i * 4 + 3] = A[i] * 255; }
  const t = new DataTexture(d, N, N, RGBAFormat, UnsignedByteType); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = NoColorSpace; t.needsUpdate = true; return t;
}

/** Top-down map of lamp light: colour (rgb, linear) and the height of the ground each lamp lights (alpha, metres). */
export function poolTexture(glows, [x0, z0, x1, z1], groundAt, N = 512) {
  const d = new Float32Array(N * N * 4), wt = new Float32Array(N * N), sx = N / (x1 - x0), sz = N / (z1 - z0), c = new Color();
  for (const g of glows) {
    if (!(g.pool > 0)) continue; const y = groundAt(g.p[0], g.p[2], g.p[1]), cx = (g.p[0] - x0) * sx, cz = (g.p[2] - z0) * sz, rx = g.pool * sx, rz = g.pool * sz; c.setHex(g.c);
    for (let j = Math.max(0, Math.floor(cz - rz)); j <= Math.min(N - 1, cz + rz); j++) for (let i = Math.max(0, Math.floor(cx - rx)); i <= Math.min(N - 1, cx + rx); i++) {
      const r = Math.hypot((i + 0.5 - cx) / rx, (j + 0.5 - cz) / rz); if (r >= 1) continue; const k = (1 - r) * (1 - r), q = j * N + i; d[q * 4] += c.r * k; d[q * 4 + 1] += c.g * k; d[q * 4 + 2] += c.b * k; d[q * 4 + 3] += y * k; wt[q] += k;
    }
  }
  const o = new Uint16Array(N * N * 4);
  for (let q = 0; q < N * N; q++) { const m = Math.max(d[q * 4], d[q * 4 + 1], d[q * 4 + 2]), k = m > 0.6 ? (0.6 + 0.5 * (1 - Math.exp(-(m - 0.6) * 1.6))) / m : 1; for (let i = 0; i < 3; i++) o[q * 4 + i] = DataUtils.toHalfFloat(d[q * 4 + i] * k); o[q * 4 + 3] = DataUtils.toHalfFloat(wt[q] > 1e-4 ? d[q * 4 + 3] / wt[q] : 0); }   // crowded lamps level off instead of burning out
  const t = new DataTexture(o, N, N, RGBAFormat, HalfFloatType); t.magFilter = t.minFilter = LinearFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.generateMipmaps = false; t.colorSpace = NoColorSpace; t.needsUpdate = true; return t;
}
