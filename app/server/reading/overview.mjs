// Builds the one natal overview reading for the free beta (Thai text).
// Everything here is template text driven by engine facts, so each sentence can
// be traced to a calculated position or a drawn card. No forecasts, no transits.

export const OVERVIEW_TEMPLATE_VERSION = 'ANDAO_NATAL_OVERVIEW_TH_V1';

const SIGN_TH = {
  Aries: 'ราศีเมษ', Taurus: 'ราศีพฤษภ', Gemini: 'ราศีเมถุน', Cancer: 'ราศีกรกฎ',
  Leo: 'ราศีสิงห์', Virgo: 'ราศีกันย์', Libra: 'ราศีตุลย์', Scorpio: 'ราศีพิจิก',
  Sagittarius: 'ราศีธนู', Capricorn: 'ราศีมังกร', Aquarius: 'ราศีกุมภ์', Pisces: 'ราศีมีน',
};

const SIGN_TRAITS = {
  Aries: 'กล้าเริ่มต้น ตรงไปตรงมา และมักเป็นฝ่ายลงมือก่อน',
  Taurus: 'มั่นคง อดทน และให้คุณค่ากับความสบายใจและสิ่งที่จับต้องได้',
  Gemini: 'อยากรู้อยากเห็น คิดไว และมีชีวิตชีวาเมื่อได้เรียนรู้และพูดคุย',
  Cancer: 'อ่อนโยน ห่วงใย และผูกพันกับคนใกล้ชิดและพื้นที่ที่เรียกว่าบ้าน',
  Leo: 'อบอุ่น มั่นใจ และอยากแสดงออกถึงสิ่งที่สร้างสรรค์',
  Virgo: 'ละเอียด ช่างสังเกต และชอบทำสิ่งต่าง ๆ ให้ดีขึ้นอย่างเป็นระบบ',
  Libra: 'ใส่ใจความสมดุล ความเป็นธรรม และความสัมพันธ์ที่กลมกลืน',
  Scorpio: 'ลึกซึ้ง มุ่งมั่น และอยากเข้าใจสิ่งที่อยู่ใต้ผิวหน้า',
  Sagittarius: 'รักอิสระ มองโลกกว้าง และแสวงหาความหมายของประสบการณ์',
  Capricorn: 'มีวินัย รับผิดชอบ และคิดเป็นแผนระยะยาว',
  Aquarius: 'คิดต่าง เป็นตัวของตัวเอง และใส่ใจเรื่องของส่วนรวม',
  Pisces: 'เข้าอกเข้าใจผู้อื่น มีจินตนาการ และรับรู้ความรู้สึกได้ไว',
};

const SIGN_ELEMENT = {
  Aries: 'fire', Leo: 'fire', Sagittarius: 'fire',
  Taurus: 'earth', Virgo: 'earth', Capricorn: 'earth',
  Gemini: 'air', Libra: 'air', Aquarius: 'air',
  Cancer: 'water', Scorpio: 'water', Pisces: 'water',
};

const ELEMENTS = {
  fire: { th: 'ไฟ', theme: 'แรงบันดาลใจและการลงมือทำ', tip: 'ตั้งเป้าเล็ก ๆ ที่ลงมือได้ทันที แล้วค่อยขยาย' },
  earth: { th: 'ดิน', theme: 'ความเป็นจริงและความมั่นคง', tip: 'แตกเรื่องใหญ่ให้เป็นขั้นตอนที่จับต้องได้และทำอย่างสม่ำเสมอ' },
  air: { th: 'ลม', theme: 'ความคิดและการเชื่อมโยงกับผู้คน', tip: 'พูดคุยหรือเขียนความคิดออกมา เพื่อให้เห็นทางเลือกชัดขึ้น' },
  water: { th: 'น้ำ', theme: 'ความรู้สึกและความผูกพัน', tip: 'ฟังความรู้สึกของตัวเองก่อน แล้วค่อยตัดสินใจ' },
};

const PLANET_TH = {
  Sun: 'ดวงอาทิตย์ (ตัวตน)', Moon: 'ดวงจันทร์ (อารมณ์)', Mercury: 'ดาวพุธ (ความคิดและการสื่อสาร)',
  Venus: 'ดาวศุกร์ (ความรักและคุณค่า)', Mars: 'ดาวอังคาร (แรงขับ)', Jupiter: 'ดาวพฤหัสบดี (การเติบโต)',
  Saturn: 'ดาวเสาร์ (ความรับผิดชอบ)', Uranus: 'ดาวยูเรนัส (การเปลี่ยนแปลง)', Neptune: 'ดาวเนปจูน (จินตนาการ)',
  Pluto: 'ดาวพลูโต (การเปลี่ยนแปลงเชิงลึก)',
};

const ASPECT_TH = {
  conjunction: 'อยู่ใกล้กัน (ร่วมราศี) พลังสองด้านนี้จึงทำงานร่วมกันอย่างเด่นชัด',
  sextile: 'ทำมุมเกื้อหนุนกัน เมื่อคุณตั้งใจใช้สองด้านนี้ร่วมกัน มักเกิดโอกาสที่ดี',
  square: 'ทำมุมท้าทายกัน อาจรู้สึกถึงแรงตึงระหว่างสองด้านนี้ ซึ่งเป็นแรงผลักให้เติบโตได้',
  trine: 'ทำมุมไหลลื่นกัน สองด้านนี้มักทำงานด้วยกันได้อย่างเป็นธรรมชาติ',
  opposition: 'อยู่ตรงข้ามกัน ชีวิตอาจชวนให้หาจุดสมดุลระหว่างสองด้านนี้',
};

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

const signTh = (sign) => SIGN_TH[sign] || sign;

// For a known time the engine gives one sign; for an unknown time it gives the
// signs a body passed through during the birth day.
function signsOf(chart, body) {
  const position = chart.positions.find((p) => p.body === body);
  if (!position) return [];
  if (position.sign) return [position.sign];
  return position.longitudeRange?.zodiacSignsPossible || position.longitudeRange?.possibleSigns || [];
}

function signParagraph(label, signs, frame) {
  if (!signs.length) return null;
  if (signs.length === 1) return `${label}อยู่${signTh(signs[0])}: ${frame}มีแนวโน้ม${SIGN_TRAITS[signs[0]]}`;
  return `${label}อยู่ระหว่าง${signs.map(signTh).join('กับ')} เพราะดาวย้ายราศีในวันเกิดของคุณ: ${frame}อาจมีทั้งลักษณะที่${signs.map((s) => SIGN_TRAITS[s]).join(' และลักษณะที่')}`;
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

function tightestAspect(chart) {
  const majors = new Set(Object.keys(ASPECT_TH));
  return (chart.aspects || [])
    .filter((a) => majors.has(a.aspect) && PERSONAL_POINTS.includes(a.bodyA) && PERSONAL_POINTS.includes(a.bodyB))
    .filter((a) => ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars'].includes(a.bodyA) || ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars'].includes(a.bodyB))
    .sort((a, b) => a.orb - b.orb)[0] || null;
}

export function buildOverview({ name, focus, place, western, thai, tarot }) {
  const accuracy = western.input.birthTimeAccuracy;
  const sections = [];

  const greeting = name ? `คุณ${name}` : 'คุณ';
  const intro = [
    `คำอ่านภาพรวมนี้จัดทำจากข้อมูลเกิดของ${greeting} (${western.input.birthDate}${western.input.birthTime ? ` เวลา ${western.input.birthTime.slice(0, 5)} น.` : ''}${place ? ` ที่${place}` : ''}) โดยอ่านแยกทีละศาสตร์ แล้วจึงเชื่อมโยงกันในตอนท้าย`,
    'คำอ่านนี้เป็นมุมมองเพื่อทำความเข้าใจตัวเอง ไม่ใช่การรับประกันเหตุการณ์ และไม่ใช่คำแนะนำด้านการแพทย์ กฎหมาย หรือการเงิน',
  ];
  if (ACCURACY_NOTE[accuracy]) intro.push(ACCURACY_NOTE[accuracy]);
  sections.push({ id: 'intro', title: 'ก่อนเริ่มอ่าน', paragraphs: intro });

  // Western natal
  const westernParas = [];
  const sun = signsOf(western, 'Sun');
  const moon = signsOf(western, 'Moon');
  westernParas.push(signParagraph('ดวงอาทิตย์', sun, 'แก่นตัวตนของคุณ'));
  westernParas.push(signParagraph('ดวงจันทร์', moon, 'ด้านอารมณ์และสิ่งที่ทำให้ใจสงบของคุณ'));
  if (western.angles?.ascendant) {
    const asc = western.angles.ascendant.sign;
    westernParas.push(`ลัคนา (ราศีขึ้น) อยู่${signTh(asc)}: ภาพแรกที่คนอื่นเห็นในตัวคุณ และวิธีที่คุณเริ่มต้นกับสิ่งใหม่ มักออกมาในแบบที่${SIGN_TRAITS[asc]}`);
  }
  const balance = elementBalance(western);
  if (balance.dominant) {
    const el = ELEMENTS[balance.dominant];
    westernParas.push(`เมื่อนับดาวหลัก ${balance.counted} ดวงตามธาตุของราศี ธาตุ${el.th}เด่นที่สุด (${balance.counts[balance.dominant]} ดวง) จุดแข็งของคุณจึงมักอยู่ที่${el.theme}`);
  }
  if (balance.tied.length) {
    westernParas.push(`เมื่อนับดาวหลัก ${balance.counted} ดวงที่ระบุราศีได้แน่ชัด ธาตุ${balance.tied.map((el) => ELEMENTS[el].th).join(' และธาตุ')}มีน้ำหนักเท่ากัน คุณจึงมักใช้ทั้ง${balance.tied.map((el) => ELEMENTS[el].theme).join(' และ')}`);
  }
  for (const el of balance.missing) {
    westernParas.push(`ไม่มีดาวหลักอยู่ในธาตุ${ELEMENTS[el].th} เรื่อง${ELEMENTS[el].theme}จึงอาจเป็นสิ่งที่คุณต้องตั้งใจฝึกมากกว่าเรื่องอื่น`);
  }
  const aspect = tightestAspect(western);
  if (aspect) {
    westernParas.push(`มุมดาวที่ชัดที่สุดในดวงของคุณ: ${PLANET_TH[aspect.bodyA]} กับ ${PLANET_TH[aspect.bodyB]} ${ASPECT_TH[aspect.aspect]} (คลาดจากมุมพอดี ${aspect.orb.toFixed(1)}°)`);
  }
  sections.push({ id: 'western', title: 'โหราศาสตร์ตะวันตก (ดวงกำเนิด)', paragraphs: westernParas.filter(Boolean) });

  // Thai (provisional)
  const thaiParas = ['ส่วนนี้ยังเป็นฉบับทดลอง (provisional): วิธีคำนวณแบบไทยของเรายังรอการตรวจสอบจากผู้เชี่ยวชาญโหราศาสตร์ไทย จึงแสดงเฉพาะตำแหน่งที่คำนวณได้ และยังไม่ตีความเชิงทำนาย'];
  const thaiSun = signsOf(thai, 'Sun');
  const thaiMoon = signsOf(thai, 'Moon');
  if (thai.lagna) thaiParas.push(`ลัคนาแบบไทย (นิรายนะ อายนางศะลาหิรี): ราศี${thai.lagna.sign}`);
  if (thaiSun.length) thaiParas.push(`ดวงอาทิตย์แบบไทยอยู่ราศี${thaiSun.join(' หรือ ราศี')}`);
  if (thaiMoon.length) thaiParas.push(`ดวงจันทร์แบบไทยอยู่ราศี${thaiMoon.join(' หรือ ราศี')}`);
  thaiParas.push('ราศีแบบไทยมักต่างจากแบบตะวันตกราว 1 ราศี เพราะโหราศาสตร์ไทยนับราศีจากกลุ่มดาวจริง (นิรายนะ) ส่วนแบบตะวันตกนับจากฤดูกาล (สายนะ) ห่างกันประมาณ 24 องศา');
  sections.push({ id: 'thai', title: 'โหราศาสตร์ไทย (ฉบับทดลอง)', provisional: true, paragraphs: thaiParas });

  // Tarot
  const tarotParas = [`ไพ่ทาโรต์ 3 ใบสำหรับหัวข้อ${tarot.focusLabel} (ไพ่ตั้งตรงทั้งหมด):`];
  for (const card of tarot.cards) {
    tarotParas.push(`${card.positionLabel}: ${card.nameTh} (${card.name}) ชวนให้นึกถึง${card.reflection} คำถามให้ลองคิดต่อ: ${card.question}`);
  }
  tarotParas.push(tarot.notice);
  sections.push({ id: 'tarot', title: 'ไพ่ทาโรต์', paragraphs: tarotParas });

  // Synthesis
  const nextCard = tarot.cards.find((c) => c.position === 'next_step');
  const synth = [];
  const sunText = sun.length === 1 ? `ดวงอาทิตย์${signTh(sun[0])}` : 'ดวงอาทิตย์ของคุณ';
  if (balance.dominant) {
    synth.push(`${FOCUS_CLOSING[focus]} ${sunText}และธาตุ${ELEMENTS[balance.dominant].th}ที่เด่นในดวง ชี้ว่าคุณมีทุนเดิมด้าน${ELEMENTS[balance.dominant].theme} ลอง${ELEMENTS[balance.dominant].tip}`);
  } else if (balance.tied.length) {
    synth.push(`${FOCUS_CLOSING[focus]} ${sunText}และธาตุ${balance.tied.map((el) => ELEMENTS[el].th).join('กับธาตุ')}ที่มีน้ำหนักพอกันในดวง ชี้ว่าคุณมีวิธีรับมือได้หลายแบบ ลอง${ELEMENTS[balance.tied[0]].tip} หรือ${ELEMENTS[balance.tied[1]].tip}`);
  }
  if (nextCard) synth.push(`ไพ่${nextCard.nameTh}ในตำแหน่งก้าวถัดไปเสริมภาพนี้: ${nextCard.reflection}`);
  if (focus === 'finance') synth.push('เรื่องเงินควรตัดสินใจจากข้อมูลจริงและคำปรึกษาจากผู้เชี่ยวชาญ คำอ่านนี้ใช้เพื่อสะท้อนความคิดเท่านั้น');
  synth.push('ลองเก็บคำถามจากไพ่ไว้ทบทวนในสัปดาห์นี้ แล้วสังเกตว่าคำตอบของคุณเปลี่ยนไปอย่างไร');
  sections.push({ id: 'synthesis', title: 'เชื่อมโยงเป็นภาพเดียว', paragraphs: synth });

  return {
    templateVersion: OVERVIEW_TEMPLATE_VERSION,
    sections,
    facts: {
      western: {
        sun, moon,
        ascendant: western.angles?.ascendant?.sign || null,
        elementCounts: balance.counts,
        tightestAspect: aspect ? { bodyA: aspect.bodyA, bodyB: aspect.bodyB, aspect: aspect.aspect, orb: aspect.orb } : null,
      },
      thai: { status: thai.status, lagna: thai.lagna?.sign || null, sun: thaiSun, moon: thaiMoon, methodology: thai.provenance?.version, validationStatus: thai.provenance?.validationStatus },
      tarot: { orientationMode: tarot.orientationMode, cards: tarot.cards.map((c) => ({ position: c.position, positionLabel: c.positionLabel, cardId: c.cardId, name: c.name, nameTh: c.nameTh, arcana: c.arcana, suit: c.suit, orientation: c.orientation })) },
      // Short labels for the reading screen's summary tiles.
      highlights: [
        { id: 'sun', label: 'ดวงอาทิตย์', value: sun.length ? sun.map(signTh).join(' / ') : null },
        { id: 'moon', label: 'ดวงจันทร์', value: moon.length ? moon.map(signTh).join(' / ') : null },
        { id: 'ascendant', label: 'ลัคนา', value: western.angles?.ascendant ? signTh(western.angles.ascendant.sign) : null },
      ].filter((h) => h.value),
    },
  };
}
