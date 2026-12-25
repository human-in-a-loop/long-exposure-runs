// The Ditch: a concrete flood channel from the dam to the lake, the Spillway that feeds it and the freeway that never crossed it.
import { buildShell } from './ditch/shell.js';
import { buildPipes } from './ditch/pipes.js';
import { buildPark } from './ditch/park.js';
import { buildDam } from './ditch/dam.js';
import { buildNowhere } from './ditch/nowhere.js';
import { buildDressing } from './ditch/dressing.js';

export function build(b) { for (const f of [buildShell, buildPipes, buildPark, buildDam, buildNowhere, buildDressing]) f(b); }
