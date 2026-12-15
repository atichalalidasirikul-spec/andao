import { json } from '../server/vercel-api.mjs';

export async function POST(request) {
  let input;
  try {
    input = await request.json();
  } catch {
    return json(400, { error: 'ข้อมูลคำขอไม่ถูกต้อง' });
  }
  if (!input?.focus || !['general', 'love', 'career', 'finance'].includes(input.focus)) {
    return json(400, { error: 'กรุณาเลือกหัวข้อที่ต้องการอ่าน' });
  }
  return json(503, {
    error: 'ระบบคำนวณและตรวจสอบความพร้อมก่อนเปิดให้บริการ',
    blockers: ['western_engine_not_configured', 'tarot_engine_not_configured', 'thai_methodology_provisional'],
  });
}
