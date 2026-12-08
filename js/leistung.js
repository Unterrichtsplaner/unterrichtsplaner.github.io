// ▸ Leistung: eine Notenspalte auf einer Seite, Noten übertragen abhaken, „Noch übertragen“ (BUGS BK)
// ▸ Teil der App (aufgeteilt, BUGS Y12): alle Dateien teilen sich den globalen Bereich, nur Deklarationen.

// Jede neue Note merkt sich den Tag, an dem sie eingetragen wurde (BK5). Alle Wege, die eine Note anlegen, gehen hierüber.
const gcDayMonth = d => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;
function newGrade(fields) {
  return { ...fields, added: formatDate(new Date()) };
}

// ─── Übertragen abhaken (BK2, BK4) ───────────────────────────────────────
// Schalter `settings.gradeTransfer`, Standard aus (andere Lehrkräfte nutzen evtl. keinen Schulmanager).
// Merker je Note: `sent = { on: Tag, value: Wert beim Übertragen }`. Übertragen ist eine Note nur, solange ihr Wert
// noch derselbe ist: Wer sie ändert (Tabelle, Formular, Abgleich), muss sie neu übertragen.
const gradeTransferOn = () => !!(db.settings && db.settings.gradeTransfer === true);
const gradeTransferable = g => !!g && !isNaN(gradeNumber(g.value));   // Text wie „+“ oder „n. b.“ zählt nicht
const gradeSent = g => !!(g && g.sent && g.sent.value === g.value);
const gradeOpen = g => gradeTransferable(g) && !gradeSent(g);
function markGradeSent(g, on) {
  if (on) g.sent = { on: formatDate(new Date()), value: g.value };
  else delete g.sent;
}
// Beim Einschalten: Stehen die bisherigen Noten schon im Schulmanager? Dann alle abhaken.
async function askGradeTransferStart() {
  const answer = await askChoice('Noten übertragen', 'Stehen alle Noten, die schon in der App sind, bereits im Schulmanager? '
    + 'Dann hakt die App sie jetzt ab, und offen sind nur neue Noten.', [
    { label: 'Ja, alle schon übertragen', value: 'all', primary: true },
    { label: 'Nein, ich hake selbst ab', value: 'none' },
  ]);
  if (answer !== 'all' || !gradeTransferOn()) return;
  let n = 0;
  Object.values(db.students).forEach(list => (list || []).forEach(s => (s && s.grades || []).forEach(g => {
    if (gradeOpen(g)) { markGradeSent(g, true); n++; }
  })));
  if (!n) return;
  saveDB();
  renderScheduleViews();
  showToast(`${n} ${n === 1 ? 'Note' : 'Noten'} als übertragen abgehakt`);
}

// Alle Leistungen mit offenen Noten über alle Klassen (für das Dashboard). Neueste Einträge zuerst:
// Eine diese Woche nachgetragene Note steht oben, auch wenn die Leistung älter ist (BK5).
function gradeTransferList() {
  if (!gradeTransferOn()) return [];
  const list = [];
  db.groups.forEach(group => {
    const students = db.students[group.id] || [];
    gradeColumns(group, students).forEach(col => {
      const open = students.map(s => ({ s, g: findColumnGrade(s, col) })).filter(x => gradeOpen(x.g));
      if (!open.length) return;
      const latest = open.reduce((m, x) => (x.g.added && x.g.added > m ? x.g.added : m), col.date || '');
      list.push({ group, col, open, latest });
    });
  });
  return list.sort((a, b) => b.latest.localeCompare(a.latest) || b.col.date.localeCompare(a.col.date));
}

// ─── Leistungsseite (BK1) ────────────────────────────────────────────────
// Eine Notenspalte (Regel 33: Datum + Titel + Art) auf einer Seite: alle Schüler, Note oder „fehlt“, abhaken.
// `shown`: Noten sichtbar (Beamer, Regel 16), nie gespeichert. `fromTable`: aus der Klassenansicht (dort gibt es „Spalte bearbeiten“).
let gradeColumnCtx = null;   // { groupId, col: { date, label, type, nth }, shown, fromTable }

function openGradeColumnFromTable(date, label, type, nth = 0) {
  openGradeColumn(currentOverviewGroupId, { date, label, type, nth }, { shown: classGradesShown, fromTable: true });
}
function openGradeColumn(groupId, col, { shown = false, fromTable = false } = {}) {
  if (!db.groups.some(g => g.id === groupId)) return;
  gradeColumnCtx = { groupId, col: { date: col.date, label: col.label, type: gradeColumnType(col.type), nth: col.nth || 0 },
    shown: shown || !classGradesProtected(), fromTable };
  renderGradeColumn();
  openModal('modal-grade-column');
}
function refreshGradeColumn() {
  if (gradeColumnCtx && !document.getElementById('modal-grade-column').classList.contains('hidden')) renderGradeColumn();
}
function gradeColumnRows(ctx) {
  const students = db.students[ctx.groupId] || [];
  const sort = studentListSortState(ctx.shown);   // wie die Tabelle; nach Leistung nur bei sichtbaren Noten (Regel 104)
  return sortStudentList(students, sort.mode, ctx.groupId, viewPeriod())
    .map(s => ({ s, g: findColumnGrade(s, ctx.col), name: sortedListName(s, sort.mode) }));
}

function renderGradeColumn() {
  const ctx = gradeColumnCtx;
  const group = ctx && db.groups.find(g => g.id === ctx.groupId);
  if (!group) { gradeColumnCtx = null; closeModal('modal-grade-column'); return; }
  const { col } = ctx;
  const scale = gradeScale(group);
  const rows = gradeColumnRows(ctx);
  const graded = rows.filter(r => r.g);
  const missing = rows.length - graded.length;
  const nums = graded.map(r => gradeNumber(r.g.value)).filter(n => !isNaN(n));
  const transfer = gradeTransferOn();
  const open = graded.filter(r => gradeOpen(r.g)).length;
  const transferable = graded.filter(r => gradeTransferable(r.g)).length;

  document.getElementById('gc-title').textContent = col.label || gradeTypeName(col.type);
  document.getElementById('gc-sub').textContent = [formatWeekdayShort(col.date), gradeTypeName(col.type), `${group.className} ${group.subject || ''}`.trim()].join(' · ');

  const parts = [];
  if (ctx.shown && nums.length) parts.push(`Ø ${formatGradeAverage(nums.reduce((a, b) => a + b, 0) / nums.length)}`);
  parts.push(`${graded.length} von ${rows.length} haben eine Note`);
  parts.push(missing ? `${missing} ${missing === 1 ? 'fehlt' : 'fehlen'}` : 'keine fehlt');
  if (transfer && transferable) parts.push(open ? `${open} offen` : 'alle übertragen');
  document.getElementById('gc-summary').innerHTML = parts.map((p, i) =>
    `<span${transfer && i === parts.length - 1 && open ? ' class="gc-sum-open"' : ''}>${escHtml(p)}</span>`).join('');

  const allBtn = document.getElementById('gc-btn-all');
  allBtn.classList.toggle('hidden', !transfer || !open);
  allBtn.textContent = open === 1 ? 'Als übertragen markieren' : `Alle ${open} als übertragen markieren`;
  document.getElementById('gc-btn-edit').classList.toggle('hidden', !ctx.fromTable);

  // Sortieren wie in der Tabelle (BO1): eine gemeinsame Wahl, nach Leistung nur bei sichtbaren Noten (Regel 104)
  const sort = studentListSortState(ctx.shown);
  const sortSel = document.getElementById('gc-sort');
  sortSel.innerHTML = studentSortOptionsHTML(sort.options.map(([k, l]) => [k, k === 'avg' ? 'Schnitt' : l]), sort.mode);
  sortSel.value = sort.mode;
  sortSel.onchange = () => setGradeColumnSort(sortSel.value);

  const list = document.getElementById('gc-list');
  if (!ctx.shown) {
    list.innerHTML = gradesVeilHTML('Die Noten sind verborgen, damit am Beamer niemand mitliest.');
    list.querySelector('.grades-veil button').addEventListener('click', () => {
      if (gradeColumnCtx !== ctx) return;
      ctx.shown = true;
      renderGradeColumn();
    });
    return;
  }
  // Nachgetragen (BK5): später eingetragen als die erste Note dieser Leistung. Altdaten ohne Eintragetag bleiben ohne Hinweis.
  const firstAdded = graded.map(r => r.g.added).filter(isDateStr).sort()[0];
  // Feste Spalten (Name · nachgetragen · Note · Status), damit die Noten untereinander stehen
  list.classList.toggle('gc-transfer', transfer);
  list.innerHTML = rows.map(({ s, g, name }) => {
    const n = escHtml(name);
    if (!g) {
      return `<div class="gc-row" data-id="${escHtml(s.id)}"><span class="gc-name" title="${n}">${n}</span><span></span>
        <span class="gc-missing">fehlt</span>
        <button type="button" class="btn-secondary gc-add" aria-label="${escHtml('Note für ' + name + ' eintragen')}">${icon('plus')}<span>Note</span></button></div>`;
    }
    const num = gradeNumber(g.value);
    const late = firstAdded && isDateStr(g.added) && g.added > firstAdded;
    const sent = gradeSent(g);
    const status = transfer && gradeTransferable(g)
      ? `<button type="button" class="gc-sent${sent ? ' is-sent' : ''}" aria-pressed="${sent}" aria-label="${escHtml(`${name}: ${sent ? 'übertragen' : 'noch nicht übertragen'}`)}">${sent ? icon('check') : ''}<span>${sent ? 'übertragen' : 'offen'}</span></button>`
      : '<span></span>';
    return `<div class="gc-row" data-id="${escHtml(s.id)}"><span class="gc-name" title="${n}">${n}</span>
      ${late ? `<span class="gc-late">nachgetragen ${gcDayMonth(g.added)}</span>` : '<span></span>'}
      <button type="button" class="gc-grade" style="color:${gradeInk(num, scale)}" aria-label="${escHtml(`Note von ${name}: ${gradeText(g.value)}, bearbeiten`)}">${escHtml(gradeText(g.value))}</button>
      ${status}
    </div>`;
  }).join('');
  // Per Closure mit dem Objekt (Regel 9), nie per Index
  const rowEls = list.querySelectorAll('.gc-row');   // gleiche Reihenfolge wie rows
  rows.forEach(({ s, g }, i) => {
    const row = rowEls[i];
    if (!row) return;
    const add = row.querySelector('.gc-add');
    if (add) add.addEventListener('click', () => openGradeForm(s.id, ctx.groupId, -1, col.date, col.label, col.type));
    const edit = row.querySelector('.gc-grade');
    if (edit) edit.addEventListener('click', () => openGradeForm(s.id, ctx.groupId, (s.grades || []).indexOf(g)));
    const sentBtn = row.querySelector('.gc-sent');
    if (sentBtn) sentBtn.addEventListener('click', () => toggleGradeSent(ctx.groupId, s, g));
  });
}

// Neue Sortierung (BO1): gilt auch für Schülerliste und Tabellen (BG1), die dahinter offen sein können. Fokus bleibt auf der Auswahl.
function setGradeColumnSort(v) {
  const ctx = gradeColumnCtx;
  if (!ctx || !storeStudentListSort(v)) return;
  refreshStudentViews(ctx.groupId);   // zeichnet auch die Leistungsseite neu
  if (!document.getElementById('view-students').classList.contains('active')) refreshGradeColumn();
  document.getElementById('gc-sort').focus();
}

// Gehört die Note noch zum aktuellen Stand? (Abgleich oder anderes Fenster kann `db` ersetzt haben, Regel 32)
const gradeStillThere = (groupId, s, g) => (db.students[groupId] || []).includes(s) && (s.grades || []).includes(g);

function toggleGradeSent(groupId, s, g) {
  if (!gradeStillThere(groupId, s, g)) { showToast('Diese Note gibt es nicht mehr (z. B. durch Sync)', 'error'); refreshGradeColumn(); return; }
  markGradeSent(g, !gradeSent(g));
  saveDB();
  refreshStudentViews(groupId);
}

function markGradeColumnSent() {
  const ctx = gradeColumnCtx;
  if (!ctx || !gradeTransferOn()) return;
  const changed = gradeColumnRows(ctx).filter(r => gradeOpen(r.g)).map(r => ({ s: r.s, g: r.g, old: r.g.sent }));
  if (!changed.length) return;
  changed.forEach(x => markGradeSent(x.g, true));
  saveDB();
  refreshStudentViews(ctx.groupId);
  const n = changed.length;
  showUndoToast(`${n} ${n === 1 ? 'Note' : 'Noten'} als übertragen markiert`, () => {
    const still = changed.filter(x => gradeStillThere(ctx.groupId, x.s, x.g));
    if (!still.length) { showToast('Nicht mehr möglich: Die Daten wurden inzwischen ersetzt', 'error'); return; }
    still.forEach(x => { if (x.old) x.g.sent = x.old; else delete x.g.sent; });
    saveDB();
    refreshStudentViews(ctx.groupId);
  });
}

function editGradeColumnFromPage() {
  const ctx = gradeColumnCtx;
  if (!ctx || !ctx.fromTable) return;
  closeModal('modal-grade-column');
  openEditColumnModal(ctx.col.date, ctx.col.label, ctx.col.type, ctx.col.nth);
}

// ─── Dashboard „Noch übertragen“ (BK3) ───────────────────────────────────
// Nur Leistung, Klasse und Namen, nie Noten (Beamer, Regel 78). Ein Tipp öffnet die Leistungsseite.
let dashTransferAll = false;   // „Alle zeigen“, nur Ansichtszustand
const DASH_TRANSFER_MAX = 5;
function renderDashboardTransfer() {
  const list = gradeTransferList();
  if (!list.length) return '';
  const total = list.reduce((n, x) => n + x.open.length, 0);
  const shown = dashTransferAll ? list : list.slice(0, DASH_TRANSFER_MAX);
  const names = open => {
    const n = open.map(x => studentListName(x.s));
    return n.length > 3 ? `${n.slice(0, 3).join(' · ')} und ${n.length - 3} weitere` : n.join(' · ');
  };
  return `<section class="dash-section dash-transfer"><h2 class="dash-heading">Noch übertragen <span class="dash-heading-sub">${total} ${total === 1 ? 'Note' : 'Noten'}</span></h2>
    <div class="dash-transfer-list">${shown.map((x, i) => `<button type="button" class="dash-transfer-row" data-i="${i}">
      <span class="dash-transfer-head"><b>${escHtml(x.col.label || gradeTypeName(x.col.type))}</b> <span>${escHtml(`${x.group.className} ${x.group.subject || ''}`.trim())} · ${escHtml(formatWeekdayShort(x.col.date))}</span></span>
      <span class="dash-transfer-names">${x.open.length} offen: ${escHtml(names(x.open))}</span>
    </button>`).join('')}
    ${list.length > DASH_TRANSFER_MAX ? `<button type="button" class="btn-secondary dash-transfer-more">${dashTransferAll ? 'Weniger zeigen' : `Alle ${list.length} zeigen`}</button>` : ''}</div></section>`;
}
function wireDashboardTransfer(container) {
  const sec = container.querySelector('.dash-transfer');
  if (!sec) return;
  const list = gradeTransferList();
  sec.querySelectorAll('.dash-transfer-row').forEach(btn => {
    const x = list[Number(btn.dataset.i)];
    if (x) btn.addEventListener('click', () => openGradeColumn(x.group.id, x.col));
  });
  const more = sec.querySelector('.dash-transfer-more');
  if (more) more.addEventListener('click', () => { dashTransferAll = !dashTransferAll; renderDashboard(); });
}
