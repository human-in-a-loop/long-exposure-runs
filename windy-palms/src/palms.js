// A game of P-A-L-M-S against one of the locals. They call a trick and you have to land it; then you call one, by landing
// it, and they have a go. Miss and you take a letter. First to spell it out loses.
import { TRICKS, GRABS, GRINDS } from './core/tricks.js';

export const WORD = 'PALMS';
const SET = 22, TRY = 24, THINK = 2.4;
/** What a local might call: something the flick book, the grabs, the rails or the manual will do. */
export const CALLS = [
  { id: 'kickflip', name: 'a Kickflip', hard: 1 }, { id: 'heelflip', name: 'a Heelflip', hard: 1 }, { id: 'shove', name: 'a Shove-it', hard: 1 },
  { id: 'grab', name: 'any grab', hard: 1 }, { id: 'grind', name: 'any grind', hard: 1 }, { id: 'manual', name: 'a manual', hard: 1 }, { id: 'spin180', name: 'a 180', hard: 1 },
  { id: 'varial', name: 'a Varial Flip', hard: 2 }, { id: 'varialheel', name: 'a Varial Heelflip', hard: 2 }, { id: 'shove360', name: 'a 360 Shove-it', hard: 2 },
  { id: 'spin360', name: 'a 360', hard: 2 }, { id: 'hardflip', name: 'a Hardflip', hard: 3 }, { id: 'inward', name: 'an Inward Heelflip', hard: 3 },
  { id: 'tre', name: 'a 360 Flip', hard: 3 }, { id: 'double', name: 'a Double Kickflip', hard: 3 }, { id: 'laser', name: 'a Laser Flip', hard: 3 },
];
/** skill: how often they land an easy one. quip lines are theirs. */
export const RIVALS = [
  { id: 'dot', who: 'Dot', skill: 0.66, hello: 'Me first! You are going to cry.', call: 'Do this one: ', yes: 'Easy! EASY!', no: 'That floor cheated.', win: 'Small people win again!', lose: 'Best of a hundred. Now.' },
  { id: 'marz', who: 'Marz', skill: 0.8, hello: 'Letters. Loser buys the churros.', call: 'Try ', yes: 'Obviously.', no: 'Wind. Definitely wind.', win: 'Churros. Cinnamon. Now.', lose: 'Fine. You are good. Do not tell people.' },
  { id: 'pete', who: 'Pete', skill: 0.72, hello: 'We played this before you were born. Probably.', call: 'An old favourite: ', yes: 'Still got it.', no: 'My knees voted no.', win: 'Experience, kid.', lose: 'In 1987 you would have lost.' },
  { id: 'abuela', who: 'Abuela', skill: 0.86, hello: 'One game. Then you eat something.', call: 'Show me ', yes: 'Like so.', no: 'Ay. My hip.', win: 'Sit. Soup.', lose: 'Good. I taught you nothing and you learned it.' },
  { id: 'echo', who: 'Echo', skill: 0.78, hello: '...ready?', call: '...', yes: '...yes.', no: '...no.', win: '...good game.', lose: '...good game.' },
  { id: 'frank', who: 'Frank', skill: 0.6, hello: 'Hold my bun. Actually I am the bun.', call: 'Todays special: ', yes: 'Served hot!', no: 'Dropped it. Five second rule!', win: 'Order up! You lose.', lose: 'I blame the mustard.' },
];

const byId = new Map(CALLS.map((c) => [c.id, c]));
/** Does this event (a landing, a grind or a manual) answer the call? */
export function answers(call, e) {
  if (call === 'grind') return e.type === 'grindOn';
  if (call === 'manual') return e.type === 'manualOff' && e.time > 0.8;
  if (e.type !== 'land') return false;
  if (call === 'grab') return e.grabs.length > 0;
  if (call === 'spin180') return Math.abs(e.spin) >= 140;
  if (call === 'spin360') return Math.abs(e.spin) >= 320;
  return e.tricks.some((t) => t.id === call);
}
/** The call a landing makes when it is your turn to set one, or null if there is nothing in it to copy. */
export function called(e) {
  if (e.type === 'grindOn') return { id: 'grind', name: 'any grind', hard: 1, shown: e.name };
  if (e.type === 'manualOff') return e.time > 0.8 ? { ...byId.get('manual'), shown: e.name } : null;
  if (e.type !== 'land') return null;
  const flips = e.tricks.filter((t) => t.id !== 'ollie' && byId.has(t.id)).sort((a, b) => byId.get(b.id).hard - byId.get(a.id).hard);
  const spin = Math.abs(e.spin) >= 320 ? 'spin360' : Math.abs(e.spin) >= 140 ? 'spin180' : null;
  const best = flips[0] ? byId.get(flips[0].id) : spin ? byId.get(spin) : e.grabs.length ? byId.get('grab') : null;
  return best ? { ...best, shown: flips[0] ? flips[0].name : spin ? best.name : e.grabs[0].name } : null;
}

export class Palms {
  /** game: for what is said and shown. rand: the dice, so tests can load them. */
  constructor(game, rand = Math.random) { this.g = game; this.rand = rand; this.on = null; this.last = null; }
  status() {
    const s = this.on; if (!s) return null;
    return { who: s.rival.who, you: WORD.slice(0, s.you), them: WORD.slice(0, s.them), turn: s.turn, call: s.call?.name || null, left: s.turn === 'think' ? 0 : Math.ceil(Math.max(0, s.left)), tries: s.tries };
  }
  say(text) { this.g.ui?.event({ type: 'talk', who: this.on?.rival.who || 'PALMS', text }); }
  note(text, icon = 'flag') { this.g.ui?.event({ type: 'note', text, icon }); }
  sound(name) { this.g.audio?.event({ type: name }, this.g.view); }

  start(id) {
    const rival = RIVALS.find((r) => r.id === id) || RIVALS[Math.floor(this.rand() * RIVALS.length)];
    this.on = { rival, you: 0, them: 0, turn: 'you-copy', call: null, left: TRY, tries: 2, used: new Set(), wait: 0, started: true };
    this.theirCall(`${rival.hello} `); return rival;
  }
  stop(quiet = false) { if (!this.on) return false; this.on = null; if (!quiet) this.note('Game over. Nobody wins a game you walk out of.'); return true; }

  /** The local picks something not yet used, harder as the game goes on. */
  theirCall(before = '') {
    const s = this.on, top = 1 + Math.min(2, Math.floor((s.you + s.them + s.used.size / 3) / 2));
    let list = CALLS.filter((c) => c.hard <= top && !s.used.has(c.id)); if (!list.length) { s.used.clear(); list = CALLS.filter((c) => c.hard <= top); }
    s.call = list[Math.floor(this.rand() * list.length)]; s.used.add(s.call.id); s.turn = 'you-copy'; s.left = TRY; s.tries = 2;
    this.say(`${before}${s.rival.call}${s.call.name}.`);
  }
  yourCall() { const s = this.on; s.call = null; s.turn = 'you-set'; s.left = SET; this.note('Your call. Land any trick, grind or manual.', 'check'); }

  letter(who) {
    const s = this.on; s[who]++;
    const done = s[who] >= WORD.length, shown = WORD.slice(0, s[who]).split('').join('-');
    if (done) this.say(who === 'them' ? s.rival.lose : s.rival.win);
    this.note(who === 'you' ? `You take a letter: ${shown}` : `${s.rival.who} takes a letter: ${shown}`, who === 'you' ? 'close' : 'check');
    if (!done) return false;
    const won = who === 'them', g = this.g; this.last = { who: s.rival.id, won };
    if (won) { const R = g.records; R.palms = (R.palms || 0) + 1; g.fx?.party?.(g.view); this.sound('cheer'); this.note(`You beat ${s.rival.who} at P-A-L-M-S`, 'check'); g.save?.(); }
    else this.note(`${s.rival.who} wins this one`, 'close');
    this.on = null; return true;
  }

  /** Every event the skater makes. */
  event(e) {
    const s = this.on; if (!s) return;
    if (s.turn === 'you-copy') {
      if (e.type === 'bail') { if (--s.tries <= 0) this.missed(); else { this.say(this.rand() < 0.5 ? 'One more try.' : 'Again. Breathe.'); s.left = Math.max(s.left, 12); } }
      else if (answers(s.call.id, e)) { this.say(this.rand() < 0.5 ? 'Clean.' : 'Fine. That counts.'); this.sound('cheer'); this.yourCall(); }
    } else if (s.turn === 'you-set') {
      const c = called(e); if (!c) return;
      s.call = c; s.turn = 'think'; s.wait = THINK; s.used.add(c.id); this.note(`You called ${c.shown}. ${s.rival.who} is up.`, 'flag');
    } else if (s.turn === 'think' && e.type === 'bail') { this.say('You fell off before I even started.'); }
  }
  missed() { if (!this.letter('you')) this.theirCall(); }

  step(dt) {
    const s = this.on; if (!s) return;
    if (s.turn === 'think') {
      if ((s.wait -= dt) > 0) return;
      const lands = this.rand() < s.rival.skill - (s.call.hard - 1) * 0.2;
      if (lands) this.theirCall(`${s.rival.yes} `); else { this.say(s.rival.no); if (!this.letter('them')) this.yourCall(); }
      return;
    }
    if ((s.left -= dt) > 0) return;
    if (s.turn === 'you-copy') { this.note('Too slow', 'close'); this.missed(); }
    else { this.say('Nothing? My turn then.'); this.theirCall(); }
  }
}

/** For the notes: every call is something the game can really produce. */
export const knownCall = (id) => ['grab', 'grind', 'manual', 'spin180', 'spin360'].includes(id) || (!!TRICKS[id] && id !== 'ollie') || !!GRABS[id] || !!GRINDS[id];
