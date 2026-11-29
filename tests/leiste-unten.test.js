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
  it('unten höchstens Home-Balken minus 12 px, mindestens 8 px; oben 4 px', () => {
    const rules = phoneSidebarRules();
    const withPadding = rules.filter(r => /padding/.test(r.body));
    expect(withPadding.length).toBeGreaterThanOrEqual(3);
    for (const r of withPadding) {
      expect(r.body.replace(/\s+/g, ' ')).toContain(BOTTOM);
    }
    // Die letzte Regel (Handy-Navigation) gewinnt: oben 4 px
    const last = rules.filter(r => r.sel === '#sidebar').pop();
    expect(last.body.replace(/\s+/g, ' ')).toMatch(/padding: ?var\(--space-1\) var\(--space-2\)/);
  });
});
