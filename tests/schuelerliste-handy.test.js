// BI5 (30.11.2026): Schülerliste der Klasse auf dem Handy. Noten verborgen (Normalfall): eine Zeile je Kind,
// „Fehlt“ neben dem Namen. Noten aufgedeckt: Zahlen in einer zweiten Zeile (sonst bliebe vom Namen fast nichts).
const fs = require('fs');
const path = require('path');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');

const blocks = () => {
  const out = [];
  for (const start of ['@container (max-width: 520px) {\n  .student-row', '@media (max-width: 600px) {\n  .student-row']) {
    const i = CSS.indexOf(start);
    expect(i, start).toBeGreaterThan(-1);
    out.push(CSS.slice(i, CSS.indexOf('\n}', i)));
  }
  return out;
};

describe('BI5: Schülerliste auf dem Handy', () => {
  it('umbrochen wird nur mit aufgedeckten Noten (Schnitt-Plakette in der Zeile)', () => {
    for (const b of blocks()) {
      expect(b).not.toMatch(/^\s*\.student-row \{ flex-wrap: wrap;/m);
      expect(b).toMatch(/\.student-row:has\(\.student-grade-badge\) \{ flex-wrap: wrap;/);
      expect(b).toMatch(/\.student-row:has\(\.student-grade-badge\) \.student-counters \{ order: 3; flex-basis: 100%;/);
    }
  });
  it('kompakter Innenabstand oben/unten, Bezeichnung „Fehlt“ bleibt sichtbar', () => {
    for (const b of blocks()) {
      expect(b).toMatch(/\.student-row \{ padding-top: var\(--space-2\); padding-bottom: var\(--space-2\); \}/);
      expect(b).toMatch(/\.student-counter-label \{ display: inline; \}/);
    }
  });
});
