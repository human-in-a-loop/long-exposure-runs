// The game's side of the add-on places: what their pads, locals and golden donuts do to the game, and drawing what moves.
import { Herd, Shape, PART } from './herd.js';
import { G } from '../render/globals.js';

/** A ring doughnut with a gold glaze, a metre across. */
function donut() {
  const s = new Shape({ gloss: 0.9, part: PART.SPIN }), R = 0.42, r = 0.18, n = 14, m = 8;
  const P = (i, j) => { const a = i / n * Math.PI * 2, b = j / m * Math.PI * 2, k = R + Math.cos(b) * r; return [Math.cos(a) * k, Math.sin(b) * r, Math.sin(a) * k]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) s.with({ c: j >= 1 && j <= 3 ? 0xffd23f : 0xd79a56 }, () => s.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)));
  return s;
}

export class PackView {
  constructor(game) {
    this.g = game; this.t = 0; this.donuts = new Herd(donut(), 24, { name: 'donut' }); game.r.scene?.add(this.donuts.mesh);
    const g = game;
    /** What a place's pads and people can do to the game, from inside a physics step. */
    this.hooks = {
      get sk() { return g.sk; },
      get records() { return g.records; },
      toast: (text, icon) => g.ui.event({ type: 'note', text, icon }),
      sound: (type, o = {}) => g.audio.event({ type, ...o }, g.view),
      kick: (k) => g.cam.kick(k),
      say: (who, text) => g.ui.event({ type: 'talk', who, text }),
      found: (id, p) => {
        (g.records.secrets ||= {})[id] = 1; const n = Object.keys(g.records.secrets).length;
        g.ui.event({ type: 'secret', n }); g.audio.event({ type: 'gap', name: 'Golden donut', pts: 500 }, g.view); g.fx.party?.(g.view); g.save();
      },
    };
    this.frame = { eye: null, p: null, sk: null, night: 0, game: g };
    // what the add-on troubles get from the game: crowds to draw with, words, noises, a shake of the picture
    this.herds = new Map();
    if (g.chaos) g.chaos.ctx = {
      scene: g.r.scene,
      herd: (key, make, max, opts) => { let h = this.herds.get(key); if (!h) { h = new Herd(make(), max, { name: key.replace(':', '-'), ...opts }); g.r.scene?.add(h.mesh); this.herds.set(key, h); } return h; },
      add: (o) => { g.r.scene?.add(o); return o; },
      cleared: (id) => { for (const [k, h] of this.herds) if (k.startsWith(`${id}:`)) h.flush(0); },
      toast: this.hooks.toast, sound: this.hooks.sound, shake: this.hooks.kick, say: this.hooks.say,
      get fx() { return g.fx; }, get game() { return g; }, get night() { return G.uNight.value; },
    };
  }
  draw(live, dt, v) {
    const g = this.g; this.t += live; const c = this.frame; c.eye = g.r.camera.position; c.p = v.p; c.sk = g.sk; c.night = G.uNight.value; c.live = live;
    g.places.frame(live, this.t, c);
    let n = 0; const found = g.records.secrets || {};
    for (const s of g.places.secrets()) {
      if (found[s.id] || n >= this.donuts.max) continue;
      this.donuts.set(n++, s.p[0], s.p[1] + Math.sin(this.t * 2.4 + n) * 0.14, s.p[2], 0, { rate: 2.2, phase: n, scale: 1.15 });
    }
    this.donuts.flush(n);
  }
}
