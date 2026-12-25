// Controls for the instant replay. Reads game.replay and sends changes back through game.replaySet.
import { h, text, onTap, slide, ICON } from './dom.js';

const SPEEDS = [[1, 'Full speed'], [0.5, 'Half speed'], [0.25, 'Quarter speed']];
export class ReplayBar {
  constructor(ui) {
    const g = this.g = ui.g, b = (cls, label, icon, fn) => { const n = h('button', { type: 'button', class: `tool ${cls}`, 'aria-label': label, svg: ICON[icon] }); onTap(n, fn); return n; };
    this.root = h('div', { class: 'replay', hidden: true }, h('div', { class: 'rec', 'aria-hidden': 'true' }, h('i'), 'Replay'), b('out', 'Close the replay', 'close', () => g.stopReplay()),
      h('div', { class: 'deck' }, this.playB = b('', 'Play or pause', 'pause', () => { const r = g.replay; g.replaySet({ playing: !r.playing }); }), this.bar = slide(h('input', { type: 'range', min: 0, max: 1, step: 0.001, value: 0, 'aria-label': 'Position in the replay' })), this.slowB = h('button', { type: 'button', class: 'chip' }), this.camB = h('button', { type: 'button', class: 'chip' })));
    this.bar.addEventListener('input', () => { const r = g.replay; if (r) g.replaySet({ t: this.bar.value * r.length, playing: false }); });
    onTap(this.slowB, () => { const r = g.replay, i = SPEEDS.findIndex((s) => s[0] === r.speed); g.replaySet({ speed: SPEEDS[(i + 1) % 3][0] }); }); onTap(this.camB, () => { const c = g.replayCams || [], i = c.findIndex((q) => q.id === g.replay.cam); if (c.length) g.replaySet({ cam: c[(i + 1) % c.length].id }); });
  }
  show(on) { this.root.hidden = !on; this.icon = null; }
  frame() {
    const r = this.g.replay; if (!r) return; const k = r.length ? r.t / r.length : 0, i = r.playing ? 'pause' : 'play'; if (i !== this.icon) { this.icon = i; this.playB.innerHTML = ICON[i]; } if (Math.abs(k - (this.k ?? -1)) > 0.002) { this.k = k; this.bar.value = k; this.bar.style.setProperty('--v', k.toFixed(3)); }
    text(this.slowB, r.speed === 1 ? '1x' : r.speed === 0.5 ? '1/2x' : '1/4x'); const c = (this.g.replayCams || []).find((q) => q.id === r.cam); text(this.camB, c ? c.name : 'Camera'); if (this.was !== r.speed) { this.was = r.speed; this.slowB.setAttribute('aria-label', `Playback: ${SPEEDS.find((s) => s[0] === r.speed)?.[1] || 'custom'}`); }
  }
  key(c) { const g = this.g, r = g.replay; if (c === 'Escape' || c === 'KeyV') g.stopReplay(); else if (c === 'Space') g.replaySet({ playing: !r.playing }); else if (c === 'ArrowLeft' || c === 'ArrowRight') g.replaySet({ t: Math.max(0, Math.min(r.length, r.t + (c === 'ArrowLeft' ? -0.5 : 0.5))), playing: false }); else if (c === 'KeyC') this.camB.click(); }
}
