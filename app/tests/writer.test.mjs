import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateWesternChart } from '../server/engines/western.mjs';
import { calculateThaiChart } from '../server/engines/thai.mjs';
import { calculateYearTransits } from '../server/engines/transits.mjs';
import { drawTarotFromSeed } from '../server/engines/tarot.mjs';
import { thaiExtras } from '../server/reading/thai-extras.mjs';
import { buildReadingFacts, SECTION_IDS, writeReading } from '../server/reading/writer.mjs';

const input = { birthDate: '1975-08-16', birthTime: '19:03', timeZone: 'Asia/Bangkok', birthTimeAccuracy: 'exact', latitude: 13.7563, longitude: 100.5018 };

async function facts() {
  const western = await calculateWesternChart(input);
  const thai = await calculateThaiChart(input);
  const transits = await calculateYearTransits({ western, year: 2027 });
  const tarot = drawTarotFromSeed({ focus: 'general', seed: 'a'.repeat(64), drawId: 'x', drawnAt: '2026-12-16T00:00:00Z' });
  return buildReadingFacts({ name: 'ฌอน', focusLabel: tarot.focusLabel, year: 2027, ageThatYear: 52, western, thai, tarot, transits, extras: thaiExtras(input) });
}

function fakeClient(payload, stop = 'end_turn') {
  const calls = [];
  return {
    calls,
    beta: { messages: { stream(params) { calls.push(params); return { finalMessage: async () => ({ model: params.model, stop_reason: stop, content: [{ type: 'text', text: JSON.stringify(payload) }], usage: { input_tokens: 1, output_tokens: 2 } }) }; } } },
  };
}

const goodSections = SECTION_IDS.map((id) => ({ id, title: id, paragraphs: ['ข้อความ'], bullets: id === 'months' ? Array.from({ length: 12 }, (_, i) => `เดือน ${i + 1}: ดี`) : [] }));

test('facts carry Thai labels, transits by month, Thai traditions and the cards', async () => {
  const f = await facts();
  assert.equal(f.natalWestern.ascendant, 'มีน');
  assert.equal(f.natalWestern.planets[0].sign, 'สิงห์');
  assert.equal(f.yearAhead.yearBE, 2570);
  assert.equal(f.yearAhead.byMonth.length, 12);
  assert.ok(f.yearAhead.byMonth[1].events.some((e) => e.startsWith('ดาวพฤหัสบดี กุมกัน') && e.includes('ดวงอาทิตย์เดิม')));
  assert.equal(f.thaiTraditions.weekdayColour, 'ม่วง');
  assert.equal(f.tarot.length, 3);
  assert.ok(JSON.stringify(f).length < 16000, 'fact sheet stays small');
});

test('writeReading sends the facts and returns the nine sections', async () => {
  const client = fakeClient({ sections: goodSections });
  const out = await writeReading(await facts(), { env: {}, client });
  assert.deepEqual(out.sections.map((s) => s.id), SECTION_IDS);
  assert.equal(client.calls[0].model, 'claude-opus-5-5');
  assert.equal(client.calls[0].output_config.format.type, 'json_schema');
  assert.ok(client.calls[0].messages[0].content.includes('มีน'));
});

test('writeReading rejects a reading missing months or sections, and refusals', async () => {
  const short = goodSections.map((s) => (s.id === 'months' ? { ...s, bullets: ['x'] } : s));
  await assert.rejects(() => writeReading({}, { env: {}, client: fakeClient({ sections: short }) }), { statusCode: 503 });
  await assert.rejects(() => writeReading({}, { env: {}, client: fakeClient({ sections: goodSections.slice(1) }) }), { statusCode: 503 });
  await assert.rejects(() => writeReading({}, { env: {}, client: fakeClient({ sections: goodSections }, 'refusal') }), { statusCode: 503 });
  await assert.rejects(() => writeReading({}, { env: {} }), { statusCode: 503 });
});

import { createReading, viewReading, writeFullReading, yearAheadFor } from '../server/reading/service.mjs';

function memoryBackend() {
  const files = new Map();
  return {
    files,
    async get(path) { return files.get(path) ?? null; },
    async put(path, text) { if (files.has(path)) throw new Error('exists'); files.set(path, text); },
  };
}

const ENV = { ANDAO_INVITE_CODES: 'ANDAO-ALPHA', ANDAO_READING_SECRET: 'test-secret-that-is-long-enough-1234567890', ANTHROPIC_API_KEY: 'x', BLOB_STORE_ID: 'store' };

test('readings made in Nov or Dec look ahead to next year', () => {
  assert.equal(yearAheadFor('2026-12-16T00:00:00Z'), 2027);
  assert.equal(yearAheadFor('2027-03-01T00:00:00Z'), 2027);
});

test('a full reading is written once, saved encrypted, and shown on reopen', async () => {
  const { token, writer } = await createReading({ inviteCode: 'ANDAO-ALPHA', consent: true, birthDate: '1975-08-16', birthTime: '19:03', birthTimeAccuracy: 'exact', placeId: 'bangkok' }, ENV, new Date('2026-12-16T10:00:00Z'));
  assert.equal(writer, 'available');
  const backend = memoryBackend();
  const client = fakeClient({ sections: goodSections });
  const first = await writeFullReading({ token }, ENV, { backend, client });
  assert.equal(first.written.yearBE, 2570);
  assert.equal(backend.files.size, 1);
  assert.ok(![...backend.files.values()][0].includes('ข้อความ'), 'stored text is encrypted');
  const again = await writeFullReading({ token }, ENV, { backend, client });
  assert.equal(client.calls.length, 1, 'second call reuses the saved reading');
  assert.deepEqual(again.written.sections, first.written.sections);
  const view = await viewReading({ token }, ENV, { backend });
  assert.equal(view.writer, 'ready');
  assert.equal(view.written.sections.length, SECTION_IDS.length);
  assert.ok(!('charts' in view.reading));
});

test('without the key or store the page keeps the current reading', async () => {
  const env = { ANDAO_INVITE_CODES: 'ANDAO-ALPHA', ANDAO_READING_SECRET: ENV.ANDAO_READING_SECRET };
  const { token, writer } = await createReading({ inviteCode: 'ANDAO-ALPHA', consent: true, birthDate: '1975-08-16', birthTime: '19:03', birthTimeAccuracy: 'exact', placeId: 'bangkok' }, env);
  assert.equal(writer, 'not_configured');
  const view = await viewReading({ token }, env);
  assert.equal(view.written, null);
  await assert.rejects(() => writeFullReading({ token }, env), { statusCode: 503 });
});

import { localFileBackend } from '../server/reading/store.mjs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as joinPath } from 'node:path';

test('the local file store saves once and reads back', async () => {
  const backend = localFileBackend(mkdtempSync(joinPath(tmpdir(), 'andao-')));
  await backend.put('readings/x.bin', 'abc');
  assert.equal(await backend.get('readings/x.bin'), 'abc');
  assert.equal(await backend.get('readings/missing.bin'), null);
  await assert.rejects(() => backend.put('readings/x.bin', 'def'));
});

import { buildThaiFacts } from '../server/reading/thai-reading.mjs';
import { calculateThaiChart as thaiChart } from '../server/engines/thai.mjs';

test('Thai facts: Aquarius lagna, Saturn as lord in the 6th (อริ), Moon in fall (นิจ)', async () => {
  const thai = await thaiChart({ ...input, latitude: 8.4304, longitude: 99.9631 });
  const f = buildThaiFacts(thai);
  assert.equal(f.lagna, 'กุมภ์');
  assert.equal(f.lagnaLord.planet, 'เสาร์');
  assert.equal(f.lagnaLord.houseName, 'อริ');
  assert.equal(f.planets.find((p) => p.planet === 'จันทร์').dignity, 'นิจ');
  assert.equal(f.houses.length, 12);
  assert.equal(f.houses[0].name, 'ตนุ');
});
