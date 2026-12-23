/* Flockes Spielecke: Oberfläche, Zeichnen, Eingaben, Töne. Logik steckt in core/schneeball/iglu/memory.js */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const store = Core.safeStore(window);
  const PLAYER_KEY = 'spiele:spieler';
  const NAMES = { anton: 'Anton', emil: 'Emil' };
  const MODE = { schneeball: 'high', 'schneeball-runden': 'high', 'iglu-runden': 'high', memory: 'low', 'memory-level': 'high' };
  const REC = { memory: 'memory-level', schneeball: 'schneeball-runden', iglu: 'iglu-runden' };   // Duell gegen den Grinch zählt die erreichte Runde, 6 = alle geschafft (alte Punkte nur noch im 2D-Ersatz); Memory mit Levels speichert das höchste Level; alte Zug-Rekorde bleiben unberührt; Iglu zählt geschaffte Runden, alte Bestzeiten bleiben ungenutzt
  const TITLES = { schneeball: 'Schneeballschlacht', iglu: 'Iglu-Baustelle', memory: 'Pack-Memory', rubbel: 'Eis-Detektive' };
  const INTRO = {
    schneeball: ['img/grinch.jpg', 'Triff den Grinch! Aber pass auf: Flocke nicht treffen!'],
    iglu: ['img/iglu.jpg', 'Fülle ganze Reihen mit Schneebrocken! Jede volle Reihe wird ein Ring am Iglu.'],
    memory: ['img/memory-kachel.jpg', 'Was kommt in den Rucksack? Finde die Paare! Jedes Level hat mehr Karten. Merk dir gut, wo was liegt!'],
    rubbel: ['img/rubbel/kachel.jpg', 'Der Grinch hat Geschenke unter dem Eis versteckt! Goldene Sterne führen hin. Rubble sie frei, bevor deine Hände kalt werden!']
  };
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touchOnly = window.matchMedia && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;   // Handy: keine Tastatur-Hinweise
  const fmt = {
    schneeball: v => `${v} ${v === 1 ? 'Punkt' : 'Punkte'}`,
    memory: v => `${v} ${v === 1 ? 'Zug' : 'Züge'}`
  };
  fmt['schneeball-runden'] = v => (v > 5 ? 'Alle 5 Runden geschafft' : `Runde ${v}`);
  fmt['iglu-runden'] = v => (v >= 5 ? 'Alle 5 Iglus gebaut' : `${v} ${v === 1 ? 'Runde' : 'Runden'} geschafft`);
  fmt['memory-level'] = v => `Level ${v}`;

  let player = store.getItem(PLAYER_KEY);
  if (!NAMES[player]) player = null;
  let current = null;      // aktives Spiel
  let running = false;     // Spiel läuft (nicht Intro/Ende)
  let paused = false;
  let raf = 0, last = 0;
  let timers = [];
  let mode3d = false;      // Schneeballschlacht läuft in 3D (spiele/schnee3d.js)
  let versus = false;      // Schneeballschlacht: Anton gegen Emil statt gegen den Grinch
  let quest = null;        // Station der Reise: { nr, runde, titel, fertig(ergebnis), zurueck() }, sonst null (spiele/reise.js)
  let session = 0;         // zählt Starts, damit verspätete Rückrufe nichts mehr anrichten
  const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };

  /* ---------- Töne (erst nach dem ersten Tippen) ---------- */
  const MUTE_KEY = 'spiele:stumm';   // Stumm-Knopf der 3D-Schneeballschlacht, gilt für alle Töne
  const muted = () => { try { return store.getItem(MUTE_KEY) === '1'; } catch (_) { return false; } };
  let ac = null;
  function audio() {
    if (ac) return ac;
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    try { ac = new C(); } catch (_) { ac = null; }
    return ac;
  }
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function tone(m, delay = 0, dur = .35, vol = .15, type = 'sine') {
    if (!ac || muted()) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = hz(m); o.connect(g); g.connect(ac.destination);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.start(t); o.stop(t + dur + .05);
  }
  const chime = (seq, gap = .08, vol = .15, type) => seq.forEach((m, i) => tone(m, i * gap, .45, vol, type));
  document.addEventListener('pointerdown', () => { if (audio() && ac.state === 'suspended') ac.resume(); }, { capture: true });
  document.addEventListener('keydown', () => { if (audio() && ac.state === 'suspended') ac.resume(); }, { capture: true });

  /* ---------- Startseite ---------- */
  const bubble = $('#bubble');
  function say(text) {
    bubble.textContent = text;
    bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
  }
  // Nur die Reise öffnet die Spiele, alte Rekorde nicht. Ohne gewählten Spieler ist alles zu
  const gesperrt = g => !player || !Reise.frei(Reise.laden(store, player), g);
  function renderHome() {
    document.dispatchEvent(new Event('spielecke:start'));   // die Reise-Kachel zieht nach
    document.querySelectorAll('[data-player]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.player === player)));
    document.querySelectorAll('[data-game]').forEach(t => {
      const g = t.dataset.game, rec = t.querySelector('.rec');
      const zu = gesperrt(g); t.classList.toggle('zu', zu);
      if (zu) { rec.textContent = `Öffnet nach Station ${Reise.oeffnetNach(g)}`; return; }
      const best = Core.getBest(store, REC[g] || g, player), pkt = Core.getBest(store, g + '-punkte', player);
      rec.textContent = pkt !== null ? `Rekord: ${pkt.toLocaleString('de-DE')} Punkte` : best === null ? 'Noch kein Rekord' : `Rekord: ${fmt[REC[g] || g](best)}`;
    });
  }
  document.querySelectorAll('[data-player]').forEach(b => b.addEventListener('click', () => {
    player = b.dataset.player;
    try { store.setItem(PLAYER_KEY, player); } catch (_) {}
    say(`Hallo ${NAMES[player]}! Was spielen wir?`);
    chime([79, 84]);
    renderHome();
  }));
  document.querySelectorAll('[data-game]').forEach(t => t.addEventListener('click', () => {
    if (!player) {
      say('Sag mir zuerst, wer spielt!');
      const p = $('#players'); p.classList.remove('nudge'); void p.offsetWidth; p.classList.add('nudge');
      p.querySelector('button').focus();
      return;
    }
    if (gesperrt(t.dataset.game)) {
      say(`Das öffnet sich auf der Reise, nach Station ${Reise.oeffnetNach(t.dataset.game)}!`);
      tone(52, 0, .2, .12, 'triangle');
      const r = $('#reiseLos'); r.classList.remove('nudge'); void r.offsetWidth; r.classList.add('nudge');
      r.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      return;
    }
    open(t.dataset.game);
  }));
  if (player) say(`Hallo ${NAMES[player]}! Was spielen wir?`);
  renderHome();

  /* ---------- Spielrahmen ---------- */
  const stat = $('#stat');
  // Der Zurück-Knopf nennt sein Ziel; auf schmalen Bildschirmen bleibt nur das Hauptwort stehen (.lang)
  function ziel(karte) {
    $('#backText').innerHTML = karte ? '<span class="lang">Zur </span>Karte' : '<span class="lang">Zu den </span>Spiele<span class="lang">n</span>';
    $('#back').setAttribute('aria-label', karte ? 'Zurück zur Karte' : 'Zurück zu den Spielen');
  }
  function open(game) {
    ziel(false);
    stop();
    if (window.Musik) Musik.spiele(game);
    current = game;
    $('#home').hidden = true; $('#play').hidden = false;
    $('#title').textContent = TITLES[game];
    stat.textContent = '';
    ['schneeball', 'schnee3d', 'iglu', 'memory', 'rubbel'].forEach(g => { $('#' + g).hidden = true; });
    $('#introImg').src = INTRO[game][0];
    const setIntro = () => {
      let intro = INTRO[game][1];
      $('#go').textContent = 'Los geht\'s!'; $('#goVersus').hidden = true;
      // 3D ist ein Duell mit Pfeil; ohne WebGL (2D-Rückfall) bleibt der alte Text
      if (game === 'schneeball' && window.Schnee3D && !window.Schnee3DFailed && Schnee3D.supported()) {
        intro = `Einmal tippen hält den Pfeil an, noch einmal tippen wirft. ${touchOnly ? '' : 'Am Computer geht auch die Leertaste. '}In jeder Runde steht etwas anderes im Weg. Gegen wen spielst du?` + (touchOnly && innerHeight > innerWidth ? ' (Tipp: Handy quer halten, dann ist alles größer.)' : '');
        $('#go').textContent = 'Gegen den Grinch'; $('#goVersus').hidden = false;
      }
      if (game === 'rubbel') { const b = bruder(); if (b) intro += ` ${b.wer} hat ${b.wert.toLocaleString('de-DE')} Punkte. Schaffst du mehr?`; }
      $('#introText').textContent = intro;
    };
    setIntro();
    // Modul lädt erst nach dem Intro fertig → Text nachziehen
    if (game === 'schneeball' && !window.Schnee3D && !window.Schnee3DFailed) {
      const upd = () => { document.removeEventListener('schnee3d:ready', upd); if (current === game && !$('#intro').hidden) setIntro(); };
      document.addEventListener('schnee3d:ready', upd);
    }
    $('#intro').hidden = false;
    window.scrollTo(0, 0);
    $('#go').focus();
  }
  // Eine Station der Reise: ohne Startbild gleich los, das Ergebnis geht an quest.fertig
  function playStation(q) {
    stop(); ziel(true);
    quest = q; current = q.spiel; versus = false;
    $('#home').hidden = true; $('#play').hidden = false;
    $('#title').textContent = q.titel; stat.textContent = '';
    ['schneeball', 'schnee3d', 'iglu', 'memory', 'rubbel'].forEach(g => { $('#' + g).hidden = true; });
    window.scrollTo(0, 0);
    start();
  }
  function questEnd(won, data) {
    running = false; cancelAnimationFrame(raf);
    if (mode3d && window.Schnee3D) Schnee3D.stop();
    quest.fertig(won, data);
  }
  function start() {
    $('#intro').hidden = true; $('#end').hidden = true;
    if (current === 'schneeball' && window.Schnee3D && Schnee3D.warmUp) Schnee3D.warmUp();   // iOS: Ton in der Berührung wecken
    $('#' + current).hidden = false;
    running = true; paused = false; session++;
    ({ schneeball: startSchnee, iglu: startIglu, memory: startMemory, rubbel: startRubbel })[current]();
  }
  function stop() {
    if (mode3d && window.Schnee3D) Schnee3D.stop();
    if (window.RubbelSpiel) RubbelSpiel.stop();
    mode3d = false; $('#schnee3d').hidden = true; $('#schnee3d').classList.remove('waiting');
    running = false; paused = false; session++;
    cancelAnimationFrame(raf); raf = 0;
    timers.forEach(clearTimeout); timers = [];
    release(); drag = null;
    document.querySelectorAll('.packen').forEach(p => p.remove());
    $('#pause').hidden = true; $('#end').hidden = true;
  }
  function home() {
    if (quest) { const q = quest; stop(); current = null; quest = null; $('#play').hidden = true; q.zurueck(); return; }
    const g = current;
    stop(); current = null;
    $('#play').hidden = true; $('#home').hidden = false;
    if (window.Musik) Musik.spiele('start');
    renderHome();
    const tile = document.querySelector(`[data-game="${g}"]`);
    if (tile) tile.focus();
  }
  function loop(step) {
    last = performance.now();
    const frame = now => {
      if (!running) return;
      const dt = paused ? 0 : Math.min(.05, (now - last) / 1000);
      last = now;
      step(dt);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }
  /* Freies Spiel: Punkte aller geschafften Runden. Nach jeder Runde gesichert, damit beim Aussteigen nichts verloren geht */
  let frei = null;
  function freiStart(game) { frei = quest ? null : { game, alt: Core.getBest(store, game + '-punkte', player), runden: [] }; }
  function freiSichern(treffer) {
    const zeilen = Reise.freiPunkte(frei.game, frei.runden, treffer), p = Reise.summe(zeilen);
    if (p) Core.saveScore(store, frei.game + '-punkte', player, p, 'high');
    return zeilen;
  }
  function freiRunde(d) { if (frei) { frei.runden.push(d); freiSichern(0); } }
  function freiEnde(titel, treffer = 0) {
    running = false; cancelAnimationFrame(raf);
    if (mode3d && window.Schnee3D) Schnee3D.stop();
    const zeilen = freiSichern(treffer);
    Belohnung.zaehlen({
      titel, zeilen, alt: frei.alt, mitSternen: false,
      erstes: () => { const p = document.createElement('p'); p.className = 'rfast'; p.textContent = zeilen.length ? 'Dein erster Punkterekord!' : 'Beim nächsten Mal klappt es!'; return p; },
      knoepfe: [['Nochmal', () => { stop(); start(); }], ['Andere Spiele', home]]
    });
  }
  const PRAISE = ['Super gemacht', 'Klasse', 'Wow, toll gespielt', 'Spitze'];
  function finish(game, value, scoreText, quiet, text = {}) {      // value null = kein Rekord (Anton gegen Emil)
    running = false; cancelAnimationFrame(raf);
    if (mode3d && window.Schnee3D) Schnee3D.stop();   // WebGL freigeben; das letzte Bild bleibt als Standbild
    const r = value === null ? { best: Core.getBest(store, game, player), isNew: false } : Core.saveScore(store, game, player, value, MODE[game]);
    const name = NAMES[player];
    let title = `${PRAISE[Math.floor(Math.random() * PRAISE.length)]}, ${name}!`;
    if (game === 'schneeball' && value === 0) title = `Gut gekämpft, ${name}!`;
    $('#endH').textContent = text.title || title;
    $('#endScore').textContent = scoreText;
    const rec = $('#endRec');
    rec.textContent = '';
    if (r.isNew) { const s = document.createElement('span'); s.className = 'new'; s.textContent = 'Neuer Rekord!'; rec.append(s); }
    else rec.textContent = text.note ? text.note : `Dein Rekord: ${fmt[game](r.best)}`;
    $('#end').hidden = false;
    if (!quiet) chime([72, 76, 79, 84, 88], .1, .16);
    $('#again').focus();
  }
  $('#go').addEventListener('click', () => { versus = false; start(); });
  $('#goVersus').addEventListener('click', () => { versus = true; start(); });
  $('#back').addEventListener('click', () => { Belohnung.zu(); home(); });   // geht auch, während ein Fenster offen ist
  $('#aufhoeren').addEventListener('click', home);
  $('#again').addEventListener('click', () => { stop(); start(); });
  $('#toHome').addEventListener('click', home);
  $('#resume').addEventListener('click', () => {
    paused = false; last = performance.now(); $('#pause').hidden = true;
    if (mode3d && window.Schnee3D) Schnee3D.pause(false);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && running && (current === 'schneeball' || current === 'iglu' || current === 'rubbel') && !paused) {
      paused = true; release(); drag = null;
      if (mode3d && window.Schnee3D) Schnee3D.pause(true);
      $('#pause').hidden = false;
      $('#resume').focus();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#pause').hidden) $('#resume').click();
  });

  /* ---------- Schneeballschlacht ---------- */
  const field = $('#field'), sayEl = $('#say'), timebar = $('#timebar');
  const holes = [];
  for (let i = 0; i < 9; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'hole'; b.setAttribute('aria-label', `Schneehaufen ${i + 1}`);
    b.innerHTML = '<span class="who"><img alt=""></span><span class="splash"><b></b></span>';
    field.append(b);
    const h = { el: b, img: b.querySelector('img'), splash: b.querySelector('.splash'), kind: null, life: 0, cool: 0, hit: false, label: `Schneehaufen ${i + 1}` };
    b.addEventListener('click', () => whack(h));
    holes.push(h);
  }
  const SRC = { grinch: 'img/grinch.jpg', flocke: 'img/flocke.jpg' };
  let sb = null;
  // 3D-Modul (ES-Modul) lädt nach ui.js; kurz darauf warten, sonst 2D
  // Fehler beim Ausführen des Moduls (nicht nur beim Laden): sofort 2D statt 6 s warten
  window.addEventListener('error', e => {
    if (window.Schnee3D || window.Schnee3DFailed || !/schnee3d|three/.test(String(e.filename || ''))) return;
    window.Schnee3DFailed = true;
    document.dispatchEvent(new Event('schnee3d:ready'));
  });
  function when3dReady(cb) {
    if (window.Schnee3D || window.Schnee3DFailed) { cb(); return; }
    const stage = $('#schnee3d');
    stage.hidden = false; stage.classList.add('waiting');   // „Gleich geht's los…“
    let done = false;
    const go = () => { if (done) return; done = true; document.removeEventListener('schnee3d:ready', go); cb(); };
    document.addEventListener('schnee3d:ready', go);
    later(go, 6000);
  }
  function endDuel(r) {
    if (quest) { questEnd(r.won, { herzen: r.hearts, wuerfe: r.throws }); return; }
    if (r.versus) {
      const a = r.stars.links, b = r.stars.rechts;
      finish('schneeball-runden', null, `${Math.max(a, b)} zu ${Math.min(a, b)} Runden`, true, { title: `${NAMES[r.winner]} gewinnt!`, note: 'Gleich noch eine Revanche?' });
    } else {
      Core.saveScore(store, REC.schneeball, player, r.won ? 6 : r.round, 'high');
      freiStart('schneeball'); frei.runden = r.runden;
      freiEnde(r.won ? 'Alle 5 Runden geschafft!' : `Gut gekämpft, ${NAMES[player]}!`, r.won ? 0 : r.treffer);
    }
  }
  function startSchnee() {
    const mine = session;
    $('#schneeball').hidden = true;
    when3dReady(() => {
      if (!running || current !== 'schneeball' || session !== mine) return;
      $('#schnee3d').classList.remove('waiting'); $('#schnee3d').hidden = true;
      const S = window.Schnee3D;
      if (S && S.supported()) {
        const stage = $('#schnee3d');
        stage.hidden = false; stat.textContent = '';
        const ok = S.start({
          container: stage, player, versus, reducedMotion: reduced, only: quest ? quest.runde : 0,
          onEnd: r => { if (session === mine && running) endDuel(r); },
          onFail: () => { if (session !== mine || !running) return; mode3d = false; stage.hidden = true; startSchnee2D(); }
        });
        if (ok) { mode3d = true; if (paused) S.pause(true); return; }   // Tab wurde schon beim Laden versteckt
        stage.hidden = true;
      }
      startSchnee2D();
    });
  }
  function startSchnee2D() {
    $('#schneeball').hidden = false;
    sb = { elapsed: 0, next: .4, score: 0 };
    holes.forEach(h => { h.kind = null; h.life = 0; h.cool = 0; h.hit = false; h.el.classList.remove('up'); h.splash.classList.remove('on'); h.el.setAttribute('aria-label', h.label); });
    sayEl.textContent = '';
    timebar.style.transform = 'scaleX(1)';
    showScore();
    loop(stepSchnee);
  }
  const showScore = () => { stat.innerHTML = '<small>Punkte</small>'; stat.append(String(sb.score)); };
  function stepSchnee(dt) {
    if (!dt) return;
    sb.elapsed += dt * 1000;
    const left = Math.max(0, 1 - sb.elapsed / Schneeball.DURATION);
    timebar.style.transform = `scaleX(${left})`;
    holes.forEach(h => {
      if (h.cool > 0) h.cool -= dt;
      if (h.kind) { h.life -= dt; if (h.life <= 0) hide(h); }
    });
    if (sb.elapsed >= Schneeball.DURATION) {
      holes.forEach(hide);
      if (quest) { const h = Math.min(3, Math.floor(sb.score / 6)); questEnd(h > 0, { herzen: h, wuerfe: 6 }); return; }   // ohne WebGL: ab 6 Treffern geschafft
      finish('schneeball', sb.score, fmt.schneeball(sb.score));
      return;
    }
    sb.next -= dt;
    if (sb.next <= 0) {
      const delay = Schneeball.spawnDelay(sb.elapsed);
      sb.next = delay / 1000;
      const free = holes.filter(h => !h.kind && h.cool <= 0);
      if (free.length) {
        const h = free[Math.floor(Math.random() * free.length)];
        h.kind = Schneeball.pickKind(Math.random());
        h.hit = false; h.life = delay * 1.6 / 1000;
        h.img.src = SRC[h.kind];
        h.el.classList.add('up');
        h.el.setAttribute('aria-label', h.kind === 'grinch' ? 'Grinch! Treffen!' : 'Flocke, nicht treffen');
      }
    }
  }
  function hide(h) {
    h.kind = null; h.life = 0; h.cool = .3;
    h.el.classList.remove('up'); h.splash.classList.remove('on'); h.el.setAttribute('aria-label', h.label);
  }
  function whack(h) {
    if (!running || paused || current !== 'schneeball' || !h.kind || h.hit) return;
    const r = Schneeball.hit(sb.score, h.kind);
    sb.score = r.score; h.hit = true; h.life = Math.min(h.life, .25);
    showScore();
    const ouch = r.delta < 0;
    h.splash.classList.toggle('ouch', ouch);
    h.splash.querySelector('b').textContent = ouch ? 'Aua!' : 'Platsch!';
    h.splash.classList.remove('on'); void h.splash.offsetWidth; h.splash.classList.add('on');
    if (ouch) { sayEl.textContent = 'Aua, ich bin\'s doch!'; chime([62, 57], .14, .14, 'triangle'); }
    else { sayEl.textContent = ''; chime([84, 91], .05, .12); }
  }

  /* ---------- Iglu bauen: Flockes Iglu-Baustelle (Regeln in spiele/iglu.js) ---------- */
  const canvas = $('#iglu canvas'), ctx = canvas.getContext('2d'), igMsg = $('#igMsg');
  const bearImg = new Image(); bearImg.src = 'img/flocke-frei.webp';
  const ICE = { eis: '#8fd0f2', beere: '#f3a6b4', minze: '#a9dcb4', honig: '#ffd489' };
  const LOCK = .5, LOCK_MOVES = 8;      // so lange darf ein liegender Brocken noch geschoben werden
  let ig = null, W = 0, H = 0, dpr = 1, lay = null;
  const flakes = Array.from({ length: 40 }, (_, i) => ({ x: (i * 0.618) % 1, y: (i * 0.377) % 1, r: 1 + (i % 3) }));
  function sizeCanvas() {
    if ($('#iglu').hidden) return;
    const low = innerHeight <= 480 && innerWidth > innerHeight;   // Handy quer: Knöpfe links und rechts vom Feld
    const top = $('#iglu').getBoundingClientRect().top + window.scrollY, pad = 8;
    const side = low ? 180 : 0, below = low ? 14 : 78 + (touchOnly || innerHeight < 700 ? 14 : 48);
    const availW = $('#iglu').clientWidth - side, availH = Math.max(210, innerHeight - top - below);
    const wide = availW > 520 && availW > availH * .95;
    let s;
    if (wide) {
      s = Math.floor(Math.min((availH - pad * 2) / Iglu.ROWS, (availW - pad * 3) / (Iglu.COLS + 6.5), 60));
      H = s * Iglu.ROWS + pad * 2; const sw = Math.round(s * 6.5); W = sw + s * Iglu.COLS + pad * 2;
      lay = { s, wide, fx: sw + pad, fy: pad, scene: { x: 0, y: 0, w: sw, h: H } };
    } else {
      s = Math.floor(Math.min((availH - pad * 2) / (Iglu.ROWS + 2.9), (availW - pad * 2 - 10) / Iglu.COLS, 60));
      W = Math.min(availW - 10, Math.max(s * Iglu.COLS + pad * 2, Math.min(availW - 10, 340))); const sh = Math.round(s * 2.9);
      H = sh + s * Iglu.ROWS + pad;
      lay = { s, wide, fx: Math.round((W - s * Iglu.COLS) / 2), fy: sh, scene: { x: 0, y: 0, w: W, h: sh } };
    }
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.style.width = W + 10 + 'px'; canvas.style.height = H + 10 + 'px';   // + 2 × 5 px Goldrand
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (ig) drawIglu();
  }
  window.addEventListener('resize', sizeCanvas);
  function startIglu() { freiStart('iglu'); if (quest) quest.nochmal = false; igRound(quest ? quest.runde : 1); sizeCanvas(); window.scrollTo(0, 0); canvas.focus({ preventScroll: true }); loop(stepIglu); }
  function igRound(n) {
    const g = Iglu.newRound(n), r = Iglu.ROUNDS[n - 1];
    ig = { g, r, t: 0, fall: 0, lock: 0, moves: 0, seen: 0, fly: [], shake: 0, zeit: 0, doppelt: 0, wind: r.wind ? { next: r.wind, dir: 1 } : null, phase: 'los', wait: 1.6, vx: g.piece.x, vy: g.piece.y };
    igSay(quest ? r.name : `Runde ${n}: ${r.name}`, r.wind ? 'Achtung, der Wind schiebt!' : `${r.goal} Reihen für das Iglu`);
    igHearts();
  }
  function igSay(text, small) {
    igMsg.textContent = '';
    if (text) { const b = document.createElement('b'), s = document.createElement('small'); b.append(text); s.textContent = small || ''; b.append(s); igMsg.append(b); }
    igMsg.hidden = !text;
  }
  function igHearts(lost) {
    stat.textContent = quest ? '' : `Runde ${ig.g.round}`;
    const el = document.createElement('span'); el.className = 'hearts'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', `${ig.g.hearts} von ${Iglu.HEARTS} Herzen`);
    for (let i = 0; i < Iglu.HEARTS; i++) { const h = document.createElement('i'); h.textContent = '♥'; h.className = (i < ig.g.hearts ? '' : 'gone') + (lost && i === ig.g.hearts ? ' lost' : ''); el.append(h); }
    stat.append(el);
  }
  const igPlaying = () => current === 'iglu' && running && !paused && ig && ig.phase === 'spiel';
  function touched() { if (ig.lock && ig.moves < LOCK_MOVES) { ig.lock = 0; ig.moves++; } }
  const ACT = {
    left: () => { if (Iglu.move(ig.g, -1)) { touched(); tone(67, 0, .08, .05, 'triangle'); } },
    right: () => { if (Iglu.move(ig.g, 1)) { touched(); tone(67, 0, .08, .05, 'triangle'); } },
    turn: () => { if (Iglu.rotate(ig.g)) { touched(); tone(74, 0, .12, .07, 'triangle'); } },
    down: () => { if (Iglu.move(ig.g, 0, 1)) ig.fall = 0; },
    drop: () => landPiece()
  };
  const act = name => { if (igPlaying()) ACT[name](); };
  function landPiece() {
    const g = ig.g, r = Iglu.land(g);
    ig.fall = ig.lock = ig.moves = 0; ig.shake = .16;
    drag = null;                                     // der nächste Brocken wird nicht vom alten Wischen mitgezogen
    tone(48, 0, .16, .16, 'triangle');
    r.rows.forEach((row, i) => { ig.fly.push({ ...row, ring: g.rings - r.rows.length + i, t: -i * .08 }); });
    if (r.rows.length > 1) ig.doppelt += r.rows.length - 1;
    if (r.rows.length) chime([72, 76, 79, 84].slice(0, r.rows.length + 1), .07, .14);
    if (g.piece) { ig.vx = g.piece.x; ig.vy = g.piece.y - 1; }
    if (r.won) {
      ig.phase = 'geschafft'; ig.wait = 2.6;
      freiRunde({ herzen: g.hearts, sekunden: ig.zeit, reihen: g.goal, doppelt: ig.doppelt });
      if (quest || g.round >= Iglu.ROUNDS.length) { ig.wait = 1.6; igSay('Geschafft!', 'Das Iglu steht!'); chime([72, 76, 79, 84, 88], .1, .16); return; }
      if (g.round < Iglu.ROUNDS.length) Core.saveScore(store, REC.iglu, player, g.round, 'high');   // die letzte Runde speichert finish()
      if (g.round < Iglu.ROUNDS.length) { igSay(`Runde ${g.round} geschafft!`, 'Flocke zieht gleich um.'); chime([72, 76, 79, 84, 88], .1, .16); }
    } else if (r.lost) {
      igHearts(true); ig.phase = 'verloren'; ig.wait = 2.4; g.piece = null;
      igSay('Schneelawine!', 'Diese Runde noch einmal.'); chime([60, 57, 52], .14, .14, 'triangle');
    } else if (r.shoveled) {
      igHearts(true); ig.phase = 'schaufel'; ig.wait = 1.4;
      igSay('Zu hoch!', 'Flocke schaufelt frei.'); chime([57, 52], .12, .13, 'triangle');
    }
  }
  function stepIglu(dt) {
    if (dt) {
      const g = ig.g;
      if (ig.finale) {                               // die Iglus leuchten nacheinander auf
        const f = ig.finale; f.t += dt;
        const an = Math.max(0, Math.min(f.n, Math.floor((f.t - .5) / .55) + 1));
        if (an > f.an) { f.an = an; chime([67 + an * 2, 74 + an * 2, 79 + an * 2], .05, .14); if (an === f.n) chime([84, 88, 91, 96], .12, .12); }
      }
      ig.t += dt; ig.shake = Math.max(0, ig.shake - dt);
      ig.fly.forEach(f => { f.t += dt; }); ig.fly = ig.fly.filter(f => f.t < .6);
      if (ig.phase !== 'spiel') {
        ig.wait -= dt;
        if (ig.wait <= 0) {
          if (ig.phase === 'geschafft') {
            if ((quest || g.round >= Iglu.ROUNDS.length) && !ig.finale && !reduced) { ig.finale = { n: g.round, an: 0, t: 0 }; ig.wait = 1 + g.round * .55 + 2.2; igSay(''); return; }
            if (quest) { questEnd(true, { herzen: g.hearts, nochmal: quest.nochmal, sekunden: ig.zeit, reihen: g.goal, doppelt: ig.doppelt }); return; }
            if (g.round >= Iglu.ROUNDS.length) { Core.saveScore(store, REC.iglu, player, g.round, 'high'); freiEnde('Alle 5 Iglus gebaut!'); return; }
            igRound(g.round + 1);
          } else if (ig.phase === 'verloren') { if (quest) quest.nochmal = true; igRound(g.round); }
          else { ig.phase = 'spiel'; igSay(''); }
        }
      } else {
        ig.zeit += dt;
        if (ig.wind) {
          ig.wind.next -= dt;
          if (ig.wind.next <= 0) { if (Iglu.move(g, ig.wind.dir)) touched(); ig.wind.next = ig.r.wind; ig.wind.dir = Math.random() < .5 ? -1 : 1; }
        }
        if (Iglu.grounded(g)) { ig.fall = 0; ig.lock += dt; if (ig.lock >= LOCK) landPiece(); }
        else { ig.lock = 0; ig.fall += dt; if (ig.fall >= ig.r.fall) { ig.fall = 0; Iglu.move(g, 0, 1); } }
      }
      if (g.piece) {                                 // sanft hinterhergleiten
        const k = reduced ? 1 : Math.min(1, dt * 22);
        ig.vx += (g.piece.x - ig.vx) * k; ig.vy += (g.piece.y - ig.vy) * k;
      }
    }
    drawIglu();
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
  function brick(x, y, s, color) {                   // Eisblock mit Schneehaube
    rr(x + 1, y + 1, s - 2, s - 2, s * .26); ctx.fillStyle = ICE[color]; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, s * .05); ctx.stroke();
    const a = x + s * .09, b = x + s * .91, t = y + s * .09, c = y + s * .38;
    ctx.beginPath(); ctx.moveTo(a, c); ctx.lineTo(a, y + s * .3); ctx.quadraticCurveTo(a, t, x + s * .3, t); ctx.lineTo(x + s * .7, t); ctx.quadraticCurveTo(b, t, b, y + s * .3); ctx.lineTo(b, c);
    ctx.quadraticCurveTo(x + s * .8, y + s * .54, x + s * .66, c); ctx.quadraticCurveTo(x + s * .54, y + s * .26, x + s * .42, y + s * .42); ctx.quadraticCurveTo(x + s * .26, y + s * .56, a, c);
    ctx.fillStyle = '#fff'; ctx.fill();
  }
  function dome(cx, by, r, n, total, dunkel) {               // Kuppel aus Ringen, n davon fertig
    const h = r / total, at = i => (i >= total ? r * .12 : r * Math.sqrt(1 - (i / total) ** 2)), line = ig.r.night ? '#a9cbe8' : '#7fb0d6';
    ctx.lineJoin = 'round';
    for (let i = 0; i < total; i++) {
      const a = at(i), b = at(i + 1), y0 = by - i * h, y1 = y0 - h, on = i < n;
      ctx.beginPath(); ctx.moveTo(cx - a, y0); ctx.lineTo(cx - b, y1); ctx.lineTo(cx + b, y1); ctx.lineTo(cx + a, y0); ctx.closePath();
      ctx.lineWidth = 1.5; ctx.strokeStyle = line; ctx.setLineDash(on ? [] : [4, 4]);
      if (on) { ctx.fillStyle = '#fff'; ctx.fill(); }
      ctx.stroke(); ctx.setLineDash([]);
      if (on) for (let k = Math.max(2, Math.round(a / (r * .22))), j = 1; j <= k; j++) {
        const f = (j - (i % 2 ? .5 : 0)) / k * 2 - 1; if (f > .98) continue;
        ctx.beginPath(); ctx.moveTo(cx + a * f, y0); ctx.lineTo(cx + b * f, y1); ctx.stroke();
      }
    }
    if (n / total >= .3) {
      const d = r * .22; ctx.beginPath(); ctx.moveTo(cx - d, by); ctx.lineTo(cx - d, by - d * .7); ctx.arc(cx, by - d * .7, d, Math.PI, 0); ctx.lineTo(cx + d, by); ctx.closePath();
      ctx.fillStyle = n >= total && !dunkel ? '#ffb347' : '#35557a'; ctx.fill(); ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  // Finale: so viele Iglus wie gebaute Runden, eins nach dem anderen wird warm hell, dann zieht Flocke ein
  function drawFinale() {
    const f = ig.finale, spalten = W > H ? f.n : Math.min(2, f.n), zeilen = Math.ceil(f.n / spalten);
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#0d1b46'); sky.addColorStop(.7, '#3a63a6'); sky.addColorStop(1, '#8fb4de');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff'; flakes.forEach(p => { ctx.globalAlpha = .4 + .6 * Math.abs(Math.sin(f.t * 2 + p.x * 9)); ctx.beginPath(); ctx.arc(p.x * W, p.y * H * .5, p.r, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1;
    const boden = H * (zeilen > 1 ? .3 : .62);
    ctx.fillStyle = '#dbe8f7'; ctx.beginPath(); ctx.moveTo(0, boden); ctx.quadraticCurveTo(W / 2, boden - H * .06, W, boden); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    const r = Math.min(W / spalten * .4, H / zeilen * .24, H * .2), orte = [];
    for (let i = 0; i < f.n; i++) {
      const z = Math.floor(i / spalten), inZeile = Math.min(spalten, f.n - z * spalten), x = W * ((i % spalten) + .5) / inZeile;
      const y = zeilen > 1 ? boden + r * .7 + (H - boden - r * .5) / zeilen * z : H * .76 + (i % 2 && f.n > 1 ? r * .45 : 0);
      orte.push([x, y]);
    }
    orte.forEach(([x, y], i) => {
      const hell = i < f.an;
      if (hell) { const g = ctx.createRadialGradient(x, y - r * .3, r * .1, x, y - r * .3, r * 1.7); g.addColorStop(0, '#ffd36bcc'); g.addColorStop(1, '#ffd36b00'); ctx.fillStyle = g; ctx.fillRect(x - r * 1.7, y - r * 2, r * 3.4, r * 3.4); }
      dome(x, y, r, Iglu.ROUNDS[i].goal, Iglu.ROUNDS[i].goal, !hell);
    });
    // Flocke hüpft zum letzten Iglu und verschwindet in der Tür
    if (bearImg.complete && bearImg.naturalWidth) {
      const [tx, ty] = orte[f.n - 1], k = Math.max(0, Math.min(1, (f.t - .4) / (f.n * .55 + 1.4))), klein = k > .85 ? 1 - (k - .85) / .15 * .8 : 1;
      const bh = r * 1.15 * klein, bw = bh * bearImg.naturalWidth / bearImg.naturalHeight, x = -r + (tx + r) * k, y = ty + r * .3 * (1 - k) - Math.abs(Math.sin(f.t * 7)) * r * .16 * klein;
      if (k < 1) ctx.drawImage(bearImg, x - bw / 2, y - bh, bw, bh);
    }
    const fs = Math.min(40, W / 11); ctx.textAlign = 'center'; ctx.font = `400 ${fs}px "Gochi Hand", cursive`; ctx.lineWidth = fs * .22; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0d1b46'; ctx.fillStyle = '#ffd45a';
    const text = f.an < f.n ? (f.n > 1 ? 'Die Lichter gehen an …' : 'Das Licht geht an …') : 'Flocke zieht ein!';
    ctx.strokeText(text, W / 2, fs * 1.6); ctx.fillText(text, W / 2, fs * 1.6);
  }
  function drawIglu() {
    if (!W || !lay) return;
    if (ig.finale) { drawFinale(); return; }
    const { s, wide, fx, fy, scene } = lay, g = ig.g, night = ig.r.night, ink = night ? '#fff' : '#1f5a2c';
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, night ? '#22386b' : '#9fd0ef'); sky.addColorStop(1, night ? '#5276ad' : '#e9f5fc');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffffcc';
    const gust = ig.wind && ig.phase === 'spiel' && ig.wind.next < 1.6 ? ig.wind.dir : 0;
    flakes.forEach(f => { const x = (((f.x + (reduced ? 0 : Math.sin(ig.t + f.r) * .01)) % 1) + 1) % 1; ctx.beginPath(); ctx.arc(x * W, ((f.y + (reduced ? 0 : ig.t * .03 * f.r)) % 1) * H, f.r, 0, 7); ctx.fill(); });
    // Baustelle mit Flocke und Iglu
    const by = scene.y + scene.h - (wide ? s * 1.1 : s * .3), R = wide ? s * 2 : s * 2.05, cx = wide ? s * 4.35 : W / 2;
    const bear = wide ? s * 3.1 : s * 1.8;
    if (bearImg.complete && bearImg.naturalWidth) {
      const bw = bear * bearImg.naturalWidth / bearImg.naturalHeight, hop = ig.phase === 'geschafft' && !reduced ? Math.abs(Math.sin(ig.t * 7)) * s * .25 : 0;
      ctx.drawImage(bearImg, Math.max(2, cx - R - bw * .85), by - bear + s * .15 - hop, bw, bear);
    }
    ctx.fillStyle = night ? '#dbe8f7' : '#fff';
    ctx.beginPath(); ctx.moveTo(0, by - s * .1); ctx.quadraticCurveTo(scene.w / 2, by - s * .35, scene.w, by - s * .1); ctx.lineTo(scene.w, scene.h); ctx.lineTo(0, scene.h); ctx.fill();
    dome(cx, by, R, g.rings - ig.fly.length, g.goal);
    // Text und nächster Brocken
    const left = g.goal - g.rings, fs = Math.max(14, Math.round(s * (wide ? .5 : .42)));
    ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = `800 ${fs}px "Baloo 2", sans-serif`;
    ctx.fillText(left ? `Noch ${left} ${left === 1 ? 'Reihe' : 'Reihen'}` : 'Fertig!', wide ? s * .35 : 10, wide ? s * .75 : fs * 1.15);
    const nw = wide ? s * 2 : Math.max(52, s * 1.5), nx = scene.w - nw - (wide ? s * .25 : 8), ny = wide ? s * .3 : 6, u = nw / 4.2;
    rr(nx, ny, nw, nw * 1.02, 10); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.strokeStyle = '#d4a640'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#3a2412'; ctx.textAlign = 'center'; ctx.font = `700 ${Math.max(12, Math.round(nw * .24))}px "Baloo 2", sans-serif`; ctx.fillText('Gleich', nx + nw / 2, ny + nw * .28);
    const nc = Iglu.SHAPES[g.next], ox = nx + (nw - Iglu.width(nc) * u) / 2, oy = ny + nw * .66 - Iglu.height(nc) * u / 2;
    nc.forEach(([x, y]) => brick(ox + x * u, oy + y * u, u, Iglu.COLOR[g.next]));
    // Feld
    const dy = reduced ? 0 : Math.sin(ig.shake / .16 * Math.PI) * 3;
    ctx.save(); ctx.translate(fx, fy + dy);
    rr(-4, -4, s * Iglu.COLS + 8, s * Iglu.ROWS + 8, 12); ctx.fillStyle = night ? '#a8c6e6' : '#bfdff2'; ctx.fill();
    for (let y = 0; y < Iglu.ROWS; y++) for (let x = 0; x < Iglu.COLS; x++) {
      const c = g.grid[y][x];
      if (c) brick(x * s, y * s, s, c); else { rr(x * s + 2, y * s + 2, s - 4, s - 4, s * .22); ctx.fillStyle = night ? '#bcd5ee' : '#d5ebf8'; ctx.fill(); }
    }
    if (g.piece) {
      const p = g.piece, ly = Iglu.landY(g);
      ctx.strokeStyle = '#a8701a'; ctx.lineWidth = Math.max(2, s * .06); ctx.setLineDash([s * .14, s * .11]);
      p.cells.forEach(([x, y]) => { rr((p.x + x) * s + 4, (ly + y) * s + 4, s - 8, s - 8, s * .22); ctx.stroke(); });
      ctx.setLineDash([]);
      p.cells.forEach(([x, y]) => { const py = (ig.vy + y) * s; if (py > -s * .6) brick((ig.vx + x) * s, py, s, p.color); });
    }
    ctx.restore();
    // volle Reihen fliegen zum Iglu
    ig.fly.forEach(f => {
      const k = Math.max(0, f.t) / .6, e = reduced ? 0 : k * k * (3 - 2 * k), size = s * (1 - e * .7);
      const tx = cx, ty = by - (f.ring + .5) * R / g.goal, x0 = fx + s * Iglu.COLS / 2, y0 = fy + (f.y + .5) * s;
      const mx = x0 + (tx - x0) * e, my = y0 + (ty - y0) * e;
      ctx.globalAlpha = reduced ? 1 - k : 1;
      f.cells.forEach((c, i) => brick(mx + (i - Iglu.COLS / 2) * size, my - size / 2, size, c));
      ctx.globalAlpha = 1;
    });
    // Wind kündigt sich an
    if (gust) {
      const y = by - s * .75, x = cx;                     // über der Baustelle, damit der Brocken frei bleibt
      rr(x - s * 1.7, y - s * .5, s * 3.4, s, s * .4); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.strokeStyle = '#22386b'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#22386b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `800 ${Math.round(s * .5)}px "Baloo 2", sans-serif`; ctx.fillText('Wind', x, y + 1);
      const ax = x + gust * s * 1.2; ctx.beginPath(); ctx.moveTo(ax + gust * s * .28, y); ctx.lineTo(ax - gust * s * .12, y - s * .25); ctx.lineTo(ax - gust * s * .12, y + s * .25); ctx.fill();
      ctx.textBaseline = 'alphabetic';
    }
  }
  // Finger: ziehen schiebt, tippen dreht, schnell nach unten wischen lässt fallen
  let drag = null;
  canvas.addEventListener('pointerdown', e => {
    if (!igPlaying() || e.button > 0) return;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), axis: null };
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId || !igPlaying()) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy, step = lay.s * .9;
    if (!drag.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 12) drag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    if (drag.axis === 'x') while (Math.abs(e.clientX - drag.x) >= step) { const d = Math.sign(e.clientX - drag.x); drag.x += d * step; act(d < 0 ? 'left' : 'right'); }
    else if (drag.axis === 'y' && performance.now() - drag.t > 300) while (e.clientY - drag.y >= step) { drag.y += step; act('down'); }
  });
  canvas.addEventListener('pointerup', e => {
    const d = drag; drag = null;
    if (!d || d.id !== e.pointerId) return;
    if (!d.axis) act('turn');
    else if (d.axis === 'y' && e.clientY - d.sy > 40 && performance.now() - d.t <= 300) act('drop');
  });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  // Knöpfe: gedrückt halten schiebt weiter
  let hold = 0;
  const release = () => { clearInterval(hold); clearTimeout(hold); hold = 0; };
  document.querySelectorAll('[data-ig]').forEach(b => {
    const name = b.dataset.ig;
    b.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      e.preventDefault(); release(); act(name);
      if (name === 'left' || name === 'right') hold = setTimeout(() => { hold = setInterval(() => act(name), 110); }, 260);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => b.addEventListener(t, release));
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('click', e => { if (e.detail === 0) act(name); });   // Tastatur und Vorlesehilfe
  });
  const KEYMAP = { arrowleft: 'left', arrowright: 'right', arrowup: 'turn', arrowdown: 'down', ' ': 'drop', a: 'left', d: 'right', w: 'turn', s: 'down' };
  window.addEventListener('keydown', e => {
    const k = KEYMAP[e.key.toLowerCase()];
    if (!k || current !== 'iglu' || !running || paused) return;
    if (e.key === ' ' && e.target.closest && e.target.closest('button')) return;   // Leertaste drückt den Knopf mit dem Fokus
    e.preventDefault();
    if (e.repeat && (k === 'turn' || k === 'drop')) return;
    act(k);
  });
  window.addEventListener('blur', release);
  window.IgluTest = { get state() { return ig; }, round: n => igRound(n), land: landPiece };   // nur für tests/spiele.e2e.js

  /* ---------- Pack-Memory: Level für Level, bis die Herzen weg sind ---------- */
  const NAME = { stiefel: 'Stiefel', skihose: 'Skihose', schianzug: 'Schianzug', muetze: 'Mütze', handschuhe: 'Handschuhe',
    socken: 'Zwei Paar Socken', unterwaesche: 'Warme Unterwäsche', handtuch: 'Handtuch für die Sauna', rucksack: 'Rucksack' };
  const thing = id => id.replace(/-[ab]$/, '');
  const LABEL = new Proxy({}, { get: (_, id) => NAME[thing(id)] });
  const PAW = '<svg viewBox="0 0 60 60" aria-hidden="true"><g fill="#56a82e" stroke="#1f5a2c" stroke-width="2"><ellipse cx="30" cy="40" rx="14" ry="12"/><ellipse cx="13" cy="25" rx="6" ry="7.5"/><ellipse cx="23" cy="14" rx="6" ry="7.5"/><ellipse cx="37" cy="14" rx="6" ry="7.5"/><ellipse cx="47" cy="25" rx="6" ry="7.5"/></g></svg>';
  const cardsEl = $('#cards'), memSay = $('#memSay'), levelup = $('#levelup');
  const SLIP = ['Die kanntest du schon!', 'Hoppla, die war schon öfter offen!', 'Oh, die hast du schon zweimal gesehen!'];
  let mem = null, cardEls = [], lives = 0, lostAt = -1;
  // Finale: je gefundenem Paar hüpft ein Bild in den Rucksack; danach geht es mit fn weiter
  function packen(fn) {
    const i0 = mem.cards.findIndex(c => c.done);
    if (reduced || i0 < 0 || !cardsEl.animate) { fn(); return; }
    const buehne = $('#memory'), o = buehne.getBoundingClientRect(), box = document.createElement('div'), sack = document.createElement('img'), seen = new Set();
    box.className = 'packen'; box.setAttribute('aria-hidden', 'true'); sack.className = 'sack'; sack.src = 'img/memory/rucksack-a.jpg'; sack.alt = '';
    const unten = Math.min(o.bottom, innerHeight) - o.top, zx = o.width / 2, zy = Math.max(120, Math.max(0, -o.top) + unten) / 2;
    sack.style.left = zx + 'px'; sack.style.top = zy + 'px'; box.append(sack); buehne.append(box);
    let n = 0;
    mem.cards.forEach((c, i) => {
      if (!c.done || seen.has(c.id)) return; seen.add(c.id);
      const k = cardEls[i].getBoundingClientRect(), b = document.createElement('img'), wann = 350 + n * 110, hoehe = 1 + n % 8;
      b.src = `img/memory/${c.id}.jpg`; b.alt = ''; b.style.cssText = `left:${k.left - o.left}px;top:${k.top - o.top}px;width:${k.width}px;height:${k.height}px`; box.append(b);
      const dx = zx - (k.left - o.left + k.width / 2), dy = zy - (k.top - o.top + k.height / 2);
      b.animate([{ transform: 'none' }, { transform: `translate(${dx * .55}px,${dy * .55 - 90}px) scale(.8) rotate(${n % 2 ? 14 : -14}deg)`, offset: .5 }, { transform: `translate(${dx}px,${dy}px) scale(.12)`, opacity: .3 }], { duration: 480, delay: wann, easing: 'ease-in', fill: 'forwards' });
      later(() => mem.cards.forEach((x, j) => { if (x.id === c.id) cardEls[j].classList.add('weg'); }), wann);
      later(() => { tone(70 + hoehe * 2, 0, .12, .1, 'triangle'); sack.animate([{ transform: 'translate(-50%,-50%) scale(1.14,.92)' }, { transform: 'translate(-50%,-50%)' }], { duration: 110 }); }, wann + 470);
      n++;
    });
    const ende = 350 + n * 110 + 480;
    later(() => { chime([72, 79, 84], .07, .15); sack.animate([0, -9, 9, -5, 0].map(g => ({ transform: `translate(-50%,-50%) rotate(${g}deg) scale(${g ? 1.12 : 1})` })), { duration: 420 }); }, ende);
    later(() => { box.remove(); fn(); }, ende + 650);
  }
  function startMemory() {
    freiStart('memory');
    lives = Memory.LIVES;
    levelup.hidden = true;
    memLevel(quest ? quest.runde : 1);
  }
  function memLevel(level) {
    mem = Memory.newGame(Math.random, level, quest ? quest.hilfe : 0);
    cardsEl.textContent = '';
    cardsEl.classList.toggle('many', Memory.pairs(level) > 10);
    cardEls = mem.cards.map((c, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'card';
      b.innerHTML = `<span class="in"><span class="face backside">${PAW}</span><span class="face front"><img src="img/memory/${c.id}.jpg" alt=""></span></span>`;
      b.addEventListener('click', () => flipCard(i));
      cardsEl.append(b);
      return b;
    });
    memSay.textContent = mem.hilfe ? `Flocke hat schon ${mem.hilfe} Paare gefunden. Schau gut hin!` : 'Schau gut hin! Gleich drehen sich die Karten um.';
    lostAt = -1;
    Memory.peek(mem);
    layoutCards();
    renderCards();
    const m = mem;
    later(() => {
      if (mem !== m) return;
      Memory.cover(mem); renderCards(); tone(76, 0, .2, .1);
      memSay.textContent = quest ? 'Finde alle Paare!' : level === 1 ? 'Level 1: Finde alle Paare!' : `Level ${level}: ${mem.cards.length} Karten!`;
    }, Memory.peekMs(level));
  }
  // Spalten und Kartengröße so wählen, dass alles ohne Scrollen auf den Bildschirm passt
  function layoutCards() {
    if (!mem || current !== 'memory') return;
    const [a, b] = Memory.grid(mem.level);
    const wide = innerWidth > innerHeight;
    const gap = parseFloat(getComputedStyle(cardsEl).columnGap) || 8;
    const top = cardsEl.getBoundingClientRect().top + scrollY;
    const low = wide && innerHeight <= 480;   // Handy quer
    const availH = low ? Math.max(180, innerHeight - top - 40) : Math.max(240, innerHeight - top - 60);
    const availW = Math.min(cardsEl.parentElement.clientWidth, 900), n = mem.cards.length;
    const fit = c => Math.min((availW - gap * (c - 1)) / c, (availH - gap * (n / c - 1)) / (n / c) * 3 / 4);
    let cols = wide ? Math.max(a, b) : Math.min(a, b);
    // Handy quer: die Spaltenzahl nehmen, bei der die Karten am größten werden
    if (low) for (let c = 2; c <= n; c++) if (n % c === 0 && fit(c) > fit(cols)) cols = c;
    const cardW = Math.max(40, fit(cols));
    cardsEl.style.gridTemplateColumns = `repeat(${cols},1fr)`;
    cardsEl.style.maxWidth = Math.floor(cardW * cols + gap * (cols - 1)) + 'px';
  }
  window.addEventListener('resize', layoutCards);
  function renderCards() {
    mem.cards.forEach((c, i) => {
      const b = cardEls[i], shown = c.open || c.done;
      b.classList.toggle('open', shown); b.classList.toggle('done', c.done);
      b.setAttribute('aria-label', shown ? LABEL[c.id] + (c.done ? ', gefunden' : '') : `Karte ${i + 1}, verdeckt`);
    });
    stat.innerHTML = (quest ? '' : '<small>Level</small><span id="level"></span>') + '<span class="hearts" id="hearts"></span>';
    if (!quest) $('#level').textContent = mem.level;
    const h = $('#hearts');
    h.setAttribute('aria-label', `${lives} ${lives === 1 ? 'Herz' : 'Herzen'}`);
    for (let i = 0; i < Memory.MAX_LIVES; i++) {
      const s = document.createElement('i'); s.textContent = '♥';
      if (i >= lives) s.className = 'gone';
      if (i === lostAt) s.classList.add('lost');
      h.append(s);
    }
  }
  function flipCard(i) {
    if (!running || current !== 'memory' || !levelup.hidden) return;
    const r = Memory.flip(mem, i);
    if (r === 'ignored') return;
    lostAt = -1;
    if (r === 'first') { tone(88, 0, .15, .08); renderCards(); return; }
    if (r === 'match') {
      const herz = Memory.heartBack(mem) && lives < Memory.MAX_LIVES;
      if (herz) lives++;
      renderCards();
      chime([76, 81, 88], .07, .14);
      if (Memory.won(mem)) later(levelDone, 600);
      else if (herz) memSay.textContent = 'Drei Paare hintereinander: ein Herz zurück! ♥';
      else {
        const t = thing(mem.cards[i].id);
        memSay.textContent = t === 'rucksack' ? 'Der Rucksack ist da! Kein Koffer!' : `${NAME[t]} ${t === 'socken' || t === 'handschuhe' ? 'kommen' : 'kommt'} in den Rucksack!`;
      }
      return;
    }
    // daneben
    if (mem.slip) {
      lives--; lostAt = lives;
      memSay.textContent = lives > 0 ? SLIP[Math.floor(Math.random() * SLIP.length)] : 'Oh nein, keine Herzen mehr!';
      tone(60, 0, .3, .1, 'triangle'); tone(55, .15, .35, .1, 'triangle');
    } else {
      memSay.textContent = '';
      tone(64, 0, .25, .08, 'triangle');
    }
    renderCards();
    const pair = cardEls.filter((_, j) => mem.cards[j].open);
    later(() => {
      Memory.cover(mem); renderCards();
      if (mem.slip && !reduced) pair.forEach(b => { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); });
      if (lives <= 0) later(memoryOver, 500);
    }, 1000);
  }
  function levelDone() {
    if (!running || current !== 'memory') return;
    packen(quest ? () => questEnd(true, { herzen: lives, nochmal: mem.hilfe > 0, zuege: mem.moves, paare: Memory.pairs(mem.level) - mem.hilfe }) : levelNext);
  }
  function levelNext() {
    freiRunde({ herzen: lives, zuege: mem.moves, paare: Memory.pairs(mem.level) });
    const gain = lives < Memory.MAX_LIVES;
    if (gain) { lives++; lostAt = -1; renderCards(); }
    const b = levelup.querySelector('b');
    b.textContent = `Level ${mem.level} geschafft!`;
    const s = document.createElement('small');
    s.textContent = 'Alles im Rucksack! Schlafsack und Fell gibt es im Iglu.' + (gain ? ' Und ein Herz dazu ♥' : '');
    b.append(s);
    levelup.hidden = false;
    memSay.textContent = '';
    chime([72, 76, 79, 84], .09, .15);
    const next = mem.level + 1;
    later(() => { levelup.hidden = true; memLevel(next); }, 1900);
  }
  function memoryOver() {
    if (!running || current !== 'memory') return;
    if (quest) { questEnd(false, {}); return; }
    const lvl = mem.level;
    Core.saveScore(store, REC.memory, player, lvl, 'high');
    const paare = mem.cards.filter(c => c.done).length / 2;
    packen(() => freiEnde(lvl === 1 ? `Gut gespielt, ${NAMES[player]}!` : `Bis Level ${lvl} gekommen!`, paare));
  }

  /* ---------- Eis-Detektive: Anzeige in spiele/rubbel.js ---------- */
  const RUBBEL = 'rubbel-punkte';
  let rubbelAlt = null;
  function bruder() { const w = player === 'anton' ? 'emil' : 'anton', wert = Core.getBest(store, RUBBEL, w); return wert ? { wer: NAMES[w], wert } : null; }
  function startRubbel() {
    rubbelAlt = Core.getBest(store, RUBBEL, player);
    const b = bruder(), jagd = [];
    if (b) jagd.push({ wer: b.wer, wert: b.wert, text: `Du hast ${b.wer} überholt!` });
    if (rubbelAlt) jagd.push({ wert: rubbelAlt, text: 'Neuer Rekord!' });
    loop(RubbelSpiel.start(quest ? [] : jagd, quest && { runde: quest.runde, bild: quest.bild, fertig: questEnd }));
  }

  // Schnittstelle für die Reise (spiele/reise.js) und Eis-Detektive (spiele/rubbel.js)
  window.Spielecke = {
    store, NAMES, reduced, touchOnly, tone, chime, say, renderHome, playStation, TITLES,
    get player() { return player; },
    get station() { return quest; },
    get ac() { return ac; }, get pause() { return paused; }, stumm: muted, spaeter: later,
    rubbelSichern(p) { if (p) Core.saveScore(store, RUBBEL, player, p, 'high'); },
    rubbelEnde(titel, zeilen, p, saetze) {
      running = false; cancelAnimationFrame(raf); this.rubbelSichern(p);
      Belohnung.zaehlen({
        titel, zeilen, alt: rubbelAlt, mitSternen: false,
        erstes: () => { const e = document.createElement('p'); e.className = 'rfast'; e.textContent = zeilen.length ? 'Dein erster Punkterekord!' : 'Beim nächsten Mal klappt es!'; return e; },
        zusatz: saetze, knoepfe: [['Nochmal', () => { stop(); start(); }], ['Andere Spiele', home]]
      });
    },
    verlassen() { home(); }
  };
  renderHome();
})();
