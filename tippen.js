/* Tippen wie mit Kinderfingern, für alle Seiten. Browser verwerfen einen Tipp ohne Klick, wenn der Finger dabei etwa 15 px
   rutscht oder irgendwo ein zweiter Finger liegt: Der Knopf „geht dann nicht“. Hier zählt er trotzdem.
   Wer weiter wischt, rollt wie immer. Test: tests/tippen.e2e.js */
(function () {
  'use strict';
  const RUHIG = 8, WEIT = 32, LANG = 1500, KURZ = 700;
  // px: bis RUHIG klickt der Browser selbst, ab WEIT ist es Rollen. ms: Länger gilt nicht als Tipp; bei zwei Fingern ist es der ruhende
  const finger = new Map();
  // Kein Heranzoomen beim Doppeltipp, kein Markieren und kein Menü beim langen Drücken. :where lässt jeder Seite den Vorrang
  const st = document.createElement('style');
  st.textContent = ':where(button,a[href]){touch-action:manipulation;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}';
  document.head.prepend(st);

  addEventListener('touchstart', e => {
    if (e.touches.length > 1) finger.forEach(f => { f.zwei = true; });
    for (const t of e.changedTouches) {
      const knopf = t.target.closest && t.target.closest('button,a[href]');
      if (knopf) finger.set(t.identifier, { knopf, x: t.clientX, y: t.clientY, weg: 0, t: e.timeStamp, zwei: e.touches.length > 1 });
    }
  }, { capture: true, passive: true });
  const weit = (f, t) => { f.weg = Math.max(f.weg, Math.hypot(t.clientX - f.x, t.clientY - f.y)); };
  addEventListener('touchmove', e => { for (const t of e.changedTouches) { const f = finger.get(t.identifier); if (f) weit(f, t); } }, { capture: true, passive: true });
  addEventListener('touchcancel', e => { for (const t of e.changedTouches) finger.delete(t.identifier); }, { capture: true, passive: true });
  addEventListener('touchend', e => {
    for (const t of e.changedTouches) {
      const f = finger.get(t.identifier); if (!f) continue;
      finger.delete(t.identifier); weit(f, t);
      if (f.weg <= RUHIG && !f.zwei) continue;     // sauberer Tipp: macht der Browser
      if (f.weg > WEIT || e.timeStamp - f.t > (f.zwei ? KURZ : LANG) || !f.knopf.isConnected || f.knopf.disabled || f.knopf.closest('[inert]')) continue;
      if (e.cancelable) e.preventDefault();        // sonst käme bei kleinen Rutschern noch ein zweiter Klick
      const klick = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX: t.clientX, clientY: t.clientY });
      klick.vomFinger = true; f.knopf.dispatchEvent(klick);
    }
  }, { capture: true, passive: false });
})();
