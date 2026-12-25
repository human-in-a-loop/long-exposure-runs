// Settings and records. Kept in the browser, and by claude.ai too where the page was given `db` and `user`, because Safari
// empties the storage of a framed page when it is closed. Nothing is sent there before the old save has been read and merged.
const KEY = 'windy-palms-v1';
export class Save {
  constructor() { let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch { /* none */ } this.had = !!s; this.data = s || {}; this.gate = new Promise((ok) => { this.open = ok; }); this.old = this._read().catch(() => null); }
  /** What claude.ai has. A copy from its cache may be out of date, so wait for the answer it stands by. */
  async _read() {
    const c = globalThis.claude, db = await c?.use?.('db'), user = db && await c.use('user'), id = user && await user.id(); if (!id) return null;
    const doc = db.doc(`data/users/${id}/windy-palms`), s = await new Promise((ok, no) => { const stop = doc.onSnapshot((q) => { if (q.metadata.fromCache) return; ok(q); setTimeout(() => stop()); }, no); });
    this.doc = doc; return s.exists ? JSON.parse(s.data().save) : null;
  }
  put(o) { this.next = JSON.stringify(o); try { localStorage.setItem(KEY, this.next); } catch { /* private mode: play on without saving */ } if (document.hidden) this.wake?.(); this._send(); }
  /** One write at a time, only when something changed, at most one every ten seconds; at once when the page is being put away. */
  async _send() {
    if (this.busy) return; this.busy = true; await this.gate;
    while (this.doc && this.next !== this.sent) { const t = this.next; try { await this.doc.set({ save: t }); } catch { break; } this.sent = t; if (!document.hidden) await new Promise((ok) => { this.wake = ok; setTimeout(ok, 10000); }); }
    this.busy = false;
  }
}
