import { buildThaiFacts, thaiReadingParagraphs } from './thai-reading.mjs';
import {
  SIGN_TH, SIGN_ELEMENT, ELEMENTS, SIGN_VOICE, WESTERN_HOUSES, PLANET_TH, PLANET_DRIVE, ASPECT_NAME, ASPECT_KIND,
  PAIR_VOICE, THAI_SIGN_TO_TROPICAL, MAJOR_STORY, SUIT_VOICE, RANK_STORY, POSITION_LEAD, LORD_IN_HOUSE,
  MAJOR_KEY, RANK_KEY, SUIT_SHORT, MINOR_OVERRIDE,
} from './voice.mjs';

// Builds the one natal overview reading for the free beta (Thai text).
// Template text driven by engine facts (words in voice.mjs), so each sentence can
// be traced to a calculated position or a drawn card. No forecasts, no transits.

export const OVERVIEW_TEMPLATE_VERSION = 'ANDAO_NATAL_OVERVIEW_TH_V2';

const PERSONAL_POINTS = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];

const FOCUS_CLOSING = {
  general: 'สำหรับภาพรวมชีวิตช่วงนี้',
  love: 'สำหรับเรื่องความรักและความสัมพันธ์',
  career: 'สำหรับเรื่องงานและธุรกิจ',
  finance: 'สำหรับเรื่องการเงิน',
};

const ACCURACY_NOTE = {
  exact: null,
  family_reported: 'เวลาเกิดมาจากคำบอกเล่าของครอบครัว ลัคนาอาจคลาดเคลื่อนได้หากเวลาต่างไปมาก',
  approximate: 'เวลาเกิดเป็นเวลาโดยประมาณ ลัคนาและเรือนอาจเปลี่ยนได้ จึงควรอ่านส่วนลัคนาอย่างเผื่อใจ',
  unknown: 'ไม่ทราบเวลาเกิด คำอ่านนี้จึงงดลัคนาและเรือน และใช้เฉพาะตำแหน่งดาวที่ไม่เปลี่ยนมากในวันเกิด',
};

const signTh = (sign) => `ราศี${SIGN_TH[sign] || sign}`;

// For a known time the engine gives one sign; for an unknown time it gives the
// signs a body passed through during the birth day.
function signsOf(chart, body) {
  const position = chart.positions.find((p) => p.body === body);
  if (!position) return [];
  if (position.sign) return [position.sign];
  return position.longitudeRange?.zodiacSignsPossible || position.longitudeRange?.possibleSigns || [];
}

function elementBalance(chart) {
  const counts = { fire: 0, earth: 0, air: 0, water: 0 };
  let counted = 0;
  for (const body of PERSONAL_POINTS) {
    const signs = signsOf(chart, body);
    if (signs.length !== 1) continue;
    counts[SIGN_ELEMENT[signs[0]]] += 1;
    counted += 1;
  }
  const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const top = ranked.filter(([, n]) => n === ranked[0][1] && n > 0).map(([el]) => el);
  return { counts, counted, dominant: top.length === 1 ? top[0] : null, tied: top.length > 1 ? top : [], missing: ranked.filter(([, n]) => n === 0).map(([el]) => el) };
}

const FAST = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars'];

// The two tightest major aspects that involve at least one personal planet.
function topAspects(chart, count = 2) {
  return (chart.aspects || [])
    .filter((a) => ASPECT_NAME[a.aspect] && PERSONAL_POINTS.includes(a.bodyA) && PERSONAL_POINTS.includes(a.bodyB))
    .filter((a) => FAST.includes(a.bodyA) || FAST.includes(a.bodyB))
    .filter((a) => a.orb <= 3)
    .sort((a, b) => a.orb - b.orb)
    .slice(0, count);
}

function aspectParagraph(a) {
  const [first, second] = PERSONAL_POINTS.indexOf(a.bodyA) <= PERSONAL_POINTS.indexOf(a.bodyB) ? [a.bodyA, a.bodyB] : [a.bodyB, a.bodyA];
  const kind = ASPECT_KIND[a.aspect];
  const basis = `${PLANET_TH[first]}กับ${PLANET_TH[second]}ทำมุม${ASPECT_NAME[a.aspect]}กัน (คลาดจากมุมพอดีเพียง ${a.orb.toFixed(1)}°)`;
  const pair = PAIR_VOICE[`${first}|${second}`];
  if (pair) return `${basis} ${pair[kind]}`;
  const A = PLANET_DRIVE[first];
  const B = PLANET_DRIVE[second];
  if (kind === 'easy') return `${basis} ${A}กับ${B}ของคุณทำงานด้วยกันได้ราบรื่น นี่คือพรสวรรค์ที่คุณอาจมองข้าม เพราะมันง่ายเกินไปสำหรับคุณ`;
  if (kind === 'hard') return `${basis} ${A}กับ${B}ของคุณดึงกันอยู่ เป็นเรื่องที่ชีวิตพาให้ฝึกซ้ำ ๆ แต่เมื่อจับทางได้ มันจะเป็นแรงขับที่พาคุณไปได้ไกลกว่าคนอื่น`;
  return `${basis} ${A}กับ${B}ของคุณหลอมรวมกัน สองเรื่องนี้แยกจากกันไม่ได้ในตัวคุณ`;
}

const positionOf = (chart, body) => chart.positions.find((p) => p.body === body);
const voiceOf = (signs, key) => signs.map((s) => SIGN_VOICE[s][key]).join(' หรือ ');

// Planets that both systems put in the same house number, even though they
// count houses differently (Western houses from the exact Ascendant, Thai
// whole-sign houses from the sidereal ลัคนา).
function sharedHouses(western, thai) {
  if (!western.angles?.ascendant || !thai.lagna) return [];
  return ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']
    .map((body) => ({ body, w: positionOf(western, body)?.house, t: positionOf(thai, body)?.house }))
    .filter((x) => x.w && x.w === x.t);
}

const cardTh = (card) => card.nameTh.replace(/ /g, '');

function cardVoice(card, seenSuits = new Set()) {
  const n = Number(String(card.cardId).split('-').pop());
  if (card.arcana === 'major') return { story: MAJOR_STORY[n], key: MAJOR_KEY[n] };
  const special = MINOR_OVERRIDE[card.cardId];
  if (special) return special;
  const suitLine = seenSuits.has(card.suit) ? '' : `ไพ่ชุด${card.nameTh.split(' ').pop()}คือ${SUIT_VOICE[card.suit].story} `;
  seenSuits.add(card.suit);
  return {
    story: `${suitLine}ใบนี้บอกว่า${RANK_STORY[n - 1]}`,
    key: `${RANK_KEY[n - 1]}ในเรื่อง${SUIT_SHORT[card.suit]}`,
  };
}

function tarotParagraph(card, seenSuits) {
  const lead = POSITION_LEAD[card.position] || card.positionLabel;
  const ask = card.position === 'next_step' ? ` ลองถามตัวเองว่า: ${card.question}` : '';
  return `${lead}: ${cardTh(card)} (${card.name}) ${cardVoice(card, seenSuits).story}${ask}`;
}

function tarotTie(tarot, dominantElement) {
  const majors = tarot.cards.filter((c) => c.arcana === 'major').length;
  const suits = tarot.cards.map((c) => c.suit).filter(Boolean);
  const suitCount = suits.reduce((m, s) => ({ ...m, [s]: (m[s] || 0) + 1 }), {});
  const [topSuit, topN] = Object.entries(suitCount).sort((a, b) => b[1] - a[1])[0] || [];
  const [past, present, next] = ['past', 'present', 'next_step'].map((id) => tarot.cards.find((c) => c.position === id));
  const out = [];
  if (past && present && next) out.push(`อ่านสามใบต่อกันเป็นเรื่องเดียว: คุณเพิ่งผ่าน${cardVoice(past).key} ตอนนี้สิ่งที่ต้องใช้คือ${cardVoice(present).key} และก้าวต่อไปคือ${cardVoice(next).key}`);
  if (majors >= 2) out.push(`ไพ่ชุดใหญ่ (Major Arcana) ออกมาถึง ${majors} ใบ เรื่องที่คุณถามจึงเป็นจังหวะสำคัญของชีวิต มากกว่าเรื่องรายวัน`);
  else if (majors === 0) out.push('ไม่มีไพ่ชุดใหญ่เลย เรื่องนี้จึงอยู่ในมือคุณมากกว่าที่คิด เป็นเรื่องที่แก้ได้ด้วยการตัดสินใจและการลงมือในชีวิตประจำวัน');
  if (topN >= 2) {
    const el = SUIT_VOICE[topSuit].element;
    const match = el === dominantElement ? ` ซึ่งตรงกับธาตุ${ELEMENTS[el].th}ที่เด่นในดวงกำเนิดของคุณพอดี` : '';
    out.push(`ไพ่ชุด${tarot.cards.find((c) => c.suit === topSuit).nameTh.split(' ').pop()}ออกมาถึง ${topN} ใบ ช่วงนี้น้ำหนักจึงอยู่ที่${SUIT_VOICE[topSuit].story}${match}`);
  }
  return out;
}

export function buildOverview({ name, focus, place, western, thai, tarot }) {
  const accuracy = western.input.birthTimeAccuracy;
  const sections = [];
  const you = name ? `คุณ${name}` : 'คุณ';

  const intro = [
    `คำอ่านนี้คำนวณจากข้อมูลเกิดของ${you} (${western.input.birthDate}${western.input.birthTime ? ` เวลา ${western.input.birthTime.slice(0, 5)} น.` : ''}${place ? ` ที่${place}` : ''}) ทุกประโยคอ้างอิงตำแหน่งดาวหรือไพ่ที่คำนวณได้จริง และบอกไว้ว่ามาจากตรงไหน`,
    'คำอ่านนี้มีไว้เพื่อทำความเข้าใจตัวเอง ไม่ใช่การรับประกันเหตุการณ์ และไม่ใช่คำแนะนำด้านการแพทย์ กฎหมาย หรือการเงิน',
  ];
  if (ACCURACY_NOTE[accuracy]) intro.push(ACCURACY_NOTE[accuracy]);
  sections.push({ id: 'intro', title: 'ก่อนเริ่มอ่าน', paragraphs: intro });

  const sun = signsOf(western, 'Sun');
  const moon = signsOf(western, 'Moon');
  const asc = western.angles?.ascendant?.sign || null;
  const sunPos = positionOf(western, 'Sun');
  const moonPos = positionOf(western, 'Moon');
  const balance = elementBalance(western);
  const aspects = topAspects(western);
  const thaiFacts = buildThaiFacts(thai);

  // ---------- Western ----------
  const westernParas = [];
  if (sun.length) {
    const house = asc && sunPos?.house ? ` ดวงอาทิตย์อยู่เรือนที่ ${sunPos.house} เรือนของ${WESTERN_HOUSES[sunPos.house - 1]} ที่นี่คือเวทีที่คุณได้เป็นตัวเองมากที่สุด` : '';
    westernParas.push(`ดวงอาทิตย์ของคุณอยู่${sun.map(signTh).join(' หรือ ')} ซึ่งบอกแก่นของตัวคุณ คุณเป็นคนที่${voiceOf(sun, 'core')}${house}`);
  }
  if (moon.length) {
    const house = asc && moonPos?.house ? ` ดวงจันทร์อยู่เรือนที่ ${moonPos.house} เรื่อง${WESTERN_HOUSES[moonPos.house - 1]}จึงผูกกับอารมณ์ของคุณโดยตรง เมื่อด้านนี้ดี ใจคุณก็ดีตาม` : '';
    const range = moon.length > 1 ? ' (ดวงจันทร์ย้ายราศีในวันเกิดของคุณ จึงอ่านไว้ทั้งสองแบบ)' : '';
    westernParas.push(`ดวงจันทร์อยู่${moon.map(signTh).join(' หรือ ')}${range} ใจคุณสงบเมื่อ${voiceOf(moon, 'need')}${house}`);
  }
  if (sun.length === 1 && moon.length === 1) {
    const [es, em] = [SIGN_ELEMENT[sun[0]], SIGN_ELEMENT[moon[0]]];
    const friendly = (a, b) => a === b || ['fire|air', 'air|fire', 'earth|water', 'water|earth'].includes(`${a}|${b}`);
    if (es === em) westernParas.push(`ดวงอาทิตย์กับดวงจันทร์เป็นธาตุ${ELEMENTS[es].th}ทั้งคู่ ข้างนอกกับข้างในของคุณจึงไปทางเดียวกัน คนรอบตัวอ่านคุณออกได้ไม่ยาก`);
    else if (friendly(es, em)) westernParas.push(`ดวงอาทิตย์ (ธาตุ${ELEMENTS[es].th}) กับดวงจันทร์ (ธาตุ${ELEMENTS[em].th}) เป็นธาตุที่หนุนกัน สิ่งที่คุณอยากทำกับสิ่งที่ใจต้องการจึงไม่ค่อยขัดกัน`);
    else westernParas.push(`ดวงอาทิตย์ (ธาตุ${ELEMENTS[es].th}) กับดวงจันทร์ (ธาตุ${ELEMENTS[em].th}) ไปคนละแนว คนที่เพิ่งรู้จักอาจเห็นคุณแค่ครึ่งเดียว อีกครึ่งจะเห็นก็ต่อเมื่อสนิทกันแล้ว`);
  }
  if (asc) westernParas.push(`ลัคนา (ราศีที่ขึ้นขอบฟ้าตอนคุณเกิด) อยู่${signTh(asc)} คนที่เพิ่งเจอคุณมักรู้สึกว่าคุณ${SIGN_VOICE[asc].style}`);
  for (const a of aspects) westernParas.push(aspectParagraph(a));
  if (balance.dominant) {
    const el = ELEMENTS[balance.dominant];
    westernParas.push(`นับดาวหลัก ${balance.counted} ดวงตามธาตุ ธาตุ${el.th}มากที่สุด (${balance.counts[balance.dominant]} ดวง) จุดแข็งของคุณจึงอยู่ที่${el.theme}`);
  }
  for (const el of balance.missing) westernParas.push(`ไม่มีดาวหลักในธาตุ${ELEMENTS[el].th}เลย เรื่อง${ELEMENTS[el].theme}จึงเป็นสิ่งที่คุณต้องตั้งใจฝึกมากกว่าเรื่องอื่น`);
  if (sun.length === 1) westernParas.push(`ข้อที่ควรรู้ทันตัวเอง: ${SIGN_VOICE[sun[0]].shadow}`);
  sections.push({ id: 'western', title: 'โหราศาสตร์ตะวันตก (ดวงกำเนิด)', paragraphs: westernParas });

  // ---------- Thai (provisional) ----------
  const thaiSun = signsOf(thai, 'Sun');
  const thaiMoon = signsOf(thai, 'Moon');
  const thaiParas = ['ส่วนนี้ยังเป็นฉบับทดลอง อ่านตามหลักโหราศาสตร์ไทยแบบนิรายนะ และรอโหรไทยตรวจทานก่อนเปิดใช้เต็มรูปแบบ'];
  thaiParas.push(...thaiReadingParagraphs(thaiFacts));
  if (sun.length === 1 && thaiSun.length === 1 && THAI_SIGN_TO_TROPICAL[thaiSun[0]] !== sun[0]) {
    thaiParas.push(`ทำไมราศีถึงไม่ตรงกับแบบตะวันตก: โหราศาสตร์ไทยนับจักรราศีจากดาวฤกษ์ (นิรายนะ) ซึ่งต่างจากแบบตะวันตกราว 24 องศา ดวงอาทิตย์ของคุณจึงอยู่ราศี${thaiSun[0]}ในแบบไทย แต่อยู่${signTh(sun[0])}ในแบบตะวันตก ทั้งสองแบบถูกต้องตามระบบของตัวเอง`);
  }
  sections.push({ id: 'thai', title: 'โหราศาสตร์ไทย (ฉบับทดลอง)', provisional: true, paragraphs: thaiParas });

  // ---------- Tarot ----------
  const picked = Boolean(tarot.audit?.picks);
  const tarotParas = [`ไพ่ทาโรต์ 3 ใบ${picked ? 'ที่คุณเลือกเองจากสำรับ 78 ใบ' : 'จากสำรับ 78 ใบ'} สำหรับหัวข้อ${tarot.focusLabel} (ไพ่ตั้งตรงทั้งหมด)`];
  const seenSuits = new Set();
  for (const card of tarot.cards) tarotParas.push(tarotParagraph(card, seenSuits));
  tarotParas.push(...tarotTie(tarot, balance.dominant));
  tarotParas.push(tarot.notice);
  sections.push({ id: 'tarot', title: 'ไพ่ทาโรต์', paragraphs: tarotParas });

  // ---------- Synthesis: the portrait first, then where the systems agree ----------
  const synth = [];
  const portrait = [];
  if (sun.length) portrait.push(`${you}เป็นคนที่${voiceOf(sun, 'core')}`);
  if (moon.length) portrait.push(`ลึก ๆ แล้วใจจะสงบเมื่อ${voiceOf(moon, 'need')}`);
  if (asc) portrait.push(`ส่วนคนที่เพิ่งรู้จักมักเห็นคุณเป็นคน${SIGN_VOICE[asc].style}`);
  if (portrait.length) synth.push(`${portrait.join(' ')} (อ่านจากดวงอาทิตย์${sun.length ? signTh(sun[0]) : ''}${moon.length === 1 ? ` ดวงจันทร์${signTh(moon[0])}` : ''}${asc ? ` และลัคนา${signTh(asc)}` : ''})`);

  const shared = sharedHouses(western, thai);
  if (shared.length) {
    const list = shared.map((x) => `${PLANET_TH[x.body]}ในเรือนที่ ${x.w}`).join(' ');
    const sunShared = shared.find((x) => x.body === 'Sun');
    const moonShared = shared.find((x) => x.body === 'Moon');
    let meaning;
    if (sunShared && moonShared) meaning = `ตัวตนของคุณเติบโตผ่านเรื่อง${WESTERN_HOUSES[sunShared.w - 1]} และใจคุณผูกอยู่กับเรื่อง${WESTERN_HOUSES[moonShared.w - 1]}`;
    else meaning = `เรื่อง${WESTERN_HOUSES[shared[0].w - 1]}จึงเป็นแกนสำคัญของชีวิตคุณ`;
    const lordHouse = thaiFacts?.lagnaLord?.house;
    const lordAgrees = lordHouse && shared.some((x) => x.w === lordHouse)
      ? ` เจ้าเรือนลัคนาแบบไทย (ดาว${thaiFacts.lagnaLord.planet}) ก็อยู่เรือนที่ ${lordHouse} ด้วย จึงเป็นเรื่องที่ดวงของคุณย้ำมากที่สุด` : '';
    synth.push(`จุดที่สองศาสตร์เห็นตรงกัน ทั้งที่คำนวณคนละวิธี: ${list} ทั้งแบบตะวันตกและแบบไทย เมื่อสองระบบชี้ไปที่เดียวกัน เราให้น้ำหนักกับเรื่องนั้นมากขึ้น ${meaning}${lordAgrees}`);
  } else if (thaiFacts?.lagnaLord) {
    synth.push(`มุมไทยเสริมภาพนี้: เจ้าเรือนลัคนาของคุณอยู่เรือน${thaiFacts.lagnaLord.houseName} ${LORD_HINT(thaiFacts.lagnaLord.house)}`);
  }

  const nextCard = tarot.cards.find((c) => c.position === 'next_step');
  const element = balance.dominant ? ELEMENTS[balance.dominant] : null;
  if (nextCard && element) synth.push(`${FOCUS_CLOSING[focus]} ไพ่${cardTh(nextCard)}ในตำแหน่งก้าวถัดไป กับธาตุ${element.th}ที่เด่นในดวง ชวนให้ลงมือแบบที่เป็นคุณ: ${element.tip}`);
  else if (nextCard) synth.push(`${FOCUS_CLOSING[focus]} ไพ่${cardTh(nextCard)}ในตำแหน่งก้าวถัดไปชวนให้นึกถึง${nextCard.reflection}`);
  if (focus === 'finance') synth.push('เรื่องเงินควรตัดสินใจจากข้อมูลจริงและคำปรึกษาจากผู้เชี่ยวชาญ คำอ่านนี้ใช้เพื่อสะท้อนความคิดเท่านั้น');
  sections.push({ id: 'synthesis', title: 'เชื่อมโยงเป็นภาพเดียว', paragraphs: synth });

  return {
    templateVersion: OVERVIEW_TEMPLATE_VERSION,
    sections,
    facts: {
      western: {
        sun, moon,
        ascendant: asc,
        elementCounts: balance.counts,
        tightestAspect: aspects[0] ? { bodyA: aspects[0].bodyA, bodyB: aspects[0].bodyB, aspect: aspects[0].aspect, orb: aspects[0].orb } : null,
        sharedHouses: shared.map((x) => ({ body: x.body, house: x.w })),
      },
      thai: { status: thai.status, lagna: thai.lagna?.sign || null, sun: thaiSun, moon: thaiMoon, methodology: thai.provenance?.version, validationStatus: thai.provenance?.validationStatus },
      tarot: { orientationMode: tarot.orientationMode, picked, cards: tarot.cards.map((c) => ({ position: c.position, positionLabel: c.positionLabel, cardId: c.cardId, name: c.name, nameTh: c.nameTh, arcana: c.arcana, suit: c.suit, orientation: c.orientation })) },
      // Short labels for the reading screen's summary tiles.
      highlights: [
        { id: 'sun', label: 'ดวงอาทิตย์', value: sun.length ? sun.map(signTh).join(' / ') : null },
        { id: 'moon', label: 'ดวงจันทร์', value: moon.length ? moon.map(signTh).join(' / ') : null },
        { id: 'ascendant', label: 'ลัคนา', value: asc ? signTh(asc) : null },
      ].filter((h) => h.value),
    },
  };
}

const LORD_HINT = (house) => LORD_IN_HOUSE[house - 1];
