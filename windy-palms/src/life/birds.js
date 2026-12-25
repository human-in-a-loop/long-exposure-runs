// Gulls over the beach and pier, pigeons on street corners. Come close and they are off.
import { BLOCKS, PIER, BEACH, RIVER, beachY } from '../world/layout.js';
import { rng, TAU, clamp, wrapPi } from '../core/math.js';
import { Shape, shapeMaterial, Batch } from './shape.js';

const GULLS = 22, FLOCKS = 3, PER = 8;
function bird() {
  const s = new Shape({ gloss: 0 }), R = (z, w, y0, y1) => Array.from({ length: 6 }, (_, i) => { const a = TAU * i / 6; return [Math.cos(a) * w, (y0 + y1) / 2 + Math.sin(a) * (y1 - y0) / 2, z]; });
  s.with({ slot: 1 }, () => { s.loft([R(-0.2, 0.02, 0.0, 0.03), R(-0.1, 0.07, -0.05, 0.06), R(0.04, 0.085, -0.07, 0.07), R(0.14, 0.05, -0.01, 0.1), R(0.2, 0.052, 0.03, 0.13), R(0.25, 0.02, 0.05, 0.1)]); s.leaf([[0.02, 0.02, -0.16], [0.09, 0.02, -0.33], [-0.09, 0.02, -0.33], [-0.02, 0.02, -0.16]]); });
  s.with({ c: 0xf2a03a }, () => s.poly([[0, 0.095, 0.24], [0.018, 0.07, 0.24], [0, 0.066, 0.33]])); s.with({ c: 0xf2a03a }, () => s.poly([[-0.018, 0.07, 0.24], [0, 0.095, 0.24], [0, 0.066, 0.33]]));
  for (const d of [1, -1]) { const w = (p) => p.map(([x, z]) => [d * x, 0.05, z]), put = (p) => s.poly(d > 0 ? w(p).reverse() : w(p)); s.with({ slot: 2, part: d > 0 ? 1 : 2 }, () => { put([[0.04, 0.1], [0.04, -0.09], [0.3, -0.07], [0.3, 0.13]]); }); s.with({ slot: 2, part: d > 0 ? 3 : 4 }, () => put([[0.3, 0.13], [0.3, -0.07], [0.52, -0.05], [0.5, 0.07]])); s.with({ slot: 3, part: d > 0 ? 3 : 4 }, () => put([[0.5, 0.07], [0.52, -0.05], [0.7, -0.1]])); }
  return s;
}
// iFly: wing angle, wing tip angle, bank, fold (1 = standing) · iC1 body colour + size · iC2 wing colour
const VBODY = /* glsl */`if (part.y > .5) vDye.rgb = part.y < 1.5 ? pow(iC1.rgb, vec3(2.2)) : part.y < 2.5 ? pow(iC2.rgb, vec3(2.2)) : pow(iC2.rgb * .3, vec3(2.2));
if (part.x > .5) {
  float d = mod(part.x, 2.) > .5 ? 1. : -1., x = abs(transformed.x), a = iFly.x, b = iFly.y; vec3 up = vec3(0., 1., 0.);
  float inner = min(x, .3) - .04, outer = max(x - .3, 0.); vec3 q = vec3(d * (.04 + inner * cos(a) + outer * cos(b)), transformed.y + inner * sin(a) + outer * sin(b), transformed.z);
  vec3 f = vec3(d * (.082 + x * .02 - x * x * .12), .04 - transformed.z * .5 - x * .05, transformed.z * .45 - x * .4 + .09); transformed = mix(q, f, iFly.w); float k = part.x > 2.5 ? b : a; objectNormal = normalize(mix(vec3(-d * sin(k), cos(k), 0.), vec3(d, .5, 0.), iFly.w));
}
transformed *= iC1.a * 1.6; { float c = cos(iFly.z), s = sin(iFly.z); transformed.xy = vec2(transformed.x * c - transformed.y * s, transformed.x * s + transformed.y * c); objectNormal.xy = vec2(objectNormal.x * c - objectNormal.y * s, objectNormal.x * s + objectNormal.y * c); }
transformed.xz = turn2(transformed.xz, iPos.w); objectNormal.xz = turn2(objectNormal.xz, iPos.w); transformed += iPos.xyz;`;

const SIT = 0, FLY = 1, HOME = 2;
export class Birds {
  /** heightAt(x, z): ground for walking on, or null where there is none. */
  constructor(heightAt) {
    this.r = rng(77); this.batch = new Batch(bird().geometry(30), shapeMaterial({ name: 'bird', head: 'in vec4 iPos, iFly, iC1, iC2;', body: VBODY, double: true, wrap: 0.35 }), GULLS + FLOCKS * PER, { iPos: [4, 'f32'], iFly: [4, 'f32'], iC1: [4, 'u8'], iC2: [4, 'u8'] }); this.events = null; const R = this.r;
    const flat = (x, z) => { const y = heightAt(x, z); return y !== null && [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].every(([a, b]) => { const q = heightAt(x + a, z + b); return q !== null && Math.abs(q - y) < 0.05; }) ? y : null; };
    this.spots = []; for (const b of BLOCKS) for (const u of [0.22, 0.5, 0.78]) { const x = b.x0 + (b.x1 - b.x0) * u, z = b.z0 + (b.z1 - b.z0) * u; this.spots.push([x, b.z0 + 2.1], [x, b.z1 - 2.1], [b.x0 + 2.1, z], [b.x1 - 2.1, z]); } for (let z = -190; z < 280; z += 36) if (z < RIVER.z0 - 6 || z > RIVER.z1 + 6) this.spots.push([-295, z]); this.spots = this.spots.map(([x, z]) => [x, z, flat(x, z)]).filter((s) => s[2] !== null);
    this.flocks = Array.from({ length: FLOCKS }, (_, i) => ({ s: this.spots[Math.floor(R() * this.spots.length)] || [0, 0, 0], calm: 0, i }));
    const make = (o) => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: R() * TAU, bank: 0, mode: SIT, t: R() * 9, w: R() * TAU, flap: 1, fold: 1, hx: 0, hy: 0, hz: 0, cx: 0, cy: 0, cz: 0, cr: 10, cs: 1, a: R() * TAU, next: 0, ...o });
    this.birds = []; for (let i = 0; i < GULLS; i++) { const pier = i % 3 === 0, b = make({ gull: true, size: 0.62 + R() * 0.12, sits: i % 2 === 0 }); b.cx = pier ? R.range(PIER.x0, PIER.x1) : R.range(-375, -315); b.cz = pier ? R.range(PIER.z0, PIER.z1) : R.range(BEACH.z0 + 40, BEACH.z1 - 30); b.cy = R.range(9, 24); b.cr = R.range(12, 30); b.cs = R() < 0.5 ? 1 : -1; const hx = pier ? b.cx : R.range(-345, -310), hz = b.cz, h = heightAt(hx, hz); b.hx = hx; b.hz = hz; b.hy = h ?? beachY(hx); if (h === null && b.sits) b.sits = false; this.birds.push(b); }
    for (const f of this.flocks) for (let i = 0; i < PER; i++) this.birds.push(make({ flock: f, size: 0.5 + R() * 0.07, sits: true, ox: R.range(-1.5, 1.5), oz: R.range(-1.5, 1.5) }));
    this.birds.forEach((b, i) => { if (b.flock) this._home(b); if (b.sits) { b.x = b.hx; b.y = b.hy; b.z = b.hz; } else { b.mode = FLY; b.x = b.cx + b.cr; b.y = b.cy; b.z = b.cz; b.vx = 6; } const c = b.gull ? [0xfbf7ee, 0xc3c9d2] : [[0x7d8496, 0x9aa1b2], [0x8d8894, 0x6d7386], [0xb7a79c, 0xd8cfc4], [0x6b6f86, 0x8f97aa]][i % 4]; b.col = c; });
  }
  _home(b) { const s = b.flock.s; b.hx = s[0] + b.ox; b.hy = s[2]; b.hz = s[1] + b.oz; b.cx = s[0]; b.cz = s[1]; b.cy = s[2] + 7 + (b.size - 0.5) * 60; b.cr = 9 + b.a; b.cs = b.flock.i % 2 ? 1 : -1; }
  _burst(b, dx, dz) { b.mode = FLY; b.t = b.gull ? 14 + this.r() * 12 : 7 + this.r() * 3; const l = Math.hypot(dx, dz) || 1, q = 2 + this.r() * 2.5; b.vx = dx / l * q + (this.r() - 0.5) * 3; b.vz = dz / l * q + (this.r() - 0.5) * 3; b.vy = 3 + this.r() * 2.4; }
  update(dt, t, sk, seen) {
    const px = sk.p[0], py = sk.p[1], pz = sk.p[2], sp = Math.hypot(sk.v[0], sk.v[2]), scare = 3 + Math.min(6, sp * 0.8), k3 = Math.min(1, dt * 3);
    for (const f of this.flocks) { const dx = f.s[0] - px, dz = f.s[1] - pz, d = dx * dx + dz * dz; if (d > 130 * 130 && this.spots.length && !seen(f.s[0], f.s[1], 14)) { const n = this.spots[Math.floor(this.r() * this.spots.length)], e = (n[0] - px) ** 2 + (n[1] - pz) ** 2; if (e > 35 * 35 && e < 120 * 120 && !seen(n[0], n[1], 6)) { f.s = n; for (const b of this.birds) if (b.flock === f) { this._home(b); b.mode = SIT; b.fold = 1; b.x = b.hx; b.y = b.hy; b.z = b.hz; } } } }
    for (const b of this.birds) {
      const dx = b.x - px, dz = b.z - pz, d2 = dx * dx + dz * dz; if (b.mode === SIT) {
        if (d2 < scare * scare && Math.abs(b.y - py) < 4 && (sp > 0.6 || d2 < 4)) { this._burst(b, dx, dz); if (b.flock && t > b.flock.calm) { b.flock.calm = t + 5; if (this.events) this.events('birds', b); } continue; }
        b.next -= dt; if (b.next < 0) { b.next = 0.5 + this.r() * 3; if (this.r() < 0.5) b.want = b.yaw + (this.r() - 0.5) * 2.4; b.step = this.r() < 0.4 ? 0.5 : 0; } b.yaw += wrapPi((b.want ?? b.yaw) - b.yaw) * k3; if (b.step > 0) { b.step -= dt; const nx = b.x + Math.sin(b.yaw) * 0.35 * dt, nz = b.z + Math.cos(b.yaw) * 0.35 * dt; if ((nx - b.hx) ** 2 + (nz - b.hz) ** 2 < 1.2) { b.x = nx; b.z = nz; } }
        b.fold = Math.min(1, b.fold + dt * 4); b.bank = 0; continue;
      }
      // flying: steer round a circle, or down to the landing spot
      b.fold = Math.max(0, b.fold - dt * 6); b.t -= dt; let tx, ty, tz, v = b.gull ? 7 : 8.5; if (b.mode === FLY) { b.a += b.cs * v / b.cr * dt; tx = b.cx + Math.cos(b.a) * b.cr; tz = b.cz + Math.sin(b.a) * b.cr; ty = b.cy + Math.sin(t * 0.4 + b.size * 90) * 2; if (b.sits && b.t < 0) { if ((b.hx - px) ** 2 + (b.hz - pz) ** 2 > 22 * 22) b.mode = HOME; else b.t = 3; } } else { tx = b.hx; ty = b.hy; tz = b.hz; const h = Math.hypot(tx - b.x, tz - b.z); ty += Math.min(6, h * 0.4); v = Math.min(v, 1.2 + h * 0.9); if (h < 0.35 && b.y - b.hy < 0.3) { b.mode = SIT; b.y = b.hy; b.vx = b.vy = b.vz = 0; continue; } if (d2 < scare * scare && b.y - py < 5) this._burst(b, dx, dz); }
      const ex = tx - b.x, ey = ty - b.y, ez = tz - b.z, l = Math.hypot(ex, ey, ez) || 1, k = Math.min(1, dt * (b.mode === HOME ? 3.5 : 1.7)); b.vx += (ex / l * v - b.vx) * k; b.vy += (clamp(ey, -v * 0.7, v * 0.7) - b.vy) * k; b.vz += (ez / l * v - b.vz) * k; b.x += b.vx * dt; b.y = Math.max(b.y + b.vy * dt, b.mode === HOME ? b.hy : b.y - 1); b.z += b.vz * dt;
      const yaw = Math.atan2(b.vx, b.vz), turn = wrapPi(yaw - b.yaw); b.yaw += turn * Math.min(1, dt * 7); b.bank += (clamp(-turn * 1.6, -0.8, 0.8) - b.bank) * k3; const want = b.gull ? (b.vy > 0.7 || b.mode === HOME ? 1 : 0.14) : 1; b.flap += (want - b.flap) * k3; b.w += dt * (b.gull ? 9 : 26) * (0.6 + b.flap * 0.4);
    }
  }
  draw(seen, eye, shadow) {
    const D = this.batch.data; let n = 0; for (const b of this.birds) {
      const e2 = (b.x - eye.x) ** 2 + (b.z - eye.z) ** 2; if (e2 > (b.gull ? 260 * 260 : 110 * 110) || !seen(b.x, b.z, 1.5)) continue; const i = n++ * 4, w = Math.sin(b.w) * 0.75 * b.flap, s = b.mode === SIT; if (s && e2 < 900) shadow(b.x, b.y + 0.015, b.z, b.yaw, b.size * 0.11, b.size * 0.34, b.size * 0.3, 0); D.iPos[i] = b.x; D.iPos[i + 1] = b.y + (s ? b.size * 0.16 : 0); D.iPos[i + 2] = b.z; D.iPos[i + 3] = b.yaw; D.iFly[i] = w + 0.16; D.iFly[i + 1] = Math.sin(b.w - 0.9) * 0.9 * b.flap - 0.05; D.iFly[i + 2] = b.bank; D.iFly[i + 3] = b.fold;
      const c = b.col[0], e = b.col[1]; D.iC1[i] = c >> 16 & 255; D.iC1[i + 1] = c >> 8 & 255; D.iC1[i + 2] = c & 255; D.iC1[i + 3] = b.size * 1.55 / 1.6 * 255; D.iC2[i] = e >> 16 & 255; D.iC2[i + 1] = e >> 8 & 255; D.iC2[i + 2] = e & 255; D.iC2[i + 3] = 255;
    } this.batch.flush(n);
  }
}
