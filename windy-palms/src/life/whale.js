// The whale itself, about ten metres of it, nose to +z, its middle at the origin. The tail beats in the vertex shader.
import { Shape, Batch, shapeMaterial } from './shape.js';
import { quatFromFrame, clamp01 } from '../core/math.js';
import { SHADOW } from './decals.js';

const TAU = Math.PI * 2;
/** Back and belly, one pair for each whale. */
const HUES = [[0x3d6fb6, 0xdfe9f2], [0x2f8f8a, 0xf2ead2], [0x6e5bb0, 0xf6d9e6], [0x52688a, 0xe8e2d8], [0xd8688a, 0xffe8d6]];

export function whale() {
  const s = new Shape(), SKIN = { slot: 1, gloss: 0.62 }, BELLY = { slot: 2, gloss: 0.4 }, EYE = { c: 0xfdfcf7, gloss: 0.9 }, BLACK = { c: 0x191a22, gloss: 0.9 };
  const R = [[-5, 0.18, 0.16, 0.35], [-4, 0.42, 0.4, 0.2], [-2.7, 0.9, 0.85, 0.05], [-1, 1.42, 1.35, 0], [0.9, 1.68, 1.55, 0], [2.6, 1.6, 1.42, -0.02], [3.8, 1.3, 1.1, -0.08], [4.6, 0.85, 0.65, -0.15], [4.95, 0.3, 0.2, -0.2]], N = 16;
  const at = (i, j) => { const [z, rx, ry, cy] = R[i], a = TAU * j / N; return [rx * Math.cos(a), cy + ry * Math.sin(a), z]; };
  for (let j = 0; j < N; j++) {
    const low = Math.sin(TAU * (j + 0.5) / N) < -0.3;
    s.with(low ? { ...BELLY, ao: j % 2 ? 1 : 0.78 } : SKIN, () => { for (let i = 0; i < R.length - 1; i++) s.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)); });
  }
  s.with(SKIN, () => { s.poly(Array.from({ length: N }, (_, j) => at(R.length - 1, j))); s.poly(Array.from({ length: N }, (_, j) => at(0, N - 1 - j))); });
  for (const e of [1, -1]) {
    s.with(SKIN, () => { s.leaf([[0, 0.35, -4.7], [e * 1.2, 0.42, -5.2], [e * 2.5, 0.5, -6.3], [e * 1.3, 0.46, -6.35], [0, 0.36, -5.55]]); s.leaf([[e * 1.45, -0.55, 1.9], [e * 3.1, -1.35, 0.5], [e * 2.8, -1.45, 0.1], [e * 1.4, -0.75, 0.6]]); });
    s.with(EYE, () => s.at(e * 1.36, 0.08, 3.2, () => s.ball(0.26))); s.with(BLACK, () => s.at(e * 1.52, 0.11, 3.27, () => s.ball(0.15)));
    s.with(BLACK, () => { const m = [[e * 1.6, -0.55, 2.7], [e * 1.34, -0.48, 3.82], [e * 0.88, -0.38, 4.62], [0, -0.34, 4.99]]; for (let i = 0; i < 3; i++) s.rod(m[i], m[i + 1], 0.035); });
  }
  s.with(SKIN, () => s.leaf([[0, 1.28, -1.4], [0, 2.1, -2.45], [0, 0.95, -2.75]])); s.with(BLACK, () => s.at(0, 1.45, 2.2, () => s.ball(0.2, 0.08, 0.28)));
  return s;
}

/** What it leaves on the ground: cracks running out from the middle and a ring of broken paving. One unit across the radius. */
function wreckage() {
  const s = new Shape(), DARK = { c: 0x2b2532, gloss: 0.05 }, SLAB = [{ c: 0xa79f95, gloss: 0.1 }, { c: 0x7d7670, gloss: 0.1 }];
  s.with(DARK, () => {
    for (let i = 0; i < 13; i++) {
      const at = (k) => { const a = TAU * i / 13 + Math.sin(i * 7.3 + k * 2.9) * 0.2, d = 0.12 + 0.3 * k * (0.85 + 0.2 * Math.sin(i * 3.1)); return [Math.sin(a) * d, Math.cos(a) * d, a]; };
      for (let k = 0; k < 3; k++) { const [x0, z0, a] = at(k), [x1, z1, b] = at(k + 1), u = 0.03 - 0.009 * k, v = 0.021 - 0.009 * k; s.quad([x0 + Math.cos(a) * u, 0.004, z0 - Math.sin(a) * u], [x0 - Math.cos(a) * u, 0.004, z0 + Math.sin(a) * u], [x1 - Math.cos(b) * v, 0.004, z1 + Math.sin(b) * v], [x1 + Math.cos(b) * v, 0.004, z1 - Math.sin(b) * v]); }
    }
  });
  for (let i = 0; i < 22; i++) {
    const a = TAU * i / 22 + Math.sin(i * 5.7) * 0.12, d = 0.72 + 0.22 * Math.abs(Math.sin(i * 2.3)), h = 0.025 + 0.035 * Math.abs(Math.sin(i * 4.1)), w = 0.03 + 0.03 * Math.abs(Math.cos(i * 3.7));
    s.with(SLAB[i % 2], () => s.at(Math.sin(a) * d, h * 0.5, Math.cos(a) * d, { yaw: a + i, pitch: Math.sin(i * 1.9) * 0.6 }, () => s.box(-w, -h, -w * 0.7, w, h, w * 0.7)));
  }
  return s;
}

const HEAD = /* glsl */`in vec4 iPos, iTurn, iC1, iC2; in vec2 iWag; vec3 turned(vec3 v) { vec3 t = 2. * cross(iTurn.xyz, v); return v + iTurn.w * t + cross(iTurn.xyz, t); }`;
const BODY = /* glsl */`{ vec3 q = transformed, n = objectNormal; if (part.y > .5) vDye.rgb = pow((part.y < 1.5 ? iC1 : iC2).rgb, vec3(2.2));
  float back = max(0., -q.z - .3); q.y += sin(iWag.x - back * .65) * iWag.y * back * back * .05;
  transformed = turned(q * iPos.w) + iPos.xyz; objectNormal = turned(n); }`;

const _f = [0, 0, 1], _u = [0, 1, 0], _q = [0, 0, 0, 1];
export class WhaleView {
  constructor(max = 130) {
    this.batch = new Batch(whale().geometry(62), shapeMaterial({ name: 'whale', head: HEAD, body: BODY, wrap: 0.3, rim: 0.55 }), max, { iPos: [4, 'f32'], iTurn: [4, 'f32'], iWag: [2, 'f32'], iC1: [4, 'u8'], iC2: [4, 'u8'] });
    this.ruins = new Batch(wreckage().geometry(30), this.batch.mesh.material, 40, { iPos: [4, 'f32'], iTurn: [4, 'f32'], iWag: [2, 'f32'], iC1: [4, 'u8'], iC2: [4, 'u8'] });
    this.list = []; this.holes = [];
  }
  /** Called with life's own frustum test and shadow pool. */
  draw(seen, eye, shadow) {
    const D = this.batch.data; let n = 0;
    for (const f of this.list) {
      if (n >= this.batch.max) break;
      // a shadow that swells on the ground as it comes: the only warning you get
      if (f.state === 'fall') { const k = clamp01(1 - (f.y - f.gy) / 90), s = f.size * (0.35 + 0.85 * k); shadow(f.x, f.gy + 0.04, f.z, f.yaw, 1.9 * s, 5 * s, 0.6, SHADOW); }
      else if (f.state === 'swim' && !f.wet) shadow(f.x, f.gy + 0.04, f.z, f.yaw, 1.7 * f.size, 4.6 * f.size, 1, SHADOW);
      if (!seen(f.x, f.z, 7 * f.size)) continue;
      const i = n * 4, sn = Math.sin(f.yaw), cs = Math.cos(f.yaw), c = Math.cos(f.pitch), t = Math.sin(f.pitch), a = Math.cos(f.roll), b = Math.sin(f.roll), hue = HUES[f.hue];
      _f[0] = sn * c; _f[1] = t; _f[2] = cs * c; _u[0] = -sn * t * a - cs * b; _u[1] = c * a; _u[2] = -cs * t * a + sn * b; quatFromFrame(_q, _u, _f);
      D.iPos[i] = f.x; D.iPos[i + 1] = f.y; D.iPos[i + 2] = f.z; D.iPos[i + 3] = f.size; for (let k = 0; k < 4; k++) D.iTurn[i + k] = _q[k];
      D.iWag[n * 2] = f.wag; D.iWag[n * 2 + 1] = f.state === 'fall' ? 0.6 : 1;
      for (let k = 0; k < 2; k++) { const C = k ? D.iC2 : D.iC1; C[i] = hue[k] >> 16 & 255; C[i + 1] = hue[k] >> 8 & 255; C[i + 2] = hue[k] & 255; C[i + 3] = 255; }
      n++;
    }
    this.batch.flush(n);
    const R = this.ruins.data; let m = 0;
    for (const c of this.holes) {
      if (m >= this.ruins.max || !c.level || !seen(c.x, c.z, c.r)) continue; const i = m * 4, a = (c.x * 3.7 + c.z) % 3.14;
      R.iPos[i] = c.x; R.iPos[i + 1] = c.y + 0.02; R.iPos[i + 2] = c.z; R.iPos[i + 3] = c.level; R.iTurn[i] = 0; R.iTurn[i + 1] = Math.sin(a); R.iTurn[i + 2] = 0; R.iTurn[i + 3] = Math.cos(a); R.iWag[m * 2] = R.iWag[m * 2 + 1] = 0; m++;
    }
    this.ruins.flush(m);
  }
}
