import test from 'node:test';
import assert from 'node:assert/strict';
import { drawTarot, drawTarotFromSeed } from '../server/engines/tarot.mjs';
import { EngineInputError } from '../server/engines/common.mjs';
import { createReading, viewReading } from '../server/reading/service.mjs';
import { checkInvite, AccessDeniedError } from '../server/reading/access.mjs';
import { openReading, sealReading } from '../server/reading/token.mjs';
import { BIRTH_PLACES } from '../public/places.mjs';
import { POST as readingApi } from '../api/readings.mjs';
import { POST as viewApi } from '../api/reading-view.mjs';
import { readStatus } from '../server/vercel-api.mjs';

const ENV = { ANDAO_INVITE_CODES: 'ANDAO-ALPHA, andao-beta', ANDAO_READING_SECRET: 'test-secret-that-is-long-enough-1234567890' };
const BASE = { inviteCode: 'andao-alpha', consent: true, focus: 'career', birthDate: '1990-06-15', birthTime: '14:30', birthTimeAccuracy: 'exact', placeId: 'bangkok' };
const SEED = 'a'.repeat(64);

test('Tarot draws upright cards only by default (approved beta scope)', () => {
  for (let i = 0; i < 40; i += 1) {
    const draw = drawTarot({ focus: 'general' });
    assert.equal(draw.orientationMode, 'upright_only');
    assert.ok(draw.cards.every((card) => card.orientation === 'upright'));
  }
});

test('reversed cards stay available only when asked for explicitly', () => {
  const seen = new Set();
  for (let i = 0; i < 40; i += 1) drawTarot({ orientationMode: 'upright_and_reversed' }).cards.forEach((card) => seen.add(card.orientation));
  assert.ok(seen.has('reversed'));
  assert.throws(() => drawTarot({ orientationMode: 'sideways' }), EngineInputError);
});

test('a Tarot draw is reproducible from its seed', () => {
  const a = drawTarotFromSeed({ focus: 'love', seed: SEED });
  const b = drawTarotFromSeed({ focus: 'love', seed: SEED });
  assert.deepEqual(a.cards, b.cards);
  assert.equal(new Set(a.cards.map((c) => c.cardId)).size, 3);
});

test('upright-only keeps the same cards as the original shuffle for a seed', () => {
  const upright = drawTarotFromSeed({ seed: SEED, orientationMode: 'upright_only' });
  const mixed = drawTarotFromSeed({ seed: SEED, orientationMode: 'upright_and_reversed' });
  assert.deepEqual(upright.cards.map((c) => c.cardId), mixed.cards.map((c) => c.cardId));
});

test('invite codes are checked case-insensitively and reject unknown codes', () => {
  assert.equal(checkInvite('ANDAO-BETA', ENV), true);
  assert.throws(() => checkInvite('nope', ENV), AccessDeniedError);
  assert.throws(() => checkInvite('', ENV), AccessDeniedError);
  assert.throws(() => checkInvite('ANDAO-ALPHA', {}), (error) => error.statusCode === 503);
});

test('a reading needs consent and a valid focus', async () => {
  await assert.rejects(createReading({ ...BASE, consent: false }, ENV), /ยินยอม/);
  await assert.rejects(createReading({ ...BASE, focus: 'lottery' }, ENV), EngineInputError);
  await assert.rejects(createReading({ ...BASE, placeId: 'atlantis' }, ENV), EngineInputError);
});

test('a reading link reopens the same reading and carries no readable birth data', async () => {
  const created = await createReading({ ...BASE, name: 'มินนี่' }, ENV);
  assert.match(created.path, /^\/reading\.html#r=r1\./);
  assert.ok(!created.token.includes('1990'));
  assert.deepEqual(created.reading.sections.map((s) => s.id), ['intro', 'western', 'thai', 'tarot', 'synthesis']);
  const thai = created.reading.sections.find((s) => s.id === 'thai');
  assert.equal(thai.provisional, true);
  assert.equal(created.reading.facts.tarot.orientationMode, 'upright_only');
  assert.equal(created.reading.facts.western.sun[0], 'Gemini');
  assert.equal(created.reading.facts.western.ascendant, 'Libra');
  const opened = await viewReading({ token: created.token }, ENV);
  assert.deepEqual(opened.reading.sections, created.reading.sections);
});

test('the reading carries what the app screen shows: summary tiles and named upright cards', async () => {
  const { reading } = await createReading(BASE, ENV);
  assert.deepEqual(reading.facts.highlights.map((h) => h.id), ['sun', 'moon', 'ascendant']);
  assert.equal(reading.facts.highlights[0].value, 'ราศีเมถุน');
  assert.equal(reading.facts.highlights[2].value, 'ราศีตุลย์');
  assert.equal(reading.facts.tarot.cards.length, 3);
  for (const card of reading.facts.tarot.cards) {
    assert.ok(card.nameTh && card.name && card.positionLabel);
    assert.equal(card.orientation, 'upright');
  }
  const unknown = await createReading({ ...BASE, birthTime: undefined, birthTimeAccuracy: 'unknown' }, ENV);
  assert.ok(!unknown.reading.facts.highlights.some((h) => h.id === 'ascendant'));
});

test('the reading text makes no forecast and states its limits', async () => {
  const { reading } = await createReading(BASE, ENV);
  const text = reading.sections.flatMap((s) => s.paragraphs).join(' ');
  assert.match(text, /ไม่ใช่การรับประกันเหตุการณ์/);
  assert.doesNotMatch(text, /(?<!ปิ)ดวงจร|ปีหน้า|transit/i);
});

test('unknown birth time leaves out the ascendant and says why', async () => {
  const { reading } = await createReading({ ...BASE, birthTime: undefined, birthTimeAccuracy: 'unknown' }, ENV);
  assert.equal(reading.facts.western.ascendant, null);
  assert.equal(reading.facts.thai.lagna, null);
  assert.match(reading.sections[0].paragraphs.join(' '), /ไม่ทราบเวลาเกิด/);
});

test('custom coordinates and time zone are accepted for places outside the list', async () => {
  const { reading } = await createReading({ ...BASE, placeId: 'other', latitude: 51.5074, longitude: -0.1278, timeZone: 'Europe/London' }, ENV);
  assert.equal(reading.facts.western.sun[0], 'Gemini');
});

test('tampered, foreign and expired links are refused', () => {
  const token = sealReading({ v: 1, expiresAt: '2099-01-01T00:00:00Z' }, ENV.ANDAO_READING_SECRET);
  const flipped = token.slice(0, -2) + (token.at(-2) === 'A' ? 'B' : 'A') + token.at(-1);
  assert.throws(() => openReading(flipped, ENV.ANDAO_READING_SECRET), EngineInputError);
  assert.throws(() => openReading(token, 'another-secret-that-is-long-enough-000000'), EngineInputError);
  const old = sealReading({ v: 1, expiresAt: '2020-01-01T00:00:00Z' }, ENV.ANDAO_READING_SECRET);
  assert.throws(() => openReading(old, ENV.ANDAO_READING_SECRET), (error) => error.statusCode === 410);
  assert.throws(() => sealReading({}, 'short'), (error) => error.statusCode === 503);
});

test('the reading API runs end to end through the Vercel handlers', async () => {
  Object.assign(process.env, ENV);
  try {
    const post = (handler, body) => handler(new Request('https://andao.test/api', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }));
    const denied = await post(readingApi, { ...BASE, inviteCode: 'wrong' });
    assert.equal(denied.status, 403);
    const created = await post(readingApi, BASE);
    assert.equal(created.status, 200);
    const { token } = await created.json();
    const viewed = await post(viewApi, { token });
    assert.equal(viewed.status, 200);
    assert.equal((await viewed.json()).reading.focus, 'career');
    const status = await readStatus();
    assert.equal(status.beta.state, 'ready');
    assert.equal(status.beta.payments, 'not_offered_in_beta');
  } finally {
    delete process.env.ANDAO_INVITE_CODES;
    delete process.env.ANDAO_READING_SECRET;
  }
});

test('every birth place has valid coordinates and a unique id', () => {
  assert.equal(new Set(BIRTH_PLACES.map((p) => p.id)).size, BIRTH_PLACES.length);
  for (const p of BIRTH_PLACES) {
    assert.ok(p.latitude > 5 && p.latitude < 21 && p.longitude > 97 && p.longitude < 106, p.id);
  }
});

test('"ปิดวงจร" in The World card is not mistaken for a forecast word', () => {
  assert.doesNotMatch('การปิดวงจรอย่างสมบูรณ์', /(?<!ปิ)ดวงจร|ปีหน้า|transit/i);
});

test('readers pick their own three cards from the face-down deck', async () => {
  const a = drawTarotFromSeed({ seed: SEED, picks: [5, 40, 77] });
  const top = drawTarotFromSeed({ seed: SEED });
  assert.notDeepEqual(a.cards.map((c) => c.cardId), top.cards.map((c) => c.cardId));
  assert.deepEqual(drawTarotFromSeed({ seed: SEED, picks: [5, 40, 77] }).cards, a.cards);
  assert.throws(() => drawTarotFromSeed({ seed: SEED, picks: [1, 1, 2] }), EngineInputError);
  assert.throws(() => drawTarotFromSeed({ seed: SEED, picks: [1, 2, 78] }), EngineInputError);
  const { token } = await createReading({ ...BASE, tarotPicks: [5, 40, 77] }, ENV);
  const sealed = openReading(token, ENV.ANDAO_READING_SECRET);
  assert.deepEqual(sealed.tarotPicks, [5, 40, 77]);
  const expected = drawTarotFromSeed({ seed: sealed.tarotSeed, picks: [5, 40, 77] });
  const view = await viewReading({ token }, ENV);
  assert.deepEqual(view.reading.facts.tarot.cards.map((c) => c.cardId), expected.cards.map((c) => c.cardId));
});
