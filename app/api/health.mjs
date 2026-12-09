import { json } from '../server/vercel-api.mjs';

export function GET() {
  return json(200, { ok: true });
}
