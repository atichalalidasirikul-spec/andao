import { json, readStatus } from '../server/vercel-api.mjs';

export async function GET() {
  return json(200, await readStatus());
}
