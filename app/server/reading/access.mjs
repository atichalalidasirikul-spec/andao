import { createHash, timingSafeEqual } from 'node:crypto';
import { EngineUnavailableError } from '../engines/common.mjs';

export class AccessDeniedError extends Error {
  constructor(message) { super(message); this.name = 'AccessDeniedError'; this.statusCode = 403; }
}

// Forgiving match: case, spaces, dashes, a zero typed for the letter O, and a
// missing "ANDAO" prefix are all ignored. Random parts never use 0, O, 1, I or L.
export function normalizeInvite(value) {
  const compact = String(value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/0/g, 'O');
  return compact.startsWith('ANDAO') ? compact.slice(5) : compact;
}

const digest = (value) => createHash('sha256').update(normalizeInvite(value)).digest();

// ANDAO_INVITE_CODES: comma-separated codes, one per invited person or group.
export function inviteCodes(env = process.env) {
  return String(env.ANDAO_INVITE_CODES || '').split(',').map((code) => code.trim()).filter(Boolean);
}

export function checkInvite(code, env = process.env) {
  const codes = inviteCodes(env);
  if (!codes.length) throw new EngineUnavailableError('ยังไม่ได้ตั้งค่ารหัสเชิญ (ANDAO_INVITE_CODES) ช่วงเบต้าเปิดเฉพาะผู้ได้รับเชิญ');
  if (typeof code !== 'string' || !normalizeInvite(code)) throw new AccessDeniedError('กรุณากรอกรหัสเชิญ');
  const wanted = digest(code);
  let ok = false;
  for (const candidate of codes) ok = timingSafeEqual(wanted, digest(candidate)) || ok;
  if (!ok) throw new AccessDeniedError('รหัสเชิญไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง (รูปแบบ ANDAO-XXXXXX)');
  return true;
}
