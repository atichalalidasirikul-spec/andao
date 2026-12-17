const $ = (id) => document.getElementById(id);
const token = new URLSearchParams(location.hash.slice(1)).get('r');

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const thaiDate = (iso) => new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });

// ---------- Tarot card faces ----------
const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];
const COURT = { 11: 'P', 12: 'Kn', 13: 'Q', 14: 'K' };
const GLYPHS = {
  major: '<path d="M20 4 L24 16 L36 20 L24 24 L20 36 L16 24 L4 20 L16 16 Z" fill="#EDBE55"/>',
  wands: '<g fill="none" stroke="#EDBE55" stroke-width="2" stroke-linecap="round"><path d="M12 34 L28 6"/><path d="M26 10 L31 9"/><path d="M24 14 L29 15"/></g>',
  cups: '<g fill="none" stroke="#EDBE55" stroke-width="2" stroke-linecap="round"><path d="M10 8 H30 C30 20 26 24 20 24 C14 24 10 20 10 8 Z"/><path d="M20 24 V33"/><path d="M14 33 H26"/></g>',
  swords: '<g fill="none" stroke="#EDBE55" stroke-width="2" stroke-linecap="round"><path d="M20 4 V28"/><path d="M13 28 H27"/><path d="M20 28 V35"/></g>',
  pentacles: '<g fill="none" stroke="#EDBE55" stroke-width="2"><circle cx="20" cy="20" r="14"/><path d="M20 9 L23 17 L31 17 L25 22 L27 30 L20 25 L13 30 L15 22 L9 17 L17 17 Z"/></g>',
};

function cardNumber(card) {
  const n = Number(String(card.cardId).split('-').pop());
  if (card.arcana === 'major') return ROMAN[n] ?? '';
  return COURT[n] || String(n);
}

function tarotRow(cards = []) {
  if (!cards.length) return '';
  return `<div class="tarot-row">${cards.map((card) => `
    <figure class="tarot-card" data-open="false">
      <div class="tarot-face" aria-hidden="true">
        <span class="num">${esc(cardNumber(card))}</span>
        <svg viewBox="0 0 40 40">${GLYPHS[card.arcana === 'major' ? 'major' : card.suit] || GLYPHS.major}</svg>
        <span class="name">${esc(card.nameTh)}</span>
      </div>
      <figcaption>${esc(card.positionLabel)}<span class="visually-hidden">: ${esc(card.nameTh)} (${esc(card.name)})</span></figcaption>
    </figure>`).join('')}</div>`;
}

// ---------- Sections ----------
const TABS = [
  { id: 'synthesis', label: 'สรุป' },
  { id: 'tarot', label: 'ทาโรต์' },
  { id: 'western', label: 'ตะวันตก' },
  { id: 'thai', label: 'ไทย' },
];
const TITLES = { synthesis: 'เชื่อมโยงเป็นภาพเดียว', tarot: 'ไพ่ทาโรต์ 3 ใบ', western: 'ดวงดาวตะวันตก', thai: 'โหราศาสตร์ไทย' };

function sectionHtml(section, reading) {
  const paragraphs = section.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('');
  const title = TITLES[section.id] || section.title;
  if (section.id === 'synthesis') {
    return `<section class="r-section r-summary" id="sec-synthesis"><h2>${esc(title)}</h2>${paragraphs}</section>`;
  }
  if (section.id === 'tarot') {
    const [lead, ...rest] = section.paragraphs;
    const notice = rest.pop();
    return `<section class="r-section" id="sec-tarot"><h2>${esc(title)}</h2>
      ${tarotRow(reading.facts?.tarot?.cards)}
      ${rest.map((p) => `<p>${esc(p)}</p>`).join('')}
      <p class="small">${esc(lead)} ${esc(notice)}</p></section>`;
  }
  if (section.provisional) {
    const [note, ...rest] = section.paragraphs;
    return `<section class="r-section" id="sec-${esc(section.id)}">
      <div class="r-head"><h2>${esc(title)}</h2><span class="badge-trial">ฉบับทดลอง</span></div>
      ${rest.map((p) => `<p>${esc(p)}</p>`).join('')}
      <p class="small">${esc(note)}</p></section>`;
  }
  return `<section class="r-section" id="sec-${esc(section.id)}"><h2>${esc(title)}</h2>${paragraphs}</section>`;
}

function render(reading) {
  document.title = 'คำอ่านของคุณ — AnDao';
  $('reading-title').textContent = reading.name ? `คำอ่านของคุณ${reading.name}` : 'คำอ่านของคุณ';
  $('reading-sub').textContent = `หัวข้อ${reading.focusLabel} · สร้างเมื่อ ${thaiDate(reading.createdAt)}`;

  const highlights = reading.facts?.highlights || [];
  if (highlights.length) {
    $('highlights').innerHTML = highlights.map((h) => `<div class="highlight"><span>${esc(h.label)}</span><strong>${esc(h.value)}</strong></div>`).join('');
    $('highlights').hidden = false;
  }

  const byId = Object.fromEntries(reading.sections.map((s) => [s.id, s]));
  const ordered = ['synthesis', 'tarot', 'western', 'thai'].map((id) => byId[id]).filter(Boolean);
  const others = reading.sections.filter((s) => !['synthesis', 'tarot', 'western', 'thai', 'intro'].includes(s.id));
  const intro = byId.intro;
  const provenance = JSON.stringify({ readingId: reading.readingId, template: reading.templateVersion, ...reading.provenance }, null, 2);

  $('reading-body').innerHTML = [...ordered, ...others].map((s) => sectionHtml(s, reading)).join('')
    + (intro ? `<details class="disclosure"><summary>ก่อนเริ่มอ่าน</summary>${intro.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}</details>` : '')
    + `<details class="disclosure"><summary>วิธีคำนวณและเวอร์ชัน</summary><pre>${esc(provenance)}</pre></details>`;

  const tabs = TABS.filter((t) => byId[t.id]);
  $('tabs').innerHTML = tabs.map((t, i) => `<a href="#sec-${t.id}" data-tab="${t.id}"${i === 0 ? ' aria-current="true"' : ''}>${t.label}</a>`).join('');
  $('tabs').hidden = false;
  wireTabs(tabs);

  $('expires').textContent = thaiDate(reading.expiresAt);
  const lineUrl = `https://line.me/R/share?text=${encodeURIComponent(`คำอ่าน AnDao ของฉัน: ${location.href}`)}`;
  $('line-share').href = lineUrl;
  $('sheet-line').href = lineUrl;
  $('reading-dock').hidden = false;
  $('open-sheet-top').hidden = false;

  revealCards();
}

// Turns the cards over one by one, once.
function revealCards() {
  const cards = [...document.querySelectorAll('.tarot-card')];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  cards.forEach((card, i) => setTimeout(() => { card.dataset.open = 'true'; }, reduce ? 0 : 500 + i * 350));
}

// Tab links scroll to their section; the tab of the section in view is marked.
function wireTabs(tabs) {
  const links = [...document.querySelectorAll('#tabs a')];
  for (const link of links) {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      document.getElementById(`sec-${link.dataset.tab}`)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  }
  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver((entries) => {
    const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
    if (!visible) return;
    const id = visible.target.id.replace('sec-', '');
    links.forEach((l) => (l.dataset.tab === id ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current')));
  }, { rootMargin: '-130px 0px -55% 0px' });
  tabs.forEach((t) => { const el = document.getElementById(`sec-${t.id}`); if (el) observer.observe(el); });
}

function fail(message) {
  $('reading-title').textContent = 'เปิดคำอ่านไม่ได้';
  $('reading-sub').textContent = message;
  $('reading-sub').classList.add('is-error');
  $('new-reading').hidden = false;
}

const MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

function yearGraph(written) {
  if (!Array.isArray(written.monthTones) || written.monthTones.length !== 12) return '';
  const bars = written.monthTones.map((tone, i) => {
    const height = Math.round(Math.abs(tone) / 3 * 46) + 4;
    const kind = tone > 0 ? 'up' : tone < 0 ? 'down' : 'flat';
    return `<div class="yg-col"><div class="yg-half yg-top">${tone > 0 ? `<span class="yg-bar ${kind}" style="height:${height}px"></span>` : ''}</div><div class="yg-half yg-bottom">${tone < 0 ? `<span class="yg-bar ${kind}" style="height:${height}px"></span>` : tone === 0 ? '<span class="yg-bar flat"></span>' : ''}</div><span class="yg-label">${MONTHS_SHORT[i]}</span></div>`;
  }).join('');
  return `<div class="year-graph" role="img" aria-label="ภาพรวมรายเดือนปี ${esc(written.yearBE)}">
    <div class="yg">${bars}</div>
    <p class="yg-note">แท่งขึ้นคือเดือนที่ดาวเกื้อหนุน แท่งลงคือเดือนที่ควรวางแผนให้รอบคอบ คำนวณจากตำแหน่งดาวจริงเทียบกับดวงกำเนิดของคุณ</p>
  </div>`;
}

const WRITTEN_TABS = [
  { id: 'personality', label: 'ตัวตน' },
  { id: 'thai', label: 'ไทย' },
  { id: 'year', label: 'ปีนี้' },
  { id: 'months', label: 'รายเดือน' },
  { id: 'tarot', label: 'ทาโรต์' },
];

function renderWritten(reading, written) {
  $('reading-sub').textContent = `คำอ่านฉบับเต็ม · ดวงปี ${written.yearBE} · หัวข้อ${reading.focusLabel} · สร้างเมื่อ ${thaiDate(reading.createdAt)}`;
  const provenance = JSON.stringify({ readingId: reading.readingId, writer: written.writerVersion, model: written.model, year: written.year, ...reading.provenance }, null, 2);
  $('reading-body').innerHTML = written.sections.map((section) => `
    <section class="r-section${section.id === 'verse' ? ' verse r-summary' : ''}" id="sec-${esc(section.id)}">
      <h2>${esc(section.title)}</h2>
      ${section.id === 'tarot' ? tarotRow(reading.facts?.tarot?.cards) : ''}
      ${section.id === 'year' ? yearGraph(written) : ''}
      ${section.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}
      ${section.id === 'verse' ? `<p class="verse-lines">${section.bullets.map(esc).join('<br>')}</p>` : section.bullets.length ? `<ul>${section.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}
    </section>`).join('') + `
    <p class="small" id="sec-note">ตำแหน่งดาว ช่วงเวลา และไพ่ทั้งหมดมาจากการคำนวณของ AnDao ส่วนถ้อยคำเรียบเรียงโดย AI คำอ่านนี้มีไว้เพื่อการสะท้อนตนเองและความบันเทิง ไม่ใช่คำทำนายที่แน่นอน การตัดสินใจทุกอย่างเป็นของคุณ ส่วนโหราศาสตร์ไทยยังอยู่ระหว่างตรวจสอบ</p>
    <details class="disclosure"><summary>วิธีคำนวณและเวอร์ชัน</summary><pre>${esc(provenance)}</pre></details>`;
  const ids = new Set(written.sections.map((s) => s.id));
  const tabs = WRITTEN_TABS.filter((t) => ids.has(t.id));
  $('tabs').innerHTML = tabs.map((t, i) => `<a href="#sec-${t.id}" data-tab="${t.id}"${i === 0 ? ' aria-current="true"' : ''}>${t.label}</a>`).join('');
  wireTabs(tabs);
  revealCards();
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
  if (!token) { fail('ไม่พบลิงก์คำอ่าน กรุณาเปิดจากลิงก์ที่คุณส่งเข้า LINE'); return; }
  try {
    const response = await fetch('/api/reading-view', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'เปิดคำอ่านไม่สำเร็จ');
    render(result.reading);
    if (result.written) renderWritten(result.reading, result.written);
    else if (result.writer === 'available') writeFull(result.reading);
  } catch (error) {
    fail(error.message || 'ติดต่อระบบไม่ได้ ลองใหม่อีกครั้ง');
  }
}

// ---------- Save and share sheet ----------
const sheet = $('sheet');
const say = (text) => { $('action-message').textContent = text; };
function openSheet() {
  say('');
  if (typeof sheet.showModal === 'function') sheet.showModal(); else sheet.setAttribute('open', '');
}
function closeSheet() { if (typeof sheet.close === 'function') sheet.close(); else sheet.removeAttribute('open'); }
$('open-sheet').addEventListener('click', openSheet);
$('open-sheet-top').addEventListener('click', openSheet);
$('close-sheet').addEventListener('click', closeSheet);
sheet.addEventListener('click', (event) => { if (event.target === sheet) closeSheet(); });

$('copy-link').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(location.href); say('คัดลอกลิงก์แล้ว'); }
  catch { say('คัดลอกไม่ได้ ลองคัดลอกจากแถบที่อยู่ของเบราว์เซอร์'); }
});
$('print').addEventListener('click', () => {
  closeSheet();
  document.querySelectorAll('.tarot-card').forEach((c) => { c.dataset.open = 'true'; });
  window.print();
});

let installPrompt = null;
window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); installPrompt = event; });
$('install').addEventListener('click', async () => {
  if (installPrompt) {
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    installPrompt = null;
    say(outcome === 'accepted' ? 'เพิ่มไว้ที่หน้าจอโฮมแล้ว' : '');
    return;
  }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const help = $('install-help');
  help.textContent = ios
    ? 'ใน Safari แตะปุ่มแชร์ (สี่เหลี่ยมมีลูกศรขึ้น) แล้วเลือก “เพิ่มไปยังหน้าจอโฮม”'
    : 'ในเมนูของเบราว์เซอร์ (⋮) เลือก “เพิ่มลงในหน้าจอหลัก” หรือ “ติดตั้งแอป”';
  help.hidden = false;
});

window.addEventListener('hashchange', () => location.reload());
load();
