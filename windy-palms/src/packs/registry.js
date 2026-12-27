// What the add-on packs offer: places that are built as somebody gets near, things to ride, and kinds of trouble.
// This file imports nothing, so the core can look things up here without pulling any pack in (packs/index.js does that).

/** Places, in the order they were defined. See GUIDE.md for what goes in one. */
export const PLACES = [];
/** Vehicles by kind. */
export const RIDEKIT = {};
/** Trouble by id, on top of what core chaos.js has. */
export const TROUBLES = {};

export function definePlace(def) { PLACES.push(def); return def; }
export function defineRide(def) { RIDEKIT[def.kind] = def; return def; }
export function defineChaos(def) { TROUBLES[def.id] = def; return def; }

export const placeById = (id) => PLACES.find((p) => p.id === id);
