import { BIRTH_PLACES } from './places.mjs';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const form = $('#reading-form');
const screens = Object.fromEntries($$('[data-screen]').map((el) => [el.dataset.screen, el]));
const STEPS = ['start', 'birth', 'place', 'focus', 'cards'];
const PREVIOUS = { start: 'home', birth: 'start', place: 'birth', focus: 'place', cards: 'focus' };
let movedInApp = false;
let busy = false;

// ---------- Screens ----------
function screenFromHash() {
  const name = location.hash.replace('#', '');
  return STEPS.includes(name) ? name : 'home';
}

function show(name, { focusTitle = true } = {}) {
  for (const [key, el] of Object.entries(screens)) el.hidden = key !== name;
  window.scrollTo(0, 0);
  if (focusTitle) {
    const title = $('h1', screens[name]);
    if (title) { title.setAttribute('tabindex', '-1'); title.focus({ preventScroll: true }); }
  }
}

function go(name) {
  movedInApp = true;
  location.hash = name === 'home' ? '' : name;
}

window.addEventListener('hashchange', () => { if (!busy) show(screenFromHash()); });

$$('[data-back]').forEach((link) => link.addEventListener('click', (event) => {
  event.preventDefault();
  if (movedInApp) history.back();
  else go(PREVIOUS[screenFromHash()] || 'home');
}));

// ---------- Step 1: invite ----------
const inviteInput = $('#invite');
const invite = new URLSearchParams(location.search).get('invite');
if (invite) {
  inviteInput.value = invite.trim();
  $('#invite-filled').hidden = false;
}
inviteInput.addEventListener('input', () => { $('#invite-filled').hidden = true; });

// ---------- Step 2: birth time ----------
const timeField = $('#time-field');
const unknownNote = $('#unknown-time-note');
form.addEventListener('change', (event) => {
  if (event.target.name !== 'birthTimeAccuracy') return;
  const unknown = event.target.value === 'unknown';
  timeField.hidden = unknown;
  unknownNote.hidden = !unknown;
});

// ---------- Step 3: place ----------
const placeList = $('#place-list');
const otherPlace = $('#other-place');
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
placeList.innerHTML = [...BIRTH_PLACES.map((p) => ({ id: p.id, th: p.th })), { id: 'other', th: 'ที่อื่น (ใส่พิกัดเอง)' }]
  .map((p) => `<label class="place-option" data-name="${escapeHtml(p.th)}"><span>${escapeHtml(p.th)}</span><input type="radio" name="placeId" value="${escapeHtml(p.id)}"${p.id === 'bangkok' ? ' checked' : ''}></label>`)
  .join('');

$('#place-search').addEventListener('input', (event) => {
  const query = event.target.value.trim();
  let shown = 0;
  for (const option of $$('.place-option', placeList)) {
    const match = !query || option.dataset.name.includes(query) || option.querySelector('input').value === 'other';
    option.hidden = !match;
    if (match && option.querySelector('input').value !== 'other') shown += 1;
  }
  $('#place-empty').hidden = shown > 0;
});

placeList.addEventListener('change', () => {
  otherPlace.hidden = form.elements.placeId.value !== 'other';
});

// ---------- Step 5: pick three cards ----------
// The deck is shuffled on the server, face down. The reader picks places in it.
const DECK_SIZE = 78;
const deck = $('#deck');
const picks = [];
deck.innerHTML = Array.from({ length: DECK_SIZE }, (_, i) => `<button type="button" class="deck-card" data-index="${i}" aria-pressed="false" aria-label="ไพ่ใบที่ ${i + 1}"><span class="deck-mark" aria-hidden="true"></span></button>`).join('');

function renderPicks() {
  for (const card of $$('.deck-card', deck)) {
    const order = picks.indexOf(Number(card.dataset.index));
    card.setAttribute('aria-pressed', String(order >= 0));
    card.querySelector('.deck-mark').textContent = order >= 0 ? String(order + 1) : '';
    card.disabled = order < 0 && picks.length >= 3;
  }
  $('#pick-count').textContent = picks.length === 3 ? 'ครบ 3 ใบแล้ว พร้อมเปิดไพ่' : `เลือกแล้ว ${picks.length} จาก 3 ใบ`;
}

function togglePick(index) {
  const at = picks.indexOf(index);
  if (at >= 0) picks.splice(at, 1);
  else if (picks.length < 3) picks.push(index);
}

deck.addEventListener('click', (event) => {
  const card = event.target.closest('.deck-card');
  if (!card) return;
  togglePick(Number(card.dataset.index));
  renderPicks();
  if (picks.length === 3) say(null);
});

$('#pick-for-me').addEventListener('click', () => {
  picks.length = 0;
  const values = new Uint32Array(16);
  crypto.getRandomValues(values);
  for (const v of values) {
    const i = v % DECK_SIZE;
    if (!picks.includes(i) && picks.length < 3) picks.push(i);
  }
  renderPicks();
  say(null);
});
renderPicks();

// ---------- Status line on Home ----------
async function loadStatus() {
  const line = $('#readiness-copy');
  if (location.protocol === 'file:') return;
  try {
    const status = await (await fetch('/api/status')).json();
    line.textContent = status.beta?.state === 'ready'
      ? 'เปิดเบต้าแล้ว · ส่วนดวงไทยยังเป็นฉบับทดลอง'
      : 'กำลังเตรียมเปิดเบต้า';
  } catch {
    line.textContent = '';
  }
}

// ---------- Form data and checks ----------
function payload() {
  const data = new FormData(form);
  const body = {
    inviteCode: data.get('inviteCode')?.trim(),
    name: data.get('name')?.trim() || undefined,
    focus: data.get('focus'),
    birthDate: data.get('birthDate'),
    birthTimeAccuracy: data.get('birthTimeAccuracy'),
    placeId: data.get('placeId'),
    consent: $('#consent').checked,
    tarotPicks: picks.length === 3 ? [...picks] : undefined,
  };
  if (body.birthTimeAccuracy !== 'unknown') body.birthTime = data.get('birthTime') || undefined;
  if (body.placeId === 'other') {
    body.latitude = Number(data.get('latitude'));
    body.longitude = Number(data.get('longitude'));
    body.timeZone = data.get('timeZone')?.trim();
  }
  return body;
}

// Returns [step, message] for the first problem at or before the given step.
function problemUpTo(step) {
  const body = payload();
  const checks = [
    ['start', !body.inviteCode && 'กรุณาใส่รหัสเชิญ'],
    ['birth', !body.birthDate && 'กรุณาเลือกวันเกิด'],
    ['birth', body.birthTimeAccuracy !== 'unknown' && !body.birthTime && 'กรุณาใส่เวลาเกิด หรือเลือก “ไม่ทราบ”'],
    ['place', !body.placeId && 'กรุณาเลือกจังหวัดที่เกิด'],
    ['place', body.placeId === 'other' && (!Number.isFinite(body.latitude) || !Number.isFinite(body.longitude) || !body.timeZone) && 'กรุณาใส่ละติจูด ลองจิจูด และเขตเวลา'],
    ['focus', !body.consent && 'กรุณาทำเครื่องหมายยินยอมก่อนสร้างคำอ่าน'],
    ['cards', !body.tarotPicks && 'กรุณาเลือกไพ่ให้ครบ 3 ใบ'],
  ];
  const limit = STEPS.indexOf(step);
  return checks.find(([where, problem]) => problem && STEPS.indexOf(where) <= limit) || null;
}

function say(step, text) {
  $$('[data-message]').forEach((el) => { el.textContent = ''; });
  if (step) $('[data-message]', screens[step]).textContent = text;
}

$$('[data-next]').forEach((button) => button.addEventListener('click', () => {
  const here = screenFromHash();
  const problem = problemUpTo(here);
  if (problem) {
    if (problem[0] !== here) go(problem[0]);
    say(problem[0], problem[1]);
    return;
  }
  say(null);
  go(button.dataset.next);
}));

// ---------- Making the reading ----------
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function animateSteps(done) {
  const items = $$('#making-steps li');
  items.forEach((li) => li.removeAttribute('data-state'));
  for (let i = 0; i < items.length - 1; i += 1) {
    items[i].dataset.state = 'now';
    await Promise.race([sleep(700), done]);
    items[i].dataset.state = 'done';
  }
  items[items.length - 1].dataset.state = 'now';
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  if (location.protocol === 'file:') { say('cards', 'นี่คือตัวอย่างหน้าเว็บ · เปิดผ่านเซิร์ฟเวอร์เพื่อสร้างคำอ่าน'); return; }
  const problem = problemUpTo('cards');
  if (problem) {
    if (problem[0] !== 'cards') go(problem[0]);
    say(problem[0], problem[1]);
    return;
  }
  busy = true;
  say(null);
  show('making');
  const request = fetch('/api/readings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload()) })
    .then(async (response) => ({ response, result: await response.json() }));
  const settled = request.then(() => null, () => null);
  animateSteps(settled);
  try {
    const { response, result } = await request;
    if (!response.ok) {
      const error = new Error(result.error || 'สร้างคำอ่านไม่สำเร็จ');
      error.status = response.status;
      throw error;
    }
    location.href = result.path;
  } catch (error) {
    busy = false;
    const step = error.status === 403 ? 'start' : 'cards';
    show(step);
    if (screenFromHash() !== step) go(step);
    say(step, error.message && error.status ? error.message : 'ติดต่อระบบไม่ได้ ลองใหม่อีกครั้ง');
  }
});

// ---------- Start ----------
// A reload on a later step starts again from the invite step, because the form is empty.
if (STEPS.includes(location.hash.replace('#', '')) && location.hash !== '#start') {
  history.replaceState(null, '', `${location.pathname}${location.search}#start`);
}
show(screenFromHash(), { focusTitle: false });
loadStatus();
