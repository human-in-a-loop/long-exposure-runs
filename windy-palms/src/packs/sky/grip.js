// Shared by the places in the sky. Grind lines are renumbered whenever anything else is built or taken down (the boardwalk
// far below, another place), and a grind under way would then carry on along somebody else's rail. This keeps hold of ours.
export function keepGrip(k) {
  k.onStep((dt, c) => {
    const sk = c.sk, g = sk.mode === 'grind' && sk.gr, w = sk.w; if (!g || !g.e || w.edges[g.e.id] === g.e) return;
    const e = g.e, f = w.edges.find((o) => o.ax === e.ax && o.ay === e.ay && o.az === e.az && o.bx === e.bx && o.by === e.by && o.bz === e.bz); if (f) g.e = f;
  });
}
