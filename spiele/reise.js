/* Die Reise zum Grinch: Karte, Comic-Szenen, Stationen und Belohnung. Regeln in reise-logik.js, Spiele in ui.js */
(function () {
  'use strict';
  const S = window.Spielecke, R = window.Reise;
  if (!S || !R) return;
  const N = R.STATIONEN.length, STERNE = N * 3;
  const $ = s => document.querySelector(s);
  const sec = $('#reise'), map = $('#rmap'), wrap = document.querySelector('.wrap');
  const FACE = { anton: 'img/anton-gesicht.jpg', emil: 'img/emil-gesicht.jpg' };
  const BILD = { memory: 'img/memory/rucksack-a.jpg', iglu: 'img/iglu.jpg', schneeball: 'img/grinch.jpg', rubbel: 'img/rubbel/gold-rund.jpg' };
  const WAS = {
    memory: 'Finde alle Paare! Merk dir gut, was wo liegt.',
    iglu: S.touchOnly ? 'Fülle ganze Reihen! Ziehen schiebt, tippen dreht.' : 'Fülle ganze Reihen! Pfeile schieben und drehen, die Leertaste lässt fallen.',
    rubbel: 'Goldene Sterne führen zu den Geschenken. Rubble sie frei, bevor deine Hände kalt werden!',
    schneeball: 'Einmal tippen hält den Pfeil an, noch einmal tippen wirft.'
  };
  const musik = name => { if (window.Musik) Musik.spiele(name); };
  const wait = ms => new Promise(ok => setTimeout(ok, S.reduced ? Math.min(ms, 60) : ms));
  let stand = R.laden(S.store, S.player || 'anton');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const button = (text, soft, fn) => { const b = el('button', 'btn' + (soft ? ' soft' : ''), text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const bild = (src, cls) => { const i = el('img', cls); i.src = src; i.alt = ''; return i; };
  const satz = t => t.replace('{name}', S.NAMES[S.player]);

  /* ---------- Karte zeichnen ----------
     Zwei Fassungen: quer (Computer) und hoch (Handy, man klettert nach oben).
     orte = Mitte der Schneeplatte; fest = Fuß und Höhe des Christbaums und welcher Baum ihm Platz macht; verstecke = Fuß des Schneehügels, hinter dem der Grinch hervorschaut, und wohin seine Sprechblase zeigt */
  const QUER = { w: 1600, h: 900, bild: 'img/karte/quer.webp', iglu: [105, 850, 200], r: 50, ziel: 74, figur: 150, kopf: 130, stapel: [150, 868, 34], fest: [92, 672, 270, 4], buch: [1488, 128, 132],
    orte: [[290, 800], [440, 730], [610, 800], [770, 735], [950, 790], [1120, 715], [960, 620], [780, 585], [590, 570], [700, 455], [900, 405], [1130, 240]],
    kapitel: [[190, 610], [1060, 560], [430, 330]],
    baeume: [[430, 610, 180], [1300, 860, 250], [1535, 800, 240], [1290, 610, 170], [60, 640, 230]],
    verstecke: [[1420, 850, 'l'], [1410, 630, 'l'], [200, 560, 'r'], [480, 500, 'r'], [1090, 880, 'l'], [1330, 440, 'l'], [1525, 515, 'l']] };
  const HOCH = { w: 800, h: 1480, bild: 'img/karte/hoch.webp', iglu: [110, 1435, 190], r: 62, ziel: 86, figur: 165, kopf: 150, stapel: [150, 1458, 36], fest: [716, 1425, 240, 2], buch: [112, 110, 138],
    orte: [[300, 1375], [500, 1310], [650, 1200], [430, 1140], [190, 1060], [350, 950], [600, 900], [690, 760], [470, 700], [230, 640], [420, 510], [235, 335]],
    kapitel: [[30, 1190], [395, 1018], [500, 575]],
    baeume: [[735, 1100, 200], [60, 1010, 190], [745, 1430, 210], [80, 560, 170], [745, 520, 150]],
    verstecke: [[660, 1440, 'l'], [690, 1060, 'l'], [110, 935, 'r'], [100, 540, 'r'], [690, 440, 'l'], [90, 780, 'r']] };
  const DING = { memory: 'img/ecke/rucksack.webp', iglu: 'img/ecke/iglu.webp', rubbel: 'img/rubbel/rot.webp', schneeball: 'img/rubbel/grinch.webp' };
  const GABEN = ['rot', 'blau', 'gold', 'gruen'].map(f => `img/rubbel/${f}.webp`);
  const pfote = (x, y, a, k) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(0)}) scale(${k})"><ellipse cy="8" rx="14" ry="12"/><ellipse cx="-17" cy="-7" rx="6" ry="8"/><ellipse cx="-7" cy="-18" rx="6" ry="8"/><ellipse cx="7" cy="-18" rx="6" ry="8"/><ellipse cx="17" cy="-7" rx="6" ry="8"/></g>`;
  function spuren(m, bis) {
    const p = [m.iglu, ...m.orte], k = m === HOCH ? .5 : .42, abstand = m === HOCH ? 40 : 34;
    return p.slice(0, -1).map(([a, b], i) => {
      const [c, d] = p[i + 1], n = Math.floor(Math.hypot(c - a, d - b) / abstand), w = Math.atan2(d - b, c - a) + Math.PI / 2;
      let s = '';
      for (let j = 2; j < n - 1; j++) { const q = j / n, v = j % 2 ? 8 : -8; s += pfote(a + (c - a) * q + v * Math.cos(w), b + (d - b) * q + v * Math.sin(w), w * 180 / Math.PI, k); }
      return `<g class="spur${i < bis ? ' da' : ''}">${s}</g>`;
    }).join('');
  }
  const fassung = () => (innerHeight > innerWidth ? HOCH : QUER);
  let plan = QUER, figur = null, flocke = null, lage = null, jagd = null, gebaut = '', zeigtBis = 1;     // zeigtBis = Station, an der die Figur steht
  let geht = false;                                // Figur ist gerade unterwegs
  const pct = (m, x, y) => `left:${x / m.w * 100}%;top:${y / m.h * 100}%`;
  const kapitel = nr => R.STATIONEN[nr - 1].kapitel - 1;
  // Der feste Teil (Bild, Schnee, Bäume, Grinch) entsteht nur einmal je Fassung und Kind, damit beim Weiterlaufen nichts flackert
  function bauen(m) {
    plan = m; gebaut = S.player;
    map.style.aspectRatio = `${m.w}/${m.h}`;
    const licht = el('div', 'rlicht'); licht.setAttribute('aria-hidden', 'true');
    lage = el('div', 'rlage'); map.replaceChildren(bild(m.bild, 'rgrund'), licht, lage);
    flocke = laeufer('img/karte/flocke-lauf.webp', 'img/ecke/flocke.webp', 'rflocke', .8);
    figur = laeufer(`img/karte/${S.player}-lauf.webp`, `img/ecke/${S.player}.webp`, 'rich', 1); figur.setAttribute('aria-label', S.NAMES[S.player]); figur.setAttribute('role', 'img');
    jagd = Jagd.leben(map, m, { kapitel: () => R.geschafft(stand) >= N ? 3 : kapitel(zeigtBis), ort: () => m.orte[zeigtBis - 1], hand: () => Jagd.mitte(map, figur) });
  }
  function laeufer(lauf, steht, cls, k) {          // zwei Bilder übereinander: stehend und rennend
    const f = el('div', 'rfig ' + cls), i = el('span'); i.append(bild(steht, 'steht'), bild(lauf, 'rennt')); f.append(i);
    f.style.height = plan.figur * k / plan.h * 100 + '%'; return f;
  }
  function karte() {
    const m = fassung(), fertig = R.geschafft(stand), jetzt = zeigtBis;
    if (m !== plan || gebaut !== S.player) bauen(m);
    map.className = `rmap frame ${m === HOCH ? 'hoch' : 'quer'} k${kapitel(jetzt) + 1}`;
    lage.innerHTML = `<svg viewBox="0 0 ${m.w} ${m.h}" aria-hidden="true"><g fill="#4ec52a" stroke="#1f5a2c" stroke-width="4">${spuren(m, jetzt)}</g></svg>`;
    const haus = bild('img/ecke/iglu.webp', 'rhaus'); haus.style.cssText = `${pct(m, m.iglu[0], m.iglu[1])};width:${m.iglu[2] / m.w * 100}%`; lage.append(haus);
    for (let i = 0; i < (stand.baum && stand.baum.fertig ? 0 : Math.min(fertig, danach && danach.neu ? danach.nr - 1 : N)); i++) stapeln(i);
    m.kapitel.forEach(([x, y], i) => { const k = el('span', 'rkap', R.KAPITEL[i]); k.style.cssText = pct(m, x, y); lage.append(k); });
    R.STATIONEN.forEach((st, i) => {
      const nr = i + 1, e = nr <= fertig && stand.st[nr], offen = R.offen(stand, nr) && nr <= Math.max(jetzt, fertig), r = nr === N ? m.ziel : m.r;
      const b = el('button', 'rort' + (e ? ' da' : offen ? ' jetzt' : ' zu') + (nr === N ? ' gipfel' : '')); b.type = 'button'; b.disabled = !offen; b.dataset.nr = nr;
      b.style.cssText = `${pct(m, ...m.orte[i])};width:${2 * r / m.w * 100}%`;
      b.setAttribute('aria-label', `Station ${nr}: ${st.titel}` + (e ? `, ${e.s} von 3 Sternen` : offen ? '' : ', noch verschlossen'));
      b.append(el('span', 'rplatte'), bild(nr === N && !e ? 'img/ecke/grinch.webp' : DING[st.spiel], 'rding'), el('span', 'rnr', String(nr)));
      if (e) { const s = el('span', 'rst'); s.setAttribute('aria-hidden', 'true'); for (let k = 0; k < 3; k++) s.append(el('i', k < e.s ? '' : 'aus', '★')); b.append(s); }
      b.addEventListener('click', () => { if (!geht) vorStation(nr); });
      lage.append(b);
    });
    lage.append(flocke, figur); stelle(jetzt); festbaum(m, fertig); geschichtenbuch(m);
    $('#rname').textContent = `${S.NAMES[S.player]}s Reise`;
    $('#rgesch').textContent = `${fertig} von ${N}`; $('#rstern').textContent = `${R.alleSterne(stand)} von ${STERNE}`; $('#rpkt').textContent = R.allePunkte(stand).toLocaleString('de-DE');
  }
  // Alle schon erlebten Szenen noch einmal ansehen
  function geschichtenbuch(m) {
    const [x, y, w] = m.buch, b = el('button', 'rbuch'), deckel = el('span'); b.type = 'button'; b.style.cssText = `${pct(m, x, y)};width:${w / m.w * 100}%`;
    b.setAttribute('aria-label', 'Geschichte nochmal ansehen'); deckel.append(bild('img/reise/klau.jpg')); b.append(el('i'), deckel, el('span', 'rkap', 'Geschichte'));
    b.addEventListener('click', async () => {
      if (geht || b.classList.contains('auf')) return;
      b.classList.add('auf'); S.tone(72, 0, .15, .06, 'triangle'); S.tone(79, .12, .2, .06, 'triangle'); await wait(S.reduced ? 0 : 480);
      if (!sec.hidden && over.hidden) for (const n of Object.keys(R.SZENEN).map(Number)) if (stand.szenen.includes(n)) await szenen(n);
      b.classList.remove('auf'); b.focus({ preventScroll: true });
    });
    lage.append(b);
  }
  // Nach dem Sieg steht hier der Christbaum: antippen zum Schmücken, später für den Film
  function festbaum(m, fertig) {
    const [x, y, h, statt] = m.fest, da = fertig >= N; map.querySelectorAll('.rbaum').forEach((b, i) => { b.hidden = da && i === statt; });
    if (!da) return;
    const b = Baum.klein(stand), an = stand.baum && stand.baum.fertig; b.style.cssText = `${pct(m, x, y)};width:${h * .69 / m.w * 100}%`;
    b.setAttribute('aria-label', an ? 'Dein Christbaum' : 'Christbaum schmücken'); b.append(el('span', 'rkap', an ? 'Baumkino' : 'Schmück mich!'));
    b.addEventListener('click', () => { if (!geht) baumZeigen(); }); lage.append(b);
  }
  function baumZeigen() {
    Baum.oeffnen({ stand, sichern: () => R.sichern(S.store, S.player, stand), filmFrei, film: filmZeigen, zu: d => { karte(); if (d.erst) { sieg(); return; } musik('karte'); grinch(); const b = map.querySelector('.rfestbaum'); if (b) b.focus({ preventScroll: true }); } });
  }
  // Geschenkestapel vor dem Iglu: unten fünf, darüber vier, oben drei
  function stapelOrt(i) { const [x, y, g] = plan.stapel, reihe = i < 5 ? 0 : i < 9 ? 1 : 2, j = i - [0, 5, 9][reihe]; return [x - 2 * g + (j + reihe / 2) * g, y - reihe * g * .78]; }
  function stapeln(i, neu) {
    const g = bild(GABEN[i % 4], 'rgabe' + (neu ? ' neu' : '')); g.style.cssText = `${pct(plan, ...stapelOrt(i))};width:${plan.stapel[2] * 1.1 / plan.w * 100}%`; lage.append(g); return g;
  }
  function stelle(nr) {                            // das Kind steht neben der Station, Flocke auf der anderen Seite
    const [x, y] = plan.orte[nr - 1], r = nr === N ? plan.ziel : plan.r, re = x < plan.w * .7;
    const setz = (f, dx) => { f.style.left = Math.max(5, Math.min(95, (x + dx) / plan.w * 100)) + '%'; f.style.top = (y + r * .55) / plan.h * 100 + '%'; };
    setz(figur, (re ? 1 : -1) * r * 1.45); setz(flocke, (re ? -1 : 1) * r * 1.6);
  }
  async function gerollt() {                       // wartet, bis das Rollen steht, höchstens eine Sekunde
    for (let alt = -1, ruhig = 0, t = 0; ruhig < 3 && t < 20; t++) { ruhig = scrollY === alt ? ruhig + 1 : 0; alt = scrollY; await wait(50); }
  }
  function hin(nr, sanft) {                        // auf dem Handy zur Station rollen
    const b = map.querySelector(`[data-nr="${nr}"]`); if (!b) return;
    const y = b.getBoundingClientRect().top + scrollY - innerHeight * .5;
    window.scrollTo({ top: map.offsetHeight > innerHeight - 160 ? Math.max(0, y) : 0, behavior: sanft && !S.reduced ? 'smooth' : 'auto' });
  }

  /* ---------- Fenster ---------- */
  const over = $('#rdlg'), box = $('#rbox');
  let lauf = 0;                                    // zählt Fenster, damit alte Abläufe nicht weiterlaufen
  function fenster(cls, ...kinder) {
    lauf++; box.className = 'frame ' + cls; box.replaceChildren(...kinder); over.hidden = false; over.scrollTop = 0;
    const b = box.querySelector('.btn'); if (b) b.focus({ preventScroll: true });
    return lauf;
  }
  function zu() { lauf++; over.hidden = true; box.replaceChildren(); }
  const reihe = (...b) => { const r = el('div', 'row'); r.append(...b); return r; };

  function szenen(nr) {
    const liste = R.SZENEN[nr]; if (!liste) return Promise.resolve();
    return new Promise(ok => {
      const zeig = i => {
        if (i >= liste.length) { if (!stand.szenen.includes(nr)) { stand.szenen.push(nr); R.sichern(S.store, S.player, stand); } zu(); ok(); return; }
        const z = liste[i], h = el('h2', 'rtext', satz(z.text)); h.id = 'rdlgH';
        fenster('rszene', bild(z.bild, 'rbild'), el('p', 'rwer', z.wer), h, reihe(button('Weiter', false, () => { S.tone(79, 0, .15, .08); zeig(i + 1); })));
        if (z.wer === 'Grinch') S.chime([50, 49, 45], .12, .12, 'triangle'); else S.chime([76, 83], .09, .09);
      };
      zeig(0);
    });
  }
  function vorStation(nr) {
    const st = R.STATIONEN[nr - 1], e = stand.st[nr], h = el('h2', '', st.titel); h.id = 'rdlgH';
    const kinder = [bild(BILD[st.spiel], 'rrund'), el('p', 'rklein', `Station ${nr}`), h, el('p', '', st.was || WAS[st.spiel])];
    if (e) kinder.push(sterne(e.s), el('p', 'rrek', `Dein Rekord: ${e.p} Punkte`));
    fenster('', ...kinder, reihe(button('Los geht\'s!', false, () => { zu(); spiele(nr); }), button('Zurück', true, zu)));
    S.chime([79, 84]);
  }
  function sterne(n) {
    const s = el('div', 'rsterne'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `${n} von 3 Sternen`);
    for (let i = 0; i < 3; i++) s.append(el('i', i < n ? 'an' : '', '★'));
    return s;
  }

  /* ---------- Spielen und Belohnung ---------- */
  function spiele(nr) {
    const st = R.STATIONEN[nr - 1];
    if (st.spiel === 'schneeball' && window.Schnee3D && Schnee3D.warmUp) Schnee3D.warmUp();
    musik(st.spiel);
    sec.hidden = true; wrap.classList.remove('weit');
    S.playStation({ nr, spiel: st.spiel, runde: st.runde, bild: st.bild, titel: st.titel, hilfe: hilfe[nr] || 0, fertig: (ja, d) => (ja ? gewonnen(nr, d) : verloren(nr)), zurueck: () => {
      const d = danach;
      zeigtBis = d && d.neu ? d.nr : R.naechste(stand);      // neu geschafft: erst an der alten Station stehen, dann loslaufen. Sonst (alte Station noch mal gespielt) gleich zur nächsten offenen
      zu(); zeigen(); danach = null; if (d) weiter(d.nr, d.neu);
    } });
  }
  // Memory verloren: Flocke findet beim nächsten Versuch zwei Paare mehr vorab, bis es geschafft ist
  const hilfe = {};
  let danach = null;                               // geschaffte Station, deren Geschichte auf der Karte noch kommt, egal wie die Kinder zurückgehen
  function verloren(nr) {
    const st = R.STATIONEN[nr - 1], h = el('h2', '', 'Fast geschafft!'); h.id = 'rdlgH';
    if (st.spiel === 'memory') hilfe[nr] = (hilfe[nr] || 0) + 2;
    fenster('', bild('img/flocke.jpg', 'rrund'), h, el('p', '', st.spiel === 'schneeball' ? 'Der Grinch lacht noch. Versuch es gleich noch mal!' : st.spiel === 'memory' ? 'Flocke hilft dir und sucht schon ein paar Paare zusammen!' : st.spiel === 'rubbel' ? 'Deine Hände sind zu kalt. Wärm sie kurz auf und versuch es gleich noch mal!' : 'Flocke hilft dir. Versuch es gleich noch mal!'),
      reihe(button('Nochmal', false, () => { zu(); spiele(nr); }), button('Zur Karte', true, () => { zu(); S.verlassen(); })));
    S.chime([64, 60], .16, .12, 'triangle');
  }
  function gewonnen(nr, d) {
    const spiel = R.STATIONEN[nr - 1].spiel, zeilen = R.punkte(spiel, d), s = R.sterne(spiel, d);
    delete hilfe[nr];
    const r = R.eintragen(stand, nr, s, R.summe(zeilen));
    danach = { nr, neu: r.neu || !!(danach && danach.nr === nr && danach.neu) };
    R.sichern(S.store, S.player, stand);
    zaehlen({
      titel: `Station ${nr} geschafft!`, zeilen, alt: r.alt, sterne: s,
      erstes: () => { const g = el('p', 'rgesch'); g.append(bild('img/geschenk.jpg'), el('span', '', nr === N ? 'Der Grinch ist gefangen!' : 'Ein Geschenk zurückgeholt!')); return g; },
      knoepfe: [['Weiter', () => S.verlassen()], ['Nochmal', () => spiele(nr)]]
    });
  }
  /* Ende mit hochzählenden Punkten, für Stationen und freie Spiele.
     alt = bisheriger Rekord oder null; sterne fehlt im freien Spiel; der erste Knopf überspringt zuerst nur das Zählen */
  function zaehlen({ titel, zeilen, alt, sterne: s = 0, mitSternen = true, erstes, zusatz = [], knoepfe }) {
    const summe = R.summe(zeilen), h = el('h2', '', titel); h.id = 'rdlgH';
    const st = mitSternen ? sterne(0) : bild('img/flocke.jpg', 'rrund'), zahl = el('p', 'rzahl', '0'), liste = el('div', 'rliste'), info = el('div', 'rinfo');
    if (mitSternen) st.setAttribute('aria-label', `${s} von 3 Sternen`);
    const kinder = mitSternen ? [h, st, zahl, liste] : [st, h, zahl, liste];
    let balken = null, voll = 1;
    if (alt !== null) {                            // Balken läuft auf die Rekordmarke zu
      voll = Math.max(summe, alt) * 1.08;
      balken = el('div', 'rbar'); const mark = el('span', 'rmark'); mark.style.left = alt / voll * 100 + '%';
      if (alt / voll < .3) mark.classList.add('links');
      mark.append(el('em', '', `Rekord ${alt}`)); balken.append(el('i'), mark); kinder.push(balken);
    }
    let schnell = false, fertig = false;
    const id = fenster('rende', ...kinder, info, reihe(...knoepfe.map(([t, fn], i) => button(t, i > 0, () => { if (!i && !fertig) { schnell = true; return; } zu(); fn(); }))));
    const pause = async ms => { for (let t = 0; t < ms && !schnell && lauf === id; t += 40) await wait(40); };
    const setze = v => { zahl.textContent = String(v); if (balken) balken.firstChild.style.width = v / voll * 100 + '%'; };
    (async () => {
      await pause(300);
      let bis = 0;
      for (const z of zeilen) {
        const p = el('p'); p.append(el('span', '', z.text), el('b', '', '+' + z.wert)); liste.append(p);
        for (let k = 1; k <= 12; k++) {
          if (lauf !== id) return;
          const v = Math.round(bis + z.wert * k / 12);
          setze(v);
          if (!schnell) S.tone(69 + Math.round(20 * v / Math.max(summe, 1000)), 0, .08, .05, 'triangle');
          await pause(40);
        }
        bis += z.wert; await pause(160);
      }
      for (let i = 0; i < s; i++) { if (lauf !== id) return; st.children[i].classList.add('an'); S.chime([[76, 83], [79, 86], [84, 91]][i], .06, .15); await pause(330); }
      if (lauf !== id) return;
      if (alt === null) { info.append(erstes()); S.chime([72, 76, 79, 84, 88], .08, .15); if (s === 3) funkeln(box); }
      else if (summe > alt) { info.append(el('p', 'new rneu', `Neuer Rekord! +${summe - alt}`)); funkeln(box); S.chime([72, 79, 84, 88, 91, 96], .08, .16); }
      else info.append(el('p', 'rfast', summe === alt ? 'Genau dein Rekord!' : alt - summe <= 300 ? `Nur noch ${alt - summe + 10} Punkte bis zum neuen Rekord!` : `Dein Rekord: ${alt} Punkte`));
      zusatz.forEach(z => info.append(el('p', '', z)));
      fertig = true;
    })();
  }
  window.Belohnung = { zaehlen, zu: () => zu() };
  function funkeln(wo) {
    if (S.reduced) return;
    const f = el('div', 'rfunkel'); f.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 26; i++) { const p = el('i', '', '★'), a = i / 26 * Math.PI * 2, w = 130 + (i * 53 % 110); p.style.cssText = `--x:${Math.cos(a) * w | 0}px;--y:${Math.sin(a) * w | 0}px;font-size:${14 + i * 7 % 18}px;animation-delay:${i % 4 * .05}s;color:${['#ffd23f', '#c8202a', '#56a82e', '#6db4ea'][i % 4]}`; f.append(p); }
    wo.append(f); setTimeout(() => f.remove(), 1700);
  }

  /* ---------- Ablauf ---------- */
  async function weiter(nr, neu) {
    if (!neu) return;
    if (nr === N) musik('sieg');
    await freigeschaltet(nr);
    await szenen(nr);
    if (nr === N) { await finale(); return; }
    if (sec.hidden) return;
    // Geschenk fliegt vom Grinch zurück zum Iglu, dann rennen die beiden los. Erst rollen, dann laufen, sonst sieht man den Weg nicht
    geht = true; jagd.weg(); hin(nr + 1, true);
    const m = plan, bis = R.naechste(stand);       // bis liegt weiter weg, wenn die Stationen dahinter schon früher geschafft waren
    await gabeHeim(nr);
    for (let n = nr + 1; n <= bis && !sec.hidden && plan === m; n++) {
      hin(n, true); await gerollt(); if (sec.hidden) break;
      const g = map.querySelectorAll('.spur')[n - 1], links = m.orte[n - 1][0] < m.orte[n - 2][0]; if (g) g.classList.add('da');
      for (const f of [figur, flocke]) { f.classList.toggle('links', links); f.classList.add('geht'); }
      stelle(n);
      for (let i = 0; i < 5; i++) setTimeout(Jagd.schritt, i * 240);
      await wait(1350);
    }
    geht = false; for (const f of [figur, flocke]) f.classList.remove('geht', 'links');
    if (sec.hidden) return;
    zeigtBis = bis; karte(); grinch();
    const b = map.querySelector(`[data-nr="${bis}"]`); if (b) b.focus({ preventScroll: true });
  }
  // Das letzte Geschenk fliegt vom Gipfel zum Stapel, die Karte rollt mit hinunter, dann gehört die Bühne dem Baum
  async function finale() {
    if (sec.hidden) return;
    geht = true; hin(N); await gerollt(); const m = plan;
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: S.reduced ? 'auto' : 'smooth' });
    await gabeHeim(N); await gerollt(); geht = false; if (sec.hidden) return;
    danach = null; karte(); await wait(500); if (!sec.hidden && plan === m && over.hidden) baumZeigen();
  }
  async function gabeHeim(nr) {
    const von = map.querySelector(`[data-nr="${nr}"]`), g = stapeln(nr - 1, true); g.style.visibility = 'hidden';
    await Jagd.geschenk(map, jagd.lage, GABEN[(nr - 1) % 4], Jagd.mitte(map, von), Jagd.mitte(map, g));
    g.style.visibility = '';
  }
  // Der freche Grinch: bis Station 11 lugt er irgendwo hervor, an der letzten steht er selbst
  const grinch = () => jagd.zeigen(zeigtBis < N || R.geschafft(stand) >= N);
  function freigeschaltet(nr) {
    const g = R.STATIONEN[nr - 1].spiel;
    if (R.oeffnetNach(g) !== nr) return Promise.resolve();
    return new Promise(ok => {
      const h = el('h2', '', 'Neues Spiel freigeschaltet!'); h.id = 'rdlgH';
      fenster('rfrei', bild(BILD[g], 'rrund'), h, el('p', 'big', S.TITLES[g]), el('p', '', 'Das kannst du jetzt in Flockes Spielecke spielen, so oft du willst.'), reihe(button('Weiter', false, () => { zu(); ok(); })));
      funkeln(box); S.chime([67, 72, 76, 79, 84], .08, .15);
    });
  }
  /* ---------- Film als große Belohnung ----------
     Er zeigt das Iglu, also das eigentliche Geschenk: erst frei, wenn das Geheimnis auf diesem Gerät gelüftet ist */
  const filmFrei = () => { try { return localStorage.getItem('geheimnis:offen') === '1'; } catch (_) { return false; } };
  const film = $('#rfilm'), video = $('#rvideo'), filmEnde = $('#rfilmEnde');
  const FILM = 'film/das-gestohlene-geschenk.mp4';
  let filmZu = null;
  function abspielen() {
    $('#rfilmFehler').hidden = true; filmEnde.hidden = true;
    const p = video.play(); if (p) p.catch(() => {});      // startet er nicht von selbst, bleibt der Startknopf des Videos
  }
  // iPhones spielen Ton nur nach einem Tipp: beim Tipp auf den Stern schon laden und kurz anstoßen
  filmZeigen.bereit = () => { if (!video.getAttribute('src')) video.src = FILM; video.preload = 'auto'; const p = video.play(); if (p) p.catch(() => {}); if (film.hidden) video.pause(); };
  function filmZeigen(danach) {
    filmZu = danach; film.hidden = false; document.documentElement.classList.add('kino');
    if (window.Musik) Musik.still(true);
    if (!video.getAttribute('src')) video.src = FILM; else video.currentTime = 0;
    abspielen(); video.focus({ preventScroll: true });
  }
  function filmSchliessen() {
    if (film.hidden) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    video.pause(); film.hidden = true; document.documentElement.classList.remove('kino');
    if (window.Musik) Musik.still(false);
    const f = filmZu; filmZu = null; if (f) f();
  }
  video.addEventListener('ended', () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (video.webkitDisplayingFullscreen) video.webkitExitFullscreen();
    filmEnde.hidden = false; $('#rfilmWeiter').focus();
  });
  video.addEventListener('play', () => { filmEnde.hidden = true; });
  video.addEventListener('error', () => { $('#rfilmFehler').hidden = false; });
  $('#rfilmX').addEventListener('click', filmSchliessen);
  $('#rfilmWeiter').addEventListener('click', filmSchliessen);
  $('#rfilmNochmal').addEventListener('click', () => { video.currentTime = 0; abspielen(); video.focus({ preventScroll: true }); });
  function sieg() {
    const h = el('h2', '', `${S.NAMES[S.player]}, du hast den Grinch gefangen!`); h.id = 'rdlgH';
    const gaben = el('div', 'rgaben'); gaben.setAttribute('aria-hidden', 'true'); for (let i = 0; i < N; i++) { const g = bild('img/geschenk.jpg'); g.style.animationDelay = i * .12 + 's'; gaben.append(g); }
    const n = R.alleSterne(stand);
    fenster('rsieg', bild('img/reise/fang.jpg', 'rbild'), h, el('p', 'rfast', 'Das hast du toll gemacht!'), gaben, el('p', 'big', `${n} von ${STERNE} Sternen`), el('p', '', `${R.allePunkte(stand).toLocaleString('de-DE')} Punkte`),
      el('p', '', n < STERNE ? 'Holst du dir auch noch die restlichen Sterne?' : 'Alle Sterne! Besser geht es nicht!'),
      reihe(button('Zur Karte', false, () => { zu(); musik('karte'); grinch(); })));
    funkeln(box);
  }
  function zeigen() {
    $('#home').hidden = true; sec.hidden = false; wrap.classList.add('weit');
    karte(); hin(zeigtBis); musik('karte');
    if (danach && danach.neu) jagd.weg(); else grinch();
  }
  async function oeffnen() {
    if (!S.player) {
      S.say('Sag mir zuerst, wer spielt!');
      const p = $('#players'); p.classList.remove('nudge'); void p.offsetWidth; p.classList.add('nudge'); p.querySelector('button').focus();
      return;
    }
    stand = R.laden(S.store, S.player); zeigtBis = R.naechste(stand);
    zeigen();
    if (!stand.szenen.includes(0)) await szenen(0);
  }
  function kachel() {
    const t = $('#reiseStand'); if (!t) return;
    const s = S.player && R.laden(S.store, S.player), n = s ? R.geschafft(s) : 0;
    $('#reisePfoten').innerHTML = Array.from({ length: N }, (_, i) => `<svg viewBox="0 0 24 24"${i < n ? ' class="an"' : ''}><ellipse cx="12" cy="16.5" rx="6.5" ry="5.5"/><circle cx="4" cy="9.5" r="2.7"/><circle cx="9" cy="5" r="2.9"/><circle cx="15" cy="5" r="2.9"/><circle cx="20" cy="9.5" r="2.7"/></svg>`).join('');
    if (!s) { t.textContent = 'Los geht’s!'; return; }
    t.textContent = n >= N ? `Grinch gefangen! ${R.alleSterne(s)} von ${STERNE} Sternen` : n ? `Weiter mit Station ${n + 1} von ${N}` : 'Die Reise beginnt!';
  }
  document.addEventListener('spielecke:start', kachel); kachel();
  $('#reiseLos').addEventListener('click', oeffnen);
  $('#rzurueck').addEventListener('click', () => { zu(); sec.hidden = true; wrap.classList.remove('weit'); $('#home').hidden = false; window.scrollTo(0, 0); S.renderHome(); musik('start'); $('#reiseLos').focus(); });
  let rt = 0;
  // Am Handy meldet schon die ein- und ausfahrende Adressleiste „resize“. Neu gezeichnet wird nur beim Drehen, nie mitten im Lauf der Figur
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (!sec.hidden && !geht && fassung() !== plan) { karte(); hin(zeigtBis); grinch(); } }, 150); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !film.hidden) { filmSchliessen(); return; } if (e.key === 'Escape' && Baum.offen) { Baum.schliessen(); return; } if (e.key === 'Escape' && !over.hidden && box.className === 'frame ' && !sec.hidden) zu(); });
})();
