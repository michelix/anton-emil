/* Schneeballschlacht 3D: Duell gegen den Grinch von der Seite (Ablauf, Eingabe, Sound und HUD).
   Erster Tipp hält den Pfeil an, zweiter Tipp hält die Stärke an und wirft. Danach wirft der Grinch zurück.
   Brücke zu ui.js: window.Schnee3D = { supported(), start({container, player, reducedMotion, onEnd({won, throws}), onFail}), pause(on), stop() }
   Logik (Pfeil, Wurfbahn, Treffer) steckt in schnee3d-logic.js, Welt und Figuren in schnee3d-scene.js. */
import * as THREE from '../vendor/three/three.module.min.js';
import { createWorld, fitDuellCamera, loadModels, makeGrinch, makeFlocke, makeKid, makeSnowball, makeSplash, DUELL_Z } from './schnee3d-scene.js';

const L = window.Schnee3DLogic;
const FACES = { anton: 'img/anton-gesicht.jpg', emil: 'img/emil-gesicht.jpg' };
const NAMES = { anton: 'Anton', emil: 'Emil' };
const MUTE_KEY = 'spiele:stumm';
const INTRO = 1.6;            // Sekunden: „Bereit, …?“, dann schwenkt der Pfeil
const TAP_GAP = 0.25;         // so lange nach dem Anhalten zählt kein zweiter Tipp (Doppeltippen)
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
  const player = NAMES[opts.player] ? opts.player : 'anton';
  const reduced = !!opts.reducedMotion;
  const $ = n => container.querySelector(`[data-s3d=${n}]`);
  const hud = {
    face: $('face'), name: $('name'), kid: $('kidHearts'), grinch: $('grinchHearts'), arrow: $('arrow'), fill: $('fill'),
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
  const kid = place(makeKid(THREE, null, models, player), -L.SIDE, DUELL_Z, Math.PI / 2 - 0.5, 1.1);
  const grinch = place(makeGrinch(THREE, models), L.SIDE, DUELL_Z, -Math.PI / 2 + 0.5, 1.2);
  const flocke = place(makeFlocke(THREE, models), L.TARGETS.flocke[0].x, DUELL_Z, -0.2, 0.62);
  if (hud.face) { hud.face.src = FACES[player]; hud.face.alt = ''; }
  if (hud.name) hud.name.textContent = NAMES[player];

  /* --- Zustand ---
     phase: intro → winkel → staerke → wurf (ausholen) → flug → grinch (ausholen) → grinchflug → winkel … → over */
  let alive = true, paused = false, raf = 0, last = 0, looping = false;
  let t = 0, phase = 'intro', phaseT = 0;
  let angle = L.ANGLE_MIN, power = 0, throws = 0, grinchThrows = 0, forcedHit = null;
  const hearts = { kid: L.HEARTS, grinch: L.HEARTS };
  const hitAt = { kid: -9, grinch: -9, flocke: -9 };       // Zeitpunkt des letzten Treffers (für die Animation)
  let ball = null, released = false, shakeUntil = -1, bannerUntil = -1, ended = false;
  const splashes = [], pops = [], camBase = new THREE.Vector3(), tmp = new THREE.Vector3();
  const sound = createSound(isMuted());
  sound.unlock();

  function go(p) { phase = p; phaseT = 0; showTip(); }
  function showTip() {
    if (!hud.tip) return;
    const text = { winkel: 'Tippen: Pfeil anhalten', staerke: 'Tippen: werfen!', grinch: 'Achtung, der Grinch wirft!' }[phase];
    if (text !== undefined) hud.tip.textContent = text; else if (phase !== 'grinchflug') hud.tip.textContent = '';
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
    el.replaceChildren(...Array.from({ length: L.HEARTS }, (_, i) => {
      const h = document.createElement('i'); h.textContent = '♥';
      if (i >= hearts[who]) h.className = lost && i === hearts[who] ? 'gone lost' : 'gone';
      return h;
    }));
  }
  function drawArrow() {
    if (!hud.arrow) return;
    const on = phase === 'winkel' || phase === 'staerke' || phase === 'wurf';
    hud.arrow.classList.toggle('on', on);
    if (!on) return;
    const a = angle * Math.PI / 180, p = toScreen(L.KID_HAND.x, L.KID_HAND.y);
    const q = toScreen(L.KID_HAND.x + Math.cos(a) * ARROW_LEN, L.KID_HAND.y + Math.sin(a) * ARROW_LEN);
    const len = Math.hypot(q.x - p.x, q.y - p.y), rot = Math.atan2(q.y - p.y, q.x - p.x);
    hud.arrow.style.transform = `translate(${p.x}px,${p.y - 40}px) rotate(${rot}rad) scale(${len / 200})`;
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
      throws++; released = false; go('wurf');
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
  function release(from, start, v) {
    const mesh = makeSnowball(THREE, from === 'kid' ? 'own' : 'enemy');
    mesh.scale.setScalar(L.BALL_R / mesh.userData.radius);
    mesh.position.set(start.x, start.y, DUELL_Z); scene.add(mesh);
    ball = { from, mesh, p: { x: start.x, y: start.y }, v };
    sound.play(from === 'kid' ? 'wurf' : 'grinchflug');
  }
  function stepFlight(dt) {
    let hit = null;
    for (let left = dt; left > 0 && !hit; left -= 1 / 120) {       // kleine Schritte: gleiche Bahn bei jeder Bildrate
      const a = { x: ball.p.x, y: ball.p.y };
      L.stepBall(ball, Math.min(left, 1 / 120));
      hit = L.hitTest(a, ball.p, ball.from);
    }
    ball.mesh.position.set(ball.p.x, ball.p.y, DUELL_Z);
    ball.mesh.rotation.x += dt * 8; ball.mesh.rotation.z += dt * 5;
    if (hit) landed(hit);
  }
  function landed(hit) {
    const { from, p } = ball;
    scene.remove(ball.mesh); ball = null;
    splash(p.x, p.y, from === 'grinch' ? 0x8fe05a : 0xffffff, 26);
    if (hit === 'kid' || hit === 'grinch') {
      hearts[hit]--; hitAt[hit] = t; showHearts(hit, true);
      splash(p.x, p.y, 0xffffff, 20);
      if (!reduced) shakeUntil = t + 0.3;
      if (hit === 'grinch') { pop(p.x, p.y + 0.6, 'Treffer!', 'good'); sound.play('treffer'); }
      else { pop(p.x, p.y + 0.6, 'Huch!', 'ouch'); sound.play('splat'); }
    } else if (hit === 'flocke') {
      hitAt.flocke = t; sound.play('aua'); banner('Aua, ich bin\'s doch, Flocke!', 1.3, 'small');
    } else {
      sound.play('boden');
      if (from === 'grinch') { pop(p.x, p.y + 0.6, 'Daneben!', 'good'); sound.play('knapp'); }
      else pop(p.x, p.y + 0.5, hit === 'iglu' ? 'Iglu!' : p.x < L.SIDE ? 'Zu kurz!' : 'Zu weit!', 'ouch');
    }
    go(from === 'kid' ? 'nachKind' : 'nachGrinch');
  }
  function finishDuel() {
    const won = hearts.grinch <= 0;
    go('over');
    banner(won ? 'Gewonnen!' : 'Der Grinch gewinnt!', 99, won ? 'big' : '');
    if (won) [0, 1, 2, 3].forEach(i => setTimeout(() => sound.play('gold', { rate: 1 + i * 0.12 }), i * 140));
    else sound.play('grinch');
  }

  /* --- Ablauf --- */
  function step(dt) {
    t += dt; phaseT += dt;
    world.update(t);
    if (phase === 'intro') { if (phaseT >= INTRO) go('winkel'); }
    else if (phase === 'winkel') angle = L.angleAt(phaseT);
    else if (phase === 'staerke') power = L.powerAt(phaseT);
    else if (phase === 'wurf') {
      if (phaseT >= 0.2 && !released) { released = true; release('kid', L.KID_HAND, L.kidVelocity(angle, power)); go('flug'); }
    } else if (phase === 'grinch') {
      if (phaseT >= 1.05) {
        const hit = forcedHit !== null ? forcedHit : L.grinchHits(grinchThrows);
        forcedHit = null; grinchThrows++;
        release('grinch', L.GRINCH_HAND, L.grinchThrow(hit)); go('grinchflug');
      }
    } else if (phase === 'flug' || phase === 'grinchflug') stepFlight(dt);
    else if (phase === 'nachKind') {
      if (hearts.grinch <= 0) { if (phaseT > 0.4) finishDuel(); }
      else if (phaseT > 1.1) { sound.play('grinch'); go('grinch'); }
    } else if (phase === 'nachGrinch') {
      if (hearts.kid <= 0) { if (phaseT > 0.5) finishDuel(); }
      else if (phaseT > 0.9) go('winkel');
    }

    // Figuren
    const over = phase === 'over', won = over && hearts.grinch <= 0;
    if (t - hitAt.kid < 1.1) kid.userData.anim(t, 'snowed');
    else if (phase === 'wurf') kid.userData.anim(phaseT, 'throw');
    else if (phase === 'flug' && phaseT < 0.3) kid.userData.anim(0.2 + phaseT, 'throw');
    else kid.userData.anim(t, 'idle');
    if (won || t - hitAt.grinch < 1) grinch.userData.anim(t - hitAt.grinch, 'hit');
    else if (phase === 'grinch' && phaseT >= 0.5) grinch.userData.anim(phaseT - 0.5, 'throw');
    else if (phase === 'grinchflug' && phaseT < 0.33) grinch.userData.anim(0.55 + phaseT, 'throw');
    else grinch.userData.anim(t, 'idle');
    if (t - hitAt.flocke < 1) flocke.userData.anim(t - hitAt.flocke, 'hit');
    else flocke.userData.anim(t, won || t - hitAt.grinch < 1.2 ? 'throw' : 'idle');     // Flocke winkt bei einem Treffer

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
      if (!ended) { ended = true; freeze(); if (opts.onEnd) opts.onEnd({ won: hearts.grinch <= 0, throws }); }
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
  showHearts('kid'); showHearts('grinch'); showTip();
  banner(`Bereit, ${NAMES[player]}?`, INTRO - 0.2, 'big');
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
    splashes.forEach(s => s.dispose()); splashes.length = 0;
    pops.forEach(p => p.el.remove()); pops.length = 0;
    if (hud.arrow) hud.arrow.classList.remove('on');
    if (hud.tip) hud.tip.textContent = '';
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
    get state() { return { phase, t, angle, power, throws, kid: hearts.kid, grinch: hearts.grinch, ball: !!ball, paused, audio: sound.state, models: !!models, tris: renderer.info.render.triangles, calls: renderer.info.render.calls }; },
    _tap: tap,
    _grinch(hit) { forcedHit = hit; },
    _hearts(k, g) { hearts.kid = k; hearts.grinch = g; showHearts('kid'); showHearts('grinch'); }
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
  _hearts(kid, grinch) { if (game) game._hearts(kid, grinch); }
};
document.dispatchEvent(new Event('schnee3d:ready'));
