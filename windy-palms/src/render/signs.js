// Paints every sign in the city into one shared picture. All lettering layouts and icons are drawn here, by hand, in code.
import { CanvasTexture, ClampToEdgeWrapping, LinearMipmapLinearFilter, NoColorSpace, Color } from '../../vendor/three.min.js';
import { ATLAS } from '../world/kit.js';
import { rng } from '../core/math.js';

const FONT = { block: '400 {}px "Bungee", "Arial Black", Impact, sans-serif', sans: '700 {}px "Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif', script: 'italic 700 {}px "Barlow Semi Condensed", "Arial Narrow", Arial, sans-serif', stencil: '400 {}px "Bungee", Impact, sans-serif' };
const FACES = [['Bungee', '400', 'bungee-latin-400-normal.woff2'], ['Barlow Semi Condensed', '700', 'barlow-semi-condensed-latin-700-normal.woff2']];
/** Resolves true once the sign fonts can be drawn with, false after `ms`. Pages without the font stylesheet get the files loaded directly. */
export function signFonts(ms = 2500) {
  const F = globalThis.document?.fonts; if (!F?.load) return Promise.resolve(false);
  const one = async ([name, weight, file]) => { const got = await F.load(`${weight} 40px "${name}"`); if (got.length) return; const f = new FontFace(name, `url(${new URL(`../../assets/fonts/${file}`, import.meta.url)})`, { weight }); F.add(await f.load()); };
  return Promise.race([Promise.all(FACES.map(one)).then(() => true, () => false), new Promise((ok) => setTimeout(ok, ms, false))]);
}

const _c = new Color();
const css = (c) => (typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c);
const mix = (a, b, t) => { const p = new Color(css(a)).convertLinearToSRGB(), q = _c.set(css(b)).convertLinearToSRGB(); return `rgb(${[p.r + (q.r - p.r) * t, p.g + (q.g - p.g) * t, p.b + (q.b - p.b) * t].map((v) => Math.round(v * 255)).join(',')})`; };
const luma = (c) => { _c.set(css(c)).convertLinearToSRGB(); return _c.r * 0.3 + _c.g * 0.59 + _c.b * 0.11; };
const INK = '#26222e', PAPER = '#f6f1e6';

// ---------------------------------------------------------------- icons: drawn in a box from -1 to 1, y down
const poly = (x, p) => { x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.closePath(); };
const disc = (x, a, b, r, ry = r) => { x.beginPath(); x.ellipse(a, b, r, ry, 0, 0, 7); };
const ray = (n, R, r, a0 = -Math.PI / 2) => Array.from({ length: n * 2 }, (_, i) => { const a = a0 + i * Math.PI / n, q = i % 2 ? r : R; return [q * Math.cos(a), q * Math.sin(a)]; });
function kit(x, ink) {
  const ink_ = (w = 0.11) => { x.lineWidth = w; x.strokeStyle = ink; x.stroke(); };
  return { fill: (c, w) => { x.fillStyle = c; x.fill(); if (w !== 0) ink_(w); }, line: (c, w) => { x.strokeStyle = c; x.lineWidth = w; x.stroke(); } };
}
const arrow = (x, k, fg, s) => { poly(x, [[-0.86 * s, -0.27], [0.08 * s, -0.27], [0.08 * s, -0.72], [0.9 * s, 0], [0.08 * s, 0.72], [0.08 * s, 0.27], [-0.86 * s, 0.27]]); k.fill(fg); };
const ICONS = {
  pizza(x, k) {
    x.rotate(0.22); x.beginPath(); x.moveTo(-0.72, -0.46); x.quadraticCurveTo(0, -0.86, 0.72, -0.46); x.lineTo(0.08, 0.84); x.quadraticCurveTo(0, 0.95, -0.08, 0.84); x.closePath(); k.fill('#f7c64b');
    x.beginPath(); x.moveTo(-0.84, -0.42); x.quadraticCurveTo(0, -1.0, 0.84, -0.42); x.quadraticCurveTo(0.9, -0.66, 0.7, -0.78); x.quadraticCurveTo(0, -1.2, -0.7, -0.78); x.quadraticCurveTo(-0.9, -0.66, -0.84, -0.42); k.fill('#c98744');
    for (const [a, b, r] of [[-0.28, -0.28, 0.17], [0.27, -0.16, 0.18], [-0.03, 0.27, 0.15]]) { disc(x, a, b, r); k.fill('#cf3b25', 0.07); } x.beginPath(); x.moveTo(0.3, 0.32); x.quadraticCurveTo(0.42, 0.62, 0.3, 0.8); k.line('#f7c64b', 0.13);
  },
  donut(x, k) {
    disc(x, 0, 0.06, 0.88); k.fill('#d79a56'); x.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * 6.2832, r = 0.76 + 0.06 * Math.sin(a * 7 + 1); x.lineTo(r * Math.cos(a), r * Math.sin(a)); } x.closePath(); k.fill('#ff8fb8', 0.07); disc(x, 0, 0.02, 0.28); k.fill('#fbe9d0', 0.09);
    const C = ['#f6f1e6', '#25c0b7', '#f2ac2e', '#2b55c9']; for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.42 + (i % 3) * 0.12; x.beginPath(); x.moveTo(r * Math.cos(a), r * Math.sin(a)); x.lineTo(r * Math.cos(a) + 0.11 * Math.cos(i * 1.7), r * Math.sin(a) + 0.11 * Math.sin(i * 1.7)); k.line(C[i % 4], 0.075); }
  },
  palm(x, k) {
    x.beginPath(); x.moveTo(-0.16, 0.9); x.quadraticCurveTo(-0.12, 0.2, 0.06, -0.3); x.lineTo(0.2, -0.26); x.quadraticCurveTo(0.1, 0.3, 0.14, 0.9); x.closePath(); k.fill('#a9825c', 0.09);
    for (const [a, l] of [[-2.75, 0.86], [-2.1, 0.74], [-1.05, 0.74], [-0.4, 0.86], [2.7, 0.7], [0.42, 0.7]]) { const c = Math.cos(a), s = Math.sin(a), n = [-s, c], g = c > 0 ? 1 : -1; x.beginPath(); x.moveTo(0.12, -0.32); x.quadraticCurveTo(0.12 + c * l * 0.5 + n[0] * -0.24 * g, -0.32 + s * l * 0.5 - 0.24, 0.12 + c * l, -0.32 + s * l + 0.16); x.quadraticCurveTo(0.12 + c * l * 0.5 + n[0] * 0.12 * g, -0.32 + s * l * 0.5 + 0.12, 0.12, -0.32); k.fill('#5f9a55', 0.08); }
    for (const [a, b] of [[0.02, -0.2], [0.24, -0.18]]) { disc(x, a, b, 0.1); k.fill('#7d5140', 0.06); }
  },
  wave(x, k) {
    x.beginPath(); x.moveTo(-0.95, 0.66); x.bezierCurveTo(-0.6, -0.5, 0.05, -1.05, 0.62, -0.62); x.bezierCurveTo(0.98, -0.34, 0.86, 0.16, 0.5, 0.1); x.bezierCurveTo(0.68, -0.12, 0.5, -0.4, 0.2, -0.3); x.bezierCurveTo(-0.16, -0.16, -0.06, 0.5, 0.95, 0.5); x.lineTo(0.95, 0.66); x.closePath(); k.fill('#25c0b7');
    x.beginPath(); x.moveTo(-0.5, 0.42); x.bezierCurveTo(-0.3, -0.2, 0, -0.56, 0.4, -0.52); k.line(PAPER, 0.1); for (const [a, b, r] of [[0.82, -0.52, 0.1], [0.92, -0.22, 0.07]]) { disc(x, a, b, r); k.fill(PAPER, 0.05); }
  },
  train(x, k) {
    x.beginPath(); x.roundRect(-0.66, -0.82, 1.32, 1.36, 0.26); k.fill('#e8edf0'); x.beginPath(); x.roundRect(-0.5, -0.58, 1, 0.56, 0.1); k.fill('#2f5d73', 0.08); poly(x, [[-0.4, -0.12], [-0.12, -0.5], [0.06, -0.5], [-0.22, -0.12]]); k.fill('#9cc7dd', 0);
    x.fillStyle = '#ff7f3b'; x.fillRect(-0.6, 0.1, 1.2, 0.18); for (const s of [-0.42, 0.42]) { disc(x, s, 0.38, 0.09); k.fill('#ffd94a', 0.05); } for (const s of [-1, 1]) { x.beginPath(); x.moveTo(0.34 * s, 0.6); x.lineTo(0.6 * s, 0.94); k.line(k.ink, 0.13); } x.beginPath(); x.moveTo(-0.5, 0.78); x.lineTo(0.5, 0.78); k.line(k.ink, 0.1);
  },
  board(x, k) {
    x.rotate(-0.5); for (const s of [-0.46, 0.46]) { x.beginPath(); x.roundRect(s - 0.1, 0.02, 0.2, 0.24, 0.04); k.fill('#aeb8bd', 0.06); disc(x, s, 0.34, 0.19); k.fill('#f6f1e6', 0.09); disc(x, s, 0.34, 0.05); k.fill(k.ink, 0); }
    x.beginPath(); x.moveTo(-0.95, -0.3); x.quadraticCurveTo(-0.8, -0.02, -0.55, -0.02); x.lineTo(0.55, -0.02); x.quadraticCurveTo(0.8, -0.02, 0.95, -0.3); k.line(k.ink, 0.32); x.beginPath(); x.moveTo(-0.95, -0.3); x.quadraticCurveTo(-0.8, -0.02, -0.55, -0.02); x.lineTo(0.55, -0.02); x.quadraticCurveTo(0.8, -0.02, 0.95, -0.3); k.line('#ff4f8b', 0.16);
  },
  arrow(x, k, fg) { arrow(x, k, fg, 1); }, arrowleft(x, k, fg) { arrow(x, k, fg, -1); },
  star(x, k, fg) { x.lineJoin = 'round'; poly(x, ray(5, 0.92, 0.44)); k.fill(fg, 0.13); poly(x, ray(5, 0.5, 0.24)); k.fill('rgba(255,255,255,.35)', 0); },
  wheel(x, k) {
    disc(x, 0, 0, 0.88); k.fill('#f6f1e6'); disc(x, 0, 0, 0.62); k.fill('#ff7f3b', 0.07); disc(x, 0, 0, 0.36); k.fill('#c9d2d6', 0.08); for (let i = 0; i < 7; i++) { const a = i * 0.8976; disc(x, 0.23 * Math.cos(a), 0.23 * Math.sin(a), 0.065); k.fill('#8a969c', 0); } disc(x, 0, 0, 0.1); k.fill(k.ink, 0);
    x.beginPath(); x.arc(0, 0, 0.75, 3.5, 4.4); k.line('#ffffff', 0.09);
  },
  sun(x, k) { poly(x, ray(12, 0.95, 0.66)); k.fill('#ff7f3b', 0.09); disc(x, 0, 0, 0.56); k.fill('#ffd24a', 0.08); x.save(); disc(x, 0, 0, 0.52); x.clip(); x.fillStyle = '#ff7f3b'; for (const [y, h] of [[0.1, 0.07], [0.25, 0.09], [0.41, 0.12]]) x.fillRect(-1, y, 2, h); x.restore(); },
  taco(x, k) {
    x.beginPath(); for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI; disc(x, 0.72 * Math.cos(a), 0.34 + 0.76 * Math.sin(a), 0.17); k.fill(['#7fae4a', '#cf3b25', '#7fae4a', '#f7c64b'][i % 4], 0.07); }
    x.beginPath(); x.moveTo(-0.92, 0.5); x.bezierCurveTo(-0.86, -0.5, 0.86, -0.5, 0.92, 0.5); x.quadraticCurveTo(0.9, 0.64, 0.74, 0.64); x.lineTo(-0.74, 0.64); x.quadraticCurveTo(-0.9, 0.64, -0.92, 0.5); k.fill('#f2b04a'); for (const [a, b] of [[-0.5, 0.36], [-0.16, 0.08], [0.2, 0.34], [0.5, 0.2], [-0.02, 0.46]]) { disc(x, a, b, 0.05); k.fill('#c98744', 0); }
  },
  coffee(x, k) {
    x.beginPath(); x.arc(0.6, 0.16, 0.26, -1.4, 1.5); k.line(k.ink, 0.28); x.beginPath(); x.arc(0.6, 0.16, 0.26, -1.4, 1.5); k.line(PAPER, 0.1); x.beginPath(); x.moveTo(-0.7, -0.22); x.lineTo(0.62, -0.22); x.quadraticCurveTo(0.6, 0.8, 0.2, 0.8); x.lineTo(-0.28, 0.8); x.quadraticCurveTo(-0.68, 0.8, -0.7, -0.22); k.fill(PAPER); disc(x, -0.04, -0.2, 0.64, 0.15); k.fill('#5c3a28', 0.08);
    for (const s of [-0.32, 0, 0.32]) { x.beginPath(); x.moveTo(s, -0.46); x.bezierCurveTo(s - 0.18, -0.62, s + 0.18, -0.74, s, -0.94); k.line(PAPER, 0.09); }
  },
  crown(x, k) { poly(x, [[-0.82, 0.6], [-0.92, -0.36], [-0.42, 0.02], [0, -0.66], [0.42, 0.02], [0.92, -0.36], [0.82, 0.6]]); k.fill('#f7c64b'); x.beginPath(); x.rect(-0.8, 0.36, 1.6, 0.28); k.fill('#e0942a', 0.08); for (const [a, b] of [[-0.92, -0.42], [0, -0.74], [0.92, -0.42]]) { disc(x, a, b, 0.12); k.fill('#ff4f8b', 0.07); } disc(x, 0, 0.5, 0.09); k.fill('#25c0b7', 0.05); },
  bolt(x, k, fg) { poly(x, [[0.2, -0.95], [-0.62, 0.14], [-0.08, 0.14], [-0.24, 0.95], [0.62, -0.24], [0.08, -0.24]]); k.fill(fg); },
  gull(x, k) {
    x.beginPath(); x.moveTo(-0.98, -0.42); x.quadraticCurveTo(-0.5, -0.66, -0.1, 0.02); x.quadraticCurveTo(0.5, -0.8, 0.98, -0.5); x.quadraticCurveTo(0.6, -0.3, 0.42, 0.2); x.quadraticCurveTo(0.2, 0.62, -0.26, 0.42); x.quadraticCurveTo(-0.5, 0.1, -0.98, -0.42); k.fill('#ffffff', 0.09); poly(x, [[-0.98, -0.42], [-0.74, -0.5], [-0.64, -0.26]]); k.fill('#5f6b72', 0.05); poly(x, [[0.98, -0.5], [0.74, -0.56], [0.7, -0.3]]); k.fill('#5f6b72', 0.05);
    disc(x, 0.3, 0.3, 0.24); k.fill('#ffffff', 0.08); poly(x, [[0.5, 0.22], [0.92, 0.38], [0.48, 0.44]]); k.fill('#ff9f2e', 0.07); disc(x, 0.36, 0.24, 0.05); k.fill(INK, 0);
  },
};
/** Names accepted by style.art. */
export const ART = Object.keys(ICONS);
function icon(x, name, cx, cy, r, fg, bg) {
  const f = ICONS[name]; if (!f) return; const dark = luma(bg) < 0.24, ink = dark ? '#120f1a' : INK; x.save(); x.translate(cx, cy); x.scale(r, r); x.lineJoin = x.lineCap = 'round';
  if (dark) { const k0 = kit(x, PAPER); x.save(); f(x, { ...k0, ink: PAPER, fill: (c, w) => { if (w === 0) return; x.lineWidth = 0.24; x.strokeStyle = mix(bg, PAPER, 0.85); x.stroke(); }, line: (c, w) => { x.lineWidth = w + 0.12; x.strokeStyle = mix(bg, PAPER, 0.85); x.stroke(); } }, fg); x.restore(); }   // a pale sticker edge keeps icons readable on dark boards
  const k = kit(x, ink); k.ink = ink; f(x, k, fg); x.restore();
}

// ---------------------------------------------------------------- lettering
/** Text in the box centred on (cx, cy). Long words are squeezed a little before they shrink. */
function letters(x, text, st, cx, cy, W, H) {
  const lines = String(text).split('\n').filter((t) => t.length); if (!lines.length) return; const F = FONT[st.font] || FONT.block, script = st.font === 'script', fg = css(st.fg || PAPER), bg = css(st.bg || INK), step = st.font === 'sans' || script ? 1.0 : 1.02;
  let size = Math.min(H / (lines.length * step) / (script ? 1.12 : st.font === 'sans' ? 0.92 : 0.86), H); x.font = F.replace('{}', size); const wide = Math.max(...lines.map((t) => x.measureText(t).width)) * (script ? 1.08 : 1), sx = Math.max(0.8, Math.min(1, W / wide)); size *= Math.min(1, W / (wide * sx)); x.font = F.replace('{}', size);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = x.lineCap = 'round'; const cap = size * (st.font === 'sans' || script ? 0.7 : 0.72);
  lines.forEach((t, i) => {
    x.save(); x.translate(cx, cy + (i - (lines.length - 1) / 2) * size * step + cap / 2); x.scale(sx, 1); if (script) x.transform(1, -0.07, -0.1, 1, 0, 0);
    if (st.neon) {                                          // glass tubes: glow, coloured gas, white-hot core
      const w = Math.max(1.6, size * 0.075); x.strokeStyle = mix(bg, '#000000', 0.45); x.lineWidth = w * 2.2; x.strokeText(t, w * 0.8, w * 0.9); x.shadowColor = fg; x.strokeStyle = fg; x.lineWidth = w * 1.7; for (const b of [0.55, 0.22]) { x.shadowBlur = size * b; x.strokeText(t, 0, 0); } x.shadowBlur = 0; x.strokeStyle = mix(fg, '#ffffff', 0.72); x.lineWidth = Math.max(0.9, w * 0.62); x.strokeText(t, 0, 0);
    } else {
      const deep = size > 26 && st.font !== 'sans' && st.font !== 'stencil', d = size * 0.055; if (deep) { x.fillStyle = x.strokeStyle = mix(bg, '#1a1420', luma(bg) > 0.7 ? 0.35 : 0.5); x.lineWidth = d * 0.7; for (let k = 1; k <= 3; k++) { x.fillText(t, d * k / 3, d * k / 3); x.strokeText(t, d * k / 3, d * k / 3); } } x.fillStyle = fg; x.fillText(t, 0, 0);
      if (script && i === lines.length - 1) { const w = x.measureText(t).width; x.beginPath(); x.moveTo(-w * 0.42, size * 0.2); x.quadraticCurveTo(w * 0.1, size * 0.3, w * 0.5, size * 0.1); x.quadraticCurveTo(w * 0.15, size * 0.38, -w * 0.42, size * 0.2); x.fill(); }
      if (st.font === 'stencil') { const w = x.measureText(t).width; x.fillStyle = bg; for (let q = -w / 2 + size * 0.36; q < w / 2; q += size * 0.72) x.fillRect(q, -cap * 1.1, size * 0.07, cap * 1.25); }
    }
    x.restore();
  });
}

function one(x, s, seed) {
  const [px, py, w, h] = s.px, st = s.style || {}, bg = css(st.bg || INK), fg = css(st.fg || PAPER), m = Math.min(w, h), edge = m * (st.border ? 0.055 : 0), r = st.round ? m * (typeof st.round === 'number' ? Math.min(0.5, st.round) : 0.24) : 0, R = rng(seed * 97 + 11);
  x.save(); x.beginPath(); x.rect(px - 1, py - 1, w + 2, h + 2); x.clip(); x.translate(px, py);
  x.fillStyle = r ? mix(bg, '#15111c', 0.72) : bg; x.fillRect(-1, -1, w + 2, h + 2); if (r) { x.beginPath(); x.roundRect(0, 0, w, h, r); x.fillStyle = bg; x.fill(); }
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(20,10,40,.14)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  let y0 = 0, y1 = h;
  if (st.stripes) {                                         // hazard tape along the bottom, or colour bands from a list
    const L = Array.isArray(st.stripes) ? st.stripes : [st.stripes === true ? '#f2ac2e' : st.stripes], b = h * 0.16; y1 = h - b - edge; x.save(); x.beginPath(); x.rect(0, y1, w, b); x.clip();
    if (L.length === 1) { x.fillStyle = css(L[0]); x.fillRect(0, y1, w, b); x.fillStyle = INK; for (let q = -b; q < w + b; q += b * 1.3) { poly(x, [[q, y1 + b], [q + b * 0.65, y1 + b], [q + b * 1.65, y1], [q + b, y1]]); x.fill(); } } else L.forEach((c, i) => { x.fillStyle = css(c); x.fillRect(0, y1 + b * i / L.length, w, b / L.length + 1); }); x.restore();
  }
  if (st.border) { x.strokeStyle = css(st.border); x.lineWidth = edge; const q = edge * 1.15; if (st.neon) { x.shadowColor = css(st.border); x.shadowBlur = m * 0.12; } x.beginPath(); x.roundRect(q, q, w - 2 * q, h - 2 * q, r ? Math.max(1, r - q) : m * 0.03); x.stroke(); if (st.neon) { x.stroke(); x.shadowBlur = 0; x.strokeStyle = mix(st.border, '#ffffff', 0.7); x.lineWidth = edge * 0.35; x.stroke(); } }
  const pad = m * 0.09 + edge * 1.6, X = pad, W = w - 2 * pad, Y = y0 + pad * 0.8, H = y1 - y0 - pad * 1.6, art = ICONS[st.art] ? st.art : null, text = String(s.text || '').trim().length > 0;
  if (art && !text) icon(x, art, w / 2, (y0 + y1) / 2, Math.min(W, H) * 0.47, fg, bg);
  else if (art && W / H > 1.5) { const q = Math.min(H, W * 0.34), right = art === 'arrow'; icon(x, art, right ? X + W - q / 2 : X + q / 2, Y + H / 2, q * 0.47, fg, bg); letters(x, s.text, st, X + (right ? 0 : q * 1.1) + (W - q * 1.1) / 2, Y + H / 2, W - q * 1.14, H * 0.9); }
  else if (art) { const q = Math.min(H * 0.56, W); icon(x, art, w / 2, Y + q / 2, q * 0.47, fg, bg); letters(x, s.text, st, w / 2, Y + q + (H - q) / 2 + H * 0.02, W, (H - q) * 0.9); }
  else if (text) letters(x, s.text, st, w / 2, Y + H / 2, W, H * 0.92);
  const age = st.neon ? 0 : st.weather ?? 0.22; if (age > 0) {                  // rust runs from the top edge and chips where the paint gave up
    for (let i = 0; i < 4 + age * 18; i++) { const a = R() * w, l = h * (0.15 + 0.5 * R()) * (0.4 + age), q = x.createLinearGradient(0, 0, 0, l); q.addColorStop(0, `rgba(70,38,28,${0.28 * age + 0.03})`); q.addColorStop(1, 'rgba(70,38,28,0)'); x.fillStyle = q; x.fillRect(a, 0, m * (0.01 + 0.035 * R()), l); }
    if (age > 0.3) for (let i = 0; i < age * 40; i++) { x.fillStyle = R() < 0.6 ? 'rgba(120,96,84,.75)' : 'rgba(60,44,46,.7)'; const e = R() < 0.6, a = e ? R() * w : R() < 0.5 ? R() * w * 0.06 : w - R() * w * 0.06, b = e ? (R() < 0.5 ? R() * h * 0.07 : h - R() * h * 0.07) : R() * h; disc(x, a, b, m * (0.006 + 0.022 * R()), m * (0.005 + 0.014 * R())); x.fill(); }
  }
  x.restore();
}

/** Paint every sign the builder asked for. Uses whatever fonts are there and repaints by itself if the real ones arrive later. */
export function paintSigns(signs, maxAniso = 4) {
  const c = document.createElement('canvas'); c.width = c.height = ATLAS; const x = c.getContext('2d');
  const paint = () => { x.fillStyle = '#777'; x.fillRect(0, 0, ATLAS, ATLAS); signs.forEach((s, i) => { if (s.px[2] > 16 || s.px[3] > 16 || i === 0) one(x, s, i); }); };
  const t = new CanvasTexture(c); t.flipY = false; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = maxAniso; t.colorSpace = NoColorSpace; paint();
  if (signs.length) t.userData.ready = signFonts(15000).then((ok) => { if (ok) { paint(); t.needsUpdate = true; } return ok; }); return t;
}
