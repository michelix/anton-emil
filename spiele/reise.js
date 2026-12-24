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
  const satz = t => t.replace('{name}', S.NAMES[S.player]);

  /* ---------- Karte zeichnen ----------
     Zwei Fassungen: quer (Computer) und hoch (Handy, man klettert nach oben) */
  const QUER = { w: 1600, h: 900, start: [120, 700], r: 46, ziel: 82,
    orte: [[250, 775], [400, 695], [555, 770], [705, 700], [860, 645], [700, 565], [545, 530], [760, 435], [940, 500], [1110, 575], [1265, 460], [1330, 262]],
    kapitel: [[60, 838], [200, 400], [700, 262]],
    tannen: [[70, 590, .8], [170, 565, 1], [285, 600, .8], [420, 600, .9], [540, 655, .9], [960, 700, 1.2], [1090, 740, 1.4], [1220, 690, 1], [1370, 640, .9], [1465, 700, 1.4], [1560, 640, 1], [930, 850, 1.3], [1330, 830, 1.4], [500, 860, 1.1], [1530, 880, 1.2]] };
  const HOCH = { w: 800, h: 1500, start: [130, 1285], r: 64, ziel: 104,
    orte: [[310, 1340], [540, 1300], [660, 1150], [450, 1130], [220, 1090], [130, 930], [330, 860], [540, 900], [680, 770], [500, 690], [610, 530], [400, 350]],
    kapitel: [[50, 1425], [300, 1000], [40, 560]],
    tannen: [[60, 1200, 1.1], [190, 1180, .9], [420, 1240, .9], [720, 1000, 1.2], [610, 930, 1], [740, 1290, 1.3], [430, 890, 1], [70, 800, 1.2], [170, 720, .9], [740, 830, 1.1], [720, 1440, 1.4], [450, 1470, 1.1]] };
  const tanne = ([x, y, k]) => {
    const t = [0, 1, 2].map(i => `<path d="M0 ${-150 + i * 34}L${34 + i * 13} ${-78 + i * 36}Q0 ${-66 + i * 36} ${-34 - i * 13} ${-78 + i * 36}z" fill="#1f5a3c" stroke="#123a27" stroke-width="3"/><path d="M0 ${-150 + i * 34}L${17 + i * 6} ${-114 + i * 35}Q4 ${-122 + i * 35} 0 ${-108 + i * 35}Q-6 ${-122 + i * 35} ${-17 - i * 6} ${-114 + i * 35}z" fill="#fff"/>`).join('');
    return `<g transform="translate(${x} ${y}) scale(${k * .72})"><path d="M-8-14h16V14h-16z" fill="#6e4422"/>${t}</g>`;
  };
  const pfote = (x, y, a, k) => `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a.toFixed(0)}) scale(${k})"><ellipse cy="8" rx="14" ry="12"/><ellipse cx="-17" cy="-7" rx="6" ry="8"/><ellipse cx="-7" cy="-18" rx="6" ry="8"/><ellipse cx="7" cy="-18" rx="6" ry="8"/><ellipse cx="17" cy="-7" rx="6" ry="8"/></g>`;
  function spuren(m, bis) {
    const p = [m.start, ...m.orte], k = m === HOCH ? .5 : .38, abstand = m === HOCH ? 42 : 32;
    return p.slice(0, -1).map(([a, b], i) => {
      const [c, d] = p[i + 1], n = Math.floor(Math.hypot(c - a, d - b) / abstand), w = Math.atan2(d - b, c - a) + Math.PI / 2;
      let s = '';
      for (let j = 1; j < n; j++) { const q = j / n, v = j % 2 ? 7 : -7; s += pfote(a + (c - a) * q + v * Math.cos(w), b + (d - b) * q + v * Math.sin(w), w * 180 / Math.PI, k); }
      return `<g class="spur${i < bis ? ' da' : ''}">${s}</g>`;
    }).join('');
  }
  function landschaft(m) {
    const { w, h } = m, hoch = m === HOCH; let sterne = '';
    for (let i = 0; i < 90; i++) sterne += `<circle cx="${(i * .618 % 1) * w | 0}" cy="${(i * .377 % 1) * h * (hoch ? .3 : .42) | 0}" r="${1.4 + i % 3}"/>`;
    const berge = hoch
      ? `<path d="M0 620L140 430 250 540 330 470 430 600V${h}H0z" fill="#7ea6dc"/><path d="M90 760L400 205 520 340 590 290 800 560V${h}H90z" fill="#a9c8ec"/><path d="M400 205L520 340 480 372 430 330 380 400 345 345 305 375z" fill="#fff"/><path d="M400 205L450 420 420 760H800V560L590 290 520 340z" fill="#7fa8dc" opacity=".45"/>
         <path d="M0 800Q220 700 420 770T800 720V${h}H0z" fill="#d3e6f7"/><path d="M0 1090Q250 1000 480 1080T800 1030V${h}H0z" fill="#e3f0fb"/><path d="M0 1300Q260 1210 520 1290T800 1250V${h}H0z" fill="#f4f9fe"/>`
      : `<path d="M0 430L170 250 330 400 500 270 690 430 850 350 1010 430 1200 330 1600 460V${h}H0z" fill="#7ea6dc"/><path d="M820 640L1070 370 1140 410 1330 130 1430 250 1490 210 1600 360V760H820z" fill="#a9c8ec"/><path d="M1330 130L1430 250 1380 285 1335 245 1285 310 1255 245zM1070 370L1140 410 1100 455 1062 428 1018 432z" fill="#fff"/><path d="M1330 130L1370 340 1330 650H1600V360L1490 210 1430 250z" fill="#7fa8dc" opacity=".45"/>
         <path d="M0 570Q230 480 500 560T950 530T1600 450V${h}H0z" fill="#e3f0fb"/><path d="M0 730Q320 630 670 715T1600 660V${h}H0z" fill="#f4f9fe"/>`;
    return `<defs><linearGradient id="rhimmel" x2="0" y2="1"><stop stop-color="#14306f"/><stop offset="${hoch ? .35 : .55}" stop-color="#4d86cf"/><stop offset="${hoch ? .5 : 1}" stop-color="#cfe6f7"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#rhimmel)"/><g fill="#fff" opacity=".85">${sterne}</g>${berge}${m.tannen.map(tanne).join('')}`;
  }
  const fassung = () => (innerWidth < 720 && innerHeight > innerWidth ? HOCH : QUER);
  let plan = QUER, figur = null, zeigtBis = 1;     // zeigtBis = Station, an der die Figur steht
  let geht = false;                                // Figur ist gerade unterwegs
  const pct = (m, x, y) => `left:${x / m.w * 100}%;top:${y / m.h * 100}%`;
  function karte() {
    const m = plan = fassung();
    const fertig = R.geschafft(stand), jetzt = zeigtBis;
    map.className = 'rmap frame ' + (m === HOCH ? 'hoch' : 'quer');
    map.style.aspectRatio = `${m.w}/${m.h}`;
    map.innerHTML = `<svg viewBox="0 0 ${m.w} ${m.h}" aria-hidden="true">${landschaft(m)}<g fill="#56a82e" stroke="#1f5a2c" stroke-width="3">${spuren(m, jetzt)}</g></svg>`;
    const haus = el('img', 'rhaus'); haus.src = 'img/reise/klau.jpg'; haus.alt = ''; haus.style.cssText = pct(m, ...m.start); map.append(haus);
    m.kapitel.forEach(([x, y], i) => { const k = el('span', 'rkap', `Kapitel ${i + 1}: ${R.KAPITEL[i]}`); k.style.cssText = pct(m, x, y); map.append(k); });
    R.STATIONEN.forEach((st, i) => {
      const nr = i + 1, e = nr <= fertig && stand.st[nr], offen = R.offen(stand, nr) && nr <= Math.max(jetzt, fertig), r = nr === N ? m.ziel : m.r;
      const b = el('button', 'rort' + (e ? ' da' : offen ? ' jetzt' : ' zu')); b.type = 'button'; b.disabled = !offen; b.dataset.nr = nr;
      b.style.cssText = `${pct(m, ...m.orte[i])};width:${2 * r / m.w * 100}%`;
      b.setAttribute('aria-label', `Station ${nr}: ${st.titel}` + (e ? `, ${e.s} von 3 Sternen` : offen ? '' : ', noch verschlossen'));
      const img = el('img'); img.src = BILD[st.spiel]; img.alt = ''; b.append(img, el('span', 'rnr', String(nr)));
      if (e) { const s = el('span', 'rst'); s.setAttribute('aria-hidden', 'true'); for (let k = 0; k < 3; k++) s.append(el('i', k < e.s ? '' : 'aus', '★')); b.append(s); }
      b.addEventListener('click', () => vorStation(nr));
      map.append(b);
    });
    figur = el('img', 'rich'); figur.src = FACE[S.player]; figur.alt = S.NAMES[S.player]; stelle(jetzt); map.append(figur);
    $('#rfilmLos').hidden = fertig < N || !filmFrei();
    $('#rname').textContent = `${S.NAMES[S.player]}s Reise`;
    $('#rgesch').textContent = `${fertig} von ${N}`; $('#rstern').textContent = `${R.alleSterne(stand)} von ${STERNE}`; $('#rpkt').textContent = R.allePunkte(stand).toLocaleString('de-DE');
  }
  function stelle(nr) {
    const [x, y] = plan.orte[nr - 1], r = nr === N ? plan.ziel : plan.r;
    figur.style.left = (x + r * 1.05) / plan.w * 100 + '%'; figur.style.top = (y + r * .55) / plan.h * 100 + '%';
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
  const bild = (src, cls) => { const i = el('img', cls); i.src = src; i.alt = ''; return i; };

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
      const d = danach; danach = null; if (d) zeigtBis = d.nr;      // erst an der alten Station stehen, dann loslaufen
      zu(); zeigen(); if (d) weiter(d.nr, d.neu);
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
    if (nr === N) { sieg(); return; }
    if (sec.hidden) return;
    await wait(350);
    if (sec.hidden) return;
    const g = map.querySelectorAll('.spur')[nr]; if (g) g.classList.add('da');
    geht = true; hin(nr + 1, true); await gerollt();   // erst rollen, dann laufen, sonst sieht man den Weg nicht
    if (sec.hidden) { geht = false; return; }
    stelle(nr + 1); figur.classList.add('geht');
    [72, 74, 76, 79].forEach((m, i) => S.tone(m, i * .22, .2, .08, 'triangle'));
    await wait(1150);
    geht = false;
    if (sec.hidden) return;
    zeigtBis = nr + 1; karte();
    const b = map.querySelector(`[data-nr="${nr + 1}"]`); if (b) b.focus({ preventScroll: true });
  }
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
  let filmZu = null;
  function abspielen() {
    $('#rfilmFehler').hidden = true; filmEnde.hidden = true;
    const p = video.play(); if (p) p.catch(() => {});      // startet er nicht von selbst, bleibt der Startknopf des Videos
  }
  function filmZeigen(danach) {
    filmZu = danach; film.hidden = false; document.documentElement.classList.add('kino');
    if (window.Musik) Musik.still(true);
    if (!video.getAttribute('src')) video.src = 'film/das-gestohlene-geschenk.mp4'; else video.currentTime = 0;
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
  function filmKarte() {                           // großes Vorschaubild mit Startknopf, oder der Hinweis aufs Zahlenschloss
    if (!filmFrei()) {
      const p = el('p', 'rfilmzu', 'Hier wartet noch eine große Überraschung! Knackt zuerst das Zahlenschloss und wischt das Eis frei. '), a = el('a', '', 'Zum Zahlenschloss');
      a.href = 'index.html'; p.append(a); return p;
    }
    const b = el('button', 'rfilmkarte'); b.type = 'button'; b.setAttribute('aria-label', 'Film ab! Das gestohlene Geschenk');
    b.append(bild('film/vorschau.jpg'), el('span', '', 'Film ab!'));
    b.addEventListener('click', () => filmZeigen(() => b.focus({ preventScroll: true })));
    return b;
  }
  function sieg() {
    const h = el('h2', '', `${S.NAMES[S.player]}, du hast den Grinch gefangen!`); h.id = 'rdlgH';
    const gaben = el('div', 'rgaben'); gaben.setAttribute('aria-hidden', 'true'); for (let i = 0; i < N; i++) { const g = bild('img/geschenk.jpg'); g.style.animationDelay = i * .12 + 's'; gaben.append(g); }
    const n = R.alleSterne(stand);
    fenster('rsieg', bild('img/reise/fang.jpg', 'rbild'), h, el('p', 'rfast', filmFrei() ? 'Und hier ist deine große Belohnung!' : 'Das hast du toll gemacht!'), filmKarte(), gaben, el('p', 'big', `${n} von ${STERNE} Sternen`), el('p', '', `${R.allePunkte(stand).toLocaleString('de-DE')} Punkte`),
      el('p', '', n < STERNE ? 'Holst du dir auch noch die restlichen Sterne?' : 'Alle Sterne! Besser geht es nicht!'),
      reihe(button('Zur Karte', false, () => { zu(); musik('karte'); })));
    funkeln(box);
  }
  function zeigen() {
    $('#home').hidden = true; sec.hidden = false; wrap.classList.add('weit');
    karte(); hin(zeigtBis); musik('karte');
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
  $('#rzurueck').addEventListener('click', () => { zu(); sec.hidden = true; wrap.classList.remove('weit'); $('#home').hidden = false; S.renderHome(); musik('start'); $('#reiseLos').focus(); });
  $('#rnochmal').addEventListener('click', async () => { for (const n of Object.keys(R.SZENEN).map(Number)) if (stand.szenen.includes(n)) await szenen(n); });
  $('#rfilmLos').addEventListener('click', () => filmZeigen(() => $('#rfilmLos').focus()));
  let rt = 0;
  // Am Handy meldet schon die ein- und ausfahrende Adressleiste „resize“. Neu gezeichnet wird nur beim Drehen, nie mitten im Lauf der Figur
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (!sec.hidden && !geht && fassung() !== plan) { karte(); hin(zeigtBis); } }, 150); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !film.hidden) { filmSchliessen(); return; } if (e.key === 'Escape' && !over.hidden && box.className === 'frame ' && !sec.hidden) zu(); });
})();
