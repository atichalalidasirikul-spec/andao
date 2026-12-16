import test from 'node:test';
import assert from 'node:assert/strict';
import { thaiBirthDay, thaiExtras, thaiYearAnimal } from '../server/reading/thai-extras.mjs';

test('Sean: Saturday, purple, number 7, year of the rabbit, BE 2518', () => {
  const extras = thaiExtras({ birthDate: '1975-08-16', birthTime: '19:03' });
  assert.equal(extras.birthWeekday, 'วันเสาร์');
  assert.equal(extras.weekdayColour, 'ม่วง');
  assert.equal(extras.weekdayNumber, 7);
  assert.equal(extras.yearAnimal, 'เถาะ');
  assert.equal(extras.birthYearBE, 2518);
});

test('Thai day turns at sunrise and Wednesday night is Rahu', () => {
  assert.equal(thaiBirthDay('2024-01-03', '20:00').key, 'wednesday_night');
  assert.equal(thaiBirthDay('2024-01-03', '12:00').key, 'wednesday');
  assert.equal(thaiBirthDay('2024-01-04', '04:30').key, 'wednesday');
  assert.equal(thaiBirthDay('2024-01-04', null).key, 'thursday');
});

test('year animal before early February belongs to the previous year', () => {
  assert.equal(thaiYearAnimal('2024-01-20').animal, 'เถาะ');
  assert.equal(thaiYearAnimal('2024-03-01').animal, 'มะโรง');
});
