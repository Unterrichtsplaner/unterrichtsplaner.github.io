// Leistungsseite selbst sortieren (BUGS BO1, Wunsch 08.12.: aus dem Dashboard „Noch übertragen“ heraus die Sortierung
// ändern, ohne erst in die Notenübersicht zu wechseln). Eine gemeinsame Wahl mit Schülerliste und Tabellen (student_list_sort,
// Regel 104); Notenschnitt und Mitarbeit nur bei aufgedeckten Noten.
const { loadApp, app } = require('./helpers/load-app');

const st = (id, first, last, grades) => ({ id, firstName: first, lastName: last, grades, attendance: [], participation: [], homework: [], studentNotes: [] });
const G = value => ({ type: 'muendlich', value, date: '2026-10-15', note: '' });
function sampleDB() {
  return {
    settings: { teacherName: 'T', blocks: null, gradeTransfer: true },
    lessonSlots: [], lessonData: {}, supervisions: [],
    groups: [{ id: 'g1', subject: 'Mathe', className: '7b', color: '#3d63dd', schularbeitWeight: 50 }],
    students: { g1: [st('a', 'Ben', 'Zander', [G('3.0')]), st('b', 'Anna', 'Yilmaz', [G('1.0')]), st('c', 'Clara', 'Abel', [G('2.0')])] },
  };
}
const COL = '{ date: "2026-10-15", label: "", type: "muendlich" }';
const sel = () => document.getElementById('gc-sort');
const names = () => [...document.querySelectorAll('#gc-list .gc-name')].map(x => x.textContent.trim());
const options = () => [...sel().options].map(o => o.value);
const choose = v => { const s = sel(); s.value = v; s.dispatchEvent(new Event('change')); };

beforeAll(() => { localStorage.setItem('lehrerapp_v3', JSON.stringify(sampleDB())); loadApp(); });
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 4, 10, 0));
  localStorage.removeItem('student_list_sort');
  app('db = ' + JSON.stringify(sampleDB()));
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden'));
  app('switchView("dashboard")');
  app(`openGradeColumn("g1", ${COL})`);   // wie aus dem Dashboard: Noten verborgen
});
afterEach(() => vi.useRealTimers());

describe('BO1: Sortierung auf der Leistungsseite', () => {
  it('Auswahl da, verborgen nur Namen und Fehltage', () => {
    expect(sel()).not.toBeNull();
    expect(sel().getAttribute('aria-label')).toBe('Liste sortieren');
    expect(options()).toEqual(['first', 'last', 'absent']);
    expect(sel().value).toBe('first');
  });

  it('Nachname: sortiert sofort, gilt für alle Listen, Fokus bleibt auf der Auswahl', () => {
    app('document.querySelector("#gc-list .grades-veil button").click()');
    expect(names()).toEqual(['Anna Yilmaz', 'Ben Zander', 'Clara Abel']);
    choose('last');
    expect(names()).toEqual(['Abel, Clara', 'Yilmaz, Anna', 'Zander, Ben']);
    expect(localStorage.getItem('student_list_sort')).toBe('last');
    expect(document.activeElement).toBe(sel());
    expect(sel().value).toBe('last');
    // Gemeinsame Wahl: Die Tabelle der Klassenansicht sortiert danach genauso
    app('closeModal("modal-grade-column")');
    app('openGroupStudents("g1", "grades")');
    app('toggleClassGrades()');
    expect(document.getElementById('overview-sort').value).toBe('last');
    expect([...document.querySelectorAll('#overview-content tbody .ov-name-text')].map(x => x.textContent.trim())[0]).toBe('Abel, Clara');
  });

  it('Notenschnitt nur nach „Anzeigen“, dann beste zuerst', () => {
    app('document.querySelector("#gc-list .grades-veil button").click()');
    expect(options()).toEqual(['first', 'last', 'avg', 'part', 'absent']);
    choose('avg');
    expect(names()[0]).toBe('Anna Yilmaz');
    expect(names()[2]).toBe('Ben Zander');
    // Neu geöffnet (verborgen): alphabetisch, Auswahl zeigt das, was gilt
    app('closeModal("modal-grade-column")');
    app(`openGradeColumn("g1", ${COL})`);
    expect(sel().value).toBe('first');
    expect(localStorage.getItem('student_list_sort')).toBe('avg');   // die Wahl bleibt gemerkt
  });
});
