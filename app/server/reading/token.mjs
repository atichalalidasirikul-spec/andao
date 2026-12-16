import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { EngineInputError, EngineUnavailableError } from '../engines/common.mjs';

// A reading link carries its own encrypted birth details and Tarot seed, so the
// beta stores nothing on the server. AES-256-GCM: the link cannot be read or
// altered without ANDAO_READING_SECRET.
const VERSION = 'r1';

function key(secret) {
  if (typeof secret !== 'string' || secret.length < 32) {
    throw new EngineUnavailableError('ยังไม่ได้ตั้งค่า ANDAO_READING_SECRET (อย่างน้อย 32 ตัวอักษร) ระบบจึงสร้างลิงก์คำอ่านไม่ได้');
  }
  return createHash('sha256').update(secret).digest();
}

export function sealReading(payload, secret) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(secret), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
  return `${VERSION}.${Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url')}`;
}

export function openReading(token, secret, now = Date.now()) {
  const k = key(secret);
  if (typeof token !== 'string' || token.length > 4000 || !token.startsWith(`${VERSION}.`)) throw new EngineInputError('ลิงก์คำอ่านไม่ถูกต้อง');
  const raw = Buffer.from(token.slice(VERSION.length + 1), 'base64url');
  if (raw.length < 29) throw new EngineInputError('ลิงก์คำอ่านไม่ถูกต้อง');
  let payload;
  try {
    const decipher = createDecipheriv('aes-256-gcm', k, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    payload = JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8'));
  } catch {
    throw new EngineInputError('ลิงก์คำอ่านไม่ถูกต้องหรือถูกแก้ไข');
  }
  if (payload.expiresAt && Date.parse(payload.expiresAt) < now) {
    throw Object.assign(new EngineInputError('ลิงก์คำอ่านนี้หมดอายุแล้ว'), { statusCode: 410 });
  }
  return payload;
}
