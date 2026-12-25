// The flick book: little diagrams made from the same tables the game plays by.
import { BOOK, TRICKS, GRABS, GRINDS } from '../core/tricks.js';
import { h, num } from './dom.js';

const V = { C: [0, 0], N: [0, 0], U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0], UL: [-0.71, -0.71], UR: [0.71, -0.71], DL: [-0.71, 0.71], DR: [0.71, 0.71] };
/** Pull (dot) then flick (arrow). */
export function flickArt(load, dir) {
  const a = V[load].map((v) => 32 + v * 19), d = V[dir], L = load === 'N' ? 22 : 34, b = [a[0] + d[0] * L, a[1] + d[1] * L], w = [-d[1] * 6, d[0] * 6], n = [b[0] - d[0] * 8, b[1] - d[1] * 8], f = (x) => x.toFixed(1);
  return `<svg viewBox="-4 -4 72 72" aria-hidden="true"><circle class="rim" cx="32" cy="32" r="27"/><path class="pull" d="M32 32L${f(a[0])} ${f(a[1])}"/><circle class="from" cx="${f(a[0])}" cy="${f(a[1])}" r="6.500"/><path class="go" d="M${f(a[0])} ${f(a[1])}L${f(n[0])} ${f(n[1])}"/><path class="tip" d="M${f(b[0] + d[0] * 3)} ${f(b[1] + d[1] * 3)}L${f(n[0] + w[0])} ${f(n[1] + w[1])}L${f(n[0] - w[0])} ${f(n[1] - w[1])}z"/></svg>`;
}
/** Where the thumb rests. */
export function holdArt(dir) { const [x, y] = V[dir].map((v) => 32 + v * 18); return `<svg viewBox="-4 -4 72 72" aria-hidden="true"><circle class="rim" cx="32" cy="32" r="27"/><path class="pull" d="M32 32L${x.toFixed(1)} ${y.toFixed(1)}"/><circle class="rest" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10"/></svg>`; }

const card = (art, name, pts, tag) => h('li', { class: 'move' }, h('span', { class: 'art', svg: art }), h('b', {}, name), h('i', {}, `${num(pts)}${tag || ''}`));
export function flips() {
  const seen = new Set(), out = []; for (const load of ['D', 'DL', 'DR']) for (const dir of ['U', 'UL', 'UR', 'L', 'R']) { const id = BOOK[load][dir]; if (seen.has(id)) continue; seen.add(id); out.push(card(flickArt(load, dir), TRICKS[id].name, TRICKS[id].pts)); } return out;
}
const holds = (T) => { const seen = new Set(), out = []; for (const d of ['C', 'U', 'D', 'L', 'R', 'UL', 'UR', 'DL', 'DR']) { if (seen.has(T[d].name)) continue; seen.add(T[d].name); out.push(card(holdArt(d), T[d].name, T[d].pts)); } return out; };
export const grabs = () => holds(GRABS), grinds = () => holds(GRINDS);
