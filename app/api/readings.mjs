import { runEngine } from '../server/vercel-api.mjs';
import { createReading } from '../server/reading/service.mjs';

// Free invite-only beta: creates one natal overview reading and returns its private link.
export function POST(request) {
  return runEngine(request, (input) => createReading(input));
}
