// The mixing desk: owns the one audio context, wakes it from a tap, and keeps the game playable when sound is refused.
import { Bank } from './bank.js';
import { Sfx } from './sfx.js';
import { Radio, warm } from './music.js';
import { SOUNDS } from './sounds.js';
import { STATIONS } from './stations.js';

const quiet = (p) => { p?.catch?.(() => {}); };
const TAPS = ['pointerup', 'touchend', 'click', 'keydown'];
/** Straight up to 0.7, then bends so nothing ever passes full scale. */
const ceiling = () => { const c = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); } return c; };

export class AudioEngine {
  constructor(game) {
    this.g = game; this.ctx = null; this.faults = 0; this.hidden = false; this.ducked = false; const s = game?.settings || {}; this.vol = { music: s.music ?? 0.7, sfx: s.sfx ?? 0.9 }; this.st = s.station ?? 0;
    this.Ctx = globalThis.AudioContext || globalThis.webkitAudioContext; this.bank = new Bank();
    if (this.Ctx) this._safe(() => { this.bank.want(Object.keys(SOUNDS)); warm(this.bank, this.st); this.bank.start(); });
  }
  /** Sound must never stop the game: swallow faults, and give up quietly if they keep coming. */
  _safe(fn) { if (this.faults > 8) return undefined; try { return fn(); } catch (e) { if (this.faults++ === 0) console.warn('[audio]', e); return undefined; } }

  // ------------------------------------------------------------------ waking up
  /** Call from a tap. Safe to call again at any time. */
  unlock() {
    this._safe(() => {
      if (!this.Ctx) return; if (!this.ctx) this.wire(new this.Ctx({ latencyHint: 'interactive' })); const c = this.ctx;
      if (this.stuck > 1.5 && c.state === 'running') quiet(c.suspend().then(() => c.resume())); else if (c.state !== 'running') quiet(c.resume());
      const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0);        // a silent blip: some phones only open the speaker for a sound started by the finger
      this.stuck = 0;
    });
  }
  /** Build the desk on a context (tests pass an offline one). */
  wire(ctx) {
    this.ctx = ctx; this.stuck = 0; this.clock = 0;
    const clip = ctx.createWaveShaper(); clip.curve = ceiling(); clip.connect(ctx.destination); const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = 0.003; lim.release.value = 0.16; const trim = ctx.createGain(); trim.gain.value = 0.72; lim.connect(trim); trim.connect(clip);
    this.master = ctx.createGain(); this.master.connect(lim); this.sfxVol = ctx.createGain(); this.sfxVol.connect(this.master);
    this.radio = new Radio(ctx, this.master, this.bank); this.sfx = new Sfx(ctx, this.sfxVol, this.bank, this.radio); this.volumes(this.vol, 0); this.radio.tune(this.st);
    if (!this.taps && globalThis.addEventListener) { this.taps = () => { if (this.ctx && !this.hidden && (this.ctx.state !== 'running' || this.stuck > 1.5)) this.unlock(); }; for (const t of TAPS) addEventListener(t, this.taps, { capture: true, passive: true }); }      // phone calls and alarms take the sound away; the next tap brings it back
    return this;
  }
  /** Page hidden or shown again. */
  suspend(on) { this._safe(() => { this.hidden = !!on; const c = this.ctx; if (!c) return; if (on) quiet(c.suspend()); else if (c.state !== 'running') quiet(c.resume()); }); }

  // ------------------------------------------------------------------ settings
  volumes({ music, sfx } = {}, tau = 0.06) {
    this._safe(() => { if (Number.isFinite(music)) this.vol.music = Math.min(1, Math.max(0, music)); if (Number.isFinite(sfx)) this.vol.sfx = Math.min(1, Math.max(0, sfx)); if (!this.ctx) return; this._level(tau); });
  }
  /** Sliders are squared so the middle sounds like half. The band sits well back while a menu is open. */
  _level(tau) { const t = this.ctx.currentTime, set = (p, v) => (tau ? p.setTargetAtTime(v, t, tau) : p.setValueAtTime(v, t)); set(this.radio.vol.gain, this.vol.music ** 2 * (this.ducked ? 0.6 : 1)); set(this.sfxVol.gain, this.vol.sfx ** 2 * 1.25); }
  duck(on) { this._safe(() => { this.ducked = !!on; if (!this.ctx) return; this.radio.duck(this.ducked); this._level(0.12); }); }
  /** 0..2 are the stations, 3 is off. */
  station(i) { this._safe(() => { if (i === this.st) return; this.st = i; if (!this.ctx) return; this.sfx.dial(); this.radio.tune(STATIONS[i] ? i : -1); }); }
  skip() { this._safe(() => { if (this.ctx) { this.sfx.dial(); this.radio.skip(); } }); }
  get nowPlaying() { return this.radio?.playing || null; }

  // ------------------------------------------------------------------ from the game
  event(e, view) { if (this.ctx) this._safe(() => this.sfx.event(e, view)); }
  combo(e) { if (this.ctx) this._safe(() => this.sfx.combo(e)); }
  ui(kind) { if (this.ctx) this._safe(() => this.sfx.ui(kind)); }
  /** People, birds and trains: { type, p, n } from Life. */
  life(m) { if (this.ctx) this._safe(() => this.sfx.life(m)); }
  update(dt, view, game) {
    if (!this.ctx) return;
    this._safe(() => {
      const c = this.ctx; if (c.state !== 'running' && !c.startRendering) return;      // offline contexts pause between steps
      if (c.currentTime === this.clock) this.stuck += dt; else { this.clock = c.currentTime; this.stuck = 0; }      // running but frozen happens after a phone call
      this.radio.pump(); this.sfx.update(dt, view, game || this.g); const air = this.sfx.air || 0; if (air !== this.airK) { this.airK = air; this.radio.air(air); }
    });
  }
}
