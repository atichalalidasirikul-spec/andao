const $ = (id) => document.getElementById(id);
const token = new URLSearchParams(location.hash.slice(1)).get('r');

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const thaiDate = (iso) => new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });

function render(reading) {
  $('reading-title').textContent = reading.name ? `คำอ่านของคุณ${reading.name}` : 'คำอ่านของคุณ';
  $('reading-sub').textContent = `ภาพรวมดวงกำเนิด · หัวข้อ${reading.focusLabel} · สร้างเมื่อ ${thaiDate(reading.createdAt)}`;
  $('reading-body').innerHTML = reading.sections.map((section) => `
    <section class="reading-section${section.provisional ? ' is-provisional' : ''}" id="sec-${esc(section.id)}">
      <h2>${esc(section.title)}</h2>
      ${section.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}
    </section>`).join('');
  $('expires').textContent = thaiDate(reading.expiresAt);
  const text = `คำอ่าน AnDao ของฉัน: ${location.href}`;
  $('line-share').href = `https://line.me/R/share?text=${encodeURIComponent(text)}`;
  $('reading-actions').hidden = false;
  $('provenance-body').textContent = JSON.stringify({ readingId: reading.readingId, template: reading.templateVersion, ...reading.provenance }, null, 2);
  $('provenance').hidden = false;
}

async function load() {
  if (!token) {
    $('reading-sub').textContent = 'ไม่พบลิงก์คำอ่าน กรุณาเปิดจากลิงก์ที่ได้รับ';
    return;
  }
  try {
    const response = await fetch('/api/reading-view', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'เปิดคำอ่านไม่สำเร็จ');
    render(result.reading);
  } catch (error) {
    $('reading-sub').textContent = error.message || 'ติดต่อระบบไม่ได้ ลองใหม่อีกครั้ง';
  }
}

$('copy-link').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(location.href); $('action-message').textContent = 'คัดลอกลิงก์แล้ว'; }
  catch { $('action-message').textContent = 'คัดลอกไม่ได้ ลองคัดลอกจากแถบที่อยู่ของเบราว์เซอร์'; }
});
$('print').addEventListener('click', () => window.print());

window.addEventListener('hashchange', () => location.reload());
load();
