import { EngineInputError, normalizeDegrees, zodiacPosition } from './common.mjs';
import { getSwissEphemeris, toJulianDays } from './swiss.mjs';

// Year-ahead facts for one natal chart: slow-planet aspects to personal points,
// sign and house changes of Jupiter and Saturn, and Mercury/Venus/Mars retrograde
// windows. Everything is sampled once a day at 12:00 UTC, which is accurate to
// about a day for these planets: enough for "which months" guidance.

export const TRANSIT_PROFILE_ID = 'ANDAO_YEAR_TRANSITS_V1';

const TRANSITING = [
  ['Jupiter', 'SE_JUPITER', 2], ['Saturn', 'SE_SATURN', 2], ['Uranus', 'SE_URANUS', 1.5],
  ['Neptune', 'SE_NEPTUNE', 1.5], ['Pluto', 'SE_PLUTO', 1.5], ['Mars', 'SE_MARS', 1.5],
];
const RETROGRADE_BODIES = [['Mercury', 'SE_MERCURY'], ['Venus', 'SE_VENUS'], ['Mars', 'SE_MARS']];
const NATAL_POINTS = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
const ASPECTS = [
  { name: 'conjunction', angle: 0 }, { name: 'sextile', angle: 60 }, { name: 'square', angle: 90 },
  { name: 'trine', angle: 120 }, { name: 'opposition', angle: 180 },
];

function separation(a, b) {
  const raw = Math.abs(normalizeDegrees(a) - normalizeDegrees(b));
  return Math.min(raw, 360 - raw);
}

function houseFor(longitude, cusps) {
  for (let i = 0; i < 12; i += 1) {
    const start = cusps[i];
    const end = cusps[(i + 1) % 12];
    if (normalizeDegrees(longitude - start) < normalizeDegrees(end - start)) return i + 1;
  }
  return null;
}

function isoDate(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

function monthsBetween(startIso, endIso) {
  const months = [];
  const [sy, sm] = startIso.split('-').map(Number);
  const [ey, em] = endIso.split('-').map(Number);
  for (let y = sy, m = sm; y < ey || (y === ey && m <= em); m === 12 ? (y += 1, m = 1) : (m += 1)) months.push(m);
  return months;
}

// A simple, explainable month score for the year-at-a-glance graph: supportive
// contacts from Jupiter and Saturn's easy aspects lift it, hard contacts from
// Saturn, Mars and the outer planets and retrogrades lower it. 0 = neutral.
const HARD = new Set(['square', 'opposition']);
const EASY = new Set(['trine', 'sextile']);
export function monthTone(active, retro) {
  let score = 0;
  for (const a of active) {
    if (a.transiting === 'Jupiter') score += HARD.has(a.aspect) ? 0.5 : 2;
    else if (a.transiting === 'Saturn') score += EASY.has(a.aspect) ? 1 : -1.5;
    else if (a.transiting === 'Mars') score += a.aspect === 'conjunction' ? -0.5 : -1;
    else score += EASY.has(a.aspect) ? 0.5 : -1;
  }
  score -= retro.length * 0.5;
  return Math.max(-3, Math.min(3, Math.round(score * 2) / 2));
}

export async function calculateYearTransits({ western, year }) {
  // Without a birth time we still know most planets, but not the Moon, houses or angles.
  if (!western?.positions) throw new EngineInputError('ต้องมีดวงกำเนิดก่อนคำนวณดวงรายปี');
  if (!Number.isInteger(year) || year < 1900 || year > 2399) throw new EngineInputError('ปีที่ขอดูดวงไม่ถูกต้อง');
  const swe = await getSwissEphemeris();
  const { constants } = swe;
  const flags = constants.SEFLG_SWIEPH | constants.SEFLG_SPEED;

  const natal = new Map();
  for (const point of NATAL_POINTS) {
    const found = western.positions.find((p) => p.body === point);
    if (found?.longitude != null) natal.set(point, found.longitude);
    else if (found?.longitudeRange && found.longitudeRange.spanDegrees <= 3) {
      // Birth time unknown: a planet that barely moves in a day still has a usable position.
      natal.set(point, normalizeDegrees(found.longitudeRange.from + found.longitudeRange.spanDegrees / 2));
    }
  }
  if (western.angles) {
    natal.set('Ascendant', western.angles.ascendant.longitude);
    natal.set('Midheaven', western.angles.midheaven.longitude);
  }
  const cusps = western.houses ? western.houses.map((h) => h.cuspLongitude) : null;

  const startMs = Date.UTC(year, 0, 1, 12);
  const days = Math.round((Date.UTC(year + 1, 0, 1, 12) - startMs) / 86400000);
  const open = new Map();
  const hits = [];
  const retro = new Map(RETROGRADE_BODIES.map(([name]) => [name, { current: null, list: [] }]));
  const signTrack = new Map([['Jupiter', []], ['Saturn', []]]);
  const houseTrack = new Map([['Jupiter', []], ['Saturn', []]]);

  for (let day = 0; day < days; day += 1) {
    const ms = startMs + day * 86400000;
    const date = isoDate(ms);
    const { jdEt } = toJulianDays(swe, ms);

    for (const [name, constant, orbLimit] of TRANSITING) {
      const values = swe.calc(jdEt, constants[constant], flags).data;
      const longitude = values[0];
      if (signTrack.has(name)) {
        const sign = zodiacPosition(longitude).sign;
        const track = signTrack.get(name);
        if (!track.length || track[track.length - 1].sign !== sign) track.push({ sign, from: date });
        if (cusps) {
          const house = houseFor(longitude, cusps);
          const htrack = houseTrack.get(name);
          if (!htrack.length || htrack[htrack.length - 1].house !== house) htrack.push({ house, from: date });
        }
      }
      for (const [point, natalLongitude] of natal) {
        if (name === 'Mars' && !['Sun', 'Moon', 'Venus', 'Ascendant'].includes(point)) continue;
        const sep = separation(longitude, natalLongitude);
        for (const aspect of ASPECTS) {
          if (name === 'Mars' && !['conjunction', 'opposition', 'square'].includes(aspect.name)) continue;
          const orb = Math.abs(sep - aspect.angle);
          const key = `${name}|${aspect.name}|${point}`;
          if (orb <= orbLimit) {
            const entry = open.get(key) || { transiting: name, aspect: aspect.name, natalPoint: point, from: date, to: date, exactDate: date, minOrb: orb, retrogradeDuring: false };
            entry.to = date;
            if (orb < entry.minOrb) { entry.minOrb = orb; entry.exactDate = date; }
            if (values[3] < 0) entry.retrogradeDuring = true;
            open.set(key, entry);
          } else if (open.has(key)) {
            hits.push(open.get(key));
            open.delete(key);
          }
        }
      }
    }

    for (const [name, constant] of RETROGRADE_BODIES) {
      const speed = swe.calc(jdEt, constants[constant], flags).data[3];
      const state = retro.get(name);
      if (speed < 0 && !state.current) state.current = { body: name, from: date, to: date };
      else if (speed < 0) state.current.to = date;
      else if (state.current) { state.list.push(state.current); state.current = null; }
    }
  }
  for (const entry of open.values()) hits.push(entry);
  for (const state of retro.values()) if (state.current) state.list.push(state.current);

  const aspects = hits
    .map((h) => ({ ...h, minOrb: Number(h.minOrb.toFixed(2)), months: monthsBetween(h.from, h.to) }))
    .sort((a, b) => a.from.localeCompare(b.from) || a.transiting.localeCompare(b.transiting));
  const retrogrades = [...retro.values()].flatMap((s) => s.list).map((r) => ({ ...r, months: monthsBetween(r.from, r.to) }));
  const ingresses = [...signTrack].map(([body, list]) => ({ body, signs: list }));
  const houses = cusps ? [...houseTrack].map(([body, list]) => ({ body, houses: list })) : [];

  const months = Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    const active = aspects.filter((a) => a.months.includes(month));
    const retro = retrogrades.filter((r) => r.months.includes(month));
    return {
      month,
      tone: monthTone(active, retro),
      aspects: aspects.filter((a) => a.months.includes(month)).map(({ transiting, aspect, natalPoint, exactDate, minOrb }) => ({ transiting, aspect, natalPoint, exactDate, minOrb })),
      retrogrades: retrogrades.filter((r) => r.months.includes(month)).map(({ body, from, to }) => ({ body, from, to })),
    };
  });

  return {
    profile: TRANSIT_PROFILE_ID,
    year,
    sampling: 'daily at 12:00 UTC',
    natalPoints: [...natal.keys()],
    aspects,
    retrogrades,
    ingresses,
    houses,
    months,
  };
}
