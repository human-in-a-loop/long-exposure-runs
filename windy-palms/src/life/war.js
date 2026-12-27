// What a raid on Northreach looks like: ships, landing craft, tanks, soldiers and everything in the air, plus its own smoke
// and tracer. Where they are and what they do is core/war.js.
import { Shape, shapeMaterial, Batch, LAMP } from './shape.js';
import { Particles } from '../render/particles.js';
import { WATER_Y } from '../world/layout.js';
import { TAU } from '../core/math.js';

// vehicles and everything that flies: iPos is where and which way, iRot is pitch, roll, size and one moving part
const HEAD = /* glsl */`in vec4 iPos, iRot;
vec2 tip2(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }`;
const PLACE = /* glsl */`
  float cp = cos(iRot.x), sp = sin(iRot.x); q.yz = vec2(q.y * cp + q.z * sp, q.z * cp - q.y * sp); n.yz = vec2(n.y * cp + n.z * sp, n.z * cp - n.y * sp);
  q.xy = tip2(q.xy, iRot.y); n.xy = tip2(n.xy, iRot.y);
  q *= iRot.z; q.xz = turn2(q.xz, iPos.w); n.xz = turn2(n.xz, iPos.w); transformed = q + iPos.xyz; objectNormal = n;
  if (part.z > 5.5) vEmit = vDye.rgb * 2.6; }`;
const body = (move = '') => `{ vec3 q = transformed, n = objectNormal; ${move}${PLACE}`;
const TURRET = 'if (part.x > .5) { vec2 c = q.xz - vec2(0., -.4); q.xz = turn2(c, iRot.w) + vec2(0., -.4); n.xz = turn2(n.xz, iRot.w); }';
const RAMP = 'if (part.x > .5) { float a = iRot.w * 1.72, c = cos(a), s = sin(a); vec2 d = q.yz - vec2(.9, 9.6); q.yz = vec2(d.x * c - d.y * s, d.x * s + d.y * c) + vec2(.9, 9.6); n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c); }';
const rotors = (count, R, from) => `if (part.x > .5) { float a = ${from.toFixed(4)} + (part.x - 1.) * ${(TAU / count).toFixed(4)}; vec2 at = vec2(cos(a), sin(a)) * ${R.toFixed(3)}; q.xz = turn2(q.xz - at, uTime * 47. + part.x) + at; }`;

// people: iRot is step, walking, size and how low they are keeping
const MAN_HEAD = /* glsl */`in vec4 iPos, iRot;`;
const MAN = /* glsl */`{ vec3 q = transformed, n = objectNormal;
  if (part.x > .5) { float a = sin(iRot.x * 6.2832 + (part.x > 1.5 ? 3.1416 : 0.)) * .75 * iRot.y, c = cos(a), s = sin(a); vec2 d = q.yz - vec2(.86, 0.); q.yz = vec2(d.x * c - d.y * s, d.x * s + d.y * c) + vec2(.86, 0.); q.y *= 1. - min(iRot.w, 1.) * .5; q.z += min(iRot.w, 1.) * (part.x > 1.5 ? -.22 : .26) * (1. - q.y); }
  else { q.y -= iRot.w * .42; q.z += iRot.w * .14 * (q.y - .4); }
  q *= iRot.z; q.xz = turn2(q.xz, iPos.w); n.xz = turn2(n.xz, iPos.w); transformed = q + iPos.xyz; objectNormal = n; }`;

const RU = [0xf4f4f0, 0x1c57a5, 0xd52b1e], UA = [0x0057b7, 0xffd700];
const STEEL = { c: 0x8b969e, gloss: 0.4 }, SHADOW = { c: 0x222026, gloss: 0 };
/** A flag flying aft from a staff: stripes from the top down. */
function flagOn(s, x, y, z, w, h, colors) { colors.forEach((c, i) => s.with({ c, gloss: 0.2 }, () => s.leaf([[x, y - h * i / colors.length, z], [x, y - h * (i + 1) / colors.length, z], [x, y - h * (i + 1) / colors.length, z - w], [x, y - h * i / colors.length, z - w]]))); }

function ship() {
  const s = new Shape(STEEL);
  s.body([[-32, 3.6, 0.2, 4.6], [-25, 5.4, -1.6, 4.4], [12, 5.6, -1.6, 4.4], [24, 3.8, -1.6, 4.9], [33, 0.3, 0.4, 5.6]], { r: 0.5 });
  s.with({ c: 0x8c2f28 }, () => s.body([[-31, 3.9, -1.4, 0.5], [-25, 5.55, -1.7, 0.5], [12, 5.75, -1.7, 0.5], [24, 3.95, -1.7, 0.5], [31, 1, -0.9, 0.5]], { r: 0.2 }));
  s.with({ c: 0x9aa5ad }, () => { s.body([[-16, 3.6, 4.4, 7.6], [2, 3.6, 4.4, 7.6]], { r: 0.3 }); s.body([[-6, 2.8, 7.6, 10.4], [1, 2.4, 7.6, 10.4]], { r: 0.3 }); s.box(-1.6, 7.6, -14, 1.6, 9.4, -9); });
  s.with({ c: 0x24434d, gloss: 0.9 }, () => s.box(-2.55, 9, 1.05, 2.55, 9.9, 1.25));
  s.rod([0, 10.4, -4], [0, 18, -5], 0.22); s.rod([-2.6, 14.4, -4.5], [2.6, 14.4, -4.5], 0.12); s.at(0, 17.4, -5, () => s.box(-1.7, 0, -0.25, 1.7, 1.1, 0.25));
  s.at(0, 4.9, 18, () => { s.cyl(0, 1.5, 2.1, 1.6, 10); s.rod([0, 1, 1], [0, 1.6, 7.4], 0.24); });
  s.with({ c: 0x66727a }, () => { for (const x of [-2.6, 2.6]) for (const z of [6, 9.4]) s.at(x, 4.9, z, { pitch: -0.55 }, () => s.box(-0.8, 0, -1.6, 0.8, 1.3, 1.6)); });
  s.with(SHADOW, () => { for (const x of [-2.6, 2.6]) for (const z of [6, 9.4]) s.at(x, 4.9, z, { pitch: -0.55 }, () => s.box(-0.55, 0.3, 1.58, 0.55, 1.05, 1.66)); });
  s.rod([0, 4.4, -30], [0, 10.5, -30], 0.12); flagOn(s, 0, 10.5, -30, 5.2, 3.4, RU);
  return s;
}
function lander() {
  const s = new Shape({ c: 0x6f7a72, gloss: 0.3 });
  s.body([[-10, 3.4, -0.6, 0.9], [-7, 3.9, -0.9, 0.9], [8, 3.9, -0.9, 0.9], [9.8, 3.6, -0.3, 0.9]], { r: 0.25 });
  for (const x of [-3.75, 3.75]) s.box(x - 0.18, 0.9, -6, x + 0.18, 2.5, 9.2);
  s.with({ c: 0x7d8880 }, () => s.body([[-10, 2.6, 0.9, 4], [-6.6, 2.6, 0.9, 4]], { r: 0.25 }));
  s.with({ c: 0x24434d, gloss: 0.9 }, () => s.box(-2.2, 2.8, -6.62, 2.2, 3.6, -6.5));
  s.with({ part: 1, c: 0x56605a }, () => s.box(-3.6, 0.9, 9.45, 3.6, 4.6, 9.75));
  s.rod([0, 4, -8.6], [0, 7.6, -8.6], 0.09); flagOn(s, 0, 7.6, -8.6, 2.6, 1.7, RU);
  return s;
}
function tank() {
  const olive = { c: 0x55603a, gloss: 0.3 }, s = new Shape(olive);
  for (const x of [-1.5, 1.5]) s.at(x, 0, 0, () => { s.with({ c: 0x26252a, gloss: 0.1 }, () => s.body([[-3.2, 0.4, 0.3, 0.9], [-2.6, 0.45, 0, 1.05], [2.6, 0.45, 0, 1.05], [3.3, 0.4, 0.45, 0.9]], { r: 0.3 })); s.with({ c: 0x4b4a46 }, () => { for (const z of [-2.2, -1.1, 0, 1.1, 2.2]) s.at(Math.sign(x) * 0.46, 0.5, z, { roll: Math.PI / 2 }, () => s.cyl(-0.05, 0.05, 0.42, 0.42, 8)); }); });
  s.body([[-3.3, 1.5, 0.7, 1.55], [2.1, 1.5, 0.7, 1.55], [3.4, 1.3, 0.7, 1]], { r: 0.15 });
  s.with({ part: 1 }, () => {
    s.body([[-1.9, 0.9, 1.55, 2.2], [-1.1, 1.3, 1.55, 2.4], [0.3, 1.2, 1.55, 2.35], [1, 0.6, 1.6, 2.1]], { r: 0.25 });
    s.cyl(2.35, 2.6, 0.4, 0.36, 8); s.rod([0, 1.95, 0.9], [0, 2.08, 5.2], 0.11); s.rod([0, 2.04, 3.6], [0, 2.07, 4.3], 0.17);
    for (const x of [-1.33, 1.33]) RU.forEach((c, i) => s.with({ c }, () => s.box(x - 0.02, 2.14 - i * 0.14, -1, x + 0.02, 2.28 - i * 0.14, -0.3)));
    s.rod([0.6, 2.3, -1.6], [0.7, 4, -1.9], 0.02);
  });
  return s;
}
function soldier(cloth, tape) {
  const s = new Shape({ c: cloth, gloss: 0.1 });
  for (const [x, p] of [[-0.14, 1], [0.14, 2]]) s.with({ part: p }, () => { s.box(x - 0.1, 0.12, -0.1, x + 0.1, 0.9, 0.11); s.with({ c: 0x2a241e }, () => s.box(x - 0.11, 0, -0.12, x + 0.11, 0.14, 0.2)); });
  s.body([[-0.16, 0.24, 0.86, 1.46], [0.16, 0.24, 0.86, 1.46]], { r: 0.08 });
  s.with({ c: 0x3f4730 }, () => { s.box(-0.2, 1.0, -0.34, 0.2, 1.4, -0.16); s.box(-0.22, 1.02, 0.16, 0.22, 1.32, 0.23); });
  s.with({ c: 0xd9a27e }, () => s.at(0, 1.64, 0.02, () => s.ball(0.13, 0.15, 0.13, 8, 5)));
  s.at(0, 1.73, 0.01, () => s.ball(0.17, 0.12, 0.18, 8, 4));
  tape.forEach((c, i) => s.with({ c }, () => s.box(-0.173, 1.695 - i * 0.035, -0.17, 0.173, 1.73 - i * 0.035, 0.19)));
  for (const x of [-0.3, 0.3]) { s.rod([x, 1.38, 0], [x * 0.5, 1.12, 0.3], 0.07); tape.forEach((c, i) => s.with({ c }, () => s.box(x - 0.085, 1.3 - i * 0.07, -0.08, x + 0.085, 1.37 - i * 0.07, 0.1))); }
  s.with({ c: 0x201f22, gloss: 0.5 }, () => { s.box(-0.04, 1.08, 0.2, 0.04, 1.2, 0.72); s.box(-0.025, 1.14, 0.72, 0.025, 1.18, 0.98); });
  return s;
}
/** Rings for a round body along +z: [z, radius] pairs. */
const round = (s, stations, n = 8) => s.loft(stations.map(([z, r]) => Array.from({ length: n }, (_, i) => { const a = TAU * i / n; return [Math.cos(a) * r, Math.sin(a) * r, z]; })));
function missile() {
  const s = new Shape({ c: 0xdfe3e6, gloss: 0.7 });
  round(s, [[-3.2, 0.3], [-2.7, 0.42], [2.1, 0.42], [2.9, 0.24], [3.3, 0.03]]);
  s.with({ c: 0xd52b1e }, () => round(s, [[1.6, 0.435], [2, 0.435]]));
  s.leaf([[0.3, 0, 0.6], [1.9, 0, -0.5], [1.9, 0, -0.9], [0.3, 0, -0.4]]); s.leaf([[-0.3, 0, 0.6], [-1.9, 0, -0.5], [-1.9, 0, -0.9], [-0.3, 0, -0.4]]);
  for (const [x, y] of [[0.9, 0], [-0.9, 0], [0, 0.9]]) s.leaf([[x * 0.35, y * 0.35, -2.2], [x, y, -3], [x, y, -3.2], [x * 0.35, y * 0.35, -3.1]]);
  s.with({ c: 0xff9a2a, lamp: LAMP.ALWAYS }, () => s.at(0, 0, -3.35, () => s.ball(0.3, 0.3, 0.55, 8, 4)));
  return s;
}
function attack() {
  const s = new Shape({ c: 0x50555c, gloss: 0.4 });
  round(s, [[-1.4, 0.2], [-0.6, 0.3], [1.1, 0.24], [1.8, 0.03]]);
  s.leaf([[0, 0, 1.2], [2.1, 0, -1.2], [2.1, 0, -1.5], [0, 0, -1]]); s.leaf([[0, 0, 1.2], [-2.1, 0, -1.2], [-2.1, 0, -1.5], [0, 0, -1]]);
  for (const x of [-2.1, 2.1]) s.plate([[-1.6, -0.35], [-1, -0.35], [-1.25, 0.5], [-1.6, 0.5]], 0.05, x);
  s.with({ c: 0xf4f4f0 }, () => { for (const x of [-1.1, 1.1]) s.box(x - 0.2, 0.012, -1.05, x + 0.2, 0.03, -0.2); });
  s.with(SHADOW, () => s.box(-0.55, -0.04, -1.55, 0.55, 0.04, -1.45));
  s.with({ c: 0xff5a2a, lamp: LAMP.ALWAYS }, () => s.at(0, 0, -1.45, () => s.ball(0.13, 0.13, 0.16, 6, 3)));
  return s;
}
function quad() {
  const dark = { c: 0x2c2b31, gloss: 0.4 }, s = new Shape(dark);
  s.box(-0.2, -0.09, -0.34, 0.2, 0.1, 0.34);
  for (let i = 0; i < 4; i++) { const a = TAU / 8 + i * TAU / 4, x = Math.cos(a) * 0.72, z = Math.sin(a) * 0.72; s.rod([0, 0.02, 0], [x, 0.05, z], 0.04); s.at(x, 0.07, z, () => s.cyl(-0.05, 0.09, 0.07, 0.07, 6)); s.with({ part: i + 1, c: 0x9aa0a8 }, () => s.at(x, 0.2, z, () => { s.box(-0.36, 0, -0.035, 0.36, 0.012, 0.035); s.box(-0.035, 0, -0.36, 0.035, 0.012, 0.36); })); }
  s.with({ c: UA[1] }, () => s.box(-0.21, 0.1, -0.3, 0.21, 0.14, 0)); s.with({ c: UA[0] }, () => s.box(-0.21, 0.1, 0, 0.21, 0.14, 0.3));
  s.with({ c: 0x5d6b35 }, () => round(s, [[0.3, 0.1], [0.75, 0.14], [0.95, 0.03]], 6));
  s.with({ c: 0xffd700, lamp: LAMP.ALWAYS }, () => s.at(0, 0, -0.4, () => s.ball(0.1, 0.08, 0.08, 6, 3)));
  return s;
}
function bomber() {
  const s = new Shape({ c: 0x34363c, gloss: 0.4 });
  s.body([[-0.5, 0.42, -0.14, 0.18], [0.5, 0.42, -0.14, 0.18]], { r: 0.14 });
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6, x = Math.cos(a) * 1.3, z = Math.sin(a) * 1.3; s.rod([0, 0.05, 0], [x, 0.1, z], 0.06); s.at(x, 0.14, z, () => s.cyl(-0.08, 0.14, 0.11, 0.11, 6)); s.with({ part: i + 1, c: 0xaab0b8 }, () => s.at(x, 0.32, z, () => { s.box(-0.55, 0, -0.05, 0.55, 0.018, 0.05); s.box(-0.05, 0, -0.55, 0.05, 0.018, 0.55); })); }
  s.with({ c: UA[0] }, () => s.box(-0.3, 0.19, -0.4, 0.3, 0.23, 0)); s.with({ c: UA[1] }, () => s.box(-0.3, 0.19, 0, 0.3, 0.23, 0.4));
  s.with({ c: 0x5d6b35 }, () => s.at(0, -0.34, 0, () => s.ball(0.2, 0.2, 0.34, 8, 4)));
  for (const x of [-0.36, 0.36]) s.rod([x, -0.1, -0.3], [x * 1.4, -0.66, -0.3], 0.03);
  return s;
}
function interceptor() {
  const s = new Shape({ c: 0xeef0f2, gloss: 0.6 });
  round(s, [[-0.8, 0.16], [0.4, 0.2], [1, 0.03]]);
  s.with({ c: UA[0] }, () => round(s, [[-0.2, 0.212], [0.15, 0.212]])); s.with({ c: UA[1] }, () => round(s, [[0.15, 0.212], [0.45, 0.2]]));
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + TAU / 8, x = Math.cos(a) * 0.62, y = Math.sin(a) * 0.62; s.leaf([[x * 0.28, y * 0.28, -0.3], [x, y, -0.75], [x, y, -0.9], [x * 0.25, y * 0.25, -0.8]]); }
  s.with({ c: 0x8fe0ff, lamp: LAMP.ALWAYS }, () => s.at(0, 0, -0.9, () => s.ball(0.14, 0.14, 0.24, 6, 3)));
  return s;
}
function seaDrone() {
  const s = new Shape({ c: 0x34383d, gloss: 0.6 });
  s.body([[-2.8, 0.85, -0.1, 0.55], [0.8, 0.95, -0.15, 0.6], [3, 0.08, 0.3, 0.55]], { r: 0.2 });
  s.body([[-1.8, 0.5, 0.55, 0.95], [-0.2, 0.4, 0.55, 0.9]], { r: 0.12 });
  s.rod([0, 0.9, -1.2], [0, 1.9, -1.35], 0.05); s.with({ c: 0x8b969e }, () => s.at(0, 1.9, -1.35, () => s.ball(0.16, 0.16, 0.16, 6, 4)));
  s.with({ c: UA[0] }, () => s.box(-0.96, 0.36, -1.6, 0.96, 0.46, 0.2)); s.with({ c: UA[1] }, () => s.box(-0.955, 0.26, -1.6, 0.955, 0.36, 0.2));
  return s;
}
function bomb() {
  const s = new Shape({ c: 0x4c5830, gloss: 0.4 });
  s.ball(0.2, 0.34, 0.2, 8, 5);
  for (const [x, z] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) s.leaf([[0, 0.24, 0], [x, 0.56, z], [x, 0.36, z]]);
  return s;
}

const NEAR = 2600;
export class WarView {
  constructor(scene) {
    const make = (name, shape, max, move, head = HEAD, src = body(move)) => { const b = new Batch(shape.geometry(46), shapeMaterial({ name, head, body: src, wrap: 0.3, rim: 0.3 }), max, { iPos: [4, 'f32'], iRot: [4, 'f32'] }); scene?.add(b.mesh); return b; };
    this.b = {
      ship: make('warShip', ship(), 2), lander: make('warLander', lander(), 3, RAMP), tank: make('warTank', tank(), 6, TURRET),
      ru: make('warRu', soldier(0x56603c, [RU[0], RU[2]]), 24, '', MAN_HEAD, MAN), ua: make('warUa', soldier(0x7c7a54, [UA[0], UA[1]]), 24, '', MAN_HEAD, MAN),
      missile: make('warMissile', missile(), 24), attack: make('warAttack', attack(), 60), quad: make('warQuad', quad(), 48, rotors(4, 0.72, TAU / 8)), bomber: make('warBomber', bomber(), 8, rotors(6, 1.3, 0)),
      inter: make('warInter', interceptor(), 40), sea: make('warSea', seaDrone(), 6), bomb: make('warBomb', bomb(), 12),
    };
    this.fx = new Particles(1100); scene?.add(this.fx.mesh); this.trail = 0; this.smoke = 0;
  }
  /** Something from War.drain(). */
  event(e) {
    const fx = this.fx;
    if (e.type === 'blast') {
      const k = e.size, wet = e.p[1] < WATER_Y + 2.5;
      // smoke first, so that the fire is drawn over it
      fx.burst('soot', [e.p[0], e.p[1] + k, e.p[2]], [0, 3.5, 0], k * 2 - 1, { spread: 1.2 * k, up: 2.5, size: 0.4 + k * 0.5, color: 0x4a423c });
      fx.burst('flash', [e.p[0], e.p[1] + k * 0.6, e.p[2]], [0, k * 2, 0], 4 + k * 4, { spread: 5 * k, up: 4 * k, size: 0.6 + k * 0.6 }); fx.burst('spark', e.p, [0, 3, 0], 6 * k, { spread: 8 + 4 * k, up: 12, size: 4 });
      if (wet) fx.burst('splash', e.p, [0, 7 + k * 3, 0], 12 * k, { spread: 3 + k, up: 7, size: 7 });
    } else if (e.type === 'shot') fx.burst('tracer', e.p, e.v, 1, { spread: 0.4, up: 0.3, size: 1.6 });
    else if (e.type === 'gun') { fx.burst('flash', e.p, [e.v[0] * 0.04, 0.5, e.v[2] * 0.04], 3, { spread: 1, size: 1.3 }); fx.burst('soot', e.p, [0, 1, 0], 2, { spread: 1.5, size: 1.4, color: 0x8a847c }); fx.burst('tracer', e.p, e.v, 2, { spread: 0.6, size: 4 }); }
    else if (e.type === 'missile') { fx.burst('flash', e.p, [0, 6, 0], 5, { spread: 2.5, size: 2.6 }); fx.burst('trail', e.p, [0, 2, 0], 8, { spread: 5, size: 3 }); }
  }
  hide() { for (const k in this.b) this.b[k].flush(0); this.fx.mesh.visible = false; }
  update(dt, eye, war) {
    const B = this.b, n = {}; for (const k in B) n[k] = 0;
    const put = (kind, x, y, z, yaw, a = 0, b = 0, s = 1, w = 0) => { const q = B[kind]; if (n[kind] >= q.max) return; const i = n[kind]++ * 4, P = q.data.iPos, R = q.data.iRot; P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = yaw; R[i] = a; R[i + 1] = b; R[i + 2] = s; R[i + 3] = w; };
    if (war.active && Math.hypot(eye.x - war.ships[0].x, eye.z - war.ships[0].z) < NEAR) {
      const t = war.t, fx = this.fx; this.trail -= dt; this.smoke -= dt; const puff = this.trail <= 0, rise = this.smoke <= 0; if (puff) this.trail = 0.05; if (rise) this.smoke = 0.16;
      for (const s of war.ships) if (s.y > WATER_Y - 8) { put('ship', s.x, s.y + Math.sin(t * 0.8 + s.x) * 0.15, s.z, s.yaw, s.hp <= 0 ? -s.list * 0.2 : 0, s.list * 0.5); if (rise && s.hp < 6) fx.burst('soot', [s.x, s.y + 8, s.z - 6], [1, 3, 0], 1, { spread: 1, size: 3.6 }); if (puff && s.hp > 0) fx.burst('splash', [s.x, WATER_Y + 0.3, s.z - 31], [0, 2, 0], 1, { spread: 3, up: 1, size: 4 }); }
      for (const c of war.landers) if (c.st !== 'gone') { put('lander', c.x, c.y + (c.st === 'down' ? 0 : Math.sin(t * 2 + c.x) * 0.1), c.z, c.yaw, 0, (c.list || 0) * 0.35, 1, c.ramp); if (rise && c.hp <= 0) fx.burst('soot', [c.x, 3, c.z - 4], [1, 3, 0], 1, { spread: 1.5, size: 2.4 }); if (puff && c.st !== 'down' && c.hp > 0) fx.burst('splash', [c.x, WATER_Y + 0.3, c.z + (c.st === 'back' ? 10 : -10)], [0, 2, 0], 1, { spread: 2, up: 1, size: 3 }); }
      for (const q of war.tanks) if (q.st !== 'gone') { const wreck = q.st === 'wreck'; put('tank', q.x, q.y, q.z, q.yaw, 0, wreck ? 0.12 : 0, 1, q.turret + (wreck ? 0.7 : 0)); if (rise && wreck) { fx.burst('soot', [q.x, q.y + 2.4, q.z], [1, 2.6, 0], 1, { spread: 0.6, size: 1.5 }); fx.burst('flash', [q.x, q.y + 2, q.z], [0, 1.4, 0], 1, { spread: 0.9, size: 0.7 }); } if (puff && (q.st === 'drive' || q.st === 'back')) fx.burst('dust', [q.x - Math.sin(q.yaw) * 3.2, q.y + 0.3, q.z - Math.cos(q.yaw) * 3.2], [0, 0.6, 0], 1, { spread: 1.2, size: 4 }); }
      for (const m of war.ru) if (m.st !== 'gone') put('ru', m.x, m.y, m.z, m.yaw, m.phase, m.move, 1.12, m.crouch);
      for (const m of war.ua) put('ua', m.x, m.y, m.z, m.yaw, m.phase, m.move, 1.12, m.crouch);
      for (const m of war.missiles) { put('missile', m.x, m.y, m.z, m.yaw, m.pitch, 0, 1.35); if (puff) fx.burst('smoke', [m.x - Math.sin(m.yaw) * 3.4, m.y - Math.sin(m.pitch) * 3.4, m.z - Math.cos(m.yaw) * 3.4], [0, 0.2, 0], 1, { spread: 0.3, up: 0.2, size: 0.8 }); }
      for (const m of war.drones) put('attack', m.x, m.y, m.z, m.yaw, m.pitch, Math.sin(t * 2 + m.from[0]) * 0.12, 1.9);
      for (const m of war.inter) { put('inter', m.x, m.y, m.z, m.yaw, m.pitch, t * 9, 1.7); if (puff) fx.burst('smoke', [m.x, m.y, m.z], [0, 0, 0], 1, { spread: 0.1, up: 0.1, size: 1.3, color: 0xbfe8ff }); }
      for (const q of war.quads) if (q.st !== 'wait') put('quad', q.x, q.y, q.z, q.yaw, q.pitch, Math.sin(t * 6 + q.seed * 9) * 0.16, 1.7);
      for (const q of war.bombers) if (q.st !== 'wait') put('bomber', q.x, q.y, q.z, q.yaw, 0, Math.sin(t * 2 + q.seed * 9) * 0.05, 1.5);
      for (const q of war.bombs) put('bomb', q.x, q.y, q.z, 0);
      for (const q of war.boats) if (q.st === 'run') { put('sea', q.x, q.y + 0.1 + Math.sin(t * 7 + q.seed * 9) * 0.12, q.z, q.yaw, 0.08, 0, 1.3); if (puff) fx.burst('splash', [q.x - Math.sin(q.yaw) * 3.5, WATER_Y + 0.2, q.z - Math.cos(q.yaw) * 3.5], [0, 2.4, 0], 2, { spread: 1.6, up: 1.6, size: 2.6 }); }
      if (rise) for (const f of war.fires) { fx.burst('flash', [f.x, f.y + 0.4, f.z], [0, 1.2, 0], 1, { spread: 0.9, size: 0.9 }); fx.burst('soot', [f.x, f.y + 1.6, f.z], [1.2, 2.6, 0.4], 1, { spread: 0.5, size: 1.4 }); }
    }
    for (const k in B) B[k].flush(n[k]);
    this.fx.update(dt);
  }
}
