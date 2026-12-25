// The hills: the Dome, the Serpent and its plaza, Gravity Ave, Skyline Drive, the letters.
import { buildSerpent } from './hills/serpent.js';
import { buildSkyline, buildConnector, buildTruck } from './hills/roads.js';
import { buildGravity } from './hills/gravity.js';
import { buildPlaza } from './hills/plaza.js';
import { buildLetters } from './hills/letters.js';
import { buildDome } from './hills/dome.js';

export function build(b) { for (const f of [buildDome, buildSerpent, buildSkyline, buildConnector, buildTruck, buildGravity, buildPlaza, buildLetters]) f(b); }
