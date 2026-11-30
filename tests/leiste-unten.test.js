// BI1 (29.11.2026): Menüleiste unten auf dem Handy war zu hoch (ca. 91 pt als Home-Bildschirm-App):
// 8 px eigener Abstand plus der ganze Abstand zum Home-Balken (34 pt). Jetzt steht die Beschriftung knapp
// über dem Home-Balken, ohne Home-Balken bleiben 8 px.
const fs = require('fs');
const path = require('path');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');

const BOTTOM = 'max(var(--space-2), calc(env(safe-area-inset-bottom) - var(--space-3)))';

// Alle Regeln für #sidebar in Blöcken bis 600 px (Handy)
function phoneSidebarRules() {
  const rules = [];
  const re = /@media ?\(max-width: ?600px\) ?\{([\s\S]*?)\n\}/g;
  let m;
  while ((m = re.exec(CSS))) {
    for (const r of m[1].matchAll(/(#sidebar(?:\.collapsed)?)\s*\{([^}]*)\}/g)) rules.push({ sel: r[1], body: r[2] });
  }
  return rules;
}

describe('BI1: Menüleiste unten auf dem Handy', () => {
  it('kein Abstand mehr, der 8 px und den ganzen Home-Balken-Abstand addiert', () => {
    const rules = phoneSidebarRules();
    expect(rules.length).toBeGreaterThanOrEqual(3);   // Grundregel, eingeklappt, Handy-Navigation
    for (const r of rules) expect(r.body).not.toMatch(/calc\(var\(--space-2\) \+ env\(safe-area-inset-bottom\)\)/);
  });
  it('unten höchstens Home-Balken minus 12 px, mindestens 8 px (bis BI6 als Innenabstand, jetzt als Abstand der schwebenden Leiste)', () => {
    const rules = phoneSidebarRules();
    const old = rules.filter(r => /padding-bottom/.test(r.body) || /padding: ?var\(--space-1\) var\(--space-2\) /.test(r.body));
    expect(old.length).toBeGreaterThanOrEqual(3);
    for (const r of old) expect(r.body.replace(/\s+/g, ' ')).toContain(BOTTOM);
    // BI6: die Leiste schwebt in genau diesem Abstand über dem unteren Rand
    expect(CSS).toContain(':root{--nav-bottom:' + BOTTOM + ';');
    const float = rules.filter(r => /position:fixed/.test(r.body));
    expect(float.length).toBe(1);
    expect(float[0].body).toMatch(/bottom:var\(--nav-bottom\)/);
  });
});

// BI6 (30.11.2026): Auf dem Handy schwebt die Leiste wie in iOS 26 als Glas-Pille über dem Inhalt (bewusste Ausnahme von
// Regel 68 und 86, nur bis 600 px). Alles, was scrollt, bekommt unten so viel Platz, dass nichts verdeckt bleibt.
describe('BI6: schwebende Glas-Leiste auf dem Handy', () => {
  const block = () => {
    const i = CSS.indexOf('@media (max-width: 600px){\n  :root{--nav-bottom:');
    expect(i).toBeGreaterThan(-1);
    return CSS.slice(i, CSS.indexOf('\n}', i));
  };
  it('schwebt fest über dem Inhalt, mit Rand zu den Seiten, Glas und Schatten', () => {
    expect(block()).toMatch(/#sidebar, #sidebar\.collapsed\{position:fixed;left:var\(--space-3\);right:var\(--space-3\);bottom:var\(--nav-bottom\);/);
    expect(block()).toMatch(/backdrop-filter:blur\(20px\) saturate\(1\.8\)/);
    expect(block()).toMatch(/background:color-mix\(in srgb, var\(--bg-secondary\) 70%, transparent\)/);
  });
  it('gewählter Punkt als Pille ohne Akzent (Regel 68 bleibt dafür)', () => {
    expect(block()).toMatch(/#sidebar \.nav-item\.active\{background:color-mix\(in srgb, var\(--text-primary\) 9%, transparent\);/);
    expect(block()).not.toMatch(/accent/);
  });
  it('alle scrollenden Bereiche der Ansichten bekommen unten Platz für die Leiste', () => {
    for (const sel of ['.dashboard-scroll', '.timetable-grid-wrapper', '#subject-groups-container', '.students-list', '#overview-content', '#seating-canvas-wrapper']) {
      expect(block(), sel).toContain('#main-content ' + sel);
    }
    expect(block()).toMatch(/\{padding-bottom:var\(--nav-space\);\}/);
  });
});
