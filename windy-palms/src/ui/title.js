// Loading screen and title: one logo that stays while the city appears behind it.
import { h, text, play, LOGO } from './dom.js';

const TIPS = [
  'Pull down to crouch, flick up to ollie. Life advice, really.', 'Every slope in this city was approved by someone who has since moved away.', 'The river is not rideable. People keep checking.', 'Trains have right of way, and quite a lot of mass.',
  'Resting your thumb on the ground is a manual. Resting anything else on the ground is a bail.', 'The palms are windy. The wind is palmy. The council is working on it.', 'Land on slopes, not on flats. Your knees are writing this.', 'A quarter pipe is a wall that changed its mind.',
  'Hold a direction before you spin. Then let go before you regret it.', 'The Melrose bridge has been half open since spring. Nobody has filed the form.', 'Tourists: the big chrome wheel is art. Skaters: the big chrome wheel is a full pipe.', 'Helmets are great. Ours are invisible.',
  'The lake is fresh water. You will find out.', 'Put a flag down, try it forty times, tell people it took two.',
];

export class Title {
  constructor(ui) {
    this.ui = ui; this.i = Math.floor(Math.random() * TIPS.length);
    this.root = h('div', { class: 'title' }, h('div', { class: 'rays', 'aria-hidden': 'true' }), h('div', { class: 'shade', 'aria-hidden': 'true' }), h('div', { class: 'logo', svg: LOGO }),
      // claude.ai's own share button: it hides itself where sharing is not offered, and a tap on it must not start the game
      h('div', { class: 'share', on: { click: (e) => e.stopPropagation() } }, h('claude-share')),
      this.load = h('div', { class: 'load' }, h('div', { class: 'track', role: 'progressbar', 'aria-label': 'Loading', 'aria-valuemin': 0, 'aria-valuemax': 100 }, this.fill = h('i'), this.deck = h('span', { svg: '<svg viewBox="0 0 60 30"><path d="M3 7q5 6 11 6h32q6 0 11-6" fill="none" stroke="#f2ac2e" stroke-width="6" stroke-linecap="round"/><g fill="#f6f1e6"><circle cx="17" cy="22" r="6"/><circle cx="43" cy="22" r="6"/></g><g fill="#26222e"><circle cx="17" cy="22" r="2"/><circle cx="43" cy="22" r="2"/></g></svg>' })), this.label = h('p', { class: 'step' }, 'Unlocking the gate'), this.tip = h('p', { class: 'tip' }, TIPS[this.i])),
      this.go = h('div', { class: 'go', hidden: true }, h('button', { type: 'button', class: 'start' }, this.cta = h('span', {}, 'Tap to skate')), h('p', {}, 'Free-roam skating by the lake')));
    this.root.addEventListener('click', () => { if (this.live) ui.begin(); }); this.timer = setInterval(() => { this.i = (this.i + 1) % TIPS.length; text(this.tip, TIPS[this.i]); play(this.tip, [{ opacity: 0 }, { opacity: 1 }], 400); }, 5200);
  }
  progress(k, label) { const p = Math.round(k * 100); this.fill.style.transform = `scaleX(${k})`; this.deck.style.transform = `translateX(${p}%)`; this.fill.parentNode.setAttribute('aria-valuenow', p); if (label) text(this.label, label); }
  ready() { clearInterval(this.timer); this.live = true; this.root.classList.add('ready'); this.load.hidden = true; this.go.hidden = false; this.input(this.ui.root.dataset.input); play(this.go, [{ transform: 'translateY(20px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420); }
  input(kind) { text(this.cta, kind === 'keys' ? 'Press space to skate' : kind === 'pad' ? 'Press A to skate' : 'Tap to skate'); }
  hide() { this.live = false; clearInterval(this.timer); const a = play(this.root, [{ opacity: 1 }, { opacity: 0 }], 260); this.root.style.pointerEvents = 'none'; if (a) a.onfinish = () => this.root.remove(); else this.root.remove(); }
}
