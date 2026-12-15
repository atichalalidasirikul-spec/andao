import { runEngine } from '../../../server/vercel-api.mjs';
import { calculateThaiChart } from '../../../server/engines/thai.mjs';

export function POST(request) {
  return runEngine(request, calculateThaiChart);
}
