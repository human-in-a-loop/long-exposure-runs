// The pause menu: map, dares, tricks, skater, settings.
import { RIDEKIT, TROUBLES } from '../packs/registry.js';
import { PLACES, placeById } from '../packs/registry.js';
import { ZONES } from '../core/zones.js';
import { h, num, play, text, slide, ICON } from './dom.js';
import { drawMap, toMap, spread, ASPECT, drawChart, toChart, inCity, CHART_ASPECT, drawBed, drawWalk, toLong, LONG_ASPECT, RULER_Z } from './map.js';
import { REACHES, reachX, reachAt } from '../world/reaches.js';
import { WALK, CRATER } from '../world/farsea.js';
import { DIVES } from '../world/seafloor.js';
import { ISLES } from '../world/isle.js';
import { LANDS } from '../packs/lands.js';
import { flips, grabs, grinds } from './book.js';
import { KEY_HELP, PAD_HELP } from './keys.js';
import { LOOKS, TOPS } from '../skater/index.js';
import * as sound from '../audio/index.js';
import { canBuzz } from '../haptics.js';
import { NEWS, NEWS_AT } from '../news.js';

const TABS = [['map', 'Map'], ['dares', 'Dares'], ['tricks', 'Tricks'], ['skater', 'Skater'], ['settings', 'Settings']], GLYPH = { map: 'map', dares: 'dare', tricks: 'trick', skater: 'skater', settings: 'gear' };
const btn = (label, fn, cls = '', icon) => h('button', { type: 'button', class: `btn ${cls}`, on: { click: fn } }, icon && h('span', { class: 'ic', svg: ICON[icon] }), h('span', {}, label));
const ARROW = '<svg viewBox="0 0 24 24"><path d="M12 1l8 20-8-5-8 5z" fill="#ff4f8b" stroke="#26222e" stroke-width="2.500" stroke-linejoin="round"/></svg>';

/**
 * Which vehicle icons to draw, and which of those would pile up on a number or on each other. Positions are in percent of
 * the sheet. Returns [index, crowded] pairs; a second icon right on top of the first is left out altogether.
 */
function thin(at, pins, aspect) {
  const gap = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) / aspect), out = [], drawn = [], clear = [];
  at.forEach((p, k) => {
    if (drawn.some((q) => gap(p, q) < 3)) return;
    const crowd = pins.some((q) => gap(p, q) < 9) || clear.some((q) => gap(p, q) < 9);
    drawn.push(p); if (!crowd) clear.push(p); out.push([k, crowd]);
  });
  return out;
}

/**
 * On the chart of all the islands, a place with several spots shows only the first of them until you zoom in, so that the
 * names can be read. Marks on buried treasure always show.
 */
function headline(shown, at, aspect) {
  const kept = [], mark = (k) => shown[k][0].id.startsWith('treasure-');
  shown.forEach((s, k) => { if (mark(k) || !kept.some((j) => !mark(j) && Math.hypot(at[k][0] - at[j][0], (at[k][1] - at[j][1]) / aspect) < 8)) kept.push(k); });
  return kept;
}

export class Menu {
  constructor(ui) {
    this.ui = ui; this.tab = 'map'; this.isOpen = false; this.book = 'flips'; this.zoom = 1;
    this.tabs = Object.fromEntries(TABS.map(([id, name]) => [id, h('button', { type: 'button', role: 'tab', id: `tab-${id}`, 'aria-controls': 'panel', on: { click: () => { ui.sound('tap'); this.open(id); } } }, h('span', { class: 'ic', svg: ICON[GLYPH[id]] }), h('span', {}, name))]));
    this.root = h('div', { class: 'menu', role: 'dialog', 'aria-label': 'Game menu', hidden: true },
      h('nav', { class: 'side' }, btn('Skate on', () => ui.resume(), 'go', 'play'), h('div', { class: 'tabs', role: 'tablist' }, Object.values(this.tabs))), this.panel = h('section', { class: 'panel', id: 'panel', role: 'tabpanel', tabindex: '-1' }));
  }
  show(on) { if (on === this.isOpen) return; this.isOpen = on; this.root.hidden = !on; if (on) { this.which = undefined; this.open(this.tab, true); if (this.ui.root.dataset.input === 'keys') this.tabs[this.tab].focus({ preventScroll: true }); play(this.root, [{ opacity: 0 }, { opacity: 1 }], 140); } else { this.panel.textContent = ''; this.ui.showroom(false); } }
  open(id, quiet) {
    this.tab = id; if (!this.isOpen) return; for (const [k, b] of Object.entries(this.tabs)) { b.setAttribute('aria-selected', k === id); b.tabIndex = k === id ? 0 : -1; }
    this.root.dataset.tab = id; this.panel.setAttribute('aria-labelledby', `tab-${this.tabs[id] ? id : 'map'}`); this.panel.textContent = ''; this.panel.classList.remove('long'); this.panel.scrollTop = 0; this.panel.append(...this[id]()); this.ui.showroom(id === 'skater'); if (id === 'map') this._centre(); if (!quiet) play(this.panel, [{ transform: 'translateY(10px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 160);
  }
  key(c) {
    const ids = TABS.map((t) => t[0]), i = ids.indexOf(this.tab); if (document.activeElement?.closest?.('.tabs')) { const d = c === 'ArrowDown' || c === 'ArrowRight' ? 1 : c === 'ArrowUp' || c === 'ArrowLeft' ? -1 : 0; if (d) { this.open(ids[(i + d + 5) % 5]); this.tabs[this.tab].focus(); return; } }
    if (c === 'Escape' || c === 'KeyP') this.ui.resume(); else if (/^Digit[1-5]$/.test(c)) this.open(ids[c[5] - 1]);
  }

  // ------------------------------------------------------------------ map
  map() {
    const g = this.ui.g, seen = g.records.visited || {}, p = g.view.p, spots = g.spawns || [];
    // four charts: the city, the whole archipelago, the Long Walk at full length, and what lies under it all. Away across the
    // water it opens on the second, out on the walk on the third, and under the sea on the last.
    const dives = DIVES.concat(g.places?.dives() || []), tagOf = (id) => ZONES[id]?.tag || placeById(id)?.tag;
    const which = this.which ?? (g.view.dive ? 'bed' : reachAt(p[0], p[2], 400) ? 'walk' : !inCity(p[0], p[2]) ? 'isles' : 'city'), wide = which !== 'city', bed = which === 'bed', to = wide ? toChart : toMap, aspect = wide ? CHART_ASPECT : ASPECT;
    this.long = which === 'walk'; this.panel.classList.toggle('long', this.long); if (this.long) return this._walkMap();
    if (bed) this.bed ||= Object.assign(drawBed(), { className: 'poster' }); else if (wide) this.chart ||= Object.assign(drawChart(), { className: 'poster' }); else this.canvas ||= Object.assign(drawMap(), { className: 'poster' });
    const shown = bed ? dives.map((s, i) => [{ ...s, p: [s.x, s.y, s.z], dive: true }, i]) : spots.map((s, i) => [s, i]).filter(([s], i) => (wide ? s.isle || i === 0 : !s.isle));
    const go = (s) => () => (s.dive ? this.ui.diveTo(s) : this.ui.travel(s)), yaw = Math.atan2(g.view.f[0], g.view.f[2]), [px, py] = to(p[0], p[2]), at = shown.map(([s]) => to(s.p[0], s.p[2]));
    const few = which === 'isles' ? headline(shown, at, aspect) : null, lead = few || shown.map((q, k) => k), middle = (k) => { const [s] = shown[k], q = !s.id.startsWith('treasure-') && s.isle && (ISLES.find((i) => i.id === s.isle) || LANDS.find((l) => l.id === s.isle) || placeById(s.isle)); return q && q.x !== undefined ? to(q.x, q.z) : at[k]; };
    const pins = spread(lead.map(few ? middle : (k) => at[k]), 9.8), all = few && spread(at, 4.6);
    const pin = ([s, i], [x, y], cls) => h('button', { type: 'button', class: `pin${seen[s.id] ? ' seen' : ''}${cls}`, style: `left:${x}%;top:${y}%`, 'aria-label': `${s.dive ? 'Dive at' : 'Travel to'} ${s.name}`, on: { click: go(s) } }, h('b', {}, String(i + 1)));
    const steeds = [...(g.horses?.list || []), ...(g.rides?.list || [])].filter((q) => !q.gone && !wide && inCity(q.p[0], q.p[2]));
    this.sheet = h('div', { class: 'sheet', style: `aspect-ratio:${aspect.toFixed(4)}` }, bed ? this.bed : wide ? this.chart : this.canvas,
      lead.map((k, n) => pin(shown[k], pins[n], few ? ' far' : '')), few ? shown.map((q, k) => pin(q, all[k], ' close')) : null,
      thin(steeds.map((q) => to(q.p[0], q.p[2])), pins, aspect).map(([k, crowd]) => { const q = steeds[k], [x, y] = to(q.p[0], q.p[2]); return h('div', { class: `steed ${q.kind || ''}${crowd ? ' crowd' : ''}`, style: `left:${x}%;top:${y}%`, 'aria-hidden': 'true', svg: ICON[q.kind || 'horse'] }); }), g.jobs?.active && h('div', { class: 'mflag job', style: `left:${to(g.jobs.active.to.p[0], g.jobs.active.to.p[2])[0]}%;top:${to(g.jobs.active.to.p[0], g.jobs.active.to.p[2])[1]}%`, 'aria-label': 'Deliver here', svg: ICON.flag }), g.marker && h('div', { class: 'mflag', style: `left:${to(g.marker.p[0], g.marker.p[2])[0]}%;top:${to(g.marker.p[0], g.marker.p[2])[1]}%`, svg: ICON.flag }), this.me = h('div', { class: 'me', style: `left:${px}%;top:${py}%`, 'aria-label': 'You are here' }, h('i', { style: `transform:rotate(${(Math.PI - yaw).toFixed(3)}rad)`, svg: ARROW })));
    this.wrap = h('div', { class: bed ? 'mapwrap bed' : 'mapwrap' }, this.sheet); const zoomB = this._zoomer();
    const found = spots.filter((s) => seen[s.id]).length;
    return [h('div', { class: 'mapbox' }, this.wrap, zoomB),
      h('div', { class: 'places' }, this._newsCard(), h('header', {}, h('h2', {}, bed ? 'Over the side' : 'Where to?'), h('p', {}, bed ? `${g.seaLog.filter((q) => q[1]).length} of ${g.species} sea creatures met` : `${found} of ${spots.length} found`)), this._which(which), bed ? h('ol', {}, dives.map((s, i) => h('li', {}, h('button', { type: 'button', class: 'place seen', on: { click: go({ ...s, dive: true }) } }, h('b', { class: 'n' }, String(i + 1)), h('span', {}, h('strong', {}, s.name), h('small', {}, s.desc)))))) : null, bed ? h('h3', {}, 'Sea log') : null, bed ? h('ul', { class: 'sealog' }, g.seaLog.map(([name, met, rare]) => h('li', { class: `${met ? 'met' : ''}${rare ? ' rare' : ''}` }, met ? name : rare ? 'Something rare' : 'Not met yet'))) : null, bed ? null : this._doThings(),
        bed ? null : h('ol', {}, spots.map((s, i) => h('li', {}, h('button', { type: 'button', class: `place${seen[s.id] ? ' seen' : ''}`, on: { click: go(s) } }, h('b', { class: 'n' }, String(i + 1)), h('span', {}, h('strong', {}, s.name), s.desc && h('small', {}, s.isle && tagOf(s.isle) ? `${tagOf(s.isle)}. ${s.desc}` : s.desc)), !seen[s.id] && h('em', {}, 'New'))))))];
  }
  _which(which) { return this._seg([['city', 'City'], ['isles', 'Islands'], ['walk', 'Long Walk'], ['bed', 'Sea floor']], which, (v) => { this.which = v; this.open('map', true); }, 'Which map'); }
  _zoomer() { const b = h('button', { type: 'button', class: 'zoom', 'aria-label': 'Zoom the map', svg: ICON[this.zoom > 1 ? 'minus' : 'plus'], on: { click: () => { this.zoom = this.zoom > 1 ? 1 : 2.1; b.innerHTML = ICON[this.zoom > 1 ? 'minus' : 'plus']; this._centre(); } } }); return b; }
  /** The Long Walk, every one of its twenty miles at one scale with the town: a strip you can zoom into and push about. */
  _walkMap() {
    const g = this.ui.g, p = g.view.p, been = g.records.reaches || {}, yaw = Math.atan2(g.view.f[0], g.view.f[2]), go = (mile) => () => this.ui.toWalk(mile), inside = (R) => R.from + 0.13;
    this.walkMap ||= Object.assign(drawWalk(), { className: 'poster' });
    const at = (x, z) => { const [a, b] = toLong(x, z); return `left:${a.toFixed(2)}%;top:${b.toFixed(2)}%`; }, middle = (R) => at(reachX((R.from + R.to) / 2), WALK.z);
    this.sheet = h('div', { class: 'sheet', style: `aspect-ratio:${LONG_ASPECT.toFixed(4)}` }, this.walkMap,
      REACHES.map((R, i) => h('div', { class: `rname ${i % 2 ? 'low' : 'high'}`, style: middle(R), 'aria-hidden': 'true' }, h('b', {}, R.name), `Miles ${R.from} to ${R.to}`)),
      [0, 5, 10, 15, 20].map((m) => h('span', { class: 'rule', style: at(reachX(m), RULER_Z) }, m === 20 ? '20 miles' : String(m))),
      h('span', { class: 'rtag', style: at(-200, -4100) }, 'Town'), h('span', { class: 'rtag far', style: at(CRATER.x - CRATER.outer, -4100) }, 'Great Crater'),
      REACHES.map((R, i) => h('button', { type: 'button', class: `pin${been[R.id] ? ' seen' : ''}`, style: middle(R), 'aria-label': `Travel to ${R.name}`, on: { click: go(inside(R)) } }, h('b', {}, String(i + 1)))),
      this.me = h('div', { class: 'me', style: at(p[0], p[2]), 'aria-label': 'You are here' }, h('i', { style: `transform:rotate(${(Math.PI - yaw).toFixed(3)}rad)`, svg: ARROW })));
    this.wrap = h('div', { class: 'mapwrap' }, this.sheet);
    return [h('div', { class: 'mapbox' }, this.wrap, this._zoomer()),
      h('div', { class: 'places' }, h('header', {}, h('h2', {}, 'The Long Walk'), h('p', {}, `To scale: twenty miles of planks, and a town half a mile across. Fished ${Object.keys(been).length} of ${REACHES.length} stretches.`)), this._which('walk'),
        h('div', { class: 'row' }, btn('Start of the walk', go(0), '', 'walk'), btn('Lighthouse, mile 20', go(20), '', 'walk')),
        h('ol', {}, REACHES.map((R, i) => h('li', {}, h('button', { type: 'button', class: `place${been[R.id] ? ' seen' : ''}`, on: { click: go(inside(R)) } }, h('b', { class: 'n' }, String(i + 1)), h('span', {}, h('strong', {}, R.name), h('small', {}, `Miles ${R.from} to ${R.to}. ${R.sub}.`)), been[R.id] ? h('em', {}, 'Fished') : null)))))];
  }
  _centre() { const z = this.zoom > 1 && this.long ? 4.5 : this.zoom, s = this.sheet, w = this.wrap; if (!s) return; s.style.setProperty('--z', z); s.classList.toggle('near', z > 1); const k = [parseFloat(this.me.style.left) / 100, parseFloat(this.me.style.top) / 100]; w.scrollLeft = s.offsetWidth * k[0] - w.clientWidth / 2; w.scrollTop = s.offsetHeight * k[1] - w.clientHeight / 2; }

  /** Everything you can set going from the map, in three heaps so that a thumb can find things. */
  _doThings() {
    const g = this.ui.g, packs = Object.values(RIDEKIT).filter((K) => K.button).map((K) => btn(K.button, () => this.ui.toRide(K.kind), '', K.kind)), trouble = Object.values(TROUBLES).filter((T) => T.button).map((T) => btn(T.button, () => this.ui.causeChaos(T.id), '', 'trick'));
    const heap = (title, ...items) => [h('h3', {}, title), h('div', { class: 'row' }, ...items)];
    return h('div', { class: 'doings' },
      heap('Go and do', btn('Set marker', () => { g.setMarker(); this.ui.resume(); }, '', 'flag'), g.marker && btn('To marker', () => { this.ui.resume(); this.ui.retry(); }, '', 'back'), btn('Play PALMS', () => this.ui.playPalms(), '', 'trick'), btn('Get a delivery', () => this.ui.newJob(), '', 'flag'), btn('Go for a swim', () => this.ui.toWater(), '', 'wave'), btn('Skyscraper helipad', () => this.ui.toRoof(), '', 'glider'), btn('CTA Blue Line', () => this.ui.toTrain('blue'), '', 'train'), btn('CTA Red Line', () => this.ui.toTrain('red'), '', 'train'), btn('Boardwalk, mile 0', () => this.ui.toWalk(0), '', 'walk'), btn('Boardwalk, mile 10', () => this.ui.toWalk(10), '', 'walk'), btn('End of the boardwalk', () => this.ui.toWalk(20), '', 'walk'), btn('Brave the Drake', () => this.ui.toDrake(), '', 'wave'), btn('Dive the Great Crater', () => this.ui.summonBeluga(true), '', 'beluga'), btn('Change the weather', () => this.ui.nextWeather(), '', 'wave')),
      heap('Get a ride', btn('Drive a car', () => this.ui.toRide('car'), '', 'car'), packs, btn('Fly a helicopter', () => this.ui.toRide('heli'), '', 'heli'), btn('Ride a horse', () => this.ui.toHorse(), '', 'horse'), btn('Wild horses', () => this.ui.toRide('wild0'), '', 'horse'), btn('Take a boat out', () => this.ui.toRide('boat'), '', 'boat'), btn('Speedboat', () => this.ui.toRide('zoomies'), '', 'boat'), btn('Yacht', () => this.ui.toRide('mortgage'), '', 'boat'), btn('Tanker', () => this.ui.toRide('overdue'), '', 'boat'), btn('Kayak the river', () => this.ui.toRide('banana'), '', 'boat'), btn('Go surfing', () => this.ui.toRide('hangfive'), '', 'surf'), btn('Summon the squid', () => this.ui.summonSquid(), '', 'squid'), btn('Summon the beluga', () => this.ui.summonBeluga(), '', 'beluga')),
      heap('Cause trouble', btn('Cause some chaos', () => this.ui.causeChaos(), '', 'trick'), btn('Make it rain whales', () => this.ui.rainWhales(), '', 'wave'), btn('Call a tsunami', () => this.ui.callTsunami(), '', 'wave'), btn('Invasion up north', () => this.ui.toFront(), '', 'flag'), trouble));
  }

  // ------------------------------------------------------------------ what's new
  _newsCard() {
    const fresh = this.ui.g.records.news !== NEWS_AT;
    return h('button', { type: 'button', class: fresh ? 'newscard fresh' : 'newscard', on: { click: () => { this.ui.sound('tap'); this.open('news'); } } }, h('strong', {}, "What's new"), h('small', {}, 'Islands, rides, street life and fresh trouble'));
  }
  /** Each entry that leads somewhere real, with a button that takes you there. */
  news() {
    const g = this.ui.g;
    if (g.records.news !== NEWS_AT) { g.records.news = NEWS_AT; g.save?.(); }
    const target = (go) => {
      if (go.walk !== undefined) return ['Go', () => this.ui.toWalk(go.walk)];
      if (go.drake) return ['Go', () => this.ui.toDrake()];
      if (go.spawn) { const s = (g.spawns || []).find((q) => q.id === go.spawn); return s && ['Go', () => this.ui.travel(s)]; }
      if (go.dive) { const s = DIVES.concat(g.places?.dives() || []).find((q) => q.id === go.dive); return s && ['Dive', () => this.ui.diveTo(s)]; }
      if (go.game === 'palms') return g.palms && ['Play', () => this.ui.playPalms()];
      if (go.ride) return RIDEKIT[go.ride] && ['Get one', () => this.ui.toRide(go.ride)];
      if (go.look) return LOOKS.some((l) => l.id === go.look) && ['Play as', () => { g.set('look', go.look); this.ui.resume(); }];
      return TROUBLES[go.chaos] && ['Start', () => this.ui.causeChaos(go.chaos)];
    };
    const row = (n) => { const t = target(n.go); return t ? h('li', {}, h('span', {}, h('strong', {}, n.title), h('small', {}, n.text)), btn(t[0], t[1], 'go')) : null; };
    const groups = NEWS.map((q) => [q.group, q.items.map(row).filter(Boolean)]).filter(([, rows]) => rows.length);
    return [h('header', {}, h('h2', {}, "What's new"), btn('Back to the map', () => this.open('map'), '', 'back')),
      ...groups.map(([name, rows]) => h('section', { class: 'news' }, h('h3', {}, name), h('ul', {}, rows)))];
  }

  // ------------------------------------------------------------------ dares, records and the passport
  dares() {
    const which = this.log ?? 'dares', pick = this._seg([['dares', 'Dares'], ['passport', 'Passport']], which, (v) => { this.log = v; this.open('dares', true); }, 'Dares or passport');
    if (which === 'passport') return [pick, ...this._passport()];
    return [pick, ...this._dares()];
  }
  _passport() {
    const g = this.ui.g, book = g.passport.pages(), next = book.next ? `${book.next[0] - book.got} more to be ${/^[AEIOU]/.test(book.next[1]) ? 'an' : 'a'} ${book.next[1]}.` : 'That is the lot of ranks. Show off.';
    return [h('header', {}, h('h2', {}, book.rank), h('p', {}, `${book.got} of ${book.total} stamps. ${next}`)),
      ...book.sections.map((s) => h('section', { class: 'stamps' }, h('h3', {}, `${s.title} ${s.got}/${s.items.length}`),
        h('ul', {}, s.items.map((i) => h('li', { class: i.got ? 'got' : '' }, i.got ? i.name : s.kind === 'feat' ? i.name : '?'))))),
      h('p', { class: 'lead' }, `Golden doughnuts: ${Object.keys(g.records.secrets || {}).length}. Sea creatures met: ${g.seaLog.filter((q) => q[1]).length} of ${g.species}.`)];
  }
  _dares() {
    const g = this.ui.g, r = g.records, p = g.view.p, far = ({ at }) => { const q = typeof at === 'string' ? (g.spawns || []).find((s) => s.id === at)?.p : at; return q ? Math.hypot(q[0] - p[0], q[2] - p[2]) : 1e6; }, D = [...(g.dares || [])].sort((a, b) => far(a) - far(b)), done = D.filter((d) => d.done).length, gaps = Object.keys(r.gaps || {}).length;
    const stat = (k, v, u) => h('div', { class: 'stat' }, h('dt', {}, k), h('dd', {}, v, u && h('i', {}, u)));
    return [h('dl', { class: 'stats' }, stat('Best combo', num(r.best || 0)), stat('Best air', (r.bestAir || 0).toFixed(1), 'm'), stat('Top speed', (r.topSpeed || 0).toFixed(1), 'm/s'), stat('Longest grind', (r.longGrind || 0).toFixed(1), 'm'), stat('Gaps found', String(gaps), g.data?.gaps?.length ? `/${new Set([...g.data.gaps.map((q) => q.name), ...Object.keys(r.gaps || {})]).size}` : ''), stat('Hospital bills', `$${num(r.bill || 0)}`), r.rod && stat('Fish caught', String(r.fish || 0)), r.bestFish && stat(`Best: ${r.bestFish.name}`, r.bestFish.kg.toFixed(1), 'kg')),
      D.length ? h('header', {}, h('h2', {}, 'Dares'), h('p', {}, `${done} of ${D.length} done, nearest first. Tap one to go there. Nothing is locked, it is all for the glory.`)) : null, D.length ? h('ul', { class: 'dares' }, D.map((d) => { const row = [h('span', { class: 'box', svg: d.done ? ICON.check : '' }), h('span', { class: 'what' }, h('small', {}, d.place), h('strong', {}, d.text)), d.done && h('span', { class: 'sr' }, 'Done')]; return h('li', { class: d.done ? 'done' : '' }, d.at ? h('button', { type: 'button', class: 'try', on: { click: () => this.ui.tryDare(d) } }, ...row, h('span', { class: 'ic', svg: ICON.play })) : h('div', { class: 'try' }, ...row)); })) : null].filter(Boolean);
  }

  // ------------------------------------------------------------------ tricks and controls
  tricks() {
    const kinds = [['flips', 'Flips'], ['grabs', 'Grabs'], ['grinds', 'Grinds'], ['controls', 'Controls']], side = this.ui.g.settings.swap ? 'left' : 'right';
    const say = { flips: `Pull your ${side} thumb to the dot, then flick along the arrow. A quick flick with no pull works too, just lower. Ease it up and flick down to pop off the nose.`, grabs: `In the air, put your ${side} thumb down and hold. Lean it to pick the grab. Let go before you land.`, grinds: `Ollie at a rail or ledge. Hold the ${side} thumb in a direction to pick the grind, or leave it off for a 50-50.` };
    const list = { flips, grabs, grinds }[this.book], help = (t, rows) => h('div', { class: 'help' }, h('h3', {}, t), h('dl', {}, rows.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))));
    const hand = side === 'right' ? ['Left thumb', 'Right thumb'] : ['Right thumb', 'Left thumb'];
    return [this._seg(kinds, this.book, (v) => { this.book = v; this.open('tricks', true); }, 'Trick kinds'), say[this.book] && h('p', { class: 'lead' }, say[this.book]), list ? h('ul', { class: 'moves' }, list()) :
      h('div', { class: 'helps' }, help('Thumbs', [[hand[0], 'up to push, sides to steer or spin, down to brake'], [hand[1], 'pull down to crouch, flick up to pop'], ['Rest it on the ground', 'manual (lean up for the nose)'], ['Hold it in the air', 'grab'], ['Rest it behind a car', 'hold on, lean out, let go'], ['Drag up top', 'look around'], ['Walk button, when you stand still', 'get off: walk, look with the other thumb, tap it to jump; walk into a ledge to climb'], ['Horse button, next to a horse', 'climb on: steer with one thumb, tap the other side to jump'], ['Car button, next to a car', 'get in: one thumb drives, back is brake and reverse, tap the other side to hop'], ['Helicopter button, next to a helicopter', `climb in: ${hand[1].toLowerCase()} up to climb, down to land, the other one flies; the board button up there jumps out, parachute included`], ['Walk or roll into water', 'swim; push into the bank to climb out, tap for a big stroke'], ['Flag button', 'tap to go back, hold to set']]), help('Keyboard', KEY_HELP), help('Gamepad', PAD_HELP))].filter(Boolean);
  }
  _seg(opts, val, fn, label) { return h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label }, opts.map(([v, t]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(v === val), on: { click: (e) => { this.ui.sound('tap'); for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-checked', String(b === e.currentTarget)); fn(v); } } }, t))); }

  // ------------------------------------------------------------------ skater
  skater() {
    const g = this.ui.g, now = g.settings.look || LOOKS[0]?.id, book = g.passport?.pages(), jobs = g.records.jobs || 0;
    const locked = (l) => { const u = l.unlock; if (!u) return ''; if (u.jobs) return jobs >= u.jobs ? '' : `Make ${u.jobs} deliveries (${jobs} so far)`; const need = Math.ceil(u.rank * (book?.total || 1)); return (book?.got || 0) >= need ? '' : `Collect ${need} passport stamps (${book?.got || 0} so far)`; };
    return [h('h2', {}, 'Who is riding?'), h('div', { class: 'looks', role: 'radiogroup', 'aria-label': 'Skater' }, LOOKS.map((l) => { const why = locked(l); return h('button', { type: 'button', class: why ? 'look locked' : 'look', role: 'radio', 'aria-checked': String(l.id === now), 'aria-disabled': why ? 'true' : null, on: { click: (e) => { if (why) { this.ui.sound('error'); return; } this.ui.sound('tap'); for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-checked', String(b === e.currentTarget)); g.set('look', l.id); } } }, h('strong', {}, l.name), h('small', {}, why || l.tag || '')); })),
      h('h3', {}, 'Shirt'), this._seg(TOPS.map((t) => [t.id, t.name]), g.settings.top, (v) => g.set('top', v), 'Shirt'), h('h3', {}, 'Stance'), this._seg([[false, 'Regular'], [true, 'Goofy']], !!g.settings.goofy, (v) => g.set('goofy', v), 'Stance'), h('p', { class: 'lead' }, 'Regular leads with the left foot, goofy with the right.')];
  }

  // ------------------------------------------------------------------ settings
  settings() {
    const g = this.ui.g, s = g.settings, stations = sound.STATIONS || [];
    const tag = h('span', {}, stations[s.station]?.tag || ''), track = h('span'), song = () => { clearTimeout(this.songT); const n = g.audio.nowPlaying; text(track, n?.track ? `. Now playing: ${n.track}` : ''); this.songT = setTimeout(() => { if (track.isConnected) song(); }, 900); }; song();
    const row = (name, note, ctl) => h('div', { class: 'opt' }, h('div', {}, h('strong', {}, name), note && h('small', {}, note)), ctl);
    const sw = (key, name, note, after) => row(name, note, h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-label': name, 'aria-checked': String(!!s[key]), on: { click: (e) => { const v = !s[key]; g.set(key, v); e.currentTarget.setAttribute('aria-checked', String(v)); this.ui.sound('tap'); after?.(v); } } }, h('i')));
    const vol = (key, name) => row(name, '', slide(h('input', { type: 'range', min: 0, max: 1, step: 0.05, 'aria-label': name, style: `--v:${s[key]}`, value: s[key], on: { input: (e) => { e.target.style.setProperty('--v', e.target.value); g.set(key, Number(e.target.value)); } } })));
    const wipe = btn('Reset records and dares', () => { if (wipe.armed) { wipe.armed = false; if (g.resetRecords) g.resetRecords(); text(wipe.lastChild, 'All gone. Fresh start.'); } else { wipe.armed = true; text(wipe.lastChild, 'Tap again: records, dares, places'); setTimeout(() => { if (wipe.armed) { wipe.armed = false; text(wipe.lastChild, 'Reset records and dares'); } }, 4000); } }, 'danger');
    const full = document.documentElement.requestFullscreen && document.fullscreenEnabled;
    return [h('h2', {}, 'Settings'), h('div', { class: 'opts' },
      h('fieldset', {}, h('legend', {}, 'Time of day'), this._seg([['cycle', 'Moving']].concat(Object.entries(g.times || {}).map(([id, t]) => [id, t.name])), s.time, (v) => g.set('time', v), 'Time of day')),
      stations.length > 0 && h('fieldset', {}, h('legend', {}, 'Radio'), this._seg(stations.map((q, i) => [i, q.name]), s.station, (v) => { g.set('station', v); text(tag, stations[v].tag || ''); song(); }, 'Radio station'), h('p', { class: 'lead' }, tag, track), g.audio.skip && btn('Next song', () => { g.audio.skip(); song(); }, '', 'next')),
      vol('music', 'Music'), vol('sfx', 'Sound effects'), this.ui.root.dataset.input === 'touch' && h('p', { class: 'lead' }, 'All quiet? Turn silent mode off on your phone.'), sw('swap', 'Swap thumbs', 'Tricks on the left, steering on the right', () => { this.ui.touch.swap(); this.ui.tutor.draw(); }), sw('assist', 'Forgiving landings', 'Straightens you out and finds the rail'), canBuzz && sw('buzz', 'Vibration', ''), sw('traffic', 'Traffic', 'Cars, buses and trucks. The trains always run'), sw('locals', 'Other skaters', 'They ride too, and they talk'), sw('sharks', 'Sharks', 'Predators and bites out at sea'), sw('whales', 'Whale rain', 'Now and then. They flatten things, then go for a swim'), sw('weather', 'Changing weather', 'Showers, storms, sea mist and the odd rainbow'), sw('tsunami', 'Tsunamis', 'Every few minutes a huge wave crosses the island. Rooftops stay dry'), sw('war', 'Invasions', 'Every few minutes Russian forces attack Port Sunflower on Northreach and Ukrainian forces defend it'), sw('chaos', 'Chaos', 'Twisters, saucers, meteors, a giant duck and worse, whenever they like'),
      h('fieldset', {}, h('legend', {}, 'Graphics'), this._seg([['auto', 'Auto'], ['high', 'Sharp'], ['low', 'Light']], s.quality, (v) => g.set('quality', v), 'Graphics quality')),
      h('div', { class: 'row' }, btn('Show the lessons again', () => { g.set('tips', true); this.ui.tutor.restart(); this.ui.resume(); }), full && btn('Full screen', () => { const d = document, p = d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen(); p?.catch?.(() => {}); }, '', 'full'), wipe)),
      this.ui.root.dataset.input !== 'touch' && h('p', { class: 'lead' }, 'No sound on a phone? Turn silent mode off.')].filter(Boolean);
  }
}
