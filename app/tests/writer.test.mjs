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
  assert.ok(JSON.stringify(f).length < 12000, 'fact sheet stays small');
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
