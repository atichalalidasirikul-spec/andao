import { createHash, timingSafeEqual } from 'node:crypto';
import { EngineUnavailableError } from '../engines/common.mjs';

export class AccessDeniedError extends Error {
  constructor(message) { super(message); this.name = 'AccessDeniedError'; this.statusCode = 403; }
}

const digest = (value) => createHash('sha256').update(String(value).trim().toUpperCase()).digest();

// ANDAO_INVITE_CODES: comma-separated codes, one per invited person or group.
export function inviteCodes(env = process.env) {
  return String(env.ANDAO_INVITE_CODES || '').split(',').map((code) => code.trim()).filter(Boolean);
}

export function checkInvite(code, env = process.env) {
  const codes = inviteCodes(env);
  if (!codes.length) throw new EngineUnavailableError('ยังไม่ได้ตั้งค่ารหัสเชิญ (ANDAO_INVITE_CODES) ช่วงเบต้าเปิดเฉพาะผู้ได้รับเชิญ');
  if (typeof code !== 'string' || !code.trim()) throw new AccessDeniedError('กรุณากรอกรหัสเชิญ');
  const wanted = digest(code);
  let ok = false;
  for (const candidate of codes) ok = timingSafeEqual(wanted, digest(candidate)) || ok;
  if (!ok) throw new AccessDeniedError('รหัสเชิญไม่ถูกต้อง');
  return true;
}
