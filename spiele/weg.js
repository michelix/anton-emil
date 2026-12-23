/* Zurück im Browser und am Handy (Taste oder Wischen): geht eine Ansicht zurück, statt die Spielecke zu verlassen.
   Ebenen: 0 Spielecke, 1 Karte der Reise oder freies Spiel, 2 Station der Reise. Jede Ebene ist ein Eintrag im Verlauf. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), home = $('#home'), reise = $('#reise'), play = $('#play'), film = $('#rfilm');
  if (!home || !window.Spielecke || !history.pushState) return;
  const ebene = () => (!play.hidden ? (Spielecke.station ? 2 : 1) : !reise.hidden ? 1 : 0);
  let pos = 0, wartet = 0;                         // wartet = der Verlauf geht gerade zurück, bis dahin nichts eintragen
  history.replaceState({ t: 0 }, '');
  function abgleich() {
    if (wartet) return;
    const e = ebene();
    while (pos < e) history.pushState({ t: ++pos }, '');
    if (pos > e) { const n = e - pos; pos = e; wartet = setTimeout(fertig, 600); history.go(n); }
  }
  function fertig() { clearTimeout(wartet); wartet = 0; abgleich(); }
  addEventListener('popstate', ev => {
    const t = ev.state && ev.state.t || 0;
    if (wartet) { fertig(); return; }
    if (t > pos) { wartet = setTimeout(fertig, 600); history.go(pos - t); return; }     // „Vorwärts“ gibt es hier nicht
    if (t === pos) return;
    if (!film.hidden) { history.pushState({ t: pos }, ''); $('#rfilmX').click(); return; }   // Film offen: nur den Film schließen
    pos = t;
    Belohnung.zu();
    for (let i = 0; i < 2 && ebene() > t; i++) (play.hidden ? $('#rzurueck') : $('#back')).click();
  });
  const mo = new MutationObserver(abgleich);
  [home, reise, play].forEach(n => mo.observe(n, { attributes: true, attributeFilter: ['hidden'] }));
})();
