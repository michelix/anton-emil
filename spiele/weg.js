/* Zurück im Browser und am Handy (Taste oder Wischen) und der goldene Knopf oben links (.zurueck). */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);

  /* Kinder tippen gern doppelt: Der zweite Tipp träfe schon den Knopf der nächsten Ansicht und spränge zu weit */
  let zuletzt = -1e4;
  addEventListener('click', e => {
    if (!(e.isTrusted || e.vomFinger) || !e.target.closest('.zurueck')) return;
    if (e.timeStamp - zuletzt < 500) { e.preventDefault(); e.stopPropagation(); return; }
    zuletzt = e.timeStamp;
  }, true);

  /* „Zum Geheimnis“ geht wirklich zurück, wenn die Kinder von dort kommen. Ein neuer Eintrag im Verlauf
     würde die Zurück-Taste zwischen beiden Seiten hin- und herspringen lassen */
  const heim = $('a.zurueck');
  if (heim) heim.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || history.length < 2) return;
    try { const r = new URL(document.referrer), z = new URL(heim.href); if (r.origin !== z.origin || r.pathname !== z.pathname) return; } catch (_) { return; }
    e.preventDefault(); history.back();
    const t = setTimeout(() => location.assign(heim.href), 700); addEventListener('pagehide', () => clearTimeout(t), { once: true });
  });

  /* Spielecke, Ebenen: 0 Spielecke, 1 Karte der Reise oder freies Spiel, 2 Station der Reise oder Christbaum, 3 Film.
     Jede Ebene ist ein Eintrag im Verlauf. */
  const home = $('#home'), reise = $('#reise'), play = $('#play'), film = $('#rfilm'), fest = $('#rfest');
  if (!home || !window.Spielecke || !history.pushState) return;
  history.scrollRestoration = 'manual';            // sonst springt die Karte nach einer Station wieder nach oben und bricht das sanfte Rollen ab
  const ebene = () => (!film.hidden ? 3 : !fest.hidden ? 2 : !play.hidden ? (Spielecke.station ? 2 : 1) : !reise.hidden ? 1 : 0);
  let pos = 0, wartet = 0;                         // wartet = der Verlauf geht gerade zurück, bis dahin nichts eintragen
  const gehe = n => { wartet = setTimeout(fertig, 600); history.go(n); };
  function abgleich() {
    if (wartet) return;
    const e = ebene();
    while (pos < e) history.pushState({ t: ++pos }, '');
    if (pos > e) { const n = e - pos; pos = e; gehe(n); }
  }
  function fertig() { clearTimeout(wartet); wartet = 0; abgleich(); }
  addEventListener('popstate', ev => {
    const t = ev.state && ev.state.t || 0;
    if (wartet) { fertig(); return; }
    if (t > pos) { gehe(pos - t); return; }        // „Vorwärts“ gibt es hier nicht
    if (t === pos) return;
    pos = t;
    if (!film.hidden) $('#rfilmX').click();
    if (ebene() <= t) return;                      // Film offen: nur den Film schließen
    if (!fest.hidden) Baum.schliessen();
    if (ebene() <= t) return;
    Belohnung.zu();
    for (let i = 0; i < 2 && ebene() > t; i++) (play.hidden ? $('#rzurueck') : $('#back')).click();
  });
  const mo = new MutationObserver(abgleich);
  [home, reise, play, film, fest].forEach(n => mo.observe(n, { attributes: true, attributeFilter: ['hidden'] }));
  // Neu geladen mitten im Spiel (Handys tun das von selbst): Die Seite beginnt in der Spielecke, der Verlauf muss mit
  const alt = history.state && history.state.t || 0;
  if (alt) gehe(-alt); else history.replaceState({ t: 0 }, '');
})();
