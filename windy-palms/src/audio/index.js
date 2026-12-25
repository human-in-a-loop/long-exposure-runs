// All sound. See engine.js (the desk), sfx.js (the street), music.js and stations.js (the radio).
export { AudioEngine } from './engine.js';
import { STATIONS as ALL } from './stations.js';
/** For the menu. Station number 3 is off. */
export const STATIONS = [...ALL.map(({ name, tag }) => ({ name, tag })), { name: 'Off', tag: 'Just wheels and weather' }];
