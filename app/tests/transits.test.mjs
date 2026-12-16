import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateWesternChart } from '../server/engines/western.mjs';
import { calculateYearTransits } from '../server/engines/transits.mjs';

const birth = { birthDate: '1975-08-16', birthTime: '19:03', timeZone: 'Asia/Bangkok', birthTimeAccuracy: 'exact', latitude: 13.7563, longitude: 100.5018 };

test('year transits find Jupiter over the natal Sun and the 2027 retrogrades', async () => {
  const western = await calculateWesternChart(birth);
  const result = await calculateYearTransits({ western, year: 2027 });
  const jupiterSun = result.aspects.filter((a) => a.transiting === 'Jupiter' && a.aspect === 'conjunction' && a.natalPoint === 'Sun');
  assert.deepEqual(jupiterSun.map((a) => a.exactDate.slice(0, 7)), ['2027-02', '2027-06']);
  const mercury = result.retrogrades.filter((r) => r.body === 'Mercury').map((r) => r.from.slice(0, 7));
  assert.deepEqual(mercury, ['2027-02', '2027-06', '2027-10']);
  assert.deepEqual(result.ingresses.find((i) => i.body === 'Jupiter').signs.map((s) => s.sign), ['Leo', 'Virgo']);
  assert.deepEqual(result.houses.find((h) => h.body === 'Saturn').houses.map((h) => h.house), [2]);
  assert.equal(result.months.length, 12);
  assert.ok(result.months.every((m) => m.tone >= -3 && m.tone <= 3));
  assert.ok(result.months[0].tone > 0, 'January 2027: Jupiter reaches the natal Sun');
  assert.ok(result.months[1].aspects.some((a) => a.transiting === 'Jupiter' && a.natalPoint === 'Sun'));
});

test('year transits work without a birth time (no houses or angles)', async () => {
  const western = await calculateWesternChart({ ...birth, birthTime: undefined, birthTimeAccuracy: 'unknown' });
  const result = await calculateYearTransits({ western, year: 2027 });
  assert.ok(!result.natalPoints.includes('Moon'));
  assert.ok(!result.natalPoints.includes('Ascendant'));
  assert.deepEqual(result.houses, []);
  assert.ok(result.aspects.some((a) => a.transiting === 'Jupiter' && a.natalPoint === 'Sun'));
});
