// Turns engine output into a warm, personal Thai reading. The engines decide every
// fact (signs, houses, aspects, transit months, cards, Thai traditions); Claude only
// writes them up. If the model is not configured, the caller keeps the template text.

import { EngineUnavailableError } from '../engines/common.mjs';
import { buildThaiFacts } from './thai-reading.mjs';

export const WRITER_VERSION = 'ANDAO_CLAUDE_WRITER_TH_V1';
export const DEFAULT_WRITER_MODEL = 'claude-opus-5-5';

const SIGN_TH = {
  Aries: 'เมษ', Taurus: 'พฤษภ', Gemini: 'เมถุน', Cancer: 'กรกฎ', Leo: 'สิงห์', Virgo: 'กันย์',
  Libra: 'ตุลย์', Scorpio: 'พิจิก', Sagittarius: 'ธนู', Capricorn: 'มังกร', Aquarius: 'กุมภ์', Pisces: 'มีน',
};
const BODY_TH = {
  Sun: 'ดวงอาทิตย์', Moon: 'ดวงจันทร์', Mercury: 'ดาวพุธ', Venus: 'ดาวศุกร์', Mars: 'ดาวอังคาร',
  Jupiter: 'ดาวพฤหัสบดี', Saturn: 'ดาวเสาร์', Uranus: 'ดาวยูเรนัส', Neptune: 'ดาวเนปจูน', Pluto: 'ดาวพลูโต',
  NorthNode: 'ราหู (โหนดเหนือ)', SouthNode: 'เกตุ (โหนดใต้)', Ascendant: 'ลัคนา', Midheaven: 'กลางฟ้า (MC)',
};
const ASPECT_TH = { conjunction: 'กุมกัน (ทับ)', sextile: 'มุมหกสิบ (เกื้อหนุนเบา)', square: 'มุมฉาก (ตึง)', trine: 'มุมตรีโกณ (เกื้อหนุน)', opposition: 'มุมตรงข้าม (ดึงกัน)' };

export const SECTION_IDS = ['verse', 'personality', 'thai', 'year', 'love', 'work_money', 'wellbeing', 'months', 'lucky', 'tarot', 'closing'];

const SECTION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['sections'],
  properties: {
    sections: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'title', 'paragraphs', 'bullets'],
        properties: {
          id: { type: 'string', enum: SECTION_IDS },
          title: { type: 'string' },
          paragraphs: { type: 'array', items: { type: 'string' } },
          bullets: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
};

const SYSTEM_PROMPT = `You are AnDao's astrologer. You write one person's reading in Thai.

How the Thai should sound:
- Write Thai natively, as a Thai writer would, never as a translation from English. Natural word order, everyday words, no English terms in brackets.
- Adult, intelligent, warm and discreet. Confident but never salesy. Short sentences. Talk to the reader as "คุณ" (or their nickname), like an experienced Thai astrologer sitting across the table.
- Concrete beats abstract: say what a trait looks like on an ordinary day at work, at home, with a partner.
- No markdown symbols, no emoji, no exclamation marks in a row.

What makes it credible:
- Ground every claim in a fact from the JSON, and say the basis briefly in plain words the first time, for example "เพราะดวงจันทร์ของคุณอยู่ราศีธนูในเรือนการงาน". A reader should feel "this was worked out for me", not "this fits anyone".
- Never invent a placement, aspect, date, month, card or Thai rule. Every month you name must come from the transit facts. If a fact is missing (no birth time means no ascendant, houses or Thai ลัคนา), write around it and do not guess.
- Where the Western and Thai charts agree, say so; that agreement is the most convincing thing you can show. Where they differ, explain it simply and do not pick a winner.
- Be honest about tension (squares, Saturn, retrogrades, นิจ) and always say what to do with it. No fear, curses, doom or guaranteed outcomes.

Limits:
- Health: gentle wellbeing habits only (rest, stress, routine, movement, normal check-ups). No diagnoses, illnesses, body parts or medical advice.
- Money: practical habits and timing for planning. No investment advice, no assets, no promised gains or losses, no lottery or gambling numbers.
- Thai birth-day colour, weekday number and year animal are traditions; use them lightly and say so.
- The Thai chart is provisional in this beta. Read it fully and confidently in Thai astrological language, and the page will carry the provisional note.
- This is reflection, not fate. The closing reminds the reader, kindly, that choices are theirs.

Return JSON matching the schema, all eleven sections in this order:
verse (a short Thai กลอนสุภาพ of 4 to 8 lines that captures this person's year ahead; each line is one bullet, no paragraphs; it must match the transit facts, no promises),
personality (who they are from the Western chart: Sun, Moon, Ascendant, strongest aspects; 3 to 5 paragraphs),
thai (ดวงแบบไทย from natalThaiProvisional: ลัคนา, เจ้าเรือนลัคนา and the เรือน it sits in, the busiest เรือน, and any planet that is เกษตร, อุจจ์ or นิจ; 2 to 4 paragraphs using the Thai house names ตนุ to วินาศ),
year (the year ahead overview using the transit facts; 2 to 3 paragraphs),
love (paragraphs plus bullets with the best and the more sensitive months),
work_money (paragraphs plus bullets: good months, months to plan carefully, practical do and don't),
wellbeing (gentle habits; 1 to 2 paragraphs plus 3 to 4 bullets),
months (one bullet per month of the year, January to December, each starting with the Thai month name and a colon; agree with each month's tone score from -3 tense to +3 supportive),
lucky (bullets: colour, day, number from the Thai tradition facts, plus one simple merit-making or kindness idea),
tarot (the three cards the reader picked, read together as one short story for their focus),
closing (a warm 1 to 2 paragraph send-off that ends with a short traditional-style Thai blessing).`

function signTh(sign) {
  return SIGN_TH[sign] || sign;
}

function placement(position) {
  if (!position) return null;
  if (position.longitudeRange) {
    return { body: BODY_TH[position.body] || position.body, possibleSigns: position.longitudeRange.zodiacSignsPossible.map(signTh) };
  }
  return {
    body: BODY_TH[position.body] || position.body,
    sign: signTh(position.sign),
    degree: Math.round(position.degreeInSign * 10) / 10,
    house: position.house ?? null,
    retrograde: position.retrograde || false,
  };
}

function monthTh(month) {
  return ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'][month - 1];
}

// The compact, Thai-labelled fact sheet the writer receives. Deterministic.
export function buildReadingFacts({ name, focusLabel, year, ageThatYear, western, thai, tarot, transits, extras }) {
  const timed = western.status === 'CALCULATED';
  const personal = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'NorthNode'];
  return {
    reader: { nickname: name || null, focus: focusLabel, ageDuringYear: ageThatYear },
    birthTimeKnown: timed,
    natalWestern: {
      zodiac: 'tropical',
      ascendant: timed ? signTh(western.angles.ascendant.sign) : null,
      midheaven: timed ? signTh(western.angles.midheaven.sign) : null,
      planets: personal.map((body) => placement(western.positions.find((p) => p.body === body))).filter(Boolean),
      tightestAspects: (western.aspects || [])
        .filter((a) => a.orb <= 3)
        .sort((a, b) => a.orb - b.orb)
        .slice(0, 8)
        .map((a) => ({ between: [BODY_TH[a.bodyA] || a.bodyA, BODY_TH[a.bodyB] || a.bodyB], aspect: ASPECT_TH[a.aspect] || a.aspect, orb: Math.round(a.orb * 10) / 10 })),
    },
    natalThaiProvisional: buildThaiFacts(thai),
    thaiTraditions: extras,
    yearAhead: {
      yearCE: year,
      yearBE: year + 543,
      jupiterSigns: transits.ingresses.find((i) => i.body === 'Jupiter')?.signs.map((s) => ({ sign: signTh(s.sign), from: s.from })),
      saturnSigns: transits.ingresses.find((i) => i.body === 'Saturn')?.signs.map((s) => ({ sign: signTh(s.sign), from: s.from })),
      jupiterNatalHouses: transits.houses.find((h) => h.body === 'Jupiter')?.houses ?? null,
      saturnNatalHouses: transits.houses.find((h) => h.body === 'Saturn')?.houses ?? null,
      retrogrades: transits.retrogrades.map((r) => ({ planet: BODY_TH[r.body], from: r.from, to: r.to })),
      byMonth: transits.months.map((m) => ({
        month: monthTh(m.month),
        tone: m.tone,
        events: m.aspects.map((a) => `${BODY_TH[a.transiting]} ${ASPECT_TH[a.aspect]} ${BODY_TH[a.natalPoint]}เดิม (แม่นที่สุด ${a.exactDate})`),
        retrograde: m.retrogrades.map((r) => `${BODY_TH[r.body]}ถอยหลัง ${r.from} ถึง ${r.to}`),
      })),
    },
    tarot: tarot.cards.map((c) => ({ position: c.positionLabel, card: `${c.nameTh} (${c.name})`, meaning: c.reflection, question: c.question })),
  };
}

export function validateWrittenReading(result) {
  if (!result || !Array.isArray(result.sections)) throw new EngineUnavailableError('คำอ่านจาก AI มีรูปแบบไม่ถูกต้อง');
  const ids = result.sections.map((s) => s.id);
  for (const id of SECTION_IDS) {
    if (!ids.includes(id)) throw new EngineUnavailableError(`คำอ่านจาก AI ขาดหัวข้อ ${id}`);
  }
  const months = result.sections.find((s) => s.id === 'months');
  if (months.bullets.length !== 12) throw new EngineUnavailableError('คำอ่านรายเดือนต้องมีครบ 12 เดือน');
  return result.sections.map((s) => ({
    id: s.id,
    title: s.title.trim(),
    paragraphs: s.paragraphs.map((p) => p.trim()).filter(Boolean),
    bullets: s.bullets.map((b) => b.trim()).filter(Boolean),
  }));
}

export function writerConfigured(env = process.env) {
  return Boolean(env.ANTHROPIC_API_KEY);
}

async function defaultClient(env) {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  return new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
}

// client is injectable for tests; it must offer beta.messages.stream(params).finalMessage().
export async function writeReading(facts, { env = process.env, client } = {}) {
  if (!client && !writerConfigured(env)) throw new EngineUnavailableError('ยังไม่ได้ตั้งค่า ANTHROPIC_API_KEY');
  const api = client || await defaultClient(env);
  const model = env.ANDAO_WRITER_MODEL || DEFAULT_WRITER_MODEL;
  const stream = api.beta.messages.stream({
    model,
    max_tokens: 32000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SECTION_SCHEMA } },
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: `ข้อมูลดวงของผู้อ่าน (JSON):\n${JSON.stringify(facts)}` }],
  });
  const message = await stream.finalMessage();
  if (message.stop_reason === 'refusal') throw new EngineUnavailableError('ระบบเขียนคำอ่านปฏิเสธคำขอนี้');
  if (message.stop_reason === 'max_tokens') throw new EngineUnavailableError('คำอ่านยาวเกินกำหนด');
  const text = message.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new EngineUnavailableError('อ่านผลจากระบบเขียนคำอ่านไม่ได้');
  }
  return {
    writerVersion: WRITER_VERSION,
    model: message.model,
    sections: validateWrittenReading(parsed),
    usage: { inputTokens: message.usage?.input_tokens ?? null, outputTokens: message.usage?.output_tokens ?? null },
  };
}
