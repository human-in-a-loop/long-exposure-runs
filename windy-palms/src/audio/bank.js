// Keeps the drawn sounds: draws them a little at a time while the game loads, then hands them to Web Audio as buffers.
import { SR } from './dsp.js';
import { SOUNDS } from './sounds.js';
import { DRUMS, NOTES } from './instruments.js';

const BOOK = { ...SOUNDS, ...DRUMS, ...NOTES };

export class Bank {
  constructor() { this.raw = new Map(); this.bufs = new Map(); this.queue = []; this.timer = 0; }
  /** Ask for sounds; `first` puts them at the head of the queue. */
  want(names, first = false) { const n = names.filter((x) => BOOK[x] && !this.has(x)); this.queue = first ? [...n, ...this.queue.filter((x) => !n.includes(x))] : [...this.queue, ...n.filter((x) => !this.queue.includes(x))]; return this; }
  has(n) { return this.raw.has(n) || this.bufs.has(n); }
  ready(names) { return names.every((n) => this.has(n)); }
  _draw(n) { if (!this.has(n)) this.raw.set(n, BOOK[n]()); }
  /** One sound per short timer tick, so drawing never holds up a frame for long. */
  start() { if (this.timer || !this.queue.length) return; this.timer = setTimeout(() => { this.timer = 0; const n = this.queue.shift(); if (n) this._draw(n); this.start(); }, 14); }
  flush() { for (const n of this.queue) this._draw(n); this.queue = []; }
  /** The finished buffer. Draws it on the spot if the queue has not got there yet. */
  get(ctx, n) {
    let b = this.bufs.get(n); if (b) return b; if (!BOOK[n]) return null;
    this._draw(n); const r = this.raw.get(n), x = r.x || r; b = ctx.createBuffer(1, x.length, r.rate || SR); b.getChannelData(0).set(x); this.bufs.set(n, b); this.raw.delete(n); return b;
  }
}
