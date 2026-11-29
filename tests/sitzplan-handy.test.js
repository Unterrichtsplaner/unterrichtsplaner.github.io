// BI2 (30.11.2026): Sitzplan auf dem Handy. Kopf in einem Raster aus 8 gleich breiten Spalten (bündig),
// Stunden-Leiste einzeilig, keine Werkzeugleiste unten, echte Symbole statt Punkten, Karten höher als breit.
const fs = require('fs');
const path = require('path');
const { loadApp, app } = require('./helpers/load-app');

const CSS = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
const block = start => {
  const i = CSS.indexOf(start);
  expect(i).toBeGreaterThan(-1);
  return CSS.slice(i, CSS.indexOf('\n}', i));
};

const NOW = new Date('2026-11-30T09:00:00');
const stu = (id, firstName, extra = {}) => ({
  id, firstName, lastName: 'Test', grades: [], attendance: [], participation: [], homework: [], studentNotes: [], ...extra,
});
function sampleDB() {
  return {
    settings: { teacherName: 'Test', school: '', blocks: null },
    lessonSlots: [{ id: 'a', day: 0, block: 1, part: 'full', subject: 'Mathe', groupId: 'g1', recurring: 'weekly', color: '#6366f1' }],
    lessonData: {},
    groups: [{ id: 'g1', subject: 'Mathe', className: '7b', color: '#6366f1', schularbeitWeight: 50, seatingCols: 6, seatingRows: 4 }],
    students: { g1: [stu('s1', 'Anna', { notes: 'Brille' }), stu('s2', 'Ben', { importantNote: 'Allergie' }), stu('s3', 'Maximilian')] },
  };
}

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  window.scrollTo = () => {};
  localStorage.setItem('lehrerapp_v3', JSON.stringify(sampleDB()));
  loadApp();
  app('switchView("seating"); currentSeatingGroupId = "g1"');
});
afterAll(() => vi.useRealTimers());

function renderAt(width, height) {
  const wrapper = document.getElementById('seating-canvas-wrapper');
  Object.defineProperty(wrapper, 'clientWidth', { configurable: true, value: width });
  Object.defineProperty(wrapper, 'clientHeight', { configurable: true, value: height });
  try {
    app('renderSeatingPlan()');
    return document.querySelector('.seating-card[data-id="s1"]');
  } finally {
    delete wrapper.clientWidth; delete wrapper.clientHeight;
  }
}

describe('BI2: Kopf auf dem Handy bündig', () => {
  const narrow = () => block('@container seating (max-width: 620px){\n  .seating-header{');
  it('ein Raster aus 8 gleich breiten Spalten, Datumsleiste und Werkzeuge lösen sich darin auf', () => {
    expect(narrow()).toMatch(/\.seating-toolbar\{display:grid;grid-template-columns:repeat\(8,minmax\(0,1fr\)\)/);
    expect(narrow()).toMatch(/\.seating-date-nav,\.seating-tools\{display:contents;\}/);
  });
  it('Zeile 1: Klasse 3 · Heute 2 · Datum 3; Zeile 2: Pfeile und Werkzeuge', () => {
    expect(narrow()).toMatch(/\.seating-class-pick\{grid-column:1 \/ 4;grid-row:1;/);
    expect(narrow()).toMatch(/\.seating-today-btn\{grid-column:4 \/ 6;grid-row:1;/);
    expect(narrow()).toMatch(/\.seating-date-wrap\{grid-column:6 \/ 9;grid-row:1;/);
    expect(narrow()).toMatch(/#btn-seating-prev,#btn-seating-next,\.seating-date-nav \.seating-day-btn,[^{]*\{grid-row:2;width:auto;min-width:0;/);
  });
  it('„Heute“ wird nicht mehr ausgeblendet (vorher bei 360 px), die Lücke davor ist weg', () => {
    expect(CSS).not.toMatch(/max-width: 360px\)\{\.seating-today-btn\{display:none/);
    expect(narrow()).not.toMatch(/margin-left:auto/);
  });
  it('↑/↓ sind auf dem Handy so schmal wie die übrigen Knöpfe (die Regel schlägt die spätere 44-px-Mindestbreite)', () => {
    const later = CSS.indexOf('.seating-day-btn{display:inline-flex');
    expect(later).toBeGreaterThan(CSS.indexOf('@container seating (max-width: 620px){\n  .seating-header{'));
    expect(narrow()).toContain('.seating-date-nav .seating-day-btn');   // höhere Spezifität als .seating-day-btn
  });
});

describe('BI2: Leiste und Werkzeuge auf dem Handy', () => {
  it('Stunden-Leiste einzeilig: Zeit, Thema und Zähler nebeneinander', () => {
    const b = block('@container seating (max-width: 520px) {\n  .seating-cockpit{');
    expect(b).toMatch(/\.cockpit-main\{flex:1 1 0;min-width:0;flex-direction:row;/);
    expect(b).toMatch(/\.cockpit-counts\{flex:0 0 auto;/);
    expect(b).not.toMatch(/flex-basis:100%;\}\n  \.cockpit-topic-label/);
  });
  it('Timer, Stoppuhr, Zufall, Gruppen nur ohne Handy', () => {
    expect(block('@media (max-width: 600px){\n  #view-seating .seating-tools-bar')).toMatch(/#view-seating \.seating-tools-bar\{display:none;\}/);
  });
});

describe('BI2: Symbole auf den Karten', () => {
  it('kleine Karten zeigen echte Symbole statt 5-px-Punkten', () => {
    expect(CSS).not.toMatch(/\.seating-card\.tiny \.sc-mark \.ico\{display:none;\}/);
    expect(CSS).not.toMatch(/\.seating-card\.tiny \.sc-mark\{[^}]*border-radius:50%/);
    expect(CSS).toMatch(/\.seating-card\.tiny \.sc-mark \.ico\{display:block;width:clamp\(9px,/);
  });
  it('mit dem Finger mindestens 12 px', () => {
    expect(CSS).toMatch(/@media \(pointer: coarse\)\{\n  \.seating-card:not\(\.tiny\) \.sc-mark \.ico\{width:clamp\(12px,/);
  });
});

describe('BI2: Karten auf dem Handy höher als breit', () => {
  it('Handy hochkant (Breite ist der Engpass): Karten höher, Klasse „tall“, Symbole wachsen mit der Breite', () => {
    const card = renderAt(370, 600);
    const w = parseFloat(card.style.width), h = parseFloat(card.style.height);
    expect(h).toBeGreaterThan(w * 1.15);
    expect(h).toBeLessThanOrEqual(w * 1.7);
    expect(card.classList.contains('tall')).toBe(true);
    expect(card.style.getPropertyValue('--sc')).toBe(w + 'px');
    // Lehrerpult so hoch wie die Karten
    expect(parseFloat(document.querySelector('.teacher-desk').style.height)).toBe(h);
  });
  it('breit (Laptop, iPad): weiter quadratisch', () => {
    const card = renderAt(1000, 600);
    expect(card.style.width).toBe(card.style.height);
    expect(card.classList.contains('tall')).toBe(false);
  });
  it('wenig Höhe: nie höher als die Zelle', () => {
    const card = renderAt(370, 4 * 62);
    expect(parseFloat(card.style.height)).toBeLessThanOrEqual(62);
  });
});
