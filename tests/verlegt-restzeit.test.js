// BL1: Restzeit in der Sitzplan-Leiste bei verlegten Stunden. Liegt am neuen Platz noch eine Stunde, die dort gar nicht
// stattfindet (weggelegt oder ausgefallen), zählte sie beim Teilen des Blocks mit: Eine als „Hälfte“ gespeicherte Stunde
// (aus der Zeit mit Doppelstunden, AH3b) lief dann nur eine halbe Einzelstunde lang – vorher „Nächste Stunde“, danach „Vorbei“.
const { loadApp, app } = require('./helpers/load-app');

const MON = '2026-11-02';
beforeAll(() => { loadApp(); });
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 2, 7, 0));
  app(`db.settings.blocks = [
      { num: 1, label: '1. Stunde', start: '08:00', end: '08:45' }, { num: 2, label: '2. Stunde', start: '08:50', end: '09:35' },
      { num: 3, label: '3. Stunde', start: '09:55', end: '10:40' }, { num: 4, label: '4. Stunde', start: '10:45', end: '11:30' }];
    db.groups = [{ id: 'g1', subject: 'Mathe', className: '7a', schularbeitWeight: 50 }, { id: 'g2', subject: 'Physik', className: '9c', schularbeitWeight: 50 }];
    db.students = { g1: [], g2: [] }; db.lessonData = {};
    db.lessonSlots = [{ id: 'a', day: 0, block: 1, part: 'second', subject: 'Mathe', groupId: 'g1', recurring: 'weekly' },
                      { id: 'b', day: 0, block: 3, part: 'first', subject: 'Physik', groupId: 'g2', recurring: 'weekly' }]`);
});
afterEach(() => vi.useRealTimers());
const at = (h, m) => vi.setSystemTime(new Date(2026, 10, 2, h, m));
const cockpit = (g = 'g1') => app(`seatingCockpitInfo(${JSON.stringify(g)}, "${MON}")`);

describe('BL1: verlegte Stunde läuft die ganze Stunde', () => {
  it('9c weggelegt, 7a nur heute in die 3. Stunde: Leiste zeigt die Restzeit ab Beginn', () => {
    app(`moveOccurrenceOnce(db.lessonSlots.find(s => s.id === 'b'), "${MON}", { day: 0, block: 4, dateStr: "${MON}" })`);
    app(`moveOccurrenceOnce(db.lessonSlots.find(s => s.id === 'a'), "${MON}", { day: 0, block: 3, dateStr: "${MON}" })`);
    const copy = app(`lessonsOnDate("${MON}").find(l => l.slot.groupId === 'g1' && !l.ausfall)`);
    expect(copy.block.num).toBe(3);
    expect(copy.range).toEqual({ start: 595, end: 640 });   // 09:55–10:40, nicht die halbe Stunde
    at(10, 0);
    expect(cockpit()).toMatchObject({ running: true, minsLeft: 40 });
    at(10, 30);
    expect(cockpit()).toMatchObject({ running: true, minsLeft: 10 });
  });
  it('ausgefallene Stunde am Platz zählt auch nicht mit', () => {
    app(`db.lessonData["b_${MON}"] = { ausfall: true }`);
    app(`moveOccurrenceOnce(db.lessonSlots.find(s => s.id === 'a'), "${MON}", { day: 0, block: 3, dateStr: "${MON}" })`);
    at(10, 0);
    expect(cockpit()).toMatchObject({ running: true, minsLeft: 40 });
  });
  it('Stundenplan-Kachel zeigt dieselbe Restzeit', () => {
    app(`moveOccurrenceOnce(db.lessonSlots.find(s => s.id === 'b'), "${MON}", { day: 0, block: 4, dateStr: "${MON}" })`);
    app(`moveOccurrenceOnce(db.lessonSlots.find(s => s.id === 'a'), "${MON}", { day: 0, block: 3, dateStr: "${MON}" })`);
    at(10, 0);
    const block = app('getBlocks().find(b => b.num === 3)');
    const html = app(`buildTimetableCell(parseDate("${MON}"), 0, getBlocks().find(b => b.num === 3), timetableClock(new Date())).innerHTML`);
    expect(block.num).toBe(3);
    expect(html).toMatch(/noch 40 min/);
  });
  it('zwei stattfindende Hälften in einem Doppelblock bleiben Hälften', () => {
    app(`db.settings.blocks = [{ num: 1, label: '1. Block', start: '08:00', end: '09:30' }];
      db.lessonSlots = [{ id: 'x', day: 0, block: 1, part: 'first', groupId: 'g1', subject: 'Mathe', recurring: 'weekly' },
                        { id: 'y', day: 0, block: 1, part: 'second', groupId: 'g2', subject: 'Physik', recurring: 'weekly' }]`);
    expect(app(`lessonsOnDate("${MON}").map(l => l.range)`)).toEqual([{ start: 480, end: 525 }, { start: 525, end: 570 }]);
  });
});
