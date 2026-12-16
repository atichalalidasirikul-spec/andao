import { BIRTH_PLACES } from './places.mjs';

const readinessCopy = document.querySelector('#readiness-copy');
const form = document.querySelector('#reading-form');
const formMessage = document.querySelector('#form-message');
const accuracy = document.querySelector('#accuracy');
const timeField = document.querySelector('#time-field');
const place = document.querySelector('#place');
const otherPlace = document.querySelector('#other-place');
const submit = form.querySelector('button[type="submit"]');

place.innerHTML = BIRTH_PLACES.map((p) => `<option value="${p.id}">${p.th}</option>`).join('') + '<option value="other">ที่อื่น (ใส่พิกัดเอง)</option>';

const invite = new URLSearchParams(location.search).get('invite');
if (invite && /[A-Za-z0-9]{4,}/.test(invite) && !/[<>]/.test(invite)) document.querySelector('#invite').value = invite.trim();

accuracy.addEventListener('change', () => { timeField.hidden = accuracy.value === 'unknown'; });
place.addEventListener('change', () => { otherPlace.hidden = place.value !== 'other'; });

document.querySelectorAll('[data-focus]').forEach((link) => {
  link.addEventListener('click', () => { document.querySelector('#focus').value = link.dataset.focus; });
});

async function loadStatus() {
  if (location.protocol === 'file:') {
    readinessCopy.textContent = 'ตัวอย่างหน้าเว็บ · เปิดผ่านเซิร์ฟเวอร์เพื่อเชื่อมต่อระบบอ่านดวง';
    return;
  }
  try {
    const status = await (await fetch('/api/status')).json();
    const state = status.beta?.state;
    readinessCopy.textContent = state === 'ready'
      ? 'เบต้าฟรีเปิดแล้วสำหรับผู้ได้รับเชิญ · ส่วนโหราศาสตร์ไทยยังเป็นฉบับทดลอง'
      : 'ระบบกำลังเตรียมเปิดเบต้าสำหรับผู้ได้รับเชิญ';
  } catch {
    readinessCopy.textContent = 'ไม่สามารถตรวจสอบสถานะระบบได้ในขณะนี้';
  }
}

function payload() {
  const data = new FormData(form);
  const body = {
    inviteCode: data.get('inviteCode')?.trim(),
    name: data.get('name')?.trim() || undefined,
    focus: data.get('focus'),
    birthDate: data.get('birthDate'),
    birthTimeAccuracy: data.get('birthTimeAccuracy'),
    placeId: data.get('placeId'),
    consent: document.querySelector('#consent').checked,
  };
  if (body.birthTimeAccuracy !== 'unknown') body.birthTime = data.get('birthTime') || undefined;
  if (body.placeId === 'other') {
    body.latitude = Number(data.get('latitude'));
    body.longitude = Number(data.get('longitude'));
    body.timeZone = data.get('timeZone')?.trim();
  }
  return body;
}

function localCheck(body) {
  if (!body.inviteCode) return 'กรุณากรอกรหัสเชิญ';
  if (!body.birthDate) return 'กรุณาระบุวันเกิด';
  if (body.birthTimeAccuracy !== 'unknown' && !body.birthTime) return 'กรุณาระบุเวลาเกิด หรือเลือก “ไม่ทราบเวลาเกิด”';
  if (!body.consent) return 'กรุณาทำเครื่องหมายยินยอมก่อนสร้างคำอ่าน';
  return null;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (location.protocol === 'file:') {
    formMessage.textContent = 'นี่คือตัวอย่างหน้าเว็บ · เปิดผ่านเซิร์ฟเวอร์เพื่อสร้างคำอ่าน';
    return;
  }
  const body = payload();
  const problem = localCheck(body);
  if (problem) { formMessage.textContent = problem; return; }
  submit.disabled = true;
  formMessage.textContent = 'กำลังคำนวณดวงและเปิดไพ่ของคุณ…';
  try {
    const response = await fetch('/api/readings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'สร้างคำอ่านไม่สำเร็จ');
    location.href = result.path;
  } catch (error) {
    formMessage.textContent = error.message || 'ติดต่อระบบไม่ได้ ลองใหม่อีกครั้ง';
    submit.disabled = false;
  }
});

loadStatus();
