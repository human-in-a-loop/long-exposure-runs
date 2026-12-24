// Textures made at start-up: tiling noise, the sign atlas and the map of lamp light on the ground.
import { DataTexture, CanvasTexture, RGBAFormat, RedFormat, HalfFloatType, UnsignedByteType, RepeatWrapping, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, DataUtils } from '../../vendor/three.min.js';
import { ATLAS } from '../world/kit.js';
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

const FONT = { block: '900 {}px "Bungee", "Arial Black", Impact, sans-serif', sans: '700 {}px "Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif', script: 'italic 700 {}px "Brush Script MT", "Snell Roundhand", cursive', stencil: '900 {}px "Bungee", Impact, sans-serif' };
/** Paint every sign the builder asked for. */
export function paintSigns(signs, maxAniso = 4) {
  const c = document.createElement('canvas'); c.width = c.height = ATLAS; const x = c.getContext('2d'); x.fillStyle = '#777'; x.fillRect(0, 0, ATLAS, ATLAS); x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const s of signs) {
    const [px, py, w, h] = s.px, st = s.style || {}; x.save(); x.beginPath(); x.rect(px, py, w, h); x.clip(); x.fillStyle = st.bg || '#26222e'; x.fillRect(px, py, w, h);
    const bw = Math.max(2, Math.min(w, h) * 0.05); if (st.border) { x.strokeStyle = st.border; x.lineWidth = bw; x.strokeRect(px + bw, py + bw, w - 2 * bw, h - 2 * bw); }
    const lines = String(s.text).split('\n').filter((t) => t.length), F = FONT[st.font] || FONT.block; if (lines.length) {
      let size = h * 0.72 / lines.length; x.font = F.replace('{}', size); const wide = Math.max(...lines.map((t) => x.measureText(t).width)); size *= Math.min(1, w * 0.86 / wide); x.font = F.replace('{}', size); x.fillStyle = st.fg || '#f6f1e6';
      if (st.neon) { x.shadowColor = st.fg || '#ff4f8b'; x.shadowBlur = size * 0.35; }
      lines.forEach((t, i) => { x.fillText(t, px + w / 2, py + h / 2 + (i - (lines.length - 1) / 2) * size * 1.08 + size * 0.04); });
    }
    x.restore();
  }
  const t = new CanvasTexture(c); t.flipY = false; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = maxAniso; t.colorSpace = NoColorSpace; return t;
}

/** Top-down maps of lamp light: colour (rgb) and the height of the lamps above the ground they light. */
export function poolTextures(glows, [x0, z0, x1, z1], groundAt, N = 512) {
  const rgb = new Float32Array(N * N * 3), hs = new Float32Array(N * N), wt = new Float32Array(N * N), sx = N / (x1 - x0), sz = N / (z1 - z0);
  for (const g of glows) {
    if (!(g.pool > 0)) continue; const r = g.pool, y = groundAt(g.p[0], g.p[2], g.p[1]), cx = (g.p[0] - x0) * sx, cz = (g.p[2] - z0) * sz, rx = r * sx, rz = r * sz, C = [(g.c >> 16 & 255) / 255, (g.c >> 8 & 255) / 255, (g.c & 255) / 255];
    for (let j = Math.max(0, Math.floor(cz - rz)); j <= Math.min(N - 1, cz + rz); j++) for (let i = Math.max(0, Math.floor(cx - rx)); i <= Math.min(N - 1, cx + rx); i++) {
      const d = Math.hypot((i + 0.5 - cx) / rx, (j + 0.5 - cz) / rz); if (d >= 1) continue; const k = (1 - d) * (1 - d), q = j * N + i; rgb[q * 3] += C[0] * k; rgb[q * 3 + 1] += C[1] * k; rgb[q * 3 + 2] += C[2] * k; hs[q] += y * k; wt[q] += k;
    }
  }
  const c8 = new Uint8Array(N * N * 4), h16 = new Uint16Array(N * N);
  for (let q = 0; q < N * N; q++) { for (let k = 0; k < 3; k++) c8[q * 4 + k] = clamp(Math.sqrt(rgb[q * 3 + k]) * 0.9, 0, 1) * 255; c8[q * 4 + 3] = 255; h16[q] = DataUtils.toHalfFloat(((wt[q] > 1e-4 ? hs[q] / wt[q] : 0) + 20) / 180); }
  const a = new DataTexture(c8, N, N, RGBAFormat, UnsignedByteType), b = new DataTexture(h16, N, N, RedFormat, HalfFloatType);
  for (const t of [a, b]) { t.magFilter = t.minFilter = LinearFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.generateMipmaps = false; t.colorSpace = NoColorSpace; t.needsUpdate = true; } return [a, b];
}
