// BN2: Im Merkzettel-Feld bot der Browser Passwörter an. Ohne <form> zählt die ganze Seite als ein Formular,
// und das erste Textfeld (Merkzettel im Dashboard) galt als „Benutzername“ zu den Passwortfeldern der Einstellungen.
const { loadApp } = require('./helpers/load-app');

beforeAll(() => loadApp());
const passwords = () => [...document.querySelectorAll('input[type="password"]')];

describe('BN2: Passwortfelder in eigenen Formularen', () => {
  it('jedes Passwortfeld steht in einem <form>, das nur Anmelde-/Passwortfelder enthält', () => {
    expect(passwords().length).toBeGreaterThan(3);
    passwords().forEach(p => {
      expect(p.form, p.id).not.toBeNull();
      const others = [...p.form.querySelectorAll('input')].filter(i => i.type !== 'password' && i.type !== 'hidden');
      expect(others.map(i => i.id), p.id).toEqual(p.id === 'sync-password' ? ['sync-email'] : []);
    });
  });

  it('Merkzettel-Feld steht in keinem Formular mit Passwort und hat keine Vorschläge', () => {
    const todo = document.getElementById('todo-input');
    expect(todo.form === null || !todo.form.querySelector('input[type="password"]')).toBe(true);
    expect(todo.getAttribute('autocomplete')).toBe('off');
  });

  it('alle freien Textfelder ohne Browser-Vorschläge (Regel 98), eigene Angaben bleiben', () => {
    const texts = [...document.querySelectorAll('input[type="text"], input:not([type]), textarea')];
    texts.forEach(t => expect(t.getAttribute('autocomplete'), t.id || t.className).toBeTruthy());
    expect(document.getElementById('sync-email').getAttribute('autocomplete')).toBe('username');
    expect(document.getElementById('sync-password').getAttribute('autocomplete')).toBe('current-password');
  });

  it('Formulare laden die Seite nie neu, Knöpfe darin senden nicht ab', () => {
    const forms = [...document.querySelectorAll('form')];
    expect(forms.length).toBeGreaterThan(0);
    forms.forEach(f => {
      const ev = new Event('submit', { cancelable: true, bubbles: true });
      f.dispatchEvent(ev);
      expect(ev.defaultPrevented, f.id).toBe(true);
      f.querySelectorAll('button').forEach(b => expect(b.getAttribute('type'), b.textContent.trim()).toBe('button'));
    });
  });
});
