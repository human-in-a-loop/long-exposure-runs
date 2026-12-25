// Lines here are long, so a // comment in the wrong place can swallow the code behind it without any error. This looks for that.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), files = [];
(function walk(d) { for (const f of readdirSync(root + d, { withFileTypes: true })) if (f.isDirectory()) walk(`${d}/${f.name}`); else if (/\.m?js$/.test(f.name)) files.push(`${d}/${f.name}`); }).call(null, 'src'); for (const f of readdirSync(root + 'tools')) files.push(`tools/${f}`);

/** Every line comment with code in front of it: [line, text]. Reads strings, templates and patterns roughly the way the language does. */
function behind(src) {
  const out = [], tpl = []; let i = 0, line = 1, last = '', from = 0; const n = src.length, text = (q) => { while (i < n && src[i] !== q) { if (src[i] === '\\') i++; else if (src[i] === '\n') line++; i++; } i++; last = 'x'; };
  const template = () => { while (i < n) { if (src[i] === '\\') i += 2; else if (src[i] === '`') { i++; break; } else if (src[i] === '$' && src[i + 1] === '{') { tpl.push(0); i += 2; break; } else { if (src[i] === '\n') line++; i++; } } last = 'x'; };
  while (i < n) {
    const c = src[i], d = src[i + 1]; if (c === '\n') { line++; i++; from = i; continue; }
    if (c === '/' && d === '/') { let j = src.indexOf('\n', i); if (j < 0) j = n; if (src.slice(from, i).trim()) out.push([line, src.slice(i + 2, j).trim()]); i = j; continue; }
    if (c === '/' && d === '*') { const j = src.indexOf('*/', i + 2) + 2; line += src.slice(i, j).split('\n').length - 1; i = j; continue; }
    if (c === "'" || c === '"') { i++; text(c); continue; } if (c === '`') { i++; template(); continue; } if (c === '}' && tpl.at(-1) === 0) { tpl.pop(); i++; template(); continue; } if (tpl.length && c === '{') tpl[tpl.length - 1]++; if (tpl.length && c === '}') tpl[tpl.length - 1]--;
    if (c === '/' && !/[\w)\]]/.test(last)) { i++; let set = false; while (i < n && (src[i] !== '/' || set)) { if (src[i] === '\\') i++; else if (src[i] === '[') set = true; else if (src[i] === ']') set = false; i++; } i++; last = 'x'; continue; }
    if (!/\s/.test(c)) last = c; i++;
  }
  return out;
}
const code = (t) => /[;}]$/.test(t) && /[=(]/.test(t) || /\b(this|b|g|w|q|sk)\.\w+\(/.test(t) || /\b(for|if|while) \(.*\)/.test(t) || /=> [({]/.test(t);

test('the scanner notices swallowed code and leaves words alone', () => {
  const s = "const a = 'x // y', r = /[/]\\/\\//, t = `${a // b()\n} // c()`;\nfoo();      // calm words this.tick(1); this.draw(1);\nbar();      // calm words, seven of them (really)\n// this.own(line);\n"; assert.deepEqual(behind(s).map(([l, t]) => [l, code(t)]), [[1, false], [3, true], [4, false]]);
});
test('no comment hides code', () => { const found = []; for (const f of files) for (const [line, t] of behind(readFileSync(root + f, 'utf8'))) if (code(t)) found.push(`${f}:${line} // ${t.slice(0, 90)}`); assert.deepEqual(found, []); });
