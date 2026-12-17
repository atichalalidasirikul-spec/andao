import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { EngineInputError } from './common.mjs';

export const TAROT_DECK_VERSION = 'NAVA_REFLECTION_TAROT_V1';

const MAJOR = [
  ['The Fool', 'คนพเนจร', 'การเริ่มต้นด้วยความเปิดใจและความกล้าที่จะลอง', 'หยุดทบทวนความพร้อมและความเสี่ยงก่อนเริ่ม'],
  ['The Magician', 'นักมายากล', 'การนำทักษะและทรัพยากรที่มีมาใช้ให้เกิดผล', 'ตรวจดูว่าคุณกำลังกระจายแรงไปหลายทางเกินไปหรือไม่'],
  ['The High Priestess', 'มหาปุโรหิตหญิง', 'การฟังสัญชาตญาณและให้เวลากับสิ่งที่ยังไม่ชัด', 'ความรู้สึกที่ยังไม่ถูกพูดถึงอาจต้องการพื้นที่'],
  ['The Empress', 'จักรพรรดินี', 'การดูแลสิ่งที่กำลังเติบโตด้วยความเอาใจใส่', 'กลับมาดูแลขอบเขตและพลังงานของตัวเอง'],
  ['The Emperor', 'จักรพรรดิ', 'โครงสร้าง ความรับผิดชอบ และขอบเขตที่ชัดเจน', 'พิจารณาว่ากฎหรือการควบคุมกำลังแน่นเกินไปหรือไม่'],
  ['The Hierophant', 'พระสังฆราช', 'การเรียนรู้จากครู ชุมชน หรือหลักปฏิบัติ', 'ลองตั้งคำถามกับแบบแผนที่รับต่อมา'],
  ['The Lovers', 'คู่รัก', 'การเลือกที่สอดคล้องกับคุณค่าและความสัมพันธ์', 'ความลังเลอาจชี้ว่าคุณค่าบางอย่างยังไม่ลงตัว'],
  ['The Chariot', 'ราชรถ', 'การตั้งทิศทางและประคองแรงขับให้ไปทางเดียวกัน', 'ชะลอเพื่อจัดการแรงดึงที่พาคุณไปคนละทาง'],
  ['Strength', 'พลังใจ', 'ความกล้าหาญที่มาพร้อมความอ่อนโยนและความอดทน', 'ความอ่อนล้าอาจต้องการการพัก มากกว่าการฝืน'],
  ['The Hermit', 'ฤๅษี', 'การถอยมาฟังเสียงของตัวเองและค้นหาความหมาย', 'ระวังการแยกตัวจนไม่ได้รับความช่วยเหลือ'],
  ['Wheel of Fortune', 'วงล้อแห่งโชคชะตา', 'การเปลี่ยนแปลงและจังหวะที่ควรปรับตัว', 'สังเกตสิ่งที่ควบคุมได้ท่ามกลางสิ่งที่เปลี่ยน'],
  ['Justice', 'ความยุติธรรม', 'การตัดสินใจอย่างเป็นธรรมและรับผิดชอบต่อผล', 'ตรวจสอบข้อมูลและมุมมองที่อาจยังไม่ครบ'],
  ['The Hanged Man', 'ผู้ถูกแขวน', 'การหยุดพักเพื่อมองสถานการณ์จากมุมใหม่', 'ถามตัวเองว่าการรอคอยยังมีจุดหมายหรือไม่'],
  ['Death', 'การเปลี่ยนผ่าน', 'การปิดบทหนึ่งเพื่อเปิดพื้นที่ให้การเปลี่ยนแปลง', 'การยึดสิ่งเดิมอาจทำให้การเปลี่ยนผ่านยืดเยื้อ'],
  ['Temperance', 'การปรับสมดุล', 'การผสมผสานสิ่งต่าง ๆ อย่างพอดีและค่อยเป็นค่อยไป', 'หาจังหวะที่สมดุลแทนการเร่งให้ทุกอย่างลงตัว'],
  ['The Devil', 'พันธนาการ', 'การเห็นความผูกพันหรือแรงจูงใจที่กำลังครอบงำ', 'เริ่มคลายวงจรเดิมด้วยทางเลือกเล็ก ๆ ที่ทำได้'],
  ['The Tower', 'หอคอย', 'การเห็นความจริงที่ทำให้ต้องปรับโครงสร้าง', 'เตรียมรับการเปลี่ยนแปลงและยึดสิ่งที่มั่นคงจริง'],
  ['The Star', 'ดวงดาว', 'ความหวัง การฟื้นฟู และการกลับมาเชื่อมกับเป้าหมาย', 'ให้เวลาตัวเองฟื้นแรงและนิยามความหวังใหม่'],
  ['The Moon', 'ดวงจันทร์', 'การสำรวจความรู้สึกและสิ่งที่ยังคลุมเครือ', 'แยกข้อเท็จจริงออกจากความกังวลก่อนตัดสินใจ'],
  ['The Sun', 'ดวงอาทิตย์', 'ความชัดเจน ความอบอุ่น และการแบ่งปันพลัง', 'ลดแรงกดดันที่จะต้องดูสดใสหรือสำเร็จตลอดเวลา'],
  ['Judgement', 'การตื่นรู้', 'การทบทวนบทเรียนและตอบรับการเรียกครั้งใหม่', 'ให้อภัยตัวเองและอย่าตัดสินอดีตซ้ำไม่รู้จบ'],
  ['The World', 'โลก', 'การปิดวงจรอย่างสมบูรณ์และเห็นภาพรวมของการเดินทาง', 'หาสิ่งที่ยังค้างเพื่อให้บทนี้จบลงอย่างตั้งใจ'],
].map(([name, nameTh, upright, reversed], index) => ({ id: `major-${String(index).padStart(2, '0')}`, name, nameTh, arcana: 'major', upright, reversed }));

const SUITS = [
  { id: 'wands', en: 'Wands', th: 'ไม้เท้า', theme: 'แรงบันดาลใจและการลงมือทำ' },
  { id: 'cups', en: 'Cups', th: 'ถ้วย', theme: 'ความรู้สึกและความสัมพันธ์' },
  { id: 'swords', en: 'Swords', th: 'ดาบ', theme: 'ความคิดและการสื่อสาร' },
  { id: 'pentacles', en: 'Pentacles', th: 'เหรียญ', theme: 'งาน ทรัพยากร และชีวิตประจำวัน' },
];
const RANKS = [
  ['Ace', 'เอซ', 'การเริ่มต้นหรือโอกาสใหม่', 'การเริ่มต้นที่ยังขาดพื้นที่หรือความพร้อม'],
  ['Two', 'สอง', 'การประสานทางเลือกและการสร้างสมดุล', 'ความลังเลหรือความสัมพันธ์ที่ต้องปรับจังหวะ'],
  ['Three', 'สาม', 'การเติบโตผ่านความร่วมมือและการแบ่งปัน', 'แผนงานหรือความร่วมมือที่ต้องจัดระบบใหม่'],
  ['Four', 'สี่', 'ความมั่นคงและการสร้างฐานที่ไว้ใจได้', 'ความติดขัดจากความคุ้นเคยหรือการยึดติด'],
  ['Five', 'ห้า', 'ความท้าทายที่เปิดให้เห็นสิ่งสำคัญ', 'การค่อย ๆ คลี่คลายความขัดแย้งหรือความสูญเสีย'],
  ['Six', 'หก', 'การสนับสนุน การแบ่งปัน และการรับรู้สิ่งที่ได้รับ', 'ความไม่สมดุลในการให้และรับ'],
  ['Seven', 'เจ็ด', 'การประเมินทางเลือกก่อนทุ่มแรงต่อ', 'การหลีกเลี่ยงการตัดสินใจหรือการเร่งผลลัพธ์'],
  ['Eight', 'แปด', 'ความก้าวหน้าจากการฝึกฝนและการเคลื่อนไหว', 'การชะลอตัวหรือการทำซ้ำโดยไม่ทบทวน'],
  ['Nine', 'เก้า', 'การเห็นผลจากความพยายามและรู้จักดูแลตัวเอง', 'ความเหนื่อยล้าหรือความสำเร็จที่ยังไม่เติมเต็ม'],
  ['Ten', 'สิบ', 'การเก็บเกี่ยวผลและรับผิดชอบต่อวงจรที่สมบูรณ์', 'ภาระที่มากเกินไปหรือบทที่ควรวางลง'],
  ['Page', 'เพจ', 'ความอยากรู้อยากเห็นและการเรียนรู้สิ่งใหม่', 'การเริ่มต้นที่ต้องการสมาธิและความสม่ำเสมอ'],
  ['Knight', 'อัศวิน', 'การลงมืออย่างมีเป้าหมายและแรงขับที่ชัด', 'ความหุนหันหรือพลังที่กระจายไม่เป็นทิศทาง'],
  ['Queen', 'ราชินี', 'การดูแลและเข้าใจความต้องการของตนกับผู้อื่น', 'การละเลยความต้องการของตัวเองหรือการปิดกั้น'],
  ['King', 'ราชา', 'ความรับผิดชอบและการใช้ประสบการณ์อย่างมั่นคง', 'การควบคุมมากเกินไปหรือการหลบเลี่ยงหน้าที่'],
];

export const TAROT_DECK = [
  ...MAJOR,
  ...SUITS.flatMap((suit) => RANKS.map(([rank, rankTh, upright, reversed], index) => ({
    id: `${suit.id}-${String(index + 1).padStart(2, '0')}`,
    name: `${rank} of ${suit.en}`,
    nameTh: `${rankTh} ${suit.th}`,
    arcana: 'minor',
    suit: suit.id,
    upright: `${upright} โดยเฉพาะด้าน${suit.theme}`,
    reversed: `${reversed} ในเรื่อง${suit.theme}`,
  }))),
];

const FOCI = {
  general: { label: 'ภาพรวมชีวิต', questions: ['ตอนนี้อะไรควรได้รับความใส่ใจ?', 'สถานการณ์ปัจจุบันกำลังสอนอะไร?', 'ก้าวถัดไปที่ทำได้จริงคืออะไร?'] },
  love: { label: 'ความรักและความสัมพันธ์', questions: ['ความต้องการใดควรถูกสื่อสาร?', 'รูปแบบความสัมพันธ์ใดกำลังเกิดขึ้น?', 'ขอบเขตที่ดีต่อใจคืออะไร?'] },
  career: { label: 'งานและธุรกิจ', questions: ['จุดแข็งใดควรนำมาใช้?', 'อุปสรรคใดต้องจัดการก่อน?', 'ก้าวถัดไปในงานคืออะไร?'] },
  finance: { label: 'การเงิน', questions: ['ทรัพยากรใดมีอยู่แล้ว?', 'เรื่องใดควรตรวจสอบให้รอบคอบ?', 'การตัดสินใจใดช่วยเพิ่มความมั่นคง?'] },
};

const POSITIONS = [
  { id: 'past', label: 'สิ่งที่ผ่านมา' },
  { id: 'present', label: 'สิ่งที่กำลังเกิดขึ้น' },
  { id: 'next_step', label: 'ก้าวถัดไป' },
];

function seededRandom(seedHex) {
  let counter = 0;
  let bytes = Buffer.alloc(0);
  let offset = 0;
  return (maxExclusive) => {
    if (!Number.isInteger(maxExclusive) || maxExclusive < 1 || maxExclusive > 0xffffffff) throw new Error('Invalid random bound');
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
    while (true) {
      if (offset + 4 > bytes.length) {
        bytes = createHmac('sha256', Buffer.from(seedHex, 'hex')).update(String(counter++)).digest();
        offset = 0;
      }
      const value = bytes.readUInt32BE(offset);
      offset += 4;
      if (value < limit) return value % maxExclusive;
    }
  };
}

export const TAROT_ORIENTATION_MODES = ['upright_only', 'upright_and_reversed'];
// Approved 31 Dec beta scope: upright cards only. Reversed meanings stay in the deck for a later release.
export const TAROT_DEFAULT_ORIENTATION_MODE = 'upright_only';

export function drawTarot(input = {}) {
  const focus = input.focus || 'general';
  if (!Object.hasOwn(FOCI, focus)) throw new EngineInputError('focus ต้องเป็น general, love, career หรือ finance');
  const orientationMode = input.orientationMode || TAROT_DEFAULT_ORIENTATION_MODE;
  if (!TAROT_ORIENTATION_MODES.includes(orientationMode)) throw new EngineInputError('orientationMode ต้องเป็น upright_only หรือ upright_and_reversed');
  return drawTarotFromSeed({ focus, orientationMode, seed: randomBytes(32).toString('hex'), drawId: randomUUID(), drawnAt: new Date().toISOString() });
}

// Deterministic: the same seed, focus and mode always give the same cards, so a saved reading can be shown again.
export function validatePicks(picks, deckSize = TAROT_DECK.length) {
  if (picks === undefined || picks === null) return null;
  if (!Array.isArray(picks) || picks.length !== 3) throw new EngineInputError('กรุณาเลือกไพ่ให้ครบ 3 ใบ');
  if (!picks.every((n) => Number.isInteger(n) && n >= 0 && n < deckSize) || new Set(picks).size !== 3) {
    throw new EngineInputError('ไพ่ที่เลือกไม่ถูกต้อง');
  }
  return picks;
}

// The deck is shuffled from the seed, face down; picks are the places in that shuffled
// deck the reader chose (0 to 77). Without picks, the top three cards are used.
export function drawTarotFromSeed({ focus = 'general', orientationMode = TAROT_DEFAULT_ORIENTATION_MODE, seed, drawId, drawnAt, picks }) {
  if (!Object.hasOwn(FOCI, focus)) throw new EngineInputError('focus ต้องเป็น general, love, career หรือ finance');
  if (!TAROT_ORIENTATION_MODES.includes(orientationMode)) throw new EngineInputError('orientationMode ไม่รองรับ');
  if (typeof seed !== 'string' || !/^[a-f0-9]{64}$/.test(seed)) throw new EngineInputError('seed ไม่ถูกต้อง');
  const randomInt = seededRandom(seed);
  const deck = [...TAROT_DECK];
  for (let index = deck.length - 1; index > 0; index -= 1) {
    const other = randomInt(index + 1);
    [deck[index], deck[other]] = [deck[other], deck[index]];
  }
  const chosen = validatePicks(picks) || [0, 1, 2];
  const cards = POSITIONS.map((position, index) => {
    const card = deck[chosen[index]];
    const reversed = orientationMode === 'upright_and_reversed' && randomInt(2) === 1;
    return {
      position: position.id,
      positionLabel: position.label,
      cardId: card.id,
      name: card.name,
      nameTh: card.nameTh,
      arcana: card.arcana,
      suit: card.suit || null,
      orientation: reversed ? 'reversed' : 'upright',
      reflection: reversed ? card.reversed : card.upright,
      question: FOCI[focus].questions[index],
    };
  });

  return {
    discipline: 'tarot',
    status: 'DRAWN',
    focus,
    focusLabel: FOCI[focus].label,
    spread: 'THREE_CARD_REFLECTION_V1',
    deckVersion: TAROT_DECK_VERSION,
    orientationMode,
    cards,
    notice: 'ไพ่เป็นเครื่องมือสะท้อนความคิด ไม่ใช่การรับประกันเหตุการณ์ในอนาคต',
    audit: {
      drawId: drawId || null,
      algorithm: 'NAVA_HMAC_SHA256_FISHER_YATES_V1',
      orientationMode,
      seed,
      deckCardCount: deck.length,
      picks: picks ? chosen : null,
      drawnAt: drawnAt || null,
    },
  };
}
