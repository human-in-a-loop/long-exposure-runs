import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { modules, listed } from '../tools/preload.mjs';

test('index.html names every script the game loads (if not: node tools/preload.mjs)', () => { const want = modules(); assert.ok(want.length > 100, `${want.length}`); assert.deepEqual([...listed()].sort(), [...want].sort()); });
test('no script lies around unused', () => { const used = new Set(modules()), all = readdirSync(new URL('../src/', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.js') && !f.startsWith('dev')).map((f) => `src/${f}`); assert.deepEqual(all.filter((f) => !used.has(f) && f !== 'src/main.js'), []); });
