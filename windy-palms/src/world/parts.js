// Every module that draws a piece of the world. Each exports build(b) and gets the shared Builder at the world origin.
export const PARTS = [
  { id: 'terrain', file: './terrain.js', label: 'Raising the hills' },
  { id: 'dock', file: './dock.js', label: 'Hammering the dock together' },
  { id: 'isles', file: './isles.js', label: 'Raising the islands' },
  { id: 'city', file: './city.js', label: 'Paving the streets' },
  { id: 'buildings', file: './buildings.js', label: 'Stacking the skyline' },
  { id: 'dressing', file: './dressing.js', label: 'Planting palms' },
  { id: 'parks/bigshoulders', file: './parks/bigshoulders.js', label: 'Bolting Big Shoulders together' },
  { id: 'parks/ditch', file: './parks/ditch.js', label: 'Draining the Ditch' },
  { id: 'parks/hills', file: './parks/hills.js', label: 'Pouring the Serpent' },
  { id: 'parks/deepdish', file: './parks/deepdish.js', label: 'Baking the Deep Dish' },
  { id: 'parks/glazed', file: './parks/glazed.js', label: 'Glazing the Glazed' },
  { id: 'parks/loop', file: './parks/loop.js', label: 'Bending the Loop' },
  { id: 'parks/rooftops', file: './parks/rooftops.js', label: 'Climbing to the rooftops' },
  { id: 'parks/chrome', file: './parks/chrome.js', label: 'Polishing the chrome' },
  { id: 'parks/lowend', file: './parks/lowend.js', label: 'Mixing concrete under the L' },
  { id: 'parks/sandbar', file: './parks/sandbar.js', label: 'Sweeping the Sandbar' },
];
