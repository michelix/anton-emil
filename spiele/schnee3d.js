/* Schneeballschlacht 3D: Duell von der Seite, allein gegen den Grinch oder Anton gegen Emil (Ablauf, Eingabe, Sound und HUD).
   Erster Tipp hält den Pfeil an, zweiter Tipp hält die Stärke an und wirft. Danach ist die andere Seite dran.
   Fünf Runden mit eigenem Hindernis (Schnee3DLogic.ROUNDS). Gegen den Grinch endet das Spiel mit der ersten verlorenen Runde,
   bei Anton gegen Emil gewinnt, wer zuerst 3 Runden (Sterne) hat.
   Brücke zu ui.js: window.Schnee3D = { supported(), start({container, player, versus, reducedMotion, onEnd({versus, won, round, winner, stars}), onFail}), pause(on), stop() }
   Logik (Pfeil, Wurfbahn, Treffer) steckt in schnee3d-logic.js, Welt und Figuren in schnee3d-scene.js. */
import * as THREE from '../vendor/three/three.module.min.js';
import { createWorld, fitDuellCamera, loadModels, makeGrinch, makeFlocke, makeKid, makeIceWall, makeSnowball, makeSplash, DUELL_Z } from './schnee3d-scene.js';

const L = window.Schnee3DLogic;
const FACES = { anton: 'img/anton-gesicht.jpg', emil: 'img/emil-gesicht.jpg' };
const NAMES = { anton: 'Anton', emil: 'Emil' };
const MUTE_KEY = 'spiele:stumm';
const INTRO = 1.8;            // Sekunden: Name der Runde, dann schwenkt der Pfeil
const GRINCH_FACE = 'img/grinch.jpg';
const TAP_GAP = 0.25;         // so lange nach dem Anhalten zählt kein zweiter Tipp (Doppeltippen)
const WINDUP = 0.2;           // Sekunden vom Tipp bis zum Loslassen
const ARROW_LEN = 2.4;        // Länge des Pfeils in Metern
const store = window.Core ? Core.safeStore(window) : null;
const isMuted = () => { try { return store && store.getItem(MUTE_KEY) === '1'; } catch (_) { return false; } };

/* ---------- WebGL vorhanden? ---------- */
let glOk = null;
function supported() {
  if (glOk !== null) return glOk;
  try {
    const c = document.createElement('canvas');
    const g = window.WebGL2RenderingContext && c.getContext('webgl2');   // three r188 braucht WebGL2
    glOk = !!g;
    const lose = g && g.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
  } catch (_) { glOk = false; }
  return glOk;
}

/* ---------- Töne: echte CC0-Aufnahmen (Kenney, siehe sounds/LICENSE.md), als AudioBuffer ---------- */
const SOUND_FILES = ['wurf', 'knapp', 'schritt', 'treffer', 'boden', 'gold', 'grinch', 'aua', 'welle'];
// Ereignis → [Datei, Lautstärke, Tonhöhe]; Tonhöhe wird je Abspielen leicht gewürfelt
const SOUND_MAP = {
  wurf: ['wurf', 0.9, 1], grinchflug: ['wurf', 0.35, 0.75], grinch: ['grinch', 0.7, 1],
  treffer: ['treffer', 0.9, 1], boden: ['boden', 0.8, 1], gold: ['gold', 0.9, 1], funkel: ['gold', 0.5, 1.25],
  aua: ['aua', 0.9, 1], splat: ['treffer', 0.9, 0.7], klick: ['schritt', 0.8, 1.3], knapp: ['knapp', 0.8, 1], welle: ['welle', 0.8, 1]
};
// iOS: der AudioContext muss in der Berührung selbst (Start-Knopf) entstehen oder weiterlaufen; ui.js ruft warmUp() dort auf
let preAc = null;
function warmUp() {
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  try {
    if (!preAc || preAc.state === 'closed') preAc = new C();
    if (preAc.state !== 'running') preAc.resume().catch(() => {});
  } catch (_) {}
}
function createSound(muted) {
  const C = window.AudioContext || window.webkitAudioContext;
  const none = () => {};
  const dummy = { unlock: none, setMuted: none, pause: none, close: none, play: none, state: 'none' };
  if (!C) return dummy;
  let ac;
  try { if (preAc && preAc.state !== 'closed') { ac = preAc; preAc = null; } else ac = new C(); } catch (_) { return dummy; }
  const master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
  const buffers = {};
  const inflight = {}, tries = {};
  let closed = false, isMuted = !!muted;
  // Erst nach der ersten Berührung laden (iOS-Autoplay); jedes Geräusch nur einmal, bei Fehler ein zweiter Versuch
  function load() {
    SOUND_FILES.forEach(n => {
      if (buffers[n] || inflight[n] || (tries[n] || 0) >= 2) return;
      inflight[n] = true; tries[n] = (tries[n] || 0) + 1;
      fetch(new URL(`../sounds/${n}.mp3`, import.meta.url))
        .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(d => new Promise((ok, no) => ac.decodeAudioData(d, ok, no)))
        .then(b => { buffers[n] = b; inflight[n] = false; })
        .catch(() => { inflight[n] = false; });   // fehlt ein Geräusch, bleibt es still
    });
  }
  function play(name, o = {}) {
    const m = SOUND_MAP[name];
    if (!m || isMuted || closed || ac.state !== 'running' || !buffers[m[0]]) return;
    const src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = buffers[m[0]];
    src.playbackRate.value = (o.rate || m[2]) * (0.94 + Math.random() * 0.12);
    g.gain.value = o.volume !== undefined ? o.volume : m[1];
    src.connect(g); g.connect(master); src.start();
  }
  return {
    unlock() { if (closed) return; load(); if (ac.state !== 'running') ac.resume().catch(() => {}); },
    setMuted(on) { isMuted = !!on; master.gain.setTargetAtTime(on ? 0 : 0.5, ac.currentTime, 0.02); },
    play,
    pause(on) { if (ac.state !== 'closed') (on ? ac.suspend() : ac.resume()).catch(() => {}); },
    close() { closed = true; if (ac.state !== 'closed') ac.close().catch(() => {}); },
    get state() { return ac.state; }
  };
}

/* ---------- Spiel ---------- */
let game = null;
const dbg = { frames: 0, loops: 0, disposed: 0 };

function createGame(opts, renderer) {
  const container = opts.container;
  container.querySelectorAll('.s3d-still').forEach(c => c.remove());
  const versus = !!opts.versus;                    // Anton (links) gegen Emil (rechts)
  const player = versus ? 'anton' : NAMES[opts.player] ? opts.player : 'anton';
  const foe = versus ? 'kind' : 'grinch';
  const names = { links: NAMES[player], rechts: versus ? 'Emil' : 'Grinch' };
  const reduced = !!opts.reducedMotion;
  const $ = n => container.querySelector(`[data-s3d=${n}]`);
  const hud = {
    links: $('linksHearts'), rechts: $('rechtsHearts'), nameL: $('linksName'), nameR: $('rechtsName'), faceL: $('face'), faceR: $('rechtsFace'),
    arrow: $('arrow'), fill: $('fill'), round: $('round'),
    tip: $('tip'), banner: $('banner'), pops: $('pops'), mute: $('mute')
  };
  const canvas = renderer.domElement;
  canvas.className = 's3d-canvas'; canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Spielfeld: Tippen oder Leertaste hält zuerst den Pfeil an, danach die Stärke, dann fliegt der Schneeball.');
  container.prepend(canvas);
  container.classList.remove('paused');
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));

  /* --- Welt und Figuren --- */
  const world = createWorld(THREE, { reducedMotion: reduced, duell: true });
  const { scene, camera } = world;
  const place = (obj, x, z, rotY, scale) => { obj.position.set(x, world.groundY(x, z), z); obj.rotation.y = rotY; obj.scale.setScalar(scale); scene.add(obj); return obj; };
  const kidAt = (who, side) => place(makeKid(THREE, null, models, who), -L.DIR[side] * L.SIDE, DUELL_Z, L.DIR[side] * (Math.PI / 2 - 0.5), 1.1);
  const figur = {
    links: kidAt(player, 'links'),
    rechts: versus ? kidAt('emil', 'rechts') : place(makeGrinch(THREE, models), L.SIDE, DUELL_Z, -Math.PI / 2 + 0.5, 1.2)
  };
  // beim Grinch steht Flocke im Weg, bei Anton gegen Emil schaut er hinten als Schiedsrichter zu
  const flocke = versus ? place(makeFlocke(THREE, models), 1.5, DUELL_Z - 2.6, -0.1, 0.75) : place(makeFlocke(THREE, models), L.FLOCKE.x, DUELL_Z, -0.2, 0.62);
  if (hud.faceL) hud.faceL.src = FACES[player];
  if (hud.faceR) hud.faceR.src = versus ? FACES.emil : GRINCH_FACE;
  let wall = null;                                 // Eismauer der Runde (Runde 1: Iglu)
  // Flocken, die mit dem Wind ziehen, damit man ihn sieht
  const windGeo = new THREE.BufferGeometry(), windMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.85, depthWrite: false });
  windGeo.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 90 }, () => [(Math.random() - 0.5) * 14, Math.random() * 7, DUELL_Z + (Math.random() - 0.5) * 4]).flat(), 3));
  const windSnow = new THREE.Points(windGeo, windMat); windSnow.frustumCulled = false; windSnow.visible = false; scene.add(windSnow);

  /* --- Zustand ---
     phase: intro → winkel → staerke → wurf (ausholen) → flug → nach → (andere Seite) winkel oder grinch (ausholen) → flug → nach …
     Herzen einer Seite leer → rundenende → intro der nächsten Runde oder over */
  let alive = true, paused = false, raf = 0, last = 0, looping = false;
  let t = 0, phase = 'intro', phaseT = 0;
  let turn = 'links', starter = 'links', roundNo = 0, round = L.ROUNDS[0], wind = 0;
  let angle = L.ANGLE_MIN, power = 0, throws = 0, grinchThrows = 0, forcedHit = null;
  const hearts = { links: L.HEARTS, rechts: L.HEARTS }, stars = { links: 0, rechts: 0 };
  let runs = { links: { n: 0, golden: false }, rechts: { n: 0, golden: false } };
  const hitAt = { links: -9, rechts: -9, flocke: -9 };       // Zeitpunkt des letzten Treffers (für die Animation)
  let ball = null, thrower = null, thrownAt = -9, winner = null, shakeUntil = -1, bannerUntil = -1, ended = false;
  const splashes = [], pops = [], camBase = new THREE.Vector3(), tmp = new THREE.Vector3();
  const sound = createSound(isMuted());
  sound.unlock();

  function go(p) { phase = p; phaseT = 0; showTip(); }
  function showTip() {
    if (!hud.tip) return;
    const who = versus ? names[turn] + ': ' : 'Tippen: ', gold = runs[turn].golden;
    const text = { winkel: who + (versus ? 'Pfeil anhalten!' : 'Pfeil anhalten'), staerke: who + (gold ? 'goldener Wurf!' : 'werfen!'), grinch: 'Achtung, der Grinch wirft!' }[phase];
    if (text !== undefined) hud.tip.textContent = text; else if (phase !== 'flug') hud.tip.textContent = '';
  }
  // Runde aufbauen: Hindernis, Herzen, Anzeige
  function setRound(i) {
    roundNo = i; round = L.ROUNDS[i]; wind = 0;
    if (ball) { scene.remove(ball.mesh); ball = null; }
    if (wall) { scene.remove(wall); wall.userData.dispose(); wall = null; }
    world.showIgloo(round.kind === 'iglu');
    if (round.kind !== 'iglu') {
      wall = makeIceWall(THREE, L.wallParts(round, 0), L.WALL_HALF);
      wall.position.set(0, 0, DUELL_Z); scene.add(wall);
    }
    hearts.links = hearts.rechts = L.HEARTS;
    runs = { links: { n: 0, golden: false }, rechts: { n: 0, golden: false } };
    showHearts('links'); showHearts('rechts');
    turn = starter;
    banner(`Runde ${i + 1}: ${round.name}`, INTRO - 0.2, 'small');
    showRound(); go('intro');
  }
  function showRound() {
    if (!hud.round) return;
    const arrow = wind > 0 ? '→' : '←', strong = Math.abs(wind) > 1;
    hud.round.textContent = `Runde ${roundNo + 1} von ${L.ROUNDS.length}` + (wind ? ` · ${strong ? 'Starker Wind' : 'Wind'} ${strong ? arrow + arrow : arrow}` : '');
  }
  function startTurn(side) {
    turn = side; wind = L.windFor(round); showRound();
    if (side === 'rechts' && !versus) { sound.play('grinch'); go('grinch'); } else go('winkel');
  }
  function splash(x, y, color, count) {
    const sp = makeSplash(THREE, tmp.set(x, Math.max(0.05, y), DUELL_Z), color, { reducedMotion: reduced, count: reduced ? 10 : count });
    scene.add(sp.object); splashes.push(sp);
  }
  // Punkt der Spielebene → Pixel im Spielfeld
  function toScreen(x, y) {
    tmp.set(x, y, DUELL_Z).project(camera);
    return { x: (tmp.x + 1) / 2 * container.clientWidth, y: (1 - tmp.y) / 2 * container.clientHeight };
  }
  function pop(x, y, text, cls) {
    if (!hud.pops) return;
    const p = toScreen(x, y), el = document.createElement('span');
    el.className = 's3d-pop ' + (cls || ''); el.textContent = text;
    const half = Math.min(90, container.clientWidth / 4);
    el.style.left = Math.max(half, Math.min(container.clientWidth - half, p.x)) + 'px'; el.style.top = p.y + 'px';
    hud.pops.append(el); pops.push({ el, born: t });
  }
  function banner(text, secs = 1.4, cls = '') {
    if (!hud.banner) return;
    hud.banner.textContent = text; hud.banner.className = 's3d-banner ' + cls;
    void hud.banner.offsetWidth; hud.banner.classList.add('show');
    bannerUntil = t + secs;
  }
  function showHearts(who, lost) {
    const el = hud[who]; if (!el) return;
    el.setAttribute('role', 'img'); el.setAttribute('aria-label', `${hearts[who]} von ${L.HEARTS} Herzen`);
    const nameEl = who === 'links' ? hud.nameL : hud.nameR;
    if (nameEl) nameEl.textContent = names[who] + (stars[who] ? ' ' + '★'.repeat(stars[who]) : '');
    el.replaceChildren(...Array.from({ length: L.HEARTS }, (_, i) => {
      const h = document.createElement('i'); h.textContent = '♥';
      if (i >= hearts[who]) h.className = lost && i < hearts[who] + lost ? 'gone lost' : 'gone';
      return h;
    }));
  }
  function drawArrow() {
    if (!hud.arrow) return;
    const on = phase === 'winkel' || phase === 'staerke' || phase === 'wurf';
    hud.arrow.classList.toggle('on', on);
    if (!on) return;
    const a = angle * Math.PI / 180, hand = L.HAND[turn], p = toScreen(hand.x, hand.y);
    const q = toScreen(hand.x + Math.cos(a) * ARROW_LEN * L.DIR[turn], hand.y + Math.sin(a) * ARROW_LEN);
    const len = Math.hypot(q.x - p.x, q.y - p.y), rot = Math.atan2(q.y - p.y, q.x - p.x);
    hud.arrow.style.transform = `translate(${p.x}px,${p.y - 40}px) rotate(${rot}rad) scale(${len / 200})`;
    hud.arrow.classList.toggle('gold', runs[turn].golden);
    hud.fill.setAttribute('width', String(phase === 'winkel' ? 0 : 8 + 184 * power));
  }
  function setMute(on) {
    try { if (store) store.setItem(MUTE_KEY, on ? '1' : '0'); } catch (_) {}
    sound.setMuted(on);
    if (hud.mute) { hud.mute.setAttribute('aria-pressed', String(on)); hud.mute.setAttribute('aria-label', on ? 'Ton an' : 'Ton aus'); hud.mute.classList.toggle('off', on); }
  }
  setMute(isMuted());

  /* --- Größe und Drehen --- */
  function size() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    fitDuellCamera(camera, w / h);
    camBase.copy(camera.position);
    drawArrow();
  }
  size();
  const ro = window.ResizeObserver ? new ResizeObserver(size) : null;
  if (ro) ro.observe(container);
  window.addEventListener('resize', size);
  window.addEventListener('orientationchange', size);

  /* --- Eingabe: ein Tipp, je nach Phase --- */
  function tap(fixed) {
    if (paused) return;
    if (phase === 'winkel') {
      if (typeof fixed === 'number') angle = fixed;
      sound.play('klick'); go('staerke');
    } else if (phase === 'staerke' && (phaseT >= TAP_GAP || typeof fixed === 'number')) {
      if (typeof fixed === 'number') power = fixed;
      throws++; go('wurf');
    }
  }
  function onDown(e) {                       // schon beim Berühren, damit das Anhalten genau ist
    if (paused) return;
    sound.unlock();
    if (e.button > 0 || e.isPrimary === false) return;
    e.preventDefault();
    try { canvas.focus({ preventScroll: true }); } catch (_) {}
    tap();
  }
  function onGesture() { if (!paused) sound.unlock(); }   // iOS entsperrt Ton erst bei touchend/click zuverlässig
  function onKey(e) {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (paused || e.repeat) return;          // gedrückt halten zählt nur einmal
    sound.unlock(); tap();
  }
  function onMute() { if (!paused) sound.unlock(); setMute(!isMuted()); }
  function onLost(e) {
    e.preventDefault();
    glOk = false;
    const cb = opts.onFail;
    stopGame();
    if (cb) cb();
  }
  canvas.addEventListener('pointerdown', onDown);
  ['pointerup', 'touchend', 'click'].forEach(ev => canvas.addEventListener(ev, onGesture));
  canvas.addEventListener('keydown', onKey);
  canvas.addEventListener('webglcontextlost', onLost);
  if (hud.mute) hud.mute.addEventListener('click', onMute);

  /* --- Würfe --- */
  const context = () => ({ from: turn, foe, round, wind });
  function release(v) {
    const start = L.HAND[turn], byGrinch = turn === 'rechts' && !versus;
    const kind = byGrinch ? 'enemy' : runs[turn].golden ? 'golden' : 'own';
    const mesh = makeSnowball(THREE, kind);
    mesh.scale.setScalar(L.BALL_R * (kind === 'golden' ? 1.35 : 1) / mesh.userData.radius);
    mesh.position.set(start.x, start.y, DUELL_Z); scene.add(mesh);
    ball = { kind, ctx: context(), mesh, p: { x: start.x, y: start.y }, v, t0: t, n: 0 };
    thrower = turn; thrownAt = t;
    sound.play(byGrinch ? 'grinchflug' : 'wurf');
    go('flug');
  }
  function stepFlight(dt) {
    let hit = null;
    // feste Schritte ab dem Loslassen: gleiche Bahn wie in L.simulate, bei jeder Bildrate
    while (!hit && ball.t0 + (ball.n + 1) * L.STEP <= t) {
      ball.n++;
      L.stepBall(ball, L.STEP, ball.ctx.wind);
      hit = L.hitTest(ball.p, ball.ctx, ball.t0 + ball.n * L.STEP);
    }
    ball.mesh.position.set(ball.p.x, ball.p.y, DUELL_Z);
    ball.mesh.rotation.x += dt * 8; ball.mesh.rotation.z += dt * 5;
    if (hit) landed(hit);
  }
  function landed(hit) {
    const { ctx: { from }, kind, p } = ball, target = L.other(from), byGrinch = kind === 'enemy', scored = hit === target;
    scene.remove(ball.mesh); ball = null;
    splash(p.x, p.y, byGrinch ? 0x8fe05a : kind === 'golden' ? 0xffd45a : 0xffffff, kind === 'golden' ? 40 : 26);
    if (scored) {
      const lost = Math.min(hearts[hit], kind === 'golden' ? 2 : 1);
      hearts[hit] -= lost; hitAt[hit] = t; showHearts(hit, lost);
      splash(p.x, p.y, 0xffffff, 20);
      if (!reduced) shakeUntil = t + 0.3;
      if (kind === 'golden') { pop(p.x, p.y + 0.6, 'Goldtreffer!', 'gold'); sound.play('gold'); }
      else if (byGrinch) { pop(p.x, p.y + 0.6, 'Huch!', 'ouch'); sound.play('splat'); }
      else { pop(p.x, p.y + 0.6, 'Treffer!', 'good'); sound.play('treffer'); }
    } else if (hit === 'flocke') {
      hitAt.flocke = t; sound.play('aua'); banner('Aua, ich bin\'s doch, Flocke!', 1.3, 'small');
    } else {
      sound.play('boden');
      if (byGrinch) { pop(p.x, p.y + 0.6, 'Daneben!', 'good'); sound.play('knapp'); }
      else pop(p.x, p.y + 0.5, hit === 'hindernis' ? (round.kind === 'iglu' ? 'Iglu!' : 'Eisblock!') : p.x * L.DIR[from] < L.SIDE ? 'Zu kurz!' : 'Zu weit!', 'ouch');
    }
    if (!byGrinch) {                            // zwei Treffer in Folge: goldener Schneeball
      runs[from] = L.streak(runs[from], scored);
      if (runs[from].golden && hearts[target] > 0) { banner(versus ? `Goldener Schneeball für ${names[from]}!` : 'Goldener Schneeball!', 1.3, 'small'); sound.play('funkel'); }
    }
    go('nach');
  }
  /* --- Rundenende --- */
  function endRound() {
    const side = hearts.rechts <= 0 ? 'links' : 'rechts';
    if (versus) { stars[side]++; showHearts(side); }
    const done = versus ? stars[side] >= L.STARS_TO_WIN : side === 'rechts' || roundNo === L.ROUNDS.length - 1;
    winner = side;
    if (done) {
      go('over');
      const won = versus || side === 'links';
      banner(versus ? `${names[side]} gewinnt!` : won ? 'Alle Runden geschafft!' : 'Der Grinch gewinnt!', 99);
      if (won) fanfare(4); else sound.play('grinch');
    } else {
      go('rundenende');
      banner(versus ? `Runde für ${names[side]}!` : `Runde ${roundNo + 1} geschafft!`, 1.5);
      fanfare(2);
    }
  }
  function fanfare(n) { for (let i = 0; i < n; i++) setTimeout(() => { if (alive) sound.play('gold', { rate: 1 + i * 0.12 }); }, i * 140); }

  /* --- Ablauf --- */
  function step(dt) {
    t += dt; phaseT += dt;
    world.update(t);
    if (wall) wall.position.y = L.windowShift(round, t);
    if (phase === 'intro') { if (phaseT >= INTRO) startTurn(starter); }
    else if (phase === 'winkel') angle = L.angleAt(phaseT);
    else if (phase === 'staerke') power = L.powerAt(phaseT);
    else if (phase === 'wurf') { if (phaseT >= WINDUP) release(L.velocity(turn, angle, power)); }
    else if (phase === 'grinch') {
      if (phaseT >= 1.05) {
        const hit = forcedHit !== null ? forcedHit : L.grinchHits(grinchThrows, round);
        forcedHit = null; grinchThrows++;
        const p = L.plan(hit ? ['links'] : ['boden', 'hindernis'], context(), t) || { angle: 50, power: 0.4 };
        release(L.velocity(turn, p.angle, p.power));
      }
    } else if (phase === 'flug') stepFlight(dt);
    else if (phase === 'nach') {
      if (hearts.links <= 0 || hearts.rechts <= 0) { if (phaseT > 0.5) endRound(); }
      else if (phaseT > 1) startTurn(L.other(turn));
    } else if (phase === 'rundenende' && phaseT > 1.7) {
      if (versus) starter = L.other(starter);       // abwechselnd anfangen ist gerecht
      setRound(roundNo + 1);
    }

    // Figuren
    const show = phase === 'over' || phase === 'rundenende', loser = show ? L.other(winner) : null;
    for (const side of ['links', 'rechts']) {
      const f = figur[side], hitT = t - hitAt[side], isGrinch = side === 'rechts' && !versus, since = t - thrownAt;
      if (isGrinch) {
        if (hitT < 1 || loser === side) f.userData.anim(hitT, 'hit');
        else if (phase === 'grinch' && phaseT >= 0.5) f.userData.anim(phaseT - 0.5, 'throw');
        else if (thrower === side && since < 0.33) f.userData.anim(0.55 + since, 'throw');
        else f.userData.anim(t, 'idle');
      } else if (hitT < 1.1 || (loser === side && hitT < 2)) f.userData.anim(t, 'snowed');
      else if (phase === 'wurf' && turn === side) f.userData.anim(phaseT, 'throw');
      else if (thrower === side && since < 0.3) f.userData.anim(WINDUP + since, 'throw');
      else f.userData.anim(t, 'idle');
    }
    const cheer = (show && !(winner === 'rechts' && !versus)) || t - hitAt.rechts < 1.2 || (versus && t - hitAt.links < 1.2);
    if (t - hitAt.flocke < 1) flocke.userData.anim(t - hitAt.flocke, 'hit');
    else flocke.userData.anim(t, cheer ? 'throw' : 'idle');     // Flocke winkt bei einem Treffer

    windSnow.visible = wind !== 0;
    if (wind) {
      const a = windGeo.attributes.position.array;
      for (let i = 0; i < a.length; i += 3) {
        a[i] += wind * dt * 2.4; a[i + 1] -= dt * 0.5;
        if (a[i] > 7) a[i] -= 14; else if (a[i] < -7) a[i] += 14;
        if (a[i + 1] < 0) a[i + 1] += 7;
      }
      windGeo.attributes.position.needsUpdate = true;
    }
    for (let i = splashes.length - 1; i >= 0; i--) if (!splashes[i].update(dt)) splashes.splice(i, 1);
    camera.position.copy(camBase);
    if (t < shakeUntil) { const k = (shakeUntil - t) / 0.3; camera.position.x += Math.sin(t * 61) * 0.06 * k; camera.position.y += Math.sin(t * 47) * 0.05 * k; }
    for (let i = pops.length - 1; i >= 0; i--) if (t - pops[i].born > 1) { pops[i].el.remove(); pops.splice(i, 1); }
    if (hud.banner && bannerUntil >= 0 && t > bannerUntil) { hud.banner.classList.remove('show'); bannerUntil = -1; }
    drawArrow();
  }
  function frame(now) {
    raf = 0;
    if (!alive || paused) { if (looping) { looping = false; dbg.loops--; } return; }
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    step(dt);
    renderer.render(scene, camera);
    dbg.frames++;
    if (phase === 'over' && phaseT > 1.6) {   // kurz das Ergebnis zeigen, dann Flockes Dialog (finish in ui.js)
      looping = false; dbg.loops--;
      if (!ended) { ended = true; freeze(); if (opts.onEnd) opts.onEnd({ versus, won: winner === 'links', round: roundNo + 1, winner: winner === 'links' ? player : versus ? 'emil' : 'grinch', stars: { ...stars } }); }
      return;
    }
    raf = requestAnimationFrame(frame);
  }
  function loop() {
    if (looping || !alive) return;
    looping = true; dbg.loops++;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  setRound(0);
  renderer.render(scene, camera);
  loop();

  // letztes Bild als 2D-Kopie stehen lassen (gleicher Task wie das Rendern, Puffer ist noch da)
  function freeze() {
    try {
      const still = document.createElement('canvas');
      still.className = 's3d-canvas s3d-still'; still.width = canvas.width; still.height = canvas.height;
      renderer.render(scene, camera);
      still.getContext('2d').drawImage(canvas, 0, 0);
      still.setAttribute('aria-hidden', 'true');
      container.prepend(still);
    } catch (_) {}
  }
  function pause(on) {
    if (!alive || paused === !!on) return;
    paused = !!on;
    container.classList.toggle('paused', paused);
    sound.pause(paused);
    if (paused) { cancelAnimationFrame(raf); raf = 0; if (looping) { looping = false; dbg.loops--; } }
    else if (!ended) loop();          // auch im Ergebnis-Moment weiter, damit onEnd sicher kommt
  }
  function stopGame() {
    if (!alive) return;
    alive = false;
    cancelAnimationFrame(raf); raf = 0;
    if (looping) { looping = false; dbg.loops--; }
    canvas.removeEventListener('pointerdown', onDown);
    ['pointerup', 'touchend', 'click'].forEach(ev => canvas.removeEventListener(ev, onGesture));
    canvas.removeEventListener('keydown', onKey);
    canvas.removeEventListener('webglcontextlost', onLost);
    if (hud.mute) hud.mute.removeEventListener('click', onMute);
    window.removeEventListener('resize', size);
    window.removeEventListener('orientationchange', size);
    if (ro) ro.disconnect();
    if (ended) setTimeout(sound.close, 1500); else sound.close();   // Fanfare am Ende ausklingen lassen
    if (ball) { scene.remove(ball.mesh); ball = null; }
    if (wall) { wall.userData.dispose(); wall = null; }
    windGeo.dispose(); windMat.dispose();
    splashes.forEach(s => s.dispose()); splashes.length = 0;
    pops.forEach(p => p.el.remove()); pops.length = 0;
    if (hud.arrow) hud.arrow.classList.remove('on');
    if (hud.tip) hud.tip.textContent = '';
    if (hud.round) hud.round.textContent = '';
    if (hud.banner) { hud.banner.classList.remove('show'); hud.banner.textContent = ''; }
    container.classList.remove('paused');
    world.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    dbg.disposed++;
    if (game && game.stop === stopGame) game = null;
  }
  return {
    pause, stop: stopGame,
    get state() { return { phase, t, turn, round: roundNo + 1, wind, angle, power, throws, links: hearts.links, rechts: hearts.rechts, stars: { ...stars }, golden: runs[turn].golden, ball: ball ? ball.kind : null, versus, paused, audio: sound.state, models: !!models, tris: renderer.info.render.triangles, calls: renderer.info.render.calls }; },
    _tap: tap,
    _grinch(hit) { forcedHit = hit; },
    _hearts(l, r) { hearts.links = l; hearts.rechts = r; showHearts('links'); showHearts('rechts'); },
    _round(n) { setRound(n - 1); },
    _shoot(want) {                  // wirft so, dass das Gewünschte getroffen wird; false, wenn es gerade nicht geht
      const p = phase === 'winkel' && L.plan([want], context(), t + WINDUP + 0.02);
      if (!p) return false;
      tap(p.angle); tap(p.power); return true;
    }
  };
}

function start(opts) {
  stop();
  if (!opts || !opts.container || !supported()) return false;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); }
  catch (_) { glOk = false; return false; }
  lastContainer = opts.container;
  try { game = createGame(opts, renderer); }
  catch (e) { try { renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); } catch (_) {} game = null; console.warn('Schnee3D', e); return false; }
  return true;
}
let lastContainer = null;
function stop() {
  // erster Aufruf beendet das Spiel (Standbild bleibt hinter dem Ende-Dialog), der nächste räumt das Standbild weg
  if (game) { game.stop(); game = null; return; }
  if (lastContainer) lastContainer.querySelectorAll('.s3d-still').forEach(c => c.remove());
}
function pause(on) { if (game) game.pause(on); }

// Figuren laden, bevor das Spiel startbar ist (ui.js zeigt so lange „Gleich geht's los…“); null = Code-Figuren
// Hängt der Download (> 4 s), starten wir trotzdem mit Code-Figuren statt gar nicht (ui.js gibt nach 6 s auf)
const MODEL_WAIT_MS = 4000;
const models = await Promise.race([
  loadModels(THREE),
  new Promise(res => setTimeout(() => { console.warn('Schnee3D: Figuren laden zu langsam, nehme Code-Figuren'); res(null); }, MODEL_WAIT_MS))
]);

window.Schnee3D = {
  supported, start, stop, pause, warmUp,
  get _frames() { return dbg.frames; },
  get _loops() { return dbg.loops; },
  get _disposed() { return dbg.disposed; },
  get _state() { return game ? game.state : null; },
  // nur für Tests: Tipp mit festem Wert, Ausgang des nächsten Grinch-Wurfs, Herzen setzen
  _tap(angle, power) { if (game) game._tap(angle, power); },
  _grinch(hit) { if (game) game._grinch(hit); },
  _hearts(links, rechts) { if (game) game._hearts(links, rechts); },
  _round(n) { if (game) game._round(n); },
  _shoot(want) { return !!game && game._shoot(want); }
};
document.dispatchEvent(new Event('schnee3d:ready'));
