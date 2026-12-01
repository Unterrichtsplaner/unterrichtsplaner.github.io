// BK (01.12.2026): Noten in den Schulmanager übertragen. Eine Seite pro Leistung (Notenspalte), Übertragen abhaken
// (Schalter, Standard aus), „Noch übertragen“ im Dashboard, nachgetragene Noten erkennen.
const { loadApp, app, showGradesOnOpen } = require('./helpers/load-app');

const TODAY = '2026-12-01';
const st = (id, f, l, grades = []) => ({ id, firstName: f, lastName: l, grades, attendance: [], participation: [], homework: [], studentNotes: [] });
const voc = (value, extra = {}) => ({ type: 'test', value, date: '2026-11-20', note: 'Vokabeltest', ...extra });
function sampleDB(settings = {}) {
  return {
    settings: { teacherName: 'T', blocks: null, studentSortOrder: 'lastName', ...settings },
    lessonSlots: [], lessonData: {}, supervisions: [],
    groups: [{ id: 'g1', subject: 'Mathe', className: '7b', color: '#6366f1', schularbeitWeight: 50 }],
    students: { g1: [
      st('a', 'Anna', 'Zander', [voc('2.0', { added: '2026-11-20' })]),
      st('b', 'Ben', 'Albers', [voc('3.0', { added: '2026-11-20' })]),
      st('c', 'Cem', 'Meier', [voc('+', { added: '2026-11-20' })]),   // Text zählt nicht und muss nicht übertragen werden
      st('d', 'Dana', 'Kurz'),                                          // fehlt noch
    ] },
  };
}
const $ = id => document.getElementById(id);
const stu = id => app(`db.students.g1.find(s => s.id === "${id}")`);
const COL = '{ date: "2026-11-20", label: "Vokabeltest", type: "test", nth: 0 }';
const openCol = (opts = '{}') => app(`openGradeColumn("g1", ${COL}, ${opts})`);
const rows = () => [...document.querySelectorAll('#gc-list .gc-row')];
const rowOf = id => document.querySelector(`#gc-list .gc-row[data-id="${id}"]`);
const visible = id => !$(id).classList.contains('hidden');

beforeAll(() => { window.scrollTo = () => {}; localStorage.setItem('lehrerapp_v3', JSON.stringify(sampleDB())); loadApp(); });
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 1, 10, 0));
  app('replaceDB(' + JSON.stringify(sampleDB()) + ')');
  app('classGradesShown = false');
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden'));
  $('toast-container').innerHTML = '';
  if (app('choiceResolve')) app('answerChoice(null)');
});
afterEach(() => { vi.useRealTimers(); });

describe('BK5: neue Noten merken sich den Tag des Eintragens', () => {
  it('Tabelle, Formular, Schnellbewertung, Notenrunde und Plus-Konto setzen `added`', () => {
    showGradesOnOpen();
    app('switchView("classes"); openGroupStudents("g1", "grades")');
    app('updateInlineGrade("d", "2026-11-20", "Vokabeltest", "4", "test", 0)');
    expect(stu('d').grades[0]).toMatchObject({ value: '4.0', added: TODAY });

    app('openGradeForm("d", "g1", -1, "2026-11-25", "KA")');
    $('gf-value').value = '2';
    app('saveGradeFromForm()');
    expect(stu('d').grades[1]).toMatchObject({ value: '2.0', note: 'KA', added: TODAY });

    app(`openSeatingStudentModal("b", "g1", "${TODAY}"); openSeatingGradePad(); giveQuickGrade("1")`);
    expect(stu('b').grades.at(-1)).toMatchObject({ value: '1.0', added: TODAY });
    app('closeModal("modal-seating-student")');

    app('gradeRound = { groupId: "g1", done: new Set(), given: [], count: 0 }; giveRoundGrade("a", "3")');
    expect(stu('a').grades.at(-1)).toMatchObject({ value: '3.0', added: TODAY });
    app('endGradeRound()');
  });

  it('Bearbeiten im Formular behält `added`, Übertragen-Merker und die Verbindung zum Plus-Konto', () => {
    app(`var _s = db.students.g1[0]; _s.grades[0].sent = { on: "2026-11-21", value: "2.0" }; _s.grades[0].redeemRef = "r1"`);
    app('openGradeForm("a", "g1", 0)');
    $('gf-value').value = '2,5';
    app('saveGradeFromForm()');
    expect(stu('a').grades[0]).toMatchObject({ value: '2.5', added: '2026-11-20', redeemRef: 'r1', sent: { on: '2026-11-21', value: '2.0' } });
    expect(app('gradeSent(db.students.g1[0].grades[0])')).toBe(false);   // geändert: muss neu übertragen werden
  });
});

describe('BK1: Leistungsseite', () => {
  it('Tipp auf den Spaltenkopf öffnet die Seite für genau diese Leistung', () => {
    showGradesOnOpen();
    app('switchView("classes"); openGroupStudents("g1", "grades")');
    const th = [...document.querySelectorAll('#overview-content thead th')].find(t => t.textContent.includes('Vokabeltest'));
    expect(th.getAttribute('onclick')).toContain('openGradeColumnFromTable');
    app('openGradeColumnFromTable("2026-11-20", "Vokabeltest", "test", 0)');
    expect(visible('modal-grade-column')).toBe(true);
    expect($('gc-title').textContent).toBe('Vokabeltest');
    expect($('gc-sub').textContent).toContain('7b Mathe');
    // Spalte bearbeiten gibt es nur aus der Tabelle heraus
    expect(visible('gc-btn-edit')).toBe(true);
  });

  it('alle Schüler in der Reihenfolge der Tabelle, mit Note oder „fehlt“, oben Schnitt und Anzahl', () => {
    openCol('{ shown: true }');
    expect(rows().map(r => r.dataset.id)).toEqual(['b', 'd', 'c', 'a']);   // Nachname: Albers, Kurz, Meier, Zander
    expect(rowOf('a').textContent).toContain('2,0');
    expect(rowOf('d').textContent).toContain('fehlt');
    expect(rowOf('d').querySelector('.gc-add')).not.toBeNull();
    const sum = $('gc-summary').textContent;
    expect(sum).toContain('Ø 2,5');
    expect(sum).toContain('3 von 4');
    expect(sum).toContain('1 fehlt');
    expect(visible('gc-btn-edit')).toBe(false);
  });

  it('aus dem Dashboard geöffnet sind die Noten verborgen, bis „Anzeigen“ (Beamer, Regel 16)', () => {
    openCol();
    expect(document.querySelector('#gc-list .grades-veil')).not.toBeNull();
    expect($('gc-list').textContent).not.toContain('2,0');
    expect($('gc-summary').textContent).not.toContain('Ø');
    document.querySelector('#gc-list .grades-veil button').click();
    expect($('gc-list').textContent).toContain('2,0');
    // Zustand wird nie gespeichert: neu geöffnet wieder verborgen
    app('closeModal("modal-grade-column")');
    openCol();
    expect(document.querySelector('#gc-list .grades-veil')).not.toBeNull();
  });

  it('„+ Note“ bei fehlender Note öffnet das Notenformular mit Datum, Titel und Art der Leistung', () => {
    openCol('{ shown: true }');
    rowOf('d').querySelector('.gc-add').click();
    expect(visible('modal-grade-form')).toBe(true);
    expect($('gf-date').value).toBe('2026-11-20');
    expect($('gf-label').value).toBe('Vokabeltest');
    expect($('gf-type').value).toBe('test');
    $('gf-value').value = '5';
    app('saveGradeFromForm()');
    expect(rowOf('d').textContent).toContain('5,0');   // Seite zeichnet sich neu
  });

  it('BK5: eine später eingetragene Note heißt „nachgetragen“', () => {
    vi.setSystemTime(new Date(2026, 10, 28, 9, 0));
    app('openGradeForm("d", "g1", -1, "2026-11-20", "Vokabeltest", "test")');
    $('gf-value').value = '4';
    app('saveGradeFromForm()');
    vi.setSystemTime(new Date(2026, 11, 1, 10, 0));
    openCol('{ shown: true }');
    expect(rowOf('d').textContent).toContain('nachgetragen 28.11.');
    expect(rowOf('a').textContent).not.toContain('nachgetragen');
  });
});

describe('BK2: Übertragen abhaken', () => {
  it('Schalter aus: kein Abhaken, keine Punkte, kein Dashboard', () => {
    openCol('{ shown: true }');
    expect(document.querySelector('#gc-list .gc-sent')).toBeNull();
    expect(visible('gc-btn-all')).toBe(false);
    app('switchView("dashboard")');
    expect(document.querySelector('.dash-transfer')).toBeNull();
  });

  it('einzeln abhaken und wieder lösen; Text wie „+“ muss nicht übertragen werden', () => {
    app('db.settings.gradeTransfer = true');
    openCol('{ shown: true }');
    expect($('gc-summary').textContent).toContain('2 offen');
    expect(rowOf('c').querySelector('.gc-sent')).toBeNull();
    const btn = rowOf('a').querySelector('.gc-sent');
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    btn.click();
    expect(stu('a').grades[0].sent).toEqual({ on: TODAY, value: '2.0' });
    expect(rowOf('a').querySelector('.gc-sent').getAttribute('aria-pressed')).toBe('true');
    expect($('gc-summary').textContent).toContain('1 offen');
    rowOf('a').querySelector('.gc-sent').click();
    expect(stu('a').grades[0].sent).toBeUndefined();
  });

  it('„Alle als übertragen markieren“ mit „Rückgängig“', () => {
    app('db.settings.gradeTransfer = true');
    stu('b').grades[0].sent = { on: '2026-11-22', value: '3.0' };
    openCol('{ shown: true }');
    expect($('gc-btn-all').getAttribute('onclick')).toBe('markGradeColumnSent()');   // Inline-onclick läuft im Test nicht (Regel 18)
    app('markGradeColumnSent()');
    expect(stu('a').grades[0].sent).toEqual({ on: TODAY, value: '2.0' });
    expect(stu('b').grades[0].sent).toEqual({ on: '2026-11-22', value: '3.0' });   // schon übertragene behalten ihr Datum
    expect(stu('c').grades[0].sent).toBeUndefined();
    expect(visible('gc-btn-all')).toBe(false);
    expect($('gc-summary').textContent).toContain('alle übertragen');
    document.querySelector('#toast-container .toast-undo button').click();
    expect(stu('a').grades[0].sent).toBeUndefined();
    expect(stu('b').grades[0].sent).toEqual({ on: '2026-11-22', value: '3.0' });
  });

  it('wird eine übertragene Note in der Tabelle geändert, ist sie wieder offen', () => {
    app('db.settings.gradeTransfer = true');
    showGradesOnOpen();
    stu('a').grades[0].sent = { on: '2026-11-22', value: '2.0' };
    app('switchView("classes"); openGroupStudents("g1", "grades")');
    app('updateInlineGrade("a", "2026-11-20", "Vokabeltest", "1-", "test", 0)');
    expect(app('gradeSent(db.students.g1.find(s => s.id === "a").grades[0])')).toBe(false);
  });

  it('Notentabelle: Punkt an offenen Noten, Spaltenkopf nennt die Zahl', () => {
    app('db.settings.gradeTransfer = true');
    showGradesOnOpen();
    stu('b').grades[0].sent = { on: '2026-11-22', value: '3.0' };
    app('switchView("classes"); openGroupStudents("g1", "grades")');
    expect(document.querySelectorAll('#overview-content .ov-grade-open').length).toBe(1);   // nur Anna (Cem: „+“)
    const badge = document.querySelector('#overview-content thead .col-open');
    expect(badge.textContent).toBe('1');
    expect(badge.getAttribute('title')).toBe('1 Note noch nicht übertragen');
  });
});

describe('BK3: „Noch übertragen“ im Dashboard', () => {
  it('nennt Leistung, Klasse und die Namen der offenen Noten, neueste Nachträge zuerst', () => {
    app('db.settings.gradeTransfer = true');
    stu('a').grades.push({ type: 'schularbeit', value: '4.0', date: '2026-10-10', note: 'KA 1', added: '2026-11-30' });
    stu('b').grades[0].sent = { on: '2026-11-22', value: '3.0' };
    app('switchView("dashboard")');
    const sec = document.querySelector('.dash-transfer');
    expect(sec.querySelector('.dash-heading').textContent).toContain('2 Noten');
    const items = [...sec.querySelectorAll('.dash-transfer-row')];
    expect(items.map(r => r.querySelector('b').textContent)).toEqual(['KA 1', 'Vokabeltest']);   // nachgetragen am 30.11. oben
    expect(items[1].textContent).toContain('7b Mathe');
    expect(items[1].textContent).toContain('Zander, Anna');
    expect(sec.textContent).not.toContain('2,0');   // nie Noten im Dashboard (Beamer)
    items[1].click();
    expect(visible('modal-grade-column')).toBe(true);
    expect($('gc-title').textContent).toBe('Vokabeltest');
  });

  it('alles übertragen: kein Abschnitt', () => {
    app('db.settings.gradeTransfer = true');
    stu('a').grades[0].sent = { on: TODAY, value: '2.0' };
    stu('b').grades[0].sent = { on: TODAY, value: '3.0' };
    app('switchView("dashboard")');
    expect(document.querySelector('.dash-transfer')).toBeNull();
  });
});

describe('BK4: Schalter in den Einstellungen', () => {
  const save = on => {
    app('openSettings()');
    $('settings-grade-transfer').checked = on;
    app('saveSettings()');
  };
  it('Standard aus; Einschalten fragt, „Ja“ hakt alle bisherigen Noten ab', async () => {
    app('openSettings()');
    expect($('settings-grade-transfer').checked).toBe(false);
    app('closeModal("modal-settings")');
    save(true);
    expect(app('db.settings.gradeTransfer')).toBe(true);
    expect(visible('modal-choice')).toBe(true);
    app('answerChoice("all")');
    await Promise.resolve(); await Promise.resolve();
    expect(stu('a').grades[0].sent).toEqual({ on: TODAY, value: '2.0' });
    expect(stu('c').grades[0].sent).toBeUndefined();
  });
  it('„Nein“ lässt alles offen; Ausschalten löscht nur den Schalter', async () => {
    save(true);
    app('answerChoice("none")');
    await Promise.resolve(); await Promise.resolve();
    expect(stu('a').grades[0].sent).toBeUndefined();
    save(false);
    expect('gradeTransfer' in app('db.settings')).toBe(false);
    expect(visible('modal-choice')).toBe(false);
  });
});

describe('Abgleich (Regel 83)', () => {
  const base = () => sampleDB();
  const clone = x => JSON.parse(JSON.stringify(x));
  it('Abhaken auf dem einen Gerät, Note auf dem anderen: beides bleibt, keine Frage', () => {
    const l = clone(base()), c = clone(base());
    l.students.g1[0].grades[0].sent = { on: TODAY, value: '2.0' };
    c.students.g1[3].grades.push(voc('4.0', { added: TODAY }));
    const r = app('mergeDB')(base(), l, c);
    expect(r.conflicts).toEqual([]);
    expect(r.merged.students.g1[0].grades[0].sent).toEqual({ on: TODAY, value: '2.0' });
    expect(r.merged.students.g1[3].grades[0].value).toBe('4.0');
  });
  it('abgehakt in der Cloud, hier unverändert: Merker kommt an', () => {
    const l = clone(base()), c = clone(base());
    c.students.g1[0].grades[0].sent = { on: TODAY, value: '2.0' };
    const r = app('mergeDB')(base(), l, c);
    expect(r.conflicts).toEqual([]);
    expect(r.merged.students.g1[0].grades[0].sent).toEqual({ on: TODAY, value: '2.0' });
  });
});
