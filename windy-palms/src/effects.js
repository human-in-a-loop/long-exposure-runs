// Turns simulation events into sparks, dust, splashes and confetti.
import { SURF } from './world/materials.js';

export class Effects {
  constructor(particles) { this.p = particles; this.t = 0; }
  event(e, v) {
    const b = this.p, p = v.p;
    if (e.type === 'land' && !e.onGrind && e.speed > 2) b.burst(v.surf === SURF.SAND ? 'sand' : 'dust', p, [v.v[0] * 0.25, 0.2, v.v[2] * 0.25], Math.min(16, 3 + e.speed * 1.4), { spread: 1.6, up: 0.7 });
    else if (e.type === 'pop') b.burst('dust', p, [0, 0.1, 0], 3, { spread: 0.6, up: 0.3, size: 0.7 });
    else if (e.type === 'bail') { b.burst('dust', p, [v.v[0] * 0.3, 0.6, v.v[2] * 0.3], 14, { spread: 2.4, up: 1.6 }); b.burst('star', [p[0], p[1] + 0.8, p[2]], [0, 1.5, 0], 7, { spread: 2.2, up: 1.6 }); if (e.impact > 9) b.burst('chip', p, [0, 2, 0], 9, { spread: 2.5, up: 2.5 }); }
    else if (e.type === 'splash') { b.burst('splash', p, [v.v[0] * 0.15, 3.2, v.v[2] * 0.15], 46, { spread: 2.8, up: 4.2, size: 1.5 }); b.burst('smoke', p, [0, 1, 0], 8, { spread: 1.6, color: 0xe8f6fc }); }
    else if (e.type === 'grindOn' && e.surf === SURF.METAL) b.burst('spark', p, [v.v[0] * 0.4, 0.8, v.v[2] * 0.4], 12, { spread: 1.5, up: 1.6 });
    else if (e.type === 'curb' && e.speed > 5) b.burst('dust', p, [0, 0.2, 0], 3, { spread: 0.6 }); else if (e.type === 'gap') this.party(v);
  }
  party(v) { this.p.burst('confetti', [v.p[0], v.p[1] + 1.4, v.p[2]], [v.v[0] * 0.7, 2.6, v.v[2] * 0.7], 44, { spread: 2.6, up: 2.8 }); }
  update(dt, v) {
    if (!dt) return; this.t += dt; if (this.t < 0.03) return; const n = Math.round(this.t / 0.03); this.t = 0; const p = v.p, b = this.p;
    if (v.mode === 'grind') { if (v.surf === SURF.METAL || v.grindKind === 'coping') b.burst('spark', p, [v.v[0] * 0.35, 0.5, v.v[2] * 0.35], n, { spread: 1.1, up: 1.3 }); else b.burst('dust', p, [0, 0.1, 0], n, { spread: 0.5, size: 0.6 }); }
    else if (v.mode === 'ground' && v.speed > 2) { if (v.slide) b.burst('smoke', p, [v.v[0] * 0.2, 0.3, v.v[2] * 0.2], n, { spread: 0.7 }); else if (v.surf === SURF.SAND) b.burst('sand', p, [0, 0.8, 0], n, { spread: 0.8 }); else if (v.surf === SURF.GRASS || v.surf === SURF.ROCK) { if (Math.random() < 0.5) b.burst('dust', p, [0, 0.3, 0], n, { spread: 0.7 }); } }
  }
}
