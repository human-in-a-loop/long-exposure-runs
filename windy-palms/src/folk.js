// People standing about who notice things. Come close and slow and they say something, about the weather, the hour, or
// whatever is currently falling from the sky. Some of them have a parcel that needs taking somewhere.
import { Herd } from './packs/herd.js';
import { person } from './packs/things.js';

/** spot: the named place they stand near; at: [right, ahead] of it in metres. job: true if they hand out deliveries. */
export const FOLK = [
  { name: 'Mo', spot: 'chrome', at: [7, -3], shirt: 0xe8453c, job: true, lines: { any: ['That ledge is chrome, my friend. Respect the chrome.', 'You skate like you owe it money.', 'Got a parcel, if you have legs. Or wheels. Or wings.'], rain: ['Wet granite. Brave.'], night: ['The plaza is better with the lights on.'], whales: ['Not the ledges. Please, not the ledges.'], bounce: ['I am not bouncing. The ground is bouncing.'] } },
  { name: 'Pilar', spot: 'lowend', at: [-5, 4], shirt: 0x7a3fc4, job: true, lines: { any: ['We poured this bowl by hand. Lumps and all.', 'Down here you can hear the trains think.', 'Somebody has to get this across town. You look somebody.'], storm: ['Under the tracks is the best place for this. Stay a while.'], night: ['Night session. Bring snacks.'], moon: ['I did not order floating.'] } },
  { name: 'Bix', spot: 'sandbar', at: [4, 5], shirt: 0x35c2a0, lines: { any: ['The wave has not broken in thirty years. Very patient wave.', 'Sand in the bearings. Again.', 'Out past the buoys it gets rowdy.'], rain: ['Surfing weather. Concrete surfing weather.'], mist: ['Cannot see the deep end. Skate it anyway.'], dawn: ['Dawn patrol. Just me and the gulls.'] } },
  { name: 'Inez', spot: 'pier', at: [6, 4], shirt: 0xff7a1f, job: true, lines: { any: ['Popcorn? No? More for me.', 'The boardwalk goes twenty miles. I got to mile one.', 'This needs delivering before the gulls work it out.'], night: ['Watch the big wheel. It watches back.'], whales: ['I have insurance for hot dogs. Not for whales.'], tsunami: ['When the sea goes quiet, go up.'] } },
  { name: 'Tobias', spot: 'riverwalk', at: [-6, -2], shirt: 0x2f6fd6, lines: { any: ['Caught a boot. Good boot.', 'Fishing is just waiting with equipment.', 'Rods are on the skyscraper roofs. Do not ask me why.'], rain: ['Fish love rain. I tolerate it.'], night: ['The night fish are bigger. And weirder.'] } },
  { name: 'Nadia', spot: 'deepdish', at: [-4, 6], shirt: 0xfff4e2, job: true, lines: { any: ['Deep dish is a commitment.', 'Do not skate on the pepperoni. Skate AROUND the pepperoni.', 'Order up. Hot, fragile and very late already.'], rain: ['Soggy crust weather.'], riot: ['They are fighting over parking again.'] } },
  { name: 'Beau', spot: 'glazed', at: [5, -5], shirt: 0xf2477f, lines: { any: ['The coffee is not for drinking. It is for rolling down.', 'Sprinkles add grip. That is science.', 'One lap of the doughnut and you are family.'], duck: ['Do not feed the big one.'], night: ['Glaze after dark hits different.'] } },
  { name: 'Ruthie', spot: 'garage', at: [6, 3], shirt: 0x24323e, job: true, lines: { any: ['Level three is reserved. For whom? Nobody knows.', 'I validate tickets and feelings.', 'A driver left this. Take it where it goes, would you?'], storm: ['Roof deck is closed. You will not listen.'] } },
  { name: 'Yusuf', spot: 'lstation', at: [0, 9], shirt: 0x9fe06a, lines: { any: ['Next train in two minutes. It said that an hour ago.', 'The Blue Line goes under the sea. I close my eyes.', 'You can stand on the roof. You should not.'], night: ['Last train. Allegedly.'], rain: ['Platform puddle. Classic.'] } },
  { name: 'Lenore', spot: 'bigshoulders-base', at: [-7, 5], shirt: 0xc4405a, lines: { any: ['Fifty-eight metres. Point west. Do not think.', 'The lift is free. The landing is extra.', 'I have watched grown adults cry at the top.'], mist: ['You cannot see the bottom. Honestly that helps.'], moon: ['Up you go. No, really, UP you go.'] } },
  { name: 'Ziggy', spot: 'loop', at: [8, 2], shirt: 0xf6c738, lines: { any: ['Speed is the secret. That and not stopping.', 'I went round once. I still feel it.', 'Lean back at the top. Or do not. Science.'], rain: ['Wet loop. Absolutely not.'] } },
  { name: 'Hattie', spot: 'gravity', at: [-6, 6], shirt: 0x66c8f2, job: true, lines: { any: ['Four blocks straight down. The brakes are theoretical.', 'This is urgent. It has been urgent since breakfast.', 'My cat could skate this. My cat will not.'], whales: ['Skate AROUND the whales.'], night: ['Streetlights. Stars. Speed.'] } },
  { name: 'Orlo', spot: 'spud', at: [5, 4], shirt: 0xd79a56, job: true, lines: { any: ['Potatoes. Mostly potatoes.', 'This sack is going to the city. So are you, apparently.', 'The soil here is very judgemental.'], rain: ['Good for the spuds.'], night: ['Spuds sleep too.'] } },
  { name: 'Ansa', spot: 'north', at: [5, -5], shirt: 0x3fa9ff, job: true, lines: { any: ['Quiet today. Enjoy it.', 'Bread is fresh. So is the news.', 'Could you take this south for me?'], storm: ['Come in out of that.'], invasion: ['Stay low. Stay kind.'] } },
];

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Folk {
  /** game: main.js. spots: the named places. scene: where to draw them. */
  constructor(game, scene) {
    this.g = game; this.list = []; this.shape = null; this.herd = null; this.cool = 0; this.t = 0;
    for (const F of FOLK) {
      const spot = game.spawns?.find((s) => s.id === F.spot); if (!spot) continue;
      const yaw = spot.yaw * Math.PI / 180, fx = Math.sin(yaw), fz = Math.cos(yaw), [r, a] = F.at;
      // right of facing (fx, fz) is (-fz, fx); try further round if the first choice has no floor
      let found = null;
      for (const k of [1, -1, 0.6, -0.6, 0.35, 1.5]) {
        const x = spot.p[0] - fz * r * k + fx * a * k, z = spot.p[2] + fx * r * k + fz * a * k, h = {};
        // on the same floor as the place they are by, not up on a ledge of it
        if (game.world.raycast(x, spot.p[1] + 2.5, z, 0, -1, 0, 6, h) && h.ny > 0.92 && Math.abs(h.y - spot.p[1]) < 0.7) { found = [x, h.y, z]; break; }
      }
      if (found) this.list.push({ ...F, p: found, yaw: yaw + Math.PI, at0: 0, next: 0 });
    }
    if (this.list.length && scene) { this.herd = new Herd(person({ pants: 0x2f3b52 }), this.list.length, { name: 'folk', hip: 0.82, neck: 0.6 }); this.herd.mesh.frustumCulled = false; scene.add(this.herd.mesh); }
  }
  /** What somebody would say just now. */
  lineFor(f) {
    const g = this.g, L = f.lines, has = (k) => L[k]?.length;
    for (const e of g.chaos?.now || []) if (has(e.id)) return L[e.id][0];
    if (g.tsunami?.active && has('tsunami')) return L.tsunami[0];
    if (g.war?.active && has('invasion')) return L.invasion[0];
    if (g.whales?.list?.some((w) => w.state === 'fall') && has('whales')) return L.whales[0];
    const w = g.weather;
    if (w && w.k > 0.5 && has(w.kind)) return L[w.kind][0];
    if (w && w.base.night > 0.8 && has('night')) return L.night[0];
    if (w && w.moving && w.base.az > 90 && w.base.az < 100 && w.base.el < 14 && has('dawn')) return L.dawn[0];
    return L.any[f.next++ % L.any.length];
  }
  /** One frame. live: seconds of play (0 when paused). p, speed: the player. */
  update(live, p, speed) {
    this.t += live; this.cool -= live;
    let near = null;
    for (const f of this.list) {
      const dx = p[0] - f.p[0], dz = p[2] - f.p[2], d = Math.hypot(dx, dz), level = Math.abs(p[1] - f.p[1]) < 2;
      if (d < 7 && level) f.yaw += wrap(Math.atan2(dx, dz) - f.yaw) * (1 - Math.exp(-live * 6));
      if (d < 3.4 && level && speed < 4.5) near = f;
    }
    if (live > 0 && near && this.cool <= 0 && this.near !== near) { this.cool = 4.5; this.near = near; this.g.ui.event({ type: 'talk', who: near.name, text: this.lineFor(near) }); }
    else if (!near) this.near = null;
    else if (live > 0 && this.cool <= -6) { this.cool = 4.5; this.g.ui.event({ type: 'talk', who: near.name, text: this.lineFor(near) }); }
    if (this.herd) { let n = 0; for (const f of this.list) this.herd.set(n++, f.p[0], f.p[1], f.p[2], f.yaw, { amp: 0, tint: f.shirt }); this.herd.flush(n); }
    return near;
  }
}
