// Small helpers for building the interface. Text always goes in as text; only the fixed drawings below are markup.
export function h(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k === 'class') n.className = v; else if (k === 'svg') n.innerHTML = v; else if (k === 'on') for (const e in v) n.addEventListener(e, v[e]); else if (k === 'style') n.style.cssText = v; else n.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c);
  return n;
}
/** Write text only when it changed. */
export const text = (n, s) => { if (n._t !== s) { n._t = s; n.textContent = s; } };
export const num = (n) => Math.round(n).toLocaleString('en-US');
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Run a short animation on transform and opacity; with reduced motion only the fades are kept. */
export function play(n, frames, ms, opts = {}) {
  if (!n.animate) return null; if (calm()) frames = frames.map(({ opacity = 1 }) => ({ opacity }));
  return n.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'both', ...opts });
}
/**
 * A tap that also works while another finger is holding the stick (phones send no click then). hold: called after a long press.
 */
export function onTap(n, fn, hold) {
  let id = null, timer = 0, done = 0;
  n.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; n.classList.add('down'); if (hold) timer = setTimeout(() => { timer = 0; id = -1; n.classList.remove('down'); done = performance.now(); hold(); }, 480); });
  const stop = () => { clearTimeout(timer); n.classList.remove('down'); id = null; };
  n.addEventListener('pointerup', (e) => { const mine = id === e.pointerId; if (id === -1) done = performance.now(); stop(); if (mine) { done = performance.now(); fn(e); } });
  n.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); }); n.addEventListener('pointercancel', stop); n.addEventListener('pointerleave', stop); n.addEventListener('click', (e) => { if (performance.now() - done > 600) fn(e); });
}

const svg = (body, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" ${extra}>${body}</svg>`;
export const ICON = {
  pause: svg('<path d="M8 5v14M16 5v14" stroke-width="4"/>'),
  play: svg('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>'),
  flag: svg('<path d="M6 21V4M6 4.5c4-2.4 7 2 12.5 0v8.500c-5.500 2-8.500-2.400-12.500 0" />'),
  back: svg('<path d="M9 6L4.500 10.500 9 15M5 10.500h9a5 5 0 0 1 0 10h-3"/>'),
  walk: svg('<circle cx="13" cy="4.300" r="2.200" fill="currentColor"/><path d="M12.500 8.800l-1.600 5.400 3.100 2.600.6 4.400M10.900 14.200l-1.300 3.300-3.200 3.300M12.500 8.800l3 3.200 3.200.4M12.300 9l-3.900 2-.9 3.400"/>'),
  board: svg('<path d="M1.800 6.200c1 2.900 2.600 4 5 4h10.400c2.400 0 4-1.100 5-4" stroke-width="3.200"/><path d="M7 11v2.500M17 11v2.500"/><circle cx="7" cy="16.200" r="2.300"/><circle cx="17" cy="16.200" r="2.300"/>'),
  horse: svg('<path d="M7.500 21c.300-4.500 1.200-6.500 3-8.300-1.500.300-3 1.400-4 2.500l-3.300-2.400c1.200-3.600 3.400-6.200 7-7.400l1-2.400 2 2c4.500.800 7.300 4.300 7.300 9.300 0 2.600-.500 4.700-1.200 6.700"/><path d="M10.500 8.700h.01" stroke-width="3"/><path d="M14 8.500c1.800 1.600 2.500 3.800 2.300 6.500"/>'),
  boat: svg('<path d="M2.500 13h19l-3 5.500h-13z"/><path d="M7 13l2-5h5l3 5M9 8V5"/><path d="M3 21.500c2 0 2-1 4.500-1s2.500 1 4.500 1 2-1 4.500-1 2.500 1 4.500 1"/>'),
  squid: svg('<path d="M12 2c3.500 2.500 5 5.500 5 9H7c0-3.500 1.500-6.500 5-9z"/><path d="M8 11c0 4-2 6-4 7M10.500 11c0 5-.500 8-1.500 11M13.500 11c0 5 .500 8 1.500 11M16 11c0 4 2 6 4 7"/><path d="M10 8h.010M14 8h.010" stroke-width="3"/>'),
  spear: svg('<path d="M3.500 20.500l3-3M5 15.500l3.500 3.500M7.500 16.500L18 6"/><path d="M14.500 5L20.500 3.500 19 9.500z"/>'),
  rod: svg('<path d="M3.500 20.500L19 3.500"/><path d="M19 3.500c1.500 4 1.500 8 0 11.500a2 2 0 1 1-3-1.500"/><circle cx="8" cy="17.500" r="2.200"/>'),
  car: svg('<path d="M2.500 15.500v-3l3-1.300 2.500-3.700h6l3.500 3.700 4 1v3.300H19M15 15.500H9M5 15.500H2.500"/><circle cx="7" cy="16.500" r="2.200"/><circle cx="17" cy="16.500" r="2.200"/>'),
  heli: svg('<path d="M4 4h14M11 4v3.500"/><path d="M11 7.500c4 0 6.500 2.300 6.500 5s-2 3.500-5 3.500H10c-2 0-3-1.500-3.500-3.500L2 11.500V8.500l1.500 1.500H8c.500-1.500 1.500-2.500 3-2.500z"/><path d="M12.500 8v4h5M9.500 16l-1 3.500M14 16l1 3.500M6 19.500h12"/>'),
  glider: svg('<path d="M2 9l10-5 10 5-10 2z"/><path d="M12 4v13M8 20l4-9 4 9zM8 20h8"/>'),
  beluga: svg('<path d="M2.5 13c0-4.5 3.500-7 8-7 5 0 8 3 9 5.500l2.500-2.500v8L19.500 14.500c-2 3-5 4.500-9 4.500-5 0-8-2.500-8-6z"/><circle cx="7" cy="11.500" r="1.100" fill="currentColor"/><path d="M4.500 15c1.500 1 3 1 4.500 0"/>'),
  train: svg('<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14M8.500 21L10 17M15.500 21L14 17"/><circle cx="8.500" cy="13.500" r="1" fill="currentColor"/><circle cx="15.500" cy="13.500" r="1" fill="currentColor"/>'),
  chute: svg('<path d="M3 10c0-4 4-7 9-7s9 3 9 7c-2-1.500-4-1.500-6 0-2-1.500-4-1.500-6 0-2-1.500-4-1.500-6 0z"/><path d="M3 10l9 11 9-11M9 10l3 11 3-11"/>'),
  cut: svg('<path d="M3 10c0-4 4-7 9-7s9 3 9 7c-2-1.500-4-1.500-6 0-2-1.500-4-1.500-6 0-2-1.500-4-1.500-6 0z"/><path d="M8.500 14l7 7M15.500 14l-7 7"/>'),
  down: svg('<path d="M12 4v13M5.5 11l6.5 6.5 6.500-6.500" stroke-width="3.200"/><path d="M4.500 21h15"/>'),
  up: svg('<path d="M12 20V7M5.500 13L12 6.500l6.500 6.500" stroke-width="3.200"/><path d="M4.500 3h15"/>'),
  surf: svg('<path d="M16.500 2.500c2.500 4.500 0 10.500-7.500 15.500-2-1-3-2-3.500-3.500C8 7 12 3.500 16.500 2.500z"/><path d="M13.500 7L9 14M3 21c2 0 2-1.200 4.500-1.200S10 21 12 21s2-1.200 4.500-1.200S19 21 21 21"/>'),
  wave: svg('<path d="M2.500 16c1.600 0 1.600-1.300 3.200-1.300S7.300 16 8.900 16s1.600-1.300 3.100-1.300S13.600 16 15.200 16s1.600-1.300 3.200-1.300S20 16 21.500 16M2.500 20.500c1.600 0 1.600-1.300 3.200-1.300s1.600 1.300 3.200 1.300 1.600-1.300 3.100-1.300 1.600 1.300 3.200 1.300 1.600-1.300 3.200-1.300 1.600 1.300 3.100 1.300"/><circle cx="17.500" cy="7.500" r="2.200" fill="currentColor"/><path d="M4.500 11.500l5.500-4 4.500 3.500"/>'),
  paw: svg('<circle cx="7" cy="9" r="2"/><circle cx="12" cy="6.500" r="2"/><circle cx="17" cy="9" r="2"/><path d="M12 11.500c-3 0-5.500 3-5.500 5.300 0 1.700 1.500 2.200 2.800 1.700 1.800-.700 3.600-.700 5.400 0 1.300.500 2.800 0 2.800-1.700 0-2.300-2.500-5.300-5.500-5.300z"/>'),
  talk: svg('<path d="M4 5h16v11h-9l-4.500 4v-4H4z"/>'),
  ramp: svg('<path d="M3 19h18V7C18 14 12 18 3 19z" fill="currentColor" stroke-width="2"/>'),
  replay: svg('<path d="M4 12a8 8 0 1 0 2.600-5.900"/><path d="M3.500 3.500v5h5"/><path d="M10.500 9.200v5.600l4.600-2.800z" fill="currentColor" stroke-width="1.500"/>'),
  map: svg('<path d="M12 21c4.500-5 6.500-8.200 6.500-11a6.500 6.500 0 1 0-13 0c0 2.800 2 6 6.500 11z"/><circle cx="12" cy="10" r="1.800" fill="currentColor"/>'),
  dare: svg('<path d="M12 3.500l2.500 5.600 6 .7-4.500 4.100 1.300 6-5.300-3.100-5.300 3.100 1.300-6-4.500-4.100 6-.7z"/>'),
  trick: svg('<path d="M12 20V6M6.500 10.500L12 4.500l5.500 6"/><path d="M4 20h16"/>'),
  skater: svg('<circle cx="13" cy="5" r="2.200" fill="currentColor"/><path d="M12.500 9.500l-3 3.500 3.500 2.500-1.500 3.500M12.500 9.500l3.500 2.500 3-1M4 19.500h15"/><path d="M7 22h.01M16 22h.01" stroke-width="3"/>'),
  gear: svg('<path d="M4 7h9M18.500 7H20M4 17h2M11.500 17H20"/><circle cx="15.700" cy="7" r="2.700"/><circle cx="8.700" cy="17" r="2.700"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  check: svg('<path d="M5 12.500l4.500 4.500L19 7"/>', 'class="tick"'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'), minus: svg('<path d="M5 12h14"/>'),
  cam: svg('<rect x="3.500" y="7" width="12" height="10.500" rx="2"/><path d="M15.500 11l5-2.500v7.500l-5-2.500"/>'),
  slow: svg('<path d="M3 17.500h15M5 17.500a5.500 5.500 0 0 1 11 0M16.500 16c1.500-2.500.500-6 2.500-6.500 2-.300 2.500 3-.5 5"/>'),
  next: svg('<path d="M5 6v12l8.500-6zM18 6v12" fill="currentColor"/>'),
  full: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
};

/** The logo: a windblown palm in front of a skate-wheel sun, and two leaning lines of type. */
export const LOGO = (() => {
  const leaf = (a, l, w = 1) => { const c = Math.cos(a), s = Math.sin(a), p = (x, y) => `${(196 + x * c - y * s).toFixed(1)} ${(64 + x * s + y * c).toFixed(1)}`; return `M196 64C${p(l * 0.25, -20 * w)} ${p(l * 0.7, -20 * w)} ${p(l, 7)}C${p(l * 0.66, -3 * w)} ${p(l * 0.3, 0)} 196 64z`; };
  const balls = Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4 + 0.3; return `<circle cx="${(260 + Math.cos(a) * 24).toFixed(1)}" cy="${(100 + Math.sin(a) * 24).toFixed(1)}" r="5.500"/>`; }).join('');
  const line = (t, y, fill, back, len) => ['stroke="#26222e" stroke-width="22" stroke-linejoin="round" transform="translate(5 7)"', `fill="${back}" stroke="${back}" stroke-width="5" transform="translate(5 6)"`, `fill="${fill}" stroke="#26222e" stroke-width="3"`].map((s) => `<text x="260" y="${y}" text-anchor="middle" textLength="${len}" lengthAdjust="spacingAndGlyphs" ${s}>${t}</text>`).join('');
  return `<svg viewBox="0 0 520 330" role="img" aria-label="Windy Palms"><defs><clipPath id="wpsun"><circle cx="260" cy="100" r="92"/></clipPath></defs>
<g clip-path="url(#wpsun)"><rect x="160" y="0" width="200" height="200" fill="#f2ac2e"/><rect x="160" y="96" width="200" height="110" fill="#ee8468"/><rect x="160" y="126" width="200" height="80" fill="#ff4f8b"/><path d="M160 92h200v7H160zM160 122h200v8H160z" fill="#26222e"/></g>
<circle cx="260" cy="100" r="92" fill="none" stroke="#26222e" stroke-width="7"/><circle cx="260" cy="100" r="37" fill="#f6f1e6" stroke="#26222e" stroke-width="6"/><g fill="#26222e">${balls}</g><circle cx="260" cy="100" r="11" fill="#25c0b7" stroke="#26222e" stroke-width="5"/>
<g stroke="#26222e" stroke-width="6" stroke-linejoin="round" paint-order="stroke"><path d="M150 214C152 160 166 104 190 60l13 6C184 112 176 162 178 214z" fill="#92765a"/><g fill="#25c0b7"><path d="${leaf(-0.75, 84)}"/><path d="${leaf(-0.28, 112)}"/><path d="${leaf(0.18, 118)}"/><path d="${leaf(0.68, 92)}"/><path d="${leaf(-2.6, 40, 0.7)}"/><path d="${leaf(-1.45, 54, 0.8)}"/></g></g>
<g font-family="Bungee, 'Arial Black', sans-serif" font-size="104" transform="translate(28 0) skewX(-7)">${line('WINDY', 222, '#f6f1e6', '#25c0b7', 392)}${line('PALMS', 314, '#f2ac2e', '#ff4f8b', 420)}</g>
<g stroke="#f6f1e6" stroke-width="7" stroke-linecap="round" fill="none"><path d="M14 156h44M2 176h34" /><path d="M478 232h36M490 252h26"/></g></svg>`;
})();
/** A slider that follows a finger put down anywhere on it: iPhones only let you drag the knob itself. */
export function slide(n) {
  let id = null; const at = (e) => { if (e.pointerId !== id) return; const r = n.getBoundingClientRect(), k = Math.min(1, Math.max(0, (e.clientX - r.left - 14) / (r.width - 28))), was = n.value; n.value = Number(n.min) + k * (n.max - n.min); if (n.value !== was) n.dispatchEvent(new Event('input')); };      // 14: half the knob
  n.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { id = e.pointerId; at(e); } }); n.addEventListener('pointermove', at); for (const t of ['pointerup', 'pointercancel']) n.addEventListener(t, (e) => { if (e.pointerId === id) id = null; }); return n;
}
