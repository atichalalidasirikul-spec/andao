const STORAGE_KEY = 'nava-project-gantt-dec-2026-v1';
const DEFAULT_TASKS = [
  { id: 'scope', group: 'Scope and readiness', title: 'Confirm beta scope, owners, vendors, and accounts', owner: 'Owner + team', start: '2026-12-08', end: '2026-12-09', type: 'critical', progress: 0 },
  { id: 'privacy', group: 'Scope and readiness', title: 'Lock privacy, consent, and provisional-method language', owner: 'Product + legal', start: '2026-12-08', end: '2026-12-11', type: 'critical', progress: 0 },
  { id: 'method', group: 'Scope and readiness', title: 'Thai evidence plan and reviewer/reference outreach', owner: 'Methodology lead', start: '2026-12-08', end: '2026-12-14', type: 'critical', progress: 0 },
  { id: 'western', group: 'Reading engines and interpretation', title: 'Western calculation service and reference cases', owner: 'Engineering', start: '2026-12-09', end: '2026-12-16', type: 'critical', progress: 0 },
  { id: 'thai', group: 'Reading engines and interpretation', title: 'Thai provisional calculation status and provenance', owner: 'Engineering', start: '2026-12-09', end: '2026-12-16', type: 'critical', progress: 0 },
  { id: 'tarot', group: 'Reading engines and interpretation', title: 'Tarot deck, spread, draw, and provenance', owner: 'Engineering', start: '2026-12-09', end: '2026-12-15', type: 'critical', progress: 0 },
  { id: 'synth', group: 'Reading engines and interpretation', title: 'Structured findings and integrated Thai text report', owner: 'AI + Thai editor', start: '2026-12-15', end: '2026-12-21', type: 'critical', progress: 0 },
  { id: 'samples', group: 'Reading engines and interpretation', title: 'Human review of sample readings', owner: 'Thai reviewer', start: '2026-12-21', end: '2026-12-23', type: 'critical', progress: 0 },
  { id: 'web', group: 'Customer journey and delivery', title: 'Web intake, birth-time accuracy, consent, and status', owner: 'Web team', start: '2026-12-09', end: '2026-12-16', type: 'critical', progress: 0 },
  { id: 'line', group: 'Customer journey and delivery', title: 'LINE account setup, webhook, and async text delivery', owner: 'Integration team', start: '2026-12-10', end: '2026-12-18', type: 'critical', progress: 0 },
  { id: 'pay', group: 'Customer journey and delivery', title: 'Payment provider, webhook verification, and idempotency', owner: 'Integration team', start: '2026-12-10', end: '2026-12-21', type: 'critical', progress: 0 },
  { id: 'ops', group: 'Customer journey and delivery', title: 'Order persistence, retries, and minimal operations view', owner: 'Backend team', start: '2026-12-15', end: '2026-12-22', type: 'parallel', progress: 0 },
  { id: 'e2e', group: 'Customer journey and delivery', title: 'Paid text-reading end-to-end flow', owner: 'Full team', start: '2026-12-23', end: '2026-12-25', type: 'critical', progress: 0 },
  { id: 'chatgpt-voice', group: 'Voice evaluation (not on launch critical path)', title: 'ChatGPT voice prototype and scenario evaluation', owner: 'Voice lead', start: '2026-12-14', end: '2026-12-18', type: 'voice', progress: 0 },
  { id: 'elevenlabs', group: 'Voice evaluation (not on launch critical path)', title: 'ElevenLabs Thai narration quality and cost evaluation', owner: 'Voice lead', start: '2026-12-14', end: '2026-12-18', type: 'voice', progress: 0 },
  { id: 'harden', group: 'Hardening and launch', title: 'Privacy/security review, recovery, and cost instrumentation', owner: 'Security + ops', start: '2026-12-23', end: '2026-12-25', type: 'critical', progress: 0 },
  { id: 'qa', group: 'Hardening and launch', title: 'End-to-end, failure, and Thai editorial acceptance', owner: 'QA + Thai reviewer', start: '2026-12-28', end: '2026-12-29', type: 'critical', progress: 0 },
];
const MILESTONES = [
  { id: 'gate0', group: 'Scope and readiness', title: 'Scope + access gate', date: '2026-12-10' },
  { id: 'gate1', group: 'Reading engines and interpretation', title: 'Reading quality gate', date: '2026-12-23' },
  { id: 'gate2', group: 'Customer journey and delivery', title: 'Customer journey and payment gate', date: '2026-12-28' },
  { id: 'gatevoice', group: 'Voice evaluation (not on launch critical path)', title: 'Voice provider decision', date: '2026-12-21' },
  { id: 'gate3', group: 'Hardening and launch', title: 'Launch readiness decision', date: '2026-12-30' },
  { id: 'launch', group: 'Hardening and launch', title: 'Controlled beta launch', date: '2026-12-31' },
];
const GROUPS = [
  'Scope and readiness',
  'Reading engines and interpretation',
  'Customer journey and delivery',
  'Voice evaluation (not on launch critical path)',
  'Hardening and launch',
];
const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const prettyDate = (iso) => new Intl.DateTimeFormat('en', { day: '2-digit', month: 'short' }).format(new Date(`${iso}T12:00:00`));
const dayMs = 86400000;
let tasks = loadTasks();

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved) && saved.length === DEFAULT_TASKS.length && saved.every((task) => DEFAULT_TASKS.some((base) => base.id === task.id))) return saved;
  } catch { /* Restore the published baseline if local data is invalid. */ }
  return structuredClone(DEFAULT_TASKS);
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function dateRange() {
  const dates = [...tasks.flatMap((task) => [task.start, task.end]), ...MILESTONES.map((gate) => gate.date)].map((value) => new Date(`${value}T12:00:00`).getTime());
  const start = Math.min(...dates, new Date('2026-12-08T12:00:00').getTime());
  const end = Math.max(...dates, new Date('2026-12-31T12:00:00').getTime());
  const count = Math.round((end - start) / dayMs) + 1;
  return { start, count };
}

function dayIndex(iso, range) {
  return Math.round((new Date(`${iso}T12:00:00`).getTime() - range.start) / dayMs);
}

function makeDayHeaders(range) {
  return Array.from({ length: range.count }, (_, index) => {
    const date = new Date(range.start + index * dayMs);
    const iso = date.toISOString().slice(0, 10);
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    const target = iso === '2026-12-31';
    return `<div class="day${weekend ? ' weekend' : ''}${target ? ' target' : ''}" title="${iso}"><b>${String(date.getDate()).padStart(2, '0')}</b>${date.toLocaleDateString('en', { weekday: 'short' })}</div>`;
  }).join('');
}

function renderTask(task, range) {
  const left = (dayIndex(task.start, range) / range.count) * 100;
  const width = ((dayIndex(task.end, range) - dayIndex(task.start, range) + 1) / range.count) * 100;
  const progress = Math.max(0, Math.min(100, Number(task.progress) || 0));
  const days = Array.from({ length: range.count }, (_, index) => {
    const d = new Date(range.start + index * dayMs);
    return `<i class="grid-day${d.getDay() === 0 || d.getDay() === 6 ? ' weekend' : ''}" style="--day-index:${index}"></i>`;
  }).join('');
  return `<div class="task-row" data-task-id="${esc(task.id)}">
    <div class="task-meta">
      <input class="task-title" aria-label="Task name" value="${esc(task.title)}" maxlength="100">
      <input class="task-owner" aria-label="Owner" value="${esc(task.owner)}" maxlength="40">
      <div class="task-dates"><label>FROM <input class="task-start" aria-label="Start date" type="date" value="${esc(task.start)}"></label><label>TO <input class="task-end" aria-label="End date" type="date" value="${esc(task.end)}"></label><label>DONE <select class="task-progress" aria-label="Percent complete">${[0,25,50,75,100].map((n) => `<option value="${n}"${n === progress ? ' selected' : ''}>${n}%</option>`).join('')}</select></label></div>
    </div>
    <div class="track-cell">${days}<span class="bar ${esc(task.type)}" style="left:${left}%;width:${width}%;--progress:${progress}%" title="${esc(task.title)} · ${prettyDate(task.start)} – ${prettyDate(task.end)} · ${progress}% complete"></span></div>
  </div>`;
}

function renderMilestone(gate, range) {
  const left = ((dayIndex(gate.date, range) + 0.5) / range.count) * 100;
  return `<div class="task-row milestone-row"><div class="milestone-label"><span class="milestone-date">${prettyDate(gate.date)}</span>${esc(gate.title)}</div><div class="milestone-track"><span class="diamond" style="left:${left}%" title="${esc(gate.title)} · ${prettyDate(gate.date)}"></span></div></div>`;
}

function render() {
  const range = dateRange();
  const template = `<div class="timeline-head"><div class="head-label">WORKSTREAM / TASK · EDIT INLINE</div><div class="days" style="grid-template-columns:repeat(${range.count},minmax(30px,1fr))">${makeDayHeaders(range)}</div></div>`;
  const body = GROUPS.map((group) => {
    const groupTasks = tasks.filter((task) => task.group === group);
    const groupGates = MILESTONES.filter((gate) => gate.group === group);
    if (!groupTasks.length && !groupGates.length) return '';
    return `<div class="section-label">${esc(group.toUpperCase())}<em>· ${groupTasks.length} tasks</em></div>${groupTasks.map((task) => renderTask(task, range)).join('')}${groupGates.map((gate) => renderMilestone(gate, range)).join('')}`;
  }).join('');
  const timeline = document.getElementById('timeline');
  timeline.innerHTML = `${template}${body}`;
  timeline.style.setProperty('--day-count', range.count);
  timeline.querySelectorAll('.task-row[data-task-id]').forEach((row) => {
    row.querySelectorAll('input,select').forEach((control) => control.addEventListener('change', () => updateTask(row.dataset.taskId, row)));
    row.querySelector('.task-title').addEventListener('input', () => updateTask(row.dataset.taskId, row, false));
    row.querySelector('.task-owner').addEventListener('input', () => updateTask(row.dataset.taskId, row, false));
  });
}

function updateTask(id, row, rerender = true) {
  const task = tasks.find((item) => item.id === id);
  if (!task) return;
  const start = row.querySelector('.task-start').value;
  const end = row.querySelector('.task-end').value;
  if (start && end && start > end) {
    row.querySelector('.task-start').setCustomValidity('Start date must be on or before end date.');
    row.querySelector('.task-start').reportValidity();
    row.querySelector('.task-start').setCustomValidity('');
    return;
  }
  task.title = row.querySelector('.task-title').value;
  task.owner = row.querySelector('.task-owner').value;
  task.start = start;
  task.end = end;
  task.progress = Number(row.querySelector('.task-progress').value);
  saveTasks();
  if (rerender) render();
}

function exportCsv() {
  const rows = [['Workstream', 'Task', 'Owner', 'Start', 'End', 'Percent complete'], ...tasks.map((task) => [task.group, task.title, task.owner, task.start, task.end, task.progress])];
  const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n');
  const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'nava-project-timeline-dec-2026.csv';
  link.click();
  URL.revokeObjectURL(url);
}

document.getElementById('export-button').addEventListener('click', exportCsv);
document.getElementById('reset-button').addEventListener('click', () => {
  if (!window.confirm('Restore the published schedule and clear local edits?')) return;
  tasks = structuredClone(DEFAULT_TASKS);
  saveTasks();
  render();
});
render();
