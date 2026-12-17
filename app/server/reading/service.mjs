import { randomBytes, randomUUID } from 'node:crypto';
import { EngineInputError, EngineUnavailableError, parseBirthInput, validateCoordinates } from '../engines/common.mjs';
import { calculateWesternChart } from '../engines/western.mjs';
import { calculateThaiChart } from '../engines/thai.mjs';
import { drawTarotFromSeed, TAROT_DEFAULT_ORIENTATION_MODE, validatePicks } from '../engines/tarot.mjs';
import { findBirthPlace } from '../../public/places.mjs';
import { checkInvite } from './access.mjs';
import { openReading, sealReading } from './token.mjs';
import { buildOverview } from './overview.mjs';
import { calculateYearTransits } from '../engines/transits.mjs';
import { thaiExtras } from './thai-extras.mjs';
import { buildReadingFacts, writeReading, writerConfigured } from './writer.mjs';
import { loadWritten, saveWritten, storeConfigured } from './store.mjs';

export const READING_PRODUCT = 'BETA_NATAL_OVERVIEW_V1';
export const CONSENT_VERSION = 'BETA_CONSENT_TH_2026_12_16';
const FOCI = ['general', 'love', 'career', 'finance'];
const LINK_LIFETIME_DAYS = 90;

function cleanName(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') throw new EngineInputError('ชื่อเล่นไม่ถูกต้อง');
  const name = value.replace(/[\u0000-\u001f<>]/g, '').trim();
  if (name.length > 40) throw new EngineInputError('ชื่อเล่นยาวได้ไม่เกิน 40 ตัวอักษร');
  return name || null;
}

function resolvePlace(input) {
  if (input.placeId && input.placeId !== 'other') {
    const place = findBirthPlace(input.placeId);
    if (!place) throw new EngineInputError('ไม่รู้จักสถานที่เกิดนี้');
    return { label: place.th, latitude: place.latitude, longitude: place.longitude, timeZone: place.timeZone };
  }
  const { latitude, longitude } = validateCoordinates(input);
  return { label: null, latitude, longitude, timeZone: input.timeZone };
}

// Builds the full reading from what the link carries. Same input, same reading.
export async function composeReading(payload) {
  const chartInput = {
    birthDate: payload.birthDate,
    birthTime: payload.birthTime || undefined,
    birthTimeAccuracy: payload.birthTimeAccuracy,
    timeZone: payload.timeZone,
    latitude: payload.latitude,
    longitude: payload.longitude,
  };
  const [western, thai] = await Promise.all([calculateWesternChart(chartInput), calculateThaiChart(chartInput)]);
  const tarot = drawTarotFromSeed({ focus: payload.focus, orientationMode: payload.tarotOrientationMode, seed: payload.tarotSeed, drawId: payload.readingId, drawnAt: payload.createdAt, picks: payload.tarotPicks || undefined });
  const overview = buildOverview({ name: payload.name, focus: payload.focus, place: payload.placeLabel, western, thai, tarot });
  return {
    charts: { western, thai, tarot },
    product: READING_PRODUCT,
    readingId: payload.readingId,
    createdAt: payload.createdAt,
    expiresAt: payload.expiresAt,
    focus: payload.focus,
    focusLabel: tarot.focusLabel,
    name: payload.name,
    ...overview,
    provenance: {
      western: { engine: western.provenance.engine, version: western.provenance.version, zodiac: 'tropical', houseSystem: western.provenance.houseSystem, aspectProfile: western.provenance.aspectProfileSelected?.id },
      thai: { methodology: thai.provenance.version, validationStatus: thai.provenance.validationStatus, ayanamsha: thai.provenance.ayanamsha },
      tarot: { deckVersion: tarot.deckVersion, spread: tarot.spread, orientationMode: tarot.orientationMode, algorithm: tarot.audit.algorithm },
    },
  };
}

export async function createReading(input, env = process.env, now = new Date()) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new EngineInputError('ข้อมูลคำขอไม่ถูกต้อง');
  checkInvite(input.inviteCode, env);
  if (input.consent !== true) throw new EngineInputError('กรุณายินยอมให้ใช้ข้อมูลวันเกิดเพื่อจัดทำคำอ่านก่อนดำเนินการต่อ');
  const focus = input.focus || 'general';
  if (!FOCI.includes(focus)) throw new EngineInputError('กรุณาเลือกหัวข้อที่ต้องการอ่าน');
  const place = resolvePlace(input);
  const birth = parseBirthInput({ ...input, timeZone: place.timeZone });

  const payload = {
    v: 1,
    readingId: randomUUID(),
    name: cleanName(input.name),
    focus,
    birthDate: birth.birthDate,
    birthTime: birth.birthTime,
    birthTimeAccuracy: birth.birthTimeAccuracy,
    timeZone: place.timeZone,
    latitude: place.latitude,
    longitude: place.longitude,
    placeLabel: place.label,
    tarotSeed: randomBytes(32).toString('hex'),
    tarotOrientationMode: TAROT_DEFAULT_ORIENTATION_MODE,
    tarotPicks: validatePicks(input.tarotPicks),
    consentVersion: CONSENT_VERSION,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + LINK_LIFETIME_DAYS * 86400000).toISOString(),
  };
  const reading = await composeReading(payload); // fails before a link is issued if the charts cannot be made
  const token = sealReading(payload, env.ANDAO_READING_SECRET);
  return { token, path: `/reading.html#r=${token}`, reading: publicReading(reading), writer: writerState(env) };
}

function publicReading(composed) {
  const { charts, ...reading } = composed;
  return reading;
}

// Readings made in November or December look ahead to the next year.
export function yearAheadFor(createdAt) {
  const created = new Date(createdAt);
  return created.getUTCMonth() >= 10 ? created.getUTCFullYear() + 1 : created.getUTCFullYear();
}

export function writerState(env = process.env) {
  return writerConfigured(env) && storeConfigured(env) ? 'available' : 'not_configured';
}

export async function viewReading(input, env = process.env, deps = {}) {
  const payload = openReading(input?.token, env.ANDAO_READING_SECRET);
  const reading = publicReading(await composeReading(payload));
  let written = null;
  if (storeConfigured(env)) written = await loadWritten(payload.readingId, { env, ...deps }).catch(() => null);
  return { reading, written, writer: written ? 'ready' : writerState(env) };
}

// Writes the full Claude reading once per link and keeps it.
export async function writeFullReading(input, env = process.env, deps = {}) {
  const payload = openReading(input?.token, env.ANDAO_READING_SECRET);
  if (writerState(env) !== 'available' && !deps.client) {
    throw new EngineUnavailableError('ระบบเขียนคำอ่านฉบับเต็มยังไม่เปิดใช้งาน');
  }
  const existing = await loadWritten(payload.readingId, { env, ...deps });
  if (existing) return { written: existing, writer: 'ready' };
  const composed = await composeReading(payload);
  const { western, thai, tarot } = composed.charts;
  const year = yearAheadFor(payload.createdAt);
  const transits = await calculateYearTransits({ western, year });
  const facts = buildReadingFacts({
    name: payload.name,
    focusLabel: tarot.focusLabel,
    year,
    ageThatYear: year - Number(payload.birthDate.slice(0, 4)),
    western, thai, tarot, transits,
    extras: thaiExtras({ birthDate: payload.birthDate, birthTime: payload.birthTime }),
  });
  const result = await writeReading(facts, { env, client: deps.client });
  const written = { ...result, year, yearBE: year + 543, monthTones: transits.months.map((m) => m.tone), writtenAt: new Date().toISOString() };
  return { written: await saveWritten(payload.readingId, written, { env, ...deps }), writer: 'ready' };
}
