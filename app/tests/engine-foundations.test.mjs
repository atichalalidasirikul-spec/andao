import test from 'node:test';
import assert from 'node:assert/strict';
import { drawTarot, TAROT_DECK } from '../server/engines/tarot.mjs';
import { EngineInputError, localWallTimeToUtc, normalizeDegrees, zodiacPosition } from '../server/engines/common.mjs';
import { calculateWesternAspects, WESTERN_ASPECT_PROFILES } from '../server/engines/western.mjs';
import { GET as health } from '../api/health.mjs';
import { POST as tarotApi } from '../api/engines/tarot/draw.mjs';
import { POST as westernApi } from '../api/engines/western/chart.mjs';
import { POST as thaiApi } from '../api/engines/thai/chart.mjs';
import { POST as readingApi } from '../api/readings.mjs';

test('the versioned Tarot catalog contains 78 unique cards', () => {
  assert.equal(TAROT_DECK.length, 78);
  assert.equal(new Set(TAROT_DECK.map((card) => card.id)).size, 78);
});

test('a Tarot reading draws three unique cards with positions, orientation, and audit data', () => {
  const result = drawTarot({ focus: 'love' });
  assert.equal(result.status, 'DRAWN');
  assert.equal(result.cards.length, 3);
  assert.equal(new Set(result.cards.map((card) => card.cardId)).size, 3);
  assert.deepEqual(result.cards.map((card) => card.position), ['past', 'present', 'next_step']);
  assert.ok(result.cards.every((card) => ['upright', 'reversed'].includes(card.orientation)));
  assert.match(result.audit.seed, /^[a-f0-9]{64}$/);
  assert.equal(result.audit.deckCardCount, 78);
});

test('Tarot rejects unsupported focus values', () => {
  assert.throws(() => drawTarot({ focus: 'fortune' }), EngineInputError);
});

test('Vercel health and Tarot function handlers respond through the web Request API', async () => {
  const healthResponse = health();
  assert.equal(healthResponse.status, 200);
  assert.deepEqual(await healthResponse.json(), { ok: true });

  const tarotResponse = await tarotApi(new Request('https://nava.test/api/engines/tarot/draw', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ focus: 'career' }),
  }));
  assert.equal(tarotResponse.status, 200);
  const tarotResult = await tarotResponse.json();
  assert.equal(tarotResult.status, 'DRAWN');
  assert.equal(tarotResult.cards.length, 3);
});

test('Vercel reading function keeps invalid requests closed and valid requests gated', async () => {
  const invalid = await readingApi(new Request('https://nava.test/api/readings', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ focus: 'fortune' }),
  }));
  assert.equal(invalid.status, 400);

  const valid = await readingApi(new Request('https://nava.test/api/readings', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ focus: 'love' }),
  }));
  assert.equal(valid.status, 503);
  assert.ok((await valid.json()).blockers.includes('thai_methodology_provisional'));
});

test('Vercel chart functions load and validate malformed birth inputs', async () => {
  const request = () => new Request('https://nava.test/api/chart', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ birthDate: 'not-a-date' }),
  });
  const western = await westernApi(request());
  const thai = await thaiApi(request());
  assert.equal(western.status, 400);
  assert.equal(thai.status, 400);
});

test('zodiac longitudes normalize at 0 and negative boundaries', () => {
  assert.equal(normalizeDegrees(-30), 330);
  assert.equal(zodiacPosition(360).sign, 'Aries');
  assert.equal(zodiacPosition(-30).degreeInSign, 0);
});

test('the Astro-Seek compatibility aspect profile applies wider luminary orbs and minor aspects', () => {
  const profile = WESTERN_ASPECT_PROFILES.ASTRO_SEEK_NATAL_ORBS_V1;
  const aspects = calculateWesternAspects([
    { body: 'Sun', longitude: 0 },
    { body: 'Mars', longitude: 99 },
    { body: 'Mercury', longitude: 180 },
    { body: 'Venus', longitude: 210 },
  ], profile);
  assert.ok(aspects.some((aspect) => aspect.bodyA === 'Sun' && aspect.bodyB === 'Mars' && aspect.aspect === 'square' && aspect.orbLimit === 10));
  assert.ok(aspects.some((aspect) => aspect.bodyA === 'Mercury' && aspect.bodyB === 'Venus' && aspect.aspect === 'semisextile' && aspect.orbLimit === 2.5));
});

test('the original provisional major-aspect profile remains separately selectable', () => {
  const profile = WESTERN_ASPECT_PROFILES.WESTERN_MAJOR_ASPECTS_V1;
  const aspects = calculateWesternAspects([
    { body: 'Sun', longitude: 0 },
    { body: 'Mars', longitude: 97 },
  ], profile);
  assert.equal(aspects.length, 0);
  assert.equal(profile.validationStatus, 'PROVISIONAL');
});

test('IANA time-zone conversion preserves local birth time', () => {
  const utc = localWallTimeToUtc('1990-04-15', '10:30', 'Asia/Bangkok');
  assert.equal(new Date(utc).toISOString(), '1990-04-15T03:30:00.000Z');
});

test('ambiguous daylight-saving birth times require explicit disambiguation', () => {
  assert.throws(() => localWallTimeToUtc('2024-11-03', '01:30', 'America/New_York'), EngineInputError);
  const earlier = localWallTimeToUtc('2024-11-03', '01:30', 'America/New_York', 'earlier');
  const later = localWallTimeToUtc('2024-11-03', '01:30', 'America/New_York', 'later');
  assert.equal(later - earlier, 60 * 60 * 1000);
});

test('nonexistent daylight-saving birth times are rejected', () => {
  assert.throws(() => localWallTimeToUtc('2024-03-10', '02:30', 'America/New_York'), EngineInputError);
});

test('Thai chart calculates with Swiss sidereal flags (Swiss adds SEFLG_NONUT)', async () => {
  const { calculateThaiChart } = await import('../server/engines/thai.mjs');
  const chart = await calculateThaiChart({ birthDate: '1990-06-15', birthTime: '14:30', timeZone: 'Asia/Bangkok', latitude: 13.7563, longitude: 100.5018, nodeModel: 'mean' });
  assert.equal(chart.status, 'PROVISIONAL_CALCULATED');
  const sun = chart.positions.find((p) => p.body === 'Sun');
  assert.ok(Math.abs(sun.longitude - 60.2232) < 0.001);
  const unknown = await calculateThaiChart({ birthDate: '1990-06-15', birthTimeAccuracy: 'unknown', timeZone: 'Asia/Bangkok', latitude: 13.7563, longitude: 100.5018 });
  assert.equal(unknown.status, 'PROVISIONAL_PARTIAL_TIME_UNKNOWN');
});
