// Opens a page of the game in headless Chromium. Software 3D is slow, so at most two run at once across all processes.
import { createRequire } from 'node:module';
import { mkdirSync, rmdirSync, statSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve } from './serve.mjs';

const LOCKS = join(tmpdir(), 'windy-palms-browsers'), SLOTS = 2;
async function slot() {
  mkdirSync(LOCKS, { recursive: true });
  for (;;) { for (let i = 0; i < SLOTS; i++) { const d = join(LOCKS, `slot${i}`); try { mkdirSync(d); const beat = setInterval(() => { try { const t = new Date(); utimesSync(d, t, t); } catch { /* gone */ } }, 5000); beat.unref(); const free = () => { clearInterval(beat); try { rmdirSync(d); } catch { /* gone */ } }; process.once('exit', free); return free; } catch { try { if (Date.now() - statSync(d).mtimeMs > 30000) rmdirSync(d); } catch { /* raced */ } } } await new Promise((r) => setTimeout(r, 400)); }
}
/** @returns {{page, errors:string[], url:string, close:()=>Promise<void>}} */
export async function open(path = 'index.html', { size = [844, 390], dpr = 1, touch = false, timeout = 240000, wait = 'globalThis.ready' } = {}) {
  let free = await slot(); const { chromium } = createRequire(import.meta.url)('playwright'), srv = await serve(); const errors = [], seen = new Map(), note = (t) => { t = t.replace(/0x[0-9a-f]+/g, '0x').slice(0, 900); const n = (seen.get(t) || 0) + 1; seen.set(t, n); if (n === 1) errors.push(t); }; let browser;
  try {
    browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch }), page = await ctx.newPage();
    page.on('pageerror', (e) => note(`error: ${e.stack || e.message}`)); page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|swiftshader|software WebGL/i.test(m.text()))) note(`${m.type()}: ${m.text()}`); }); page.setDefaultTimeout(timeout);
    const url = `http://127.0.0.1:${srv.port}/`; await page.goto(url + path); if (wait) await page.waitForFunction(wait, null, { timeout, polling: 200 }).catch((e) => { errors.push(`wait: ${e.message.split('\n')[0]}`); });
    return { page, errors, url, rest: () => { free?.(); free = null; }, work: async () => { free ||= await slot(); }, close: async () => { await browser.close().catch(() => {}); await srv.close(); free?.(); } };      // rest: stay open but let others draw
  } catch (e) { await browser?.close().catch(() => {}); await srv.close(); free(); throw e; }
}

/** Real multi-touch on a page opened with touch: true. Positions in CSS pixels, any finger ids. */
export async function fingers(page) {
  const cdp = await page.context().newCDPSession(page), on = new Map(), say = (type, list) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: list.map(([id, p]) => ({ id, x: p[0], y: p[1] })) });
  return {
    async down(id, x, y) { on.set(id, [x, y]); await say('touchStart', [...on]); },
    async move(id, x, y) { if (!on.has(id)) return; on.set(id, [x, y]); await say('touchMove', [...on]); },
    async up(id) { const p = on.get(id); if (!p) return; on.delete(id); await say('touchEnd', [[id, p]]); },          // the browser wants the fingers that left, not the ones that stay
    async cancel() { on.clear(); await say('touchCancel', []); },
  };
}
