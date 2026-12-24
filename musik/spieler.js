/* Hintergrundmusik für alle Seiten: blendet weich ein, aus und über, statt mitten im Takt abzubrechen.
   Ein Stück ist [Datei, Lautstärke]. Es gibt je Seite nur ein Audio-Element, weil iOS jedes neue erst nach einer Berührung
   spielen lässt. Auf iPhone und iPad ist die Lautstärke für Webseiten gesperrt: Dort hört das Stück am Ende der Blende
   einfach auf und das nächste beginnt, der Zeitpunkt stimmt trotzdem. */
function Hintergrundmusik(stueck) {
  'use strict';
  let [datei, laut] = stueck, geladen = datei, soll = false, knopf = true, daempf = 1, weg = false, wechsel = false, uhr = 0, nr = 0;
  const el = new Audio(datei); el.loop = true; el.preload = 'auto'; el.volume = laut;
  function fahre(ziel, ms, danach) {
    clearInterval(uhr); const von = el.volume, t0 = performance.now();
    uhr = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms); el.volume = Math.max(0, Math.min(1, von + (ziel - von) * k));
      if (k === 1) { clearInterval(uhr); if (danach) danach(); }
    }, 40);
  }
  function ein(ms) {
    wechsel = false; if (!soll || !knopf || weg || document.hidden) return;
    if (!el.paused) { fahre(laut * daempf, ms); return; }
    const n = ++nr; el.volume = 0;
    el.play().then(() => { if (n === nr) fahre(laut * daempf, ms); }, () => {});
  }
  function aus(ms, danach) {
    nr++; wechsel = false;
    if (el.paused) { clearInterval(uhr); if (danach) danach(); return; }
    fahre(0, ms, () => { el.pause(); if (danach) danach(); });
  }
  function sofort() { nr++; wechsel = false; clearInterval(uhr); el.pause(); }
  /* Spielt weiter oder blendet zu einem anderen Stück über; vonVorn beginnt auch dasselbe Stück neu */
  function spiele(neu, { raus = 500, rein = 900, vonVorn = false } = {}) {
    const gleich = !neu || neu[0] === datei; if (neu) [datei, laut] = neu;
    soll = true;
    if (wechsel && gleich) return;                 // blendet schon dorthin über
    if (datei === geladen && !vonVorn) { ein(rein); return; }
    const blende = !el.paused;
    aus(raus, () => { if (datei !== geladen) { el.src = datei; geladen = datei; } else el.currentTime = 0; ein(rein); });
    wechsel = blende;
  }
  const weiter = () => { if (soll) spiele(null, { rein: 400 }); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) sofort(); else weiter(); });
  /* Beim Wechsel auf eine andere Seite kurz ausblenden; mit der Zurück-Taste wieder da, geht es weiter */
  addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target === '_blank' || e.ctrlKey || e.metaKey || e.shiftKey || (e.defaultPrevented && !a.matches('.zurueck'))) return;
    if (a.origin !== location.origin || a.pathname === location.pathname) return;
    weg = true; aus(250);
  });
  addEventListener('pageshow', e => { if (e.persisted) { weg = false; weiter(); } });
  return {
    spiele,
    halt(ms = 600) { soll = false; aus(ms); },
    leise(k) { if (k === daempf) return; daempf = k; if (!el.paused && soll && !wechsel) fahre(laut * daempf, 500); },
    schalter(an) { knopf = an; if (an) weiter(); else sofort(); },     // der Musik-Knopf wirkt sofort
    get laeuft() { return soll && (wechsel || !el.paused); }, get datei() { return datei; }
  };
}
