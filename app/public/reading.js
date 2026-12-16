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

const MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

function yearGraph(written) {
  if (!Array.isArray(written.monthTones) || written.monthTones.length !== 12) return '';
  const bars = written.monthTones.map((tone, i) => {
    const height = Math.round(Math.abs(tone) / 3 * 46) + 4;
    const kind = tone > 0 ? 'up' : tone < 0 ? 'down' : 'flat';
    return `<div class="yg-col"><div class="yg-half yg-top">${tone > 0 ? `<span class="yg-bar ${kind}" style="height:${height}px"></span>` : ''}</div><div class="yg-half yg-bottom">${tone < 0 ? `<span class="yg-bar ${kind}" style="height:${height}px"></span>` : tone === 0 ? '<span class="yg-bar flat"></span>' : ''}</div><span class="yg-label">${MONTHS_SHORT[i]}</span></div>`;
  }).join('');
  return `<section class="reading-section year-graph" aria-label="ภาพรวมรายเดือนปี ${esc(written.yearBE)}">
    <h2>ดวงปี ${esc(written.yearBE)} แบบเห็นในภาพเดียว</h2>
    <div class="yg">${bars}</div>
    <p class="yg-note">แท่งขึ้นคือเดือนที่ดาวเกื้อหนุน แท่งลงคือเดือนที่ควรวางแผนให้รอบคอบ คำนวณจากตำแหน่งดาวจริงเทียบกับดวงกำเนิดของคุณ</p>
  </section>`;
}

function renderWritten(reading, written) {
  $('reading-sub').textContent = `คำอ่านฉบับเต็ม · ดวงปี ${written.yearBE} · หัวข้อ${reading.focusLabel} · สร้างเมื่อ ${thaiDate(reading.createdAt)}`;
  $('reading-body').innerHTML = yearGraph(written) + written.sections.map((section) => `
    <section class="reading-section${section.id === 'verse' ? ' verse' : ''}" id="sec-${esc(section.id)}">
      <h2>${esc(section.title)}</h2>
      ${section.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}
      ${section.id === 'verse' ? `<p class="verse-lines">${section.bullets.map(esc).join('<br>')}</p>` : section.bullets.length ? `<ul>${section.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
    </section>`).join('') + `
    <section class="reading-section is-provisional" id="sec-note">
      <p>ตำแหน่งดาว ช่วงเวลา และไพ่ทั้งหมดมาจากการคำนวณของ AnDao ส่วนถ้อยคำเรียบเรียงโดย AI คำอ่านนี้มีไว้เพื่อการสะท้อนตนเองและความบันเทิง ไม่ใช่คำทำนายที่แน่นอน การตัดสินใจทุกอย่างเป็นของคุณ ส่วนโหราศาสตร์ไทยยังอยู่ระหว่างตรวจสอบ</p>
    </section>`;
  $('provenance-body').textContent = JSON.stringify({ readingId: reading.readingId, writer: written.writerVersion, model: written.model, year: written.year, ...reading.provenance }, null, 2);
}

async function writeFull(reading) {
  const note = document.createElement('p');
  note.className = 'reading-writing';
  note.setAttribute('aria-live', 'polite');
  note.textContent = 'กำลังเขียนคำอ่านฉบับเต็มสำหรับคุณโดยเฉพาะ ใช้เวลาราว 1–2 นาที ระหว่างนี้อ่านภาพรวมด้านล่างไปก่อนได้';
  $('reading-body').prepend(note);
  try {
    const response = await fetch('/api/reading-write', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    renderWritten(reading, result.written);
  } catch {
    note.textContent = 'ยังเขียนคำอ่านฉบับเต็มไม่สำเร็จ ลองเปิดลิงก์นี้ใหม่ภายหลัง ระหว่างนี้ดูภาพรวมด้านล่างได้';
  }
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
    if (result.written) renderWritten(result.reading, result.written);
    else if (result.writer === 'available') writeFull(result.reading);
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
