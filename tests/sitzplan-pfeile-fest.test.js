// BM1 (06.12.2026): ↑/↓ im Sitzplan-Kopf bleiben an ihrem Platz, auch wenn man 10-mal schnell hintereinander tippt.
// Die Knöpfe sind fest breit (Text mit „…“), der Platz für den Klassennamen richtet sich nach dem längsten Namen aller
// Klassen und das Datum hat eine feste Mindestbreite. fitSeatingHeader entscheidet nach diesem festen Platz, nie nach
// dem gerade gezeigten Namen. jsdom kennt kein Layout: Breiten werden hier aus der Textlänge nachgebildet,
// das echte Nachmessen passiert im Browser.
const fs = require('fs');
const path = require('path');
const { loadApp, app } = require('./helpers/load-app');

const CSS = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
const wideBlock = () => {
  const i = CSS.indexOf('/* BM1');
  expect(i).toBeGreaterThan(-1);
  const start = CSS.indexOf('@container seating (min-width: 621px){', i);
  expect(start).toBeGreaterThan(-1);
  return CSS.slice(start, CSS.indexOf('\n}', start));
};

const NOW = new Date('2026-12-07T08:00:00');   // Montag
const stu = (id, firstName) => ({ id, firstName, lastName: 'Test', grades: [], attendance: [], participation: [], homework: [], studentNotes: [] });
function sampleDB() {
  const slot = (id, day, block, groupId) => ({ id, day, block, part: 'full', subject: 'Mathe', groupId, recurring: 'weekly', color: '#6366f1' });
  return {
    settings: { teacherName: 'Test', school: '', blocks: null },
    lessonSlots: [slot('a', 0, 1, 'g1'), slot('b', 0, 2, 'g2'), slot('c', 2, 1, 'g3')],
    lessonData: {},
    groups: [
      { id: 'g1', subject: 'Mathe', className: '7a', color: '#6366f1', schularbeitWeight: 50, seatingCols: 4, seatingRows: 3 },
      { id: 'g2', subject: 'Physik', className: 'Q11 Leistungskurs Physik', color: '#10b981', schularbeitWeight: 50, seatingCols: 4, seatingRows: 3 },
      { id: 'g3', subject: 'Mathe', className: '9c', color: '#f59e0b', schularbeitWeight: 50, seatingCols: 4, seatingRows: 3 },
    ],
    students: { g1: [stu('s1', 'Anna')], g2: [stu('s2', 'Ben')], g3: [stu('s3', 'Cem')] },
  };
}

// Nachgebildetes Layout: ein Probe-Knopf ist so breit wie sein Text (10 px je Zeichen), der Platz der Klasse so breit
// wie `slot` (wie ihn die Leiste gerade hergibt).
let slot = 1000;
const origRect = Element.prototype.getBoundingClientRect;
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  window.scrollTo = () => {};
  localStorage.setItem('lehrerapp_v3', JSON.stringify(sampleDB()));
  loadApp();
  Element.prototype.getBoundingClientRect = function () {
    let width = 0;
    if (this.classList.contains('seating-class-pick')) width = slot;
    else if (this.classList.contains('seating-class-btn')) width = this.textContent.trim().length * 10;
    return { width, height: 44, top: 0, left: 0, right: width, bottom: 44, x: 0, y: 0 };
  };
  app('switchView("seating")');
});
afterAll(() => { Element.prototype.getBoundingClientRect = origRect; vi.useRealTimers(); });

const pick = () => document.querySelector('.seating-class-pick');
const bar = () => document.querySelector('.seating-toolbar');
function showClass(gid) {
  app(`switchSeatingClassTo(${JSON.stringify(gid)})`);
  return {
    nameW: pick().style.getPropertyValue('--seating-name-w'),
    wrap: bar().classList.contains('wrap'),
    compact: document.querySelector('.seating-tools').classList.contains('compact'),
    dayCompact: document.querySelector('.seating-date-nav').classList.contains('day-compact'),
  };
}

describe('BM1: ↑/↓ fest breit', () => {
  it('breit: beide Knöpfe haben eine feste Breite und schrumpfen nicht, der Text endet mit „…“', () => {
    const css = wideBlock();
    expect(css).toMatch(/\.seating-date-nav \.seating-day-btn\{[^}]*width:var\(--seating-day-w\);[^}]*flex:none;/);
    expect(css).toMatch(/\.seating-date-nav \.seating-day-cls\{[^}]*flex:0 1 auto;min-width:0;max-width:none;overflow:hidden;text-overflow:ellipsis;/);
    // Nur Pfeile (day-compact): ebenfalls fest
    expect(css).toMatch(/\.seating-date-nav\.day-compact \.seating-day-btn\{width:var\(--control-h\);/);
    // Die Breite hängt nicht am Text: keine Breite „auto“/„max-content“ in diesen Regeln
    expect(css).not.toMatch(/seating-day-btn\{[^}]*width:(auto|max-content|fit-content)/);
  });
  it('breit: das Datum hat eine feste Mindestbreite, Ziffern gleich breit', () => {
    expect(wideBlock()).toMatch(/\.seating-date-wrap \.week-label\{[^}]*min-width:var\(--seating-date-w\);[^}]*font-variant-numeric:tabular-nums;/);
  });
  it('breit: der Platz der Klasse kommt aus --seating-name-w (längster Name), nicht aus dem gezeigten Namen', () => {
    expect(wideBlock()).toMatch(/\.seating-class-pick\{flex:0 1 var\(--seating-name-w, auto\);/);
  });
  it('schmal (Raster, BI2) bleibt unverändert: Pfeile ohne Text in je einer Spalte', () => {
    const i = CSS.indexOf('@container seating (max-width: 620px){\n  .seating-header{');
    const narrow = CSS.slice(i, CSS.indexOf('\n}', i));
    expect(narrow).toMatch(/\.seating-spring,\.seating-day-sep,\.seating-day-cls\{display:none;\}/);
  });
});

describe('BM1: fitSeatingHeader entscheidet nach dem längsten Namen', () => {
  it('Platz für den Namen ist bei jeder Klasse gleich, genau der längste Name', () => {
    slot = 1000;
    const a = showClass('g1'), b = showClass('g2'), c = showClass('g3');
    expect(a.nameW).not.toBe('');
    expect(b.nameW).toBe(a.nameW);
    expect(c.nameW).toBe(a.nameW);
    // längster Name mit Fach: „Q11 Leistungskurs Physik“ + „Physik“ (Probe 10 px je Zeichen), abzüglich des negativen Rands
    expect(parseFloat(a.nameW)).toBeGreaterThan('Q11 Leistungskurs Physik'.length * 10 - 20);
  });
  it('passt der längste Name nicht, bekommt auch ein kurzer Name die eigene Zeile – nichts springt beim Wechsel', () => {
    slot = 120;   // „7a“ passt, „Q11 Leistungskurs Physik“ nicht
    const short = showClass('g1'), long = showClass('g2'), back = showClass('g3');
    expect(short.wrap).toBe(true);
    expect(long).toEqual(short);
    expect(back).toEqual(short);
  });
  it('passt der längste Name, bleibt alles in einer Zeile', () => {
    slot = 1000;
    const s = showClass('g1');
    expect(s.wrap).toBe(false);
    expect(s.compact).toBe(false);
    expect(s.dayCompact).toBe(false);
  });
  it('die Probe bleibt nicht im Dokument und erzeugt keine doppelten IDs', () => {
    showClass('g1');
    expect(document.querySelectorAll('.seating-class-btn').length).toBe(1);
    expect(document.querySelectorAll('#seating-group-current-label').length).toBe(1);
  });
});
