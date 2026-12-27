// Our own 5 x 7 block letters for things that move: the sign atlas belongs to the city, so these are cut from flat pieces.
const FONT = { A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [15, 16, 16, 16, 16, 16, 15], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [15, 16, 16, 19, 17, 17, 14], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31], N: [17, 25, 25, 21, 19, 19, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 10, 10, 4], Y: [17, 17, 10, 4, 4, 4, 4], M: [17, 27, 21, 21, 17, 17, 17], W: [17, 17, 17, 21, 21, 27, 17], 2: [14, 17, 1, 6, 8, 16, 31], 4: [18, 18, 18, 31, 2, 2, 2], ' ': [0, 0, 0, 0, 0, 0, 0], ':': [0, 4, 4, 0, 4, 4, 0] };
/** Width of a line of text in letter pixels; every letter is 7 high. */
export const inkWidth = (text) => text.length * 6 - 1;
/**
 * Calls cell(u0, u1, v0, v1) for as few rectangles as cover the text; u runs right in reading direction, v down.
 * rows: never join pixels of different rows, for text that lies on a curve.
 */
export function ink(text, cell, rows = false) {
  [...text].forEach((ch, i) => {
    const G = FONT[ch].map((r) => [4, 3, 2, 1, 0].map((k) => r >> k & 1)), on = (u, v) => u < 5 && v < 7 && G[v][u] === 1;
    for (let v = 0; v < 7; v++) for (let u = 0; u < 5; u++) {
      if (!on(u, v)) continue; let w = 1, h = 1; while (on(u + w, v)) w++; while (!rows && on(u, v + h)) h++;
      if (w >= h) h = 1; else w = 1; for (let k = 0; k < w; k++) for (let j = 0; j < h; j++) G[v + j][u + k] = 2; cell(i * 6 + u, i * 6 + u + w, v, v + h);
    }
  });
}
