// Everything that floats over the ride. Text is written only when it changes; all motion is transform and opacity.
import { RIDEKIT } from '../packs/registry.js';
import { h, text, num, play, onTap, ICON } from './dom.js';
import { clockText, distText, bearingDeg } from '../jobs.js';
import { billFor, billCard } from './bill.js';
import { WATER_Y } from '../world/layout.js';

const SPEEDS = [18, 24, 30, 36, 42], SPEED_WORDS = ['Quick', 'Rapid', 'Ludicrous', 'Illegal', 'Airworthy'];
/** Boats and boards that are not just 'the boat'. */
const CRAFT = { surf: ['Take the surfboard', 'Press H to take the board', 'RB to take the board', 'Tap the surf button. Paddle out past the break and wait for a big one'], speed: ['Take the speedboat', 'Press H to take the speedboat', 'RB to take the speedboat', 'Tap the boat button. Fast. Very fast'], yacht: ['Board the yacht', 'Press H to board the yacht', 'RB to board the yacht', 'Tap the boat button. Big, slow, and it can capsize'], tanker: ['Take the tanker', 'Press H to take the tanker', 'RB to take the tanker', 'Tap the boat button. Enormous, and in no hurry'], kayak: ['Take the kayak', 'Press H to take the kayak', 'RB to take the kayak', 'Tap the boat button to paddle'] };
const NEAR = { beluga: ['Ride the beluga', 'Press H to ride the beluga', 'RB to ride the beluga', 'Tap the whale button to climb on'], train: ['Get on the train', 'Press H to get on the train', 'RB to get on the train', 'Tap the train button to get on'], boat: ['Take the boat', 'Press H to take the boat', 'RB to take the boat', 'Tap the boat button to cast off'], squid: ['Ride the squid', 'Press H to ride the squid', 'RB to ride the squid', 'Tap the squid button to climb aboard'], horse: ['Ride the horse', 'Press H to ride the horse', 'RB to ride the horse', 'Tap the horse button to ride'], car: ['Drive the car', 'Press H to drive the car', 'RB to drive the car', 'Tap the car button to drive'], heli: ['Fly the helicopter', 'Press H to fly the helicopter', 'RB to fly the helicopter', 'Tap the helicopter button to fly'], glider: ['Take the hang glider', 'Press H to pick up the hang glider', 'RB to pick up the hang glider', 'Tap the glider button to pick it up'], chute: ['Open the parachute', 'Press H to open the parachute early', 'RB to open the parachute early', 'Falling. Tap the parachute button, or you will hit the ground'], cut: ['Drop the parachute', 'Press H to drop the chute and fall again', 'RB to drop the chute and fall again', 'Tap the chute button to drop it and fall again'] };
NEAR.surf = CRAFT.surf;
const airWord = (m) => (m >= 14 ? 'Low Orbit' : m >= 9 ? 'Huge Air' : m >= 5.5 ? 'Big Air' : 'Nice Air');

const runTime = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor(t * 10 % 10)}`;

export class Hud {
  constructor(ui) {
    for (const K of Object.values(RIDEKIT)) ICON[K.kind] ||= K.icon;      // the add-on vehicles bring their own
    this.ui = ui; const g = ui.g, tool = (icon, label, fn, hold) => { const b = h('button', { class: 'tool', type: 'button', 'aria-label': label, svg: ICON[icon] }); onTap(b, fn, hold); return b; };
    this.root = h('div', { class: 'hud' },
      h('div', { class: 'corner' }, h('div', { class: 'score' }, this.score = h('b', { class: 'ol' }, '0')), this.fast = h('div', { class: 'speed' }, this.speed = h('b', { class: 'ol' }, '0'), h('i', { class: 'ol' }, 'm/s'))),
      this.tools = h('div', { class: 'tools' }, tool('pause', 'Pause and menu', () => g.pause()), this.flag = tool('flag', 'Set a marker here', () => (g.marker ? ui.retry() : g.setMarker()), () => g.setMarker()), this.rampB = tool('ramp', 'Pocket ramps', () => this.drawer()), this.repB = tool('replay', 'Instant replay', () => ui.replayNow())),
      this.top = h('div', { class: 'top' }, this.stage = h('div', { class: 'stage', role: 'status' }), this.toastBox = h('div', { class: 'toasts', role: 'status' })),
      this.combo = h('div', { class: 'combo' }, this.live = h('div', { class: 'live' }, this.liveName = h('b', { class: 'ol' }), this.liveNum = h('i', { class: 'ol' }), this.liveUnit = h('u', { class: 'ol' }, 'm')), this.chain = h('div', { class: 'chain' }, this.names = h('div', { class: 'names ol' }), this.sum = h('div', { class: 'sum' }, this.pts = h('b', { class: 'ol' }), this.mul = h('i')), h('div', { class: 'bar' }, this.bar = h('i')))),
      this.slam = h('div', { class: 'slam' }), this.bill = h('div', { class: 'billbox' }), this.tray = h('div', { class: 'tray', hidden: true }), this.hopB = h('button', { class: 'tool hop', type: 'button', hidden: true })); onTap(this.hopB, () => { ui.hop = true; }); this.root.append(this.rodB = h('button', { class: 'tool rod', type: 'button', hidden: true, 'aria-label': 'Cast a line', svg: ICON.rod })); onTap(this.rodB, () => { ui.g.fishing?.press(ui.g.sk); }); this.rodAct = null;
    this.spearB = h('button', { class: 'tool rod spear', type: 'button', hidden: true, 'aria-label': 'Jab with the sword', svg: ICON.spear }); onTap(this.spearB, () => { ui.g.stab(); }); this.rodB.after(this.spearB);
    // down and up, held for as long as they are wanted
    const held = (icon, key, label) => { const b = h('button', { class: `tool ${icon === 'down' ? 'sink' : 'rise'}`, type: 'button', hidden: true, 'aria-label': label, svg: ICON[icon] }); let id = null; const off = () => { id = null; ui[key] = false; b.classList.remove('down'); }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (id !== null) return; id = e.pointerId; ui[key] = true; b.classList.add('down'); try { b.setPointerCapture(id); } catch { /* an old browser */ } }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, (e) => { if (e.pointerId === id) off(); }); b.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); }); addEventListener('blur', off); b.off = off; this.root.append(b); return b; };
    this.sinkB = held('down', 'downHeld', 'Dive'); this.riseB = held('up', 'upHeld', 'Swim up'); this.root.append(this.depth = h('div', { class: 'depth ol', hidden: true })); this.lastDepth = null;
    this.root.append(this.hearts = h('div', { class: 'hearts ol', hidden: true, role: 'status' }), this.flash = h('div', { class: 'ouch' })); this.lastHearts = '';
    this.root.append(this.rideB = h('button', { class: 'tool ride', type: 'button', hidden: true, 'aria-label': 'Ride the horse', svg: ICON.horse })); onTap(this.rideB, () => { ui.ride = true; }); this.calmT = 0; this.afoot = null; this.told = {};
    // a delivery: the offer somebody is making, and the one being carried
    const take = h('button', { type: 'button', class: 'btn go' }, 'Take it'), pass = h('button', { type: 'button', class: 'btn' }, 'Not now');
    onTap(take, () => g.takeJob()); onTap(pass, () => g.passJob());
    this.top.append(this.offerBox = h('div', { class: 'offer', hidden: true }, h('p', {}, this.offerWho = h('b'), this.offerWhat = h('span'), this.offerNote = h('small')), h('div', { class: 'row' }, take, pass)));
    const stop = h('button', { type: 'button', class: 'x', 'aria-label': 'Give up the delivery', svg: ICON.close }); onTap(stop, () => g.dropJob());
    this.root.append(this.jobBar = h('div', { class: 'jobbar', hidden: true }, this.jobArrow = h('i', { svg: '<svg viewBox="0 0 24 24"><path d="M12 3l7 16-7-4-7 4z" fill="currentColor"/></svg>' }), h('span', {}, this.jobName = h('b'), this.jobMeta = h('small')), stop));
    const quit = h('button', { type: 'button', class: 'x', 'aria-label': 'Stop this gate run', svg: ICON.close }); onTap(quit, () => g.races?.stop());
    this.root.append(this.raceBar = h('div', { class: 'jobbar race', hidden: true }, this.raceArrow = h('i', { svg: '<svg viewBox="0 0 24 24"><path d="M12 3l7 16-7-4-7 4z" fill="currentColor"/></svg>' }), h('span', {}, this.raceName = h('b'), this.raceMeta = h('small')), quit));
    const forfeit = h('button', { type: 'button', class: 'x', 'aria-label': 'Walk away from this game', svg: ICON.close }); onTap(forfeit, () => g.palms?.stop());
    this.root.append(this.palmsBar = h('div', { class: 'jobbar palms', hidden: true }, h('i', { svg: ICON.trick }), h('span', {}, this.palmsName = h('b'), this.palmsMeta = h('small')), forfeit));
    this.queue = []; this.shown = 0; this.lastSpeed = -1; this.speedT = 0; this.scoreV = 0; this.dist = 0; this.tier = 0; this.tierT = 0; this.nameT = 0; this.items = [];
  }
  ready() { const g = this.ui.g; this.rampB.hidden = !g.drop || !g.drops?.length; this.repB.hidden = !g.startReplay; this.scoreV = g.combo.total; text(this.score, num(this.scoreV)); this.score.hidden = !this.scoreV; }

  // ------------------------------------------------------------------ deliveries
  offer(o) {
    this.offerBox.hidden = !o; if (!o) return; const c = o.cargo;
    text(this.offerWho, o.giver === 'Dispatch' ? 'Dispatch: ' : `${o.giver}: `); text(this.offerWhat, `${c.what} to ${o.to.name}. ${distText(o.dist)}, ${clockText(o.secs)}, pays ${o.pay}`); text(this.offerNote, c.note);
    play(this.offerBox, [{ transform: 'translateY(-10px) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], 180);
  }
  /** The game of P-A-L-M-S under way, or null. */
  palms(s) {
    this.palmsBar.hidden = !s; if (!s) { this.palmsKey = ''; return; }
    const key = `${s.who}|${s.you}|${s.them}|${s.turn}|${s.call}|${s.left}|${s.tries}`; if (key === this.palmsKey) return; this.palmsKey = key;
    const l = (w) => (w ? w.split('').join('-') : 'clean');
    text(this.palmsName, `You: ${l(s.you)} · ${s.who}: ${l(s.them)}`);
    text(this.palmsMeta, s.turn === 'you-copy' ? `Land ${s.call} · ${clockText(s.left)}${s.tries < 2 ? ' · last try' : ''}` : s.turn === 'you-set' ? `Your call. Land any trick · ${clockText(s.left)}` : `${s.who} is trying it...`);
    this.palmsBar.classList.toggle('hurry', s.turn !== 'think' && s.left <= 6);
  }
  /** The gate run under way, or null. */
  race(r, p, heading) {
    this.raceBar.hidden = !r; if (!r) return;
    this.raceArrow.style.transform = `rotate(${bearingDeg(p, r.to, heading).toFixed(0)}deg)`;
    const up = Math.round(r.to[1] - p[1] - 1), level = Math.abs(up) > 7 ? ` · ${up > 0 ? 'up' : 'down'} ${Math.abs(up)} m` : '';
    text(this.raceName, `Gate ${r.i} of ${r.n}`); text(this.raceMeta, `${runTime(r.time)} · gold ${runTime(r.gold)}${level}`); this.raceBar.classList.toggle('hurry', r.time > r.gold);
  }
  /** The delivery under way, or null. p: the player; heading: the camera's. */
  job(j, p, heading) {
    this.jobBar.hidden = !j; if (!j) { this.jobKey = ''; return; }
    this.jobArrow.style.transform = `rotate(${bearingDeg(p, j.to.p, heading).toFixed(0)}deg)`;
    const key = `${j.to.id}|${distText(j.dist)}|${clockText(j.left)}|${j.pay}`; if (key === this.jobKey) return; this.jobKey = key;
    text(this.jobName, j.to.name); text(this.jobMeta, `${distText(j.dist)} · ${clockText(j.left)} · ${j.pay}`); this.jobBar.classList.toggle('hurry', j.left < 20);
  }

  // ------------------------------------------------------------------ banners: one at a time, big moments first
  banner(kind, title, sub = '', ms = 1700, rank = 1, unit = '') {
    const now = this.card?.classList; if (kind === 'area' || kind === 'fast') this.queue = this.queue.filter((b) => b.kind !== kind); this.queue.push({ kind, title, sub, ms, rank, unit }); this.queue.sort((a, b) => b.rank - a.rank); if (this.queue.length > 4) this.queue.length = 4; if (now && (now.contains('area') && rank > 1 || kind === 'fast' && now.contains('fast'))) this.shown = Math.min(this.shown, 0.01);      // a place name can wait, a huge air cannot; a new speed takes the place of the last one
  }
  _nextBanner(dt) {
    if (this.shown > 0) { this.shown -= dt; if (this.shown <= 0 && this.card) { const c = this.card; this.card = null; const a = play(c, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-14px) scale(.96)', opacity: 0 }], 220); if (a) a.onfinish = () => c.remove(); else c.remove(); } return; }
    const b = this.queue.shift(); if (!b) return; this.shown = b.ms / 1000; this.stage.textContent = '';
    this.stage.append(this.card = h('div', { class: `card ${b.kind}` }, h('b', {}, b.title, b.unit && h('small', {}, ` ${b.unit}`)), b.sub && h('span', {}, b.sub)));
    play(this.card, b.kind === 'area' ? [{ transform: 'translateX(-46px) skewX(8deg)', opacity: 0 }, { transform: 'none', opacity: 1 }] : [{ transform: 'scale(1.9) rotate(-5deg)', opacity: 0 }, { transform: 'scale(.94) rotate(.6deg)', opacity: 1, offset: 0.55 }, { transform: 'none', opacity: 1 }], b.kind === 'area' ? 380 : 340);
  }
  toast(msg, icon = 'flag', cls = '') {
    while (this.toastBox.children.length > 1) this.toastBox.firstChild.remove(); const n = h('div', { class: `toast ${cls}` }, h('span', { class: 'ic', svg: ICON[icon] }), h('span', {}, msg)); this.toastBox.append(n);
    const a = play(n, [{ transform: 'translateY(-16px)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.08 }, { transform: 'none', opacity: 1, offset: 0.92 }, { transform: 'translateY(-8px)', opacity: 0 }], cls ? 4200 : 2300, { easing: 'ease-out' }); if (a) a.onfinish = () => n.remove(); else setTimeout(() => n.remove(), 2300);
  }

  // ------------------------------------------------------------------ pocket ramps (the world nearly stops while the tray is open)
  drawer(open = this.tray.hidden) {
    const g = this.ui.g; this.tray.hidden = !open || this.rampB.hidden; this.rampB.classList.toggle('sel', !this.tray.hidden); g.slow = this.tray.hidden ? 1 : 0.12; if (this.tray.hidden) return; this.tray.textContent = '';
    this.tray.append(h('p', {}, 'Drop one in front of you'), h('div', { class: 'ramps' }, g.drops.map((d) => { const b = h('button', { type: 'button', class: 'ramp' }, h('span', { svg: rampShape(d.id) }), d.name); onTap(b, () => { this.drawer(false); if (g.drop(d.id) === false) { this.ui.sound('error'); this.toast(g.view.mode === 'ground' || g.view.mode === 'foot' ? 'No room for that here' : 'Land first, then build', 'ramp'); } else this.toast(`${d.name} ahead`, 'ramp'); }); return b; })));
    if (g.dropCount > 0 && g.clearDrops) { const b = h('button', { type: 'button', class: 'ramp clear' }, `Pack up all ${g.dropCount}`); onTap(b, () => { g.clearDrops(); this.drawer(false); }); this.tray.append(b); }
    play(this.tray, [{ transform: 'translateY(-10px) scale(.96)', opacity: 0 }, { transform: 'none', opacity: 1 }], 160);
  }

  // ------------------------------------------------------------------ events
  /** Name of what is happening right now, over the combo line. */
  say(name, hold = 0.9) { this.liveText = name; this.nameT = hold; text(this.liveName, name); text(this.liveNum, ''); text(this.liveUnit, ''); this.lastNum = ''; play(this.live, [{ transform: 'translateY(16px) scale(.6)', opacity: 0 }, { transform: 'translateY(-3px) scale(1.12)', opacity: 1, offset: 0.55 }, { transform: 'none', opacity: 1 }], 240); this.liveOn = true; }
  _ouch() { play(this.flash, [{ opacity: 0.85 }, { opacity: 0 }], 520); }
  event(e) {
    const g = this.ui.g;
    switch (e.type) {
      case 'trick': this.say((g.sk?.nollie ? 'Nollie ' : '') + (e.late ? 'Late ' : '') + e.name); break;
      case 'grab': this.say(e.name, 9); break; case 'grindOn': this.say(`${e.side} ${e.name}`, 9); this.dist = 0; break;
      case 'towOn': this.say(e.name, 9); this.dist = 0; this.towTold = true; break;
      case 'manualOn': this.dist = 0; this.manual = e.name; break; case 'manualOff': case 'grindOff': case 'grabOff': case 'towOff': this.nameT = Math.min(this.nameT, 0.5); this.manual = null; break;
      case 'land': this.nameT = Math.min(this.nameT, 0.35); if (e.height >= 3.2) this.banner('air', `${airWord(e.height)} ${e.height.toFixed(1)}`, e.height > (g.records.bestAir || 0) + 0.05 && g.records.bestAir > 0 ? 'New best' : '', 1500, 3, 'm'); break;
      case 'gap': this.banner('gap', e.name, `Gap +${num(e.pts)}`, 1900, 4); break;
      case 'dare': this.toast(`Dare done: ${e.text}`, 'check', 'dare'); break;
      case 'note': this.toast(e.text, e.icon || 'flag', 'talk'); break;
      case 'secret': this.banner('gap', 'Golden donut!', `${e.n} found so far`, 2000, 3); break;
      case 'delivered': this.banner('gap', 'Delivered!', `${e.name}. Paid ${e.pay}, ${e.total} earned`, 2400, 3); break;
      case 'talk': if (this.ui.tutor?.step?.side || !this.tray.hidden || this.toastBox.children.length) break; setTimeout(() => { if (g.state === 'play') this.toast(h('span', {}, h('b', {}, e.who), ` ${e.text}`), 'talk', 'talk'); }, (e.after || 0) * 1000); break;
      case 'area': if (this.skipArea !== e.name) this.banner('area', e.name, e.sub, 2400, 0); this.skipArea = ''; break;
      case 'pullup': this.queue = []; this.shown = Math.min(this.shown, 0.01); this.banner('pull', 'PULL!', { keys: 'Press H or Space', pad: 'Press A or RB' }[this.ui.root.dataset.input] || 'Tap the parachute button', 30000, 6); break;
      case 'chaos': this.banner('gap', e.title, e.where ? `${e.sub}. ${e.where}` : e.sub, 2400, 4); break; case 'abducted': this.toast('You are being borrowed by visitors', 'board'); break; case 'dropped': this.toast('The visitors have let go. Pull your parachute', 'chute'); break; case 'swept': this.toast('Up you go. Mind the landing', 'chute'); break;
      case 'tsunami': if (e.surf) { this.banner('gap', 'Here comes a big one', 'Stay on the board. It will pick you up', 3200, 4); break; } this.queue = []; this.shown = Math.min(this.shown, 0.01); this.banner('pull', 'TSUNAMI!', `A giant wave from the ${e.from}. Get up high`, 4200, 6); break;
      case 'tsunamiHere': this.queue = []; this.shown = Math.min(this.shown, 0.01); this.banner('gap', 'Here it comes', 'Hold on', 1500, 5); break;
      case 'washed': this.toast('Swept away!', 'wave'); break; case 'dry': this.toast('It went right past you', 'wave'); break; case 'tsunamiGone': this.toast('The sea has gone back where it belongs', 'wave'); break;
      case 'raid': this.banner('pull', 'AIR RAID!', 'Russian forces are attacking Port Sunflower. Ukrainian defenders are holding the town', 4600, 6); break;
      case 'landing': this.toast('Landing craft on the north beach', 'flag'); break;
      case 'repelled': this.banner('gap', 'The town held', 'The attackers are heading home', 3200, 4); break;
      case 'whales': this.banner('gap', 'Whale warning', 'Look up', 2600, 4); break; case 'rebuilt': this.toast('The city has put itself back together', 'ramp'); break;
      case 'lava': this.banner('gap', 'Too hot!', 'Emberhead spits you back out', 1600, 4); break;
      case 'rogue': this.banner('pull', 'ROGUE WAVE!', 'Point straight into it', 2800, 5); break;
      case 'wild': this.banner('pull', 'Hang on!', `${e.name} is not having it. Tap each time they buck`, 2600, 5); break;
      case 'buck': this.toast('BUCK! Tap now', 'horse'); break; case 'held': break;
      case 'bucked': this.banner('pull', 'Thrown!', `${e.name} wins this one. Catch them and try again`, 2400, 5); break;
      case 'tamed': this.banner('gap', 'Tamed!', `${e.name} will take you anywhere now`, 2400, 4); break;
      case 'rattle': this.toast('A rattlesnake. Give it some room', 'wave'); break;
      case 'snakebite': this.banner('pull', 'Bitten!', 'The rattler got you', 1700, 4); break;
      case 'capsize': this.banner('pull', e.hull === 'kayak' ? 'Swimmer!' : 'Capsized!', e.hull === 'kayak' ? 'Out of the boat. Swim for it' : `${e.name} has gone over`, 2400, 5); break;
      case 'heeling': this.toast(e.paddles ? 'Tipping! Point into the waves' : 'She is heeling over. Point into the waves!', 'wave'); break;
      case 'flipped': this.banner('pull', 'Upside down!', 'Tap to roll back up', 2400, 5); break;
      case 'rolled': this.toast('Nice roll. Back up', 'wave'); break;
      case 'surfUp': this.banner('gap', 'Up and riding!', 'Steer along the face. Tap to jump the lip', 2400, 4); break;
      case 'surfAir': this.toast(`Off the lip: ${e.time.toFixed(1)} s of air`, 'wave'); break;
      case 'surfEnd': this.banner('gap', `Rode it ${e.time.toFixed(0)} seconds`, e.airs ? `${e.airs} off the lip` : 'Paddle back out for another', 2400, 4); break;
      case 'bigDrop': this.banner('gap', `${Math.round(e.height)} metre drop!`, 'Into the pool', 1800, 3); break;
      case 'geyser': this.banner('gap', 'Whoosh!', 'The spout has you', 1400, 4); break;
      case 'dismount': if (e.kind === 'squid' && !e.fell) this.toast('Tiny swims along with you and sees off the sharks', 'squid'); break;
      case 'belugaRise': this.toast('Coming up first. Hold tight', 'beluga'); break; case 'belugaUp': this.toast('Back at the surface', 'beluga'); break;
      case 'belugaAuto': this.toast(e.crater ? 'Marshmallow is going to the bottom. Steer to take over' : 'Marshmallow drifts along. Steer to take over', 'beluga'); break;
      case 'belugaDeep': this.toast(`${e.m} metres down`, 'beluga'); break;
      case 'trainCome': this.toast(`${e.name} is on its way`, 'train'); break; case 'trainAt': this.banner('area', e.at, e.sub, 2600); break;
      case 'trainNext': this.toast(`Next stop: ${e.at}`, 'train'); break; case 'trainWait': this.toast(`Doors stay shut until ${e.at}`, 'train'); break;
      case 'mileAt': this.toast(e.m >= 20 ? 'Mile 20. The end of the Long Walk' : `Mile ${e.m} of 20`, 'flag'); break;
      case 'squidRise': this.toast('Taking you up first. Hold tight', 'squid'); break; case 'squidUp': this.toast('Back at the surface', 'squid'); break; case 'squidAuto': this.toast('The squid takes over', 'squid'); break; case 'squidYours': this.toast('You have the reins', 'squid'); break;
      case 'squidCave': this.queue = []; this.shown = Math.min(this.shown, 0.01); this.banner('gap', 'The Glowing Grotto', 'Anglerfish, giant isopods, and something very long', 4200, 5); break;
      case 'gotRod': this.toast('A fishing pole! Take it to the water and tap the rod button', 'rod', 'long'); break;
      case 'bite': this.queue = []; this.shown = Math.min(this.shown, 0.01); this.banner('gap', 'A bite!', 'Tap the rod button now', 1500, 5); break;
      case 'gotAway': this.queue = []; this.shown = Math.min(this.shown, 0.01); this.toast('It got away', 'rod'); break;
      case 'caught': this.queue = []; this.shown = Math.min(this.shown, 0.01); this.banner('gap', `${e.name}, ${e.kg} kg`, e.first ? `First one! ${e.say}` : e.best ? `Your biggest yet. ${e.say}` : e.say, 3200, 5); break;
      case 'lift': this.toast(e.label || 'Going up', 'ramp'); if (/the roof/.test(e.label || '')) this.toast('Up here: wings, a rocket suit, bounce boots, a cannon and fireworks', 'board'); this.nameT = 0; break;
      case 'zone': this.banner('gap', e.name, e.sub, 3200, 2); break;
      case 'speared': this.toast(`Speared: ${e.name}, ${e.kg} kg (${e.n} so far)`, 'spear'); break;
      case 'bounced': this.toast(`${e.name} is not a small fish. Now it is cross`, 'spear'); break;
      case 'startled': this.toast(`${e.name} thinks better of it`, 'spear'); break;
      case 'boots': this.banner('area', 'Bounce boots', 'Ninety seconds: hop off and jump. No fall can hurt you.'); break;
      case 'bootsOff': this.toast('The bounce has gone out of your boots', 'board'); break;
      case 'cannon': this.banner('area', 'Human cannon', `Next stop: ${e.name}. Pull the chute whenever you like.`); break;
      case 'arrived': this.toast(`Over ${e.name}. Open the chute`, 'map'); break;
      case 'skyrail': this.banner('gap', e.name, e.sub, 2600, 4); break;
      case 'bottle': this.banner('area', 'A message in a bottle', e.note, 7000, 5); this.toast('Marked on your map', 'map'); break;
      case 'dug': this.banner('gap', 'Treasure!', `${e.find} · $${e.pay}`, 4200, 6); break;
      case 'race-start': this.banner('area', e.name, `Go! Gold under ${runTime(e.gold)}, ${e.by}`, 2600, 4); break;
      case 'race-done': this.banner('gap', `${e.medal[0].toUpperCase()}${e.medal.slice(1)} · ${runTime(e.time)}`, `${e.name}${e.best ? ' · your best yet' : ''}`, 3600, 6); break;
      case 'race-off': this.toast('Gate run abandoned', 'flag'); break;
      case 'race-kind': this.toast(`${e.name ? `${e.name}: ` : ''}Gates count ${e.text}`, 'flag'); break;
      case 'fireworks': this.toast('Fireworks!', 'board'); break; case 'lost': this.toast('That is the edge of the map. Nice try.', 'map'); break;
      case 'hopOff': if (!this.walked) { this.walked = true; this.toast({ keys: 'W A S D to walk, Space to jump, F to get back on', pad: 'A jumps, LB puts you back on the board' }[this.ui.root.dataset.input] || `Drag on the ${g.settings.swap ? 'left' : 'right'} to look, tap there to jump`, 'walk', 'long'); } break;
      case 'mount': this.rode = e.name; if (e.wild) break; if (RIDEKIT[e.kind]) { const K = RIDEKIT[e.kind]; if (!this._once(`ride-${e.kind}`, { keys: K.near[1], pad: K.near[2] }, K.tip || K.near[3], e.kind)) this.toast(e.name, e.kind); break; } if (e.kind === 'surf') { if (!this._once('surfing', { keys: `This is ${e.name}. W A S D to walk and paddle, F to put it down`, pad: `This is ${e.name}. Left stick to walk and paddle, LB puts it down` }, `This is ${e.name}. Walk into the sea, paddle out, and wait for the big wave`, 'wave')) this.toast(e.name, 'wave'); break; }
        if (e.kind === 'beluga') { if (!this._once('whale', { keys: `This is ${e.name}. Shift dives, Space rises, W A S D to steer`, pad: `This is ${e.name}. LT dives, RT rises, left stick steers` }, `This is ${e.name}. Hold the down arrow to dive. Let go over the crater and it goes to the bottom`, 'beluga')) this.toast(`Riding ${e.name}`, 'beluga'); break; } if (e.kind === 'train') { this.toast(`Aboard the ${e.name}. Tap the walk button at a station to get off`, 'train'); break; } if (e.kind === 'boat') { if (!this._once('sail', { keys: `This is ${e.name}. W A S D to steer, Space to hop a wave, F to get out`, pad: `This is ${e.name}. Left stick to steer, A hops, LB gets out` }, `This is ${e.name}. ${this._hand()} thumb to drive, tap the other side to hop`, 'boat')) this.toast(e.name, 'boat'); break; }
        if (e.kind === 'squid') { if (!this._once('squid', { keys: `This is ${e.name}. Shift dives, Space rises, W A S D to steer. Leave it alone and it swims home`, pad: `This is ${e.name}. LT dives, RT rises, left stick steers. Leave it alone and it swims home` }, `Slide your ${g.settings.swap ? 'left' : 'right'} thumb down to dive. Let go and ${e.name} heads for the cave`, 'squid')) this.toast(e.name, 'squid'); break; }
        if (e.kind === 'car') { if (!this._once('drive', { keys: `This is ${e.name}. W A S D to drive, Space to hop, F to get out`, pad: `This is ${e.name}. Left stick to drive, A hops, LB gets out` }, `This is ${e.name}. ${this._hand()} thumb to drive, tap the other side to hop`, 'car')) this.toast(e.name, 'car'); break; }
        if (e.kind === 'heli') { if (!this._once('fly', { keys: `This is ${e.name}. Space up, Shift down, W A S D to fly, F to get out, even up there`, pad: `This is ${e.name}. RT up, LT down, left stick to fly, LB gets out, even up there` }, `This is ${e.name}. Slide your ${g.settings.swap ? 'left' : 'right'} thumb up to climb, down to land. The other one flies`, 'heli')) this.toast(e.name, 'heli'); break; }
        if (e.kind === 'jet') { if (!this._once('jet', { keys: `This is ${e.name}. Space up, Shift down, W flies, up to 200 mph. F to let go`, pad: `This is ${e.name}. RT up, LT down, left stick to fly, LB lets go` }, `This is ${e.name}. Up and down buttons to lift. Push the ${this._hand().toLowerCase()} stick to fly, up to 200 mph`, 'board')) this.toast(`${e.name}: 200 mph rocket suit`, 'board'); break; }
        if (e.kind === 'glider') { if (!this._once('glide', { keys: `This is ${e.name}. W runs, Space leaps. In the air, W dives and S floats, A and D turn`, pad: `This is ${e.name}. Left stick to run and steer, A leaps. Stick forward dives, back floats` }, `This is ${e.name}. Run off the edge with your ${g.settings.swap ? 'right' : 'left'} thumb. Push up to dive, pull back to float`, 'glider')) this.toast(e.name, 'glider'); break; }
        this.rode = e.name; if (!this._once('mount', { keys: `This is ${e.name}. W A S D to ride, Space to jump, F to get off`, pad: `This is ${e.name}. Left stick to ride, A jumps, LB gets off` }, `This is ${e.name}. ${this._hand()} thumb to gallop, tap the other side to jump`, 'horse')) this.toast(e.name, 'horse'); break;
      case 'carLand': if (e.height > 2.5 && e.dist > 12) this.banner('air', `Car Air ${e.height.toFixed(1)}`, `${Math.round(e.dist)} m on nobody's insurance`, 1700, 3, 'm'); break;
      case 'dive': if (!e.horse) this._once('dive', { keys: 'W A S D to swim, Space for a big stroke. Push into the bank to climb out', pad: 'Left stick to swim, A for a big stroke, LT dives, RT comes up' }, `${this._hand()} thumb to swim. Hold the down arrow to dive`, 'wave'); break;
      case 'under': this._once('under', { keys: 'Q or Shift dives, E or Space comes up, Space kicks hard', pad: 'LT dives, RT comes up, A kicks hard' }, 'Your bubble helmet holds all the air you need. Tap to kick hard', 'wave'); break;
      case 'place': this.banner('gap', e.name, e.sub, 3000, 3); break;
      case 'current': this.banner('gap', e.name, e.sub, 2200, 2); break; case 'dunked': this.toast('A wave breaks over you', 'wave'); break; case 'dragged': this.toast('Dragged under. Kick back up', 'wave'); break;
      case 'stalked': if (e.kind === 'maw') { this.queue = []; this.shown = Math.min(this.shown, 0.01); this.banner('pull', 'THE GRINNER', 'Something very big has noticed you', 2400, 5); } else this.toast(`${e.name} circling. Kick clear`, 'wave'); break;
      case 'chomp': case 'scald': this._ouch(); this.queue = []; this.shown = Math.min(this.shown, 0.01); this.banner('pull', e.type === 'scald' ? 'SCALDED!' : 'BITTEN!', `${e.name}. ${e.hearts} heart${e.hearts === 1 ? '' : 's'} left`, 1500, 5); break;
      case 'chomped': this.queue = []; this.shown = Math.min(this.shown, 0.01); this.banner('gap', 'Spat out', 'You wash up on the nearest beach', 3200, 6); break;
      case 'ram': this._ouch(); this.toast(`${e.name} rams the boat`, 'wave'); break; case 'scared': this.toast('The squid sees it off', 'squid'); break;
      case 'frenzy': this.queue = []; this.shown = Math.min(this.shown, 0.01); this.banner('pull', 'FEEDING FRENZY', 'Sharks on every side. Get out or fight through', 2800, 5); break;
      case 'quake': this.queue = []; this.shown = Math.min(this.shown, 0.01); this.banner('pull', 'SEAQUAKE!', 'The floor is letting go', 2600, 5); break;
      case 'gust': this.banner('gap', 'Rogue surge', 'The water has you', 2200, 4); break;
      case 'spotted': this.toast(`${e.rare ? 'Rare find' : 'Spotted'}: ${e.name}. ${e.n} of ${e.of} sea creatures`, 'wave', e.rare ? 'dare' : ''); break;
      case 'zap': this.toast(`Zap! ${e.name}`, 'wave'); break;
      case 'marker': this.toast(e.dare ? 'Tap the flag to start it again.' : 'Marker set. Tap the flag to come back, hold it to move it.'); break;
      case 'bail': case 'splash': if (e.after) this._soak(); else this._bill(e); break;
      case 'placed': this.queue = []; this.shown = Math.min(this.shown, 0.01); // falls through
      case 'respawn': this.nameT = 0; this._clearBill(e.type === 'placed' ? 0 : 1500); this.manual = null; this.dist = 0; break;
    }
    if (e.type === 'marker') { this.flag.setAttribute('aria-label', 'Go back to the marker (hold to move it here)'); this.flag.classList.add('set'); }
  }
  _hand() { return this.ui.g.settings.swap ? 'Right' : 'Left'; }
  /** A tip that is given one time only, in the words of whatever is being held. */
  _once(id, by, touch, icon) { if (this.told[id]) return false; this.told[id] = true; this.toast(by[this.ui.root.dataset.input] || touch, icon, 'long'); return true; }
  _bill(e) {
    this.nameT = 0; const g = this.ui.g, bill = billFor(e), s = g.combo.stats; s.bill += bill.total; g.records.bill = (g.records.bill || 0) + bill.total; this.billAt = 0.55; this.pending = bill; clearTimeout(this.billT);
  }
  /** The slam ended in the water: that costs extra. */
  _soak() { const g = this.ui.g, c = 12, b = this.pending || this.last; g.combo.stats.bill += c; g.records.bill += c; if (!b) return; b.rows.push(['Towel hire', c]); b.total += c; const n = this.bill.firstChild; if (n && !this.pending) n.replaceWith(billCard(b)); }
  _clearBill(ms) { this.pending = this.last = null; clearTimeout(this.billT); const n = this.bill.firstChild; if (!n) return; this.billT = setTimeout(() => { const a = play(n, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(40px) rotate(9deg)', opacity: 0 }], 260); if (a) a.onfinish = () => n.remove(); else n.remove(); }, ms); }

  onCombo(e) {
    const C = this.ui.g.combo;
    if (e.type === 'add') {
      if (!this.items.length) { this.names.textContent = ''; this.chain.classList.add('on'); for (const a of this.slam.getAnimations?.() || []) a.cancel(); } this.items.push(e.name); const n = this.names; if (n.children.length > 3) { n.firstChild.remove(); n.firstChild.dataset.more = `+${this.items.length - 4} more`; }
      const it = h('span', { class: e.kind }, e.name); n.append(it); play(it, [{ transform: 'translateY(12px) scale(1.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220);
      while (n.children.length > 1 && n.offsetHeight > (this.ui.w > this.ui.h ? 26 : 48)) { n.firstChild.remove(); n.firstChild.dataset.more = `+${this.items.length - n.children.length} more`; }
      text(this.pts, num(C.sum)); text(this.mul, C.mult > 1 ? `x${C.mult}` : ''); play(this.sum, [{ transform: 'scale(1.22)' }, { transform: 'none' }], 200); if (this.liveOn && this.nameT < 1) this.nameT = Math.min(this.nameT, 0.1);
    } else {
      const won = e.type === 'bank'; if (this.liveOn) { this.liveOn = false; play(this.live, [{ opacity: 0 }, { opacity: 0 }], 1); } if (!this.items.length && !e.value) return; this.items = []; this.chain.classList.remove('on'); if (!e.value) return; clearTimeout(this.slamT); this.slam.textContent = '';
      if (won) { this.slam.append(h('b', { class: 'ol' }, `+${num(e.value)}`), e.isBest && e.count > 1 ? h('span', {}, 'Best combo yet') : ''); play(this.slam, [{ transform: 'scale(2.4) rotate(-6deg)', opacity: 0 }, { transform: 'scale(.9) rotate(1deg)', opacity: 1, offset: 0.14 }, { transform: 'scale(1) rotate(-1.5deg)', opacity: 1, offset: 0.22 }, { transform: 'scale(1) rotate(-1.5deg)', opacity: 1, offset: 0.8 }, { transform: 'translateY(-26px) scale(.8)', opacity: 0 }], e.isBest ? 1700 : 1150, { easing: 'ease-out' }); this.slam.className = `slam won${e.value >= 4000 ? ' big' : ''}`; }
      else { this.slam.className = 'slam lost'; this.slam.append(h('b', { class: 'ol' }, num(e.value)), h('span', {}, 'gone')); play(this.slam, [{ transform: 'none', opacity: 1 }, { transform: 'skewX(24deg) scale(1.02,.62) rotate(3deg)', opacity: 1, offset: 0.16 }, { transform: 'skewX(-30deg) scale(.9,.4) rotate(-5deg)', opacity: 1, offset: 0.36 }, { transform: 'translateY(8px) skewX(18deg) scale(.7,.3) rotate(8deg)', opacity: 0.9, offset: 0.6 }, { transform: 'translateY(76px) skewX(30deg) scale(.4,.16) rotate(26deg)', opacity: 0 }], 950, { easing: 'ease-in' }); }
    }
  }

  // ------------------------------------------------------------------ every frame
  frame(dt, v) {
    const g = this.ui.g; this._nextBanner(dt);
    if (this.pending && (this.billAt -= dt) <= 0) { this.bill.textContent = ''; const n = billCard(this.pending); this.last = this.pending; this.pending = null; this.bill.append(n); play(n, [{ transform: 'translateY(-60px) rotate(-9deg)', opacity: 0 }, { transform: 'translateY(6px) rotate(-1deg)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], 380); }

    // speed: a number that swells, changed at most ten times a second
    this.speedT -= dt; if (this.speedT <= 0) { this.speedT = 0.1; const s = v.mode === 'bail' ? 0 : v.speed, r = Math.round(s); if (r !== this.lastSpeed) { this.lastSpeed = r; text(this.speed, String(r)); this.fast.style.transform = `scale(${(1 + Math.min(1, Math.max(0, r - 6) / 26) * 0.95).toFixed(3)})`; const c = r >= 24 ? 'hot' : r >= 15 ? 'warm' : ''; if (c !== this.fastC) { this.fastC = c; this.fast.className = `speed ${c}`; } }
      if (this.scoreV !== g.combo.total) { const d = g.combo.total - this.scoreV; this.scoreV = Math.abs(d) < 12 ? g.combo.total : this.scoreV + d * 0.4; text(this.score, num(this.scoreV)); this.score.hidden = !this.scoreV; }
      const t = v.mode === 'bail' || v.mode === 'foot' ? 0 : SPEEDS.findLastIndex ? SPEEDS.findLastIndex((x) => s >= x) + 1 : SPEEDS.filter((x) => s >= x).length; if (t > this.tier) { this.banner('fast', String(SPEEDS[t - 1]), `${SPEED_WORDS[t - 1]}. ${Math.round(SPEEDS[t - 1] * 3.6)} km/h on a plank.`, 1500, 2, 'm/s'); this.tier = t; this.tierT = 12; } else if (s < 12) { this.tierT -= 0.1; if (this.tierT <= 0) this.tier = 0; }
      this._number(v); }

    // getting off and on again: offered beside the right thumb once you have come to rest
    const foot = v.mode === 'foot', rest = v.mode === 'ground' && v.speed < 2.2 && v.up[1] > 0.85 && !v.tow && !this.ui.tutor.step?.side; this.calmT = rest ? this.calmT + dt : 0; const offer = foot || this.calmT > 0.6; if (this.hopB.hidden === offer) this.hopB.hidden = !offer;
    const RK = v.mount ? RIDEKIT[v.kind] : null, how = !foot ? '' : RK ? RK.how || (RK.flies ? (v.alt > 2.2 ? 'sky' : 'heli') : RK.updown ? 'squid' : RK.floats ? 'boat' : 'car') : v.mount ? (v.kind === 'heli' || v.kind === 'jet' ? (v.alt > 2.2 ? 'sky' : 'heli') : v.kind === 'car' ? 'car' : v.kind === 'boat' || v.kind === 'surf' ? 'boat' : v.kind === 'squid' ? 'squid' : v.kind === 'beluga' ? 'beluga' : v.kind === 'train' ? 'train' : v.kind === 'glider' ? (v.alt > 2.2 ? 'sail' : 'glide') : 'ride') : v.swim ? 'swim' : 'walk'; const heavy = how === 'boat' && (v.hull === 'yacht' || v.hull === 'tanker'); this.ui.root.classList.toggle('heavy', heavy); if (how !== this.afoot) { this.afoot = how; const c = this.ui.root.classList; c.toggle('foot', foot); c.toggle('swims', how === 'swim'); c.toggle('drives', how === 'car' || how === 'boat'); c.toggle('flies', how === 'heli' || how === 'sky' || how === 'squid' || how === 'beluga'); c.toggle('sails', how === 'sail'); this.hopB.innerHTML = ICON[how === 'ride' || how === 'car' || how === 'boat' || how === 'squid' || how === 'beluga' || how === 'train' || how === 'heli' || how === 'glide' ? 'walk' : foot ? 'board' : 'walk']; this.hopB.setAttribute('aria-label', { ride: 'Get off the horse', car: 'Get out of the car', boat: 'Get out of the boat', squid: 'Let go of the squid', heli: 'Get out of the helicopter', sky: 'Jump out onto your board', glide: 'Put the glider down', sail: 'Let go and drop onto your board', swim: 'Back to land', walk: 'Back on the board' }[how] || 'Get off and walk'); if (RK) this.hopB.setAttribute('aria-label', RK.leave || 'Get off'); }
    // in the water: the dive button, the way back up once under, and how far down that is
    const swims = how === 'swim' && !this.ui.tutor.wait, under = !!v.dive && swims; if (this.sinkB.hidden === swims) { this.sinkB.hidden = !swims; if (!swims) this.sinkB.off(); } if (this.riseB.hidden === under) { this.riseB.hidden = !under; if (!under) this.riseB.off(); }
    const deep = v.dive || (v.kind === 'squid' || v.kind === 'beluga' || v.kind === 'train' || RIDEKIT[v.kind]?.under) && v.mount ? Math.max(0, Math.round(WATER_Y - v.p[1] - 1)) : 0; if (deep !== this.lastDepth) { this.lastDepth = deep; this.depth.hidden = deep < 2; if (deep >= 2) text(this.depth, `${deep} m down`); }
    // hearts show while anything could take one off you
    const H = g.hunters, show = !!H && (H.hearts < 3 || g.settings.sharks && !!v.swim) ? '\u2665'.repeat(H.hearts) + '\u2661'.repeat(3 - H.hearts) : ''; if (show !== this.lastHearts) { this.lastHearts = show; this.hearts.hidden = !show; text(this.hearts, show); }
    const armed = !this.ui.tutor.wait && !!(v.swim && v.dive) && !v.mount; if (this.spearB.hidden === armed) { this.spearB.hidden = !armed; if (armed) this._once('spear', { keys: 'Press C to jab with your sword: small fish only', pad: 'Y jabs with your sword: small fish only' }, 'Tap the sword button to spear small fish', 'spear'); }
    const act = !this.ui.tutor.wait && g.fishing?.action || null; if (act !== this.rodAct) { this.rodAct = act; this.rodB.hidden = !act; this.rodB.classList.toggle('urgent', act === 'strike'); if (act) this.rodB.setAttribute('aria-label', { cast: 'Cast a line', reel: 'Reel in', strike: 'Strike!' }[act]); if (act === 'cast') this._once('cast', { keys: 'Press C to cast a line', pad: 'Y casts a line' }, 'Tap the rod button to cast a line', 'rod'); }
    const near = !!v.near && !this.ui.tutor.wait, kind = near ? v.nearKind : this.nearKind; if (this.urged !== !!v.urgent) { this.urged = !!v.urgent; this.rideB.classList.toggle('urgent', this.urged); if (!this.urged) { this.queue = this.queue.filter((b) => b.kind !== 'pull'); if (this.card?.classList.contains('pull')) this.shown = Math.min(this.shown, 0.01); } }
    if (kind && kind !== this.nearKind) { this.nearKind = kind; this.rideB.innerHTML = ICON[kind]; this.rideB.setAttribute('aria-label', (CRAFT[v.nearHull] || NEAR[kind] || RIDEKIT[kind]?.near || NEAR.car)[0]); } if (this.rideB.hidden === near) { this.rideB.hidden = !near; if (near) { play(this.rideB, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.18)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], 300); if (!(v.shot && kind === 'chute')) this._once(`near-${v.nearHull || kind}`, { keys: (CRAFT[v.nearHull] || NEAR[kind] || RIDEKIT[kind].near)[1], pad: (CRAFT[v.nearHull] || NEAR[kind] || RIDEKIT[kind].near)[2] }, (CRAFT[v.nearHull] || NEAR[kind] || RIDEKIT[kind].near)[3], kind); } }     // nobody fired from a cannon is told they are falling

    if (how === 'sky' && v.alt > 25 && !this.told.drop) this._once('drop', { keys: 'Press F up here to jump out onto your board', pad: 'LB up here jumps out onto your board' }, 'Tap the board button up here to jump out onto your board', 'board');

    // name of the moment, then distance or height beside it
    if (!this.towTold && g.sk?.near && v.speed > 3) { this.towTold = true; this.toast({ keys: 'Behind a car, hold E to grab on.', pad: 'Behind a car, hold B to grab on.' }[this.ui.root.dataset.input] || `Behind a car, rest your ${g.settings.swap ? 'left' : 'right'} thumb to grab on.`, 'trick'); }
    if (v.mode === 'grind' || v.manual || v.tow) { this.dist += v.speed * dt; if (this.manual && this.dist > 1.6) { this.say(this.manual, 9); this.manual = null; } if (this.liveOn && (v.mode === 'grind' || v.tow || this.nameT > 1)) this.nameT = Math.max(this.nameT, 0.4); }
    else if (v.mode === 'air' && this.liveOn && this.nameT > 0 && v.airT > 0.3 && v.height > 1.3) this.nameT = Math.max(this.nameT, 0.3);
    if (!this.liveOn && v.mode === 'air' && v.airT > 0.45 && v.height > 1.8) { this.say('Air', 0.4); }
    if (this.liveOn && (this.nameT -= dt) <= 0) { this.liveOn = false; play(this.live, [{ opacity: 1 }, { opacity: 0 }], 160); }

    if (this.items.length) { const k = Math.max(0, Math.min(1, g.combo.timer / 1.7)); if (Math.abs(k - (this.barK || 0)) > 0.004) { this.barK = k; this.bar.style.transform = `scaleX(${k.toFixed(3)})`; } }
  }
  _number(v) { if (!this.liveOn) return; const n = v.mode === 'grind' || v.tow || (v.manual && this.dist > 1.6) ? this.dist.toFixed(0) : v.mode === 'air' && v.height > 1 ? v.height.toFixed(1) : this.lastNum || ''; this.lastNum = n; text(this.liveNum, n); text(this.liveUnit, n ? 'm' : ''); }
}

/** Side views of the pocket ramps. */
function rampShape(id) {
  const P = { kicker: 'M6 30H44V14Q24 28 6 30z', big: 'M4 32H46V6Q22 28 4 32z', rail: 'M4 16h42M12 16v14M38 16v14', kink: 'M4 26Q25 -2 46 26M14 16v14M36 16v14', box: 'M6 18H44V30H6z', pad: 'M3 24H47V30H3z', quarter: 'M6 31H46V8H36Q34 28 6 31z', spine: 'M4 31Q22 29 24 8h2Q28 29 46 31z' }, line = id === 'rail' || id === 'kink';
  return `<svg viewBox="0 0 50 36" aria-hidden="true"><path d="${P[id] || P.kicker}" fill="${line ? 'none' : 'currentColor'}" stroke="currentColor" stroke-width="${line ? 4 : 2}" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
