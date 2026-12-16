import { runEngine } from '../server/vercel-api.mjs';
import { writeFullReading } from '../server/reading/service.mjs';

export function POST(request) {
  return runEngine(request, (input) => writeFullReading(input));
}
