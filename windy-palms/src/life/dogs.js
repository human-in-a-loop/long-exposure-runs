// Dogs. One mesh, eight characters, each on a lead held by somebody in the crowd. They think skating is the best thing that ever happened.
import { rng, TAU, wrapPi } from '../core/math.js';
import { Shape, shapeMaterial, Batch } from './shape.js';
import { put } from './people.js';

const HIP = 0.27, P = { BODY: 0, FL: 1, FR: 2, BL: 3, BR: 4, HEAD: 5, TAIL: 6, LEAD: 7 };
function dog() {
  const s = new Shape({ gloss: 0, slot: 1 }), ring = (z, w, y0, y1) => [[w, y0 + (y1 - y0) * 0.45, z], [w * 0.62, y1, z], [-w * 0.62, y1, z], [-w, y0 + (y1 - y0) * 0.45, z], [-w * 0.6, y0, z], [w * 0.6, y0, z]];
  s.loft([ring(-0.31, 0.06, 0.29, 0.41), ring(-0.22, 0.098, 0.23, 0.455), ring(0.02, 0.1, 0.22, 0.455), ring(0.22, 0.112, 0.2, 0.48), ring(0.31, 0.07, 0.27, 0.46)]);
  for (const [part, x, z] of [[P.FL, 0.068, 0.2], [P.FR, -0.068, 0.2], [P.BL, 0.068, -0.2], [P.BR, -0.068, -0.2]]) s.with({ part }, () => s.at(x, 0, z, { yaw: TAU / 8 }, () => s.cyl(0, 0.3, 0.032, 0.05, 4, { caps: false })));
  s.with({ part: P.HEAD }, () => {
    s.at(0, 0.4, 0.25, { pitch: 0.55 }, () => { s.cyl(-0.04, 0.1, 0.075, 0.066, 6, { caps: false }); s.with({ slot: 0, c: 0xff4f8b }, () => s.cyl(0.1, 0.135, 0.074, 0.072, 6, { caps: false })); s.cyl(0.13, 0.2, 0.066, 0.06, 6, { caps: false }); });
    s.at(0, 0.6, 0.4, () => { s.ball(0.088, 0.085, 0.096, 7, 4); s.loft([[0.05, 0.05, -0.05, 0.022], [0.17, 0.034, -0.04, 0.006]].map(([z, w, y0, y1]) => [[w, y0, z], [w * 0.9, y1, z], [-w * 0.9, y1, z], [-w, y0, z]])); s.with({ slot: 0, c: 0x211a22, gloss: 0.6 }, () => { s.at(0, 0.004, 0.172, () => s.ball(0.02, 0.016, 0.014, 4, 2)); for (const d of [1, -1]) s.at(d * 0.04, 0.026, 0.084, { yaw: d * 0.45 }, () => s.poly([[0.013, 0, 0], [0, 0.017, 0], [-0.013, 0, 0], [0, -0.017, 0]])); }); s.with({ slot: 2 }, () => { for (const d of [1, -1]) s.leaf([[d * 0.05, 0.066, 0.01], [d * 0.1, 0.05, -0.02], [d * 0.128, -0.052, 0.01], [d * 0.084, -0.03, 0.035]]); }); });
  });
  s.with({ part: P.TAIL, slot: 2 }, () => s.at(0, 0.4, -0.29, { pitch: -0.75 }, () => s.cyl(0, 0.24, 0.026, 0.01, 4, { caps: false }))); s.with({ part: P.LEAD, slot: 0, c: 0x3a2f3a }, () => { for (const z of [0, 0.5]) s.leaf([[0, -1, z], [0, 1, z], [0, 1, z + 0.5], [0, -1, z + 0.5]]); });
  return s;
}
// iMove stride phase, stride size, hop tuck, wag · iSize scale, length, leg, width · iLead the owner's hand seen from the dog, along the world's axes
const VBODY = /* glsl */`
{ float p = part.x, lift = HIP_Y * (1. - iSize.z); vec3 q = transformed, n = objectNormal; if (part.y > .5) vDye.rgb = pow((part.y < 1.5 ? iC1 : iC2).rgb, vec3(2.2));
  if (p < .5) { q.x *= iSize.w; q.z *= iSize.y; q.y -= lift; }
  else if (p < 4.5) { float front = p < 2.5 ? 1. : -1., pair = (p < 1.5 || p > 3.5) ? 1. : -1., a = (sin(iMove.x) * pair * .62) * iMove.y + iMove.z * front * .9, c = cos(a), e = sin(a); vec2 r = vec2(q.y * iSize.z - HIP_Y * iSize.z, q.z - front * .2); q.y = HIP_Y * iSize.z + r.x * c + r.y * e; q.z = front * .2 * iSize.y + r.y * c - r.x * e; n.yz = vec2(n.y * c + n.z * e, n.z * c - n.y * e); q.x *= mix(1., iSize.w, .8); }
  else if (p < 5.5) { q.z += .27 * (iSize.y - 1.); q.y -= lift; q.y += .02 * sin(iMove.x * 2.) * iMove.y; }
  else if (p < 6.5) { vec3 o = vec3(0., .4, -.29); q -= o; float a = sin(uTime * 15.) * iMove.w, c = cos(a), e = sin(a); q.xz = vec2(q.x * c + q.z * e, q.z * c - q.x * e); q += o; q.z -= .29 * (iSize.y - 1.); q.y -= lift; }
  if (p > 6.5) { vec2 k = turn2(vec2(0., .27 * iSize.y + .05), iPos.w); vec3 a = vec3(k.x, (.49 - lift), k.y) * iSize.x, b = iLead.xyz; float t = q.z; transformed = mix(a, b, t) + vec3(0., q.y * .009 - sin(t * 3.1416) * .07, 0.) + iPos.xyz; if (iLead.w < .5) transformed = iPos.xyz; objectNormal = vec3(0., 1., 0.); }
  else { transformed = q * iSize.x; transformed.xz = turn2(transformed.xz, iPos.w); n.xz = turn2(n.xz, iPos.w); objectNormal = n; transformed += iPos.xyz; } }`.replaceAll('HIP_Y', HIP.toFixed(2));

/** scale, length, leg, width, coat, ears and tail */
const BREEDS = [[0.92, 1.45, 0.5, 1, 0xa5602f, 0x6b3a1e], [1.0, 0.82, 0.8, 1.35, 0xf6f1e6, 0xe9d8bc], [1.32, 1.05, 1.25, 0.95, 0x8f8a92, 0x5d5862], [1.08, 1, 1, 1.05, 0xf1e6d2, 0x2b2430], [0.78, 0.85, 0.9, 1.05, 0xe2b06a, 0xc98744], [1.2, 1.08, 1.05, 1.15, 0x2f2733, 0x8a5a34], [1.12, 1, 1, 1.1, 0xe0a04a, 0xc07a2c], [0.86, 1.3, 0.6, 1.1, 0xb9a08a, 0x6a5240]];
export class Dogs {
  /** owners: people who may be on or off; a dog is only there when its owner is. */
  constructor(owners) {
    this.batch = new Batch(dog().geometry(70), shapeMaterial({ name: 'dog', head: 'in vec4 iPos, iMove, iSize, iLead, iC1, iC2;', body: VBODY, wrap: 0.4, rim: 0.6 }), owners.length, { iPos: [4, 'f32'], iMove: [4, 'f32'], iSize: [4, 'f32'], iLead: [4, 'f32'], iC1: [4, 'u8'], iC2: [4, 'u8'] });
    const R = rng(88); this.list = owners.map((o, i) => ({ o, b: BREEDS[i % BREEDS.length], side: i % 2 ? 1 : -1, on: false, x: 0, y: 0, z: 0, yaw: 0, v: 0, ph: R() * TAU, amp: 0, hop: 0, vh: 0, tuck: 0, wag: 0.3, cool: 0 }));
  }
  update(dt, sk) {
    const px = sk.p[0], pz = sk.p[2], vx = sk.v[0], vz = sk.v[2], sp = Math.hypot(vx, vz);
    for (const g of this.list) {
      const o = g.o; if (!o.on) { g.on = false; continue; } const s = Math.sin(o.yaw), c = Math.cos(o.yaw); let dx = o.x - px, dz = o.z - pz; const d2 = dx * dx + dz * dz, near = d2 < 200 && Math.abs(o.y - sk.p[1]) < 3;
      if (near && sp > 2 && g.cool <= 0) { const off = dz * vx - dx * vz, l = -s * vx - c * vz; if (Math.abs(l) > sp * 0.25) g.side = off * l > 0 ? 1 : -1; }   // keep the owner between the dog and the wheels
      const tx = o.x + s * 0.55 + c * g.side * 0.72, tz = o.z + c * 0.55 - s * g.side * 0.72; dx = tx - g.x; dz = tz - g.z; let d = Math.hypot(dx, dz); if (!g.on || d > 5) { g.on = true; g.x = tx; g.z = tz; g.yaw = o.yaw; g.v = 0; d = 0; }
      const want = d > 0.12 ? Math.min(4.5, d * 3.2) : 0; g.v += (want - g.v) * Math.min(1, dt * 8); if (d > 1e-3) { const k = Math.min(1, g.v * dt / d); g.x += dx * k; g.z += dz * k; } g.y = o.y;
      const face = g.v > 0.5 ? Math.atan2(dx, dz) : near ? Math.atan2(px - g.x, pz - g.z) : o.yaw; g.yaw = wrapPi(g.yaw + wrapPi(face - g.yaw) * Math.min(1, dt * 7)); g.cool = Math.max(0, g.cool - dt);
      if (near && sp > 3.5 && d2 < 60 && g.cool <= 0) { g.vh = 2.7; g.hop = Math.max(g.hop, 0.01); g.cool = 0.9; } if (g.hop > 0 || g.vh > 0) { g.hop += g.vh * dt; g.vh -= 11 * dt; if (g.hop <= 0) { g.hop = 0; g.vh = 0; } }
      g.tuck += ((g.hop > 0 ? 1 : 0) - g.tuck) * Math.min(1, dt * 14); g.amp += (Math.min(1, g.v / 1.2) - g.amp) * Math.min(1, dt * 9); g.wag += ((near ? 0.75 : 0.3) - g.wag) * Math.min(1, dt * 4); g.ph = (g.ph + dt * g.v * 8.5 / (g.b[0] * g.b[2])) % (TAU * 100);
    }
  }
  draw(seen, eye, shadow, far) {
    const D = this.batch.data; let n = 0; for (const g of this.list) {
      if (!g.on) continue; const d = Math.hypot(g.x - eye.x, g.z - eye.z), fade = Math.min(1, (far + 4 - d) / 8); if (fade <= 0 || !seen(g.x, g.z, 1.5)) continue; const i = n++ * 4, b = g.b, o = g.o, k = b[0] * fade; D.iPos[i] = g.x; D.iPos[i + 1] = g.y + g.hop; D.iPos[i + 2] = g.z; D.iPos[i + 3] = g.yaw; D.iMove[i] = g.ph; D.iMove[i + 1] = g.amp; D.iMove[i + 2] = g.tuck; D.iMove[i + 3] = g.wag; D.iSize[i] = k; D.iSize[i + 1] = b[1]; D.iSize[i + 2] = b[2]; D.iSize[i + 3] = b[3];
      const h = o.scale, a = o.arms; D.iLead[i] = o.x + Math.cos(o.yaw) * (0.22 + a[1] * 0.3) * h - g.x; D.iLead[i + 1] = o.y + o.hop + 0.8 * h - g.y - g.hop; D.iLead[i + 2] = o.z - Math.sin(o.yaw) * (0.22 + a[1] * 0.3) * h - g.z; D.iLead[i + 3] = fade < 1 ? 0 : 1; put(D.iC1, i, b[4]); put(D.iC2, i, b[5]); if (d < 45) shadow(g.x, g.y + 0.012, g.z, g.yaw, 0.1 * k, 0.26 * k * b[1], 0.5 * k, 0);
    } this.batch.flush(n);
  }
}
