// What each kind of boat is like to handle, and where whoever takes it out sits. A boat with no `hull` is a runabout.
export const HULLS = {
  // top: m/s flat out. acc: from rest and near the top. turn: radians a second, slow and with way on. len: to the bow.
  // r: half its width. probes: where along it a wall is felt. seat: the rider, from the middle at the waterline.
  runabout: { top: 21, acc: [8, 3.2], turn: [0.45, 1.25], len: 2.3, r: 1.15, hop: 5.2, draft: 0.45, probes: [1.7, 0, -1.7], seat: null, drift: 1, cam: 2.1 },
  speed: { top: 44, acc: [19, 8], turn: [0.55, 1.5], len: 2.9, r: 1.2, hop: 6.6, draft: 0.4, probes: [2, 0, -2], seat: [0, -0.1, -0.35], drift: 1, cam: 2.6 },
  yacht: { top: 11, acc: [2.4, 1.3], turn: [0.14, 0.44], len: 8.6, r: 2.6, hop: 0, draft: 0.9, probes: [6.5, 2.2, -2.2, -6.5], seat: [0, 1.25, -5.4], drift: 0.6, capsizes: 4, cam: 5.2 },
  tanker: { top: 9.5, acc: [1.1, 0.8], turn: [0.06, 0.17], len: 30, r: 5.8, hop: 0, draft: 1.4, probes: [24, 12, 0, -12, -24], seat: [0, 10.6, -20.5], drift: 0.2, freight: true, cam: 11 },
  kayak: { top: 6.5, acc: [5.5, 3], turn: [2, 2.5], len: 1.7, r: 0.62, hop: 2.6, draft: 0.14, probes: [1.05, 0, -1.05], seat: [0, -0.5, -0.1], drift: 1, capsizes: 4, paddles: true, cam: 1.5 },
};
export const hullOf = (h) => HULLS[h?.hull] || HULLS.runabout;
