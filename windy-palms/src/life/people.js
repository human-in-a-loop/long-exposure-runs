// What a person looks like. One soft body for everybody: hair, hat, clothes, luggage and pose all come from numbers, so 46 strangers are one draw call.
import { TAU } from '../core/math.js';
import { Shape, shapeMaterial, Batch } from './shape.js';

const HIP = 0.84, KNEE = 0.45, SHOULDER = 1.31, ELBOW = 1.06;
const SHIRTS = [0xff4f8b, 0xf2ac2e, 0x25c0b7, 0x4f63c8, 0xff7f3b, 0xf6f1e6, 0xa6d13f, 0x6b3f74, 0xee8468, 0x9cc7dd, 0xf6cf7a, 0xcf3b25], PANTS = [0x3a4a6b, 0x26222e, 0xd9c6a4, 0x6b5a4c, 0x25c0b7, 0xf6f1e6, 0x8b4a5e, 0x5f7f58, 0xff7f3b], SKINS = [0xf2c6a2, 0xe0a57c, 0xc58658, 0x9a623f, 0x6e432d, 0x4f3024], HAIRS = [0x2a1d1a, 0x5a3522, 0x9c6a34, 0xd9b36a, 0xb8482c, 0x8d8a90, 0x1c1a24, 0xe06a9a], HATS = [0xf6f1e6, 0xf2ac2e, 0xff4f8b, 0x25c0b7, 0x2b55c9, 0xcf3b25, 0xe6cb98];
export const PROP = { NONE: 0, PHONE: 1, ICE: 2, BOARD: 3, PACK: 4, BAG: 5 };
const GEAR = { NONE: 0, CAP: 1, SUNHAT: 2, BUN: 3, BEANIE: 4 }, P = { TORSO: 0, LEGL: 1, LEGR: 2, ARML: 3, ARMR: 4, HEAD: 5, HAT: 6, BRIM: 7, HAIR: 8, SKIRT: 9, EYE: 10, PUPIL: 11, CURTAIN: 12, PROP: 13, WHEELS: 14 };

/** Level ring of n points; the first one faces the front. */
const oval = (y, rx, rz, z = 0, n = 8, x = 0) => Array.from({ length: n }, (_, i) => { const a = TAU * i / n; return [x + Math.sin(a) * rx, y, z + Math.cos(a) * rz]; });
function person() {
  const s = new Shape({ gloss: 0 });
  // shirt over hips, so that the hem hangs free; a neck
  s.with({ slot: 1 }, () => s.stack([oval(0.785, 0.186, 0.142, 0, 7), oval(0.95, 0.172, 0.132, 0.006, 7), oval(1.15, 0.188, 0.14, 0.01, 7), oval(1.285, 0.19, 0.118, -0.002, 7), oval(1.385, 0.08, 0.07, -0.004, 7)])); s.with({ slot: 2 }, () => s.stack([oval(0.752, 0.09, 0.066, -0.01, 6), oval(0.88, 0.155, 0.115, 0, 6)])); s.with({ slot: 3 }, () => s.stack([oval(1.35, 0.064, 0.062, -0.002, 5), oval(1.47, 0.052, 0.054, 0.004, 5)]));
  for (const [d, leg, arm] of [[1, P.LEGL, P.ARML], [-1, P.LEGR, P.ARMR]]) {
    const X = 0.08 * d; s.with({ slot: 2, part: leg }, () => s.stack([oval(KNEE, 0.068, 0.074, 0, 6, X), oval(0.87, 0.078, 0.09, 0, 6, X)])); s.with({ slot: 5, part: leg }, () => s.stack([oval(0.07, 0.056, 0.062, -0.006, 6, X), oval(KNEE, 0.068, 0.074, 0, 6, X)]));
    s.with({ c: 0xf6f1e6, part: leg, ao: 0.92 }, () => s.at(X, 0, 0.012, () => s.loft([[-0.11, 0.045, 0.085], [0.02, 0.057, 0.105], [0.135, 0.05, 0.066]].map(([z, w, h]) => [[w, 0, z], [w * 0.92, h * 0.62, z], [0, h, z], [-w * 0.92, h * 0.62, z], [-w, 0, z]]))));
    s.with({ slot: 1, part: arm }, () => s.stack([oval(ELBOW - 0.004, 0.05, 0.052, 0, 5, d * 0.214), oval(1.3, 0.06, 0.066, 0, 5, d * 0.204), oval(1.352, 0.03, 0.034, 0, 5, d * 0.178)], { top: true })); s.with({ slot: 7, part: arm }, () => s.stack([oval(0.845, 0.034, 0.037, 0, 5, d * 0.217), oval(ELBOW + 0.01, 0.044, 0.046, 0, 5, d * 0.214)])); s.with({ slot: 3, part: arm }, () => s.at(d * 0.217, 0.8, 0.008, { yaw: TAU / 8 }, () => s.ball(0.05, 0.062, 0.05, 4, 3)));
  }
  // the head: round, with a chin; the face is cut from flat pieces that sit on its two front facets
  s.with({ part: P.HEAD }, () => {
    s.with({ slot: 3 }, () => { s.stack([oval(1.415, 0.062, 0.058, 0.035, 9), oval(1.49, 0.128, 0.135, 0.012, 9), oval(1.59, 0.158, 0.166, 0.002, 9), oval(1.7, 0.146, 0.155, -0.004, 9), oval(1.78, 0.07, 0.075, -0.006, 9)], { low: true, top: true }); s.at(0, 1.562, 0.17, () => s.ball(0.024, 0.026, 0.03, 4, 2)); for (const d of [1, -1]) { const e = [[d * 0.15, 1.535, 0], [d * 0.15, 1.575, 0.026], [d * 0.15, 1.612, 0], [d * 0.15, 1.575, -0.028]], tip = [d * 0.187, 1.582, -0.012]; for (let i = 0; i < 4; i++) { const a = e[i], b = e[(i + 1) % 4]; if (d > 0) s.tri(b, a, tip); else s.tri(a, b, tip); } } });
    for (const d of [1, -1]) { s.with({ slot: 4 }, () => s.at(d * 0.057, 1.664, 0.146, { yaw: d * 0.367, roll: d * -0.1 }, () => s.poly([[-0.028, -0.006, 0.002], [0.028, -0.006, 0.002], [0.028, 0.006, 0.002], [-0.028, 0.006, 0.002]]))); s.with({ c: 0x9c3f48 }, () => { const a = [0, 1.488, 0.156], b = [0, 1.501, 0.155], c = [d * 0.05, 1.517, 0.137], e = [d * 0.046, 1.525, 0.139]; s.poly(d > 0 ? [a, c, e, b] : [a, b, e, c]); }); }
  });
  const dot = (rx, ry, z) => Array.from({ length: 6 }, (_, i) => { const a = TAU * (i + 0.5) / 6; return [rx * Math.cos(a), ry * Math.sin(a), z]; }); for (const d of [1, -1]) s.at(d * 0.056, 1.607, 0.1475, { yaw: d * 0.367 }, () => { s.with({ part: P.EYE, c: 0xfdf8ee }, () => s.poly(dot(0.029, 0.036, 0.002))); s.with({ part: P.PUPIL, c: 0x241b20 }, () => s.at(-d * 0.004, 0, 0, () => s.poly(dot(0.018, 0.027, 0.005)))); });
  // hair is a cap with a hairline: high in front, down to the nape behind. The shader can puff it up, tilt the parting or let it down
  const line = [1.712, 1.7, 1.6, 1.5, 1.462], up = [1.772, 1.76, 1.71, 1.665, 1.65], at = (i) => Math.min(i, 9 - i), rim = (y) => (y > 1.65 ? 0.152 : y > 1.55 ? 0.17 : 0.155); s.with({ part: P.HAIR, slot: 4 }, () => s.stack([oval(0, 1, 1.03, 0, 9).map(([x, , z], i) => { const y = line[at(i)], r = rim(y); return [x * r, y, z * r - 0.004]; }), oval(0, 1, 1.02, 0, 9).map(([x, , z], i) => { const r = at(i) < 2 ? 0.156 : 0.183; return [x * r, up[at(i)], z * r - 0.012]; }), oval(1.806, 0.132, 0.138, -0.016, 9)])); s.with({ part: P.HAIR, slot: 4 }, () => { const T = oval(1.806, 0.132, 0.138, -0.016, 9); T.forEach((a, i) => s.tri(a, T[(i + 1) % 9], [0, 1.843, -0.02])); }); s.with({ part: P.CURTAIN, slot: 4, ao: 0.62 }, () => s.poly([[-0.14, 1.485, -0.045], [0.14, 1.485, -0.045], [0.14, 1.54, -0.045], [-0.14, 1.54, -0.045]]));
  s.with({ part: P.HAT, slot: 6 }, () => s.stack([oval(1.69, 0.189, 0.197, -0.008, 7), oval(1.79, 0.174, 0.18, -0.012, 7), oval(1.858, 0.094, 0.098, -0.016, 7)], { top: true })); s.with({ part: P.BRIM, slot: 6 }, () => { const R = oval(1.662, 0.33, 0.33, 0, 9), top = [0, 1.752, 0]; R.forEach((a, i) => { const b = R[(i + 1) % 9]; s.tri(a, b, top); s.tri(b, a, top); }); }); s.with({ part: P.SKIRT, slot: 2 }, () => s.stack([oval(0.44, 0.25, 0.225, 0, 7), oval(0.68, 0.212, 0.187, 0, 7), oval(0.95, 0.178, 0.14, 0.002, 7)]));
  // whatever they carry is this one lozenge, stretched into a phone, an ice cream, a skateboard, a backpack or a bag
  s.with({ part: P.PROP }, () => { const R = [[-1, 0.62], [-0.6, 1], [0.6, 1], [1, 0.62]].map(([y, r]) => oval(y, r, r, 0, 6)); s.with({ slot: 8 }, () => s.stack(R.slice(0, 2), { low: true })); s.with({ slot: 6 }, () => s.stack(R.slice(1), { top: true })); }); s.with({ part: P.WHEELS, c: 0xf6f1e6 }, () => { for (const z of [-0.23, 0.23]) s.rod([0.3, 0.855, z], [0.3, 1.045, z], 0.024); });
  return s;
}

// iPos x y z heading · iMove stride phase, stride size, hop tuck, head turn · iKind height, build, headgear, flags (1 skirt, 2 bare calves, 4 long sleeves, 8 sunglasses)
// iArmL, iArmR raise forwards, lift sideways, elbow, forearm turned in · iMore what they carry, hair volume (negative: parted on the other side, 0 bald), hair let down in metres, nod
const VBODY = /* glsl */`
{ float p = part.x, gear = iKind.z, f = iKind.w, amp = iMove.y, hop = iMove.z, prop = iMore.x, let = iMore.z; vec3 q = transformed, n = objectNormal; bool show = true, bare = mod(floor(f / 2.), 2.) > .5, sleeves = mod(floor(f / 4.), 2.) > .5, shades = mod(floor(f / 8.), 2.) > .5;
  if (part.y > .5) vDye.rgb = pow((part.y < 1.5 ? iC1 : part.y < 2.5 ? iC2 : part.y < 3.5 ? iC3 : part.y < 4.5 ? iC4 : part.y < 5.5 ? (bare ? iC3 : iC2) : part.y < 6.5 ? iC5 : part.y < 7.5 ? (sleeves ? iC1 : iC3) : prop > 1.5 && prop < 2.5 ? vec4(.85, .6, .3, 1.) : iC5).rgb, vec3(2.2));
  bool head = (p > 4.5 && p < 8.5) || (p > 9.5 && p < 12.5), right = p > 3.5 && p < 4.5, arm = p > 2.5 && p < 4.5;
  if (p > 5.5 && p < 6.5) { if (gear < .5) show = false; else if (gear > 2.5 && gear < 3.5) { q = vec3(0., 1.868, -.085) + (q - vec3(0., 1.765, 0.)) * .5; vDye.rgb = pow(iC4.rgb, vec3(2.2)); } }
  else if (p > 6.5 && p < 7.5) { if (gear < .5 || gear > 2.5) show = false; else if (gear < 1.5) { q.x *= .43; q.z = .155 + q.z * .46; q.y = 1.689 + (q.y - 1.695) * .4 - max(0., q.z - .155) * .16; } else q.y -= dot(q.xz, q.xz) * .3; }
  else if (p > 7.5 && p < 8.5) { float puff = abs(iMore.y); if (puff < .05) show = false; vec3 c = vec3(0., 1.64, -.01); if (gear > .5 && abs(gear - 3.) > .5) { puff = min(puff, .97); if (q.y > 1.68) q.xz *= .84; q.y = min(q.y, 1.715); } else if (q.y < 1.62 || (q.z > .08 && q.y < 1.73)) puff = 1. + (puff - 1.) * .3;   // under a hat it lies flat; big hair grows out of the same hairline
     if (q.y < 1.62) { q.y -= let; q.x *= 1. + let * .35; q.z -= let * .16; } q = (q - c) * puff; float a = sign(iMore.y) * .11, e = sin(a); a = cos(a); q = c + vec3(q.x * a - q.y * e, q.y * a + q.x * e, q.z); }
  else if (p > 8.5 && p < 9.5) { if (mod(f, 2.) < .5) show = false; q.z += sin(iMove.x) * .05 * amp * (1. - q.y); }
  else if (p > 9.5 && p < 11.5) { vec3 c = vec3(sign(q.x) * .056, 1.607, .148); if (shades) { q = c + (q - c) * vec3(1.8, 1.25, 1.) + vec3(0., 0., .006); vDye.rgb = vec3(.015, .012, .02); vGloss = .3; } else if (fract(uTime * .23 + iKind.x * 31.) < .03) show = false; }
  else if (p > 11.5 && p < 12.5) { if (let < .05) show = false; if (q.y < 1.5) q.y -= let; }
  else if (p > 13.5) { if (abs(prop - 3.) > .5) show = false; }
  else if (p > 12.5) {
    vec3 hand = vec3(-.217, .8, .01); if (prop < .5) show = false;
    else if (prop < 1.5) { q = q * vec3(.037, .078, .009) + hand + vec3(0., -.05, .045); n = normalize(n / vec3(.037, .078, .009)); vDye.rgb = n.z > .7 ? vec3(.5, .7, .8) : vec3(.02, .018, .028); vEmit = n.z > .7 ? vec3(.3, .42, .5) * uNight : vec3(0.); right = true; }
    else if (prop < 2.5) { float t = q.y, k = t < -.8 ? .16 : t < 0. ? .8 : 1.05, y = t < -.8 ? -1. : t < 0. ? 0. : t < .8 ? .55 : 1.; q = vec3(q.x * k * .052, q.z * k * -.052, y * .115) + hand + vec3(0., -.01, .06); n = vec3(n.x, -n.z, n.y); right = true; }
    else if (prop < 3.5) { if (q.z < 0.) vDye.rgb = vec3(.03, .028, .035); q = vec3(q.z * .013, q.x * .11, q.y * .4); n = normalize(vec3(n.z / .013, n.x / .11, n.y / .4)); q += vec3(.27 + q.z * q.z * .12, .95, .0); }
    else if (prop < 4.5) { q = q * vec3(.142, .19, .085) + vec3(0., 1.1, -.19); n = normalize(n / vec3(.142, .19, .085)); }
    else { q = vec3(q.z * .05, q.y * .14, -q.x * .15) + hand + vec3(0., -.2, 0.); n = normalize(vec3(n.z / .05, n.y / .14, -n.x / .15)); right = true; }
    arm = right; }
  if (!show) q = vec3(0., 1., 0.); else {
  if (p > .5 && p < 2.5) { q.x *= min(iKind.y, 1.12); float d = p < 1.5 ? 1. : -1., s = sin(iMove.x) * d, own = fract(iKind.x * 57.) - .5, bend = max(0., cos(iMove.x) * d) * 1.05 * amp + hop * 1.3 + (1. - amp) * max(0., own * d) * .45;
    if (q.y < KNEE_Y + .001) { if (q.y > KNEE_Y - .02) bend *= .5; vec2 r = vec2(q.y - KNEE_Y, q.z); float c = cos(bend), e = sin(bend); q.yz = vec2(KNEE_Y + r.x * c - r.y * e, r.y * c + r.x * e); n.yz = vec2(n.y * c - n.z * e, n.z * c + n.y * e); }
    float a = s * .52 * amp + hop * .8 + (1. - amp) * max(0., own * d) * .3, c = cos(a), e = sin(a); vec2 r = vec2(q.y - HIP_Y, q.z); q.y = HIP_Y + r.x * c + r.y * e; q.z = r.y * c - r.x * e; n.yz = vec2(n.y * c + n.z * e, n.z * c - n.y * e); q.x += d * (hop * .5 + (1. - amp) * .07) * (HIP_Y - min(q.y, HIP_Y)); }
  else if (arm) { float d = right ? -1. : 1.; vec4 A = right ? iArmR : iArmL; vec3 o = vec3(d * .2, SHOULDER_Y, 0.); q -= o;
    if (q.y < ELBOW_Y + .012) { vec3 r = q - vec3(d * .014, ELBOW_Y, 0.); if (r.y > -.02) A.zw *= .5; float c = cos(A.z), e = sin(A.z); r.yz = vec2(r.y * c + r.z * e, r.z * c - r.y * e); n.yz = vec2(n.y * c + n.z * e, n.z * c - n.y * e); r.xz = turn2(r.xz, -d * A.w); n.xz = turn2(n.xz, -d * A.w); q = r + vec3(d * .014, ELBOW_Y, 0.); }
    float c = cos(A.x), e = sin(A.x); q.yz = vec2(q.y * c + q.z * e, q.z * c - q.y * e); n.yz = vec2(n.y * c + n.z * e, n.z * c - n.y * e); c = cos(A.y); e = sin(A.y) * d; q.xy = vec2(q.x * c - q.y * e, q.x * e + q.y * c); n.xy = vec2(n.x * c - n.y * e, n.x * e + n.y * c); q += o; q.x += d * (iKind.y - 1.) * .19; }
  else if (head) { vec3 o = vec3(0., 1.43, 0.); q = (q - o) * (1. + max(0., .9 - iKind.x) * .85); float c = cos(iMore.w), e = sin(iMore.w); q.yz = vec2(q.y * c - q.z * e, q.z * c + q.y * e); n.yz = vec2(n.y * c - n.z * e, n.z * c + n.y * e); q.xz = turn2(q.xz, iMove.w); n.xz = turn2(n.xz, iMove.w); q += o; }
  else { q.x *= iKind.y; q.z *= 1. + (iKind.y - 1.) * .9; }
  if (p < .5 || p > 2.5) q.z += (q.y - HIP_Y) * .06 * amp; q.y += abs(cos(iMove.x)) * .035 * amp + (p < .5 || p > 2.5 ? sin(uTime * 1.9 + iKind.x * 50.) * .004 * (1. - amp) : 0.); }
  transformed = q * iKind.x; objectNormal = n;
  transformed.xz = turn2(transformed.xz, iPos.w); objectNormal.xz = turn2(objectNormal.xz, iPos.w); transformed += iPos.xyz; }`.replaceAll('KNEE_Y', KNEE.toFixed(2)).replaceAll('HIP_Y', HIP.toFixed(2)).replaceAll('SHOULDER_Y', SHOULDER.toFixed(2)).replaceAll('ELBOW_Y', `(${(ELBOW - SHOULDER).toFixed(2)})`);

export function makePeople(max) {
  return new Batch(person().geometry(78), shapeMaterial({ name: 'person', head: 'in vec4 iPos, iMove, iKind, iArmL, iArmR, iMore, iC1, iC2, iC3, iC4, iC5;', body: VBODY, wrap: 0.4, rim: 0.7 }), max, { iPos: [4, 'f32'], iMove: [4, 'f32'], iKind: [4, 'f32'], iArmL: [4, 'f32'], iArmR: [4, 'f32'], iMore: [4, 'f32'], iC1: [4, 'u8'], iC2: [4, 'u8'], iC3: [4, 'u8'], iC4: [4, 'u8'], iC5: [4, 'u8'] });
}

/** Arms: raise, sideways, elbow, turned in, left then right; last the nod. Angles in radians. */
const POSES = {
  idle: [0.04, 0.12, 0.28, 0.25, 0.04, 0.12, 0.28, 0.25, 0.02], hip: [-0.1, 0.75, 1.5, 1.45, 0.04, 0.12, 0.3, 0.2, 0], hips: [-0.1, 0.72, 1.5, 1.45, -0.1, 0.72, 1.5, 1.45, 0], crossed: [0.5, 0.08, 1.62, 1.25, 0.6, 0.06, 1.5, 1.3, 0], phone: [0.05, 0.12, 0.35, 0.3, 0.42, 0.1, 1.85, 0.5, 0.36], film: [1.12, 0.02, 1.05, 0.6, 1.2, 0.02, 1.05, 0.42, -0.02], ice: [0.04, 0.12, 0.3, 0.2, 0.5, 0.12, 1.75, 0.4, 0.05], board: [-0.04, 0.27, 0.28, 0.1, 0.04, 0.12, 0.3, 0.2, 0], bag: [0.04, 0.12, 0.28, 0.25, 0, 0.16, 0.06, 0, 0], wave: [0.04, 0.12, 0.28, 0.25, 0.1, 2.45, 0.5, 0, -0.04], cheer: [0.1, 2.5, 0.35, 0, 0.1, 2.5, 0.35, 0, -0.1], clap: [0.85, 0.02, 1.2, 0.68, 0.85, 0.02, 1.2, 0.68, 0], leap: [0.2, 1.35, 0.6, 0, 0.2, 1.35, 0.6, 0, 0.1], kite: [1.1, 0.05, 0.75, 0.5, 1.25, 0.05, 0.6, 0.5, -0.35],
};
/** Ease a person's arms towards what they are doing now. q.stance: how they stand about; q.arms: nine numbers. */
export function gesture(q, dt, t) {
  const A = q.arms, busy = q.tuck > 0.3 ? 'leap' : q.cheer > 0 ? (q.i % 3 === 0 && q.prop !== PROP.PHONE ? 'clap' : 'cheer') : null, G = POSES[busy || (q.amp > 0.5 ? (q.prop === PROP.PHONE ? 'idle' : q.walks) : q.near && q.prop === PROP.PHONE ? 'film' : q.stance)] || POSES.idle, k = Math.min(1, dt * (busy ? 13 : 7)), sw = Math.sin(q.ph) * 0.5 * q.amp;
  for (let i = 0; i < 9; i++) _g[i] = (i < 4 && q.prop === PROP.BOARD ? POSES.board : G)[i];   // the board stays under the arm whatever happens
  if (busy === 'cheer') { if (q.prop !== PROP.BOARD) _g[1] += 0.3 * Math.sin(t * 11 + q.i); _g[5] += 0.3 * Math.sin(t * 11 + q.i + 2); } else if (busy === 'clap') { const c = 0.24 * Math.sin(t * 17 + q.i); _g[3] += c; _g[7] += c; } else if (G === POSES.wave) { _g[5] += 0.28 * Math.sin(t * 8 + q.i); } else if (!busy) { const l = q.prop === PROP.BOARD ? 0.15 : 1, r = q.prop === PROP.ICE || q.prop === PROP.BAG ? 0.3 : 1; _g[0] -= sw * l; _g[4] += sw * r; _g[2] += 0.25 * q.amp * l; _g[6] += 0.25 * q.amp * r; }
  for (let i = 0; i < 9; i++) A[i] += (_g[i] - A[i]) * k;
}
const _g = new Float32Array(9);

/** A colour from the list that stands out from the ones it sits next to. */
function other(R, list, ...from) { let c = 0; for (let k = 0; k < 9; k++) { c = R.pick(list); if (from.every((o) => apart(c, o))) break; } return c; }
const apart = (c, o) => Math.abs((c >> 16) - (o >> 16)) + Math.abs((c >> 8 & 255) - (o >> 8 & 255)) + Math.abs((c & 255) - (o & 255)) > 130;
/** Somebody new: size, clothes, hair, what they carry and how they stand. */
export function stranger(R, i) {
  const kid = R() < 0.14, dress = R() < 0.24, head = R.pick([GEAR.NONE, GEAR.NONE, GEAR.NONE, GEAR.NONE, GEAR.CAP, GEAR.CAP, GEAR.SUNHAT, GEAR.BUN, GEAR.BEANIE]), prop = R.pick(kid ? [PROP.NONE, PROP.ICE, PROP.ICE, PROP.BOARD, PROP.PACK] : [PROP.NONE, PROP.NONE, PROP.PHONE, PROP.PHONE, PROP.ICE, PROP.BOARD, PROP.BOARD, PROP.PACK, PROP.BAG]);
  const hair = R(), puff = hair < 0.06 && !kid ? 0 : hair < 0.26 ? R.range(1.22, 1.42) : hair < 0.4 ? 0.98 : R.range(1.0, 1.1), down = puff > 0 && puff < 1.2 && R() < 0.5 ? R.range(0.07, 0.26) : 0;
  const gear = puff || head !== GEAR.BUN ? head : GEAR.NONE, stance = prop === PROP.PHONE ? 'phone' : prop === PROP.ICE ? 'ice' : prop === PROP.BOARD ? 'board' : prop === PROP.BAG ? 'bag' : R.pick(['hip', 'hips', 'crossed', 'crossed', 'idle', 'wave']);
  const skin = R.pick(SKINS), shirt = SHIRTS.map((_, k) => SHIRTS[(i * 5 + k * 7) % SHIRTS.length]).find((c) => apart(c, skin)), trousers = other(R, PANTS, shirt), locks = other(R, HAIRS, skin), extra = other(R, prop === PROP.BOARD ? HATS.slice(1, 6) : HATS, shirt, gear && gear !== GEAR.BUN ? locks : shirt);
  return { i, prop, stance, walks: prop === PROP.ICE ? 'ice' : prop === PROP.BOARD ? 'board' : prop === PROP.BAG ? 'bag' : 'idle', arms: Float32Array.from(POSES.idle), near: false, scale: kid ? R.range(0.62, 0.74) : R.range(0.92, 1.08), build: R.range(0.9, 1.28), pace: R.range(0.95, 1.6) * (kid ? 1.15 : 1), gear, puff: puff * (R() < 0.5 ? -1 : 1), down, flags: (dress ? 1 : 0) + (dress || R() < 0.42 ? 2 : 0) + (R() < 0.3 ? 4 : 0) + (R() < 0.22 ? 8 : 0), col: [shirt, trousers, skin, locks, extra] };
}
/** Write one person into slot n of the batch. fade shrinks them into the distance. */
export function drawPerson(D, n, q, fade) {
  const i = n * 4, A = q.arms; D.iPos[i] = q.x; D.iPos[i + 1] = q.y + q.hop; D.iPos[i + 2] = q.z; D.iPos[i + 3] = q.yaw; D.iMove[i] = q.ph; D.iMove[i + 1] = q.amp; D.iMove[i + 2] = q.tuck; D.iMove[i + 3] = q.look; D.iKind[i] = q.scale * fade; D.iKind[i + 1] = q.build; D.iKind[i + 2] = q.gear; D.iKind[i + 3] = q.flags;
  for (let k = 0; k < 4; k++) { D.iArmL[i + k] = A[k]; D.iArmR[i + k] = A[4 + k]; } D.iMore[i] = q.prop; D.iMore[i + 1] = q.puff; D.iMore[i + 2] = q.down; D.iMore[i + 3] = A[8]; put(D.iC1, i, q.col[0]); put(D.iC2, i, q.col[1]); put(D.iC3, i, q.col[2]); put(D.iC4, i, q.col[3]); put(D.iC5, i, q.col[4]);
}
export const put = (a, i, c) => { a[i] = c >> 16 & 255; a[i + 1] = c >> 8 & 255; a[i + 2] = c & 255; a[i + 3] = 255; };
