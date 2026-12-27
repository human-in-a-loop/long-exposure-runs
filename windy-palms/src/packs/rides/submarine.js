// A little yellow submarine: a glass dome, a headlight and no rivets to spare. Up and down on the right thumb, as deep
// as the sea goes; a tap pings the sonar and gives the screw a kick. Kick hard on the way up and it clears the water.
import { defineRide, PLACES } from '../registry.js';
import { Shape, CHROME, GLASS, DARK, LAMP } from '../../life/shape.js';
import { Group, Mesh, BufferGeometry, BufferAttribute, ShaderMaterial } from '../../../vendor/three.min.js';
import { G } from '../../render/globals.js';
import { v3, set, copy, clamp, clamp01, lerp, damp, wrapPi } from '../../core/math.js';
import { WATER_Y } from '../../world/layout.js';
import { CAVE, seabed, caveE, atMouth } from '../../world/isle.js';
import { CRATER } from '../../world/farsea.js';
import { current } from '../../world/seas.js';
import { afoot } from '../../core/foot.js';
import { rig, puffs, beam, bubble, hoop, pin, icon, orient, done, tapped, keepIn, floatable, throttle, anim, note, compass, below, GRAV } from './common.js';

const FAST = 11.5, KICK = 20, DEEPEST = -430, HULL = 0.85, SURFACE = 0.45;
const _s = {}, _flow = {}, _c = {};

/** What the sonar knows about: the things worth going down for. */
function marks() {
  return [['a cave with something large in it', CAVE.x, CAVE.z], ['the Great Crater', CRATER.x, CRATER.z], ...PLACES.filter((q) => q.kind === 'deep').map((q) => [q.name, q.x, q.z])];
}
function ping(s, o) {
  const [x, , z] = s.p; let best = null, near = 1e9;
  for (const [name, mx, mz] of marks()) { const d = Math.hypot(mx - x, mz - z); if (d < near) { near = d; best = [name, mx, mz]; } }
  s.emit('plop', { p: v3(x, s.p[1], z) });
  if (!best) return;
  note(s, near < 70 ? `Ping! You are right on top of ${best[0]}` : `Ping! ${Math.round(near / 10) * 10} m ${compass(best[1] - x, best[2] - z)}: ${best[0]}`, 'wave');
}

/** Rock, roofs and the sea bed, felt for at the nose, the middle and the tail. */
function bumps(s, o) {
  const { p, v, w } = s, sn = Math.sin(o.yaw), cs = Math.cos(o.yaw); let worst = 0;
  for (const e of [1.25, 0, -1.2]) {
    if (!w.sphere(p[0] + sn * e, p[1], p[2] + cs * e, e ? HULL * 0.7 : HULL, _s)) continue;
    const d = Math.min(0.4, _s.depth), into = v[0] * _s.x + v[1] * _s.y + v[2] * _s.z;
    p[0] += _s.x * d; p[1] += _s.y * d; p[2] += _s.z * d;
    if (into < 0) { v[0] -= _s.x * into * 1.2; v[1] -= _s.y * into * 1.2; v[2] -= _s.z * into * 1.2; worst = Math.max(worst, -into); }
  }
  return worst;
}

export function step(s, dt, inp) {
  const { p, v, w } = s, o = s.foot, h = o.horse, A = anim(h); o.t += dt; s.groundT += dt;
  if (o.boost === undefined) Object.assign(o, { boost: 0, cool: 0, warned: false, under: false, bonk: 0 });
  const x = clamp(inp.mx || 0, -1, 1), gas = throttle(inp), lift = Math.abs(inp.lift || 0) > 0.12 ? clamp(inp.lift, -1, 1) : 0;
  if (tapped(o, inp) && o.cool <= 0) { o.boost = 1.5; o.cool = 1.8; A.ping = (A.ping || 0) + 1; ping(s, o); }
  o.boost = Math.max(0, o.boost - dt); o.cool -= dt; o.bonk -= dt; o.wheel += (x - o.wheel) * damp(6, dt);
  let wy = w.waterAt(p[0], p[2]); if (!(wy > -1e3)) wy = WATER_Y;
  const top = wy - SURFACE, flying = o.air > 0;
  o.yaw = wrapPi(o.yaw - o.wheel * (flying ? 0.5 : 1.25) * dt);
  const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw); let sp = v[0] * sn + v[2] * cs, lat = v[0] * cs - v[2] * sn;
  if (flying) {
    o.air += dt; v[1] -= GRAV * dt;
  } else {
    const want = o.boost > 0 ? KICK * (gas < 0 ? -0.5 : 1) : gas > 0 ? FAST * gas : gas * 4.5;
    sp += clamp(want - sp, -(o.boost > 0 ? 8 : 6.5) * dt, (o.boost > 0 ? 26 : 8) * dt); lat *= Math.exp(-2.4 * dt);
    v[0] = sn * sp + cs * lat; v[2] = cs * sp - sn * lat;
    // the tanks: it goes where the thumb says and otherwise hangs where it is
    v[1] += (lift * (o.boost > 0 && lift > 0 ? 10 : 6.5) - v[1]) * damp(2.4, dt);
  }
  const deep = wy - p[1] > 1.2, flow = deep ? current(p[0], p[1], p[2], _flow) : null;
  const X = p[0] + (v[0] + (flow?.x || 0)) * dt, Z = p[2] + (v[2] + (flow?.z || 0)) * dt, lead = sp >= 0 ? 1.9 : -1.9;
  const ox = p[0], oz = p[2], oy = p[1], was = caveE(ox, oy, oz);
  if (!flying && !deep && !floatable(w, X + sn * lead, Z + cs * lead, 1.1) && floatable(w, p[0], p[2], 1.1)) { v[0] *= -0.3; v[2] *= -0.3; } else { p[0] = X; p[2] = Z; }
  p[1] += (v[1] + (flow?.y || 0)) * dt; keepIn(s);

  // the walls of the cave: in by the door or not at all
  if (!atMouth(p[0], p[1], p[2])) {
    const now = caveE(p[0], p[1], p[2]), inner = 1 - 2.5 / CAVE.r, outer = 1 + 2.5 / CAVE.r;
    if (was <= inner + 0.02 && now > inner || was >= outer - 0.02 && now < outer) { p[0] = ox; p[1] = now > was ? Math.min(oy, p[1]) : Math.max(oy, p[1]); p[2] = oz; v[0] *= 0.4; v[2] *= 0.4; v[1] = 0; }
  }
  const hit = bumps(s, o);
  if (hit > 5 && o.bonk <= 0) { o.bonk = 0.8; s.emit('crash', { speed: hit, kind: 'rock' }); s.squashV -= 1.5; }
  // the bed, and whatever stands on it
  const bed = seabed(p[0], p[2]) + HULL + 0.15;
  if (p[1] < bed) { p[1] = Math.min(bed, p[1] + 14 * dt); if (v[1] < 0) v[1] = 0; }
  const floor = below(w, p[0], p[1] + 0.2, p[2], HULL + 0.2);
  if (floor && floor.ny > 0.5 && v[1] <= 0.3 && p[1] < floor.y + HULL) { p[1] = floor.y + HULL; if (v[1] < 0) v[1] = 0; }
  if (p[1] < DEEPEST) { p[1] = DEEPEST; if (v[1] < 0) v[1] = 0; }
  if (p[1] < DEEPEST + 70) { if (!o.warned) { o.warned = true; note(s, 'The hull creaks. This is as deep as a little sub likes', 'wave'); } } else if (p[1] > DEEPEST + 110) o.warned = false;

  // the surface: it sits there, unless it comes up fast enough to fly
  wy = w.waterAt(p[0], p[2]); if (!(wy > -1e3)) wy = WATER_Y;
  if (o.air > 0) {
    if (p[1] <= wy - SURFACE && v[1] < 0) { s.emit('dive', { speed: Math.min(12, -v[1]), p: v3(p[0], wy, p[2]), v: v3(...v), horse: true }); o.air = 0; v[1] *= 0.4; s.squashV -= 2; }
  } else if (p[1] >= wy - SURFACE) {
    if (v[1] > 4.5 && o.cool > 0 && o.under) { o.air = 1e-3; v[1] *= 1.15; s.emit('splashdown', { speed: 16, p: v3(p[0], wy, p[2]), v: v3(...v) }); s.emit('zone', { name: 'Breach!', sub: 'Submarines are not supposed to do that' }); }
    else { if (o.under && p[1] - (wy - SURFACE) < 1) s.emit('surfaced', { p: v3(p[0], wy, p[2]) }); o.under = false; p[1] = wy - SURFACE; v[1] = Math.min(v[1], 0); }
  }
  if (p[1] < wy - 2.5) o.under = true;                // (no 'under' event: that one explains the swimming helmet)
  if (!o.found && caveE(p[0], p[1], p[2]) < 0.96) { o.found = true; s.emit('squidCave', {}); }

  const under = p[1] < wy - SURFACE - 0.2;
  o.grade += (clamp(Math.atan2(v[1], Math.max(5, Math.abs(sp))), -0.55, 0.55) * (flying || under || lift < 0 ? 1 : 0) - o.grade) * damp(4, dt);
  o.roll += (clamp(o.wheel * sp * 0.012, -0.25, 0.25) + (under || flying ? 0 : 0.035 * Math.sin(o.t * 1.7)) - o.roll) * damp(4, dt);
  o.sp = sp; o.alt = o.air > 0 ? Math.max(0, p[1] - wy) : 0; orient(s, o.yaw, o.grade, o.roll);
  A.sp = sp; A.wy = wy; A.boost = o.boost; A.spin = ((A.spin || 0) + (2 + Math.abs(sp) * 1.4 + (o.boost > 0 ? 20 : 0)) * dt) % (Math.PI * 2);
  done(s, o);
}

/** Out of the top. Deep down that means into the water with a mask on: swim up in your own time. */
function dismount(s, h) {
  const { p, v, w } = s, o = s.foot, wy = w.waterAt(p[0], p[2]);
  if (!(wy > -1e3) || p[1] > wy - 1.6) return undefined;
  copy(h.p, p); h.yaw = o.yaw; h.f = [Math.sin(o.yaw), 0, Math.cos(o.yaw)]; h.up = [0, 1, 0];
  const sn = Math.sin(o.yaw), cs = Math.cos(o.yaw), side = w.sphere(p[0] + cs * 1.8, p[1], p[2] - sn * 1.8, 0.4, _c) ? -1.8 : 1.8, y = Math.max(p[1] - 0.6, seabed(p[0], p[2]) + 0.6);
  s._snap(() => { p[0] += cs * side; p[2] -= sn * side; p[1] = y; set(s.f, sn, 0, cs); set(s.up, 0, 1, 0); }); set(v, 0, 0, 0);
  s.foot = Object.assign(afoot(), { swim: 1, wy, burst: 0, dive: 1 }); set(s.n, 0, 1, 0); s.emit('dismount', { id: h.id, kind: h.kind, at: [...h.p, h.yaw] });
  return true;
}

// ------------------------------------------------------------------ what it looks like

const BRASS = { c: 0xd9a441, gloss: 0.8 };
function hull() {
  const s = new Shape();
  s.with({ slot: 1, gloss: 0.75 }, () => s.body([[-1.75, 0.14, -0.3, 0.04], [-1.35, 0.46, -0.6, 0.27], [-0.6, 0.74, -0.78, 0.43], [0.6, 0.77, -0.78, 0.44], [1.4, 0.58, -0.64, 0.32], [1.8, 0.24, -0.4, 0.1]], { r: 0.5, rb: 0.5, k: 4 }));
  s.with({ slot: 2, gloss: 0.6 }, () => { s.body([[-0.02, 0.784, -0.72, 0.41], [0.24, 0.788, -0.72, 0.41]], { r: 0.5, rb: 0.5, k: 4, caps: false }); s.plate([[-1.45, 0.2], [-1.9, 0.82], [-1.55, 0.86], [-1.0, 0.36]], 0.09); });
  // the hatch rim round the dome
  s.with(BRASS, () => s.at(0, 0.36, -0.12, () => s.cyl(0, 0.16, 0.66, 0.6, 20, { caps: false })));
  s.with(DARK, () => s.at(0, 0.44, -0.12, () => s.cyl(0, 0.01, 0.6, 0.6, 20)));
  // portholes, fins, and the lamp in the nose
  for (const x of [-1, 1]) {
    for (const z of [0.62, -0.72]) s.at(x * 0.745, -0.17, z, { roll: -x * Math.PI / 2 }, () => { s.with(BRASS, () => s.cyl(0, 0.05, 0.2, 0.19, 14)); s.with({ ...GLASS, lamp: LAMP.WINDOW }, () => s.cyl(0.05, 0.062, 0.13, 0.11, 14)); });
    s.with({ slot: 2, gloss: 0.6 }, () => s.at(x * 0.5, -0.2, -1.25, { roll: -x * 0.12 }, () => s.box(x > 0 ? 0 : -0.55, -0.04, -0.3, x > 0 ? 0.55 : 0, 0.04, 0.18)));
  }
  s.at(0, -0.16, 1.74, { pitch: Math.PI / 2 }, () => { s.with(CHROME, () => s.cyl(0, 0.17, 0.27, 0.23, 16)); s.with({ c: 0xfff3c4, lamp: LAMP.HEAD, gloss: 0.9 }, () => s.at(0, 0.17, 0, () => s.ball(0.17, 0.08, 0.17, 12, 5))); });
  // periscope
  s.with(CHROME, () => { s.rod([0.44, 0.38, -0.62], [0.44, 1.5, -0.62], 0.045); s.box(0.37, 1.45, -0.68, 0.51, 1.59, -0.48); }); s.with(GLASS, () => s.box(0.39, 1.47, -0.48, 0.49, 1.57, -0.465));
  return s;
}
function screw() {
  const s = new Shape(); s.with(BRASS, () => { s.at(0, 0, 0, { pitch: Math.PI / 2 }, () => s.cyl(-0.14, 0.12, 0.05, 0.11, 10)); for (let i = 0; i < 3; i++) s.at(0, 0, -0.02, { roll: i * Math.PI * 2 / 3 }, () => s.at(0, 0.24, 0, { yaw: 0.5 }, () => s.box(-0.09, -0.2, -0.015, 0.09, 0.2, 0.015))); }); return s;
}
function guard() {
  const s = new Shape(); s.with(CHROME, () => { const n = 16; for (let i = 0; i < n; i++) { const a = Math.PI * 2 * i / n, b = Math.PI * 2 * (i + 1) / n; s.rod([Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0], [Math.cos(b) * 0.5, Math.sin(b) * 0.5, 0], 0.025); } for (const a of [0, 2.09, 4.19]) s.rod([0, 0, 0.14], [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0], 0.015); }); return s;
}

/** The headlight also pushes back the murk: a mark drawn before everything else moves the sea's lamp to the nose. */
function lamp(state) {
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
  const m = new Mesh(g, new ShaderMaterial({ name: 'pack-sub-lamp', colorWrite: false, depthWrite: false, depthTest: false, vertexShader: 'void main() { gl_Position = vec4(2., 2., 2., 1.); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.); }' }));
  m.frustumCulled = false; m.renderOrder = -1000;
  m.onBeforeRender = () => { if (state.k > 0) G.uLamp.value.set(state.x, state.y, state.z, state.k); };
  return m;
}

function extras(group) {
  const state = { x: 0, y: 0, z: 0, k: 0 }, light = beam(4.6, 15), dome = bubble(0.68, 0.6), ring = hoop(0x8fe9ff, 0.012), trail = puffs(group, 'pack-sub-bubbles', 90, 0.9);
  const spare = [], mark = lamp(state), domes = new Group(); group.add(light, dome, ring, mark, domes); let last = 0, dt = 0, n = 0, pinged = 0, age = 9;
  return {
    begin(t) { dt = Math.min(0.05, Math.max(0, t - last)); last = t; n = 0; light.visible = dome.visible = ring.visible = false; state.k = 0; age += dt; for (const d of spare) d.visible = false; },
    draw(h, t, fade, dist, eye) {
      const A = h.anim || {}, wy = A.wy ?? WATER_Y, under = h.y < wy - 1.2;
      // one dome for the one being driven; any others left about get their own cheap copy
      let d = dome; if (!h.on) { if (n >= spare.length) { const c = bubble(0.68, 0.6); spare.push(c); domes.add(c); } d = spare[n++]; }
      if (dist < 160) { pin(d, h, 0, 0.44, -0.12); d.visible = true; }
      if (!h.on) return;
      const night = G.uNight.value;
      if (under || night > 0.2) {
        pin(light, h, 0, -0.16, 1.95, 0, 0.2); light.visible = true; light.material.uniforms.uGain.value = under ? 0.7 + 0.5 * clamp01((wy - h.y) / 30) : 0.18 * night;
        const sn = Math.sin(h.dir), cs = Math.cos(h.dir); state.x = h.x + sn * 7; state.y = h.y - 0.4; state.z = h.z + cs * 7; state.k = under ? clamp01((wy - h.y - 3) / 8) : 0;
      }
      if (A.ping && A.ping !== pinged) { pinged = A.ping; age = 0; }
      if (age < 1.3) { ring.visible = true; ring.position.set(h.x, h.y, h.z); const r = 2 + age * 38; ring.scale.set(r, 1, r); ring.material.uniforms.uGain.value = (1 - age / 1.3) * 0.9; }
      if (under) {
        A.debt = (A.debt || 0) + dt * (2 + Math.abs(A.sp || 0) * 2.2);
        const sn = Math.sin(h.dir), cs = Math.cos(h.dir);
        for (; A.debt >= 1; A.debt--) { const j = Math.random() - 0.5, k = Math.random() - 0.5; trail.add(h.x - sn * 2 + j * 0.4, h.y - 0.15 + k * 0.4, h.z - cs * 2 - j * 0.4, j * 0.6, 0.7 + Math.random(), k * 0.6, 0.03 + Math.random() * 0.07, 1 + Math.random(), 0xcdefff, -0.8); }
      }
    },
    end(t) { trail.update(t); },
  };
}

defineRide({
  kind: 'sub', name: 'Submarine', button: 'Dive in a submarine',
  icon: icon('<path d="M4 13.500c0-2.500 2.500-4 7-4h3c4 0 6.500 1.700 6.500 4s-2.500 4-6.500 4h-3c-4.500 0-7-1.500-7-4z"/><path d="M9 9.500V7h4v2.500M13 7V4h2.500"/><path d="M2 10.500v6"/><circle cx="10" cy="13.500" r=".6"/><circle cx="14.500" cy="13.500" r=".6"/>'),
  near: ['Climb into the submarine', 'Press H to climb in. Arrows drive, Space rises, Shift dives, tap Space for sonar, F climbs out', 'RB to climb in. A or RT rises, B or LT dives, tap A for sonar, LB climbs out', 'Tap the submarine button to climb in'],
  tip: 'Right thumb down dives, up rises. Tap for a sonar ping and a kick. Kick on the way up and see',
  arrive: 'Climb in and pull the hatch shut. Plenty down there', leave: 'Climb out',
  how: 'squid', floats: true, under: true, updown: true,
  form: { a: -1.3, b: 1.3, r: 0.95, top: 1.7, reach: 3.6, out: [[1.9, 0], [-1.9, 0], [2.8, 0], [-2.8, 0], [0, 3], [0, -3]] },
  step, dismount,
  view: rig('sub', [
    { shape: hull, crease: 50 },
    { shape: screw, at: [[0, -0.14, -1.94]], move(M, h) { M.roll = h.anim?.spin || 0; } },
    { shape: guard, at: [[0, -0.14, -1.96]] },
  ], { far: 600, size: 6, extras }),
  camera: { dist: 8.2, portraitDist: 10.5, height: 0.9, pitch: 0.3, tip: 0.04, follow: 'velocity' },
  pose: { type: 'drive', seat: -0.02, z: -0.3, lean: -0.08, feet: -0.42, footz: 0.55, hands: [0.02, -0.46, 0.62] },
  spots: [
    { id: 'custard', name: 'Custard', at: [-394, -6.45, 236.4, 270], c1: 0xffc81e, c2: 0xe8453c },
    { id: 'periwinkle', name: 'Periwinkle', at: [389, -6.45, -1258, 344], c1: 0x6f7fe0, c2: 0xffd23f },
    { id: 'old-bean', name: 'Old Bean', at: [-1229, -6.45, 384, 109], c1: 0x3fae7a, c2: 0xf4f2ea },
  ],
});
