// BN1: Auf dem iPad (App vom Home-Bildschirm) stand ein eben gegebenes Plus erst nach einem Ansichtswechsel auf der Karte.
// Der Sitzplan wurde nur gezeichnet, solange das Schüler-Fenster (mit Unschärfe dahinter) noch offen war; Safari malte die
// Fläche danach nicht neu. Darum wird nach dem Schließen noch einmal gezeichnet, dann ohne Fenster darüber.
const { loadApp, app } = require('./helpers/load-app');

const DAY = '2026-12-08';
const student = (id, firstName) => ({ id, firstName, lastName: 'Muster', grades: [], attendance: [], participation: [], homework: [], studentNotes: [] });
function sampleDB() {
  return {
    settings: { teacherName: 'T', blocks: null },
    lessonSlots: [{ id: 'l1', day: 1, block: 1, part: 'full', subject: 'Mathe', color: '#6366f1', groupId: 'g1', recurring: 'weekly' }],
    lessonData: {},
    groups: [{ id: 'g1', subject: 'Mathe', className: '7a', color: '#6366f1', schularbeitWeight: 50, seatingCols: 3, seatingRows: 2 }],
    students: { g1: [student('a', 'Anna'), student('b', 'Ben')] },
    supervisions: [],
  };
}
const card = id => document.querySelector(`.seating-card[data-id="${id}"]`);
const modalHidden = () => document.getElementById('modal-seating-student').classList.contains('hidden');
const frame = () => new Promise(r => setTimeout(r, 50));

let renders;
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 8, 10, 0));
  localStorage.setItem('lehrerapp_v3', JSON.stringify(sampleDB()));
  loadApp();
  app(`seatingRequest = { groupId: "g1", dateStr: "${DAY}" }; switchView("seating")`);
  // Jedes Zeichnen merkt sich, ob das Schüler-Fenster dabei noch offen war
  renders = [];
  globalThis.__noteRender = () => renders.push(modalHidden() ? 'zu' : 'offen');
  app('const __render = renderSeatingPlan; renderSeatingPlan = function () { __noteRender(); return __render.apply(this, arguments); }');
});
afterAll(() => vi.useRealTimers());

describe('BN1: Plus steht sofort auf der Karte', () => {
  it('nach dem Eintragen wird gezeichnet, wenn das Fenster schon zu ist', async () => {
    card('a').click();
    expect(modalHidden()).toBe(false);
    renders.length = 0;
    app('addParticipationSmiley("positive")');
    expect(modalHidden()).toBe(true);
    await frame();
    expect(renders).toContain('zu');
    expect(card('a').querySelector('.sc-part').textContent).toBe('+');
  });

  it('Fokus bleibt auf der Karte des Schülers', async () => {
    card('b').focus(); card('b').click();
    app('addParticipationSmiley("excellent")');
    await frame();
    expect(document.activeElement).toBe(card('b'));
    expect(card('b').querySelector('.sc-part').textContent).toBe('++');
  });

  it('außerhalb des Sitzplans wird nichts nachgezeichnet', async () => {
    app('switchView("dashboard")');
    app('openSeatingStudentModal("a", "g1", "' + DAY + '")');
    renders.length = 0;
    app('closeModal("modal-seating-student")');
    await frame();
    expect(renders).toEqual([]);
  });
});
