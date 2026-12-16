import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { EngineUnavailableError } from '../engines/common.mjs';

// Keeps each Claude-written reading so a link shows the same text every time and
// is only paid for once. Stored in a private Vercel Blob store, encrypted with a key
// derived from ANDAO_READING_SECRET, under the random reading id.

function storeKey(secret) {
  if (typeof secret !== 'string' || secret.length < 32) throw new EngineUnavailableError('ยังไม่ได้ตั้งค่า ANDAO_READING_SECRET');
  return createHash('sha256').update(`andao-written-reading:${secret}`).digest();
}

export function sealWritten(data, secret) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', storeKey(secret), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
}

export function openWritten(text, secret) {
  const raw = Buffer.from(text, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', storeKey(secret), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8'));
}

export function storeConfigured(env = process.env) {
  return Boolean(env.ANDAO_LOCAL_STORE || env.BLOB_READ_WRITE_TOKEN || env.BLOB_STORE_ID);
}

// For trying the app on your own computer: saves readings as files in a folder.
export function localFileBackend(dir) {
  return {
    async get(path) {
      const { readFile } = await import('node:fs/promises');
      const { join } = await import('node:path');
      try { return await readFile(join(dir, path), 'utf8'); } catch (error) { if (error.code === 'ENOENT') return null; throw error; }
    },
    async put(path, text) {
      const { mkdir, writeFile } = await import('node:fs/promises');
      const { dirname, join } = await import('node:path');
      const file = join(dir, path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, text, { flag: 'wx' });
    },
  };
}

function defaultBackend(env) {
  return env.ANDAO_LOCAL_STORE ? localFileBackend(env.ANDAO_LOCAL_STORE) : vercelBlobBackend();
}

function pathFor(readingId) {
  if (!/^[0-9a-f-]{36}$/.test(readingId)) throw new EngineUnavailableError('รหัสคำอ่านไม่ถูกต้อง');
  return `readings/${readingId}.bin`;
}

// Backend: { get(path) -> string|null, put(path, text) -> void (throws if it exists) }
export function vercelBlobBackend() {
  return {
    async get(path) {
      const { get } = await import('@vercel/blob');
      const result = await get(path, { access: 'private', useCache: false });
      if (!result) return null;
      return await new Response(result.stream).text();
    },
    async put(path, text) {
      const { put } = await import('@vercel/blob');
      await put(path, text, { access: 'private', addRandomSuffix: false, allowOverwrite: false, contentType: 'application/octet-stream' });
    },
  };
}

export async function loadWritten(readingId, { env = process.env, backend = defaultBackend(env) } = {}) {
  let text;
  try {
    text = await backend.get(pathFor(readingId));
  } catch (error) {
    if (/not found/i.test(error?.message || '')) return null;
    throw error;
  }
  return text ? openWritten(text, env.ANDAO_READING_SECRET) : null;
}

// Returns what is stored after the call: ours, or the copy another request saved first.
export async function saveWritten(readingId, data, { env = process.env, backend = defaultBackend(env) } = {}) {
  try {
    await backend.put(pathFor(readingId), sealWritten(data, env.ANDAO_READING_SECRET));
    return data;
  } catch (error) {
    const existing = await loadWritten(readingId, { env, backend }).catch(() => null);
    if (existing) return existing;
    throw error;
  }
}
