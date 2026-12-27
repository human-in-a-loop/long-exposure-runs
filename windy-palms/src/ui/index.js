// The interface: ties fingers, keys and gamepad to the game's input, and the game's events to the screen.
import { RIDEKIT } from '../packs/registry.js';
import { h } from './dom.js';
import { Touch } from './touch.js';
import { Keys } from './keys.js';
import { Pad } from './pad.js';
import { Hud } from './hud.js';
import { Menu } from './menu.js';
import { Title } from './title.js';
import { NEWS_AT } from '../news.js';
import { reachOf } from '../world/reaches.js';
import { Tutor } from './tutorial.js';
import { ReplayBar } from './replaybar.js';

const strongest = (...v) => v.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0);

export class UI {
  constructor(game, root) {
    this.g = game; this.root = root; root.textContent = ''; root.dataset.input = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'; root.dataset.state = 'loading';
    this.touch = new Touch(this); this.keys = new Keys(this); this.pad = new Pad(this); this.hud = new Hud(this); this.tutor = new Tutor(this); this.menu = new Menu(this); this.bar = new ReplayBar(this); this.title = new Title(this);
    this.probe = h('div', { class: 'probe' }); root.append(this.probe, this.touch.layer, this.tutor.thumb, this.hud.root, this.bar.root, this.menu.root, this.title.root); this.hud.top.prepend(this.tutor.root); this._guard(); this.touch.swap(); this.w = innerWidth; this.h = innerHeight;
  }
  /** Keep the browser from zooming, selecting, scrolling or opening menus in the middle of a trick. */
  _guard() {
    const no = (e) => { if (e.cancelable) e.preventDefault(); }, field = (e) => e.target?.closest?.('.panel, .tray, input'); for (const t of ['contextmenu', 'gesturestart', 'gesturechange', 'dblclick', 'dragstart']) document.addEventListener(t, no, { passive: false });
    document.addEventListener('selectstart', no); document.addEventListener('touchmove', (e) => { if (!field(e) || e.touches.length > 1) no(e); }, { passive: false });
  }

  // ------------------------------------------------------------------ called by the game
  progress(k, label) { this.title.progress(k, label); }
  ready(state) { this.hud.ready(); this.title.ready(); if (state?.playing) { this.wake = true; this.g.start(); this._sync(); this._hello(); } }
  input(inp, dt, view) {
    const t = performance.now(), air = view.mode === 'air' && (view.popped || view.airT > 0.16), T = this.touch, K = this.keys, P = this.pad;
    T.pad.tick(t, dt, air); K.tick(dt, air); P.tick(t, dt, air); const p = T.pad, s = T.stick, k = K.out, q = P.out;
    inp.steer = strongest(s.steer, k.steer, q.steer); inp.drive = s.drive || k.drive || q.drive;
    this._carry(p, air, dt); if (this.carry) this._pad(inp, false); else if (p.on) this._pad(inp, true, p.x, p.y, p.held); else if (k.on) this._pad(inp, true, k.x, k.y, k.held); else this._pad(inp, q.on, q.x, q.y, q.held);
    const a = T.pad.take(), f = a || K.take() || P.take(); if (f) { inp.flick = f; T.lit(f); }
    if (this.hop || K.hop || P.hop) inp.hop = true; if (this.ride || K.ride || P.ride) inp.ride = true; if (T.jump || K.jump || P.jump) inp.jump = true; this.ride = K.ride = P.ride = this.hop = K.hop = P.hop = T.jump = K.jump = P.jump = false;
    if (view.mode === 'foot') { this._pad(inp, false); const n = Math.hypot(s.nx, s.ny) > 0.12, z = Math.hypot(q.mx || 0, q.my || 0) > 0.12; inp.mx = n ? s.nx : z ? q.mx : k.steer; inp.my = n ? s.ny : z ? q.my : k.drive; } inp.lift = this.sinks ? strongest(this.sink, k.lift || 0, q.lift || 0) : this.flies ? strongest(T.lift, k.lift || 0, q.lift || 0) : 0; if (this.flies && (T.lift || k.lift || q.lift)) inp.jump = false;
  }
  /** Rolling off a lip with the thumb still pulled down is not asking for a tailgrab, unless it settles somewhere new or stays there. A flick on its way through is not a grab either. */
  _carry(p, air, dt) { if (air && !this.wasAir && p.on && p.y < -0.3) this.carry = { x: p.x, y: p.y, t: 0.5 }; this.wasAir = air; const c = this.carry; if (!c) return; if (!air || !p.on || (c.t -= dt) < 0) this.carry = null; else if (Math.hypot(p.x - c.x, p.y - c.y) > 0.4) { c.x = p.x; c.y = p.y; c.t = Math.min(c.t, 0.1); } }
  _pad(i, on, x, y, held) { i.padOn = on; i.padX = on ? x : 0; i.padY = on ? y : 0; i.padT = on ? held : 0; }
  /** Any fresh press since the slam. */
  wantsUp() { const w = this.touch.upTap || this.keys.upTap || this.pad.upTap; if (w) this._noUp(); return w; }
  _noUp() { this.touch.upTap = this.keys.upTap = this.pad.upTap = false; }
  event(e) { if (e.type === 'bail' || e.type === 'splash' && !e.after) this._noUp(); this.hud.event(e); this.tutor.event(e); }
  combo(e) { this.hud.onCombo(e); }
  frame(dt, view) {
    this.pad.poll(); this._sync(); const st = this.g.state;
    if (st === 'play') { this.hud.frame(dt, view); this.touch.frame(dt); this.tutor.frame(dt, view); } else if (st === 'replay') this.bar.frame(); else if (st === 'title') this._titleView(); else if (this.room) this._showroom(dt, view);
  }
  paused() { this._sync(); }
  resize(w, hgt) { this.w = w; this.h = hgt; this.root.classList.toggle('wide', w > hgt); const c = getComputedStyle(this.probe), px = (s) => parseFloat(c[s]) || 0; this.touch.resize(w, hgt, { l: px('paddingLeft'), r: px('paddingRight'), t: px('paddingTop'), b: px('paddingBottom') }); this.tutor.draw(); this.aimed = null; }

  // ------------------------------------------------------------------ used by the pieces
  get mode() { return this.g.view?.mode; }
  /** Up and down are in the player's hands. */
  get flies() { return this.g.view?.kind === 'heli' || this.g.view?.kind === 'squid' || this.g.view?.kind === 'beluga' || this.g.view?.kind === 'jet' || !!RIDEKIT[this.g.view?.kind]?.updown; }
  /** In the water, where up and down have buttons of their own. */
  get sinks() { const v = this.g.view; return !!v?.swim && !v.mount; }
  /** What those buttons say: -1 dive, 1 up. */
  get sink() { return (this.upHeld ? 1 : 0) - (this.downHeld ? 1 : 0); }
  sound(kind) { this.g.audio?.ui?.(kind); }
  using(kind) { if (this.wake && kind) { this.wake = false; const up = () => this.g.audio.unlock(); addEventListener('pointerup', up, { once: true }); addEventListener('keyup', up, { once: true }); } if (this.root.dataset.input === kind) return; this.root.dataset.input = kind; this.title.input(kind); this.tutor.draw(); }
  begin() { if (this.g.state !== 'title' || !this.title.live) return; this.g.start(); this._sync(); this._hello(); }
  /** Somebody who has played before is told, once, that there is more to find. */
  _hello() {
    const r = this.g.records; if (r.news === NEWS_AT || !Object.keys(r.visited || {}).length) return;
    setTimeout(() => { if (this.g.state === 'play') this.hud.toast("There is more to find. Open the map, then What's new", 'map', 'talk'); }, 2500);
  }
  resume() { this.g.audio.unlock(); this.sound('close'); this.g.resume(); }
  retry() { if (!this.g.marker) { this.g.setMarker(); return; } this.g.place({ marker: true }); }
  travel(s) { this.g.place({ spawn: s.id }); this.resume(); this.sound('travel'); this.hud.skipArea = s.name; this.hud.banner('area', s.name, '', 1900); }
  diveTo(s) { this.g.diveAt(s.x, s.y, s.z, s.yaw); this.resume(); this.sound('travel'); this.hud.banner('area', s.name, 'Hold the down arrow to go deeper.', 2600); this.hud.skipArea = ''; }
  toHorse() { const h = this.g.toHorse(); this.resume(); this.sound('travel'); this.hud.banner('area', h.name, 'Tap the horse button to climb on.', 2600); this.hud.skipArea = ''; }
  toRide(kind) { const h = this.g.toRide(kind); this.resume(); this.sound('travel'); this.hud.banner('area', h.name, RIDEKIT[kind]?.arrive || (RIDEKIT[kind] ? RIDEKIT[kind].near[3] : '') || (h.kind === 'surf' ? 'Pick up the board, walk in and paddle out.' : h.hull === 'kayak' ? 'Tap the boat button, then follow the river down.' : h.wild ? 'Tap the horse button, then tap every time they buck.' : kind === 'car' ? 'Tap the car button to get in.' : h.kind === 'boat' ? 'Tap the boat button to cast off.' : kind === 'glider' ? 'Tap the glider button to pick it up.' : 'Tap the helicopter button to climb in.'), 2600); this.hud.skipArea = ''; }
  toRoof() { const q = this.g.toRoof(); if (!q) return; this.resume(); this.sound('travel'); this.hud.banner('area', q.name, 'The hang glider is up here. Or just walk off.', 3200); this.hud.skipArea = ''; }
  summonSquid() { this.resume(); if (!this.g.summonSquid()) return; this.sound('travel'); this.hud.banner('area', 'Tiny, the colossal squid', 'Twice as fast now, and nothing with teeth will come near.', 3600); this.hud.skipArea = ''; }
  rainWhales() { this.resume(); this.g.rainWhales(); }
  summonBeluga(crater) { this.resume(); if (!this.g.summonBeluga(crater)) return; this.sound('travel'); this.hud.banner('area', 'Marshmallow, the enormous beluga', crater ? 'Twenty miles out. Let go and it dives.' : 'Five times the size of the squid.', 3600); this.hud.skipArea = ''; }
  toDrake() { if (!this.g.toDrake()) return; this.resume(); this.sound('travel'); this.hud.banner('area', 'The Drake Passage', 'Keep your bows to the waves.', 3200); this.hud.skipArea = ''; }
  toWalk(mile) { this.g.toWalk(mile); this.resume(); this.sound('travel'); this.hud.banner('area', mile >= 0.04 && mile < 20 ? reachOf(mile).name : 'The Long Walk', mile >= 20 ? 'The far end, over the Great Crater.' : mile ? `Mile ${Math.floor(mile)} of 20, on the Long Walk.` : 'Twenty miles of boardwalk, heading west.', 3200); this.hud.skipArea = ''; }
  toTrain(line) { const q = this.g.toTrain(line); this.resume(); if (!q) return; this.sound('travel'); this.hud.banner('area', q.name, q.sub, 3200); this.hud.skipArea = ''; }
  callTsunami() { this.resume(); this.g.callTsunami(); }
  toFront() { this.resume(); this.sound('travel'); this.hud.skipArea = 'Northreach'; this.g.toFront(); }
  causeChaos(id) { this.resume(); this.g.causeChaos(id); }
  playPalms() { this.resume(); this.g.playPalms(); }
  newJob() { this.resume(); if (this.g.newJob()) this.sound('travel'); }
  nextWeather() { this.resume(); if (this.g.weather.next() === 'clear') this.event({ type: 'note', text: 'Clearing up', icon: 'wave' }); }
  toWater() { this.g.toWater(); this.resume(); this.sound('travel'); this.hud.banner('area', 'Water', 'Walk in and swim.', 2200); }
  tryDare(d) { this.g.toDare(d.id); this.resume(); this.sound('travel'); this.hud.skipArea = d.place; this.hud.banner('area', d.place, d.text, 4200); }
  replayNow() { if (!this.g.canReplay || this.g.startReplay() === false) this.hud.toast('Skate a little first, then watch it back', 'replay'); else this._sync(); }
  menuKey(c, e) {
    const g = this.g, onButton = document.activeElement?.tagName === 'BUTTON'; if (g.state === 'title') { if (c === 'Space' || c === 'Enter') { e.preventDefault(); this.using('keys'); this.begin(); } } else if (g.state === 'replay') { if (!(onButton && c === 'Space')) this.bar.key(c); } else if (g.state === 'pause') this.menu.key(c);
  }
  /** Follow the game's state, whoever changed it. */
  _sync() {
    const st = this.g.state; if (st === this.st) return; this.st = st; this.root.dataset.state = st; this.touch.release(); this.keys.release(); this.pad.release(); this.hud.drawer(false); if (st === 'pause') this.sound('open'); this.menu.show(st === 'pause'); this.bar.show(st === 'replay'); if (this.title.live && st !== 'title') { this.title.hide(); this._aim(0, 0); this.tutor.begin(); } if (st === 'play') { document.activeElement?.blur?.(); this.touch.fade = 0; }
  }

  // ------------------------------------------------------------------ camera work for the title and the skater page
  /** Slide the picture so the skater sits beside the type, not under it. */
  _aim(x, y) { const c = this.g.r?.camera, k = `${x},${y},${this.w},${this.h}`; if (!c || this.aimed === k) return; this.aimed = k; if (x || y) c.setViewOffset(this.w, this.h, -x * this.w, -y * this.h, this.w, this.h); else c.clearViewOffset(); }
  _titleView() { const c = this.g.r.camera, wide = this.w > this.h; if (!wide) { c.fov = 66; c.updateProjectionMatrix(); } this._aim(wide ? 0.2 : 0, wide ? 0.02 : 0.1); }
  showroom(on) { if (!!on === !!this.room) return; this.room = on; this.g.freeCam = on; if (on) this.turn = 0.5; else this._aim(0, 0); }
  /** A slow walk round the skater. Held upright, they fill whatever the panel leaves free. */
  _showroom(dt, v) {
    this.turn += dt * 0.55; const c = this.g.r.camera, p = v.p, wide = this.w > this.h, a = Math.atan2(v.f[0], v.f[2]) + this.turn, dx = Math.sin(a), dz = Math.cos(a), hit = {}, free = wide ? 1 : Math.min(0.8, Math.max(0.2, this.menu.panel.offsetTop / this.h)); let d = wide ? 3.3 : 2.75 / free; const y = p[1] + 1.0; if (this.g.world.raycast(p[0], y, p[2], dx, 0.06, dz, d + 0.3, hit)) d = Math.max(1.5, hit.t - 0.3);
    c.position.set(p[0] + dx * d, y + 0.25, p[2] + dz * d); c.up.set(0, 1, 0); c.lookAt(p[0], y - 0.05, p[2]); if (c.fov !== 45) { c.fov = 45; c.updateProjectionMatrix(); } this._aim(wide ? -0.13 : 0, wide ? 0 : +(free / 2 - 0.5).toFixed(3));
  }
}
