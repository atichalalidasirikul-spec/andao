import { runEngine } from '../../../server/vercel-api.mjs';
import { calculateWesternChart } from '../../../server/engines/western.mjs';

export function POST(request) {
  return runEngine(request, calculateWesternChart);
}
