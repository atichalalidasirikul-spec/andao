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
  เมษ: 'Mars', พฤษภ: 'Venus', เมถุน: 'Mercury', กรกฎ: 'Moon', สิงห์: 'Sun', กันย์: 'Mercury',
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

// Plain template text, used when the Claude writer is not available.
export function thaiReadingParagraphs(facts) {
  if (!facts) return [];
  const out = [];
  if (!facts.timed) {
    out.push('ไม่ทราบเวลาเกิด จึงยังตั้งลัคนาและเรือนชะตาแบบไทยไม่ได้ ส่วนนี้จึงดูได้เฉพาะดาวที่อยู่ในราศีเด่น');
  } else {
    out.push(`ลัคนาของคุณแบบไทยอยู่ราศี${facts.lagna} ลัคนาคือจุดตั้งต้นของดวง บอกว่าคุณ "ออกตัว" กับโลกอย่างไร และใช้นับเรือนชะตาทั้งสิบสองเรือน`);
    const lord = facts.lagnaLord;
    if (lord) {
      const co = lord.coRuler ? ` (ตำราไทยบางสายนับ${lord.coRuler}เป็นเจ้าเรือนร่วม)` : '';
      out.push(`ดาว${lord.planet}เป็นเจ้าเรือนลัคนา${co} และไปอยู่เรือน${lord.houseName} (เรือนที่ ${lord.house}) ซึ่งเป็นเรือนของ${lord.houseMeaning} โหรไทยมักอ่านว่าเรื่องในเรือนนี้คือสิ่งที่ชีวิตคุณวนกลับมาให้ความสำคัญเสมอ`);
    }
    const busy = facts.houses.filter((h) => h.planets.length >= 2);
    for (const h of busy) out.push(`เรือน${h.name} (${h.meaning}) มีดาว${h.planets.join(' ')}อยู่รวมกัน เรื่องของเรือนนี้จึงเป็นเรื่องที่มีน้ำหนักในดวงของคุณ`);
  }
  for (const p of facts.planets.filter((x) => x.dignity)) {
    const where = p.houseName ? ` ในเรือน${p.houseName}` : '';
    if (p.dignity === 'เกษตร') out.push(`ดาว${p.planet}อยู่ราศี${p.sign}ซึ่งเป็นบ้านของตัวเอง (เกษตร)${where} ดาวดวงนี้จึงทำงานได้เต็มที่และเป็นจุดแข็ง`);
    if (p.dignity === 'อุจจ์') out.push(`ดาว${p.planet}เป็นอุจจ์ในราศี${p.sign}${where} ถือเป็นดาวที่มีกำลังมาก ส่งเสริมเรื่องของดาวนี้ให้เด่นขึ้น`);
    if (p.dignity === 'นิจ') out.push(`ดาว${p.planet}เป็นนิจในราศี${p.sign}${where} ไม่ได้แปลว่าร้าย แต่เรื่องของดาวนี้มักต้องใช้ความเข้าใจตัวเองมากกว่าคนอื่น และเติบโตได้ดีเมื่อใส่ใจตรงนี้`);
  }
  return out;
}
