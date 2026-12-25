// What two thumbs do, written down: "push 0-6; turn 0.5 2-3; flick U 1.6". Used by thumbs.mjs and seat.mjs. Times are in seconds.
//   left thumb   push a-b | brake a-b | turn x a-b (x from -1 left to 1 right) | stick x y a-b (y 1 is forward), together where they overlap
//   right thumb  pull a-b (crouch) | flick U t | flick DL>UR t (from, to) | grab L a-b | rest a-b (just lies there) | look dx dy a-b (drags, in pixels)
//   any finger   tap x y t (x and y as a share of the screen)
const V = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0], UL: [-0.71, -0.71], UR: [0.71, -0.71], DL: [-0.71, 0.71], DR: [0.71, 0.71] }, LEFT = ['push', 'turn', 'brake', 'stick'], span = (s) => s.split('-').map(Number);

/** @returns [seconds, finger, 'down' | 'move' | 'up', dx, dy, absolute] in order; dx and dy from where that thumb rests unless absolute */
export function moves(text, [W, H]) {
  const ev = [], plan = text.split(';').map((s) => s.trim().split(/\s+/)).filter((p) => p[0]), glide = (f, a, b, from, to, n = 6) => { for (let k = 1; k <= n; k++) ev.push([a + (b - a) * k / n, f, 'move', from[0] + (to[0] - from[0]) * k / n, from[1] + (to[1] - from[1]) * k / n]); };
  const left = plan.filter((p) => LEFT.includes(p[0])), cuts = [...new Set(left.flatMap((p) => span(p.at(-1))))].sort((a, b) => a - b); let on = false;
  for (const t of cuts) {          // the left thumb does several jobs at once: work out where it rests in every stretch
    const now = left.filter((p) => { const [a, b] = span(p.at(-1)); return t >= a && t < b; }), is = (k) => now.some((p) => p[0] === k); if (!now.length) { if (on) ev.push([t, 1, 'up']); on = false; continue; }
    const s = now.find((p) => p[0] === 'stick'), y = s ? -Number(s[2]) * 56 : is('push') ? -48 : is('brake') ? 52 : 0, x = s ? Number(s[1]) * 56 : now.filter((p) => p[0] === 'turn').reduce((q, p) => q + Number(p[1]) * 56, 0); if (!on) ev.push([t, 1, 'down', 0, 0]); on = true; ev.push([t + 0.04, 1, 'move', x, y]);
  }
  for (const p of plan) {
    const at = p.at(-1), [a, b] = span(at);
    if (p[0] === 'pull') { ev.push([a, 2, 'down', 0, 0]); glide(2, a, a + 0.1, [0, 0], [0, 50]); ev.push([b, 2, 'up']); }
    else if (p[0] === 'flick') { const [load, dir] = p[1].includes('>') ? p[1].split('>') : ['D', p[1]], s = V[load].map((q) => q * 50), e = V[dir]; ev.push([a - 0.32, 2, 'down', 0, 0]); glide(2, a - 0.32, a - 0.2, [0, 0], s); glide(2, a, a + 0.08, s, [s[0] + e[0] * 95, s[1] + e[1] * 95]); ev.push([a + 0.1, 2, 'up']); }
    else if (p[0] === 'grab') { ev.push([a, 2, 'down', 0, 0]); glide(2, a, a + 0.09, [0, 0], V[p[1]].map((q) => q * 50)); ev.push([b, 2, 'up']); }
    else if (p[0] === 'rest') ev.push([a, 2, 'down', 0, 0], [b, 2, 'up']);
    else if (p[0] === 'look') { ev.push([a, 2, 'down', 0, 0]); glide(2, a, b, [0, 0], [Number(p[1]), Number(p[2])], Math.max(3, Math.round((b - a) * 30))); ev.push([b + 0.01, 2, 'up']); }
    else if (p[0] === 'tap') ev.push([a, 3, 'down', Number(p[1]) * W, Number(p[2]) * H, 1], [a + 0.08, 3, 'up']);
    else if (!LEFT.includes(p[0])) throw new Error(`no such move: ${p.join(' ')}`);
  }
  if (ev.some((e) => e.slice(0, 1).concat(e.slice(3, 5)).some((v) => v !== undefined && !Number.isFinite(v)))) throw new Error(`a number is missing in: ${text}`); return ev.sort((a, b) => a[0] - b[0]);
}
/** Where the two thumbs rest. safe: top, right, bottom, left insets of the phone */
export function homes([W, H], safe, swap) { const wide = W > H, y = H - safe[2] - 104, l = [safe[3] + (wide ? 118 : W * 0.24), y], r = [W - safe[1] - (wide ? 118 : W * 0.24), y]; return swap ? { 1: r, 2: l } : { 1: l, 2: r }; }
export const insets = ([W, H]) => (W > H ? [0, 59, 21, 59] : [59, 0, 34, 0]);
