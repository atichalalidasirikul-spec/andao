import {
  EngineInputError, EngineUnavailableError, localWallTimeToUtc, normalizeDegrees,
  parseBirthInput, requireSwissSuccess, THAI_SIGNS, validateCoordinates, zodiacPosition,
} from './common.mjs';
import { getSwissEphemeris, toJulianDays } from './swiss.mjs';

const THAI_METHODOLOGY = {
  version: 'THAI_LAHIRI_V1',
  validationStatus: 'PROVISIONAL',
  zodiac: 'sidereal',
  ayanamsha: 'Lahiri',
  houseConstruction: 'whole_sign_from_lagna',
  nodeModels: ['mean', 'true'],
};

const GRAHAS = [
  ['Sun', 'SE_SUN'], ['Moon', 'SE_MOON'], ['Mars', 'SE_MARS'],
  ['Mercury', 'SE_MERCURY'], ['Jupiter', 'SE_JUPITER'], ['Venus', 'SE_VENUS'],
  ['Saturn', 'SE_SATURN'],
];

function localDateAfter(dateText) {
  const [year, month, day] = dateText.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day + 1));
  return `${d.getUTCFullYear().toString().padStart(4, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function nodePosition(swe, jdEt, bodyId, flags, name) {
  const result = swe.calc(jdEt, bodyId, flags);
  const values = requireSwissSuccess(result, flags | swe.constants.SEFLG_NONUT, `คำนวณ ${name} ไม่สำเร็จ`);
  return zodiacPosition(values[0], THAI_SIGNS);
}

function rangesForUnknownTime(swe, birth, nodeModel) {
  const localStart = localWallTimeToUtc(birth.birthDate, '00:00', birth.timeZone, 'earlier');
  const localEnd = localWallTimeToUtc(localDateAfter(birth.birthDate), '00:00', birth.timeZone, 'earlier');
  const startJd = toJulianDays(swe, localStart).jdEt;
  const endJd = toJulianDays(swe, localEnd).jdEt;
  const definitions = [...GRAHAS, ['Rahu', nodeModel === 'true' ? 'SE_TRUE_NODE' : 'SE_MEAN_NODE']];
  const samples = definitions.map(() => []);
  const flags = swe.constants.SEFLG_SWIEPH | swe.constants.SEFLG_SPEED | swe.constants.SEFLG_SIDEREAL;
  for (let sample = 0; sample <= 48; sample += 1) {
    const jdEt = startJd + (endJd - startJd) * sample / 48;
    definitions.forEach(([, constant], index) => {
      const result = swe.calc(jdEt, swe.constants[constant], flags);
      const values = requireSwissSuccess(result, flags | swe.constants.SEFLG_NONUT, 'คำนวณช่วงตำแหน่งดาวไม่สำเร็จ');
      samples[index].push(zodiacPosition(values[0], THAI_SIGNS).longitude);
    });
  }
  return definitions.map(([body], index) => {
    const longitudes = samples[index];
    const reference = longitudes[0];
    const unwrapped = longitudes.map((value) => ((value - reference + 540) % 360) - 180);
    const min = Math.min(...unwrapped);
    const max = Math.max(...unwrapped);
    return {
      body,
      longitudeRange: {
        from: Number(normalizeDegrees(reference + min).toFixed(6)),
        to: Number(normalizeDegrees(reference + max).toFixed(6)),
        spanDegrees: Number((max - min).toFixed(6)),
        possibleSigns: [...new Set(longitudes.map((value) => zodiacPosition(value, THAI_SIGNS).sign))],
      },
    };
  });
}

export async function calculateThaiChart(input) {
  const birth = parseBirthInput(input);
  if (birth.year < 1200 || birth.year > 2399) throw new EngineInputError('วันเกิดอยู่นอกช่วง ephemeris ที่รวมมา (1200–2399); ต้องติดตั้งไฟล์ ephemeris เพิ่ม');
  const { latitude, longitude } = validateCoordinates(input);
  const nodeModel = input.nodeModel || 'mean';
  const nodeModelSelection = input.nodeModel ? 'request' : 'provisional_default';
  if (!THAI_METHODOLOGY.nodeModels.includes(nodeModel)) throw new EngineInputError('nodeModel ต้องเป็น mean หรือ true');

  const swe = await getSwissEphemeris();
  swe.set_sid_mode(swe.constants.SE_SIDM_LAHIRI, 0, 0);
  const warnings = ['วิธีคำนวณทั้งหมดในผลลัพธ์นี้ยังเป็น PROVISIONAL และต้องผ่านผู้เชี่ยวชาญ/หลักฐานอิสระก่อนใช้เป็นข้ออ้างเชิงพาณิชย์'];
  if (nodeModelSelection === 'provisional_default') warnings.push('ไม่ได้ระบุ nodeModel จึงใช้ mean node เป็นค่าเริ่มต้นชั่วคราว');
  if (birth.birthTimeAccuracy === 'unknown') {
    const positions = rangesForUnknownTime(swe, birth, nodeModel);
    const rahu = positions.find((position) => position.body === 'Rahu');
    positions.push({
      body: 'Ketu',
      longitudeRange: {
        from: Number(normalizeDegrees(rahu.longitudeRange.from + 180).toFixed(6)),
        to: Number(normalizeDegrees(rahu.longitudeRange.to + 180).toFixed(6)),
        spanDegrees: rahu.longitudeRange.spanDegrees,
        possibleSigns: [...new Set(rahu.longitudeRange.possibleSigns.map((sign) => THAI_SIGNS[(THAI_SIGNS.indexOf(sign) + 6) % 12]))],
      },
    });
    warnings.push('ไม่ทราบเวลาเกิด จึงแสดงช่วงตำแหน่งตลอดวัน และงดลัคนา/ลัคนาราศีและเรือน');
    return {
      discipline: 'thai',
      status: 'PROVISIONAL_PARTIAL_TIME_UNKNOWN',
      input: { birthDate: birth.birthDate, birthTime: null, timeZone: birth.timeZone, birthTimeAccuracy: 'unknown', latitude, longitude, nodeModel },
      positions,
      lagna: null,
      houses: [],
      warnings,
      provenance: { ...THAI_METHODOLOGY, ephemeris: 'Swiss Ephemeris 3 / DE441', nodeModel, nodeModelSelection, ayanamshaDegrees: null, calculatedAt: new Date().toISOString() },
    };
  }

  const { jdEt, jdUt } = toJulianDays(swe, birth.utcMilliseconds);
  const flags = swe.constants.SEFLG_SWIEPH | swe.constants.SEFLG_SPEED | swe.constants.SEFLG_SIDEREAL;
  const positions = GRAHAS.map(([body, constant]) => {
    const result = swe.calc(jdEt, swe.constants[constant], flags);
    const values = requireSwissSuccess(result, flags | swe.constants.SEFLG_NONUT, `คำนวณ ${body} ไม่สำเร็จ`);
    return {
      body,
      ...zodiacPosition(values[0], THAI_SIGNS),
      longitudeSpeedDegPerDay: Number(values[3].toFixed(6)),
      retrograde: values[3] < 0,
    };
  });
  const rahu = nodePosition(swe, jdEt, swe.constants[nodeModel === 'true' ? 'SE_TRUE_NODE' : 'SE_MEAN_NODE'], flags, 'ราหู');
  const ketu = zodiacPosition(normalizeDegrees(rahu.longitude + 180), THAI_SIGNS);
  positions.push({ body: 'Rahu', ...rahu }, { body: 'Ketu', ...ketu, derivedFrom: 'Rahu + 180 degrees' });

  const houseResult = swe.houses_ex2(jdUt, swe.constants.SEFLG_SIDEREAL, latitude, longitude, 'P');
  const houseData = requireSwissSuccess(houseResult, swe.constants.OK, 'คำนวณลัคนาไม่สำเร็จ');
  const lagna = zodiacPosition(houseData.points[swe.constants.SE_ASC], THAI_SIGNS);
  positions.forEach((position) => { position.house = ((position.signIndex - lagna.signIndex + 12) % 12) + 1; });
  const ayanamshaResult = swe.get_ayanamsa_ex_ut(jdUt, swe.constants.SEFLG_SWIEPH);
  const ayanamshaDegrees = requireSwissSuccess(ayanamshaResult, undefined, 'คำนวณค่าอายนางศะไม่สำเร็จ');
  if (birth.birthTimeAccuracy === 'approximate') warnings.push('เวลาเกิดเป็นเวลาโดยประมาณ ลัคนาและเรือนอาจเปลี่ยนได้');
  if (birth.birthTimeAccuracy === 'family_reported') warnings.push('เวลาเกิดมาจากคำบอกเล่าของครอบครัว');

  return {
    discipline: 'thai',
    status: 'PROVISIONAL_CALCULATED',
    input: { birthDate: birth.birthDate, birthTime: birth.birthTime, birthTimeUtc: new Date(birth.utcMilliseconds).toISOString(), timeZone: birth.timeZone, birthTimeAccuracy: birth.birthTimeAccuracy, latitude, longitude, nodeModel },
    positions,
    lagna: { ...lagna, houseSystem: 'whole_sign' },
    houses: Array.from({ length: 12 }, (_, index) => ({ house: index + 1, sign: THAI_SIGNS[(lagna.signIndex + index) % 12] })),
    warnings,
    provenance: {
      ...THAI_METHODOLOGY,
      ephemeris: 'Swiss Ephemeris 3 / DE441',
      ephemerisVersion: swe.version?.() || '3.00.00',
      ayanamshaDegrees: Number(ayanamshaDegrees.toFixed(8)),
      nodeModel,
      nodeModelSelection,
      calculationFlags: ['SEFLG_SWIEPH', 'SEFLG_SPEED', 'SEFLG_SIDEREAL'],
      calculatedAt: new Date().toISOString(),
    },
  };
}
