/* Flockes Spielecke: Oberfläche, Zeichnen, Eingaben, Töne. Logik steckt in core/schneeball/iglu/memory.js */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const store = Core.safeStore(window);
  const PLAYER_KEY = 'spiele:spieler';
  const NAMES = { anton: 'Anton', emil: 'Emil' };
  const MODE = { schneeball: 'high', 'schneeball-runden': 'high', iglu: 'low', memory: 'low', 'memory-level': 'high' };
  const REC = { memory: 'memory-level', schneeball: 'schneeball-runden' };   // Duell gegen den Grinch zählt die erreichte Runde, 6 = alle geschafft (alte Punkte nur noch im 2D-Ersatz); Memory mit Levels speichert das höchste Level; alte Zug-Rekorde bleiben unberührt
  const TITLES = { schneeball: 'Schneeballschlacht', iglu: 'Iglu bauen', memory: 'Pack-Memory' };
  const INTRO = {
    schneeball: ['img/grinch.jpg', 'Triff den Grinch! Aber pass auf: Flocke nicht treffen!'],
    iglu: ['img/iglu.jpg', 'Fang die weißen Schneeblöcke und bau ein Iglu!'],
    memory: ['img/memory-kachel.jpg', 'Was kommt in den Rucksack? Finde die Paare! Jedes Level hat mehr Karten. Merk dir gut, wo was liegt!']
  };
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touchOnly = window.matchMedia && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;   // Handy: keine Tastatur-Hinweise
  const num = v => String(v).replace('.', ',');
  const fmt = {
    schneeball: v => `${v} ${v === 1 ? 'Punkt' : 'Punkte'}`,
    iglu: v => `${num(v)} Sekunden`,
    memory: v => `${v} ${v === 1 ? 'Zug' : 'Züge'}`
  };
  fmt['schneeball-runden'] = v => (v > 5 ? 'Alle 5 Runden geschafft' : `Runde ${v}`);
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
  function renderHome() {
    document.querySelectorAll('[data-player]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.player === player)));
    document.querySelectorAll('[data-game]').forEach(t => {
      const g = t.dataset.game, rec = t.querySelector('.rec');
      if (!player) { rec.textContent = ''; return; }
      const best = Core.getBest(store, REC[g] || g, player);
      rec.textContent = best === null ? 'Noch kein Rekord' : `Rekord: ${fmt[REC[g] || g](best)}`;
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
    open(t.dataset.game);
  }));
  if (player) say(`Hallo ${NAMES[player]}! Was spielen wir?`);
  renderHome();

  /* ---------- Spielrahmen ---------- */
  const stat = $('#stat');
  function open(game) {
    stop();
    current = game;
    $('#home').hidden = true; $('#play').hidden = false;
    $('#title').textContent = TITLES[game];
    stat.textContent = '';
    ['schneeball', 'schnee3d', 'iglu', 'memory'].forEach(g => { $('#' + g).hidden = true; });
    $('#introImg').src = INTRO[game][0];
    const setIntro = () => {
      let intro = INTRO[game][1];
      $('#go').textContent = 'Los geht\'s!'; $('#goVersus').hidden = true;
      // 3D ist ein Duell mit Pfeil; ohne WebGL (2D-Rückfall) bleibt der alte Text
      if (game === 'schneeball' && window.Schnee3D && !window.Schnee3DFailed && Schnee3D.supported()) {
        intro = `Einmal tippen hält den Pfeil an, noch einmal tippen wirft. ${touchOnly ? '' : 'Am Computer geht auch die Leertaste. '}In jeder Runde steht etwas anderes im Weg. Gegen wen spielst du?` + (touchOnly && innerHeight > innerWidth ? ' (Tipp: Handy quer halten, dann ist alles größer.)' : '');
        $('#go').textContent = 'Gegen den Grinch'; $('#goVersus').hidden = false;
      }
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
  function start() {
    $('#intro').hidden = true; $('#end').hidden = true;
    if (current === 'schneeball' && window.Schnee3D && Schnee3D.warmUp) Schnee3D.warmUp();   // iOS: Ton in der Berührung wecken
    $('#' + current).hidden = false;
    running = true; paused = false; session++;
    ({ schneeball: startSchnee, iglu: startIglu, memory: startMemory })[current]();
  }
  function stop() {
    if (mode3d && window.Schnee3D) Schnee3D.stop();
    mode3d = false; $('#schnee3d').hidden = true; $('#schnee3d').classList.remove('waiting');
    running = false; paused = false; session++;
    cancelAnimationFrame(raf); raf = 0;
    timers.forEach(clearTimeout); timers = [];
    keys.left = keys.right = false;
    $('#pause').hidden = true; $('#end').hidden = true;
  }
  function home() {
    const g = current;
    stop(); current = null;
    $('#play').hidden = true; $('#home').hidden = false;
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
  $('#back').addEventListener('click', home);
  $('#again').addEventListener('click', () => { stop(); start(); });
  $('#toHome').addEventListener('click', home);
  $('#resume').addEventListener('click', () => {
    paused = false; last = performance.now(); $('#pause').hidden = true;
    if (mode3d && window.Schnee3D) Schnee3D.pause(false);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && running && (current === 'schneeball' || current === 'iglu') && !paused) {
      paused = true; keys.left = keys.right = false;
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
    if (r.versus) {
      const a = r.stars.links, b = r.stars.rechts;
      finish('schneeball-runden', null, `${Math.max(a, b)} zu ${Math.min(a, b)} Runden`, true, { title: `${NAMES[r.winner]} gewinnt!`, note: 'Gleich noch eine Revanche?' });
    } else if (r.won) finish('schneeball-runden', 6, 'Alle 5 Runden geschafft!', true);
    else finish('schneeball-runden', r.round, `Du bist bis Runde ${r.round} gekommen.`, true, { title: `Gut gekämpft, ${NAMES[player]}!` });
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
          container: stage, player, versus, reducedMotion: reduced,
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

  /* ---------- Iglu bauen ---------- */
  const canvas = $('#iglu canvas'), ctx = canvas.getContext('2d');
  const bearImg = new Image(); bearImg.src = 'img/flocke.jpg';
  const keys = { left: false, right: false };
  let ig = null, W = 0, H = 0, dpr = 1;
  const flakes = Array.from({ length: 40 }, (_, i) => ({ x: (i * 0.618) % 1, y: (i * 0.377) % 1, r: 1 + (i % 3) }));
  function sizeCanvas() {
    if ($('#iglu').hidden) return;
    const wrap = $('#iglu');
    const top = canvas.getBoundingClientRect().top + window.scrollY;
    const low = innerHeight <= 480 && innerWidth > innerHeight;   // Handy quer: Hinweis ist aus, Feld darf breiter sein
    const availH = Math.max(200, window.innerHeight - Math.min(top, 170) - (low ? 10 : 70));
    const w = Math.min(wrap.clientWidth, 560, availH * (low ? 1.7 : 1.3));
    const h = Math.min(w * 1.4, availH);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.style.width = Math.round(w) + 'px'; canvas.style.height = Math.round(h) + 'px';
    canvas.width = Math.round(Math.round(w) * dpr); canvas.height = Math.round(Math.round(h) * dpr);
    W = Math.round(w); H = Math.round(h);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (ig) { clampBear(); drawIglu(); }
  }
  window.addEventListener('resize', sizeCanvas);
  const geo = () => {
    const gy = H * .9, bd = Math.min(W * .22, H * .2), item = Math.min(W, H) * .085;
    return { gy, bd, bearW: bd / W, item, itemW: item / W, catchY: (gy - bd * .95) / H };
  };
  function clampBear() { const { bearW } = geo(); ig.x = Math.min(1 - bearW / 2, Math.max(bearW / 2, ig.x)); ig.target = Math.min(1 - bearW / 2, Math.max(bearW / 2, ig.target)); }
  function startIglu() {
    ig = { x: .5, target: .5, blocks: 0, items: [], pops: [], t: 0, next: .6 };
    sizeCanvas();
    canvas.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
    showTime();
    canvas.focus({ preventScroll: true });
    loop(stepIglu);
  }
  const showTime = () => { stat.innerHTML = '<small>Zeit</small>'; stat.append(num(ig.t.toFixed(1)) + ' s'); };
  function stepIglu(dt) {
    if (dt) {
      ig.t += dt;
      const g = geo();
      const speed = 1.3;
      if (keys.left) ig.target = ig.x - .15;
      if (keys.right) ig.target = ig.x + .15;
      clampBear();
      const d = ig.target - ig.x;
      ig.x += Math.sign(d) * Math.min(Math.abs(d), speed * dt);
      ig.next -= dt;
      if (ig.next <= 0) {
        ig.next = .75 + Math.random() * .35;
        ig.items.push({ x: .08 + Math.random() * .84, y: -.06, kind: Math.random() < .22 ? 'grinch' : 'block', vy: .3 + Math.random() * .08, done: false });
      }
      ig.items.forEach(it => {
        const prev = it.y; it.y += it.vy * dt;
        if (!it.done && prev < g.catchY && it.y >= g.catchY) {
          if (Iglu.caught(ig.x, g.bearW, it.x, g.itemW)) {
            it.done = true; it.gone = true;
            const before = ig.blocks;
            ig.blocks = Iglu.apply(ig.blocks, it.kind);
            if (it.kind === 'block') { ig.pops.push({ x: it.x, y: g.catchY, text: '+1', color: '#1f5a2c', t: 0 }); tone(72 + ig.blocks % 12, 0, .3, .13); }
            else { ig.pops.push({ x: it.x, y: g.catchY, text: before ? 'Oh nein!' : 'Puh!', color: '#c8202a', t: 0 }); chime([55, 52], .1, .13, 'triangle'); }
          } else it.done = true;
        }
      });
      ig.items = ig.items.filter(it => !it.gone && it.y < 1.1);
      ig.pops.forEach(p => { p.t += dt; });
      ig.pops = ig.pops.filter(p => p.t < .9);
      showTime();
    }
    drawIglu();
    if (ig.blocks >= Iglu.GOAL) {
      const secs = Math.round(ig.t * 10) / 10;
      finish('iglu', secs, `Iglu fertig in ${fmt.iglu(secs)}!`);
    }
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
  function drawIglu() {
    if (!W) return;
    const g = geo();
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#9fd0ef'); sky.addColorStop(1, '#e9f5fc');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffffcc';
    flakes.forEach(f => { ctx.beginPath(); ctx.arc(f.x * W, ((f.y + (reduced ? 0 : ig.t * .03 * f.r)) % 1) * g.gy, f.r, 0, 7); ctx.fill(); });
    // Boden
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(0, g.gy - 8); ctx.quadraticCurveTo(W / 2, g.gy - 22, W, g.gy - 8); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    // Iglu: Reihen von unten nach oben
    const rows = Iglu.rows(ig.blocks), bw = Math.min(W * .7, H * .8) / 6, bh = bw * .62;
    Iglu.ROWS.forEach((n, i) => {
      const y = g.gy - 12 - bh * (i + 1), x0 = W / 2 - n * bw / 2;
      for (let k = 0; k < n; k++) {
        rr(x0 + k * bw + 1.5, y + 1.5, bw - 3, bh - 3, bh * .3);
        if (k < rows[i]) { ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#7fb0d6'; ctx.lineWidth = 2; ctx.setLineDash([]); ctx.stroke(); }
        else { ctx.strokeStyle = '#7fb0d688'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]); }
      }
    });
    if (ig.blocks >= Iglu.GOAL) { // Tür mit Licht
      ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.ellipse(W / 2, g.gy - 12, bw * .55, bh * 1.4, 0, Math.PI, 0); ctx.fill();
    }
    // Zähler
    ctx.fillStyle = '#1f5a2c'; ctx.font = `800 ${Math.round(H * .055)}px "Baloo 2", sans-serif`; ctx.textAlign = 'left';
    ctx.fillText(`${ig.blocks} / ${Iglu.GOAL}`, 12, H * .07);
    // fallende Sachen
    ig.items.forEach(it => {
      const x = it.x * W, y = it.y * H, s = g.item;
      if (it.kind === 'block') {
        rr(x - s / 2, y - s * .35, s, s * .7, s * .18); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#7fb0d6'; ctx.lineWidth = 2; ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(x, y, s * .45, 0, 7); ctx.fillStyle = '#56a82e'; ctx.fill(); ctx.strokeStyle = '#1f5a2c'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#1f5a2c';
        ctx.beginPath(); ctx.arc(x - s * .15, y - s * .05, s * .07, 0, 7); ctx.arc(x + s * .15, y - s * .05, s * .07, 0, 7); ctx.fill();
        ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x - s * .28, y - s * .25); ctx.lineTo(x - s * .05, y - s * .15); ctx.moveTo(x + s * .28, y - s * .25); ctx.lineTo(x + s * .05, y - s * .15); ctx.stroke();
      }
    });
    // Flocke
    const bx = ig.x * W, by = g.gy - g.bd * .45, r = g.bd / 2;
    ctx.save(); ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.clip();
    if (bearImg.complete && bearImg.naturalWidth) ctx.drawImage(bearImg, 70, 0, 300, 300, bx - r, by - r, r * 2, r * 2);
    ctx.restore();
    ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.strokeStyle = '#d4a640'; ctx.lineWidth = 4; ctx.stroke();
    // +1 / Oh nein!
    ctx.textAlign = 'center'; ctx.font = `${Math.round(H * .06)}px "Gochi Hand", cursive`;
    ig.pops.forEach(p => { ctx.globalAlpha = 1 - p.t / .9; ctx.fillStyle = p.color; ctx.fillText(p.text, p.x * W, p.y * H - (reduced ? 0 : p.t * 40)); });
    ctx.globalAlpha = 1;
  }
  function pointTo(e) {
    const r = canvas.getBoundingClientRect();
    ig.target = (e.clientX - r.left) / r.width; clampBear();
  }
  let dragging = false;
  canvas.addEventListener('pointerdown', e => { if (!running || !ig) return; dragging = true; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} pointTo(e); });
  canvas.addEventListener('pointermove', e => { if (dragging && running) pointTo(e); });
  ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, () => { dragging = false; }));
  const KEYMAP = { arrowleft: 'left', arrowright: 'right', a: 'left', d: 'right' };
  window.addEventListener('keydown', e => {
    const k = KEYMAP[e.key.toLowerCase()];
    if (current !== 'iglu' || !running || !k) return;
    e.preventDefault(); keys[k] = true;
  });
  window.addEventListener('keyup', e => { const k = KEYMAP[e.key.toLowerCase()]; if (k) { keys[k] = false; if (ig) ig.target = ig.x; } });
  window.addEventListener('blur', () => { keys.left = keys.right = false; });

  /* ---------- Pack-Memory: Level für Level, bis die Herzen weg sind ---------- */
  const NAME = { stiefel: 'Stiefel', skihose: 'Skihose', schianzug: 'Schianzug', muetze: 'Mütze', handschuhe: 'Handschuhe',
    socken: 'Zwei Paar Socken', unterwaesche: 'Warme Unterwäsche', handtuch: 'Handtuch für die Sauna', rucksack: 'Rucksack' };
  const thing = id => id.replace(/-[ab]$/, '');
  const LABEL = new Proxy({}, { get: (_, id) => NAME[thing(id)] });
  const PAW = '<svg viewBox="0 0 60 60" aria-hidden="true"><g fill="#56a82e" stroke="#1f5a2c" stroke-width="2"><ellipse cx="30" cy="40" rx="14" ry="12"/><ellipse cx="13" cy="25" rx="6" ry="7.5"/><ellipse cx="23" cy="14" rx="6" ry="7.5"/><ellipse cx="37" cy="14" rx="6" ry="7.5"/><ellipse cx="47" cy="25" rx="6" ry="7.5"/></g></svg>';
  const cardsEl = $('#cards'), memSay = $('#memSay'), levelup = $('#levelup');
  const SLIP = ['Die kanntest du schon!', 'Hoppla, die war schon offen!', 'Oh, die hast du schon gesehen!'];
  let mem = null, cardEls = [], lives = 0, lostAt = -1;
  function startMemory() {
    lives = Memory.LIVES;
    levelup.hidden = true;
    memLevel(1);
  }
  function memLevel(level) {
    mem = Memory.newGame(Math.random, level);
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
    memSay.textContent = level === 1 ? 'Level 1: Finde alle Paare!' : `Level ${level}: ${mem.cards.length} Karten!`;
    lostAt = -1;
    layoutCards();
    renderCards();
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
    stat.innerHTML = '<small>Level</small><span id="level"></span><span class="hearts" id="hearts"></span>';
    $('#level').textContent = mem.level;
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
      renderCards();
      chime([76, 81, 88], .07, .14);
      if (Memory.won(mem)) later(levelDone, 600);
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
    const lvl = mem.level;
    finish('memory-level', lvl, lvl === 1 ? 'Du hast Level 1 gespielt.' : `Du bist bis Level ${lvl} gekommen!`);
  }
})();
