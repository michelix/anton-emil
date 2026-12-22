/* Iglu-Kalender: Anzeige. Regeln in logik.js, Texte in tage.js.
   kalender.html?vorschau zeigt einen Regler zum Ausprobieren aller Tage und speichert getrennt vom echten Stand. */
(function () {
  'use strict';
  const K = window.Kalender, TAGE = window.KalenderTage, $ = s => document.querySelector(s);
  const store = (() => { try { localStorage.getItem('x'); return localStorage; } catch (_) { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = v; } }; } })();
  const probe = new URLSearchParams(location.search).has('vorschau'), KEY = probe ? 'kalender:vorschau' : 'kalender:iglu';
  const ruhig = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let heute = probe ? 22 : K.tagNr(new Date()), stand = K.laden(store, KEY), tag = K.start(heute);
  const NAME = { anton: 'Anton', emil: 'Emil' };
  const ART = { aufgabe: 'Flockes Aufgabe', witz: 'Flockes Witz', quiz: 'Flockes Quiz', wissen: 'Flocke weiß was', packen: 'Rucksack-Tag', grinch: 'Post vom Grinch', zusammen: 'Für euch beide' };
  const lang = i => K.datum(i).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
  const el = (t, cls, text) => { const e = document.createElement(t); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const bild = src => { const i = el('img'); i.src = src; i.alt = ''; return i; };
  const gesichter = (i, cls) => { const s = el('span', cls), w = K.wer(i); (w === 'beide' ? ['anton', 'emil'] : [w]).forEach(n => s.append(bild(`img/${n}-gesicht.jpg`))); return s; };

  /* ---------- Töne ---------- */
  let ac = null;
  function ton(noten, abstand = .09, laut = .12) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      noten.forEach((m, k) => { const t = ac.currentTime + k * abstand, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = 440 * 2 ** ((m - 69) / 12); o.connect(g); g.connect(ac.destination); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(laut, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .45); o.start(t); o.stop(t + .5); });
    } catch (_) { /* ohne Ton geht es auch */ }
  }

  /* ---------- Musik: läuft ab dem ersten Tippen, der Knopf merkt sich „aus“ ---------- */
  const STUECKE = { kalender: ['musik/kalender-teddy-bear-waltz.mp3', .35], finale: ['musik/kalender-finale-dreamy-flashback.mp3', .5] };
  const bgm = new Audio(STUECKE.kalender[0]), mk = $('#musik'); bgm.loop = true; bgm.volume = STUECKE.kalender[1];
  let an = store.getItem('kalender:musik') !== 'aus', frei = false, stueck = 'kalender';
  function spielen() { mk.setAttribute('aria-pressed', String(an)); if (an && frei && !document.hidden) bgm.play().catch(() => {}); else bgm.pause(); }
  function musik(name) { if (name !== stueck) { stueck = name; bgm.src = STUECKE[name][0]; bgm.volume = STUECKE[name][1]; } spielen(); }
  mk.addEventListener('click', () => { an = !an; frei = true; try { store.setItem('kalender:musik', an ? 'an' : 'aus'); } catch (_) { /* dann eben nur für jetzt */ } spielen(); });
  document.addEventListener('click', e => { if (frei || e.target.closest('a')) return; frei = true; if (e.target.closest('#musik') && an) e.stopPropagation(); spielen(); }, true);
  document.addEventListener('visibilitychange', spielen);
  spielen();

  /* ---------- Iglu: jeder Stein ist ein eigenes Vieleck ---------- */
  const W = 640, H = 380;
  const breit = y => W / 2 * Math.pow(Math.max(0, 1 - Math.pow(y / (H * 1.04), 2.3)), .5);
  const punkt = (t, y) => [W / 2 + t * breit(y), H - y + 16 - (1 - t * t) * (12 + 26 * Math.pow(y / H, 3))];
  // Fläche hinter den Steinen, damit zwischen ihnen kein Schnee durchscheint
  function kuppel() {
    const p = []; for (let i = 0; i <= 30; i++) p.push(punkt(-1, 2 + (H - 4) * i / 30));
    for (let i = 0; i <= 10; i++) p.push(punkt(-1 + i / 5, H - 2));
    for (let i = 30; i >= 0; i--) p.push(punkt(1, 2 + (H - 4) * i / 30));
    for (let i = 10; i >= 0; i--) p.push(punkt(-1 + i / 5, 2));
    return p.map(q => q.map(v => v.toFixed(1)).join()).join(' ');
  }
  function steinFormen() {
    const hh = H / K.REIHEN.length, formen = [];
    K.REIHEN.forEach((n, r) => {
      const ya = r * hh + 1.5, yb = (r + 1) * hh - 1.5, felder = [];
      if (r < 3) {                                   // links und rechts der Tür
        const g = (r < 2 ? 78 : 56) / breit(r * hh + hh / 2), h = n / 2;
        for (let i = 0; i < h; i++) felder.push([-1 + (1 - g) * i / h, -1 + (1 - g) * (i + 1) / h]);
        for (let i = 0; i < h; i++) felder.push([g + (1 - g) * i / h, g + (1 - g) * (i + 1) / h]);
      } else for (let i = 0; i < n; i++) felder.push([-1 + 2 * i / n, -1 + 2 * (i + 1) / n]);
      felder.forEach(([a, b]) => {
        const p = []; a += .006; b -= .006;
        for (let i = 0; i <= 5; i++) p.push(punkt(a + (b - a) * i / 5, ya));
        for (let i = 0; i <= 5; i++) p.push(punkt(b + (a - b) * i / 5, yb));
        formen.push(p.map(q => q.map(v => v.toFixed(1)).join()).join(' '));
      });
    });
    return formen;
  }
  const FARBE = ['#eaf5ff', '#dcecfc', '#cfe3f8'], x = W / 2;
  $('#bau').innerHTML = `<svg viewBox="-20 -30 ${W + 40} ${H + 50}" role="img" aria-label="Iglu"><defs><radialGradient id="tl" cy=".9"><stop stop-color="#ffd27a"/><stop offset=".7" stop-color="#ff9d3b"/><stop offset="1" stop-color="#b9561a"/></radialGradient><clipPath id="tc"><path d="M${x - 58} ${H + 8}V${H - 58}A58 58 0 0 1 ${x + 58} ${H - 58}V${H + 8}z"/></clipPath></defs>
    <polygon class="kuppel" points="${kuppel()}"/><g id="steine">${steinFormen().map((p, k) => `<polygon class="stein leer" points="${p}" data-k="${k}"/>`).join('')}</g>
    <path d="M${x - 74} ${H + 8}V${H - 60}A74 74 0 0 1 ${x + 74} ${H - 60}V${H + 8}z" fill="#0b2142" stroke="#8fb6dd" stroke-width="7"/><path class="tuerlicht" d="M${x - 58} ${H + 8}V${H - 58}A58 58 0 0 1 ${x + 58} ${H - 58}V${H + 8}z" fill="url(#tl)"/>
    <g class="gucker" clip-path="url(#tc)"><image href="img/iglu-innen.jpg" x="${x - 95}" y="${H - 132}" width="176" height="158"/></g></svg>`;
  $('#sterne').innerHTML = Array.from({ length: 90 }, (_, i) => `<circle cx="${(i * .618 % 1) * 1000 | 0}" cy="${(i * .377 % 1) * 380 | 0}" r="${1 + i % 3 * .6}"/>`).join('');
  const fertig = () => stand.includes(K.ZIEL);
  function iglu(neu = -1) {
    const n = K.steine(stand);
    document.querySelectorAll('.stein').forEach((s, k) => {
      const da = k < n;
      s.setAttribute('class', 'stein ' + (da ? 'da' : 'leer') + (k === n && heute >= 0 ? ' naechster' : '') + (da && k >= neu && neu >= 0 ? ' neu' : ''));
      s.style.fill = da && !fertig() ? FARBE[k * 7 % 3] : ''; s.style.animationDelay = da && neu >= 0 ? Math.min(1.6, (k - neu) * .06) + 's' : '';
    });
    $('#szene').classList.toggle('fertig', fertig()); $('#wechsel').hidden = !fertig();
    const r = K.ZIEL - heute;
    $('#noch').innerHTML = r > 1 ? `Noch <b>${r}</b> Tage bis zur Iglu-Nacht` : r === 1 ? '<b>Morgen</b> ist die Iglu-Nacht!' : r === 0 ? '<b>Heute</b> ist die Iglu-Nacht!' : 'Das war <b>eure</b> Iglu-Nacht!';
  }
  function sag(t) { $('#blase').textContent = t; }

  /* ---------- Finale: Das Licht geht an, dann fährt die Kamera durch die Tür ins Iglu ---------- */
  const szene = $('#szene'), titel = [$('.kopf h1').textContent, $('.kopf p').textContent];
  let fahrt = [];
  function drinnen(ja) {
    fahrt.forEach(clearTimeout); fahrt = []; szene.classList.remove('fahrt'); $('#bau').style.transform = '';
    szene.classList.toggle('drin', ja); $('#wechsel').textContent = ja ? 'Von außen ansehen' : 'Ins Iglu schauen';
    [$('.kopf h1').textContent, $('.kopf p').textContent] = ja ? ['Euer Iglu ist fertig!', heute === K.ZIEL ? 'Willkommen zu eurer Iglu-Nacht!' : 'Hier habt ihr geschlafen.'] : titel;
    if (ja) sag(heute === K.ZIEL ? 'Heute Nacht schlaft ihr hier!' : 'Das war eine tolle Nacht mit euch!'); else gruss();
  }
  function kamera() {
    const b = $('#bau'), t = $('.tuerlicht').getBoundingClientRect(), r = b.getBoundingClientRect(), z = szene.getBoundingClientRect(), cx = t.left + t.width / 2, cy = t.top + t.height / 2;
    b.style.transformOrigin = `${cx - r.left}px ${cy - r.top}px`; szene.classList.add('fahrt');
    b.style.transform = `translate(${z.left + z.width / 2 - cx}px,${z.top + z.height / 2 - cy}px) scale(${Math.max(z.width / t.width, z.height / t.height) * .9})`;
  }
  $('#wechsel').addEventListener('click', () => drinnen(!szene.classList.contains('drin')));
  function gruss() {
    const n = K.steine(stand);
    sag(fertig() ? 'Unser Iglu ist fertig! Kommt ihr rein?' : heute < 0 ? 'Ich hab schon mal alles aufgezeichnet!' : !n ? 'Hilfst du mir mit dem ersten Stein?' : n === K.STEINE ? 'Alle Steine sitzen! Jetzt fehlt nur noch das Licht.' : `Schon ${n} ${n === 1 ? 'Stein' : 'Steine'}! Hilfst du mir mit dem nächsten?`);
  }

  /* ---------- Kalender ---------- */
  function kalender() {
    const box = $('#tage'); box.replaceChildren();
    for (let i = (K.datum(0).getDay() + 6) % 7; i > 0; i--) box.append(el('span'));
    for (let i = 0; i <= K.ZIEL; i++) {
      const d = K.datum(i), offen = K.offen(i, heute), da = stand.includes(i), b = el('button'), n = el('span', 'n', String(d.getDate()));
      const img = i === K.ZIEL ? 'img/iglu.jpg' : i === 0 ? 'img/christkind.jpg' : d.getDay() === 0 ? 'img/geschenk.jpg' : null;
      b.type = 'button'; b.dataset.i = i; b.className = `tag ${da ? 'da' : offen ? 'offen' : 'zu'}${i === heute ? ' heute' : ''}${img ? ' bild' : ''}${i === K.ZIEL ? ' ziel' : ''}`;
      if (img) b.append(bild(img));
      if (i === 0 || d.getDate() === 1) n.append(el('small', '', ['Jan', 'Feb'][d.getMonth()] || 'Dez'));
      b.append(n); if (da) b.append(gesichter(i, 'f'));
      if (i === tag) b.setAttribute('aria-current', 'true');
      b.setAttribute('aria-label', `${lang(i)}: ${da ? 'erledigt' : offen ? 'offen' : 'noch verschlossen'}`);
      b.addEventListener('click', () => waehlen(i)); box.append(b);
    }
  }
  function waehlen(i) {
    if (!K.offen(i, heute)) {
      const n = i - heute; ton([52, 48], .12);
      sag(i === K.ZIEL ? 'Da ist unsere Iglu-Nacht! Ich kann es kaum erwarten.' : n === 1 ? 'Nicht schummeln! Das Türchen geht erst morgen auf.' : `Nicht schummeln! Das geht erst in ${n} Tagen auf.`);
      if (innerWidth <= 900) hin('#szene'); return;
    }
    tag = i; kalender(); karte(); ton([79, 84]); hin('#karte'); $('#karte').focus({ preventScroll: true });
  }
  const hin = s => { const r = $(s).getBoundingClientRect(); if (innerWidth <= 900 || r.top < 0) window.scrollTo({ top: Math.max(0, r.top + scrollY - 10), behavior: ruhig ? 'auto' : 'smooth' }); };

  /* ---------- Tageskarte ---------- */
  function karte() {
    const k = $('#karte'), i = tag, t = TAGE[i], da = stand.includes(i), kopf = el('div', 'kt'), wer = K.wer(i), rechts = el('div');
    k.replaceChildren();
    if (heute < 0) {
      kopf.append(el('div')); kopf.firstChild.append(el('p', 'dran', 'Noch ein bisschen Geduld!'), el('h2', '', 'Am 24. Dezember geht es los'));
      k.append(kopf, el('p', 'text', `Dann dürft ihr den ersten Stein setzen. Schaut ${heute === -1 ? 'morgen' : `in ${-heute} Tagen`} wieder vorbei!`)); return;
    }
    rechts.append(el('p', 'dran', da ? 'Geschafft!' : i === K.ZIEL ? 'Es geht los!' : wer === 'beide' ? 'Heute seid ihr beide dran!' : i === heute ? `Heute ist ${NAME[wer]} dran!` : `${NAME[wer]} war dran!`), el('h2', '', lang(i)));
    if (!da && wer === 'beide' && i !== heute) rechts.firstChild.textContent = 'Da wart ihr beide dran!';
    kopf.append(gesichter(i, 'wer'), rechts); k.append(kopf, el('p', 'art', ART[t.art]), el('p', 'text', t.text));
    const auf = el('p', 'auf', t.auf || ''); auf.setAttribute('aria-live', 'polite');
    const knopf = el('button', 'btn', i === K.ZIEL ? 'Licht anzünden!' : 'Stein aufs Iglu setzen'); knopf.type = 'button'; knopf.addEventListener('click', setzen);
    const ende = () => { if (t.auf) k.append(auf); k.append(da ? el('p', 'sitzt', i === K.ZIEL ? 'Das Licht brennt!' : 'Der Stein sitzt schon auf dem Iglu.') : knopf); };
    if (da || !t.auf) { ende(); return; }
    if (t.art === 'witz') { const b = el('button', 'btn weich', 'Und? Was ist die Antwort?'); b.type = 'button'; b.addEventListener('click', () => { b.remove(); ende(); ton([72, 76, 79], .07); knopf.focus({ preventScroll: true }); }); k.append(b); return; }
    const w = el('div', 'wahl');
    t.wahl.forEach((a, n) => { const b = el('button', '', a); b.type = 'button'; b.addEventListener('click', () => {
      if (n !== t.richtig) { b.className = 'nein'; b.disabled = true; ton([55, 52], .12); sag('Fast! Probier noch eine andere Antwort.'); return; }
      b.className = 'ja'; w.querySelectorAll('button').forEach(o => { o.disabled = true; }); ton([76, 81, 88], .07); sag('Richtig! Du bist ein echter Iglu-Profi.'); ende(); knopf.focus({ preventScroll: true });
    }); w.append(b); });
    k.append(w);
  }
  function setzen() {
    const vorher = K.steine(stand); stand = K.setzen(stand, tag, heute); K.sichern(store, KEY, stand);
    const f = $('#flocke'); if (tag !== K.ZIEL && szene.classList.contains('drin')) drinnen(false); iglu(vorher); kalender(); karte(); hin('#szene');
    f.classList.remove('hopp'); void f.offsetWidth; f.classList.add('hopp');
    if (tag === K.ZIEL) { finale(); return; }
    ton([60], 0, .001); setTimeout(() => ton([48, 72, 76, 79], .07), ruhig ? 0 : 620);
    const w = K.wer(tag), n = K.steine(stand);
    sag(n === K.STEINE ? 'Der letzte Stein! Morgen zünden wir das Licht an.' : `${w === 'beide' ? 'Super, ihr zwei' : 'Super, ' + NAME[w]}! Das ist Stein Nummer ${n}.`);
    funkeln(12);
  }
  function finale() {
    drinnen(false); sag('Unser Iglu ist fertig! Kommt, wir schauen rein!'); funkeln(46);
    if (!ruhig) fahrt.push(setTimeout(kamera, 3400));
    fahrt.push(setTimeout(() => { szene.classList.add('drin'); fahrt.push(setTimeout(() => { drinnen(true); funkeln(24); }, ruhig ? 0 : 900)); }, ruhig ? 3000 : 5500));
    musik('finale'); ton([72, 76, 79, 84, 88, 91], .1);
  }
  function funkeln(n) {
    if (ruhig) return;
    const s = $('#szene'), r = $('#bau').getBoundingClientRect(), o = s.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const e = el('span', 'stern', '★'), a = i / n * Math.PI * 2, w = 90 + i * 53 % 200; e.style.cssText = `left:${r.left - o.left + r.width / 2}px;top:${r.top - o.top + r.height * .45}px;font-size:${14 + i * 7 % 20}px`; s.append(e);
      e.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: `translate(${Math.cos(a) * w}px,${Math.sin(a) * w}px) scale(1.1) rotate(160deg)`, opacity: 0 }], { duration: 1300, delay: 650 + i % 5 * 90, easing: 'ease-out', fill: 'backwards' }).onfinish = () => e.remove();
    }
  }
  function alles() { iglu(); kalender(); karte(); drinnen(fertig()); }

  if (probe) {
    const r = $('#probeRegler'); $('#probe').hidden = false; r.value = heute;
    const zeig = () => { heute = +r.value; tag = K.start(heute); $('#probeTag').textContent = `Heute wäre der ${lang(heute)}`; alles(); };
    r.addEventListener('input', zeig);
    $('#probeFuellen').addEventListener('click', () => { stand = Array.from({ length: Math.max(0, Math.min(heute, K.STEINE)) }, (_, i) => i); K.sichern(store, KEY, stand); zeig(); });
    $('#probeLeer').addEventListener('click', () => { stand = []; K.sichern(store, KEY, stand); zeig(); });
    zeig();
  } else {
    alles();
    // Bleibt die Seite über Nacht offen, öffnet sich morgens der neue Tag
    document.addEventListener('visibilitychange', () => { const h = K.tagNr(new Date()); if (!document.hidden && h !== heute) { heute = h; tag = K.start(h); alles(); } });
  }
})();
