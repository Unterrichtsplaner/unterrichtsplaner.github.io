// BJ1 (30.11.2026): Leistungen einen Namen geben. „Sonstiges“ öffnet in der Schnellauswahl ein Namensfeld;
// in der Notenrunde gilt der Name für alle Noten der Runde (eine Spalte).
const { loadApp, app } = require('./helpers/load-app');

const MON = '2026-11-30';
const st = (id, f) => ({ id, firstName: f, lastName: 'X', grades: [], attendance: [], participation: [], homework: [], studentNotes: [] });
function sampleDB() {
  return {
    settings: { teacherName: 'T', blocks: null },
    lessonSlots: [], lessonData: {}, supervisions: [],
    groups: [{ id: 'g1', subject: 'Mathe', className: '7a', color: '#6366f1', schularbeitWeight: 50 }],
    students: { g1: [st('a', 'Anna'), st('b', 'Ben')] },
  };
}
const $ = id => document.getElementById(id);
const stu = id => app(`db.students.g1.find(s => s.id === "${id}")`);
const toast = () => $('toast-container').textContent;
const chip = type => document.querySelector(`#sw-grade-pad [data-type="${type}"]`);

beforeAll(() => { window.scrollTo = () => {}; localStorage.setItem('lehrerapp_v3', JSON.stringify(sampleDB())); loadApp(); });
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 30, 10, 0));
  localStorage.removeItem('quick_grade_type');
  app('replaceDB(' + JSON.stringify(sampleDB()) + ')');
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden'));
  $('toast-container').innerHTML = '';
});
afterEach(() => { app('endGradeRound()'); vi.useRealTimers(); });

describe('BJ1: Schnellauswahl im Schüler-Fenster', () => {
  it('ohne „Sonstiges“ kein Namensfeld (nur „+ Titel“ wie bisher)', () => {
    app(`openSeatingStudentModal("a", "g1", "${MON}"); openSeatingGradePad()`);
    expect($('sw-grade-title')).toBeNull();
    expect($('sw-grade-title-btn')).not.toBeNull();
  });
  it('Tipp auf „Sonstiges“ öffnet das Namensfeld mit Cursor; der Name wird der Titel der Note', () => {
    app(`openSeatingStudentModal("a", "g1", "${MON}"); openSeatingGradePad()`);
    chip('sonstig').click();
    const t = $('sw-grade-title');
    expect(t).not.toBeNull();
    expect(t.getAttribute('placeholder')).toBe('Name, z. B. Vokabeltest');
    expect(t.getAttribute('aria-label')).toBe('Name der Leistung');
    expect(document.activeElement).toBe(t);
    expect(chip('sonstig').classList.contains('on')).toBe(true);
    t.value = 'Vokabeltest';
    app('giveQuickGrade("2")');
    expect(stu('a').grades).toEqual([{ type: 'sonstig', value: '2.0', date: MON, note: 'Vokabeltest', added: MON }]);   // added: Eintragetag (BK5)
    expect(toast()).toMatch(/Anna X: 2,0 \(Vokabeltest\)/);
  });
  it('leer gelassen heißt die Note wie bisher „Sonstiges“', () => {
    app(`openSeatingStudentModal("a", "g1", "${MON}"); openSeatingGradePad()`);
    chip('sonstig').click();
    app('giveQuickGrade("3")');
    expect(stu('a').grades[0]).toMatchObject({ type: 'sonstig', note: '' });
    expect(toast()).toMatch(/\(Sonstiges\)/);
  });
  it('ist „Sonstiges“ gemerkt, steht das Feld beim Öffnen gleich da – aber ohne Cursor (keine Tastatur vor jeder Note)', () => {
    app('rememberQuickGradeType("g1", "sonstig")');
    app(`openSeatingStudentModal("a", "g1", "${MON}"); openSeatingGradePad()`);
    expect($('sw-grade-title')).not.toBeNull();
    expect(document.activeElement).not.toBe($('sw-grade-title'));
  });
  it('Vorschläge kommen aus den Spalten der Klasse', () => {
    app('db.students.g1[1].grades.push({ type: "sonstig", value: "2.0", date: "2026-11-20", note: "Gedicht" })');
    app(`openSeatingStudentModal("a", "g1", "${MON}"); openSeatingGradePad()`);
    chip('sonstig').click();
    expect($('sw-grade-title').getAttribute('list')).toBe('gf-column-titles');
    expect([...document.querySelectorAll('#gf-column-titles option')].map(o => o.value)).toContain('Gedicht');
  });
});

describe('BJ1: Notenrunde im Sitzplan', () => {
  const bar = () => $('grade-round-bar');
  const nameField = () => bar().querySelector('.grade-round-name');
  const give = (id, val) => app(`giveRoundGrade("${id}", "${val}")`);
  beforeEach(() => app(`seatingRequest = { groupId: "g1", dateStr: "${MON}" }; switchView("seating"); toggleGradeRound()`));

  it('Namensfeld nur bei „Sonstiges“', () => {
    expect(nameField()).toBeNull();
    const sel = bar().querySelector('select');
    sel.value = 'sonstig';
    sel.dispatchEvent(new Event('change'));
    expect(nameField()).not.toBeNull();
    expect(document.activeElement).toBe(nameField());
    sel.value = 'test';
    bar().querySelector('select').dispatchEvent(new Event('change'));
  });
  it('der Name gilt für alle Noten der Runde (eine Spalte) und bleibt beim Neuzeichnen der Leiste stehen', () => {
    const sel = bar().querySelector('select');
    sel.value = 'sonstig';
    sel.dispatchEvent(new Event('change'));
    nameField().value = ' Kopfrechnen ';
    nameField().dispatchEvent(new Event('input'));
    give('a', '1');
    expect(nameField().value).toBe(' Kopfrechnen ');
    give('b', '2');
    expect(stu('a').grades[0]).toMatchObject({ type: 'sonstig', note: 'Kopfrechnen' });
    expect(stu('b').grades[0]).toMatchObject({ type: 'sonstig', note: 'Kopfrechnen' });
    expect(toast()).toMatch(/\(Kopfrechnen\)/);
    expect(app('JSON.stringify(db)')).not.toMatch(/"name":" Kopfrechnen "/);   // der Name der Runde steht nie in db
  });
  it('andere Arten bekommen keinen Namen', () => {
    give('a', '2');
    expect(stu('a').grades[0]).toMatchObject({ type: 'muendlich', note: '' });
  });
});

describe('BJ1: Namensfeld so hoch wie andere Felder', () => {
  it('nimmt nicht die 200-px-Grundgröße von .entry-input als Höhe (die Tafel ist eine Spalte)', () => {
    const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'style.css'), 'utf8');
    expect(css).toMatch(/\.sw-grade-title\{width:100%;flex:0 0 auto;\}/);
  });
});
