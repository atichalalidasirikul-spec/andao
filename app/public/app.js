const readinessCopy = document.querySelector('#readiness-copy');
const form = document.querySelector('#reading-form');
const formMessage = document.querySelector('#form-message');

async function loadStatus() {
  if (location.protocol === 'file:') {
    readinessCopy.textContent = 'ตัวอย่างหน้าเว็บ · เปิดผ่านเซิร์ฟเวอร์เพื่อเชื่อมต่อระบบอ่านดวง';
    return;
  }
  try {
    const response = await fetch('/api/status');
    const status = await response.json();
    const ready = Object.values(status.engines).every((engine) => engine.state === 'ready');
    readinessCopy.textContent = ready
      ? 'ระบบอ่านดวงพร้อมให้บริการ ตรวจสอบแพ็กเกจและเริ่มต้นได้เลย'
      : 'ระบบกำลังเตรียมเครื่องคำนวณและตรวจสอบหลักเกณฑ์ ก่อนเปิดรับคำอ่าน';
  } catch {
    readinessCopy.textContent = 'ไม่สามารถตรวจสอบสถานะระบบได้ในขณะนี้';
  }
}

document.querySelectorAll('[data-focus]').forEach((link) => {
  link.addEventListener('click', () => {
    const select = document.querySelector('#focus');
    select.value = link.dataset.focus;
  });
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (location.protocol === 'file:') {
    formMessage.textContent = 'นี่คือตัวอย่างหน้าเว็บ · เปิดผ่านเซิร์ฟเวอร์เพื่อส่งคำขออ่านดวง';
    return;
  }
  formMessage.textContent = 'กำลังตรวจสอบความพร้อม…';
  const data = new FormData(form);
  try {
    const response = await fetch('/api/readings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ focus: data.get('focus'), birthDate: data.get('birthDate') || undefined }),
    });
    const result = await response.json();
    formMessage.textContent = result.error || 'ตรวจสอบแล้ว';
  } catch {
    formMessage.textContent = 'ติดต่อระบบไม่ได้ ลองใหม่อีกครั้ง';
  }
});

loadStatus();
