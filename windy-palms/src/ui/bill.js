// The hospital bill. The harder the slam, the longer the invoice.
import { h, num } from './dom.js';

const LINES = {
  drop: ['Gravity, premium plan', 'Knees, lightly folded (2)', 'Return of spine to spine shape', 'Pavement, one slice of', 'Shock absorbers (your shins)'],
  floor: ['Gravity, premium plan', 'Floor, surprise inspection', 'Knees, lightly folded (2)', 'Dignity, partial refund'],
  wall: ['Introduction to wall', 'Wall, one apology card', 'Forehead, brick pattern', 'Nose, realignment while you wait', 'Counselling for the wall'],
  traffic: ['Bonnet polish, one body width', 'Horn, tinnitus from', 'Tyre tread removal', 'Coffee for the driver, shaken', 'Taxi fare (outside of)'],
  trick: ['Ankle, board shaped dent', 'Board to shin, express delivery', 'Loose bolt (not on the board)', 'Trouser rescue', 'Flip, incomplete, no refund'],
  sideways: ['Elbow, resurfacing', 'Gravel, removal of', 'Skin, one sheet, matte', 'Hip, now also a brake', 'Landing, wrong way round'],
  whale: ['Whale, one, sat on by', 'Blubber, removal from hair', 'Krill in ears', 'Marine insurance (denied)', 'Dry cleaning, barnacle', 'Counselling, size related'],
  splat: ['Parachute, never opened', 'Scraping off pavement', 'Human shaped hole, filling in', 'Skeleton, some assembly required', 'Spatula hire', 'Told you so (printed copy)'],
  meteor: ['Space rock, removal of', 'Eyebrows, replacement pair', 'Scorch marks, buffing out', 'Astronomy lesson', 'Helmet, slightly molten'],
  duck: ['Duck, sat on by', 'Feather up nose', 'Squeak therapy', 'Bread, compensation in', 'Counselling, waterfowl'],
  splash: ['Towel hire', 'Pond weed, combing out', 'Duck, emotional damages', 'Shoes, wringing (pair)', 'Phone, bowl of rice for'],
  crab: ['Claw marks, buffing out', 'Sideways walking, therapy for', 'Butter, for the next time', 'Pincer, removal from trousers'],
  chickens: ['Rubber feather in ear', 'Squeak, ringing', 'Egg on face (literal)', 'Poultry apology, formal'],
  lightning: ['Hair, unfrizzing', 'Eyebrows, replacement pair', 'Phone, fully charged now', 'Smoke, clearing from socks'],
  bees: ['Stings, counting (by the dozen)', 'Honey, removal from hair', 'Ointment, bucket', 'Beekeeper, angry, hired'],
  cheese: ['Rind burn', 'Dairy, flattened by', 'Crackers, emotional support', 'Cheese, one wheel, sat on by'],
  serpent: ['Sea serpent spit, rinsing', 'Scales in pockets', 'Lifeguard, very sorry', 'Tooth mark, one large'],
  bowling: ['Bowling ball, removal of', 'Finger holes, fingers found in', 'Standing in for a pin', 'Shoe rental, overdue'],
  snow: ['Carrot, removal of', 'Snow, thawing of patient', 'Snowman, damages to', 'Hat, returned'],
  cart: ['Elote, removal of', 'Vendor, compensation to', 'Umbrella, one, bent', 'Tip for the busker'],
  parade: ['Trumpet, removal of', 'Confetti in wound, per piece', 'Marching band, apology to', 'Float fee'],
  trolley: ['Shopping cart, one, rode by', 'Wheel, wobbly, lecture on', 'Coupon for bandages', 'Aisle seat surcharge'],
};
const EXTRA = ['Plaster, novelty shape', 'Laughing gas (for staff)', 'Lollipop, brave patient', 'Waiting room magazine', 'Ice, two bags, one eaten', 'Sling, seasonal colour', 'Being looked at sternly'];
const FOOT = ['Insurance: laughed', 'Payable in pocket fluff', 'Tenth visit free', 'Get well soonish', 'See you on Thursday', 'We kept the tooth', 'Doctor recommends sitting'];
const pick = (a, n) => { const l = [...a], o = []; while (o.length < n && l.length) o.push(l.splice(Math.floor(Math.random() * l.length), 1)[0]); return o; };

/** e: a bail or splash event. Returns { rows: [[text, dollars]], total, foot }. */
export function billFor(e) {
  const wet = e.type === 'splash', hit = wet ? 2 + (e.speed || 0) * 0.35 : e.impact || 0, total = Math.round((60 + hit * hit * 9 + (e.speed || 0) * 21) * (0.9 + Math.random() * 0.2)), n = hit > 14 ? 4 : hit > 7 ? 3 : 2;
  const names = [...pick(LINES[wet ? 'splash' : e.why] || LINES.drop, n - 1), ...pick(EXTRA, 1)], w = names.map((_, i) => (i === names.length - 1 ? 0.12 : 0.6 + Math.random())), s = w.reduce((a, b) => a + b); let left = total;
  const rows = names.map((t, i) => { const c = i === names.length - 1 ? left : Math.round(total * w[i] / s); left -= c; return [t, c]; });
  return { rows, total, foot: pick(FOOT, 1)[0], big: total >= 2500 };
}
export const billCard = (b) => h('div', { class: `bill${b.big ? ' big' : ''}` }, h('h3', {}, 'Palms General'), h('dl', {}, b.rows.map(([t, c]) => h('div', {}, h('dt', {}, t), h('dd', {}, `$${num(c)}`)))), h('div', { class: 'tot' }, h('span', {}, 'Total'), h('b', {}, `$${num(b.total)}`)), h('p', {}, b.foot));
