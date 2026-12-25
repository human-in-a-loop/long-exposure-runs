// The city floor: streets, pavements, river, bridges, lakefront, pier, elevated railway and the strip south of the Ditch.
import { buildStreets } from './city/streets.js';
import { buildRiver } from './city/river.js';
import { buildBridges } from './city/bridges.js';
import { buildShore } from './city/shore.js';
import { buildPier } from './city/pier.js';
import { buildRailway } from './city/railway.js';

export function build(b) { for (const part of [buildStreets, buildRiver, buildBridges, buildShore, buildPier, buildRailway]) part(b); }
