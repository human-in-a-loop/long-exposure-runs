// Shared by the troubles in this folder: where the ground is (decks high in the sky count), who may be knocked about and
// how, and a few shapes. Not a trouble itself, so index.js has nothing to import from here.
export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
const _h = {};

/** The top of whatever is at (x, z), looking down from a little above the player. Water counts. null where there is nothing. */
export function floorAt(c, x, z, up = 14, far = 130) {
  const from = c.p[1] + up, hit = c.world.raycast(x, from, z, 0, -1, 0, far, _h), wy = c.world.waterAt(x, z);
  const y = Math.max(hit ? _h.y : -Infinity, wy <= from ? wy : -Infinity);
  return y > -Infinity ? y : null;
}
/** Is it water on top at (x, z)? */
export function wetAt(c, x, z, up = 14) {
  const w = c.world.waterAt(x, z); if (!(w > -Infinity)) return false;
  return !c.world.raycast(x, c.p[1] + up, z, 0, -1, 0, 130, _h) || _h.y < w - 0.02;
}
/** May they be knocked over? Not while already bailing, high up, protected, swimming or sitting in a vehicle. */
export const fair = (sk) => sk.mode !== 'bail' && !sk.high && !(sk.guard > 0) && !sk.foot?.swim && !sk.foot?.horse;
/** Knock them flying, away from (x, z). */
export function slam(sk, x, z, out, up, why, impact = 12) {
  const dx = sk.p[0] - x, dz = sk.p[2] - z, d = Math.hypot(dx, dz) || 1;
  sk.v[0] = dx / d * out; sk.v[1] = up; sk.v[2] = dz / d * out; sk._bail(why, impact);
}
/** A hop, on the board or on foot. Leaves grinds and vehicles alone. */
export function hop(sk, vy) {
  if (sk.mode === 'bail' || sk.foot?.horse || sk.foot?.swim) return false;
  if (sk.foot) { sk.v[1] = vy; sk.foot.air = 1e-3; sk.foot.jumped = true; sk.foot.peak = sk.p[1]; return true; }
  if (sk.mode === 'ground') { sk._launch(false); sk.v[1] = vy; return true; }
  if (sk.mode === 'air') { sk.v[1] = Math.max(sk.v[1], vy); return true; }
  return false;
}
/** A spot somewhere ahead of the camera: between d0 and d1 away, within `spread` radians of straight on. */
export function ahead(c, d0, d1, spread = 1.6) {
  const a = c.heading + (c.rand() - 0.5) * spread, d = d0 + c.rand() * (d1 - d0);
  return [c.p[0] + Math.sin(a) * d, c.p[2] + Math.cos(a) * d, a];
}
/** How far (x, z) is from the player, flat. */
export const off = (c, x, z) => Math.hypot(c.p[0] - x, c.p[2] - z);
