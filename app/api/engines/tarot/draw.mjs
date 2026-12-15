import { runEngine } from '../../../server/vercel-api.mjs';
import { drawTarot } from '../../../server/engines/tarot.mjs';

export function POST(request) {
  return runEngine(request, drawTarot);
}
