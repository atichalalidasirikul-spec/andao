import {
  EngineInputError, normalizeDegrees, parseBirthInput, requireSwissSuccess,
  localWallTimeToUtc, validateCoordinates, zodiacPosition,
} from './common.mjs';
import { getSwissEphemeris, toJulianDays } from './swiss.mjs';

const BODY_NAMES = [
  ['Sun', 'SE_SUN'], ['Moon', 'SE_MOON'], ['Mercury', 'SE_MERCURY'],
  ['Venus', 'SE_VENUS'], ['Mars', 'SE_MARS'], ['Jupiter', 'SE_JUPITER'],
  ['Saturn', 'SE_SATURN'], ['Uranus', 'SE_URANUS'], ['Neptune', 'SE_NEPTUNE'],
  ['Pluto', 'SE_PLUTO'],
];

export const WESTERN_ASPECT_PROFILES = {
  // Retained as the engine's existing provisional default until the owner
  // approves a product-wide Western convention.
  WESTERN_MAJOR_ASPECTS_V1: {
  id: 'WESTERN_MAJOR_ASPECTS_V1',
  validationStatus: 'PROVISIONAL',
  aspects: [
    { name: 'conjunction', angle: 0, orb: 8 },
    { name: 'sextile', angle: 60, orb: 4 },
    { name: 'square', angle: 90, orb: 6 },
    { name: 'trine', angle: 120, orb: 6 },
    { name: 'opposition', angle: 180, orb: 8 },
  ],
  },
  // Optional compatibility profile based on Astro-Seek's published natal
  // chart orb table. This is a selectable convention, not a claim of consensus.
  ASTRO_SEEK_NATAL_ORBS_V1: {
    id: 'ASTRO_SEEK_NATAL_ORBS_V1',
    validationStatus: 'REFERENCE_PROFILE',
    source: 'https://www.astro-seek.com/faq?dark_mode=1',
    aspects: [
      { name: 'conjunction', angle: 0, orb: 7, luminaryBonus: 3 },
      { name: 'sextile', angle: 60, orb: 4, luminaryBonus: 1.5 },
      { name: 'square', angle: 90, orb: 7, luminaryBonus: 3 },
      { name: 'trine', angle: 120, orb: 7, luminaryBonus: 3 },
      { name: 'opposition', angle: 180, orb: 7, luminaryBonus: 3 },
      { name: 'semisextile', angle: 30, orb: 2.5 },
      { name: 'semisquare', angle: 45, orb: 2.5 },
      { name: 'quintile', angle: 72, orb: 2.5 },
      { name: 'sesquiquadrate', angle: 135, orb: 2.5 },
      { name: 'biquintile', angle: 144, orb: 2.5 },
      { name: 'quincunx', angle: 150, orb: 2.5 },
    ],
  },
};
export const WESTERN_ASPECT_PROFILE = WESTERN_ASPECT_PROFILES.WESTERN_MAJOR_ASPECTS_V1;

const HOUSE_SYSTEMS = new Set(['P', 'K', 'O', 'R', 'C', 'E', 'W']);

function assertEphemerisRange(year) {
  // The bundled DE441 files in this pinned Swiss Ephemeris 3 binding cover 1200–2400 CE.
  if (year < 1200 || year > 2399) {
    throw new EngineInputError('วันเกิดอยู่นอกช่วง ephemeris ที่รวมมา (1200–2399); ต้องติดตั้งไฟล์ ephemeris เพิ่ม');
  }
}

function calculateBodies(swe, jdEt, zodiacFlag = 0, nodeModel = 'mean') {
  const { constants } = swe;
  const flags = constants.SEFLG_SWIEPH | constants.SEFLG_SPEED | zodiacFlag;
  const bodies = [...BODY_NAMES, ['NorthNode', nodeModel === 'true' ? 'SE_TRUE_NODE' : 'SE_MEAN_NODE']];
  return bodies.map(([name, constant]) => {
    const bodyId = constants[constant];
    const result = swe.calc(jdEt, bodyId, flags);
    const values = requireSwissSuccess(result, flags, `คำนวณตำแหน่ง ${name} ไม่สำเร็จ`);
    const position = zodiacPosition(values[0]);
    return {
      body: name,
      ...position,
      latitude: Number(values[1].toFixed(6)),
      distanceAu: Number(values[2].toFixed(9)),
      longitudeSpeedDegPerDay: Number(values[3].toFixed(6)),
      retrograde: values[3] < 0,
    };
  });
}

export function calculateWesternAspects(positions, profile = WESTERN_ASPECT_PROFILE) {
  const results = [];
  for (let first = 0; first < positions.length; first += 1) {
    for (let second = first + 1; second < positions.length; second += 1) {
      const a = positions[first];
      const b = positions[second];
      const raw = Math.abs(a.longitude - b.longitude);
      const separation = Math.min(raw, 360 - raw);
      for (const aspect of profile.aspects) {
        const orb = Math.abs(separation - aspect.angle);
        const luminaryBonus = aspect.luminaryBonus && (['Sun', 'Moon'].includes(a.body) || ['Sun', 'Moon'].includes(b.body)) ? aspect.luminaryBonus : 0;
        const orbLimit = aspect.orb + luminaryBonus;
        if (orb <= orbLimit) {
          results.push({ bodyA: a.body, bodyB: b.body, aspect: aspect.name, exactAngle: aspect.angle, separation: Number(separation.toFixed(4)), orb: Number(orb.toFixed(4)), orbLimit });
          break;
        }
      }
    }
  }
  return results;
}

function houseForLongitude(longitude, cusps) {
  for (let house = 1; house <= 12; house += 1) {
    const next = house === 12 ? 1 : house + 1;
    const span = normalizeDegrees(cusps[next] - cusps[house]);
    const offset = normalizeDegrees(longitude - cusps[house]);
    if (offset < span || offset === 0) return house;
  }
  return null;
}

function localDateAfter(dateText) {
  const [year, month, day] = dateText.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day + 1));
  return `${d.getUTCFullYear().toString().padStart(4, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function calculateUnknownTimeRanges(swe, birth, nodeModel) {
  const startJd = toJulianDays(swe, birth.dayStartUtc).jdEt;
  const endJd = toJulianDays(swe, birth.dayEndUtc).jdEt;
  const sampleCount = 48;
  const bodyDefinitions = [...BODY_NAMES, ['NorthNode', nodeModel === 'true' ? 'SE_TRUE_NODE' : 'SE_MEAN_NODE']];
  const samples = bodyDefinitions.map(() => []);
  for (let sample = 0; sample <= sampleCount; sample += 1) {
    const jdEt = startJd + (endJd - startJd) * sample / sampleCount;
    const positions = calculateBodies(swe, jdEt, 0, nodeModel);
    positions.forEach((position, index) => samples[index].push(position.longitude));
  }
  const ranges = bodyDefinitions.map(([name], index) => {
    const longitudes = samples[index];
    const reference = longitudes[0];
    const unwrapped = longitudes.map((longitude) => ((longitude - reference + 540) % 360) - 180);
    const min = Math.min(...unwrapped);
    const max = Math.max(...unwrapped);
    const signs = [...new Set(longitudes.map((longitude) => zodiacPosition(longitude).sign))];
    return {
      body: name,
      longitudeRange: {
        from: Number(normalizeDegrees(reference + min).toFixed(6)),
        to: Number(normalizeDegrees(reference + max).toFixed(6)),
        spanDegrees: Number((max - min).toFixed(6)),
        zodiacSignsPossible: signs,
      },
    };
  });
  const northNodeValues = samples[samples.length - 1];
  const southNodeValues = northNodeValues.map((value) => normalizeDegrees(value + 180));
  const reference = southNodeValues[0];
  const unwrapped = southNodeValues.map((longitude) => ((longitude - reference + 540) % 360) - 180);
  const min = Math.min(...unwrapped);
  const max = Math.max(...unwrapped);
  ranges.push({
    body: 'SouthNode',
    longitudeRange: {
      from: Number(normalizeDegrees(reference + min).toFixed(6)),
      to: Number(normalizeDegrees(reference + max).toFixed(6)),
      spanDegrees: Number((max - min).toFixed(6)),
      zodiacSignsPossible: [...new Set(southNodeValues.map((longitude) => zodiacPosition(longitude).sign))],
    },
  });
  return ranges;
}

function birthDayUtcRange(birth) {
  const start = localWallTimeToUtc(birth.birthDate, '00:00', birth.timeZone, 'earlier');
  const nextDate = localDateAfter(birth.birthDate);
  const end = localWallTimeToUtc(nextDate, '00:00', birth.timeZone, 'earlier');
  return { dayStartUtc: start, dayEndUtc: end };
}

export async function calculateWesternChart(input) {
  const birth = parseBirthInput(input);
  assertEphemerisRange(birth.year);
  const { latitude, longitude } = validateCoordinates(input);
  const aspectProfileId = input.aspectProfileId || WESTERN_ASPECT_PROFILE.id;
  const aspectProfile = WESTERN_ASPECT_PROFILES[aspectProfileId];
  if (!aspectProfile) throw new EngineInputError('aspectProfileId ไม่รองรับ');
  const nodeModel = input.nodeModel || 'mean';
  const nodeModelSelection = input.nodeModel ? 'request' : 'provisional_default';
  if (!['mean', 'true'].includes(nodeModel)) throw new EngineInputError('nodeModel ต้องเป็น mean หรือ true');
  const houseSystem = input.houseSystem || 'P';
  const houseSystemSource = input.houseSystem ? 'request' : 'provisional_default';
  if (!HOUSE_SYSTEMS.has(houseSystem)) throw new EngineInputError('houseSystem ต้องเป็น P, K, O, R, C, E หรือ W');

  const swe = await getSwissEphemeris();
  const warnings = [];
  if (houseSystemSource === 'provisional_default') warnings.push('ไม่ได้ระบุ houseSystem จึงใช้ Placidus (P) เป็นค่าเริ่มต้นชั่วคราว');
  if (birth.birthTimeAccuracy === 'unknown') {
    warnings.push('ไม่ทราบเวลาเกิด จึงแสดงช่วงตำแหน่งตลอดวันตามเขตเวลาท้องถิ่น และงดลัคนา MC เรือน และ aspects ที่ต้องใช้เวลาจุดเดียว');
    const ranges = calculateUnknownTimeRanges(swe, { ...birth, ...birthDayUtcRange(birth) }, nodeModel);
    return {
      discipline: 'western',
      status: 'PARTIAL_TIME_UNKNOWN',
      input: { birthDate: birth.birthDate, birthTime: null, timeZone: birth.timeZone, birthTimeAccuracy: birth.birthTimeAccuracy, latitude, longitude, nodeModel, aspectProfileId },
      positions: ranges,
      houses: null,
      aspects: [],
      warnings,
      provenance: {
        engine: 'Swiss Ephemeris 3',
        version: swe.version?.() || '3.00.00',
        ephemeris: 'DE441 bundled files, 1200–2400 CE',
        zodiac: 'tropical',
        nodeModel,
        nodeModelSelection,
        aspectProfileSelected: aspectProfile,
        houseSystem: null,
        houseSystemSource,
        calculatedAt: new Date().toISOString(),
      },
    };
  }

  const { jdEt, jdUt } = toJulianDays(swe, birth.utcMilliseconds);
  const positions = calculateBodies(swe, jdEt, 0, nodeModel);
  const houseResult = swe.houses_ex2(jdUt, 0, latitude, longitude, houseSystem);
  const houseData = requireSwissSuccess(houseResult, swe.constants.OK, 'คำนวณเรือนไม่สำเร็จ');
  const cusps = houseData.houses;
  const ascendant = zodiacPosition(houseData.points[swe.constants.SE_ASC]);
  const midheaven = zodiacPosition(houseData.points[swe.constants.SE_MC]);
  const withHouses = positions.map((position) => ({ ...position, house: houseForLongitude(position.longitude, cusps) }));
  const northNode = withHouses.find((position) => position.body === 'NorthNode');
  withHouses.push({ body: 'SouthNode', ...zodiacPosition(normalizeDegrees(northNode.longitude + 180)), house: houseForLongitude(normalizeDegrees(northNode.longitude + 180), cusps), derivedFrom: 'NorthNode + 180 degrees' });
  if (birth.birthTimeAccuracy === 'approximate') warnings.push('เวลาเกิดเป็นเวลาโดยประมาณ ลัคนา MC และเรือนอาจเปลี่ยนได้');
  if (birth.birthTimeAccuracy === 'family_reported') warnings.push('เวลาเกิดมาจากคำบอกเล่าของครอบครัว');

  return {
    discipline: 'western',
    status: 'CALCULATED',
    input: { birthDate: birth.birthDate, birthTime: birth.birthTime, birthTimeUtc: new Date(birth.utcMilliseconds).toISOString(), timeZone: birth.timeZone, birthTimeAccuracy: birth.birthTimeAccuracy, latitude, longitude, nodeModel, aspectProfileId },
    positions: withHouses,
    angles: { ascendant, midheaven },
    houses: Array.from({ length: 12 }, (_, index) => ({ house: index + 1, cuspLongitude: Number(cusps[index + 1].toFixed(6)), sign: zodiacPosition(cusps[index + 1]).sign })),
    aspects: calculateWesternAspects(withHouses, aspectProfile),
    warnings,
    provenance: {
      engine: 'Swiss Ephemeris 3',
      version: swe.version?.() || '3.00.00',
      ephemeris: 'DE441 bundled files, 1200–2400 CE',
      zodiac: 'tropical',
      houseSystem,
      houseSystemSource,
      calculationFlags: ['SEFLG_SWIEPH', 'SEFLG_SPEED'],
      aspectProfile: WESTERN_ASPECT_PROFILE,
      aspectProfileSelected: aspectProfile,
      nodeModel,
      nodeModelSelection,
      calculatedAt: new Date().toISOString(),
    },
  };
}
