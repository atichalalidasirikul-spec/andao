// Run AnDao on your own computer with the full Claude reading:
//   ANTHROPIC_API_KEY=... pnpm local
// Then open http://localhost:3000/?invite=ANDAO-LOCAL#start
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(process.cwd(), '.local');
mkdirSync(dir, { recursive: true });
const secretFile = join(dir, 'reading-secret');
if (!existsSync(secretFile)) writeFileSync(secretFile, randomBytes(32).toString('hex'), { mode: 0o600 });

process.env.ANDAO_INVITE_CODES ||= 'ANDAO-LOCAL';
process.env.ANDAO_READING_SECRET ||= readFileSync(secretFile, 'utf8').trim();
process.env.ANDAO_LOCAL_STORE ||= join(dir, 'readings');
if (!process.env.ANTHROPIC_API_KEY) {
  console.warn('ANTHROPIC_API_KEY is not set: you will see the short overview only, not the full Claude reading.');
}
const port = process.env.PORT || 3000;
console.log(`Open http://localhost:${port}/?invite=${process.env.ANDAO_INVITE_CODES.split(',')[0].trim()}#start`);
await import('../server/server.mjs');
