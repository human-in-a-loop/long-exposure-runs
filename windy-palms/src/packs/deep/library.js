// Soggy Stacks: a public library that went under with every book still out. The shelves stand in rows on the sea floor,
// the books swim about them in shoals, a globe bigger than a house turns in the middle, and the librarian, who is an
// octopus, would like you to keep it down. All of it is original.
import { definePlace, defineChaos } from '../registry.js';
import { Shape, PART } from '../herd.js';
import { seabed } from '../../world/isle.js';
import { TAU, clamp } from '../../core/math.js';
import { deepScene, floorDisc, shelter, glowing, painted, SHINE, limb, blob, school, swimSchool, face, troubleHerd } from './drowned.js';

const AT = { x: 400, z: 1300 }, bed = (x, z) => seabed(AT.x + x, AT.z + z);
export const DESK = { x: 0, z: -22 }, GLOBE = { x: 0, z: 16, up: 15, r: 5.5 }, SHUSH = { r: 26, speed: 7.5 };
/** Rows of shelves: along x at these distances north and south, broken for the aisle down the middle. */
export const ROWS = [-6, 8, 28, 42];
const WOOD = 0x6e4526, DARK = 0x4a2c16, BRASS = 0xc89a3a, PAGE = 0xf2e6c8;
const COVERS = [0xb0342c, 0x2f6a9a, 0x3f7a46, 0xd2962a, 0x6a3f86, 0x1f7f7a, 0xc0603a, 0x3a3a62];

/** An open book that swims: two covers that beat like wings, pages between them. Slot 1 = the cover. */
function bookShape() {
  const s = new Shape({ gloss: 0.5, slot: 1, c: 0xffffff });
  for (const side of [-1, 1]) s.with({ part: PART.WING }, () => {
    s.box(side < 0 ? -0.62 : 0.02, -0.04, -0.42, side < 0 ? -0.02 : 0.62, 0.02, 0.42);
    s.with({ slot: 0, c: PAGE }, () => s.box(side < 0 ? -0.55 : 0.03, 0.02, -0.37, side < 0 ? -0.03 : 0.55, 0.09, 0.37));
  });
  s.box(-0.05, -0.08, -0.43, 0.05, 0.02, 0.43);
  s.with({ slot: 0, c: 0x17141c }, () => { for (const x of [-0.14, 0.14]) s.at(x, 0.02, 0.45, () => s.ball(0.07, 0.08, 0.05, 6, 4)); });
  return s;
}
/** The librarian: a large, patient octopus in round spectacles. Faces +z. */
function librarianShape() {
  const s = new Shape({ gloss: 1.0, c: 0x9a5ab8 });
  s.with({ part: PART.HEAD }, () => {
    s.at(0, 2.5, -0.15, () => s.ball(1.25, 1.45, 1.2, 16, 11));
    for (const x of [-0.46, 0.46]) {
      s.with({ c: 0xfff8ee }, () => s.at(x, 2.45, 0.96, () => s.ball(0.34, 0.36, 0.2, 10, 7)));
      s.with({ c: 0x1b1424 }, () => s.at(x, 2.42, 1.17, () => s.ball(0.13, 0.15, 0.07, 8, 5)));
      s.with({ c: BRASS }, () => { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, b = (i + 1) / 16 * TAU; s.rod([x + Math.cos(a) * 0.43, 2.45 + Math.sin(a) * 0.43, 1.19], [x + Math.cos(b) * 0.43, 2.45 + Math.sin(b) * 0.43, 1.19], 0.035); } });
    }
    s.with({ c: BRASS }, () => s.rod([-0.05, 2.5, 1.22], [0.05, 2.5, 1.22], 0.035));
    s.with({ c: 0x5a2a6a }, () => s.rod([-0.26, 1.86, 1.02], [0.26, 1.9, 1.02], 0.045));
  });
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) / 8 * TAU, cs = Math.cos(a), sn = Math.sin(a), curl = i % 2 ? 1 : -1;
    let prev = [cs * 0.7, 1.45, sn * 0.7];
    for (let j = 1; j <= 6; j++) {
      const t = j / 6, r = 0.7 + t * 2.1, q = [Math.cos(a + curl * t * t * 0.9) * r, Math.max(0.16, 1.45 - t * 1.9 + (j > 4 ? (j - 4) * 0.38 : 0)), Math.sin(a + curl * t * t * 0.9) * r];
      s.rod(prev, q, 0.34 * (1 - t * 0.78)); prev = q;
    }
  }
  return s;
}
/** The globe: sea blue with made-up lands on it. */
function globeShape() {
  const s = new Shape({ gloss: 0.9, c: 0x2f78b8 }), R = GLOBE.r;
  s.ball(R, R, R, 26, 18);
  s.with({ c: 0x7aa84a }, () => {
    for (const [lat, lon, w, h] of [[0.5, 0.3, 1.9, 1.3], [0.2, 0.9, 1.3, 1.7], [-0.5, 0.6, 1.0, 1.4], [0.7, 2.6, 2.2, 1.1], [-0.2, 3.4, 1.5, 1.9], [-0.9, 4.4, 2.1, 0.8], [0.3, 4.9, 1.7, 1.4], [0.9, 5.6, 1.1, 0.9], [-0.4, 1.9, 0.8, 0.9]]) {
      const c = Math.cos(lat);
      s.at(Math.sin(lon) * c * (R - 0.18), Math.sin(lat) * (R - 0.18), Math.cos(lon) * c * (R - 0.18), { yaw: lon, pitch: -lat }, () => s.ball(w, h, 0.34, 10, 6));
    }
  });
  return s;
}
/** A loose page. */
function pageShape() {
  const s = new Shape({ gloss: 0.3, c: PAGE, double: true });
  s.box(-0.3, -0.008, -0.4, 0.3, 0.008, 0.4);
  s.with({ c: 0x6a5a4a }, () => { for (let i = 0; i < 4; i++) s.box(-0.22, 0.008, -0.26 + i * 0.16, 0.22 - (i === 3 ? 0.16 : 0), 0.012, -0.22 + i * 0.16); });
  return s;
}

export const LIBRARY = definePlace({
  id: 'library', name: 'Soggy Stacks', sub: 'Every book is still out', tag: 'A sunken library', kind: 'deep',
  x: AT.x, z: AT.z, r: 110, look: ['#4a2c5a', '#ffd27a'], chaos: [],
  dives: [
    { id: 'library', name: 'Soggy Stacks', desc: 'A library that went under with every book still out. Keep it down', x: 0, z: -48, y: bed(0, -48) + 9, yaw: 0 },
    { id: 'library-globe', name: 'Soggy Stacks, over the globe', desc: 'Above the shelves, where the books swim', x: -18, z: -4, y: bed(-18, -4) + 24, yaw: 40 },
  ],
  build(b, k) {
    const sc = deepScene(k, b), m = sc.m, rand = k.rand;
    floorDisc(sc, k, 96, { rings: 24, spokes: 48, solid: true, lift: 0.05, colour: (x, z, c) => {
      if (Math.abs(x) < 4.5 && z > -40 && z < 52) return Math.abs(x) > 3.6 ? 0xd2962a : 0x8a2430;          // the long red carpet
      return Math.hypot(x, z) < 62 ? (Math.floor(x / 4) + Math.floor(z / 4)) % 2 ? 0x8a5a32 : 0x6e4524 : c;
    } });

    // ---- the shelves: two bays to a row, four shelves to a bay, and books on both sides
    const book = (x, y, z, w, h, d, colour) => m.box(x, y, z - d, x + w, y + h, z + d, painted(colour), { faces: 'xXYzZ' });
    for (const [row, rz] of ROWS.entries()) for (const side of [-1, 1]) {
      const x0 = side < 0 ? -30 : 8, x1 = x0 + 22, y = bed((x0 + x1) / 2, rz) - 0.3, tall = row % 2 ? 11 : 9;
      m.box(x0 - 0.5, y, rz - 1.3, x0, y + tall, rz + 1.3, painted(DARK, true)); m.box(x1, y, rz - 1.3, x1 + 0.5, y + tall, rz + 1.3, painted(DARK, true));
      m.box(x0, y, rz - 0.18, x1, y + tall, rz + 0.18, painted(WOOD, true), { faces: 'yYzZ' });
      for (let level = 0; level <= 4; level++) m.box(x0, y + level * tall / 4 - 0.14, rz - 1.3, x1, y + level * tall / 4 + 0.14, rz + 1.3, painted(WOOD, true), { faces: 'yYzZ' });
      for (let level = 0; level < 4; level++) for (const face of [-1, 1]) {
        let x = x0 + 0.2;
        while (x < x1 - 0.7) {
          const w = 0.3 + rand() * 0.5, h = tall / 4 * (0.45 + rand() * 0.4);
          if (rand() > 0.12) book(x, y + level * tall / 4 + 0.14, rz + face * 0.68, w, h, 0.42 + rand() * 0.16, COVERS[Math.floor(rand() * COVERS.length)]);
          x += w + 0.06 + (rand() < 0.08 ? 0.8 : 0);
        }
      }
    }
    // books that have fallen off, lying about
    for (let i = 0; i < 70; i++) {
      const x = (rand() - 0.5) * 74, z = -34 + rand() * 90, y = bed(x, z) + 0.05, w = 0.8 + rand(), d = 0.55 + rand() * 0.6;
      if (Math.abs(x) < 5) continue;
      m.box(x, y, z, x + w, y + 0.3, z + d, painted(COVERS[i % COVERS.length]), { faces: 'xXYzZ' }); m.box(x + 0.06, y + 0.05, z - 0.04, x + w - 0.06, y + 0.25, z + d - 0.08, painted(PAGE), { faces: 'z' });
    }
    // a winding stair of very large books, up beside the globe
    const stack = [];
    for (let i = 0; i < 11; i++) {
      const a = i * 0.72, x = 21 + Math.cos(a) * 6.5, z = 17 + Math.sin(a) * 6.5, y = bed(21, 17) + 1 + i * 1.9;
      m.box(x - 2.9, y, z - 2.1, x + 2.9, y + 0.8, z + 2.1, painted(COVERS[(i * 3) % COVERS.length], true));
      m.box(x - 2.7, y + 0.12, z - 2.16, x + 2.7, y + 0.68, z + 2.16, painted(PAGE), { faces: 'zZ' });
      stack.push({ x, y: y + 0.8, z });
    }
    sc.gold('stacks', stack[10].x, stack[10].y + 2, stack[10].z);

    // ---- the globe on its brass stand
    const gy = bed(GLOBE.x, GLOBE.z), cy = gy + GLOBE.up;
    m.cyl(GLOBE.x, gy - 1, GLOBE.z, 4.6, gy + 1.2, 3.4, 12, painted(DARK, true));
    m.cyl(GLOBE.x, gy + 1.2, GLOBE.z, 0.9, cy - GLOBE.r - 0.2, 0.7, 10, painted(BRASS, true));
    limb(m, Array.from({ length: 25 }, (_, i) => { const a = -Math.PI / 2 + i / 24 * Math.PI; return [GLOBE.x + Math.cos(a) * (GLOBE.r + 0.75), cy + Math.sin(a) * (GLOBE.r + 0.75), GLOBE.z]; }), 0.28, 0.28, 6, painted(BRASS));
    const globe = sc.herd(globeShape(), 1, { name: 'globe' });
    sc.gold('globe', GLOBE.x, cy + GLOBE.r + 2.4, GLOBE.z);
    sc.light(GLOBE.x, cy + 9, GLOBE.z - 9, 0x9fe8ff, 30, 0.9);

    // ---- the front desk, its green lamp, and who sits behind it
    const dy = bed(DESK.x, DESK.z);
    m.box(DESK.x - 5, dy - 0.5, DESK.z - 2.6, DESK.x + 5, dy + 2.0, DESK.z - 1.2, painted(WOOD, true));
    m.box(DESK.x - 5.4, dy + 2.0, DESK.z - 2.9, DESK.x + 5.4, dy + 2.35, DESK.z - 0.9, painted(DARK, true));
    m.cyl(DESK.x + 3.6, dy + 2.35, DESK.z - 1.9, 0.14, dy + 3.6, 0.14, 8, painted(BRASS));
    blob(m, DESK.x + 3.6, dy + 3.75, DESK.z - 1.9, 1.1, 0.42, 0.6, glowing(0x6fe0a0), 12, 6);
    sc.halo(DESK.x + 3.6, dy + 3.6, DESK.z - 1.9, 1.6, 0x9fffc0, 0.55); sc.light(DESK.x + 2, dy + 5, DESK.z - 4, 0xbfffd0, 16, 1.0);
    for (let i = 0; i < 6; i++) m.box(DESK.x - 4.2 + (i % 2) * 0.12, dy + 2.35 + i * 0.3, DESK.z - 2.4, DESK.x - 2.6 + (i % 2) * 0.12, dy + 2.62 + i * 0.3, DESK.z - 1.4, painted(COVERS[(i * 5) % COVERS.length]));
    // a rubber stamp you could not lift
    m.box(DESK.x - 0.8, dy + 2.35, DESK.z - 2.3, DESK.x + 0.4, dy + 2.8, DESK.z - 1.5, painted(0x23202a)); m.cyl(DESK.x - 0.2, dy + 2.8, DESK.z - 1.9, 0.22, dy + 3.5, 0.3, 8, painted(0xb0342c));
    sc.gold('desk', DESK.x - 3.4, dy + 1.6, DESK.z + 2.4);
    const keeper = sc.herd(librarianShape(), 1, { name: 'librarian' });
    k.talk({ p: [DESK.x, dy + 3, DESK.z - 4], name: 'Marginalia', r: 5, lines: [
      'Shhh. Yes, hello. Quietly.',
      'Everything is overdue. All of it. I have stopped sending reminders.',
      'The books got restless when the water came in. Now they shoal. It plays havoc with the filing.',
      'There is a golden doughnut at the top of the big stack. Nobody has returned it.',
      'If you must hurry, hurry somewhere else.',
    ] });

    // ---- lamps down the carpet, and the wildlife
    for (const z of [-34, -14, 2, 34, 48]) for (const x of [-5.4, 5.4]) {
      const y = bed(x, z);
      m.cyl(x, y - 0.3, z, 0.16, y + 3.6, 0.12, 6, painted(BRASS, true)); blob(m, x, y + 4, z, 0.5, 0.6, 0.5, glowing(0xffd27a, SHINE.PULSE), 8, 5); sc.halo(x, y + 4, z, 1.3, 0xffd27a, 0.5);
    }
    sc.light(0, bed(0, -36) + 7, -36, 0xffd27a, 22, 1.1); sc.light(0, bed(0, 36) + 8, 36, 0xffc880, 26, 1.0); sc.light(-22, bed(-22, 16) + 12, 16, 0xc890ff, 26, 0.8);
    const shoals = [
      school(rand, 9, AT.x, bed(0, 8) + 15, AT.z + 8, { r: [9, 17], tall: 5, w: [0.14, 0.22], tints: COVERS, scale: [0.9, 1.5] }),
      school(rand, 8, AT.x - 20, bed(-20, 34) + 16, AT.z + 34, { r: [5, 10], tall: 4, w: [0.22, 0.34], tints: COVERS, scale: [0.7, 1.2], way: -1 }),
      school(rand, 7, AT.x + 22, bed(22, -14) + 13, AT.z - 14, { r: [4, 9], tall: 3, w: [0.2, 0.3], tints: COVERS, scale: [0.7, 1.1] }),
    ].flat();
    const books = sc.herd(bookShape(), shoals.length, { name: 'swimming-books', wing: 0.04 });
    for (const [x, z] of [[-26, -18], [27, 4], [-12, 50], [18, 46]]) sc.bubbles(x, bed(x, z) + 0.5, z, { n: 8, span: 32, speed: 2.2 });
    sc.plankton(110, 66, 1.5, 34, [0xffe0a0, 0xc890ff, 0xfff6e0]);

    // ---- keep it down
    let quiet = 0;
    k.onStep((dt, c) => {
      const sk = c.sk, p = sk.p; quiet = Math.max(0, quiet - dt);
      if (quiet > 0 || !sk.foot?.swim) return;
      const dx = p[0] - AT.x - DESK.x, dz = p[2] - AT.z - DESK.z, d = Math.hypot(dx, dz) || 1;
      if (d > SHUSH.r || p[1] > dy + 14 || Math.hypot(sk.v[0], sk.v[1], sk.v[2]) < SHUSH.speed) return;
      sk.v[0] += dx / d * 9; sk.v[2] += dz / d * 9; quiet = 5; c.sound?.('gust'); c.toast?.('SHHHHH!', 'wave'); c.kick?.(0.2);
    });
    sc.onLife((dt, t, c) => {
      globe.set(0, AT.x + GLOBE.x, cy, AT.z + GLOBE.z, t * 0.16); globe.flush(1);
      // behind the desk, turning to look at whoever comes up the carpet, but only so far
      const to = face({ x: AT.x, z: AT.z }, c, DESK.x, DESK.z) - Math.PI, yaw = Math.PI + clamp(Math.atan2(Math.sin(to), Math.cos(to)), -1.1, 1.1);
      keeper.set(0, AT.x + DESK.x, dy + 0.5 + Math.sin(t * 0.8) * 0.2, AT.z + DESK.z + 0.6, yaw, { scale: 1.3, rate: 1.1, amp: 0.5 }); keeper.flush(1);
      books.flush(swimSchool(books, 0, shoals, t, c));
    });
    shelter(k, k.r);
    sc.finish();
  },
});

// ------------------------------------------------------------------------------------------------ trouble
const PAGES = 110;
defineChaos({
  id: 'pages', title: 'Paper storm', sub: 'Somebody opened the returns bin', secs: 20, where: ['library', 'city'], button: 'Lose the paperwork',
  update(c, dt) {
    const e = c.e, p = c.p;
    if (!e.list) {
      e.wet = p[1] < -8; e.spin = 0; e.gust = 0;
      e.list = Array.from({ length: PAGES }, () => ({ a: c.rand() * TAU, r: 2.5 + c.rand() * 15, h: c.rand() * 9, w: 0.7 + c.rand() * 1.1, tip: c.rand() * TAU, s: 0.8 + c.rand() * 0.7, x: p[0], y: p[1], z: p[2] }));
      c.toast('Paper storm!', 'wave'); c.sound('gust');
    }
    const herd = e.wet ? troubleHerd(c, 'pages', pageShape, PAGES) : c.herd('pages', pageShape, PAGES);
    const rise = Math.min(1, e.t / 3), fall = Math.max(0, (e.t - (e.secs - 4)) / 4);
    if ((e.gust -= dt) <= 0 && !fall) { e.gust = 3.5 + c.rand() * 2; c.sound('gust'); c.shake(0.15); }
    let n = 0;
    for (const q of e.list) {
      q.a += dt * q.w * (e.wet ? 0.45 : 1); q.tip += dt * (2 + q.w * 3) * (e.wet ? 0.35 : 1) * (1 - fall);
      const x = p[0] + Math.cos(q.a) * q.r, z = p[2] + Math.sin(q.a) * q.r, y = p[1] + (0.2 + q.h * rise * (1 - fall) + Math.sin(q.tip * 0.4) * 0.6);
      const k = Math.min(1, dt * 3); q.x += (x - q.x) * k; q.y += (y - q.y) * k; q.z += (z - q.z) * k;
      herd.set(n++, q.x, q.y, q.z, q.a, { scale: q.s * Math.min(1, e.t * 1.5) * (1 - Math.max(0, fall - 0.6) * 2.5), pitch: Math.sin(q.tip) * 1.3, roll: Math.cos(q.tip * 0.8) * 1.3 });
    }
    herd.flush(n);
  },
});
