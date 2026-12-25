/* Der Christbaum am Ende der Reise: Geschenke öffnen, Baum schmücken, Stern, Lichter, Leinwand für den Film.
   Bleibt danach auf der Karte; zum Wiedersehen klaut der Grinch ein paar Kugeln. Spielstand in reise-logik.js (stand.baum),
   Karte und Film in reise.js. Der Film zeigt das Iglu, darum gibt es ohne gelüftetes Geheimnis nur den Hinweis aufs Zahlenschloss */
(function () {
  'use strict';
  const S = window.Spielecke, fest = document.querySelector('#rfest'); if (!S || !fest) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const bild = (src, cls) => { const i = el('img', cls); i.src = src; i.alt = ''; i.draggable = false; return i; };
  const knopf = (cls, text) => { const b = el('button', cls, text); b.type = 'button'; return b; };
  const pause = ms => new Promise(ok => setTimeout(ok, S.reduced ? Math.min(ms, 350) : ms));
  const neu = (e, cls) => { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); };

  /* Je Station ein Stück. ort = Platz am Baum in Prozent, wenn das Kind keinen aussucht */
  const SCHMUCK = [
    { bild: 'rucksack', name: 'Ein kleiner Rucksack', ort: [35, 72] }, { bild: 'kristall', name: 'Ein Schneekristall', ort: [50, 22] },
    { bild: 'kakao', name: 'Eine Tasse Kakao', ort: [66, 56] }, { bild: 'iglu', name: 'Ein winziges Iglu', ort: [50, 77] },
    { bild: 'faeustling', name: 'Ein warmer Fäustling', ort: [36, 40] }, { bild: 'zapfen', name: 'Ein Tannenzapfen', ort: [77, 75] },
    { bild: 'moos', name: 'Eine Kugel aus Moos', ort: [28, 57] }, { bild: 'eiszapfen', name: 'Ein Eiszapfen', ort: [62, 34] },
    { bild: 'laterne', name: 'Eine Laterne', ort: [48, 53] }, { bild: 'glocke', name: 'Ein Glöckchen', ort: [19, 76] },
    { bild: 'grinch', name: 'Eine Grinch-Kugel', ort: [51, 36] }, { bild: 'stern', name: 'Der goldene Stern', ort: [50, 0] }
  ];
  const STERN = SCHMUCK.length - 1, PAKET = ['rot', 'blau', 'gruen'], SEITE = .69;     // SEITE = Breite zu Höhe des Baums
  const LEITER = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 88];
  const halb = y => 8 + Math.max(0, y - 14) * .394;                                     // halbe Breite des Baums auf dieser Höhe
  const imBaum = (x, y) => { y = Math.max(15, Math.min(82, y)); const b = halb(y); return [Math.max(50 - b, Math.min(50 + b, x)), y]; };
  const quelle = i => `img/baum/${SCHMUCK[i].bild}.webp`;

  /* Lichterketten: durchhängende Bögen quer über den Baum */
  const LICHTER = [];
  [17, 29, 41, 53, 65, 77].forEach((y, r) => { const b = halb(y) + 3, n = 4 + r * 2; for (let i = 0; i < n; i++) { const q = i / (n - 1) * 2 - 1; LICHTER.push([50 + q * b, y + (1 - q * q) * 6]); } });
  function lichter() {
    return `<svg class="blichter" viewBox="0 0 100 ${(100 / SEITE).toFixed(1)}" aria-hidden="true">` + LICHTER.map(([x, y], i) => {
      const h = (y / SEITE).toFixed(1); return `<g style="--w:${((85 - y) * .024).toFixed(2)}s;--f:${i % 7 * .3}s"><circle class="hof" cx="${x.toFixed(1)}" cy="${h}" r="3.6"/><circle cx="${x.toFixed(1)}" cy="${h}" r="1.15"/></g>`; }).join('') + '</svg>';
  }
  const haengend = (i, [x, y]) => { const e = bild(quelle(i), 'bteil' + (i === STERN ? ' bstern' : '')); e.style.left = x + '%'; e.style.top = y + '%'; return e; };
  const orte = b => SCHMUCK.slice(0, STERN).map((s, i) => b && b.da[i] || null);

  /* Kleine Fassung für die Reisekarte */
  function klein(stand) {
    const b = stand.baum, k = knopf('rfestbaum' + (b && b.fertig ? ' an' : ''));
    k.append(bild('img/baum/baum.webp', 'btanne'));
    if (b && b.fertig) k.insertAdjacentHTML('beforeend', lichter());
    orte(b).forEach((o, i) => { if (o || b && b.fertig) k.append(haengend(i, o || SCHMUCK[i].ort)); });
    if (b && b.fertig) k.append(haengend(STERN, SCHMUCK[STERN].ort));
    return k;
  }

  /* ---------- Die große Szene ---------- */
  let da = null;                                   // laufende Szene, null = geschlossen
  function oeffnen(opt) {                          // opt: { stand, sichern, filmFrei, film(danach), zu_(szene), neu = alles noch einmal schmücken }
    const b = opt.stand.baum || (opt.stand.baum = { da: [], fertig: false, gesehen: 0 });
    const d = da = { ...opt, b, hand: null, erst: false, lauf: {}, geklaut: new Set() };
    fest.className = ''; fest.replaceChildren(); fest.hidden = false; document.documentElement.classList.add('kino');
    const himmel = el('div', 'bhimmel'), nacht = el('div', 'bnacht'), strahl = el('div', 'bstrahl'), leinwand = el('div', 'bleinwand');
    leinwand.hidden = true;
    d.baum = el('div', 'bbaum'); d.zweige = knopf('bzweige'); d.zweige.setAttribute('aria-label', 'Schmuck an den Baum hängen'); d.zweige.append(bild('img/baum/baum.webp', 'btanne dunkel'), bild('img/baum/baum.webp', 'btanne hell'));
    d.baum.append(d.zweige); d.baum.insertAdjacentHTML('beforeend', lichter());
    d.text = el('p', 'btext'); d.text.setAttribute('role', 'status');
    d.fuss = el('div', 'bfuss'); d.leinwand = leinwand; d.teile = [];
    const kind = bild(`img/ecke/${S.player}.webp`, 'bkind'), flocke = bild('img/ecke/flocke.webp', 'bflocke');
    d.zu = knopf('zurueck bzu'); d.zu.innerHTML = '<span class="zpfeil"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H5M11 5l-7 7 7 7"/></svg></span><span>Karte</span>';
    d.zu.addEventListener('click', schliessen);
    d.zweige.addEventListener('click', e => { if (d.hand !== null) { const r = d.baum.getBoundingClientRect(); aufhaengen(e.detail ? [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100 - 4] : null); } });
    fest.append(himmel, nacht, strahl, leinwand, kind, flocke, d.baum, d.fuss, d.text, d.zu);
    orte(b).forEach((o, i) => { if (o || b.fertig && !d.neu) { b.da[i] = o || SCHMUCK[i].ort; d.teile[i] = teil(i, b.da[i]); } });
    ringe();
    if (!b.fertig || d.neu) schmuecken(); else wiedersehen();
    d.zu.focus({ preventScroll: true });
  }
  function schliessen() {
    const d = da; if (!d) return; if (d.hand !== null && d.hand !== STERN) { d.b.da[d.hand] = frei(SCHMUCK[d.hand].ort, d.hand); d.sichern(); }
    da = null; fest.hidden = true; fest.replaceChildren(); document.documentElement.classList.remove('kino'); if (window.Musik) Musik.still(false); d.zu_(d);
  }
  const sag = t => { da.text.textContent = t; neu(da.text, 'pop'); };
  const musik = n => { if (window.Musik) Musik.spiele(n); };

  /* ---------- Schmücken ---------- */
  function schmuecken() {
    const d = da; fest.classList.add('finster'); musik('memory');
    d.kiste = el('div', 'bkiste'); d.fuss.append(d.kiste); d.pakete = [];
    SCHMUCK.forEach((s, i) => {
      const p = knopf('bpaket' + (i === STERN ? ' gold' : '')); p.setAttribute('aria-label', i === STERN ? 'Goldenes Geschenk' : `Geschenk ${i + 1}`);
      p.append(bild(`img/rubbel/${i === STERN ? 'gold' : PAKET[i % 3]}.webp`)); p.style.animationDelay = i * .07 + 's';
      if (i !== STERN && d.b.da[i]) p.classList.add('leer'), p.disabled = true;
      p.addEventListener('click', () => auspacken(i)); d.pakete[i] = p; d.kiste.append(p);
    });
    d.hilf = knopf('btn soft bhilf', 'Flocke hilft'); d.hilf.hidden = true; d.hilf.addEventListener('click', helfen); d.fuss.append(d.hilf);
    [48, 55, 60, 64, 67, 72].forEach((m, i) => S.tone(m, i * .14, .2, .07, 'triangle'));
    sag(offen().length ? 'In den Geschenken steckt etwas für deinen Baum. Tipp eines auf!' : 'Jetzt fehlt nur noch das goldene Geschenk!'); wink();
  }
  const offen = () => SCHMUCK.slice(0, STERN).map((_, i) => i).filter(i => !da.b.da[i] && da.hand !== i);
  function wink() { const o = offen(); da.pakete.forEach((p, i) => p.classList.toggle('winkt', da.hand === null && i === (o.length ? o[0] : STERN))); da.hilf.hidden = o.length > 7 || !o.length || !!da.hilft; }
  function auspacken(i) {
    const d = da; if (d.hilft || d.pakete[i].disabled) return;
    if (i === STERN && (offen().length || d.hand !== null)) { neu(d.pakete[i], 'nein'); S.chime([64, 60], .1, .1, 'triangle'); sag('Das goldene Geschenk kommt ganz zum Schluss!'); return; }
    if (d.hand !== null) aufhaengen(null);         // schnelles Tippen: das vorige Stück sucht sich selbst einen Platz
    const p = d.pakete[i], r = p.getBoundingClientRect(); p.disabled = true; p.classList.remove('winkt'); p.classList.add('leer');
    platzen(r.left + r.width / 2, r.top + r.height / 2, 14); const n = d.b.da.filter(Boolean).length; S.chime([LEITER[n] - 12, LEITER[n], LEITER[n] + 7], .06, .13);
    d.hand = i; const h = d.stueck = knopf('bhand' + (i === STERN ? ' bstern' : '')); h.setAttribute('aria-label', `${SCHMUCK[i].name}: an den Baum hängen`); h.append(bild(quelle(i))); fest.append(h);
    const z = h.getBoundingClientRect(); flug(h, r.left + r.width / 2 - z.left - z.width / 2, r.top + r.height / 2 - z.top - z.height / 2, .4, 420);
    h.addEventListener('click', e => { if (d.gezogen) { d.gezogen = false; return; } if (i === STERN || !e.detail) aufhaengen(null); else sag('Tipp auf den Baum, wo es hängen soll!'); });
    ziehbar(h, i); fest.classList.add('haelt');
    sag(i === STERN ? 'Der goldene Stern! Tipp ihn an, er gehört auf die Spitze.' : `${SCHMUCK[i].name}! Wo soll das hin? Tipp auf den Baum.`); wink();
    if (i === STERN) { if (window.Musik) Musik.still(true); trommel(); }
  }
  // Platz suchen: möglichst dort, wo getippt wurde, aber nicht auf einem anderen Stück
  function frei([x, y], i) {
    const andere = da.b.da.filter((o, j) => o && j !== i && j < STERN), start = imBaum(x, y); let best = start, wert = 1e9;
    for (let r = 0; r <= 24; r += 4) for (let a = 0; a < (r ? 10 : 1); a++) {
      const p = imBaum(start[0] + Math.cos(a * .628) * r, start[1] + Math.sin(a * .628) * r * SEITE);
      const eng = andere.reduce((s, o) => s + Math.max(0, 15 - Math.hypot(o[0] - p[0], (o[1] - p[1]) / SEITE)), 0), w = eng * 3 + Math.hypot(p[0] - start[0], (p[1] - start[1]) / SEITE);
      if (w < wert - .01) { wert = w; best = p; }
    }
    return best.map(v => Math.round(v * 10) / 10);
  }
  function aufhaengen(ort) {
    const d = da, i = d.hand; if (i === null) return;
    const r = d.stueck.getBoundingClientRect(); d.hand = null; d.stueck.remove(); fest.classList.remove('haelt');
    if (i === STERN) { sternAuf(r); return; }
    d.b.da[i] = frei(ort || SCHMUCK[i].ort, i); d.sichern();
    const t = d.teile[i] = teil(i, d.b.da[i]), z = t.getBoundingClientRect();
    flug(t.firstChild, r.left + r.width / 2 - z.left - z.width / 2, r.top + r.height / 2 - z.top - z.height / 2, r.width / z.width, 380);
    const n = d.b.da.filter(Boolean).length; S.tone(LEITER[Math.min(11, n)], .3, .4, .12); S.tone(LEITER[Math.min(11, n)] + 12, .36, .3, .05); klang(i, .45); ringe();
    if (!d.hilft) { const o = offen().length; sag(o ? `Schön! Noch ${o} ${o === 1 ? 'Geschenk' : 'Geschenke'}, dann kommt das goldene.` : 'Jetzt das goldene Geschenk!'); }
    wink(); const p = d.pakete[offen().length ? offen()[0] : STERN]; if (p && (document.activeElement === document.body || !document.activeElement)) p.focus({ preventScroll: true });
  }
  function ringe() { const n = da.b.da.filter(Boolean).length; fest.classList.toggle('ring1', n >= 4); fest.classList.toggle('ring2', n >= 8); }
  async function helfen() {
    const d = da; if (d.hand !== null) aufhaengen(null); d.hilft = true; wink(); sag('Flocke hilft mit!');
    for (const i of offen()) { if (da !== d) return; d.hilft = false; auspacken(i); d.hilft = true; await pause(200); if (da !== d) return; aufhaengen(null); await pause(130); }
    d.hilft = false; sag('Jetzt das goldene Geschenk!'); wink(); d.pakete[STERN].focus({ preventScroll: true });
  }

  /* Ein Stück am Baum: antippen klingt und schaukelt, ziehen hängt es um */
  function teil(i, ort) {
    const t = knopf('bteil'); t.style.left = ort[0] + '%'; t.style.top = ort[1] + '%'; t.setAttribute('aria-label', SCHMUCK[i].name); t.append(bild(quelle(i))); da.baum.append(t);
    t.addEventListener('click', e => { const d = da; if (d.gezogen) { d.gezogen = false; return; } if (d.hand !== null) { const r = d.baum.getBoundingClientRect(); aufhaengen(e.detail ? [(e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100 - 4] : null); return; } neu(t, 'schaukelt'); klang(i, 0); if (i === 10) sag('Hihihi! Das kitzelt!'); });
    ziehbar(t, i); return t;
  }
  function klang(i, ab) { if (i === 9) [96, 91, 96, 91].forEach((m, k) => S.tone(m, ab + k * .09, .3, .06)); else if (i === 10) [70, 74, 70, 75, 71, 76].forEach((m, k) => S.tone(m, ab + k * .07, .08, .07, 'triangle')); else if (!ab) S.chime([84, 88], .06, .08); }
  function ziehbar(e, i) {
    let id = null, sx = 0, sy = 0, los = false;
    e.addEventListener('pointerdown', v => { if (id !== null || !v.isPrimary || v.button) return; id = v.pointerId; sx = v.clientX; sy = v.clientY; los = false; da.gezogen = false; addEventListener('pointermove', bewegt); addEventListener('pointerup', ende); addEventListener('pointercancel', ende); });     // am Fenster lauschen: schnelle Züge verlassen das Stück sofort
    const bewegt = v => {
      if (v.pointerId !== id) return; const dx = v.clientX - sx, dy = v.clientY - sy;
      if (!los) { if (Math.hypot(dx, dy) < 12) return; los = true; e.classList.add('zieht'); }
      e.style.translate = `${dx}px ${dy - (v.pointerType === 'touch' ? 30 : 0)}px`;     // der Finger soll das Stück nicht verdecken
    };
    const ende = v => {
      if (v.pointerId !== id) return; id = null; removeEventListener('pointermove', bewegt); removeEventListener('pointerup', ende); removeEventListener('pointercancel', ende); if (!los) return;
      const d = da, q = e.getBoundingClientRect(); e.classList.remove('zieht'); e.style.translate = ''; if (!d) return;
      d.gezogen = true; setTimeout(() => { d.gezogen = false; }, 60);     // der Klick nach dem Ziehen zählt nicht
      const r = d.baum.getBoundingClientRect(), ort = [(q.left + q.width / 2 - r.left) / r.width * 100, (q.top - r.top) / r.height * 100];
      if (d.hand === i) { d.stueck.style.translate = `${v.clientX - sx}px ${v.clientY - sy}px`; aufhaengen(i === STERN ? null : ort); return; }
      if (!d.b.da[i]) return;
      d.b.da[i] = frei(ort, i); d.sichern(); e.style.left = d.b.da[i][0] + '%'; e.style.top = d.b.da[i][1] + '%'; neu(e, 'schaukelt'); klang(i, 0);
    };
  }

  /* ---------- Stern, Stille, Licht ---------- */
  function trommel() { if (!S.reduced) for (let i = 0; i < 16; i++) S.tone(43, i * .075, .1, .03 + i * .006, 'triangle'); }
  async function sternAuf(r) {
    const d = da, erst = !d.b.fertig; d.erst = erst; d.b.fertig = true; d.sichern(); fest.classList.add('fertig');
    d.fuss.replaceChildren(); d.text.textContent = '';
    sternHin(r); S.chime([76, 79, 84, 88, 91], .07, .12); await pause(800); if (da !== d) return;
    fest.classList.add('still'); if (window.Musik) Musik.still(true); await pause(800); if (da !== d) return;       // kurz ganz dunkel und still, dann erst das Licht
    await licht(); if (da !== d) return; kino();
  }
  function sternHin(r) {
    const s = da.stern = knopf('bteil bstern'); s.style.left = '50%'; s.style.top = '0%'; s.setAttribute('aria-label', 'Goldener Stern'); s.append(bild(quelle(STERN))); da.baum.append(s);
    s.addEventListener('click', () => { if (da.sternTipp) da.sternTipp(); else { neu(s, 'schaukelt'); S.chime([88, 91, 96], .06, .08); } });
    if (r) { const z = s.getBoundingClientRect(); flug(s.firstChild, r.left + r.width / 2 - z.left - z.width / 2, r.top + r.height / 2 - z.top - z.height / 2, r.width / z.width, 700); }
  }
  async function licht() {
    const d = da; fest.classList.remove('still', 'finster', 'ring1', 'ring2'); fest.classList.add('licht');
    LEITER.forEach((m, i) => S.tone(m, i * .13, .5, .09)); await pause(1700); if (da !== d) return;
    S.chime([60, 67, 72, 76, 79, 84], .015, .12); S.tone(48, 0, 1.4, .16, 'triangle');
    if (window.Musik) { Musik.still(false); musik('sieg'); } goldregen(); await pause(700);
  }
  function kino() {
    const d = da, w = d.leinwand; fest.classList.add('leinwand'); w.hidden = false; w.replaceChildren(); d.fuss.replaceChildren(); d.sternTipp = null;
    if (d.filmFrei()) {
      const k = knopf('bfilm'); k.setAttribute('aria-label', 'Film ab! Das gestohlene Geschenk'); k.append(bild('film/vorschau.jpg'), el('span', '', 'Film ab!')); w.append(k);
      const los = () => { d.b.gesehen++; d.sichern(); d.film(() => { if (da !== d) return; if (d.erst) schliessen(); else { sag('Dein Baum leuchtet weiter. Du kannst den Schmuck auch umhängen!'); d.zu.focus({ preventScroll: true }); } }); };
      k.addEventListener('click', los); d.sternTipp = los; sag('Der Stern macht das Nordlicht zur Kinoleinwand!'); k.focus({ preventScroll: true });
    } else {
      const p = el('p', 'bschloss', 'Der Stern hütet noch ein Geheimnis! Knackt zuerst das Zahlenschloss und wischt das Eis frei. '), a = el('a', 'btn', 'Zum Zahlenschloss'); a.href = 'index.html'; w.append(p, a); sag('Dein Baum leuchtet!');
    }
    if (!d.erst) { const n = knopf('btn soft bhilf', 'Baum neu schmücken'); n.addEventListener('click', () => { d.b.da = []; d.sichern(); da = null; oeffnen({ stand: d.stand, sichern: d.sichern, filmFrei: d.filmFrei, film: d.film, zu_: d.zu_, neu: true }); }); d.fuss.append(n); }
    else { const n = knopf('btn soft bhilf', 'Weiter'); n.addEventListener('click', schliessen); d.fuss.append(n); }
  }

  /* ---------- Wiedersehen: Der Grinch hat Kugeln stibitzt ---------- */
  function wiedersehen() {
    const d = da; fest.classList.add('fertig'); sternHin(); musik('karte');
    if (!d.filmFrei()) { fest.classList.add('licht'); kino(); return; }
    fest.classList.add('finster', 'ring1', 'ring2');
    const n = !d.b.gesehen ? 0 : d.b.gesehen === 1 ? 3 : 1, weg = [10, 2, 6, 0, 4, 1, 7, 3, 5, 8, 9]; for (let k = 0; k < n; k++) d.geklaut.add(weg[(d.b.gesehen * 2 + k) % weg.length]);
    if (!n) { sternBereit(); return; }
    const g = el('div', 'bdieb'), kopf = bild('img/karte/grinch.webp'); g.append(kopf); fest.append(g); d.dieb = g;
    [...d.geklaut].forEach((i, k) => {
      d.teile[i].hidden = true; const b = knopf('bbeute p' + k); b.setAttribute('aria-label', `${SCHMUCK[i].name} zurückholen`); b.append(bild(quelle(i))); g.append(b);
      b.addEventListener('click', () => {
        const r = b.getBoundingClientRect(), t = d.teile[i]; if (!d.geklaut.delete(i)) return; b.remove(); t.hidden = false; const z = t.getBoundingClientRect();
        flug(t.firstChild, r.left + r.width / 2 - z.left - z.width / 2, r.top + r.height / 2 - z.top - z.height / 2, r.width / z.width, 420); neu(kopf, 'niest'); S.chime([67, 72, 79], .06, .12); S.tone(45, .05, .25, .1, 'triangle'); klang(i, .4);
        if (d.geklaut.size) sag(`He! Noch ${d.geklaut.size === 1 ? 'eins' : d.geklaut.size}!`); else { g.classList.add('weg'); sternBereit('Menno! Na gut, dann schau ich halt mit.'); }
      });
    });
    sag(n === 1 ? 'Der Grinch hat schon wieder etwas stibitzt! Tipp es an.' : 'Der Grinch hat deinen Schmuck stibitzt! Hol ihn dir zurück.'); S.chime([50, 49, 45], .12, .12, 'triangle');
  }
  function sternBereit(vor) {
    const d = da; d.stern.classList.add('winkt'); sag((vor ? `„${vor}“ ` : '') + 'Tipp auf den Stern!'); d.stern.focus({ preventScroll: true });
    d.sternTipp = async () => { d.sternTipp = null; d.stern.classList.remove('winkt'); d.text.textContent = ''; d.film.bereit(); await licht(); if (da !== d) return; kino(); };
  }

  /* ---------- Bewegung ---------- */
  function flug(e, dx, dy, k, ms) { if (!S.reduced && e.animate) e.animate([{ transform: `translate(${dx}px,${dy}px) scale(${k})` }, { transform: `translate(${dx * .35}px,${dy * .5 - 50}px) scale(${(k + 1.25) / 2})`, offset: .55 }, { transform: 'none' }], { duration: ms, easing: 'ease-out' }); }
  function platzen(x, y, n) {
    if (S.reduced) return;
    for (let i = 0; i < n; i++) {
      const p = el('i', 'bfetzen'), a = i / n * Math.PI * 2, w = 50 + i * 37 % 60; p.style.cssText = `left:${x}px;top:${y}px;background:${['#ffd23f', '#c8202a', '#56a82e', '#6db4ea', '#fff'][i % 5]}`; fest.append(p);
      p.animate([{ transform: 'translate(-50%,-50%)' }, { transform: `translate(${Math.cos(a) * w}px,${Math.sin(a) * w - 30}px) rotate(200deg)`, offset: .5 }, { transform: `translate(${Math.cos(a) * w * 1.3}px,${Math.sin(a) * w + 60}px) rotate(420deg)`, opacity: 0 }], { duration: 700 + i * 20, easing: 'ease-out', fill: 'both' }).onfinish = () => p.remove();
    }
  }
  function goldregen() {
    if (S.reduced) return; const r = da.baum.getBoundingClientRect(), h = innerHeight;
    for (let i = 0; i < 70; i++) {
      const p = el('i', 'bgold', i % 3 ? '' : '★'), x = r.left + r.width / 2, a = -Math.PI * (.08 + i * .618 % 1 * .84), w = 120 + i * 47 % 300; p.style.cssText = `left:${x}px;top:${r.top + r.height * .06}px`; fest.append(p);
      p.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: `translate(${Math.cos(a) * w}px,${Math.sin(a) * w * .5}px)`, opacity: 1, offset: .3 }, { transform: `translate(${Math.cos(a) * w * 1.4}px,${h * .9}px) rotate(300deg)`, opacity: 0 }], { duration: 1900 + i * 23, easing: 'cubic-bezier(.2,.6,.6,1)', fill: 'both' }).onfinish = () => p.remove();
    }
  }
  window.Baum = { SCHMUCK, klein, oeffnen: o => oeffnen({ ...o, zu_: o.zu }), schliessen, get offen() { return !!da; } };
})();
