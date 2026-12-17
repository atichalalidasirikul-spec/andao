import { SIGN_VOICE, THAI_SIGN_TO_TROPICAL, THAI_PLANET_KEY, THAI_PLANET_SHORT, LORD_IN_HOUSE } from './voice.mjs';

// Reads the Thai (sidereal, whole-sign) chart the way Thai astrologers talk about it:
// ลัคนา, the twelve เรือน from ตนุ to วินาศ, the lord of the ลัคนา and where it sits,
// and planets in their own sign (เกษตร), exaltation (อุจจ์) or fall (นิจ).
// Still provisional until a Thai astrologer reviews it; the text says so.

const PLANET_TH = {
  Sun: 'อาทิตย์', Moon: 'จันทร์', Mars: 'อังคาร', Mercury: 'พุธ', Jupiter: 'พฤหัสบดี',
  Venus: 'ศุกร์', Saturn: 'เสาร์', Rahu: 'ราหู', Ketu: 'เกตุ',
};
const PLANET_NUMBER = { Sun: 1, Moon: 2, Mars: 3, Mercury: 4, Jupiter: 5, Venus: 6, Saturn: 7, Rahu: 8, Ketu: 9 };

export const THAI_HOUSES = [
  { name: 'ตนุ', meaning: 'ตัวตน บุคลิก และสุขภาพโดยรวม' },
  { name: 'กดุมภะ', meaning: 'เงินทอง รายได้ และของมีค่า' },
  { name: 'สหัชชะ', meaning: 'เพื่อน พี่น้อง การติดต่อ และการเดินทางใกล้' },
  { name: 'พันธุ', meaning: 'บ้าน ครอบครัว พ่อแม่ และที่ดิน' },
  { name: 'ปุตตะ', meaning: 'ลูก ลูกน้อง ความคิดสร้างสรรค์ และความรักแบบหวานใจ' },
  { name: 'อริ', meaning: 'อุปสรรค งานประจำ การแข่งขัน และการดูแลตัวเอง' },
  { name: 'ปัตนิ', meaning: 'คู่ครอง คู่ค้า และหุ้นส่วน' },
  { name: 'มรณะ', meaning: 'การเปลี่ยนแปลงลึก ๆ เรื่องที่ซ่อนอยู่ และทรัพย์ร่วม' },
  { name: 'ศุภะ', meaning: 'ผู้ใหญ่ ความเชื่อ บุญ และการเดินทางไกล' },
  { name: 'กัมมะ', meaning: 'การงาน หน้าที่ และชื่อเสียง' },
  { name: 'ลาภะ', meaning: 'โชคลาภ ผลตอบแทน และเครือข่ายคนรู้จัก' },
  { name: 'วินาศ', meaning: 'การปล่อยวาง ค่าใช้จ่าย และโลกภายในใจ' },
];

// เกษตร (own sign). กุมภ์ is read with เสาร์ here; many Thai texts also give it to ราหู.
const RULER = {
  เมษ: 'Mars', พฤษภ: 'Venus', มิถุน: 'Mercury', กรกฎ: 'Moon', สิงห์: 'Sun', กันย์: 'Mercury',
  ตุล: 'Venus', พิจิก: 'Mars', ธนู: 'Jupiter', มกร: 'Saturn', กุมภ์: 'Saturn', มีน: 'Jupiter',
};
const CO_RULER = { กุมภ์: 'Rahu' };
const EXALTED = { Sun: 'เมษ', Moon: 'พฤษภ', Mars: 'มกร', Mercury: 'กันย์', Jupiter: 'กรกฎ', Venus: 'มีน', Saturn: 'ตุล' };
const FALLEN = { Sun: 'ตุล', Moon: 'พิจิก', Mars: 'กรกฎ', Mercury: 'มีน', Jupiter: 'มกร', Venus: 'กันย์', Saturn: 'เมษ' };

function dignity(body, sign) {
  if (RULER[sign] === body || CO_RULER[sign] === body) return 'เกษตร';
  if (EXALTED[body] === sign) return 'อุจจ์';
  if (FALLEN[body] === sign) return 'นิจ';
  return null;
}

export function buildThaiFacts(thai) {
  if (!thai?.positions) return null;
  const timed = Boolean(thai.lagna);
  const placed = thai.positions.filter((p) => p.sign && PLANET_TH[p.body]);
  const planets = placed.map((p) => ({
    planet: PLANET_TH[p.body],
    number: PLANET_NUMBER[p.body],
    sign: p.sign,
    house: timed ? p.house : null,
    houseName: timed ? THAI_HOUSES[p.house - 1].name : null,
    retrograde: Boolean(p.retrograde),
    dignity: dignity(p.body, p.sign),
  }));
  if (!timed) return { timed, lagna: null, planets, houses: null, lagnaLord: null };
  const lordBody = RULER[thai.lagna.sign];
  const lord = placed.find((p) => p.body === lordBody);
  const houses = THAI_HOUSES.map((h, i) => ({
    house: i + 1,
    name: h.name,
    meaning: h.meaning,
    sign: thai.houses?.[i]?.sign ?? null,
    planets: planets.filter((p) => p.house === i + 1).map((p) => p.planet),
  }));
  return {
    timed,
    lagna: thai.lagna.sign,
    lagnaLord: lord ? {
      planet: PLANET_TH[lordBody],
      coRuler: CO_RULER[thai.lagna.sign] ? PLANET_TH[CO_RULER[thai.lagna.sign]] : null,
      sign: lord.sign,
      house: lord.house,
      houseName: THAI_HOUSES[lord.house - 1].name,
      houseMeaning: THAI_HOUSES[lord.house - 1].meaning,
    } : null,
    planets,
    houses,
  };
}

const joinTh = (items) => (items.length <= 1 ? items.join('') : items.length === 2 ? `${items[0]}กับ${items[1]}` : `${items.slice(0, -1).join(' ')} และ${items[items.length - 1]}`);

// Plain template text, used when the Claude writer is not available.
// Each paragraph names what it rests on (ลัคนา, a เรือน, a dignity), then says what it means.
export function thaiReadingParagraphs(facts) {
  if (!facts) return [];
  const out = [];
  if (!facts.timed) {
    out.push('ไม่ทราบเวลาเกิด จึงยังตั้งลัคนาและเรือนชะตาแบบไทยไม่ได้ ส่วนนี้จึงดูได้เฉพาะดาวที่อยู่ในราศีเด่น');
  } else {
    const trop = THAI_SIGN_TO_TROPICAL[facts.lagna];
    const voice = SIGN_VOICE[trop];
    out.push(`ลัคนาแบบไทยของคุณอยู่ราศี${facts.lagna} โหรไทยตั้งทั้งดวงจากจุดนี้ คนลัคนา${facts.lagna}มักถูกมองว่า${voice.style} ส่วนข้างในเป็นคนที่${voice.core}`);
    const lord = facts.lagnaLord;
    if (lord) {
      const co = lord.coRuler ? ` (บางตำรานับ${lord.coRuler}เป็นเจ้าเรือนร่วมด้วย)` : '';
      out.push(`เจ้าเรือนลัคนาคือดาว${lord.planet}${co} ไปอยู่เรือน${lord.houseName} เรือนของ${lord.houseMeaning} ${LORD_IN_HOUSE[lord.house - 1]}`);
    }
    const busy = facts.houses.filter((h) => h.planets.length >= 2).sort((a, b) => b.planets.length - a.planets.length).slice(0, 3);
    for (const h of busy) {
      const keys = h.planets.map((p) => THAI_PLANET_SHORT[p]).filter(Boolean);
      out.push(`เรือน${h.name} (${h.meaning}) มีดาว${joinTh(h.planets)}อยู่ด้วยกัน เรื่องนี้ในชีวิตคุณจึงมีทั้ง${joinTh(keys)}ปนกันอยู่ และเป็นเรือนที่มีน้ำหนักมากในดวง`);
    }
  }
  for (const p of facts.planets.filter((x) => x.dignity)) {
    const where = p.houseName ? ` ในเรือน${p.houseName}` : '';
    const key = THAI_PLANET_KEY[p.planet];
    if (p.dignity === 'เกษตร') out.push(`ดาว${p.planet}อยู่ราศี${p.sign}ซึ่งเป็นบ้านของตัวเอง (เกษตร)${where} เรื่อง${key}จึงทำงานได้เต็มกำลังและเป็นจุดแข็งของคุณ`);
    if (p.dignity === 'อุจจ์') out.push(`ดาว${p.planet}เป็นอุจจ์ในราศี${p.sign}${where} คือดาวที่มีกำลังมากที่สุดตำแหน่งหนึ่ง เรื่อง${key}จึงเด่นเป็นพิเศษในดวงคุณ`);
    if (p.dignity === 'นิจ') out.push(`ดาว${p.planet}เป็นนิจในราศี${p.sign}${where} ไม่ได้แปลว่าร้าย แต่เรื่อง${key}มักไม่ได้มาง่าย ต้องเข้าใจตัวเองมากกว่าคนอื่น และคนที่ผ่านจุดนี้มาได้มักลึกซึ้งกว่าคนทั่วไป`);
  }
  return out;
}
