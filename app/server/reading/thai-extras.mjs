// Thai cultural details that readers expect alongside the chart: birth weekday
// (Thai day runs sunrise to sunrise, Wednesday night is Rahu), weekday colour,
// the weekday planet's number, the year animal and the Buddhist Era year.
// These are traditions, not calculations, and the reading labels them that way.

const WEEKDAYS = [
  { key: 'sunday', th: 'วันอาทิตย์', planet: 'ดวงอาทิตย์', number: 1, colour: 'แดง' },
  { key: 'monday', th: 'วันจันทร์', planet: 'ดวงจันทร์', number: 2, colour: 'เหลือง' },
  { key: 'tuesday', th: 'วันอังคาร', planet: 'ดาวอังคาร', number: 3, colour: 'ชมพู' },
  { key: 'wednesday', th: 'วันพุธ (กลางวัน)', planet: 'ดาวพุธ', number: 4, colour: 'เขียว' },
  { key: 'thursday', th: 'วันพฤหัสบดี', planet: 'ดาวพฤหัสบดี', number: 5, colour: 'ส้ม' },
  { key: 'friday', th: 'วันศุกร์', planet: 'ดาวศุกร์', number: 6, colour: 'ฟ้า' },
  { key: 'saturday', th: 'วันเสาร์', planet: 'ดาวเสาร์', number: 7, colour: 'ม่วง' },
];
const RAHU = { key: 'wednesday_night', th: 'วันพุธ (กลางคืน / ราหู)', planet: 'ราหู', number: 8, colour: 'เทาเข้ม' };

const ANIMALS = ['ชวด', 'ฉลู', 'ขาล', 'เถาะ', 'มะโรง', 'มะเส็ง', 'มะเมีย', 'มะแม', 'วอก', 'ระกา', 'จอ', 'กุน'];

export function thaiBirthDay(birthDate, birthTime) {
  const [year, month, day] = birthDate.split('-').map(Number);
  let weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const notes = [];
  if (!birthTime) {
    notes.push('ไม่ทราบเวลาเกิด จึงใช้วันตามปฏิทิน');
    return { ...WEEKDAYS[weekday], notes };
  }
  const [hour] = birthTime.split(':').map(Number);
  if (hour < 6) {
    // Thai tradition: the day changes at sunrise, so before about 06:00 is still the previous day.
    weekday = (weekday + 6) % 7;
    notes.push('เกิดก่อนพระอาทิตย์ขึ้น ตามธรรมเนียมไทยจึงนับเป็นวันก่อนหน้า');
  } else if (weekday === 3 && hour >= 18) {
    notes.push('เกิดวันพุธหลัง 18:00 ตามธรรมเนียมไทยนับเป็นพุธกลางคืน (ราหู)');
    return { ...RAHU, notes };
  }
  return { ...WEEKDAYS[weekday], notes };
}

export function thaiYearAnimal(birthDate) {
  const [year, month, day] = birthDate.split('-').map(Number);
  // Approximate change at 4 February (start of spring); births in January and early
  // February are borderline and flagged.
  const animalYear = month < 2 || (month === 2 && day < 4) ? year - 1 : year;
  const borderline = month === 1 || (month === 2 && day < 20);
  return { animal: ANIMALS[(((animalYear - 4) % 12) + 12) % 12], borderline };
}

export function buddhistYear(gregorianYear) {
  return gregorianYear + 543;
}

export function thaiExtras({ birthDate, birthTime }) {
  const day = thaiBirthDay(birthDate, birthTime);
  const animal = thaiYearAnimal(birthDate);
  return {
    birthWeekday: day.th,
    weekdayPlanet: day.planet,
    weekdayNumber: day.number,
    weekdayColour: day.colour,
    yearAnimal: animal.animal,
    yearAnimalBorderline: animal.borderline,
    birthYearBE: buddhistYear(Number(birthDate.slice(0, 4))),
    notes: day.notes,
    basis: 'ธรรมเนียมไทย (สีและเลขประจำวันเกิด ปีนักษัตร) ไม่ได้มาจากการคำนวณดาว',
  };
}
