export const ZODIAC_SIGNS = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];

export const THAI_SIGNS = [
  'เมษ', 'พฤษภ', 'มิถุน', 'กรกฎ', 'สิงห์', 'กันย์',
  'ตุล', 'พิจิก', 'ธนู', 'มกร', 'กุมภ์', 'มีน',
];

export function normalizeDegrees(value) {
  return ((value % 360) + 360) % 360;
}

export function zodiacPosition(longitude, names = ZODIAC_SIGNS) {
  const normalized = normalizeDegrees(longitude);
  const signIndex = Math.floor(normalized / 30);
  const within = normalized - signIndex * 30;
  return {
    longitude: Number(normalized.toFixed(6)),
    signIndex,
    sign: names[signIndex],
    degreeInSign: Number(within.toFixed(6)),
  };
}

export function localWallTimeToUtc(birthDate, time, timeZone, dstDisambiguation) {
  if (typeof birthDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) throw new EngineInputError('วันที่ท้องถิ่นไม่ถูกต้อง');
  if (typeof time !== 'string' || !/^\d{2}:\d{2}(?::\d{2})?$/.test(time)) throw new EngineInputError('เวลาเกิดต้องอยู่ในรูปแบบ HH:mm หรือ HH:mm:ss');
  const [year, month, day] = birthDate.split('-').map(Number);
  const [hour, minute, second = 0] = time.split(':').map(Number);
  if (hour > 23 || minute > 59 || second > 59) throw new EngineInputError('เวลาเกิดไม่ถูกต้อง');
  let formatter;
  try {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    });
  } catch {
    throw new EngineInputError('ไม่รู้จักเขตเวลา IANA นี้');
  }
  const localParts = (instant) => Object.fromEntries(formatter.formatToParts(new Date(instant)).map(({ type, value }) => [type, value]));
  const naive = Date.UTC(year, month - 1, day, hour, minute, second);
  const wanted = { year: String(year), month: String(month).padStart(2, '0'), day: String(day).padStart(2, '0'), hour: String(hour).padStart(2, '0'), minute: String(minute).padStart(2, '0'), second: String(second).padStart(2, '0') };
  const offsets = new Set();
  for (const delta of [-36, -24, -12, 0, 12, 24, 36]) {
    const instant = naive + delta * 3600000;
    const parts = localParts(instant);
    offsets.add(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second)) - instant);
  }
  const candidates = [...offsets].map((offset) => naive - offset).filter((candidate) => {
    const parts = localParts(candidate);
    return ['year', 'month', 'day', 'hour', 'minute', 'second'].every((key) => parts[key] === wanted[key]);
  }).sort((a, b) => a - b);
  if (!candidates.length) throw new EngineInputError('เวลาท้องถิ่นนี้ไม่มีอยู่จริงเนื่องจากการปรับเวลาออมแสง');
  if (candidates.length > 1) {
    if (!['earlier', 'later'].includes(dstDisambiguation)) throw new EngineInputError('เวลาเกิดซ้ำจากการปรับเวลาออมแสง กรุณาระบุ dstDisambiguation เป็น earlier หรือ later');
    return dstDisambiguation === 'earlier' ? candidates[0] : candidates[candidates.length - 1];
  }
  return candidates[0];
}

export function parseBirthInput(input, { requireTime = false } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new EngineInputError('ข้อมูลวันเกิดไม่ถูกต้อง');
  }

  const { birthDate, birthTime, timeZone, birthTimeAccuracy = 'exact', dstDisambiguation } = input;
  if (typeof birthDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    throw new EngineInputError('กรุณาระบุวันเกิดในรูปแบบ YYYY-MM-DD');
  }
  const [year, month, day] = birthDate.split('-').map(Number);
  const calendarCheck = new Date(Date.UTC(year, month - 1, day));
  if (calendarCheck.getUTCFullYear() !== year || calendarCheck.getUTCMonth() !== month - 1 || calendarCheck.getUTCDate() !== day) {
    throw new EngineInputError('วันเกิดไม่ถูกต้อง');
  }

  if (typeof timeZone !== 'string' || !timeZone.trim()) {
    throw new EngineInputError('ต้องระบุเขตเวลา IANA ของสถานที่เกิด');
  }
  const accuracies = ['exact', 'family_reported', 'approximate', 'unknown'];
  if (!accuracies.includes(birthTimeAccuracy)) throw new EngineInputError('ระดับความแม่นยำของเวลาเกิดไม่ถูกต้อง');
  if (birthTimeAccuracy === 'unknown' && requireTime) {
    throw new EngineInputError('ฟังก์ชันนี้ต้องใช้เวลาเกิดที่ทราบ');
  }
  if (birthTimeAccuracy === 'unknown' && birthTime) throw new EngineInputError('เลือกเวลาเกิดเป็น unknown แล้ว กรุณาไม่ส่ง birthTime');

  let utcMilliseconds = null;
  if (birthTimeAccuracy !== 'unknown' && birthTime) utcMilliseconds = localWallTimeToUtc(birthDate, birthTime, timeZone, dstDisambiguation);
  else if (birthTimeAccuracy !== 'unknown') throw new EngineInputError('กรุณาระบุเวลาเกิด หรือเลือก birthTimeAccuracy เป็น unknown');

  return { birthDate, birthTime: birthTime || null, timeZone, birthTimeAccuracy, utcMilliseconds, year, month, day };
}

export function validateCoordinates(input) {
  const latitude = Number(input?.latitude);
  const longitude = Number(input?.longitude);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new EngineInputError('ละติจูดต้องอยู่ระหว่าง -90 ถึง 90');
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new EngineInputError('ลองจิจูดต้องอยู่ระหว่าง -180 ถึง 180');
  return { latitude, longitude };
}

export function requireSwissSuccess(result, expectedFlag, label) {
  if (!result || result.flag === -1 || (expectedFlag !== undefined && result.flag !== expectedFlag)) {
    throw new EngineUnavailableError(`${label}: ${result?.error || 'Swiss Ephemeris calculation failed'}`);
  }
  return result.data;
}

export class EngineInputError extends Error {
  constructor(message) { super(message); this.name = 'EngineInputError'; this.statusCode = 400; }
}

export class EngineUnavailableError extends Error {
  constructor(message) { super(message); this.name = 'EngineUnavailableError'; this.statusCode = 503; }
}
