// Shared ids for look (MAT) and feel (SURF). The world shader switches on MAT; physics and audio switch on SURF.

export const SURF = {
  CONCRETE: 0,  // smooth, neutral roll
  ASPHALT: 1,   // rougher, louder
  WOOD: 2,      // hollow
  METAL: 3,
  GRASS: 4,     // slow
  SAND: 5,      // very slow
  BRICK: 6,     // bumpy pavers
  PAINT: 7,     // fastest: painted / ramp ply
  STAIRS: 8,    // invisible ramp under a stair set: rattles and slows
  ROCK: 9,      // hillside scrub, slow
  SOFT: 10,     // foam, awnings: safe landing
  NORIDE: 11,   // walls, roofs of cars: always slides you off
};

/** Rolling drag (m/s²) and audio roughness per surface. */
export const SURF_INFO = [
  { name: 'concrete', drag: 0.10, rough: 0.35 },
  { name: 'asphalt', drag: 0.16, rough: 0.7 },
  { name: 'wood', drag: 0.10, rough: 0.3 },
  { name: 'metal', drag: 0.08, rough: 0.2 },
  { name: 'grass', drag: 3.2, rough: 1 },
  { name: 'sand', drag: 4.6, rough: 1 },
  { name: 'brick', drag: 0.35, rough: 1 },
  { name: 'paint', drag: 0.06, rough: 0.15 },
  { name: 'stairs', drag: 3.0, rough: 1 },
  { name: 'rock', drag: 1.6, rough: 1 },
  { name: 'soft', drag: 1.0, rough: 0.5 },
  { name: 'noride', drag: 0.5, rough: 0.5 },
];

export const MAT = {
  PLAIN: 0,      // vertex colour only
  CONCRETE: 1,   // fine speckle, soft stains, expansion joints every 4 m of uv
  ASPHALT: 2,    // coarse grain, faint cracks
  BRICK: 3,      // running-bond brick, uv in metres
  WOOD: 4,       // planks running along v, 0.16 m wide in u
  GLASS: 5,      // curtain wall: 1.5 x 3.6 m panes, sky reflection, lit at night
  OFFICE: 6,     // punched windows in masonry: 3 x 3.6 m bays
  LOFT: 7,       // brick wall with 3 x 3.6 m factory windows
  DECO: 8,       // stucco with 4 x 3.4 m windows and rounded bands
  METAL: 9,      // painted steel, mild highlight, rivet noise
  CHROME: 10,    // mirror of the sky
  GRASS: 11,
  SAND: 12,
  PAINT: 13,     // glossy ramp surface, 2.4 x 1.2 m panel seams
  GLOW: 14,      // neon / lamp: vertex colour emitted, stronger at night. aux: 0 full, up to 239 dims it, exactly 40 = see-through light beam, 240 and up = chain-link
  LEAF: 15,      // foliage: sways, lit from both sides
  SIGN: 16,      // samples the sign atlas with uv
  TILE: 17,      // 0.15 m glossy pool tile
  ROCK: 18,      // dry hillside scrub
  LANE: 19,      // road paint: flat colour, slightly worn
  FROST: 20,     // glossy icing
  WATERFALL: 21, // scrolling white water streaks along v
  SHOP: 22,      // shopfront: 4 x 3.2 m glazed bays with a lit fake interior
};

/** Default SURF for each MAT. */
export const MAT_SURF = [0, 0, 1, 6, 2, 11, 11, 11, 11, 3, 3, 4, 5, 7, 3, 10, 11, 7, 9, 1, 7, 0, 11];

/** House colours. Parks may add their own signature colours on top. */
export const PAL = {
  concrete: 0xcfc6b8, concreteWarm: 0xd9cbb4, concreteCool: 0xb9bcc2, concreteDark: 0x8f8b88,
  asphalt: 0x55525c, asphaltDark: 0x434149, lane: 0xe9e2cf, laneYellow: 0xf0b43c, curb: 0xbdb5a8, sidewalk: 0xc4bbae,
  steel: 0x5f6b72, steelGreen: 0x3f6b62, rust: 0x9a4f36, bridgeRed: 0xa8443a,
  brickRed: 0x9c5140, brickBrown: 0x7d5140, brickTan: 0xc09a72, brickDark: 0x5c4340,
  glassTeal: 0x4d7f8c, glassBlue: 0x51739a, glassBronze: 0x6d5847, glassBlack: 0x2b2c33,
  stuccoPink: 0xf0a99b, stuccoMint: 0x9fd0bd, stuccoCream: 0xf3dfb8, stuccoCoral: 0xee8468, stuccoSky: 0x9cc7dd, stuccoButter: 0xf6cf7a,
  palmLeaf: 0x5f8a45, palmLeafDry: 0x9a8a4c, palmTrunk: 0x92765a, treeLeaf: 0x6f8f45, hedge: 0x557a40,
  sand: 0xe6cb98, grass: 0x7f9a50, scrub: 0xa89a62, rock: 0xa88a68, dirt: 0xa07c58,
  flagBlue: 0x6fc0de, flagRed: 0xe2413c, white: 0xf6f1e6, ink: 0x26222e,
  hotPink: 0xff4f8b, turquoise: 0x25c0b7, mustard: 0xf2ac2e, tangerine: 0xff7f3b, cobalt: 0x2b55c9, lime: 0xa6d13f, plum: 0x6b3f74,
  frosting: 0xff8fb8, dough: 0xd79a56, crust: 0xc98744, cheese: 0xf7c64b, sauce: 0xcf3b25, pepperoni: 0xa32a22, basil: 0x4f8a3a,
  woodPly: 0xd2a56c, woodDeck: 0xa9825c, steelCoping: 0xd8dde0,
};
