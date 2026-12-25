// Three made-up radio stations and every tune on them, written as data. How to read the score:
//   prog   one chord per bar, '/' splits a bar in half
//   drums  sixteenths: x hit, X accent, o soft, - ghost, . rest. Lanes: k kick, s snare, c clap, h hat, o open hat, r ride or rim, ...
//   comp   keyboard rhythm, '_' holds.  riffs: guitar rhythm, m muted chug, x ringing, - stop
//   bass   notes relative to the chord: r root, o octave, t third, f fifth, s seventh, F and S below the root, n and N lead into the next chord
//   tops, leads   real notes; '_' holds, '~' slides, '!' leans, ',' ghosts
//   form   sections in order: n bars, p chords, d drum groups, b bass, k keys, v pad level, m top line, l lead, g guitars, cut filter sweep

const house = {
  name: 'Low End FM', tag: 'Deep crust house, all day',
  sound: {
    level: 1.08, drums: 0.84, pump: 0.62, low: 29, dust: 0.05, hit: 'organ', leadGain: 0.5,
    kit: { k: ['kickH', 0.56], c: ['clap', 1.05, 0.04, 0.2], s: ['snareH', 0.7, 0, 0.15], h: ['hatH', 0.55, 0.16], o: ['openH', 0.6, -0.14, 0.03], j: ['shaker', 0.5, -0.4], r: ['rim', 0.5, 0.35, 0.2], q: ['hiConga', 0.55, 0.42, 0.15], w: ['loConga', 0.6, 0.3, 0.12], t: ['tamb', 0.42, -0.5], z: ['crash', 0.5, -0.1, 0.2] },
    bass: { osc: [['sine', 0, 0.42], ['sawtooth', 0, 0.42], ['triangle', 12, 0.16, 4]], cut: 620, env: 1700, q: 1.5, att: 0.005, dec: 0.12, sus: 0.72, rel: 0.03, drive: 2.4, level: 0.215 },
    lead: { osc: [['triangle', 0, 0.6], ['square', 0, 0.16, 7]], cut: 1900, env: 1700, q: 0.8, att: 0.012, dec: 0.2, sus: 0.7, rel: 0.07, glide: 0.035, vib: 14 },
    keys: { tines: [0.8, -0.12, 0.2, 0.1], organ: [0.58, -0.12, 0.18, 0.12], pad: [0.5, 0, 0.3, 0], vox: [0.7, 0.2, 0.34, 0.34], vibes: [1, 0.25, 0.32, 0.3] },
  },
  songs: [
    {
      name: 'Extra Cheese, Extra Sub', key: 'Fm', bpm: 122, swing: 0.565, keys: 'organ', pad: 'pad', top: 'vibes', low: 29, mid: 55,
      prog: { a: 'Fm9 Fm9 Dbmaj9 Eb13', b: 'Bbm9 Cm7 Dbmaj9 Eb9sus', c: 'Dbmaj9 Dbmaj9 Cm7 C7#9' },
      drums: { kick: { k: 'x...x...x...x...' }, clap: { c: '....x.......x...' }, hats: { o: '..x...x...x...x.', h: 'x..ox..ox..ox.oo' }, tick: { h: '..o...o...o...o.' }, shake: { j: 'oxoXoxoXoxoXoxoX' }, hand: { q: '...x..x....x....|...x..x..x.x....', w: '..........x...x.|.........x....x.' }, rim: { r: '...x.....x..x...' } },
      fills: { a: { k: 'x..x..x.', c: '..x.x.xx' }, b: { q: 'x.xx..x.', w: '.x..xx.x', k: 'x...x...' } },
      comp: { a: 'x..x..x....x..x.|..x..x..x...x...', b: 'x_....x_..x_....|..x...x_....x.x.', c: 'x_____..........|......x_..x_....' },
      bass: { a: 'r . . r . . o . . . r . . s o .|r . . r . . f . . s . o . f . n', b: 'r . r . . . o . . r . . f . s .|r . r . . . f . . o . s . f . n', c: 'r _ _ _ _ _ . . . . . . F _ S _' },
      tops: { a: 'c5 . . ab4 . . bb4 . . . . . eb5 . c5 .|. . . . . . . . . . . . f4 . ab4 .|ab4 . . c5 . . bb4 . . . . . g4 . f4 .|. . . . . . . . eb4 . g4 . bb4 . . .', b: 'eb5 . . . c5 . . . . . ab4 . . . . .|. . bb4 . . . c5 . . . . . . . . .' },
      leads: { a: 'f5 _ _ _ eb5 _ . db5 _ _ . . bb4 _ . .|c5 _ _ . eb5 _ _ . g5 _ _ _ _ _ . .|f5 _ _ . eb5 _ . c5 _ . ab4 _ _ _ . .|bb4 _ _ _ _ _ ~c5 _ ~db5 _ _ _ _ _ . .', b: 'ab4 _ . ab4 _ . c5 _ _ _ . . eb5 _ _ .|f5 _ _ _ ~eb5 _ _ _ . . c5 _ _ _ . .|g5 _ _ . f5 _ . eb5 _ _ . . c5 _ . .|e5 _ _ _ _ _ _ _ ~db5 _ _ _ _ . . .' },
      form: [{ n: 4, p: 'a', d: 'kick tick shake', k: 'c', v: 0.7, cut: [700, 6000] }, { n: 8, p: 'a', d: 'kick clap hats hand', b: 'a', m: 'b', fill: 'b' }, { n: 16, p: 'a', d: 'kick clap hats shake hand', b: 'a', k: 'a', m: 'a', crash: 0.8, fill: 'a' }, { n: 8, p: 'b', d: 'kick clap hats shake', b: 'b', k: 'b', l: 'a', crash: 0.7 }, { n: 8, p: 'c', d: 'rim shake', b: 'c', k: 'c', v: 1, m: 'b', cut: [900, 9000], rise: 0.2, fill: 'b' }, { n: 16, p: 'a', d: 'kick clap hats shake hand', b: 'a', k: 'a', m: 'a', crash: 0.9, fill: 'a' }, { n: 8, p: 'b', d: 'kick clap hats shake rim', b: 'b', k: 'b', l: 'a', v: 0.6 }, { n: 8, p: 'c', d: 'kick clap hats hand', b: 'b', k: 'a', l: 'b', fill: 'a' }, { n: 8, p: 'a', d: 'kick clap hand rim', b: 'a', m: 'b', crash: 0.6 }, { n: 6, p: 'a', d: 'kick tick shake', k: 'c', cut: [7000, 350] }],
    },
    {
      name: 'Transfer at Sunset', key: 'Em', bpm: 118, swing: 0.58, keys: 'tines', pad: 'pad', top: 'vox', low: 28, mid: 54,
      prog: { a: 'Cmaj9 Bm7 Em9 Em9', b: 'Am9 Bm7 Cmaj9 D13', c: 'Am9 Em9 Cmaj9 Bm7' },
      drums: { kick: { k: 'x...x...x...x...' }, clap: { c: '....x.......x..-' }, hats: { o: '..x...x...x...x.', h: '-.-.-.-o-.-.-.oo' }, shake: { j: 'x.oxx.oxx.oxx.ox' }, rim: { r: 'x..x..x...x..x..' }, hand: { w: '......x...x.....|......x..x....x.', q: '...x........x.x.|...x........x...' }, soft: { k: 'x.......x.......', r: '....x.......x...' } },
      fills: { a: { c: '...x..xx', k: 'x...x...' }, b: { w: 'x.xx.x..', q: '......xx', k: 'x.......' } },
      comp: { a: 'x____.....x_.x__|_...x____.......', b: 'x_.x__....x_x...|..x_.x__..x_x_..', c: 'x_______________' },
      bass: { a: 'r _ . . . . r . . f . . s . o .|r _ . . r . . f _ . . F . . n .', b: 'r . . r . . f . r . . r . . s .|r . . o . . f . r . . F . S n .', c: 'r _ _ _ _ _ _ _ . . . . f _ s _' },
      tops: { a: 'b4 . . . . . g4 . . . . . . . . .|. . . . a4 . . b4 . . . . . . . .|g4 . . g4 . . b4 . . . . . d5 . . .|. . . . . . . . . . . . . . . .', b: '. . . . . . e5 . . d5 . . b4 . . .|. . . . . . d5 . . a4 . . . . . .' },
      leads: { a: 'e5 _ _ . d5 _ ~c5 _ . . b4 _ _ _ . .|d5 _ _ _ _ _ f#5 _ e5 _ d5 _ . . . .|g5 _ _ . f#5 _ e5 _ . . d5 _ b4 _ . .|a4 _ _ _ ~b4 _ _ _ e5 _ _ _ _ _ . .', b: 'c5 _ . e5 _ . a5 _ _ _ _ . g5 _ e5 _|~g5 _ _ _ . . e5 _ d5 _ b4 _ _ _ . .|e5 _ . d5 _ . b4 _ _ _ . . g4 _ a4 _|b4 _ _ _ _ _ _ _ _ _ . . . . . .' },
      form: [{ n: 4, p: 'a', k: 'c', v: 0.8, d: 'soft', cut: [700, 2600] }, { n: 8, p: 'a', d: 'kick shake', k: 'a', cut: [2600, 9000], fill: 'a' }, { n: 16, p: 'a', d: 'kick clap hats shake', b: 'a', k: 'a', m: 'a', crash: 0.6, fill: 'b' }, { n: 8, p: 'b', d: 'kick clap hats shake rim', b: 'b', k: 'b', l: 'a', crash: 0.6 }, { n: 8, p: 'c', d: 'kick clap hats hand', b: 'b', k: 'b', m: 'b', v: 0.6, fill: 'a' }, { n: 8, p: 'c', d: 'soft', b: 'c', k: 'c', v: 1, l: 'b', rise: 0.16, cut: [8000, 3000] }, { n: 16, p: 'a', d: 'kick clap hats shake hand', b: 'a', k: 'a', m: 'a', crash: 0.8, fill: 'b' }, { n: 8, p: 'b', d: 'kick clap hats shake rim', b: 'b', k: 'b', l: 'a', v: 0.5 }, { n: 6, p: 'a', d: 'kick hats', b: 'a', k: 'c', cut: [9000, 500] }],
    },
    {
      name: 'Kickdrum Casserole', key: 'Gm', bpm: 126, swing: 0.55, keys: 'organ', pad: 'pad', top: 'vox', low: 31, mid: 57,
      prog: { a: 'Gm11 Gm11 Gm11 Ebmaj9', b: 'Cm9 Cm9 Ebmaj9 D7#9', c: 'Gm11 Fm9 Ebmaj9 D7#9' },
      drums: { kick: { k: 'x...x...x...x...|x...x...x...x.-x' }, clap: { c: '....x.......x...', s: '...............-|......-........-' }, hats: { o: '..x...x...x...x.', h: 'xo.xxo.xxo.xxo.x' }, tamb: { t: '..x...x...x...x.' }, hand: { q: 'x..x..x...x..x..|x..x..x..x.xx...', w: '....x.......x..x|....x..x....x.x.' }, rim: { r: '..x..x....x..x..' } },
      fills: { a: { q: 'xx.xx.xx', w: '..x..x..', k: 'x...x...' }, b: { c: 'x.x.xxxx', k: 'x.......' } },
      comp: { a: '..x...x...x..x..|..x...x...x.x.x.', b: 'x..x..x..x..x...|..x..x..x...x_..', c: '..x_............|..x_......x_....' },
      bass: { a: 'r r . r . . S . r . . r . . s n|r r . r . . S . r . o . . s . n', b: 'r . o . . r . o . . r . o . f .|r . o . . r . o . f . . s . n .', c: 'r . . . . . . . . . . . S . r .' },
      tops: { a: 'g4 . . . . . g4 . . . f4 . g4 . . .|. . . . . . . . . . bb4 . g4 . . .', b: '. . . . d5 . . c5 . . bb4 . . . . .|. . . . . . . . f4 . . g4 . . . .' },
      leads: { a: 'g4 _ bb4 _ . c5 _ . d5 _ _ . c5 _ bb4 .|. . . . . . g4 _ f4 _ . g4 _ _ . .|eb5 _ . d5 _ . bb4 _ . . g4 _ bb4 _ . .|f#4 _ _ . a4 _ _ . c5 _ _ _ ~eb5 _ d5 .' },
      form: [{ n: 4, p: 'a', d: 'hand rim', b: 'c', k: 'c', cut: [900, 6000], fill: 'a' }, { n: 8, p: 'a', d: 'kick hand rim', b: 'a', m: 'a', crash: 0.7 }, { n: 16, p: 'a', d: 'kick clap hats hand', b: 'a', k: 'a', m: 'a', crash: 0.8, fill: 'a' }, { n: 8, p: 'b', d: 'kick clap hats tamb', b: 'b', k: 'b', m: 'b', fill: 'b' }, { n: 8, p: 'a', d: 'hand tamb', b: 'c', k: 'c', cut: [500, 8000], rise: 0.2, fill: 'b' }, { n: 16, p: 'c', d: 'kick clap hats hand', b: 'b', k: 'a', l: 'a', crash: 0.9, fill: 'a' }, { n: 8, p: 'a', d: 'kick clap rim', b: 'a', m: 'b' }, { n: 8, p: 'b', d: 'kick clap hats tamb hand', b: 'b', k: 'b', l: 'a', v: 0.5, crash: 0.6, fill: 'b' }, { n: 8, p: 'a', d: 'kick clap hats hand', b: 'a', k: 'a', m: 'a' }, { n: 6, p: 'a', d: 'kick hand', b: 'c', cut: [6000, 400] }],
    },
    {
      name: 'My Landlord Is a Subwoofer', key: 'Cm', bpm: 121, swing: 0.57, keys: 'tines', pad: 'pad', top: 'vibes', low: 27, mid: 53,
      prog: { a: 'Cm9 Cm9 Bbm9 Bbm9', b: 'Abmaj9 Gm7 Fm9 Gm7', c: 'Cm9 Bbm9 Abmaj9 Bbm9' },
      drums: { kick: { k: 'x...x...x...x...' }, clap: { c: '....x.......x...' }, snap: { r: '....x..-....x...|....x..-....x.-.' }, hats: { o: '..o...x...o...x.', h: '.-..-.-..-.-..-o' }, shake: { j: 'x-ox-xo-x-ox-xox' }, hand: { w: '..x......x..x...|..x......x....x.' } },
      fills: { a: { r: 'x..x.xx.', k: 'x...x..x' }, b: { c: '....x.xx', k: 'x..x....', w: 'x.x.....' } },
      comp: { a: 'x_______________|......x_.x____..', b: 'x__.....x__...x_|..x___..x_..x_..', c: '..x_..x_....x___|____............' },
      bass: { a: 'r _ _ _ _ _ . . . . r _ _ . s .|. . r _ _ . . . F _ _ . S . . .', b: 'r _ . r _ . . . r _ . f _ . o .|r _ . r _ . . . S _ . F _ . n .' },
      tops: { a: 'eb5 . . . . . . . . . . . . . . .|. . . . d5 . . eb5 . . . . g5 . . .|f5 . . . . . . . . . . . . . . .|. . . . c5 . . db5 . . . . bb4 . . .', b: 'g4 . . c5 . . eb5 . . d5 . . . . . .|. . . . . . . . . . . . . . . .' },
      leads: { a: 'c5 _ _ _ eb5 _ _ . d5 _ c5 _ g4 _ _ _|bb4 _ _ _ _ _ . . . . d5 _ f5 _ _ .|ab5 _ _ _ ~g5 _ _ _ . . f5 _ c5 _ _ _|d5 _ _ _ _ _ _ _ ~bb4 _ _ _ _ . . .' },
      form: [{ n: 4, p: 'a', d: 'kick snap', b: 'a', k: 'a', cut: [500, 3000] }, { n: 8, p: 'a', d: 'kick snap shake', b: 'a', k: 'a', fill: 'a' }, { n: 16, p: 'a', d: 'kick clap hats shake', b: 'a', k: 'a', m: 'a', crash: 0.6, fill: 'b' }, { n: 8, p: 'b', d: 'kick clap hats hand', b: 'b', k: 'b', v: 0.7, crash: 0.5 }, { n: 8, p: 'b', d: 'snap shake', b: 'b', k: 'b', l: 'a', v: 0.9, rise: 0.18, fill: 'b' }, { n: 16, p: 'c', d: 'kick clap hats shake hand', b: 'b', k: 'c', m: 'b', crash: 0.8, fill: 'a' }, { n: 8, p: 'b', d: 'kick clap hats shake', b: 'b', k: 'b', l: 'a', crash: 0.5 }, { n: 8, p: 'a', d: 'kick clap hats hand', b: 'a', k: 'a', m: 'a', fill: 'a' }, { n: 6, p: 'a', d: 'kick snap', b: 'a', k: 'a', cut: [5000, 240] }],
    },
  ],
};

const funk = {
  name: 'Palm Static', tag: 'Slow funk with the windows down',
  sound: {
    level: 1.05, drums: 0.88, pump: 0.25, low: 31, dust: 0.03, loose: 0.009, hit: 'clav', leadGain: 0.32,
    kit: { k: ['kickF', 0.6], s: ['snareF', 1.05, 0, 0.12], c: ['clap', 0.7, 0.08, 0.2], h: ['hatF', 0.55, 0.22], o: ['openF', 0.5, 0.22], t: ['tamb', 0.5, -0.45, 0.06], b: ['block', 0.42, 0.5, 0.2], r: ['rim', 0.5, -0.3, 0.2], q: ['hiConga', 0.48, 0.4, 0.12], w: ['loConga', 0.52, 0.35, 0.12], u: ['tomHi', 0.7, 0.25, 0.12], v: ['tomLo', 0.72, -0.25, 0.12], z: ['crash', 0.48, 0.1, 0.18] },
    bass: { osc: [['sawtooth', 0, 0.45], ['square', 0, 0.24, 5], ['sine', 0, 0.36]], cut: 340, env: 520, q: 1, att: 0.004, dec: 0.14, sus: 0.75, rel: 0.03, glide: 0.045, drive: 1.9, talk: true, level: 0.33 },
    lead: { osc: [['sawtooth', 0, 0.34], ['triangle', 0, 0.5, 4]], cut: 2100, env: 800, q: 0.9, att: 0.018, dec: 0.3, sus: 0.85, rel: 0.08, glide: 0.06, vib: 22 },
    keys: { clav: [1.1, -0.35, 0.08, 0.06], tines: [0.7, -0.18, 0.18, 0.05], pad: [0.52, 0.05, 0.25, 0], vibes: [0.85, 0.3, 0.3, 0.25], vox: [0.62, 0.3, 0.3, 0.3], organ: [0.42, 0.2, 0.2, 0] },
  },
  songs: [
    {
      name: 'Lawn Chair Hydraulics', key: 'Gm', bpm: 92, swing: 0.58, keys: 'clav', pad: 'pad', top: 'vibes', low: 31, mid: 57,
      prog: { a: 'Gm9 C13 Gm9 C13', b: 'Ebmaj9 D7#9 Gm9 Gm9/C13', c: 'Cm9 F13 Bbmaj9 D7#9' },
      drums: { beat: { k: 'x.....x..xx.....|x.....x..x....x.', s: '....x..-.-..x..-' }, hats: { h: 'x.x.x.xox.x.x.x.', o: '..............x.|................' }, busy: { h: 'xoxoxoxoxoxoxoxo' }, tamb: { t: '....x.......x...' }, block: { b: '...x..x.....x...' }, clap: { c: '....x.......x...' } },
      fills: { a: { s: '..-.x-xx', k: 'x..x....' }, b: { u: 'x.x.....', v: '....x.x.', s: '.......x', k: 'x.......' } },
      comp: { a: '..x..x.x..x..x..|..x..x.x.x..x.x.', b: 'x..x..x...x..x..', c: 'x_____..x_..x___' },
      bass: { a: 'r . . . r . . s o . . . f . s .|r . . o . . r . . f . t . r . n', b: 'r _ . r . . o . . s . f . . t .|r _ . r . . ~o _ . s . f . F . n', c: 'r _ _ _ . . r . f _ _ . s _ n _' },
      tops: { a: '. . . . . . . . d5 . . f5 . . g5 .|. . . . . . . . . . e5 . . d5 . .' },
      leads: { a: 'd5 _ _ _ ~f5 _ _ _ _ _ d5 _ c5 _ bb4 _|~c5 _ _ _ _ _ _ _ . . . . g4 _ bb4 _|d5 _ _ _ ~g5 _ _ _ f5 _ _ d5 _ _ c5 _|~e5 _ _ _ _ _ _ _ _ _ . . . . . .', b: 'g5 _ _ _ _ _ f5 _ _ _ eb5 _ d5 _ _ _|~f#5 _ _ _ _ _ a5 _ _ _ f#5 _ _ _ . .|g5 _ _ _ _ _ _ _ ~d5 _ _ _ bb4 _ _ _|c5 _ _ _ ~e5 _ _ _ ~d5 _ _ _ _ _ . .', c: 'eb5 _ _ . c5 _ g4 _ . . c5 _ eb5 _ f5 _|~a5 _ _ _ _ _ f5 _ ~eb5 _ _ _ c5 _ . .|d5 _ _ _ _ _ bb4 _ . . f5 _ d5 _ _ _|~eb5 _ _ _ d5 _ c5 _ ~a4 _ _ _ _ _ . .' },
      form: [{ n: 4, p: 'a', d: 'hats block', b: 'a', cut: [600, 5000], fill: 'b' }, { n: 8, p: 'a', d: 'beat hats', b: 'a', k: 'a', crash: 0.7, fill: 'a' }, { n: 8, p: 'a', d: 'beat hats tamb', b: 'a', k: 'a', l: 'a', fill: 'b' }, { n: 8, p: 'b', d: 'beat busy clap', b: 'b', k: 'b', v: 1, l: 'b', crash: 0.7, fill: 'a' }, { n: 8, p: 'a', d: 'beat hats block', b: 'a', k: 'a', m: 'a', fill: 'b' }, { n: 8, p: 'c', d: 'beat hats tamb', b: 'c', k: 'c', v: 0.9, l: 'c', fill: 'a' }, { n: 4, p: 'a', d: 'block clap', b: 'a', fill: 'b' }, { n: 8, p: 'b', d: 'beat busy clap tamb', b: 'b', k: 'b', v: 1, l: 'b', crash: 0.8 }, { n: 6, p: 'a', d: 'beat hats', b: 'a', k: 'a', m: 'a', cut: [9000, 700] }],
    },
    {
      name: 'Avocado Parking Only', key: 'F#m', bpm: 97, swing: 0.56, keys: 'tines', pad: 'pad', top: 'clav', low: 30, mid: 56,
      prog: { a: 'F#m9 F#m9 B9 B9', b: 'Dmaj9 C#m7 Bm9 C#7#9', c: 'Bm9 E13 Amaj9 C#7#9' },
      drums: { beat: { k: 'x..x......x.....|x..x...x..x..x..', s: '....x.......x...|....x..-....x.-.' }, hats: { h: 'x.oxx.oxx.oxx.ox' }, open: { h: 'x.x.x.x.x.x.x...', o: '..............x.' }, conga: { q: '..x..x....x..x..', w: '.......x......xx' }, clap: { c: '....x.......x...' }, tamb: { t: '..x...x...x...x.' } },
      fills: { a: { k: 'x...x...', s: '..x..xxx' }, b: { q: 'x.xxx.x.', w: '.x...x.x', k: 'x.......', s: '....x...' } },
      comp: { a: 'x_.x......x_....|..x_..x...x_x...', b: 'x___..x___..x___', c: '..x_..x_..x_..x_' },
      bass: { a: 'r . r . . s . o . . r . S . n .|r . r . . f . s . o . . f . t .', b: 'r _ _ . r . f . . . s _ . f . .|r _ _ . r . o . . s . f _ . n .', c: 'r _ . . f _ . . o _ . s . f . n' },
      tops: { a: '. . . . c#4 . e4 . . . . f#4 . e4 . .|. . . . . . a4 . . f#4 . e4 . . . .', b: 'f#4 . f#4 . . a4 . f#4 . . e4 . f#4 . . .' },
      leads: { a: 'c#5 _ . e5 _ . f#5 _ _ _ . . e5 _ c#5 _|b4 _ _ _ _ _ . . . . a4 _ b4 _ . .|d#5 _ _ . f#5 _ _ _ ~a5 _ _ _ f#5 _ _ .|e5 _ _ _ ~d#5 _ _ _ _ _ _ _ . . . .', b: 'f#5 _ _ _ _ _ a5 _ _ _ f#5 _ e5 _ _ _|~g#5 _ _ _ _ _ e5 _ _ _ . . c#5 _ e5 _|f#5 _ _ . d5 _ _ . b4 _ _ _ c#5 _ d5 _|~e#5 _ _ _ _ _ _ _ g#5 _ _ _ _ _ . .' },
      form: [{ n: 4, p: 'a', d: 'conga', k: 'a', cut: [700, 6000], fill: 'b' }, { n: 8, p: 'a', d: 'beat hats conga', b: 'a', k: 'a', crash: 0.6, fill: 'a' }, { n: 8, p: 'a', d: 'beat hats', b: 'a', k: 'a', m: 'a', l: 'a', fill: 'a' }, { n: 8, p: 'b', d: 'beat open clap tamb', b: 'b', k: 'b', v: 0.9, l: 'b', crash: 0.7, fill: 'b' }, { n: 8, p: 'a', d: 'beat hats conga', b: 'a', m: 'b', k: 'a', fill: 'a' }, { n: 8, p: 'c', d: 'beat open tamb', b: 'c', k: 'c', v: 1, crash: 0.5, fill: 'b' }, { n: 4, p: 'a', d: 'conga clap', b: 'a', m: 'b', fill: 'b' }, { n: 8, p: 'b', d: 'beat open clap tamb conga', b: 'b', k: 'b', v: 0.9, l: 'b', crash: 0.8, fill: 'a' }, { n: 8, p: 'a', d: 'beat hats conga', b: 'a', k: 'a', l: 'a', cut: [12000, 900] }],
    },
    {
      name: 'Sprinkler Season', key: 'Bb', bpm: 87, swing: 0.6, keys: 'tines', pad: 'pad', top: 'vibes', low: 32, mid: 55,
      leadSound: { osc: [['sine', 0, 0.75], ['triangle', 12, 0.12, 5]], cut: 3200, env: 0, vib: 26 },
      prog: { a: 'Ebmaj9 Dm7 Cm9 F13', b: 'Gm9 C9 Ebmaj9 F9sus', c: 'Bbmaj9 Gm9 Ebmaj9 F13' },
      drums: { beat: { k: 'x......x..x.....|x..x...x..x.....', s: '....x.......x...' }, hats: { h: 'x.xox.x.x.xox.xo' }, spray: { t: 'x-oxx-oxx-oxx-ox' }, rim: { r: '....x.......x..x', k: 'x.......x.......' }, clap: { c: '....x.......x...' }, block: { b: '......x...x.....' } },
      fills: { a: { s: '....x..x', k: 'x..x..x.', h: 'x.x.....' }, b: { u: '..x.x...', v: '......xx', k: 'x.......' } },
      comp: { a: 'x_____..x___....|..x___..x_x___..', b: 'x____...x____...', c: 'x___..x___..x___' },
      bass: { a: 'r _ _ . . . r . f _ . . s . r .|r _ _ . . . f . r _ . . F . n .', b: 'r _ . . r . o . . . f _ . s . .|r _ . . r . f . . . r _ . F n .' },
      tops: { a: 'd5 . . . . . bb4 . . . . . . . f5 .|. . . . . . . . a4 . . c5 . . . .|. . . . eb5 . . . . . d5 . . . . .|. . . . . . . . . . . . . . . .' },
      leads: { a: 'g5 _ _ _ _ _ f5 _ d5 _ _ _ bb4 _ _ _|~c5 _ _ _ _ _ _ _ . . a4 _ c5 _ d5 _|~eb5 _ _ _ d5 _ c5 _ _ _ g4 _ _ _ . .|a4 _ _ _ ~d5 _ _ _ _ _ _ _ ~c5 _ . .', b: 'bb4 _ d5 _ ~f5 _ _ _ _ _ d5 _ _ _ . .|e5 _ _ _ _ _ g5 _ _ _ e5 _ ~d5 _ c5 _|~bb4 _ _ _ _ _ _ _ . . g4 _ bb4 _ d5 _|~c5 _ _ _ _ _ _ _ _ _ _ _ . . . .' },
      form: [{ n: 4, p: 'c', k: 'b', v: 0.8, d: 'rim spray' }, { n: 8, p: 'a', d: 'beat hats', b: 'a', k: 'a', crash: 0.5, fill: 'a' }, { n: 8, p: 'a', d: 'beat hats spray', b: 'a', k: 'a', l: 'a', fill: 'b' }, { n: 8, p: 'b', d: 'beat hats clap block', b: 'b', k: 'c', v: 0.9, l: 'b', crash: 0.5, fill: 'a' }, { n: 8, p: 'c', d: 'beat hats spray', b: 'a', k: 'b', m: 'a', fill: 'b' }, { n: 4, p: 'c', d: 'rim spray', k: 'b', v: 1, m: 'a', cut: [1200, 8000] }, { n: 8, p: 'a', d: 'beat hats spray clap', b: 'a', k: 'a', l: 'a', v: 0.6, crash: 0.6, fill: 'a' }, { n: 8, p: 'b', d: 'beat hats clap block', b: 'b', k: 'c', v: 0.9, l: 'b', fill: 'a' }, { n: 6, p: 'c', d: 'beat hats', b: 'a', k: 'a', m: 'a', cut: [9000, 800] }],
    },
    {
      name: 'Cruise Control, No Car', key: 'Em', bpm: 102, swing: 0.555, keys: 'clav', pad: 'organ', top: 'vox', low: 28, mid: 57,
      prog: { a: 'Em9 Em9 A13 A13', b: 'Cmaj9 B7#9 Em9 D9', c: 'Am9 D13 Gmaj9 B7#9' },
      drums: { beat: { k: 'x.x...x...x..x..|x.x...x..xx.....', s: '....x..-.-..x...' }, hats: { h: 'xox.xoxoxox.xoxo', o: '...x.......x....' }, tamb: { t: '..x...x...x...x.' }, clap: { c: '....x.......x...' }, block: { b: 'x..x..x...x.x...' }, four: { k: 'x...x...x...x...', s: '....x.......x..-' } },
      fills: { a: { s: 'x.xx-xxx', k: 'x...x...' }, b: { u: 'x.xx....', v: '....x.xx', k: 'x...x...' } },
      comp: { a: 'x.x..x..x.x..x.x|x.x..x..x..x.xx.', b: '..x...x...x...x.', c: 'x..x..x_..x..x_.' },
      bass: { a: 'r . r . o . . r . . s . o . f .|r . r . o . . r . t . f . s . n', b: 'r . . r . . f . o . . f . s . .|r . . r . . f . o . . t . . n .', c: 'r . r . . . r . f . f . . . n .' },
      tops: { a: 'e4 . . . g4 . . . . . . . . . . .|. . . . . . . . . . a4 . g4 . e4 .', b: 'g4 . . b4 . . . . . . . . . . . .' },
      leads: { a: 'b4 _ e5 _ . . g5 _ _ _ f#5 _ e5 _ . .|~d5 _ _ _ b4 _ _ _ . . . . e5 _ f#5 _|~g5 _ _ _ _ _ e5 _ c#5 _ _ _ . . e5 _|~f#5 _ _ _ _ _ _ _ e5 _ _ _ _ _ . .', b: 'e5 _ _ _ g5 _ _ _ ~b5 _ _ _ g5 _ _ _|~a5 _ _ _ f#5 _ _ _ ~d#5 _ _ _ _ _ . .|e5 _ g5 _ _ _ f#5 _ _ _ e5 _ b4 _ _ _|~d5 _ _ _ _ _ c5 _ ~a4 _ _ _ _ _ . .' },
      form: [{ n: 4, p: 'a', d: 'block hats', b: 'c', fill: 'b' }, { n: 8, p: 'a', d: 'beat hats', b: 'a', k: 'a', crash: 0.7, fill: 'a' }, { n: 8, p: 'a', d: 'beat hats tamb', b: 'a', k: 'a', m: 'a', fill: 'b' }, { n: 8, p: 'b', d: 'four hats clap', b: 'b', k: 'b', v: 1, l: 'b', crash: 0.7, fill: 'a' }, { n: 8, p: 'a', d: 'beat hats block', b: 'a', k: 'a', l: 'a', fill: 'a' }, { n: 8, p: 'c', d: 'four hats tamb', b: 'b', k: 'c', v: 1, m: 'b', crash: 0.6, fill: 'b' }, { n: 4, p: 'a', d: 'block clap', b: 'c', m: 'a', cut: [900, 9000], fill: 'b' }, { n: 8, p: 'b', d: 'four hats clap tamb', b: 'b', k: 'b', v: 1, l: 'b', crash: 0.8, fill: 'a' }, { n: 8, p: 'a', d: 'beat hats tamb', b: 'a', k: 'a', l: 'a', fill: 'a' }, { n: 4, p: 'a', d: 'beat hats', b: 'c', cut: [9000, 600] }],
    },
  ],
};

const punk = {
  name: 'Garage Door', tag: 'Loud, fast, slightly out of tune',
  sound: {
    level: 0.95, drums: 0.92, pump: 0, low: 28, loose: 0.006, leadGain: 0.2, fuzz: 0.2,
    kit: { k: ['kickP', 0.5], s: ['snareP', 1.4, 0, 0.1], h: ['hatP', 0.4, 0.3], o: ['openP', 0.33, 0.3], r: ['ride', 0.34, -0.35], u: ['tomHi', 0.75, 0.3, 0.1], v: ['tomLo', 0.75, -0.3, 0.1], y: ['hey', 0.7, 0, 0.2], z: ['crash', 0.6, -0.25, 0.1], c: ['clap', 0.8, 0, 0.1] },
    bass: { osc: [['sawtooth', 0, 0.45], ['square', 0, 0.25, 6]], cut: 1400, env: 900, q: 0.8, att: 0.003, dec: 0.2, sus: 0.8, rel: 0.014, drive: 3, level: 0.15 },
    lead: { osc: [['sawtooth', 0, 0.5], ['sawtooth', 12, 0.3, 6]], cut: 3300, env: 0, q: 0.7, att: 0.004, dec: 0.3, sus: 0.85, rel: 0.03, glide: 0.025, vib: 24, drive: 4 },
    keys: { organ: [0.62, 0.3, 0.12, 0] },
  },
  songs: [
    {
      name: 'Mom Said Five More Minutes', key: 'D', bpm: 194, swing: 0.5, low: 28,
      prog: { i: 'D5 D5 G5 A5', v: 'D5 D5 F#5 F#5 G5 G5 A5 A5', c: 'G5 A5 D5 D5 G5 A5 B5 A5', b: 'B5 B5 G5 G5 E5 E5 A5 A5' },
      drums: { fast: { k: 'x.....x...x.....|x.....x...x...x.', s: '....x.......x...' }, hats: { h: 'x.x.x.x.x.x.x.x.' }, ride: { r: 'x.x.x.x.x.x.x.x.' }, half: { k: 'x.........x.....|x.....x...x.....', s: '........x.......' }, toms: { v: 'x..x..x.x..x..x.', u: '............x.x.|................', k: 'x.......x.......' }, stomp: { k: 'x...x...x...x...', h: 'x...x...x...x...' }, hey: { y: '................|............x...' } },
      fills: { a: { s: 'x.x.xxxx', k: 'x.......' }, b: { s: 'xx......', u: '..xx....', v: '....xxxx', k: 'x...x...' } },
      riffs: { v: 'm.m.m.m.m.m.m.x.', c: 'x.....x...x.x.x.', d: 'x...x...x..x..x.', h: 'x...............' },
      bass: { a: 'r r r r r r r r', b: 'r r r r r r f n', c: 'r _ _ _ _ _ _ _' },
      leads: { a: 'b4 _ d5 _ b4 a4 g4 _|a4 _ _ b4 _ c#5 _ _|d5 _ _ f#5 _ e5 d5 _|a4 _ _ _ . . a4 b4|b4 _ d5 _ g5 _ f#5 e5|e5 _ _ d5 _ c#5 _ _|d5 _ _ b4 _ a4 b4 _|c#5 _ _ _ _ _ . .', b: 'f#5 _ _ _ d5 _ _ _|b4 _ _ _ . . d5 e5|d5 _ _ _ b4 _ _ _|g4 _ _ _ _ _ . .|g5 _ _ _ e5 _ _ _|b4 _ _ _ . . e5 f#5|e5 _ _ _ c#5 _ _ _|~e5 _ _ _ _ _ _ _' },
      form: [{ n: 4, p: 'i', g: 'd', d: 'stomp', fill: 'b' }, { n: 8, p: 'i', g: 'd', b: 'a', d: 'fast hats hey', crash: 1, fill: 'a' }, { n: 16, p: 'v', g: 'v', b: 'a', d: 'fast hats', fill: 'a' }, { n: 16, p: 'c', g: 'c', b: 'b', d: 'fast ride', l: 'a', crash: 1, fill: 'b' }, { n: 16, p: 'v', g: 'v', b: 'a', d: 'fast hats', fill: 'a' }, { n: 16, p: 'c', g: 'c', b: 'b', d: 'fast ride', l: 'a', crash: 1, fill: 'b' }, { n: 16, p: 'b', g: 'h', b: 'c', d: 'half ride', l: 'b', crash: 1, fill: 'a' }, { n: 8, p: 'i', b: 'a', d: 'toms hey', fill: 'b' }, { n: 16, p: 'c', g: 'c', b: 'b', d: 'fast ride', l: 'a', crash: 1, fill: 'a' }, { n: 8, p: 'i', g: 'd', b: 'a', d: 'fast hats hey', crash: 1, fill: 'b' }, { n: 2, p: 'i', g: 'h', b: 'c', crash: 1 }],
    },
    {
      name: 'Shinbone Serenade', key: 'Em', bpm: 180, swing: 0.5, low: 28,
      prog: { r: 'E5 E5/G5 E5 E5/D5', v: 'E5 E5 C5 C5 G5 G5 D5 B5', c: 'C5 D5 E5 G5 C5 D5 B5 B5', b: 'A5 A5 C5 C5 E5 E5 B5 B5' },
      drums: { fast: { k: 'x.....x.x.......|x.....x.x.....x.', s: '....x.......x...' }, hats: { h: 'x.x.x.x.x.x.x.x.' }, ride: { r: 'x.x.x.x.x.x.x.x.' }, gallop: { k: 'x..xx..xx..xx..x', s: '........x.......', o: 'x...x...x...x...' }, roll: { s: 'o.oxo.oxo.oxo.ox', k: 'x...x...x...x...' }, claps: { c: '....x.......x...', k: 'x.......x.......' }, hey: { y: 'x...............|................' } },
      fills: { a: { s: 'x..x..xx', k: 'x..x..x.' }, b: { u: 'xxxx....', v: '....xxxx', k: 'x.x.x.x.' } },
      riffs: { r: 'm.mmm.mmx...x.-.', v: 'm.mmm.mmm.mmx.x.', c: 'x...x.x...x.x...', h: 'x...............', b: 'x.....-.x.x...-.' },
      bass: { a: 'r . r r r . r r r . r r r . r r', b: 'r r r r f f r n', c: 'r _ _ _ _ _ f _' },
      leads: { a: 'e5 _ _ g5 _ _ e5 _|f#5 _ _ d5 _ _ a4 _|b4 _ _ _ g4 _ b4 _|d5 _ _ _ _ _ . .|e5 _ _ c5 _ _ g4 _|a4 _ _ d5 _ _ f#5 _|~d#5 _ _ _ _ _ b4 _|f#4 _ _ _ _ _ . .', b: 'a4 _ c5 _ e5 _ _ _|~g5 _ _ _ e5 _ . .|g5 _ e5 _ c5 _ _ _|d5 _ _ _ _ _ . .|b4 _ e5 _ g5 _ _ _|~b5 _ _ _ g5 _ . .|f#5 _ _ _ d#5 _ _ _|b4 _ _ _ _ _ . .' },
      form: [{ n: 8, p: 'r', g: 'r', d: 'gallop', b: 'a', crash: 1, fill: 'b' }, { n: 16, p: 'v', g: 'v', b: 'a', d: 'fast hats', crash: 0.8, fill: 'a' }, { n: 16, p: 'c', g: 'c', b: 'b', d: 'fast ride', l: 'a', crash: 1, fill: 'b' }, { n: 8, p: 'r', g: 'r', b: 'a', d: 'gallop hey', crash: 1, fill: 'a' }, { n: 16, p: 'v', g: 'v', b: 'a', d: 'fast hats', fill: 'a' }, { n: 16, p: 'c', g: 'c', b: 'b', d: 'fast ride', l: 'a', crash: 1, fill: 'b' }, { n: 8, p: 'b', b: 'b', d: 'claps', l: 'b', fill: 'b' }, { n: 8, p: 'b', g: 'b', b: 'b', d: 'roll', l: 'b', fill: 'b' }, { n: 16, p: 'c', g: 'c', b: 'b', d: 'fast ride hey', l: 'a', crash: 1, fill: 'a' }, { n: 8, p: 'r', g: 'r', b: 'a', d: 'gallop', crash: 1, fill: 'b' }, { n: 2, p: 'r', g: 'h', b: 'c', crash: 1 }],
    },
    {
      name: 'Your Drummer Is My Ride Home', key: 'A', bpm: 204, swing: 0.5, low: 28,
      prog: { i: 'A5 A5 D5 E5', v: 'A5 A5 C#5 C#5 D5 D5 B5 E5', c: 'A5 E5 D5 E5 F#5 E5 D5 D5', b: 'D5 D5 A5 A5 B5 B5 E5 E5' },
      drums: { fast: { k: 'x.....x...x.....', s: '....x.......x...' }, dbeat: { k: 'x.x...x.x.x...x.', s: '....x.......x...' }, hats: { o: 'x...x...x...x...', h: '..x...x...x...x.' }, ride: { r: 'x...x...x...x...' }, solo: { k: 'x..x..x...x..x..|x..x..x..x..x...', s: '....x..-..-.x..x|....x.-..x..x.xx', h: 'x.x.x.x.x.x.x.x.' }, toms: { u: 'x.x.....x.x.....', v: '....x.xx....x.xx', k: 'x...x...x...x...' }, hey: { y: '........x.......' } },
      fills: { a: { s: 'xxxxxxxx', k: 'x...x...' }, b: { u: 'x.xx....', v: '....x.xx', s: '......xx', k: 'x.......' } },
      riffs: { v: 'x.m.m.m.x.m.m.m.', c: 'x.x.x.x.x.x.x.x.', h: 'x...............', s: 'x.-...x.-...x.-.', b: 'm.m.m.m.x.......' },
      bass: { a: 'r r r r r r r r', b: 'r f o f r f o n', c: 'r _ _ _ r _ f _' },
      leads: { a: 'c#5 _ e5 _ _ c#5 b4 a4|b4 _ _ _ g#4 _ b4 _|a4 _ d5 _ _ f#5 e5 d5|e5 _ _ _ . . e5 f#5|a5 _ _ f#5 _ c#5 _ _|b4 _ e5 _ _ _ g#5 _|f#5 _ _ _ d5 _ a4 _|b4 _ _ _ _ _ . .', b: 'f#5 _ e5 _ d5 _ a4 _|d5 _ _ _ . . . .|e5 _ c#5 _ a4 _ _ _|c#5 _ _ _ . . . .|d5 _ _ f#5 _ _ b4 _|~d5 _ _ _ _ _ . .|e5 _ _ g#5 _ _ b5 _|~e5 _ _ _ _ _ . .' },
      form: [{ n: 4, p: 'i', d: 'solo', fill: 'a' }, { n: 8, p: 'i', g: 'c', b: 'a', d: 'dbeat hats', crash: 1, fill: 'b' }, { n: 16, p: 'v', g: 'v', b: 'a', d: 'fast hats', fill: 'a' }, { n: 16, p: 'c', g: 'c', b: 'a', d: 'dbeat ride', l: 'a', crash: 1, fill: 'b' }, { n: 4, p: 'i', d: 'solo', b: 'b', fill: 'b' }, { n: 16, p: 'v', g: 'v', b: 'b', d: 'fast hats', crash: 0.8, fill: 'a' }, { n: 16, p: 'c', g: 'c', b: 'a', d: 'dbeat ride', l: 'a', crash: 1, fill: 'a' }, { n: 16, p: 'b', g: 'b', b: 'c', d: 'toms', l: 'b', fill: 'a' }, { n: 4, p: 'i', g: 's', d: 'solo hey', fill: 'a' }, { n: 16, p: 'c', g: 'c', b: 'b', d: 'dbeat ride', l: 'a', crash: 1, fill: 'b' }, { n: 8, p: 'i', g: 'c', b: 'a', d: 'dbeat hats hey', crash: 1, fill: 'a' }, { n: 2, p: 'i', g: 'h', b: 'c', crash: 1 }],
    },
    {
      name: 'Curfew Schmurfew', key: 'G', bpm: 166, swing: 0.53, keys: 'organ', low: 28, mid: 59,
      prog: { v: 'G Em C D', w: 'G Bm C Am', c: 'C5 D5 G5 E5 C5 D5 G5 G5', b: 'E5 E5 C5 C5 A5 A5 D5 D5' },
      drums: { skank: { k: 'x.......x.......|x.......x.....x.', s: '....x.......x...', h: '..x...x...x...x.' }, tick: { h: 'x.oox.oox.oox.oo' }, fast: { k: 'x.....x...x.....', s: '....x.......x...' }, ride: { r: 'x.x.x.x.x.x.x.x.' }, drop: { k: '........x.......', r: '..o...o...o...o.' }, build: { s: 'x.x.x.x.x.x.x.x.', k: 'x...x...x...x...' }, hey: { y: '....x.......x...' } },
      fills: { a: { s: 'x..x..x.', u: '.x..x...', v: '..x..x.x', k: 'x.......' }, b: { s: 'xxxxxxxx', k: 'x...x...' } },
      comp: { a: '..x...x...x...x.', b: '..x...x...x.x.x.' },
      riffs: { c: 'x.....x.x...x...', h: 'x...............', b: 'x.m.m.x.m.m.x.x.' },
      bass: { a: 'r . t . f . o . f . t . r . n .|r . r . f . t . o . f . F . n .', b: 'r r r r r r f n', c: 'r _ _ _ _ _ _ _' },
      leads: { a: 'g5 _ _ e5 _ _ d5 c5|d5 _ _ f#5 _ _ a4 _|b4 _ d5 _ _ g5 _ _|~e5 _ _ _ _ _ . .|e5 _ _ g5 _ _ e5 c5|a4 _ _ d5 _ _ f#5 _|g5 _ _ d5 _ _ b4 _|g4 _ _ _ _ _ . .', b: 'd5 . . b4 . . g4 .|. . . . b4 . . .|e5 . . c5 . . g4 .|a4 _ _ _ . . . .' },
      form: [{ n: 4, p: 'v', k: 'a', d: 'drop' }, { n: 16, p: 'v', k: 'a', b: 'a', d: 'skank tick', fill: 'a' }, { n: 16, p: 'c', g: 'c', b: 'b', d: 'fast ride', l: 'a', crash: 1, fill: 'b' }, { n: 16, p: 'w', k: 'b', b: 'a', d: 'skank tick', l: 'b', fill: 'a' }, { n: 16, p: 'c', g: 'c', b: 'b', d: 'fast ride', l: 'a', crash: 1, fill: 'a' }, { n: 8, p: 'v', k: 'a', b: 'a', d: 'drop', cut: [900, 6000] }, { n: 8, p: 'b', g: 'b', b: 'b', d: 'build hey', fill: 'b' }, { n: 16, p: 'c', g: 'c', b: 'b', d: 'fast ride', l: 'a', crash: 1, fill: 'b' }, { n: 8, p: 'v', k: 'b', b: 'a', d: 'skank tick', l: 'b', fill: 'a' }, { n: 2, p: 'c', g: 'h', b: 'c', crash: 1 }],
    },
  ],
};

export const STATIONS = [house, funk, punk];
