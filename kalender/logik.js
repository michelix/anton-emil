/* Iglu-Kalender: Tage, Steine und Spielstand ohne Anzeige, im Browser als window.Kalender.
   Tag 0 = 24. Dezember 2026, Tag 52 = 14. Februar 2027. An den Tagen 0 bis 51 kommt je ein Stein dazu. */
(function (root) {
  const STEINE = 52, ZIEL = 52;
  const REIHEN = [10, 10, 8, 8, 7, 5, 3, 1];        // Steine je Reihe von unten; die ersten drei lassen Platz für die Tür
  const datum = i => new Date(2026, 11, 24 + i);
  // ganze Kalendertage, unabhängig von Uhrzeit und Sommerzeit
  const tagNr = d => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 24)) / 864e5);
  const zusammen = i => i === 0 || i === 7 || i === 8 || i >= STEINE - 1 || datum(i).getDay() === 0;   // Heiligabend, Silvester, Neujahr, Sonntage, die letzten zwei
  function wer(i) {                                 // sonst sind Anton und Emil abwechselnd dran
    if (zusammen(i)) return 'beide';
    let n = 0; for (let k = 0; k < i; k++) if (!zusammen(k)) n++;
    return n % 2 ? 'emil' : 'anton';
  }
  const offen = (i, heute) => i >= 0 && i <= ZIEL && i <= heute;
  function laden(store, key) {
    let d; try { d = JSON.parse(store.getItem(key)); } catch (_) { d = null; }
    return Array.isArray(d) ? [...new Set(d.filter(n => Number.isInteger(n) && n >= 0 && n <= ZIEL))].sort((a, b) => a - b) : [];
  }
  function sichern(store, key, stand) { try { store.setItem(key, JSON.stringify(stand)); } catch (_) { /* Speicher voll: weiterspielen geht trotzdem */ } }
  const steine = stand => stand.filter(n => n < STEINE).length;
  function setzen(stand, i, heute) {
    if (!offen(i, heute) || stand.includes(i)) return stand;
    // Am Ziel setzt Flocke alle noch fehlenden Steine, damit das Iglu sicher fertig wird
    const neu = i === ZIEL ? Array.from({ length: ZIEL + 1 }, (_, k) => k) : [...stand, i];
    return neu.sort((a, b) => a - b);
  }
  // Welcher Tag beim Öffnen gezeigt wird: heute, vorher der erste, danach das Ziel
  const start = heute => Math.max(0, Math.min(ZIEL, heute));
  const Kalender = { STEINE, ZIEL, REIHEN, datum, tagNr, wer, offen, laden, sichern, steine, setzen, start };
  if (typeof module !== 'undefined' && module.exports) module.exports = Kalender; else root.Kalender = Kalender;
})(this);
