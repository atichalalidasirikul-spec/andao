import { EngineUnavailableError } from './common.mjs';

let swiss;
let unavailableReason;

export async function getSwissEphemeris() {
  if (swiss) return swiss;
  if (unavailableReason) throw new EngineUnavailableError(unavailableReason);
  try {
    const module = await import('swisseph3');
    swiss = module.default || module;
    return swiss;
  } catch (error) {
    unavailableReason = `ติดตั้ง Swiss Ephemeris engine ก่อนใช้งาน (${error.message})`;
    throw new EngineUnavailableError(unavailableReason);
  }
}

export function swissStatus() {
  return swiss ? { state: 'ready', version: swiss.version?.() || 'Swiss Ephemeris 3' } : { state: 'dependency_required', version: null };
}

export function toJulianDays(swe, utcMilliseconds) {
  const date = new Date(utcMilliseconds);
  const converted = swe.utc_to_jd(
    date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(),
    date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds() + date.getUTCMilliseconds() / 1000,
    swe.constants.SE_GREG_CAL,
  );
  if (!converted || converted.flag === swe.constants.ERR) {
    throw new EngineUnavailableError(`เปลี่ยนเวลาเป็น Julian Day ไม่สำเร็จ: ${converted?.error || 'unknown error'}`);
  }
  const [jdEt, jdUt] = converted.data;
  return { jdEt, jdUt };
}
