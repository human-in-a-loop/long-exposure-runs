// Windy Palms: boots the game and runs the loop. Simulation is fixed at 120 Hz; drawing is interpolated between steps.
import { RIDEKIT } from './packs/registry.js';
import { Weather } from './weather.js';
import { Passport } from './passport.js';
import { Jobs, beacon } from './jobs.js';
import { Folk } from './folk.js';
import { Critters } from './critters.js';
import { Spectacle } from './spectacle.js';
import { Wildlife } from './wildlife.js';
import { Street } from './street.js';
import { Palms } from './palms.js';
import { Pets } from './pets.js';
import { SkyRails } from './skyrails.js';
import { Races } from './races.js';
import { Treasure } from './treasure.js';
import { OpenSea } from './sealife.js';
import './core/compat.js';
import { Renderer, TIMES } from './render/index.js';
import { G } from './render/globals.js';
import { buildWorld } from './world/index.js';
import { Skater, STEP, emptyInput } from './core/physics.js';
import { Combo } from './core/tricks.js';
import { FollowCamera } from './camera.js';
import { SkaterView } from './skater/index.js';
import { UI } from './ui/index.js';
import { calm } from './ui/dom.js';
import { AudioEngine } from './audio/index.js';
import { Life } from './life/index.js';
import { Locals } from './locals.js';
import { Horses } from './horses.js';
import { Rides } from './rides.js';
import { Whales } from './whales.js';
import { WhaleView } from './life/whale.js';
import { Chaos } from './chaos.js';
import { MayhemView } from './life/mayhem.js';
import { SHORES } from './world/shores.js';
import { hopOff, hopOn } from './core/foot.js';
import { Effects } from './effects.js';
import { Drops, DROPS } from './world/drops.js';
import { Replay, REPLAY_CAMS, blend } from './replay.js';
import { Save } from './save.js';
import { Dares } from './dares.js';
import { feel, buzz } from './haptics.js';
import { BOUNDS, OCEAN, AREAS } from './world/layout.js';
import { SeaLife } from './life/fish.js';
import { Fishing } from './fishing.js';
import { Gear } from './core/gear.js';
import { zoneAt } from './core/zones.js';
import { Spear } from './core/spear.js';
import { SpearView } from './life/spear.js';
import { GearView } from './life/gear.js';
import { Tsunami } from './tsunami.js';
import { Deep } from './life/deep.js';
import { mount } from './core/ride.js';
import { SURFACE } from './core/squid.js';
import { CAVE, ISLE, ISLES, radius, isleRadius, offshore, seabed } from './world/isle.js';
import { Predators } from './core/predators.js';
import { PredatorView } from './life/predators.js';
import { WATER_Y } from './world/layout.js';
import { Tribes } from './life/tribes.js';
import { SeaFloor } from './life/floor.js';
import { Ocean, LOG, SPECIES } from './life/ocean.js';
import { placeAt } from './world/seafloor.js';
import { moodAt, inDrake, WAVE_YAW } from './world/seas.js';
import { v3, clamp01 } from './core/math.js';
import { Snakes } from './core/snakes.js';
import { SnakeView } from './life/snakes.js';
import { War, FRONT } from './core/war.js';
import { WarView } from './life/war.js';
import { RiverView } from './life/river.js';
import { Boardwalk } from './core/boardwalk.js';
import './packs/index.js';
import { Places } from './packs/stream.js';
import { PackView } from './packs/view.js';
import { makeGlows } from './render/sky.js';
import { Rail } from './core/rail.js';
import { RailView } from './life/rail.js';
import { LINES, platform } from './world/rail.js';
import { BelugaView } from './life/beluga.js';
import { SURFACE as WHALE_TOP, roomy } from './core/beluga.js';
import { CraterView } from './life/crater.js';
import { WALK, CRATER, MILE, mileAt, peaceful } from './world/farsea.js';
import { REACHES, stall } from './world/reaches.js';

const _ground = {};
const DEFAULTS = { pet: '', time: 'cycle', weather: true, look: null, top: 'holiday', goofy: false, assist: true, swap: false, music: 0.7, sfx: 0.9, station: 0, quality: 'auto', traffic: true, locals: true, whales: true, chaos: true, sharks: true, tsunami: true, war: true, tips: true, buzz: true };

class Game {
  constructor() {
    this.disk = new Save(); const s = this.disk.data; this.settings = { ...DEFAULTS, ...(s.settings || {}) };
    // the day moves now: an old save that only ever had the old starting time gets the moving one
    if (s.settings && s.settings.weather === undefined && this.settings.time === 'golden') this.settings.time = 'cycle'; this.records = { best: 0, bestAir: 0, topSpeed: 0, longGrind: 0, bill: 0, gaps: {}, visited: {}, dares: {}, total: 0, seen: {}, secrets: {}, races: {}, bottles: {}, dug: {}, palms: 0, ...(s.records || {}) }; this.sharp = s.sharp; this.marker = null;
    /** 'loading' | 'title' | 'play' | 'pause' | 'replay' */
    this.state = 'loading'; this.still = 0; this.inp = emptyInput(); this.acc = 0; this.last = 0; this.slow = 1; this.area = ''; this.zoneT = 0; this.saveT = 0;
  }

  async boot(state = {}) {
    const q = new URLSearchParams(location.search), canvas = document.getElementById('view');
    this.r = new Renderer(canvas, { quality: this.settings.quality, preserve: q.has('shot') }); if (this.sharp?.i >= 0 && this.sharp.i < 6) Object.assign(this.r.pacer, this.sharp);      // begin where this phone ended up last time
    this.audio = new AudioEngine(this); this.ui = new UI(this, document.getElementById('ui'));
    const tick = () => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = ok; requestAnimationFrame(() => c.port2.postMessage(0)); setTimeout(ok, 120); });
    this.data = await buildWorld({ only: q.get('parts')?.split(','), onProgress: (k, label) => { this.ui.progress(k, label); return tick(); } });
    const d = this.data; this.world = d.world; this.skyrails = new SkyRails(this.world, this.r.scene, d.b.edges); this.races = new Races(this.world, this.r.scene); this.spawns = d.spawns; this.r.setWorld(d); this.r.setTime(this.settings.time);
    this.combo = new Combo(); this.combo.best = this.records.best; this.combo.onChange = (e) => this._combo(e);
    this.sk = new Skater(this.world, { lifts: d.lifts, gaps: d.gaps, bounds: OCEAN, assist: this.settings.assist ? 1 : 0, goofy: this.settings.goofy, swims: true });
    this.body = new SkaterView(this.r, this.world, { look: this.settings.look, top: this.settings.top }); this.cam = new FollowCamera(this.r.camera, this.world); this.cam.soft = calm(); this.life = new Life(this.r, d); this.life.enable(this.settings.traffic); this.life.onEvent = (m) => this.audio.life(m); this.fx = new Effects(this.r); this.horses = new Horses(this.world, this.life); this.rides = new Rides(this.world, this.life, d.pads); this.whales = new Whales(this.world, { chunks: d.chunks, bounds: BOUNDS }); this.whales.on = this.settings.whales; this.whaleView = new WhaleView(); this.r.scene.add(this.whaleView.batch.mesh, this.whaleView.ruins.mesh); this.whaleView.holes = this.whales.craters.list; this.life.sea = this.whaleView; this.life.pod = this.whales; this.sk.steeds = [...this.horses.list, ...this.rides.list];
    this.tribes = new Tribes(this.r.scene, this.world); this.river = new RiverView(this.r.scene); this.snakes = new Snakes(this.world); this.snakeView = new SnakeView(this.r.scene, this.snakes.list.length); this.war = new War(this.world); this.warView = new WarView(this.r.scene); this.sealife = new SeaLife(this.world, this.r.scene); this.deep = new Deep(this.r.scene); this.floor = new SeaFloor(this.r.scene); this.ocean = new Ocean(this.r.scene); this.hunters = new Predators(); this.hunterView = new PredatorView(this.r.scene); this.tsunami = new Tsunami(this.world, this.r.scene); this.fishing = new Fishing(this.world, this.r.scene, d.pads.concat(REACHES.map((R) => { const q = stall(R); return { p: [q.x + 2.5, WALK.y, q.z - 3.2], r: 0 }; })), this.records, (e) => this._fishing(e), this.sealife); this.spear = new Spear([this.sealife, this.ocean], this.hunters); this.spearView = new SpearView(this.r.scene); this.gear = new Gear(d.pads, ISLES); this.gearView = new GearView(this.r.scene, this.gear.list); this.chaos = new Chaos(this.world, { bounds: BOUNDS, whales: this.whales }); this.chaos.on = this.settings.chaos; this.mayhem = new MayhemView(); this.mayhem.chaos = this.chaos; this.r.scene.add(...this.mayhem.meshes); this.life.extra = this.chaos;
    this.locals = new Locals(this.r, d, { look: this.settings.look }); this.locals.on = this.settings.locals; this.locals.onEvent = (m) => { if (m.type === 'talk') this.ui.event(m); else this.audio.life(m); };
    this.pocket = new Drops(this.world, d.b.edges, (chunks) => this.r.addChunks?.(chunks) ?? (() => {})); this.walk = new Boardwalk(this.world, (chunks) => this.r.addChunks(chunks), () => this.pocket._edges()); this.pocket.more = () => this.walk.edges().concat(this.places?.edges() || []);
    this.places = new Places(this.world, { draw: (c) => this.r.addChunks(c), add: (o) => this.r.scene.add(o), remove: (o) => o.removeFromParent(), glows: (g) => makeGlows(g), changed: () => { this.pocket._edges(); this.sk.lifts = d.lifts.concat(this.places.lifts || []); this.sk.gaps = d.gaps.concat(this.places.gaps || []); } });
    this.places.boot(); this.street = new Street(this, this.r.scene, this.world, this.life.crowd.ways); this.palms = new Palms(this); this.spawns = d.spawns.concat(this.places.spawns(), this.skyrails.spawns(), this.races.spawns()); this.pets = new Pets(this, this.r.scene); this.treasure = new Treasure(this.world, this.r.scene, this.records, this.spawns); this.opensea = new OpenSea(this, this.r.scene); this.packs = new PackView(this); this.weather = new Weather(this, this.r.scene); this.passport = new Passport(this.records); this.jobs = new Jobs(this.records); this.folk = new Folk(this, this.r.scene); this.beacon = beacon(); this.r.scene?.add(this.beacon); this.critters = new Critters(this, this.r.scene); this.spectacle = new Spectacle(this, this.r.scene); this.wildlife = new Wildlife(this, this.r.scene); this.rail = new Rail(); this.sk.steeds.push(...this.rail.list); this.railView = new RailView(this.r.scene); this.belugaView = new BelugaView(this.r.scene); this.crater = new CraterView(this.r.scene); this.rec = new Replay(this.sk, this.world); this.goals = new Dares(this.records.dares);
    d.b = null;                                             // the builder's own copy of the city is no longer needed: tens of megabytes on a phone
    this.prev = this.sk.snapshot({}); this.cur = this.sk.snapshot({}); this.view = this.sk.snapshot({});
    const at = state.at || (this.spawns.length ? { spawn: this.spawns[0].id } : { p: [0, 0.2, 0], yaw: 0 }); this.place(at);
    addEventListener('resize', () => this.resize()); this.resize(); let shown = false, away = false; const seen = () => { this.last = this.still = 0; const gone = away || document.hidden; if (gone) { this.save(); if (this.state === 'play') this.pause(); } this.audio.suspend(gone); };
    document.addEventListener('visibilitychange', seen); if (globalThis.IntersectionObserver) (this.watch = new IntersectionObserver((l) => { const on = l[l.length - 1].isIntersecting; shown = shown || on; if (away !== (shown && !on)) { away = !away; seen(); } })).observe(canvas);      // the page around the game can put it out of sight without hiding the tab
    canvas.addEventListener('webglcontextrestored', () => { this.still = 0; });
    this.ui.progress(0.97, 'Tuning the sunset'); await tick(); await this.r.warm({ x: this.view.p[0], y: this.view.p[1], z: this.view.p[2] });
    await Promise.race([this.disk.old.then((o) => { if (o) { this._restore(o); this.save(); } this.disk.open(); }).catch(() => {}), new Promise((ok) => setTimeout(ok, 2000))]);
    this.state = 'title'; this.ui.progress(1, 'Ready'); this.ui.ready(state); requestAnimationFrame((t) => this.frame(t));
  }

  // ------------------------------------------------------------------ things the menus call
  start() { this.audio.unlock(); this.state = 'play'; this.last = 0; }
  pause() { if (this.state === 'play') { this.state = 'pause'; this.ui.paused(true); this.audio.duck(true); } }
  resume() { if (this.state === 'pause') { this.audio.unlock(); this.state = 'play'; this.last = 0; this.ui.paused(false); this.audio.duck(false); } }
  /** where: {spawn: id} | {p, yaw (radians), speed, foot} | {marker: true}. foot: arrive walking. */
  place(where) {
    let s = where; if (where.spawn) { const q = this.spawns.find((x) => x.id === where.spawn); if (!q) return; s = { p: q.p, yaw: q.yaw * Math.PI / 180 }; this.records.visited[q.id] = 1; } else if (where.marker) { if (!this.marker) return; s = this.marker; }
    this.combo.bank(); this.walk.update(s.p, true); this.places.update(s.p, true); this.sk.respawn({ p: v3(...s.p), yaw: s.yaw, speed: s.speed || 0 }); if (s.foot) hopOff(this.sk); this.sk.drain(); this._jumped(); this.goals.event(PLACED, this.view); this.ui.event(PLACED);
  }
  /** Next to the nearest horse, on foot, ready to climb on. */
  toHorse() { const h = this.horses.nearest(this.view.p, this.view.mount); if (h) this.place({ ...this.horses.beside(h), foot: true }); return h; }
  _fishing(e) { if (this.settings.buzz && (e.type === 'bite' || e.type === 'caught' || e.type === 'gotRod')) buzz(e.type === 'bite' ? 'heavy' : 'medium'); this.ui.event(e); this.audio.event(e, this.view); this.fx.event(e, this.view); if (e.type === 'caught' || e.type === 'gotRod') this.save(); }
  /** One thrust of the sword, under water. */
  stab() { if (this.state !== 'play') return; for (const e of this.spear.stab(this.sk, this.records)) { if (this.settings.buzz && (e.type === 'speared' || e.type === 'bounced')) buzz(e.type === 'speared' ? 'medium' : 'heavy'); this.ui.event(e); this.audio.event(e, this.view); this.fx.event(e, this.view); if (e.type === 'speared') this.save(); } }
  /** Is the player out on the Long Walk, where nothing is allowed to go wrong? peaceful() in world/farsea.js says where. */
  get peace() { const p = this.sk?.p; return !!p && peaceful(p[0], p[2]); }
  /** Trouble was asked for out there: say why none comes. */
  _declined() { if (!this.peace) return false; this.ui.event({ type: 'note', text: 'The Long Walk keeps the peace. Head ashore for trouble.', icon: 'walk' }); return true; }
  rainWhales() { if (!this._declined()) this.whales.summon(); }
  callTsunami() { return !this._declined() && this.tsunami.summon(); }
  /** To Port Sunflower, with a raid on the way. */
  toFront() { if (Math.hypot(this.sk.p[0] - FRONT.x, this.sk.p[2] - FRONT.z) > 600) this.place({ spawn: 'north' }); this.war.call(); }
  /** Life on the islands: the tribes speak up, and the volcano does not care to be stood in. */
  _isles(dt) {
    const T = this.tribes; T.step(dt, this.sk);
    for (const e of T.drain()) { this.ui.event(e); if (e.type === 'lava' || e.type === 'geyser') { this.audio.event({ type: 'boing', speed: 30 }, this.view); this.cam.kick(1); if (this.settings.buzz) buzz('heavy'); } }
  }
  /** Red Kite Mesa's rattlers. */
  _snakes(dt) {
    for (const e of this.snakes.update(dt, this.sk)) { this.ui.event(e); this.audio.event(e.type === 'snakebite' ? { type: 'boing', speed: 20 } : e, this.view); if (e.type === 'snakebite') { this.cam.kick(1.1); if (this.settings.buzz) buzz('heavy'); } }
  }
  /** A bottle read, or a chest dug up. */
  _treasure(e) {
    this.ui.event(e); this.audio.event(e, this.view); if (e.type === 'dug') this.fx.party?.(this.view); this.save();
  }
  /** A gate run has started, moved on or finished. */
  _race(e) {
    if (e.type === 'race-done') {
      const R = this.records.races || (this.records.races = {}), score = Math.round(1e6 / e.time), best = R[e.id];
      e.best = !best || score > best; if (e.best) R[e.id] = score; if (e.medal === 'gold') this.records.golds = Object.assign(this.records.golds || {}, { [e.id]: 1 });
      this.fx.party?.(this.view); this.save();
    }
    this.ui.event(e); this.audio.event(e, this.view);
  }
  /** Down in the Drake it blows: spray off every crest, gusts that shove the picture, and now and then one big one. */
  _drake(dt) {
    const p = this.view.p; if (!inDrake(p[0], p[2]) || p[1] > 60 || p[1] < WATER_Y - 4) { this.gale = 0; return; }
    this.gale = (this.gale || 0) + dt; if ((this.scud = (this.scud || 0) - dt) <= 0) {
      this.scud = 0.045; const x = p[0] + (Math.random() - 0.5) * 70 - Math.sin(WAVE_YAW) * 18, z = p[2] + (Math.random() - 0.5) * 70 - Math.cos(WAVE_YAW) * 18;
      this.fx.p.burst('splash', [x, this.world.waterAt(x, z) + 0.6, z], [Math.sin(WAVE_YAW) * 17, 3.5, Math.cos(WAVE_YAW) * 17], 3, { spread: 4, up: 3, size: 2.2 }); if (Math.random() < 0.06) this.cam.kick(0.4);
    }
    if (this.gale > (this.rogueAt || 11) && this.settings.tsunami && this.tsunami.rogue(p, WAVE_YAW)) { this.gale = 0; this.rogueAt = 20 + Math.random() * 20; }
  }
  /** The raids on Northreach. They are only told about to somebody near enough to see one. */
  _war(dt) {
    const W = this.war, sk = this.sk; W.on = this.settings.war && !this.ui.tutor?.step?.side; W.update(dt, sk);
    for (const e of W.drain()) {
      this.warView.event(e);
      if (e.type === 'raid' || e.type === 'landing' || e.type === 'repelled') { if (Math.hypot(sk.p[0] - FRONT.x, sk.p[2] - FRONT.z) < 1300) { this._stamp('trouble', 'invasion', 'Invasion'); this.ui.event(e); this.audio.life({ ...e, p: [...sk.p] }); } continue; }
      if (e.type === 'blasted') { this.cam.kick(1.4); if (this.settings.buzz) buzz('heavy'); continue; }
      if (e.p) { this.audio.life(e); if (e.type === 'blast' && e.size > 1) { const d = Math.hypot(e.p[0] - sk.p[0], e.p[2] - sk.p[2]); if (d < 60) this.cam.kick(0.5 * (1 - d / 60) * e.size); } }
    }
  }
  _tsunami(dt) {
    const T = this.tsunami, sk = this.sk, calm = this.peace; T.on = this.settings.tsunami && !this.ui.tutor?.step?.side && !calm; if (calm) T.calm(); T.update(dt, sk, this.r.camera.position, this.fx.p, this.life.traffic);
    for (const e of T.drain()) { this.ui.event(e); this.audio.event(e, this.view); if (e.type === 'tsunamiHere' || e.type === 'washed') this._stamp('trouble', 'tsunami', 'Tsunami'); if (this.settings.buzz && (e.type === 'tsunami' || e.type === 'tsunamiHere' || e.type === 'washed')) buzz(e.type === 'tsunami' ? 'medium' : 'heavy'); if (e.type === 'tsunamiHere' || e.type === 'washed') this.cam.kick(e.type === 'washed' ? 1.4 : 0.8); }
    this.ui.root?.classList.toggle('drenched', T.drenched);
  }
  /** Trouble on request. */
  causeChaos(id) { return !this._declined() && this.chaos.start(id); }
  /** A game of P-A-L-M-S is played on a board: step onto it if you are walking. */
  playPalms() {
    const o = this.sk.foot; if (o?.horse || o?.swim) { this.ui.event({ type: 'note', text: 'Get back on your board first, then take them on.', icon: 'trick' }); return null; }
    if (o) hopOn(this.sk); this.races.stop?.(); return this.palms.start();
  }
  /** Who is after you out there, and what they have done about it. */
  _hunt(dt) {
    const H = this.hunters, sk = this.sk, f = sk.foot, on = this.settings.sharks && !this.ui.tutor?.step?.side && !this.peace; H.on = on && this.settings.chaos;
    const how = !on || sk.mode !== 'foot' || !f ? null : f.horse?.kind === 'squid' || f.horse?.kind === 'beluga' ? 'squid' : f.horse?.kind === 'boat' ? 'boat' : f.swim && !f.climb ? (f.dive ? 'dive' : 'swim') : null;
    const squid = this.rides.get('tiny');
    if (squid && !squid.gone && sk.mode === 'foot' && f?.swim && !f.horse && !f.climb) this._escort(dt, squid, sk.p);
    for (const e of H.update(dt, { p: sk.p, how }, squid && !squid.gone ? squid.p : null)) {
      if (e.type === 'chomp' || e.type === 'scald' || e.type === 'ram') { sk.v[0] += e.x; sk.v[1] += e.y; sk.v[2] += e.z; this.cam.kick(e.type === 'ram' ? 0.8 : 1.3); this.fx.p.burst('bubble', [e.p[0], Math.min(WATER_Y - 0.3, e.p[1] + 1), e.p[2]], [0, 1.4, 0], 26, { spread: 2.4, up: 1.4, size: 1.6 }); }
      else if (e.type === 'geyser2') { this.fx.p.burst('bubble', e.p, [0, 8, 0], 22, { spread: 1.6, up: 3, size: 2.4 }); if (Math.hypot(e.p[0] - sk.p[0], e.p[2] - sk.p[2]) < 16) { sk.v[0] += e.x; sk.v[1] += e.y; sk.v[2] += e.z; this.cam.kick(0.5); } continue; }
      else if (e.type === 'quake') this.cam.kick(1.6);
      if (e.type === 'chomp' || e.type === 'ram' || e.type === 'scald') this._stamp('trouble', 'predator', 'Something big at sea');
      this.ui.event(e); this.audio.event(e, this.view); if (this.settings.buzz && (e.type === 'chomp' || e.type === 'scald' || e.type === 'ram' || e.type === 'quake' || e.type === 'chomped')) buzz('heavy');
      if (e.type === 'chomped') { this.washUp(); break; }
    }
    if (H.gust && (how === 'swim' || how === 'dive')) { const g = H.gust; sk.v[0] += g.x * dt * 5; sk.v[1] += g.y * dt * 5; sk.v[2] += g.z * dt * 5; }
  }
  /** Once called, the squid swims along beside you for as long as you are in the water, and nothing with teeth argues. */
  _escort(dt, squid, p) {
    const dx = p[0] - squid.p[0], dz = p[2] - squid.p[2], d = Math.hypot(dx, dz);
    if (d > 10) { const k = Math.min(d - 10, 30 * dt) / d, x = squid.p[0] + dx * k, z = squid.p[2] + dz * k; if (offshore(x, z) > 14) { squid.p[0] = x; squid.p[2] = z; squid.yaw = Math.atan2(dx, dz); } }
    const want = Math.max(Math.min(SURFACE, p[1] - 2.5), seabed(squid.p[0], squid.p[2]) + 3.2); squid.p[1] += Math.max(-14 * dt, Math.min(14 * dt, want - squid.p[1])); squid.rising = undefined; squid.f = null;
  }
  /** Spat out: you come to on the nearest beach. */
  washUp() {
    const p = this.sk.p, spots = [];
    for (const I of [null, ...ISLES]) {
      const cx = (I || ISLE).x, cz = (I || ISLE).z, a = Math.atan2(p[2] - cz, p[0] - cx), edge = I ? isleRadius(I, a) : radius(a);
      for (const back of [14, 34]) { const x = cx + Math.cos(a) * (edge - back), z = cz + Math.sin(a) * (edge - back); if (this.world.raycast(x, 40, z, 0, -1, 0, 60, _ground) && _ground.y > WATER_Y + 0.2 && _ground.ny > 0.8) { spots.push({ p: [x, _ground.y, z], yaw: Math.atan2(cx - x, cz - z), d: Math.hypot(x - p[0], z - p[2]) }); break; } }
    }
    const best = spots.sort((a, b) => a.d - b.d)[0]; if (best) this.place({ p: best.p, yaw: best.yaw, foot: true }); else this.toWater();
  }
  /** Whatever else is going wrong. */
  _chaos(dt) {
    const C = this.chaos, sk = this.sk, T = this.life.traffic, calm = this.peace; if (calm && C.now.length) C.stop(sk); C.on = this.settings.chaos && !this.ui.tutor?.step?.side && !calm; C.moveTo(zoneAt(sk.p[0], sk.p[2], sk.p[1])); C.update(dt, sk, this.cam.heading); this.whales.grav = T.grav = sk.grav; T.riot = C.has('riot');
    for (const e of C.drain()) {
      if (e.type === 'smash') { if (C.has('twister')) T.toss(e.p[0], e.p[2], 11 * e.size, 13); this.whales.flatten(e, { traffic: C.has('twister') ? null : T, crowd: this.life.crowd, locals: this.locals, rides: this.rides }); continue; }
      e.p ||= [...sk.p]; this.fx.event(e, this.view); this.audio.life(e); if (e.type === 'chaos' || e.type === 'abducted' || e.type === 'dropped' || e.type === 'swept') this.ui.event(e);
      if (e.type === 'boom' || e.type === 'thud' || e.type === 'swept' || e.type === 'abducted') { const near = 1 / (1 + (Math.hypot(e.p[0] - sk.p[0], e.p[1] - sk.p[1], e.p[2] - sk.p[2]) / 26) ** 2); this.cam.kick(near * (e.size || 1)); if (this.settings.buzz && near > 0.25) feel(e); }
    }
    if (this.whales.craters.changed.size) { this.r.refresh(this.whales.craters.changed); this.whales.craters.changed.clear(); }
    this.mayhem.draw();
    const ufo = C.get('ufo'), duck = C.get('duck'); let above = 0; for (const f of this.whales.list) if (f.state === 'fall' && f.y > sk.p[1] + 8) above++;
    this.cam.gawp = Math.max(Math.min(1, above / 6), ufo?.stage === 'come' || ufo?.stage === 'beam' ? 0.9 : 0, C.has('meteors') ? 0.55 : 0, duck || C.has('twister') ? 0.35 : 0);
  }
  /** Whales, when it is that sort of weather. */
  _whales(dt) {
    const W = this.whales, sk = this.sk, calm = this.peace; W.on = this.settings.whales && !this.ui.tutor?.step?.side && !calm; W.moveTo(zoneAt(sk.p[0], sk.p[2], sk.p[1]), sk.p); if (calm) W.hush(sk.p); W.update(dt, sk, this.cam.heading); this.whaleView.list = W.list;
    let booms = 0; for (const e of W.drain()) {
      e.p ||= [...sk.p]; if (e.type !== 'whale' || ++booms < 4) this.fx.event(e, this.view); this.audio.life(e); if (e.type === 'whales' || e.type === 'rebuilt') this.ui.event(e); if (e.type !== 'whale') continue;
      W.flatten(e, { traffic: this.life.traffic, crowd: this.life.crowd, locals: this.locals, rides: this.rides }); const near = 1 / (1 + (Math.hypot(e.p[0] - sk.p[0], e.p[1] - sk.p[1], e.p[2] - sk.p[2]) / 28) ** 2); this.cam.kick(near * e.size); if (this.settings.buzz && near > 0.25) feel(e);
    }
    if (W.craters.changed.size) { this.r.refresh(W.craters.changed); W.craters.changed.clear(); }
  }
  /** Straight up to a helipad, the tallest first and the next one along each time after. */
  toRoof() { const all = [...this.data.pads].sort((a, b) => b.p[1] - a.p[1]); if (!all.length) return null; this.roof = ((this.roof ?? -1) + 1) % all.length; const q = all[this.roof], p = [q.p[0] + 2, q.p[1], q.p[2] + 1.5]; this.place({ p, yaw: Math.atan2(q.p[0] - (q.r - 5.2) - p[0], q.p[2] - 1.5 - p[2]), foot: true }); return q; }
  /** The same for the nearest 'car' or 'heli'. */
  toRide(kind) { if (RIDEKIT[kind]?.summon) return RIDEKIT[kind].summon(this); const horse = this.horses.get(kind), h = horse || this.rides.get(kind) || this.rides.nearest(this.view.p, this.view.mount, kind); if (h) this.place({ ...(horse ? this.horses : this.rides).beside(h), foot: true }); return h; }
  /** The colossal squid. It comes up under you if you are in the sea over that side already; otherwise you are taken out to meet it. You climb straight on. */
  summonSquid() {
    const v = this.view, p = v.p; if (v.kind === 'squid' && v.mount) return false;
    const there = this.world.waterAt(p[0], p[2]) > p[1] - 0.6 && offshore(p[0], p[2]) > 16 && Math.hypot(p[0] - CAVE.x, p[2] - CAVE.z) < 420;
    let x = p[0], z = p[2]; if (!there) { const a = Math.atan2(CAVE.z - ISLE.z, CAVE.x - ISLE.x) + 0.06, r = radius(a) + 66; x = ISLE.x + Math.cos(a) * r; z = ISLE.z + Math.sin(a) * r; }
    const yaw = Math.atan2(CAVE.x - CAVE.r - 60 - x, CAVE.z - z); this.place({ p: [x, SURFACE, z], yaw, foot: true });
    const sk = this.sk, h = this.rides.summon(sk.p[0], sk.p[2], yaw, sk.p[1]); h.p[1] = sk.p[1]; h.rising = undefined; if (!mount(sk)) return false; this._events(); this._jumped(); this.audio.event({ type: 'ink' }, v); return true;
  }
  /** The enormous beluga: under you if there is room where you are, or else a little way out to sea. crater: over the deep one. */
  summonBeluga(crater) {
    const v = this.view, p = v.p; if (v.kind === 'beluga' && v.mount && !crater) return false;
    let x = p[0], z = p[2], yaw;
    if (crater) { x = CRATER.x + 20; z = CRATER.z - 80; yaw = -Math.PI / 2; }
    else {
      if (!roomy(x, z)) {
        let best = null; const home = Math.atan2(p[2] - ISLE.z, p[0] - ISLE.x);
        for (let r = 150; r < 2500 && !best; r += 120) for (let i = 0; i < 16; i++) { const a = home + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.39, X = p[0] + Math.cos(a) * r, Z = p[2] + Math.sin(a) * r; if (roomy(X, Z)) { best = [X, Z]; break; } }
        [x, z] = best || [-900, -40];
      }
      yaw = Math.atan2(x - ISLE.x, z - ISLE.z);
    }
    this.place({ p: [x, WHALE_TOP, z], yaw, foot: true });
    const sk = this.sk, h = this.rides.summonBeluga(sk.p[0], sk.p[1], sk.p[2], yaw); if (!mount(sk)) { h.gone = true; return false; } this._events(); this._jumped(); this.audio.event({ type: 'belugaSong', p: [...sk.p] }, this.view); return true;
  }
  /** Out along the Long Walk. mile 0 is the beach end; 20 is the lighthouse over the Great Crater. */
  toWalk(mile) {
    const x = mile >= WALK.miles ? WALK.x1 + 22 : WALK.x0 - mile * MILE - (mile ? 0 : 3); this.mile = Math.floor(mile);
    this.place({ p: [x, WALK.y + 0.1, WALK.z], yaw: -Math.PI / 2 });
  }
  /** Straight into the worst of it: aboard the yacht in the middle of the Drake, bows to the weather. */
  toDrake() {
    const h = this.sk.steeds.find((q) => q.id === 'mortgage'), p = [-200, WATER_Y, 2240]; if (!h) return false; if (this.sk.foot?.horse === h) return true;
    h.p = [...p]; h.yaw = WAVE_YAW; h.capsized = 0; this.place({ p, yaw: WAVE_YAW, foot: true }); if (!mount(this.sk)) return false; this._events(); this._jumped(); return true;
  }
  /** On to the platform in town, with the train in and its doors open. */
  toTrain(line) {
    const h = this.rail.get(line), L = LINES[h.line], st = L.stations[0]; if (this.sk.foot?.horse === h) return null;
    const q = platform(st), yaw = Math.atan2(st.tan[0], st.tan[1]); this.place({ p: q, yaw, foot: true }); this.rail.park(h, 0); return { name: `${L.name}: ${st.name}`, sub: 'Tap the train button to get on.' };
  }
  /** On the planks there is always a wind at your back, or twenty miles would take all day. */
  _walkWind(dt) {
    const sk = this.sk, v = sk.v; if (sk.mode !== 'ground' || mileAt(sk.p[0], sk.p[1], sk.p[2]) < 0) return;
    const sp = Math.abs(v[0]); if (sp > 4 && sp < 31 && Math.abs(v[2]) < sp * 0.4) v[0] += Math.sign(v[0]) * 4.5 * dt;
  }
  _miles() {
    const p = this.view.p, m = mileAt(p[0], p[1], p[2]); if (m < 0) return; const k = m > WALK.miles - 0.01 ? WALK.miles : Math.floor(m);
    if (k !== this.mile && k > 0) this.ui.event({ type: 'mileAt', m: k }); this.mile = k;
  }
  /** To the water's edge: the nearest good place to get in. */
  toWater() { const p = this.view.p, d = (q) => Math.hypot(q[0] - p[0], q[2] - p[2]), q = SHORES.reduce((a, b) => (d(b) < d(a) ? b : a)); this.place({ p: q, yaw: q[3] * Math.PI / 180, foot: true }); }
  /** Go to where a dare starts. The flag then leads back there for another go. */
  toDare(id) {
    const at = this.goals.all.find((d) => d.id === id)?.at, q = typeof at === 'string' ? this.spawns.find((s) => s.id === at) : at && { p: at, yaw: at[3], speed: at[4] }; if (!q) return;
    this.marker = { p: v3(q.p[0], q.p[1], q.p[2]), yaw: q.yaw * Math.PI / 180, speed: q.speed }; if (q.id) this.records.visited[q.id] = 1; this.place({ marker: true }); this.ui.event(DARED);
  }
  setMarker() { const k = this.sk, s = k.n[1] > 0 && (k.mode === 'ground' || k.mode === 'foot' && !k.foot.climb && !k.foot.swim && k.foot.air <= 0) && this.world.waterAt(k.p[0], k.p[2]) < k.p[1] ? { p: k.p, f: k.f } : k.safe; this.marker = { p: v3(...s.p), yaw: Math.atan2(s.f[0], s.f[2]) }; this.ui.event(MARKER); this.audio.event(MARKER, this.view); }
  /** Change one setting and remember it. */
  set(k, v) {
    this.still = 0; this.settings[k] = v; if (k === 'time') this.r.setTime(v); else if (k === 'goofy') this.sk.goofy = v; else if (k === 'assist') this.sk.assist = v ? 1 : 0; else if (k === 'look') { this.body.setLook(v); this.locals.me(v); } else if (k === 'top') this.body.setLook(this.body.look, v); else if (k === 'quality') this.r.setQuality(v); else if (k === 'music' || k === 'sfx') this.audio.volumes(this.settings); else if (k === 'station') this.audio.station(v); else if (k === 'traffic') this.life.enable(v); else if (k === 'locals') this.locals.enable(v); else if (k === 'whales') this.whales.on = v; else if (k === 'chaos') { this.chaos.on = v; if (!v) this.chaos.stop(this.sk); } this.save();
  }
  save() { const q = this.r?.pacer; if (q?.held > 20) this.sharp = { i: q.i, thin: q.thin }; this.disk.put({ settings: this.settings, records: this.records, sharp: this.sharp }); }
  /** A save that claude.ai kept: the better of each record, and the settings if this browser had none and nobody has touched them yet. */
  _restore(o) {
    const best = (a, b) => { for (const k in b) a[k] = typeof b[k] === 'number' ? Math.max(a[k] || 0, b[k]) : best(a[k] || {}, b[k]); return a; }; best(this.records, o.records); this.treasure?._pins(); this.combo.best = this.records.best; this.goals._list();
    if (o.settings?.weather === undefined && o.settings?.time === 'golden') delete o.settings.time;                      // an old save: the day moves now
    if (!this.disk.had) for (const k in o.settings) if (k in DEFAULTS && this.settings[k] === DEFAULTS[k] && o.settings[k] !== DEFAULTS[k]) this.set(k, o.settings[k]); this.ui.touch?.swap();
  }
  get times() { return TIMES; }
  resize() { this.still = 0; this.r.resize(); this.portrait = this.r.h > this.r.w; this.ui.resize(this.r.w, this.r.h); }

  // ------------------------------------------------------------------ pocket ramps, replay, dares
  get drops() { return DROPS; }
  get dropCount() { return this.pocket.count; }
  /** Put a ramp down ahead of the skater, or a little nearer or further if that spot is taken. */
  drop(id) {
    const v = this.view, sp = Math.min(16, v.speed), yaw = v.speed > 1 ? Math.atan2(v.v[0], v.v[2]) : Math.atan2(v.f[0], v.f[2]); if (v.mode !== 'ground' && v.mode !== 'foot' || v.swim) return false;
    for (const gap of [4 + sp * 0.9, 3 + sp * 0.6, 7 + sp * 1.2, 11 + sp]) if (this.pocket.put(id, v.p, yaw, gap)) { this.ui.event({ type: 'dropped', id }); return true; } return false;
  }
  clearDrops() { this.pocket.clear(); }
  get canReplay() { return !!this.rec && this.rec.length > 1.5; }
  get replay() { return this.state === 'replay' ? this.rec.state : null; }
  get replayCams() { return REPLAY_CAMS; }
  startReplay() {
    if (!this.canReplay || (this.state !== 'play' && this.state !== 'pause')) return false; this.back = this.state; this.state = 'replay';
    this.rec.start({ reset: () => this.body.reset(), event: (e, v) => { this.body.event(e, v); this.audio.event(e, v); this.fx.event(e, v); } }); this.locals.startReplay(); this.audio.duck(false); return true;
  }
  replaySet(o) { if (this.state === 'replay') { this.rec.set(o); this.locals.replaySet(o.t === undefined ? o : { ...o, t: this.rec.state.t }); } }
  stopReplay() { if (this.state !== 'replay') return; this.state = this.back; this.last = 0; this.audio.duck(this.state === 'pause'); this.body.reset(); this.life.rewind(); this.locals.stopReplay(); if (this.cur.mode === 'bail') this.stand(); else { this._blend(1); this.cam.snap(this.view); } }
  get dares() { return this.goals ? this.goals.list : []; }
  _dares(list) { for (const e of list) { if (this.settings.buzz) feel(e); this.ui.event(e); this.audio.event(e, this.view); this.fx.party(this.view); this.save(); } }
  resetRecords() { Object.assign(this.records, { best: 0, bestAir: 0, topSpeed: 0, longGrind: 0, bill: 0, gaps: {}, visited: {}, total: 0, seen: {}, secrets: {}, races: {}, bottles: {}, dug: {}, palms: 0 }); this.palms?.stop(true); this.treasure?._pins(); this.goals.reset(); this.combo.best = 0; this.save(); }

  // ------------------------------------------------------------------ loop
  frame(now) {
    requestAnimationFrame((t) => this.frame(t)); if (this.manual) return;
    const ms = this.last ? now - this.last : 16.7; this.last = now; if (this.state !== 'pause' && !(self !== top && (this.state === 'title' || this.ui.wake))) this.r.pace(ms);      // an iPhone runs a frame nobody has touched yet at half speed: that says nothing about the phone
    this.tick(Math.min(ms / 1000, 0.1)); this.draw(Math.min(ms / 1000, 0.1));
  }
  tick(dt) {
    if (this.state !== 'play') return; this.ui.input(this.inp, dt, this.view); this.inp.yaw = this.cam.heading; this.acc = Math.min(this.acc + dt * this.slow, 0.12); const sk = this.sk;
    while (this.acc >= STEP) { this.acc -= STEP; G.uSeaT.value = this.world.seaT = (this.world.seaT + STEP) % 3600; const t = this.prev; this.prev = this.cur; this.cur = t; this.walk.update(sk.p); this.places.step(STEP, this.packs.hooks); this.rail.step(STEP, sk); this._walkWind(STEP); sk.step(STEP, this.inp); this.skyrails.step(sk); for (const e of this.races.step(sk, STEP)) this._race(e); const dig = this.treasure.step(sk); if (dig) this._treasure(dig); this.gear.step(STEP, sk); this.inp.flick = null; this.inp.jump = this.inp.hop = this.inp.ride = false; sk.snapshot(this.cur); if (this._events()) { this.sk.snapshot(this.cur); this.sk.snapshot(this.prev); } this.rec.record(); this.locals.step(sk); }
    for (const e of this.rail.drain()) { this.ui.event(e); this.audio.event(e, this.cur); }
    this.places.update(sk.p); this._hunt(dt * this.slow); this.spear.step(dt * this.slow);
    this._blend(this.acc / STEP);
    this._plunge(); const v = this.view; if (v.mode === 'bail' && this.body.settled(v) && (v.bailT > 2.6 || (v.bailT > 0.7 && this.ui.wantsUp()))) this.stand();
    this.combo.tick(dt * this.slow, v.mode === 'grind' || v.manual || v.tow || v.slide || v.wallride || v.mode === 'air' || v.groundT < 0.15); this.records.topSpeed = Math.max(this.records.topSpeed, v.mode === 'bail' || v.mode === 'foot' ? 0 : v.speed);
    this._whales(dt * this.slow); this._chaos(dt * this.slow); this._tsunami(dt * this.slow); this._isles(dt * this.slow); this._snakes(dt * this.slow); this._drake(dt * this.slow); this._war(dt * this.slow); this._area(dt); if ((this.saveT += dt) > 15) { this.saveT = 0; this.save(); }
  }
  stand() { this.sk.respawn('here'); this._events(); this._jumped(); }
  /** The skater is somewhere new: forget the motion so far and look at them afresh. */
  _jumped() { this.rec.cut(); this.body.reset(); this.sk.snapshot(this.cur); this.sk.snapshot(this.prev); this._blend(1); this.cam.snap(this.view); }
  /** Interpolated state for drawing. */
  _blend(k) { blend(this.view, this.prev, this.cur, k); }
  _events() { let jump = false; for (const e of this.sk.drain()) if (this._event(e)) jump = true; return jump; }
  /** Tell everyone about one event. True when it moved the skater somewhere else. */
  _event(e) {
    const jump = e.type === 'lift' || e.type === 'respawn' || e.type === 'lost'; if (jump) this.rec.cut(); this.rec.event(e); if (this.settings.buzz) feel(e); this._dares(this.goals.event(e, this.cur)); if (e.type === 'gap') this.records.gaps[e.name] = (this.records.gaps[e.name] || 0) + 1;
    if (e.type === 'skyrail') this.records.skyrides = (this.records.skyrides || 0) + 1;
    if (e.type === 'bail') { const hit = this.jobs?.slammed(); if (hit) this.ui.event({ type: 'note', text: hit.text, icon: 'close' }); }
    this.combo.onEvent(e); this.palms.event(e); if (e.type === 'hopOff') this.combo.bank(); this.body.event(e, this.cur); this.audio.event(e, this.cur); this.fx.event(e, this.cur); this.life.event(e, this.cur); this.ui.event(e);
    if (e.type === 'cannon') this.cam.kick(1.3); if (e.type === 'land') { this.cam.kick(Math.min(1, e.speed * 0.07)); this.records.bestAir = Math.max(this.records.bestAir, e.height); } if (e.type === 'grindOff') this.records.longGrind = Math.max(this.records.longGrind, e.dist); if (e.type === 'bail') this.cam.kick(e.why === 'splat' ? 1.6 : 0.9); if (e.why === 'splat') { const p = this.sk.p; if (this.world.waterAt(p[0], p[2]) < p[1] - 0.5) this.whales.crater(p[0], p[1], p[2], 2.6); this.fx.event({ type: 'boom', p: [...p], size: 0.8 }, this.cur); } if (e.type === 'lift') { this.cam.snap(this.cur); this.body.reset(); }
    return jump;
  }
  /** After a slam the simulation rests and only the body tumbles on. If it ends up in the water, that is still a splash. */
  _plunge() {
    const s = this.sk; if (s.mode !== 'bail' || s.wet || !this.body.wet) return; s.wet = 1; s.snapshot(this.cur); const p = [...this.body.focus]; p[1] = this.world.waterAt(p[0], p[2]); if (p[1] > -1e3) this._event({ type: 'splash', after: true, speed: 9, p, v: [0, -9, 0] });
  }
  _combo(e) { if (e.type === 'bank') { this.records.total += e.value; if (e.isBest) this.records.best = e.value; if (e.value > 4000) this.fx.party(this.view); this.street.cheer(this.view.p, e.value); if (e.value > 1500) this.locals.cheer(this.sk); this.life.event(e, this.view); this._dares(this.goals.event(e, this.view)); } this.ui.combo(e); this.audio.combo(e); }
  _area(dt) {
    if ((this.zoneT -= dt) > 0) return; this.zoneT = 0.25; this._dares(this.goals.tick(this.view)); for (const q of this.spawns) if (!this.records.visited[q.id] && Math.abs(q.p[0] - this.view.p[0]) < 24 && Math.abs(q.p[2] - this.view.p[2]) < 24 && Math.abs(q.p[1] - this.view.p[1]) < 14) this.records.visited[q.id] = 1;
    this._waters(); this._miles(); this._stamps(this.passport.look(this));
    // crossing into a part of the map: say what it is known for. The islands' cards stand in for their plain name cards.
    const zone = zoneAt(this.view.p[0], this.view.p[2], this.view.p[1]); if (zone && zone !== this.zoneWas) { const first = this.zoneWas === undefined; this.zoneWas = zone; if (!first) { if (zone.id !== 'city') this.skipArea = zone.name; this.ui.event({ type: 'zone', name: zone.id === 'city' ? 'Back in town' : zone.name, sub: zone.sub }); } } else if (this.zoneWas === undefined) this.zoneWas = null;
    const p = this.view.p, inside = (b) => p[0] > b[0] && p[1] > b[1] && p[2] > b[2] && p[0] < b[3] && p[1] < b[4] && p[2] < b[5], z = this.data.zones.find((q) => inside(q.box)) || AREAS.find((q) => inside(q.box)), name = z ? z.name : ''; if (name && name !== this.area) { const first = !this.area; this.area = name; if (!first) this.ui.event({ type: 'area', name, sub: z.sub || '' }); }      // not for the very first place: the view there should be free
  }
  /** The people about town, and the delivery you are on. */
  _jobs(live, v) {
    const J = this.jobs, near = this.folk.update(live, v.p, this.sk.speed), hud = this.ui.hud;
    if (near?.job && !J.active && !J.offered && this.asked !== near && live > 0) { this.asked = near; J.offered = J.offer(this.spawns, v.p, near.name, near.spot); this.offerFrom = near; hud?.offer(J.offered); }
    if (!near) this.asked = null;
    if (J.offered && this.offerFrom && Math.hypot(v.p[0] - this.offerFrom.p[0], v.p[2] - this.offerFrom.p[2]) > 10) this.passJob();
    for (const e of J.update(live, v)) {
      if (e.type === 'delivered') { this.ui.event({ type: 'delivered', name: e.job.to.name, pay: e.job.pay + e.tip, total: e.total }); this.audio.event({ type: 'gap', name: 'Delivered', pts: e.job.pay }, v); this.fx.party?.(v); this._stamp('feat', 'courier', 'Delivery made'); if (e.total >= 5000) this._stamp('feat', 'tycoon', 'Five thousand earned'); this.save(); }
      else if (e.type === 'late') { this.ui.event({ type: 'note', text: `Too late. ${e.job.to.name} has given up`, icon: 'close' }); this.audio.ui?.('error'); }
      else if (e.type === 'chatter') this.ui.event({ type: 'note', text: e.text, icon: 'talk' });
    }
    const j = J.active; this.beacon.visible = !!j && this.state !== 'title'; if (j) this.beacon.position.set(j.to.p[0], j.to.p[1] - 2, j.to.p[2]);
    hud?.job(this.state === 'play' ? j : null, v.p, this.cam.heading); hud?.race(this.state === 'play' ? this.races.status() : null, v.p, this.cam.heading); hud?.palms(this.state === 'play' ? this.palms.status() : null);
  }
  takeJob() { const J = this.jobs; if (!J.offered) return; J.take(J.offered); this.ui.hud?.offer(null); this.ui.event({ type: 'note', text: `${J.active.cargo.what} for ${J.active.to.name}. Follow the light`, icon: 'flag' }); this.audio.ui?.('travel'); }
  passJob() { this.jobs.offered = null; this.ui.hud?.offer(null); }
  dropJob() { if (this.jobs.drop()) { this.ui.event({ type: 'note', text: 'Delivery handed back', icon: 'close' }); this.audio.ui?.('close'); } }
  /** A delivery from anywhere, without going to look for somebody. */
  newJob() { const o = this.jobs.offer(this.spawns, this.view.p, 'Dispatch'); if (!o) return false; this.jobs.offered = o; this.takeJob(); return true; }
  /** New stamps in the passport: say so, one line for the lot. */
  _stamps(list) {
    if (!list.length) return; const name = list.length > 1 ? `${list[0].name} and ${list.length - 1} more` : list[0].name;
    this.ui.event({ type: 'note', text: `Stamped: ${name}`, icon: 'check' }); this.audio.ui?.('stamp'); this.save();
  }
  _stamp(kind, id, name) { if (this.passport.stamp(kind, id)) this._stamps([{ kind, id, name }]); }
  /** Name the stretch of sea you are on or in, and the layer you sink into. */
  _waters() {
    const v = this.view, p = v.p, squid = (v.kind === 'squid' || v.kind === 'beluga') && !!v.mount, wet = !!v.swim || squid || v.kind === 'boat' && !!v.mount, at = wet ? placeAt(p[0], p[2]) || (p[1] > -20 ? moodAt(p[0], p[2]) : null) : null;
    if (!wet) this.sea = null; else if (at && at !== this.sea) { this.sea = at; this.ui.event({ type: 'place', name: at.name, sub: v.dive || squid ? at.sub : 'Right underneath you. Dive and look' }); }
    const L = (v.dive || squid) && this.floor.water.k > 0.7 ? this.floor.water.layer : null; if (L && L !== this.layer) { this.layer = L; this.ui.event({ type: 'place', name: L.name, sub: 'The water changes here' }); } else if (!v.dive && !squid) this.layer = null;
  }
  draw(dt) {
    if (this.state === 'replay') return this._drawReplay(dt);
    const v = this.view, live = this.state === 'play' ? dt * this.slow : 0; this.body.update(live, v); this.spearView.update(v, this.body); this.horses.update(live || (this.state === 'title' ? dt : 0), v); this.rides.update(live, v); this.life.update(this.state === 'pause' ? 0 : dt * this.slow, v); if (live > 0) this.life.note(this.rec.clock(this.acc / STEP)); this.locals.update(live, this.acc / STEP, v, this.r.camera); this.fx.update(live, v); this.sealife.update(this.state === 'pause' ? 0 : dt * this.slow, this.r.camera.position, v.p, this.r.particles); this.fishing.update(this.state === 'play' ? dt * this.slow : 0, v, this.state === 'play' || this.state === 'pause');
    if (this.state === 'title' && !this.freeCam) this._attract(dt); else if (!this.freeCam) this.cam.update(this.state === 'pause' ? 0 : dt * this.slow, v, { focus: v.mode === 'bail' ? this.body.focus : null, portrait: this.portrait });
    this.audio.update(dt, v, this); this.ui.frame(dt, v); this.still = this.state === 'pause' && !this.freeCam ? this.still + 1 : 0;
    this.tribes.update(live, this.r.camera.position, v.p, this.sk.speed); this.snakeView.update(this.r.camera.position, this.snakes.list); this.warView.update(this.state === 'pause' ? 0 : dt * this.slow, this.r.camera.position, this.war); if (this.river.update(live, this.r.camera.position, this.fx.p)) this.ui.root?.classList.add('drenched'); else if (!this.tsunami.drenched) this.ui.root?.classList.remove('drenched'); this._sea(live, v);
    this.packs.draw(live, dt, v); this.weather.update(live, this.r.camera.position); this._jobs(live, v); this.critters.update(live, v.p, this.sk.speed, !!v.mount && v.kind !== 'horse', this.weather.base.night, this.r.camera.position); this.spectacle.update(live, v, this.r.camera.position, this.weather.base.night);
    this.pets?.update(live, v); this.pets?.draw(this.r.camera.position, v.p); this.street.update(live, v.p); this.palms.step(live); this.wildlife.update(live, v.p, this.sk.speed, !!v.mount && v.kind !== 'horse', this.weather.base.night, this.r.camera.position); this.races.draw(this.r.camera.position); this.treasure.draw(live, this.r.camera.position); this.opensea.update(live, v.p, this.r.camera.position, [Math.sin(this.cam.heading), Math.cos(this.cam.heading)], this.sk.speed);
    if (!(this.still > 3)) this.r.render(dt, _p(v.mode === 'bail' ? this.body.focus || v.p : v.p));      // the picture under the menu stays as it is, and the phone cool
  }
  /** Under the water: the light, the floor, and whoever is swimming about on it. */
  _sea(dt, v) {
    const eye = this.r.camera.position, squid = v.kind === 'squid' && !!v.mount, diver = v.dive && !v.mount ? this.body.headAt(this.head || (this.head = [0, 0, 0])) : null;
    const big = v.kind === 'beluga' && !!v.mount;
    this.deep.update(dt, eye, v.p, squid, this.fx.p, diver); this.hunterView.update(dt, eye, this.hunters.list); this.floor.update(dt, eye, this.fx.p);
    // near the boardwalk the built things stay drawn, so its piles are there to be seen from under water
    this.r.sunk = this.floor.open && !(eye.y > -60 && eye.x < WALK.x0 && Math.abs(eye.z - WALK.z) < 220);
    if (big) G.uLamp.value.set(v.p[0], v.p[1] + 4, v.p[2], clamp01((WATER_Y - 0.6 - v.p[1]) / 4));
    this.crater.update(dt, eye, v.p); for (const e of this.crater.drain()) this.ui.event(e);
    this.belugaView.update(this.rides.get('marshmallow'), eye); this.railView.update(this.rail, eye, v.kind === 'train' && v.mount ? v : null);
    for (const e of this.ocean.update(dt, eye, v.p, this.state === 'play' && (!!v.swim || squid || big), this.records.seen, this.deep.who)) {
      if (e.type === 'zap' && this.peace) continue;      // no stings beside the walk
      this.ui.event(e);
      if (e.type === 'spotted') { this.audio.event({ type: 'bite' }, v); this.save(); } else if (e.type === 'zap' && !squid && !big) { this.sk.v[0] += e.x * 8; this.sk.v[2] += e.z * 8; this.cam.kick(0.9); this.audio.event({ type: 'boing', speed: 16 }, v); if (this.settings.buzz) buzz('heavy'); }
    }
  }
  /** What the log of sea creatures holds: [name, met?, rare?] for each. */
  get seaLog() { return Object.entries(LOG).map(([id, L]) => [L.name, !!this.records.seen[id], L.rare]); }
  get species() { return SPECIES; }
  /** Over the side at a place on the sea floor chart, already under. */
  diveAt(x, y, z, yaw = Math.atan2(30 - x, -40 - z)) { this.place({ p: [x, y, z], yaw, foot: true }); }
  _drawReplay(dt) {
    const r = this.rec, s = r.state, v = r.update(dt), live = s.playing ? dt * s.speed : 0; this.pets?.hide(); if (this.tsunami.mesh) this.tsunami.mesh.visible = false; this.warView.hide(); this.ui.root?.classList.remove('drenched'); this.whaleView.list = []; this.mayhem.chaos = null; this.mayhem.draw(); this.mayhem.chaos = this.chaos; this.body.update(live, v); this.horses.update(live, v, (h) => r.steed(h)); this.rides.update(live, v, (h) => r.steed(h)); this.life.rewind(r.i); this.life.update(live, v); this.locals.drawReplay(dt, this.r.camera); this.fishing.update(0, v, false); this.sealife.update(live, this.r.camera.position, v.p, this.r.particles); this.fx.update(live, v); const focus = v.mode === 'bail' ? this.body.focus : null;
    r.camera(this.r.camera, this.cam, dt, focus, this.portrait); this.tribes.update(live, this.r.camera.position, v.p); this._sea(live, v); this.audio.update(dt, v, this); this.ui.frame(dt, v); this.r.render(dt, _p(focus || v.p));
  }
  /** Slow orbit round the skater behind the title. */
  _attract(dt) { this.t0 = (this.t0 || 0) + dt; const p = this.view.p, a = Math.atan2(this.view.f[0], this.view.f[2]) + 2.5 + Math.sin(this.t0 * 0.12) * 0.7, c = this.r.camera; c.position.set(p[0] + Math.sin(a) * 5.2, p[1] + 1.5, p[2] + Math.cos(a) * 5.2); c.up.set(0, 1, 0); c.lookAt(p[0], p[1] + 1.25, p[2]); if (c.fov !== 52) { c.fov = 52; c.updateProjectionMatrix(); } }
}
const PLACED = { type: 'placed' }, MARKER = { type: 'marker' }, DARED = { type: 'marker', dare: true };
const _q = { x: 0, y: 0, z: 0 }, _p = (p) => { _q.x = p[0]; _q.y = p[1]; _q.z = p[2]; return _q; };

const game = new Game(); globalThis.__wp = game;
const start = (s) => game.boot(s || {}).catch((e) => { console.error(e); const n = document.getElementById('fail'); if (n) { n.hidden = false; n.querySelector('p').textContent = /webgl/i.test(e.message) ? 'This browser could not start 3D graphics (WebGL 2). Try Safari on iOS 15 or newer.' : 'Something went wrong while loading. Reload the page to try again.'; } });
const hot = globalThis.claude?.hot; hot?.snapshot?.(() => (game.sk ? { at: { p: [...game.sk.safe.p], yaw: Math.atan2(game.sk.safe.f[0], game.sk.safe.f[2]) }, playing: game.state === 'play' } : {}));
if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
