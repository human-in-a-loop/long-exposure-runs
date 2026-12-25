// What a horse looks like: one mesh with saddle, bridle and reins, moved entirely in the vertex shader.
import { TAU } from '../core/math.js';
import { Shape, shapeMaterial, Batch } from './shape.js';

const P = { BODY: 0, FL: 1, FR: 2, BL: 3, BR: 4, NECK: 5, HEAD: 6, TAIL: 7, REIN: 8 }, NECK = [1.28, 0.58], POLL = [1.95, 1.06];
const LEATHER = { slot: 0, c: 0x6b3a22, gloss: 0.35 }, BLACK = { slot: 0, c: 0x231d24, gloss: 0.5 };
/** An oval in x and y, n points counter-clockwise. */
const oval = (z, w, y0, y1, n = 10) => Array.from({ length: n }, (_, i) => { const a = TAU * (i + 0.5) / n; return [Math.cos(a) * w, (y0 + y1) / 2 + Math.sin(a) * (y1 - y0) / 2, z]; });

export function horse() {
  const s = new Shape({ gloss: 0.12, slot: 1 });
  s.loft([[-0.99, 0.08, 1.12, 1.32], [-0.9, 0.21, 1.0, 1.46], [-0.68, 0.285, 0.92, 1.54], [-0.35, 0.29, 0.87, 1.5], [0, 0.285, 0.83, 1.455], [0.32, 0.28, 0.85, 1.5], [0.55, 0.255, 0.9, 1.54], [0.74, 0.185, 0.99, 1.47], [0.87, 0.07, 1.12, 1.35]].map((r) => oval(...r)));
  // legs: thigh, knee, shin, fetlock, hoof
  const leg = (part, x, z, top, r) => s.with({ part }, () => s.at(x, 0, z, () => { const L = [[0.1, 0.05], [0.18, 0.054], [0.45, 0.047], [0.54, 0.066], [0.64, 0.066], [0.85, r * 0.8], [top, r]]; for (let i = 0; i < L.length - 1; i++) s.with(i < 1 ? { slot: 3 } : {}, () => s.cyl(L[i][0], L[i + 1][0], L[i][1], L[i + 1][1], 8, { caps: i === L.length - 2 })); s.with(BLACK, () => s.cyl(0, 0.1, 0.076, 0.056, 8)); }));
  leg(P.FL, 0.155, 0.52, 1.12, 0.12); leg(P.FR, -0.155, 0.52, 1.12, 0.12); leg(P.BL, 0.165, -0.66, 1.2, 0.17); leg(P.BR, -0.165, -0.66, 1.2, 0.17);
  s.with({ part: P.NECK }, () => s.at(0, NECK[0], NECK[1], { pitch: -0.95 }, () => {
    s.loft([[-0.2, 0.16, -0.27, 0.2], [0.05, 0.15, -0.27, 0.22], [0.3, 0.115, -0.2, 0.18], [0.55, 0.092, -0.145, 0.145], [0.78, 0.08, -0.1, 0.13], [0.88, 0.05, -0.05, 0.09]].map((r) => oval(...r)));
    s.with({ slot: 2, gloss: 0 }, () => { for (let i = 0; i < 9; i++) s.at(0.012 * (i % 2 ? 1 : -1), 0.225 - i * 0.011, -0.04 + i * 0.105, { roll: i % 2 ? 0.22 : -0.22 }, () => s.ball(0.034, 0.085, 0.078, 6, 4)); });
  }));
  s.with({ part: P.HEAD }, () => s.at(0, POLL[0], POLL[1], { pitch: 0.75 }, () => {
    s.loft([[-0.12, 0.05, -0.06, 0.07], [-0.05, 0.092, -0.12, 0.115], [0.08, 0.108, -0.16, 0.12], [0.2, 0.09, -0.12, 0.105], [0.34, 0.066, -0.075, 0.08], [0.46, 0.066, -0.07, 0.07], [0.54, 0.056, -0.058, 0.055], [0.585, 0.025, -0.025, 0.02]].map((r) => oval(...r)));
    s.with({ slot: 3 }, () => s.loft([[0.0, 0.012, 0.09, 0.126], [0.14, 0.03, 0.07, 0.121], [0.34, 0.022, 0.05, 0.088], [0.46, 0.028, 0.03, 0.079], [0.52, 0.012, 0.03, 0.065]].map((r) => oval(...r, 6))));
    for (const d of [1, -1]) {
      s.with({ slot: 0, c: 0xfffaf0, gloss: 0.6 }, () => s.at(d * 0.088, 0.045, 0.085, () => s.ball(0.03, 0.034, 0.034, 7, 5))); s.with(BLACK, () => { s.at(d * 0.1, 0.045, 0.095, () => s.ball(0.024, 0.026, 0.025, 6, 4)); s.at(d * 0.04, 0.012, 0.565, () => s.ball(0.013, 0.013, 0.013, 5, 3)); });
      s.at(d * 0.062, 0.09, -0.055, { roll: -d * 0.22, pitch: -0.55 }, () => { s.cyl(0, 0.06, 0.03, 0.036, 6, { caps: false }); s.cyl(0.06, 0.165, 0.036, 0, 6, { caps: false }); });
      s.with({ ...LEATHER, c: 0xc3222b }, () => s.at(d * 0.072, -0.012, 0.4, () => s.ball(0.018, 0.024, 0.024, 6, 4)));
    }
    s.with({ slot: 2, gloss: 0 }, () => { s.at(0, 0.125, 0.0, () => s.ball(0.045, 0.034, 0.08, 6, 4)); s.at(0.01, 0.13, 0.08, { pitch: 0.2 }, () => s.ball(0.03, 0.022, 0.07, 6, 4)); });
    s.with({ ...LEATHER, c: 0xc3222b }, () => { s.loft([oval(0.385, 0.0715, -0.081, 0.085), oval(0.415, 0.0715, -0.08, 0.083)]); s.loft([oval(-0.015, 0.105, -0.147, 0.127), oval(0.012, 0.108, -0.152, 0.129)]); });
  }));
  s.with({ part: P.TAIL, slot: 2, gloss: 0 }, () => s.at(0, 1.4, -0.95, { pitch: 0.3 }, () => { for (const [a, b, p, q] of [[-0.06, 0.05, 0.05, 0.03], [-0.3, -0.06, 0.09, 0.05], [-0.62, -0.3, 0.075, 0.09], [-0.86, -0.62, 0.012, 0.075]]) s.cyl(a, b, p, q, 8, { caps: false }); }));
  // blanket, saddle, girth and stirrups
  const over = (z, grow, a0, a1, n = 9) => { const w = 0.29 + grow, y0 = 0.85, y1 = 1.475 + grow; return Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * i / (n - 1); return [Math.cos(a) * w, (y0 + y1) / 2 + Math.sin(a) * (y1 - y0) / 2, z]; }); };
  const sheet = (Z, grow, a0, a1, style) => s.with(style, () => { for (let k = 0; k < Z.length - 1; k++) { const A = over(Z[k], grow, a0, a1), B = over(Z[k + 1], grow, a0, a1); for (let i = 0; i < A.length - 1; i++) s.quad(A[i], A[i + 1], B[i + 1], B[i]); } });
  sheet([-0.46, -0.41], 0.03, 0.02, Math.PI - 0.02, { slot: 0, c: 0xfbf1df, gloss: 0 }); sheet([-0.41, -0.34], 0.03, 0.02, Math.PI - 0.02, { slot: 0, c: 0x0f6b4f, gloss: 0 }); sheet([-0.34, -0.05, 0.2], 0.03, 0.02, Math.PI - 0.02, { slot: 0, c: 0xc3222b, gloss: 0 }); sheet([0.2, 0.26], 0.03, 0.02, Math.PI - 0.02, { slot: 0, c: 0x0f6b4f, gloss: 0 }); sheet([0.26, 0.31], 0.03, 0.02, Math.PI - 0.02, { slot: 0, c: 0xfbf1df, gloss: 0 });
  s.with(LEATHER, () => {
    s.loft([[-0.37, 0.12, 1.5, 1.63], [-0.32, 0.17, 1.47, 1.635], [-0.22, 0.18, 1.45, 1.57], [-0.04, 0.15, 1.45, 1.545], [0.1, 0.13, 1.45, 1.575], [0.17, 0.09, 1.47, 1.65], [0.2, 0.05, 1.49, 1.65]].map((r) => oval(...r)));
    for (const d of [1, -1]) { s.box(d * 0.325 - 0.012, 0.93, -0.03, d * 0.325 + 0.012, 1.36, 0.02, false); s.at(d * 0.2, 1.36, -0.005, { roll: -d * 1.05 }, () => s.ball(0.03, 0.14, 0.17, 7, 5)); s.with({ slot: 0, c: 0xe8bd62, gloss: 0.8 }, () => { s.box(d * 0.325 - 0.05, 0.8, -0.04, d * 0.325 + 0.05, 0.82, 0.03); for (const k of [-0.05, 0.04]) s.box(d * 0.325 + k, 0.8, -0.02, d * 0.325 + k + 0.012, 0.95, 0.01, false); }); }
  });
  // reins: a strip along z from the bit (0) to the hands (1), placed by the shader
  s.with({ part: P.REIN, ...LEATHER, c: 0xc3222b }, () => { for (const d of [1, -1]) for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6; s.box(d - 0.5, -0.5, a, d + 0.5, 0.5, b, false); } });
  return s;
}

const VBODY = /* glsl */`{ float p = part.x; vec3 q = transformed, n = objectNormal; if (part.y > .5) vDye.rgb = pow((part.y < 1.5 ? iC1 : part.y < 2.5 ? iC2 : iC3).rgb, vec3(2.2));
  float ph = iMove.x, amp = iMove.y, run = iMove.z, tuck = iMove.w, bob = iPose.x, rock = iPose.y, graze = iPose.z, breath = sin(uTime * 1.7 + iPos.x) * (1. - amp);
  if (p > .5 && p < 4.5) {
    float front = p < 2.5 ? 1. : -1., left = (p < 1.5 || (p > 2.5 && p < 3.5)) ? 1. : 0., w = p < 1.5 ? .25 : p < 2.5 ? .75 : p < 3.5 ? 0. : .5, g = p < 1.5 ? .46 : p < 2.5 ? .34 : p < 3.5 ? .12 : 0., th = ph - mix(w, g, run) * 6.2832;
    float a = sin(th) * mix(.42, .82, run) * amp + (front > 0. ? .06 : -.08) * run * amp, b = max(0., cos(th)) * mix(.75, 1.35, run) * amp; a = mix(a, front > 0. ? .85 : -.75, tuck); b = mix(b, front > 0. ? 1.7 : .75, tuck);
    float py = front > 0. ? 1.0 : 1.05, pz = front > 0. ? .52 : -.66, ky = .57; if (q.y < ky) { vec2 r = vec2(q.y - ky, q.z - pz); float c = cos(-b), e = sin(-b), m = smoothstep(ky, ky - .05, q.y); vec2 k = vec2(r.x * c + r.y * e, r.y * c - r.x * e); r = mix(r, k, m); q.y = ky + r.x; q.z = pz + r.y; n.yz = mix(n.yz, vec2(n.y * c + n.z * e, n.z * c - n.y * e), m); }
    vec2 r = vec2(q.y - py, q.z - pz); float c = cos(a), e = sin(a); q.y = py + r.x * c + r.y * e; q.z = pz + r.y * c - r.x * e; n.yz = vec2(n.y * c + n.z * e, n.z * c - n.y * e); q.y += (bob + rock * pz) * smoothstep(0., 1., q.y);
  } else {
    float nod = (.05 * sin(ph * 2.) * (1. - run) + .11 * sin(ph + .6) * run) * amp + .025 * breath, na = nod + .28 * run * amp + graze * 1.78 - tuck * .12, ha = -graze * .92 - .22 * run * amp + tuck * .1 + .5 * nod;
    if (p > 5.5 && p < 6.5) { q.yz = nose(q.yz, vec2(1.95, 1.06), ha); n.yz = nose(n.yz, vec2(0.), ha); }
    if (p > 4.5 && p < 6.5) { q.yz = nose(q.yz, vec2(1.28, .58), na); n.yz = nose(n.yz, vec2(0.), na); }
    if (p > 6.5 && p < 7.5) { float a = sin(uTime * 2.1 + iPos.z) * .16 * (1. - amp) + sin(ph) * .1 * amp, k = clamp((1.4 - q.y) * 1.3, 0., 1.), l = (.75 * run * amp + .5 * tuck) * k; q.x += a * k; q.yz = nose(q.yz, vec2(1.4, -.95), l); n.yz = nose(n.yz, vec2(0.), l); }
    if (p > 7.5) { float t = q.z, d = q.x > 0. ? 1. : -1.; vec2 bit = nose(nose(vec2(1.95 - .29, 1.06 + .27), vec2(1.95, 1.06), ha), vec2(1.28, .58), na); vec3 A = vec3(d * .082, bit.x, bit.y), H = mix(vec3(d * .1, 1.6, .16), vec3(d * .075, iPose.w, .31), step(.1, iPose.w)); vec2 o = vec2(q.x - d, q.y); q = mix(A, H, t); q.y += o.y * .022 - sin(t * 3.1416) * .07; q.x += o.x * .012; n = vec3(d, .3, 0.); }
    if (p < .5) q.y += breath * .006 * step(q.y, 1.2); float up = bob + rock * q.z; q.z -= rock * (q.y - .95); q.y += up;
  }
  float c = iTilt.x, e = iTilt.y; q.yz = vec2(q.y * c + q.z * e, q.z * c - q.y * e); n.yz = vec2(n.y * c + n.z * e, n.z * c - n.y * e);
  q *= iTilt.z; q.xz = turn2(q.xz, iPos.w); n.xz = turn2(n.xz, iPos.w); transformed = q + iPos.xyz; objectNormal = n; }`;
/** For up to `max` horses. */
export const herd = (max) => new Batch(horse().geometry(60), shapeMaterial({ name: 'horse', head: 'in vec4 iPos, iMove, iPose, iTilt, iC1, iC2, iC3; vec2 nose(vec2 q, vec2 o, float a) { q -= o; float c = cos(a), s = sin(a); return o + vec2(q.x * c - q.y * s, q.x * s + q.y * c); }', body: VBODY, wrap: 0.35, rim: 0.55 }), max, { iPos: [4, 'f32'], iMove: [4, 'f32'], iPose: [4, 'f32'], iTilt: [4, 'f32'], iC1: [4, 'u8'], iC2: [4, 'u8'], iC3: [4, 'u8'] });
