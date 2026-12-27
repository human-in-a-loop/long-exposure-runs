// Drawing and parking for the add-on vehicles. A vehicle that wants to look after its own drawing gives view();
// otherwise its model is drawn like the built-in ones: paint slots 1 and 2, spinning parts and all (life/rides.js).
import { make } from '../life/rides.js';
import { SHADOW } from '../life/decals.js';
import { RIDEKIT } from './registry.js';

/** Where they wait: the same form as rides.js RIDES. */
export const packSpots = () => Object.values(RIDEKIT).flatMap((K) => (K.spots || []).map((s, i) => ({ id: s.id || `${K.kind}${i}`, name: s.name || K.name, kind: K.kind, at: s.at, c1: s.c1 ?? 0xe8453c, c2: s.c2 ?? 0xf6ecd6, gone: s.gone })));

function batchView(K, max) {
  const B = make(K.model(), `pack-${K.kind}`, max, K.crease || 45), far = K.far || 700;
  return {
    mesh: B.mesh,
    draw(list, eye, seen, shadow, world) {
      let n = 0; for (const h of list) {
        if (h.kind !== K.kind || h.x === undefined || h.gone || n >= max) continue;
        const d = Math.hypot(h.x - eye.x, h.z - eye.z), fade = Math.min(1, Math.max(0, (far - d) / 14)); if (fade <= 0 || !seen(h.x, h.z, 6)) continue;
        const D = B.data, i = n * 4; D.iPos[i] = h.x; D.iPos[i + 1] = h.y + (K.lift || 0); D.iPos[i + 2] = h.z; D.iPos[i + 3] = fade; for (let a = 0; a < 4; a++) D.iTurn[i + a] = h.q[a];
        D.iSpin[i] = h.roll; D.iSpin[i + 1] = h.turn; D.iSpin[i + 2] = h.turn2 ?? h.turn; D.iSpin[i + 3] = h.heave || 0; D.iGlow[n * 2] = h.brake || 0; D.iGlow[n * 2 + 1] = h.hum || 0;
        dye(D.iC1, i, h.c1); dye(D.iC2, i, h.c2);
        if (K.shadow && d < 200 && world.raycast(h.x, h.y + 0.8, h.z, 0, -1, 0, 80, _h) && _h.ny > 0.86) { const up = Math.max(0, h.y - _h.y), s = fade * Math.min(1, Math.max(0, 1.15 - up / 60)); if (s > 0.02) shadow(h.x, _h.y + 0.02, h.z, h.dir, K.shadow[0] * s, K.shadow[1] * s, 1.2 + up, SHADOW); }
        n++;
      }
      B.flush(n);
    },
  };
}
export function packViews(list) {
  return Object.values(RIDEKIT).map((K) => (K.view ? K.view(list) : batchView(K, Math.max(1, list.filter((h) => h.kind === K.kind).length))));
}
const dye = (a, i, c) => { a[i] = c >> 16 & 255; a[i + 1] = c >> 8 & 255; a[i + 2] = c & 255; a[i + 3] = 255; }, _h = {};
