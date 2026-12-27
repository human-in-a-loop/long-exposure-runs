// What has been added lately, so that it can be found. Each entry can take you there.
// go: { spawn } travels to a spot, { dive } goes under, { chaos } sets it off where you are, { look } plays as them.
// An entry whose target is not in the game is left out, so the list can never point at nothing.

import { REACHES } from './world/reaches.js';

/** Bump this when entries are added: players are told once that there is something new. */
export const NEWS_AT = 16;

export const NEWS = [
  { group: 'Peace and quiet', items: [
    { title: 'The Long Walk is peaceful', text: 'No bubbles, storms, big waves or anything that bites, the whole way out.', go: { walk: 0.05 } },
  ] },
  // one entry for each stretch of the walk; each takes you just inside its gate
  { group: 'Seafood on the Long Walk', items: REACHES.map((R) => ({ title: R.name, text: `Miles ${R.from} to ${R.to}. ${R.sub}. Bring a pole.`, go: { walk: R.from ? R.from + 0.02 : 0.05 } })) },
  { group: 'Worse weather', items: [
    { title: 'The Drake, twice as bad', text: 'Double the waves, twice the ice, sharks and a storm that never stops. Keep your bows to it.', go: { drake: true } },
  ] },
  { group: 'New riders', items: [
    { title: 'Ria Vale', text: 'Runs on a blade, skates on both.', go: { look: 'ria' } },
    { title: 'Ohmie', text: 'A robot. Fully charged, mostly.', go: { look: 'ohmie' } },
    { title: 'Zib', text: 'Visiting from a long way up. Loves the ramps.', go: { look: 'zib' } },
  ] },
  { group: 'Make a friend', items: [
    { title: 'Biscuit the dog', text: 'Waiting on the plaza. Sniffs out golden doughnuts.', go: { spawn: 'chrome' } },
    { title: 'Mango the parrot', text: 'Flies round you at the pier, and sits on your shoulder when you stop.', go: { spawn: 'pier' } },
    { title: 'Pebble the penguin', text: 'On Frostcap. Will dive wherever you dive.', go: { spawn: 'frost' } },
    { title: 'Bolt the robot', text: 'Hovers about at the gate of Scrapheap Reach.', go: { spawn: 'junk-gate' } },
    { title: 'Inky the octopus', text: 'A baby, down at the drowned funfair.', go: { dive: 'funfair' } },
  ] },
  { group: 'New islands', items: [
    { title: 'Hamper Isle', text: 'Lunch for giants: skate off a cake, carve a teacup, get fired out of a toaster.', go: { spawn: 'picnic-cake' } },
    { title: 'Crumbleton', text: 'A castle skate park: a long chute off the tall tower, knights, pies and a dragon.', go: { spawn: 'castle-tower' } },
    { title: 'Arcade Key', text: 'Neon nights, a loop off the Spire and giant cabinets with bounce buttons.', go: { spawn: 'neon-spire' } },
    { title: 'Dustbowl', text: 'A pyramid face to ride down, camels, a very large cat and a friendly worm.', go: { spawn: 'dust-peak' } },
    { title: 'Petalfall', text: 'Blossom, a switchback road and a rail that runs down the whole hill.', go: { spawn: 'petal-pagoda' } },
    { title: 'Scrapheap Reach', text: 'A drain pipe off a container tower, tyre pads, a crusher and a robot dog.', go: { spawn: 'junk-summit' } },
    { title: 'Chompwood', text: 'Very large old bones. Mind the tail, then ride down it.', go: { spawn: 'dino-top' } },
    { title: 'Sporehaven', text: 'Giant mushrooms. Round and round the big one.', go: { spawn: 'shroom-top' } },
    { title: 'Toybox Atoll', text: 'A giant left the playroom out, and you are very small.', go: { spawn: 'toy-top' } },
    { title: 'Lollipop Isle', text: 'Everything here is made of sweets.', go: { spawn: 'lolly-top' } },
  ] },
  { group: 'New rides', items: [
    { title: 'Ziplines', text: 'Four cables off the skyscraper roofs. Let go whenever you dare.', go: { ride: 'zip' } },
    { title: 'The Gale Force', text: 'A rollercoaster off the north hill: over the crest and straight down to skim the sea.', go: { ride: 'coaster' } },
    { title: 'Giant snail', text: 'Glide into a wall and keep going. Skyscrapers included.', go: { ride: 'snail' } },
    { title: 'Pogo stick', text: 'Tap just as you land. Keep the beat and clear the houses.', go: { ride: 'pogo' } },
    { title: 'Dragon', text: 'Hold up to take off, push to fly fast, tap for fire.', go: { ride: 'dragon' } },
    { title: 'Catapult', text: 'Sit in the bucket, aim, tap. Mind the landing.', go: { ride: 'catapult' } },
    { title: 'Human cannon', text: 'Climb in, aim, tap. Pull your chute on the way down.', go: { ride: 'cannon' } },
    { title: 'Rolling bubble', text: 'Run about inside it: down hills, across the sea, off walls.', go: { ride: 'bubble' } },
    { title: 'Monster truck', text: 'Climbs walls, jumps, floats and flattens the traffic.', go: { ride: 'monster' } },
    { title: 'Hot air balloon', text: 'Burn to rise, let air out to drop. Each height has its own wind.', go: { ride: 'balloon' } },
    { title: 'Giant pelican', text: 'Tap to flap, dive, and skim the sea for fish.', go: { ride: 'pelican' } },
    { title: 'Submarine', text: 'A headlight, a sonar ping and the whole sea floor.', go: { ride: 'sub' } },
    { title: 'Seaplane', text: 'Take off from the water and barrel roll.', go: { ride: 'seaplane' } },
    { title: 'Jet ski', text: 'Fast, bouncy, and there are striped ramps out on the water.', go: { ride: 'jetski' } },
    { title: 'Hovercraft', text: 'Land or sea, it does not care.', go: { ride: 'hovercraft' } },
    { title: 'Dirt bike', text: 'Wheelies, backflips and big air off the ditch.', go: { ride: 'dirtbike' } },
  ] },
  { group: 'In the sky', items: [
    { title: 'Cloud Nine', text: 'A skate park on a cloud. Watch the edges.', go: { spawn: 'cloudnine-deck' } },
    { title: 'The Drifts', text: 'Floating rocks, long rails and whales overhead.', go: { spawn: 'drifts-crown' } },
    { title: 'Little Moon', text: 'Low gravity, big jumps, mind the edge.', go: { spawn: 'moon-pad' } },
  ] },
  { group: 'Under the sea', items: [
    { title: 'Soggy Stacks', text: 'A sunken library. The books swim. Keep it down.', go: { dive: 'library' } },
    { title: 'Cogwater Deep', text: 'Sunken clockworks. Ride the cogs; the great clock keeps your time of day.', go: { dive: 'cogwater' } },
    { title: 'Brinewell Funfair', text: 'A drowned fair: ride the big wheel and the seahorses.', go: { dive: 'funfair' } },
    { title: 'Old Windy', text: 'The part of town that went for a swim.', go: { dive: 'drowned' } },
    { title: 'The Glow Gardens', text: 'Everything here grew its own night light.', go: { dive: 'glow' } },
    { title: 'Ship Graveyard', text: 'Where ships come to have a long lie down.', go: { dive: 'wrecks' } },
    { title: 'Gillfolk Village', text: 'Friendly neighbours with fins.', go: { dive: 'gillfolk' } },
    { title: 'Kelp Cathedral', text: 'Quiet, please. Except the otters.', go: { dive: 'kelp' } },
  ] },
  { group: 'Also new', items: [
    { title: 'Street life', text: 'Food carts, buskers who cheer a good trick, and wheelchair skaters out on their laps.', go: { spawn: 'riverwalk' } },
    { title: 'P-A-L-M-S', text: 'A trick-off with the locals: land what they call, then call your own.', go: { game: 'palms' } },
    { title: 'Gate runs', text: 'Race the clock through glowing rings. Board, car, boat, sky and sea.', go: { spawn: 'race-loop' } },
    { title: 'Buried treasure', text: 'Bottles bob in the sea, the first just off this dock. Each one marks a stash.', go: { spawn: 'race-harbour' } },
  ] },
  { group: 'Cause some trouble', items: [
    { title: 'Paper storm', text: 'Somebody opened the returns bin.', go: { chaos: 'pages' } },
    { title: 'The floor is lava', text: 'Orange patches everywhere. Do not touch them.', go: { chaos: 'lava' } },
    { title: 'Goose on the loose', text: 'It has seen you. Outrun it.', go: { chaos: 'goose' } },
    { title: 'Loose cogs', text: 'The clockworks are coming apart overhead.', go: { chaos: 'cogs' } },
    { title: 'Pie fight', text: 'Pies over the wall. Some of them are cherry.', go: { chaos: 'pies' } },
    { title: 'Strike!', text: 'Ten giant pins ahead and a ball the size of a shed behind you.', go: { chaos: 'bowling' } },
    { title: 'Piñata', text: 'Jump into it three times and it rains sweets.', go: { chaos: 'pinata' } },
    { title: 'Snow day', text: 'Snowmen with good arms. Skate straight through them.', go: { chaos: 'snow' } },
    { title: 'Parade!', text: 'A marching band and four very large balloons, on the nearest street.', go: { chaos: 'parade' } },
    { title: 'Fireworks Night', text: 'Stand well back. There is nowhere to stand well back.', go: { chaos: 'fireworks' } },
    { title: 'Big Pinchy', text: 'A very large crab, coming your way.', go: { chaos: 'crab' } },
    { title: 'Rubber chickens', text: 'Thousands of them. Well, lots.', go: { chaos: 'chickens' } },
    { title: 'The Big Cheese', text: 'Runaway dairy. Do not try to catch it.', go: { chaos: 'cheese' } },
    { title: 'Sea Serpent', text: 'It only wants a little look at you.', go: { chaos: 'serpent' } },
  ] },
];
