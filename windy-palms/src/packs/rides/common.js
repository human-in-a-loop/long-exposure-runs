// What the add-on vehicles share: the ground and water under them, bumping into things, taps, and drawing a vehicle
// as a handful of parts that turn, swing, shrink and hide on their own (each part is drawn like life/rides.js).
import { Group, Mesh, ShaderMaterial, AdditiveBlending, ConeGeometry, SphereGeometry, TorusGeometry, GLSL3, DoubleSide } from '../../../vendor/three.min.js';
import { make } from '../../life/rides.js';
import { Shape } from '../../life/shape.js';
import { SHADOW, BEAM } from '../../life/decals.js';
import { G } from '../../render/globals.js';
import { clamp, clamp01, set, copy, wrapPi } from '../../core/math.js';

export const GRAV = 13;
export const icon = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

// ------------------------------------------------------------------ the world under and around

const _h = {}, _s = {};
/** The first solid thing under (x, top, z), no further down than `reach`, or null. The same scratch object each time. */
export const below = (w, x, top, z, reach) => (w.raycast(x, top, z, 0, -1, 0, reach, _h) ? _h : null);
export const above = (w, x, from, z, reach) => (w.raycast(x, from, z, 0, 1, 0, reach, _s) ? _s : null);
/** Is there water with at least `draft` metres of room in it at (x, z)? */
export function floatable(w, x, z, draft) { const wy = w.waterAt(x, z); return wy > -1e3 && !w.raycast(x, wy + 0.3, z, 0, -1, 0, 0.3 + draft, _s); }
/** Stay on the chart. */
export function keepIn(s, pad = 6) { const { p } = s, B = s.bounds; p[0] = clamp(p[0], B[0] + pad, B[2] - pad); p[2] = clamp(p[2], B[1] + pad, B[3] - pad); }

/** Out of walls, probed at points along the length (metres ahead of the middle). Returns how much speed that cost. */
export function walls(s, yaw, ends, r, heights, steep = 0.75) {
  const { p, v, w } = s, sn = Math.sin(yaw), cs = Math.cos(yaw), v0 = Math.hypot(v[0], v[2]);
  // as core/foot.js solid does, but the caller says how steep a thing must be to count: bikes ride up what people cannot
  for (const e of ends) for (let i = 0; i < 2; i++) for (const h of heights) {
    if (!w.sphere(p[0] + sn * e, p[1] + h, p[2] + cs * e, r, _s) || Math.abs(_s.y) > steep) continue;
    const l = Math.hypot(_s.x, _s.z), nx = _s.x / l, nz = _s.z / l, out = Math.min(0.12, _s.depth / l); p[0] += nx * out; p[2] += nz * out; if (out > 0.03) { s.off[0] -= nx * out; s.off[2] -= nz * out; }
    const into = v[0] * nx + v[2] * nz; if (into < 0) { v[0] -= nx * into; v[2] -= nz * into; }
  }
  return v0 - Math.hypot(v[0], v[2]);
}

// ------------------------------------------------------------------ the driver

/** Which way it points: nose up by `pitch`, left side up by `roll`. Sets s.f and s.up for the drawing. */
export function orient(s, yaw, pitch, roll) {
  const sn = Math.sin(yaw), cs = Math.cos(yaw), c = Math.cos(pitch), t = Math.sin(pitch), a = Math.cos(roll), b = Math.sin(roll);
  set(s.f, sn * c, t, cs * c); set(s.up, -sn * t * a - cs * b, c * a, -cs * t * a + sn * b);
}
/** The end of every step: the parked thing is where the rider is, and the snapshot is told what it needs. */
export function done(s, o) { const h = o.horse; copy(h.p, s.p); o.yaw = wrapPi(o.yaw); h.yaw = o.yaw; set(s.n, 0, 1, 0); s.airT = o.air; }
/**
 * A tap. Keys and pads have no tap while Space or A also means "up", so a quick press of up counts as well
 * (twice: two quick presses, for things that should not happen by accident).
 */
export function tapped(o, inp, twice = false) {
  let hit = false;
  if (inp.jump) { inp.jump = false; hit = true; }
  if ((inp.lift || 0) > 0.9) o.upFrom ??= o.t;
  else if (o.upFrom !== undefined) {
    if (o.t - o.upFrom < 0.2) { if (!twice) hit = true; else if (o.t - (o.pulse ?? -9) < 0.6) { hit = true; o.pulse = -9; } else o.pulse = o.t; }
    o.upFrom = undefined;
  }
  return hit;
}
/** Seconds until something going up at vy, `height` metres over what it will land on, gets there. */
export const landingIn = (vy, height) => (vy + Math.sqrt(Math.max(0, vy * vy + 2 * GRAV * Math.max(0, height)))) / GRAV;
/**
 * A somersault: asked for (-1 back, 1 front) it goes all the way round, timed to be done before the ground arrives, so
 * a thumb held down does not over-turn it. Too late to fit one in and nothing happens. o.flip: radians, nose down positive.
 */
export function somersault(o, want, eta, dt) {
  if (want && !o.turning && eta > 0.72) { o.turning = want * Math.PI * 2 / clamp(eta - 0.17, 0.55, 0.95); o.toGo = Math.PI * 2; }
  if (o.turning) { const d = Math.min(Math.abs(o.turning) * dt, o.toGo); o.flip += Math.sign(o.turning) * d; o.toGo -= d; if (o.toGo <= 1e-6) o.turning = 0; }
}
const WAYS = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west'];
/** Which way (x, z) points, in words. */
export const compass = (x, z) => WAYS[((Math.round(Math.atan2(x, z) / (Math.PI / 4)) % 8) + 8) % 8];
/** What the drawing needs to know beyond where it is, kept on the vehicle itself. */
export const anim = (h) => h.anim || (h.anim = {});
export const note = (s, text, ic) => s.emit('note', { text, icon: ic });
/** Thumb as a throttle: forward, or back and brake when pulled mostly down. -1..1 */
export function throttle(inp) {
  const x = clamp(inp.mx || 0, -1, 1), y = clamp(inp.my || 0, -1, 1), m = Math.min(1, Math.hypot(x, y)), back = y < -0.35 && -y > Math.abs(x) * 0.6;
  return m < 0.14 ? 0 : back ? -Math.min(1, -y * 1.15) : clamp01((m - 0.1) / 0.8);
}

// ------------------------------------------------------------------ drawing

const mul = (o, a, b) => { const x = a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], y = a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], z = a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], w = a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]; o[0] = x; o[1] = y; o[2] = z; o[3] = w; return o; };
/** (x, y, z) turned by q, into o. */
export function spun(o, q, x, y, z) {
  const [a, b, c, w] = q, tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  o[0] = x + w * tx + b * tz - c * ty; o[1] = y + w * ty + c * tx - a * tz; o[2] = z + w * tz + a * ty - b * tx; return o;
}
const _y = [0, 0, 0, 1], _x = [0, 0, 0, 1], _z = [0, 0, 0, 1];
/** Yaw, then pitch, then roll: the same order as Shape.at. */
export function euler(o, yaw, pitch, roll) {
  _y[1] = Math.sin(yaw / 2); _y[3] = Math.cos(yaw / 2); _x[0] = Math.sin(pitch / 2); _x[3] = Math.cos(pitch / 2); _z[2] = Math.sin(roll / 2); _z[3] = Math.cos(roll / 2);
  return mul(o, mul(o, _y, _x), _z);
}
const _v = [0, 0, 0], _q = [0, 0, 0, 1], _p = [0, 0, 0, 1];
/** Put a plain Object3D at (x, y, z) in a vehicle's own frame. */
export function pin(obj, h, x, y, z, yaw = 0, pitch = 0, roll = 0) {
  spun(_v, h.q, x, y, z); obj.position.set(h.x + _v[0], h.y + _v[1], h.z + _v[2]); mul(_p, h.q, euler(_q, yaw, pitch, roll)); obj.quaternion.set(_p[0], _p[1], _p[2], _p[3]);
}

const _m = {};
const reset = () => Object.assign(_m, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, s: 1, hide: false, glow: 0, c1: -1 });
const dye = (a, i, c) => { a[i] = c >> 16 & 255; a[i + 1] = c >> 8 & 255; a[i + 2] = c & 255; a[i + 3] = 255; };
const LEVEL = [0, 0, 0, 1];
/** Instance n of a Batch made by life/rides.js make(): where, how big, turned how, painted what. Flush afterwards. */
export function put(B, n, x, y, z, size = 1, q = LEVEL, c1 = 0xffffff, c2 = c1, glow = 0) {
  if (n >= B.max) return; const D = B.data, i = n * 4;
  D.iPos[i] = x; D.iPos[i + 1] = y; D.iPos[i + 2] = z; D.iPos[i + 3] = size; for (let a = 0; a < 4; a++) { D.iTurn[i + a] = q[a]; D.iSpin[i + a] = 0; }
  D.iGlow[n * 2] = glow; D.iGlow[n * 2 + 1] = 0; dye(D.iC1, i, c1); dye(D.iC2, i, c2);
}

/**
 * A view() for defineRide. parts: [{ shape: () => Shape, at: [[x, y, z, yaw]], move(M, h, k, t), crease }]. move fills
 * M: offsets x y z, turns yaw pitch roll, size s, hide, glow (tail lamps), c1 (another paint for slot 1).
 * opts: far, size (for culling), shadow [half width, half length], wet (cast the shadow on water too), beam
 * [from z, half width, length] for a headlight on the road at night, extras(group, count) => { begin, draw(h, ...), end }.
 */
export function rig(kind, parts, opts = {}) {
  return (list) => {
    const N = Math.max(1, list.filter((h) => h.kind === kind).length), far = opts.far || 600, group = new Group(); group.name = `pack-${kind}`;
    const P = parts.map((p, i) => { const at = p.at || [[0, 0, 0]], B = make(p.shape(), `pack-${kind}-${i}`, N * at.length, p.crease || 45); group.add(B.mesh); return { move: p.move, at, B, n: 0 }; });
    const X = opts.extras ? opts.extras(group, N) : null;
    return {
      mesh: group,
      draw(all, eye, seen, shadow, world, t) {
        for (const q of P) q.n = 0; X?.begin?.(t);
        for (const h of all) {
          if (h.kind !== kind || h.x === undefined || h.gone) continue;
          const d = Math.hypot(h.x - eye.x, h.z - eye.z), fade = clamp01((far - d) / 14); if (fade <= 0 || !seen(h.x, h.z, opts.size || 6)) continue;
          for (const q of P) for (let k = 0; k < q.at.length; k++) {
            const A = q.at[k], M = reset(); q.move?.(M, h, k, t); if (M.hide) continue;
            spun(_v, h.q, (A[0] + M.x) * fade, (A[1] + M.y) * fade, (A[2] + M.z) * fade);
            mul(_p, h.q, euler(_q, (A[3] || 0) + M.yaw, M.pitch, M.roll));
            put(q.B, q.n++, h.x + _v[0], h.y + _v[1], h.z + _v[2], fade * M.s, _p, M.c1 >= 0 ? M.c1 : h.c1, h.c2, M.glow);
          }
          if (opts.shadow && d < 220) {
            const r = below(world, h.x, h.y + 1, h.z, 90); let gy = r && r.ny > 0.8 ? r.y : -1e4, sea = false; if (opts.wet) { const wy = world.waterAt(h.x, h.z); if (wy > gy && wy <= h.y + 1) { gy = wy; sea = true; } }
            if (gy > -1e3) { const up = Math.max(0, h.y - gy), k = fade * clamp01(1.15 - up / 80) * (sea ? 0.7 : 1); if (k > 0.02) shadow(h.x, gy + 0.02, h.z, h.dir, opts.shadow[0] * k, opts.shadow[1] * k, sea ? 0.6 + up * 0.25 : 1 + up, SHADOW); }      // a fainter one on water
          }
          if (opts.beam && h.on && G.uNight.value > 0.05) {
            const [from, w, l] = opts.beam, r = below(world, h.x, h.y + 1, h.z, 5);
            if (r) { const sn = Math.sin(h.dir), cs = Math.cos(h.dir); shadow(h.x + sn * (from + l), r.y + 0.05, h.z + cs * (from + l), h.dir, w, l, 1, BEAM); }
          }
          X?.draw?.(h, t, fade, d, eye, world, shadow);
        }
        for (const q of P) q.B.flush(q.n); X?.end?.(t, eye, world);
      },
    };
  };
}

// ------------------------------------------------------------------ lights and see-through bits

const CONE_V = /* glsl */`out float vT; out vec3 vN, vV; uniform float uLen; uniform int uAxis;
void main() { vT = clamp((uAxis == 1 ? position.y : position.z) / uLen, 0., 1.); vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const CONE_F = /* glsl */`uniform vec3 uColor; uniform float uGain, uTime; in float vT; in vec3 vN, vV; out vec4 outCol;
void main() { float face = abs(dot(normalize(vN), normalize(vV))), wob = .85 + .15 * sin(uTime * 31. - vT * 14.); outCol = vec4(uColor, pow(1. - vT, 1.6) * (.2 + .8 * face * face) * uGain * wob); }`;
function coneMesh(geometry, color, len, axis) {
  const rgb = [(color >> 16 & 255) / 255, (color >> 8 & 255) / 255, (color & 255) / 255];
  const m = new ShaderMaterial({ name: 'pack-glow', glslVersion: GLSL3, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { uColor: { value: rgb }, uGain: { value: 1 }, uLen: { value: len }, uAxis: { value: axis }, uTime: G.uTime }, vertexShader: CONE_V, fragmentShader: CONE_F });
  const q = new Mesh(geometry, m); q.frustumCulled = false; q.visible = false; q.renderOrder = 8; return q;
}
/** A flame standing on its base at the origin, tip up. */
export function flame(radius, len, color = 0xffa53a) { const g = new ConeGeometry(radius, len, 14, 6, true); g.translate(0, len / 2, 0); return coneMesh(g, color, len, 1); }
/** A beam of light from a point at the origin, widening towards +z. */
export function beam(radius, len, color = 0xbfe6ff) { const g = new ConeGeometry(radius, len, 22, 8, true); g.translate(0, -len / 2, 0); g.rotateX(-Math.PI / 2); return coneMesh(g, color, len, 2); }
/** A flat ring of radius 1 (scale it). */
export function hoop(color = 0x9fe8ff, thick = 0.02) { const g = new TorusGeometry(1, thick, 5, 48); g.rotateX(Math.PI / 2); const q = coneMesh(g, color, 1e4, 1); return q; }

const BUBBLE_V = /* glsl */`out vec3 vN, vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const BUBBLE_F = /* glsl */`uniform float uNight; in vec3 vN, vV; out vec4 outCol;
void main() { vec3 n = normalize(vN), v = normalize(vV); float rim = pow(1. - abs(dot(n, v)), 2.2), glint = pow(max(dot(reflect(-v, n), normalize(vec3(.4, .8, .45))), 0.), 40.);
  outCol = vec4(mix(vec3(.55, .85, .95), vec3(1.), glint) * (1. - .6 * uNight), .07 + .5 * rim + glint * .8); }`;
/** A glass bubble you can see into. */
export function bubble(radius, sweep = 0.62) {
  const m = new ShaderMaterial({ name: 'pack-bubble', glslVersion: GLSL3, transparent: true, depthWrite: false, uniforms: { uNight: G.uNight }, vertexShader: BUBBLE_V, fragmentShader: BUBBLE_F });
  const q = new Mesh(new SphereGeometry(radius, 20, 14, 0, Math.PI * 2, 0, Math.PI * sweep), m); q.frustumCulled = false; q.visible = false; q.renderOrder = 7; return q;
}

/** Puffs of smoke, dust, spray or bubbles: little balls that drift, grow and go. One draw call. */
export function puffs(group, name, max, gloss = 0.05) {
  const shape = new Shape(); shape.with({ slot: 1, gloss }, () => shape.ball(1, 1, 1, 7, 5));
  const B = make(shape, name, max, 70), P = []; group.add(B.mesh); let last = 0;
  return {
    add(x, y, z, vx, vy, vz, size, life, color, g = 0) { if (P.length >= max) P.shift(); P.push({ x, y, z, vx, vy, vz, size, life, age: 0, color, g }); },
    update(t) {
      const dt = Math.min(0.1, Math.max(0, t - last)); last = t; let n = 0;
      for (let i = P.length - 1; i >= 0; i--) {
        const q = P[i]; q.age += dt; if (q.age >= q.life) { P.splice(i, 1); continue; }
        q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vx *= 1 - dt * 1.6; q.vz *= 1 - dt * 1.6;
        const u = q.age / q.life;
        put(B, n++, q.x, q.y, q.z, q.size * (0.45 + 0.55 * Math.min(1, u * 5) * (1 - u * u) + 0.35 * u) * (u > 0.8 ? (1 - u) * 5 : 1), LEVEL, q.color);
      }
      B.flush(n);
    },
    get count() { return P.length; },
  };
}
