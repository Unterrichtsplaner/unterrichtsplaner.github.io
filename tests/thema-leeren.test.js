// BL2: Wer im Stunden-Fenster ein Thema aus der Planung leert, bekam es sofort zurück (der Hinweis dazu verschwand unter
// „Gespeichert ✓“). Jetzt eine Rückfrage: „Auf die nächste Stunde schieben“ (diese Stunde bleibt ohne Thema, Merker
// `noTopic`, die Reihe rückt nach) oder „Aus der Planung löschen“, beides mit „Rückgängig“; Abbrechen = bleibt.
const { loadApp, app } = require('./helpers/load-app');

// 7a: Mo 1. Block und Do 1. Block. Heute: Mo 09.11.2026.
const st = (id, n) => ({ id, firstName: n, lastName: 'X', grades: [], attendance: [], participation: [], homework: [], studentNotes: [] });
function sampleDB(plan) {
  return {
    settings: { teacherName: 'T', blocks: null, halfYearEnd: '2027-01-29',
      holidays: [{ id: 'w', label: 'Weihnachtsferien', from: '2026-12-21', until: '2027-01-01' }] },
    lessonSlots: [
      { id: 'mo', day: 0, block: 1, part: 'full', subject: 'Mathe', color: '#3d63dd', groupId: 'g1', recurring: 'weekly' },
      { id: 'do', day: 3, block: 1, part: 'full', subject: 'Mathe', color: '#3d63dd', groupId: 'g1', recurring: 'weekly' },
    ],
    lessonData: {},
    groups: [{ id: 'g1', subject: 'Mathe', className: '7a', color: '#3d63dd', schularbeitWeight: 50, plan }],
    students: { g1: [st('a', 'Anna')] },
    supervisions: [],
  };
}
const T = (id, title, extra = {}) => ({ id, title, ...extra });
const LIST = [T('t1', 'Brüche erweitern'), T('t2', 'Brüche kürzen', { lessons: 2 }), T('t4', 'Dezimalzahlen')];
const assign = () => {
  const r = app('planAssignments(db.groups[0])');
  const out = {};
  r.byKey.forEach((v, k) => { out[k] = v.topic.title + (v.of > 1 ? ` ${v.unit}/${v.of}` : ''); });
  return out;
};
const plan = () => app('db.groups[0].plan');
const input = () => document.getElementById('lesson-plan-input');
const openL = (slot, date) => app(`openLessonDetail("${slot}", "${date}")`);
const type = text => { input().value = text; input().dispatchEvent(new Event('input')); };
const save = () => app('saveLessonDataAndClose()');
const tick = () => new Promise(r => setTimeout(r, 0));
const choiceOpen = () => !document.getElementById('modal-choice').classList.contains('hidden');
const choiceButtons = () => [...document.querySelectorAll('#modal-choice-buttons button')].map(b => b.textContent);
const choose = label => [...document.querySelectorAll('#modal-choice-buttons button')].find(b => b.textContent === label).click();
const undo = () => [...document.querySelectorAll('#toast-container .toast-undo button')].pop().click();
const toasts = () => document.getElementById('toast-container').textContent;
const MOVE = 'Auf die nächste Stunde schieben', DEL = 'Aus der Planung löschen';

beforeAll(() => { localStorage.setItem('lehrerapp_v3', JSON.stringify(sampleDB([]))); loadApp(); });
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 9, 7, 0));
  app('replaceDB(' + JSON.stringify(sampleDB(LIST)) + ')');
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden'));
  document.getElementById('toast-container').innerHTML = '';
  window.innerWidth = 1024;
});
afterEach(() => { if (choiceOpen()) app('answerChoice(null)'); vi.useRealTimers(); });

describe('Thema aus der Liste leeren fragt nach', () => {
  it('Schließen mit leerem Feld: Rückfrage nennt das Thema, beide Wege und Abbrechen', async () => {
    openL('mo', '2026-11-09'); type(''); save();
    await tick();
    expect(choiceOpen()).toBe(true);
    expect(document.getElementById('modal-lesson').classList.contains('hidden')).toBe(true);
    expect(document.getElementById('modal-choice-text').textContent).toMatch(/Brüche erweitern/);
    expect(choiceButtons()).toEqual([MOVE, DEL, 'Abbrechen']);
    expect(plan().map(t => t.title)).toEqual(['Brüche erweitern', 'Brüche kürzen', 'Dezimalzahlen']);   // noch nichts geändert
  });

  it('Enter im leeren Feld fragt auch, das Fenster bleibt offen', async () => {
    openL('mo', '2026-11-09'); type('');
    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await tick();
    expect(choiceOpen()).toBe(true);
    expect(document.getElementById('modal-lesson').classList.contains('hidden')).toBe(false);
    choose(MOVE);
    await tick();
    expect(input().value).toBe('');
    expect(document.querySelector('#lesson-plan-box .lesson-plan-free')).not.toBeNull();
    app('closeModal("modal-lesson")');
  });

  it('Abbrechen: alles bleibt, wie es war', async () => {
    const lm = app('db.settings.lastModified');
    openL('mo', '2026-11-09'); type(''); save();
    await tick();
    choose('Abbrechen');
    await tick();
    expect(plan().map(t => t.title)).toEqual(['Brüche erweitern', 'Brüche kürzen', 'Dezimalzahlen']);
    expect(app('db.lessonData["mo_2026-11-09"]')).toBeUndefined();
    expect(app('db.settings.lastModified')).toBe(lm);
    expect(assign()['mo_2026-11-09']).toBe('Brüche erweitern');
  });
});

describe('Auf die nächste Stunde schieben', () => {
  it('diese Stunde bleibt ohne Thema, die Reihe rückt eine Stunde nach', async () => {
    openL('mo', '2026-11-09'); type(''); save();
    await tick();
    choose(MOVE);
    await tick();
    expect(app('db.lessonData["mo_2026-11-09"]')).toEqual({ noTopic: true });
    expect(assign()).toMatchObject({
      'do_2026-11-12': 'Brüche erweitern', 'mo_2026-11-16': 'Brüche kürzen 1/2', 'do_2026-11-19': 'Brüche kürzen 2/2', 'mo_2026-11-23': 'Dezimalzahlen',
    });
    expect(assign()['mo_2026-11-09']).toBeUndefined();
    expect(toasts()).toMatch(/nächste Stunde/);
  });

  it('„Rückgängig“ nimmt es zurück, ohne leeren Eintrag zu hinterlassen', async () => {
    openL('mo', '2026-11-09'); type(''); save();
    await tick(); choose(MOVE); await tick();
    undo();
    expect(app('db.lessonData["mo_2026-11-09"]')).toBeUndefined();
    expect(assign()['mo_2026-11-09']).toBe('Brüche erweitern');
  });

  it('wiedergeöffnet: leeres Feld mit Hinweis, „Planung hier fortsetzen“ holt das Thema zurück', async () => {
    openL('mo', '2026-11-09'); type(''); save();
    await tick(); choose(MOVE); await tick();
    openL('mo', '2026-11-09');
    expect(input().value).toBe('');
    const free = document.querySelector('#lesson-plan-box .lesson-plan-free');
    expect(free.textContent).toMatch(/Ohne Thema/);
    free.querySelector('button').click();
    expect(app('db.lessonData["mo_2026-11-09"]')).toBeUndefined();
    expect(input().value).toBe('Brüche erweitern');
    app('closeModal("modal-lesson")');
  });

  it('andere Notizen der Stunde bleiben beim Fortsetzen', async () => {
    app('db.lessonData["mo_2026-11-09"] = { notes: "Raum 12", noTopic: true }');
    openL('mo', '2026-11-09');
    document.querySelector('#lesson-plan-box .lesson-plan-free button').click();
    expect(app('db.lessonData["mo_2026-11-09"]')).toEqual({ notes: 'Raum 12' });
    app('closeModal("modal-lesson")');
  });

  it('ein neu eingetipptes Thema hebt „ohne Thema“ auf und liegt genau in dieser Stunde', async () => {
    app('db.lessonData["mo_2026-11-09"] = { noTopic: true }');
    openL('mo', '2026-11-09'); type('Wiederholung'); save();
    await tick();
    expect(choiceOpen()).toBe(false);
    expect(app('db.lessonData["mo_2026-11-09"]')).toBeUndefined();   // nur der Merker stand drin
    expect(assign()['mo_2026-11-09']).toBe('Wiederholung');
  });

  it('mitten in einer Reihe: die zweite Stunde rückt nach', async () => {
    app('db.groups[0].plan[0].doneLessons = ["mo_2026-11-02"]; db.groups[0].plan[0].done = "2026-11-02"');
    app('db.groups[0].plan[1].doneLessons = ["do_2026-11-05"]');
    openL('mo', '2026-11-09');
    expect(input().value).toBe('Brüche kürzen');
    type(''); save();
    await tick(); choose(MOVE); await tick();
    expect(assign()).toMatchObject({ 'do_2026-11-12': 'Brüche kürzen 2/2', 'mo_2026-11-16': 'Dezimalzahlen' });
  });

  it('ein reiner „ohne Thema“-Vermerk zählt nicht als Eintrag der Stunde', () => {
    app('db.lessonData["mo_2026-11-09"] = { noTopic: true }');
    expect(app('lessonEntryDates("mo")')).toEqual([]);
  });

  it('der Vermerk zieht mit, wenn die Stunde nur an diesem Tag verlegt wird', () => {
    app('db.lessonData["mo_2026-11-16"] = { noTopic: true }');
    const id = app('moveOccurrenceOnce(db.lessonSlots[0], "2026-11-16", { day: 1, block: 2, dateStr: "2026-11-17" }).id');
    expect(app(`db.lessonData["${id}_2026-11-17"]`)).toEqual({ noTopic: true });
    expect(assign()[`${id}_2026-11-17`]).toBeUndefined();
  });
});

describe('Aus der Planung löschen', () => {
  it('löscht das Thema, die nächsten rücken auf; „Rückgängig“ setzt es an dieselbe Stelle', async () => {
    openL('mo', '2026-11-09'); type(''); save();
    await tick(); choose(DEL); await tick();
    expect(plan().map(t => t.id)).toEqual(['t2', 't4']);
    expect(assign()['mo_2026-11-09']).toBe('Brüche kürzen 1/2');
    expect(toasts()).toMatch(/gelöscht/);
    undo();
    expect(plan().map(t => t.id)).toEqual(['t1', 't2', 't4']);
  });

  it('schon teilweise abgehakt: abgehakte Stunden bleiben, der Rest fällt weg (Thema ist dann erledigt)', async () => {
    app('db.groups[0].plan[0].doneLessons = ["mo_2026-11-02"]; db.groups[0].plan[0].done = "2026-11-02"');
    app('db.groups[0].plan[1].doneLessons = ["do_2026-11-05"]');
    openL('mo', '2026-11-09'); type(''); save();
    await tick();
    expect(document.getElementById('modal-choice-text').textContent).toMatch(/abgehakt/);
    choose(DEL); await tick();
    const t2 = plan().find(t => t.id === 't2');
    expect(t2).toMatchObject({ lessons: 1, done: '2026-11-05', doneLessons: ['do_2026-11-05'] });
    expect(assign()['mo_2026-11-09']).toBe('Dezimalzahlen');
    undo();
    expect(plan().find(t => t.id === 't2')).toEqual({ id: 't2', title: 'Brüche kürzen', lessons: 2, doneLessons: ['do_2026-11-05'] });
  });
});

describe('Sync während der Rückfrage', () => {
  it('Thema inzwischen weg: nichts geändert, Hinweis', async () => {
    openL('mo', '2026-11-09'); type(''); save();
    await tick();
    app('db.groups[0].plan.splice(0, 1)');
    choose(DEL); await tick();
    expect(plan().map(t => t.id)).toEqual(['t2', 't4']);
    expect(toasts()).toMatch(/gibt es nicht mehr/);
  });
});

describe('Abgleich (Regel 83)', () => {
  const base = () => ({ ...sampleDB(LIST), lessonData: { 'mo_2026-11-09': { notes: 'x' } } });
  const clone = x => JSON.parse(JSON.stringify(x));
  it('eine Seite setzt „ohne Thema“: wird übernommen, ohne Frage', () => {
    const b = base(), l = clone(b), c = clone(b);
    l.lessonData['mo_2026-11-09'].noTopic = true;
    c.lessonData['mo_2026-11-09'].notes = 'x\ny';
    const r = app('mergeDB')(clone(b), l, c);
    expect(r.conflicts).toEqual([]);
    expect(r.merged.lessonData['mo_2026-11-09']).toEqual({ notes: 'x\ny', noTopic: true });
  });
  it('das Feld hat einen Klartext-Namen für Fragen', () => {
    expect(app('MERGE_SPEC').fields.lessonData.map.fields.noTopic).toMatchObject({ what: expect.stringMatching(/Thema/) });
  });
});
