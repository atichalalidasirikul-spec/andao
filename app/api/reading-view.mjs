import { runEngine } from '../server/vercel-api.mjs';
import { viewReading } from '../server/reading/service.mjs';

export function POST(request) {
  return runEngine(request, (input) => viewReading(input));
}
