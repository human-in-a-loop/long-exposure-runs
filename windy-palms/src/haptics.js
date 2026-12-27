// Small taps you can feel. Uses the iOS app's bridge when it is there, otherwise the browser's vibration if it has one.
const ios = globalThis.webkit?.messageHandlers?.haptic, MS = { light: 8, medium: 16, heavy: 34, bad: [30, 40, 60], good: [14, 50, 14] };
export const canBuzz = !!ios || (typeof navigator !== 'undefined' && !!navigator.vibrate && matchMedia('(pointer: coarse)').matches);
let last = 0;
export function buzz(kind) {
  if (!canBuzz) return; const now = performance.now(); if (now - last < 45 && kind !== 'bad') return; last = now;
  try { if (ios) ios.postMessage(kind); else navigator.vibrate(MS[kind]); } catch { /* not allowed here: stay still */ }
}
/** Which game events are worth feeling. */
export function feel(e) {
  switch (e.type) {
    case 'pop': case 'catch': case 'manualOn': case 'towOff': return buzz('light');
    case 'land': return e.speed > 3 && buzz(e.speed > 8 ? 'heavy' : 'medium');
    case 'footLand': return e.speed > 6 && buzz('medium'); case 'hopOn': case 'climb': case 'mount': case 'dismount': case 'horseJump': case 'swimOut': return buzz('light'); case 'dive': case 'splashdown': case 'skip': case 'horseLand': case 'whoa': return buzz('medium'); case 'carHop': case 'takeoff': case 'touchdown': return buzz('light'); case 'carLand': return e.speed > 5 && buzz(e.speed > 12 ? 'heavy' : 'medium'); case 'crash': return buzz(e.speed > 10 ? 'heavy' : 'medium');
    case 'grindOn': case 'towOn': case 'dropin': case 'bonk': case 'wall': return buzz('medium');
    case 'bail': case 'splash': return buzz('bad');
    case 'chute': return buzz('medium'); case 'whale': return buzz('heavy');
    case 'gap': case 'dare': return buzz('good');
  }
}
