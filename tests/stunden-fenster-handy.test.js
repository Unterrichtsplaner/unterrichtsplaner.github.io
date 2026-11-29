// BI4 (30.11.2026): Stunden-Fenster auf dem Handy als ganzer Bildschirm (wie die Suche), Kopf kompakter.
const fs = require('fs');
const path = require('path');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
const HTML = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const phone = () => {
  const start = '@media (max-width: 600px){\n  #modal-lesson{';
  const i = CSS.indexOf(start);
  expect(i).toBeGreaterThan(-1);
  return CSS.slice(i, CSS.indexOf('\n}', i));
};

describe('BI4: Stunden-Fenster auf dem Handy', () => {
  it('füllt den Bildschirm: kein Rand, keine Rundung, keine Abdunklung, Abstand zu Statusleiste und Home-Balken', () => {
    expect(phone()).toMatch(/#modal-lesson\{padding:0;background:var\(--bg-secondary\);backdrop-filter:none;\}/);
    expect(phone()).toMatch(/#modal-lesson \.modal-lesson-detail\{width:100%;height:100%;max-height:none;margin:0;border:none;border-radius:0;/);
    expect(phone()).toMatch(/padding-top:env\(safe-area-inset-top\);padding-bottom:env\(safe-area-inset-bottom\)/);
  });
  it('Kopf: Name und Knöpfe in einer Zeile, Unterzeile darunter über die ganze Breite, dann Blättern', () => {
    expect(phone()).toMatch(/\.lesson-head-title\{display:contents;\}/);
    expect(phone()).toMatch(/\.lesson-head-name\{order:1;/);
    expect(phone()).toMatch(/\.lesson-head-btns\{order:2;\}/);
    expect(phone()).toMatch(/#lesson-modal-subtitle\{order:3;flex:1 1 100%;\}/);
    expect(phone()).toMatch(/\.lesson-nav\{order:4;\}/);
    // die Teile, die sich so anordnen, gibt es weiter
    ['lesson-modal-title', 'lesson-modal-subtitle', 'lesson-nav'].forEach(id => expect(HTML).toContain(`id="${id}"`));
    expect(HTML).toMatch(/class="lesson-head-title"/);
    expect(HTML).toMatch(/class="lesson-head-btns"/);
  });
  it('gilt nur auf dem Handy: ab iPad-Breite bleibt das Fenster schwebend', () => {
    expect(CSS).toMatch(/\.modal-lesson-detail\{width:min\(920px,calc\(100vw - var\(--space-6\)\)\);\}/);
  });
});
