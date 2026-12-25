// The city's buildings: fills every block in layout.js inside its pavement ring, with skate spots worked into the fronts.
import { plazas } from './buildings/plazas.js';
import { BLOCKS, KERB } from './layout.js';
import { BY_ID, hotel, decoRow } from './buildings/blocks.js';
import * as S from './buildings/specials.js';
import { garage } from './buildings/garage.js';

const BY_TYPE = {
  blackstep: S.stackBlock, xbrace: S.crosswindBlock, corncobs: S.cobBlock, glass: S.glassBlock, theatre: S.theatre, market: S.market, diner: S.diner,
  beachshops: S.beachshops, hotel, parking: garage, deco: (b, id) => decoRow(b, id === 'C1R3'), bungalows: (b, id) => S.bungalows(b, id === 'C6R1'),
};
export function build(b) {
  for (const k of BLOCKS) b.at((k.x0 + k.x1) / 2, KERB, (k.z0 + k.z1) / 2, () => (BY_ID[k.id] || BY_TYPE[k.type])(b, k.id));
  plazas(b);
}
