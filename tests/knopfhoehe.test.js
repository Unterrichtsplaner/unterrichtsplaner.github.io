// AH33: Eine Höhe für Knöpfe, Felder, Auswahllisten und Umschalter (Touch 44, Maus 36). Nachgemessen wird im Browser;
// hier nur, dass niemand die Grundregel verliert. Das „+“ im runden Knopf sitzt mittig (padding/margin).
const fs = require('fs');
const path = require('path');
const css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
const block = css.slice(css.indexOf('/* Eine Höhe (AH33)'), css.indexOf('/* Ende Eine Höhe (AH33)'));

describe('Eine Höhe für alles Bedienbare', () => {
  it('Grundwert: Maus 36, Touch 44', () => {
    expect(css).toMatch(/:root\{--control-h:36px;\}/);
    expect(css).toMatch(/@media \(pointer: coarse\)\{:root\{--control-h:44px;\}\}/);
  });
  it('steht am Ende der Regeln für Knöpfe und gilt für alle Grundarten', () => {
    expect(block.length).toBeGreaterThan(0);
    for (const sel of ['.btn-primary', '.btn-secondary', '.btn-heute', '.btn-back', '.btn-icon', '.btn-circle', '.modal-close', '.classes-sort', '.tt-mode button', '.form-input', '.entry-input', '.entry-date', '.custom-form-dropdown-trigger']) {
      expect(block, sel).toContain(sel);
    }
  });
  it('setzt bei Symbol-Knöpfen kein display: Sie werden je Breite aus- und eingeblendet (Drucken, Klassen-Ansicht)', () => {
    const rule = block.match(/\.btn-icon,\.btn-circle[^{]*\{[^}]*\}/)[0];
    expect(rule).not.toMatch(/display:/);
  });
  it('runde Knöpfe: Inhalt ohne Innenabstand und ohne Rand am Symbol, sonst sitzt das „+“ links', () => {
    expect(block).toMatch(/\.btn-secondary\.btn-circle[^{]*\{[^}]*padding:0/);
    expect(block).toMatch(/\.btn-circle \.ico[^{]*\{[^}]*margin:0/);
  });
});

describe('AH35: Eine Form. Abgerundete Rechtecke, keine Pillen und Kreise', () => {
  // Rund bleiben nur Dinge, die keine Knöpfe sind: Punkte, Fortschrittsbalken, Rollbalken und der Schalter
  const ROUND_OK = /needs-attention::after|indicator-dot|toggle-slider|scrollbar-thumb|cockpit-progress|sc-mark|sa-dot|rank-chip|sync-wait::after|sync-alert::after|ov-grade-open::after/;   // sa-dot: Klassenfarbe als Punkt (AJ1); rank-chip: Rangfarbe als Punkt (09.11.); sync-…: Warnpunkt Sync-Stand (AN1); ov-grade-open: Note noch nicht übertragen (BK2); sc-trend i: Balken gibt es nicht mehr (AM2)
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  // Ausnahme BI6 (Wunsch 30.11.): die schwebende Menüleiste auf dem Handy ist eine Pille wie in iOS 26 – nur im Block bis 600 px
  const PHONE_NAV = '@media (max-width: 600px){\n  :root{--nav-bottom:';
  it('Handy-Menüleiste (BI6) ist die einzige Pille außerhalb der Ausnahmen, und nur bis 600 px', () => {
    const i = plain.indexOf(PHONE_NAV);
    expect(i).toBeGreaterThan(-1);
    const block = plain.slice(i, plain.indexOf('\n}', i));
    expect(block).toMatch(/#sidebar, #sidebar\.collapsed\{position:fixed;[^}]*border-radius:99px;/);
  });
  it('style.css: keine Pille und kein Kreis außerhalb der Ausnahmen', () => {
    const bad = [];
    const i = plain.indexOf(PHONE_NAV);
    const rest = plain.slice(0, i) + plain.slice(plain.indexOf('\n}', i));
    for (const m of rest.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (/border-radius:\s*(\d{2,}px|50%)/.test(m[2]) && !ROUND_OK.test(m[1])) bad.push(m[1].trim());
    }
    expect(bad).toEqual([]);
  });
  it('auch nicht als Inline-Stil an Bedienelementen', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    const bad = [...html.matchAll(/<(button|div)[^>]*style="[^"]*border-radius:\s*(\d{2,}px|50%)[^"]*"[^>]*>/g)].map(m => m[0].slice(0, 80))
      .filter(t => !t.includes('lesson-color-dot'));
    expect(bad).toEqual([]);
  });
});

describe('AH39: Eingabefelder sehen gleich aus', () => {
  const felder = css.slice(css.indexOf('/* Eingabefelder (AH39)'), css.indexOf('/* Ende Eingabefelder (AH39) */'));
  it('gleicher Innenabstand, gleiche Schrift und Rundung für alle Arten', () => {
    for (const sel of ['.form-input', '.entry-input', '.entry-date', '.block-name-input', '.block-time-input', '.custom-form-dropdown-trigger', '.notes-textarea']) expect(felder, sel).toContain(sel);
    expect(felder).toMatch(/padding-left:var\(--space-3\);padding-right:var\(--space-3\);font-size:14px;border-radius:var\(--radius-sm\)/);
  });
  it('auf dem iPad auch die Auswahlfelder in Feldschrift (16), sonst stehen sie kleiner neben den Textfeldern', () => {
    expect(felder).toMatch(/@media \(pointer: coarse\)\{\.custom-form-dropdown-trigger\{font-size:16px;\}\}/);
  });
  it('Das Feld im Suchfenster nutzt die gemeinsame Höhe', () => {
    expect(felder).toMatch(/\.search-input\{[^}]*height:var\(--control-h\);[^}]*border:1px solid var\(--border\);[^}]*background:var\(--bg-input\);/);
  });
  it('Seitenleiste: Menüpunkte wie alles andere; unten auf dem Handy eigene Höhe', () => {
    expect(felder).toMatch(/@media \(min-width: 601px\)\{\s*\.nav-item\{min-height:var\(--control-h\);box-sizing:border-box;padding-top:0;padding-bottom:0;\}\s*\}/);
  });
  it('Textfelder mit mehreren Zeilen: eine gemeinsame Mindesthöhe', () => {
    expect(felder).toMatch(/textarea\.form-input,\.notes-textarea\{min-height:calc\(var\(--control-h\) \* 2\.5\);\}/);
  });
});
