/* Schneeballschlacht 3D: Spielablauf, Eingabe, Sound und HUD.
   Brücke zu ui.js: // Figuren laden, bevor das Spiel startbar ist (ui.js zeigt so lange „Gleich geht's los…“); null = Code-Figuren
const models = await loadModels(THREE);

window.Schnee3D = { supported(), start({container, player, reducedMotion, onEnd, onFail}), pause(on), stop() }
   Logik (Punkte, Wurfbahnen, Wellen) steckt in schnee3d-logic.js, Welt und Figuren in schnee3d-scene.js. */
import * as THREE from '../vendor/three/three.module.min.js';
import { createWorld, fitCamera, loadModels, makeGrinch, makeFlocke, makeKid, makeSled, makeSnowball, makeSplash } from './schnee3d-scene.js';

const L = window.Schnee3DLogic;
const FACES = { anton: 'img/anton-gesicht.jpg', emil: 'img/emil-gesicht.jpg' };
const NAMES = { anton: 'Anton', emil: 'Emil' };
const MUTE_KEY = 'spiele:stumm';
const INTRO = 1.8;            // Sekunden: „Bereit, …?“, dann „Los!“ (das Kind sieht man nur von hinten)
const ENEMY_FLIGHT = 1.4;     // Flugzeit der grünen Grinch-Bälle
const BIG = 1.35;             // Figuren etwas größer, damit sie auf dem Handy gut zu treffen sind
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

/* ---------- Töne: alles synthetisch mit WebAudio ---------- */
function createSound(muted) {
  const C = window.AudioContext || window.webkitAudioContext;
  const none = () => {};
  const dummy = { unlock: none, setMuted: none, tick: none, pause: none, close: none, play: none, music: none };
  if (!C) return dummy;
  let ac;
  try { ac = new C(); } catch (_) { return dummy; }
  const master = ac.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ac.destination);
  const musicBus = ac.createGain(); musicBus.gain.value = 0.55; musicBus.connect(master);
  const noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const now = () => ac.currentTime;
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function osc(type, f0, f1, t, a, d, vol, dest = master) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + d);
    env(g, t, a, vol, d); o.connect(g); g.connect(dest); o.start(t); o.stop(t + a + d + 0.05);
    return o;
  }
  function noise(t, dur, vol, type, f0, f1, q = 1) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, dur * 0.3, vol, dur * 0.7); s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  const bell = (m, t, vol = 0.14, d = 0.6) => { osc('sine', hz(m), hz(m), t, 0.005, d, vol); osc('sine', hz(m) * 2.76, hz(m) * 2.76, t, 0.005, d * 0.4, vol * 0.35); };
  // Formant-Stimme: Sägezahn durch zwei Bandpässe (Vokal „ä“), für das Grinch-„Hähä“
  function voice(t, f0, f1, dur, vol, formants) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, 0.02, vol, dur);
    formants.forEach(([f, q, v]) => { const bp = ac.createBiquadFilter(), bg = ac.createGain(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; bg.gain.value = v; o.connect(bp); bp.connect(bg); bg.connect(g); });
    g.connect(master); o.start(t); o.stop(t + dur + 0.08);
  }
  const SFX = {
    whoosh(vol = 0.22) { noise(now(), 0.26, vol, 'bandpass', 350, 1900, 1.4); },
    plopp(vol = 0.3) { const t = now(); noise(t, 0.12, vol, 'lowpass', 1400, 300); osc('sine', 260, 70, t, 0.005, 0.12, vol * 0.9); },
    hit() { const t = now(); SFX.plopp(0.3); bell(96, t + 0.02, 0.12); bell(103, t + 0.09, 0.1); },
    golden() { const t = now(); SFX.plopp(0.35); [91, 95, 98, 103, 107].forEach((m, i) => bell(m, t + 0.02 + i * 0.06, 0.1, 0.5)); },
    sparkle() { const t = now(); [100, 96, 103, 98, 108].forEach((m, i) => bell(m, t + i * 0.05, 0.07, 0.35)); },
    grinch() {        // „Hä-hä!“
      const t = now(), F = [[750, 6, 1], [1750, 9, 0.6], [2600, 10, 0.25]];
      [0, 0.2].forEach((d, i) => { noise(t + d, 0.05, 0.06, 'bandpass', 1600, 1500, 2); voice(t + d + 0.03, 260 - i * 40, 200 - i * 40, 0.15, 0.32, F); });
    },
    aua() {            // Flocke: hohes „Au-a!“
      const t = now();
      osc('triangle', 620, 980, t, 0.02, 0.16, 0.2); osc('triangle', 1050, 720, t + 0.2, 0.02, 0.22, 0.2);
      osc('sine', 1240, 1960, t, 0.02, 0.16, 0.05); osc('sine', 2100, 1440, t + 0.2, 0.02, 0.22, 0.05);
    },
    splat() { const t = now(); noise(t, 0.35, 0.4, 'lowpass', 2200, 250); osc('sine', 180, 55, t, 0.005, 0.25, 0.3); },
    wave(i) {          // Wellen-Gong mit Glöckchen
      const t = now();
      [0, 1, 2].forEach(k => osc('sine', 98 * (1 + k * 0.5) * (k === 2 ? 1.01 : 1), 98 * (1 + k * 0.5), t, 0.01, 1.6, 0.18 / (k + 1)));
      [79, 83, 86, 91 + i].forEach((m, k) => bell(m, t + 0.05 + k * 0.09, 0.09, 0.5));
    },
    jingle() { const t = now(); noise(t, 0.08, 0.05, 'highpass', 6000, 7000, 1); bell(100 + Math.floor(Math.random() * 3), t, 0.035, 0.2); },
    fanfare() {
      const t = now();
      [[72, 0], [76, 0.13], [79, 0.26], [84, 0.42]].forEach(([m, d]) => { osc('triangle', hz(m), hz(m), t + d, 0.01, 0.3, 0.16); osc('square', hz(m), hz(m), t + d, 0.01, 0.2, 0.03); });
      [72, 76, 79, 84].forEach(m => osc('triangle', hz(m), hz(m), t + 0.62, 0.02, 1.1, 0.08));
      [96, 100, 103].forEach((m, i) => bell(m, t + 0.62 + i * 0.07, 0.07, 0.6));
    }
  };
  // leise Musik: kleine fröhliche Melodie, wird pro Frame ein Stück im Voraus geplant (friert in der Pause mit ein)
  const MEL = [74, 0, 78, 81, 79, 0, 76, 0, 74, 76, 78, 0, 71, 0, 0, 0, 74, 0, 78, 81, 83, 0, 81, 79, 78, 0, 76, 0, 74, 0, 0, 0];
  const BAS = [50, 57, 50, 57, 47, 54, 47, 54, 43, 50, 43, 50, 45, 52, 45, 52];
  let music = false, step = 0, nextAt = 0, tempo = 0.19;
  function tick() {
    if (!music || ac.state !== 'running') return;
    if (nextAt < now()) nextAt = now() + 0.05;
    while (nextAt < now() + 0.25) {
      const m = MEL[step % MEL.length];
      if (m) osc('triangle', hz(m), hz(m), nextAt, 0.01, tempo * 1.6, 0.05, musicBus);
      if (step % 2 === 0) { const b = BAS[(step / 2) % BAS.length]; osc('sine', hz(b), hz(b), nextAt, 0.01, tempo * 1.8, 0.07, musicBus); }
      step++; nextAt += tempo;
    }
  }
  return {
    unlock() { if (ac.state === 'suspended') ac.resume().catch(() => {}); },
    setMuted(on) { master.gain.setTargetAtTime(on ? 0 : 0.9, now(), 0.02); },
    play(name, arg) { if (ac.state === 'running' && SFX[name]) SFX[name](arg); },
    music(on, fast) { music = on; if (fast) tempo = 0.16; },
    tick,
    pause(on) { if (ac.state !== 'closed') (on ? ac.suspend() : ac.resume()).catch(() => {}); },
    close() { music = false; if (ac.state !== 'closed') ac.close().catch(() => {}); },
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
  const $ = s => container.querySelector(s);
  const hud = {
    face: $('[data-s3d=face]'), score: $('[data-s3d=score]'), wave: $('[data-s3d=wave]'), time: $('[data-s3d=time]'),
    gold: $('[data-s3d=gold]'), dots: container.querySelectorAll('[data-s3d=dot]'), banner: $('[data-s3d=banner]'),
    snow: $('[data-s3d=snow]'), pops: $('[data-s3d=pops]'), mute: $('[data-s3d=mute]')
  };
  const canvas = renderer.domElement;
  canvas.className = 's3d-canvas'; canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Spielfeld: tippe auf den Grinch, um einen Schneeball zu werfen. Leertaste wirft auch.');
  container.prepend(canvas);
  container.classList.remove('paused');
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));

  const world = createWorld(THREE, { reducedMotion: reduced });
  const { scene, camera } = world;
  // Blender-Figuren; nur wenn sie fehlen, braucht die Code-Figur das Foto-Gesicht
  const faceTex = models ? null : new THREE.TextureLoader().load(FACES[player]);
  const kid = makeKid(THREE, faceTex, models, player);
  const ks = world.kidSpot;
  kid.position.set(ks.x, ks.y, ks.z); kid.rotation.y = ks.rotY; scene.add(kid);
  const kidBall = kid.userData.ball, snowMat = kidBall.material, goldMat = makeSnowball(THREE, 'golden').material;
  if (hud.face) { hud.face.src = FACES[player]; hud.face.alt = NAMES[player]; }

  // Figuren-Pool: werden nur sichtbar geschaltet, nie neu gebaut
  const actor = (obj, kind) => { obj.visible = false; obj.scale.setScalar(BIG); scene.add(obj); return { obj, kind, active: false }; };
  const grinches = Array.from({ length: 5 }, () => actor(makeGrinch(THREE, models), 'grinch'));
  const flocke = actor(makeFlocke(THREE, models), 'flocke');
  const sledObj = makeSled(THREE), sledRider = makeGrinch(THREE, models);
  sledRider.position.set(0, sledObj.userData.seatY - 0.25, 0); sledObj.add(sledRider);
  const sled = actor(sledObj, 'sled');
  const actors = [...grinches, flocke];

  // Zustand
  let alive = true, paused = false, raf = 0, last = 0, looping = false;
  let t = 0, ms = 0, phase = 'intro', introT = 0;
  let sc = { score: 0, streak: 0, golden: false };
  let spawnN = 0, nextSpawn = 400, waveIdx = -1, sledNext = Infinity, jingleAt = 0;
  let throwT = -1, snowedUntil = -1, shakeUntil = -1, bannerUntil = -1, overAt = -1, ended = false, warned = false;
  const balls = [], splashes = [], pops = [];
  const camBase = new THREE.Vector3();
  const sound = createSound(isMuted());
  sound.unlock();

  /* --- Hilfen --- */
  const V = () => new THREE.Vector3();
  const tmp = V();
  function centerOf(a, out) {
    const o = a.kind === 'sled' ? sledRider : a.obj;
    o.updateWorldMatrix(true, false);
    return out.copy(o.userData.center).applyMatrix4(o.matrixWorld);
  }
  function velOf(a) {
    if (a.kind === 'sled') return { x: a.dir * a.speed, y: 0, z: 0 };
    return a.state === 'run' ? { x: a.dir * a.speed, y: 0, z: 0 } : { x: 0, y: 0, z: 0 };
  }
  const hittable = a => a.active && !a.hit && (a.kind === 'sled' || (a.age > 0.12 && (!a.leaving || a.leaveT < 0.18)));
  function splash(pos, color, count) {
    const sp = makeSplash(THREE, pos, color, { reducedMotion: reduced, count: reduced ? Math.min(count || 10, 10) : count });
    scene.add(sp.object); splashes.push(sp);
  }
  function pop(pos, text, cls) {
    if (!hud.pops) return;
    tmp.copy(pos).project(camera);
    if (tmp.z > 1) return;
    const el = document.createElement('span');
    el.className = 's3d-pop ' + (cls || ''); el.textContent = text;
    el.style.left = ((tmp.x + 1) / 2 * 100) + '%'; el.style.top = ((1 - tmp.y) / 2 * 100) + '%';
    hud.pops.append(el); pops.push({ el, born: t });
    while (pops.length > 8) pops.shift().el.remove();
  }
  function banner(text, secs = 1.6, cls = '') {
    if (!hud.banner) return;
    hud.banner.textContent = text; hud.banner.className = 's3d-banner ' + cls;
    void hud.banner.offsetWidth; hud.banner.classList.add('show');
    bannerUntil = t + secs;
  }
  let shownScore = -1, shownWave = -1, shownGold = null, shownStreak = -1;
  function updateHud() {
    if (hud.score && shownScore !== sc.score) {
      hud.score.textContent = String(sc.score);
      if (shownScore >= 0) { hud.score.classList.remove('bump'); void hud.score.offsetWidth; hud.score.classList.add('bump'); }
      shownScore = sc.score;
    }
    const wi = Math.max(0, waveIdx);
    if (hud.wave && shownWave !== wi) { hud.wave.textContent = `Welle ${wi + 1} von ${L.WAVES.length}`; shownWave = wi; }
    if (hud.time) hud.time.style.transform = `scaleX(${L.timeLeft(ms)})`;
    if (hud.gold && (shownGold !== sc.golden || shownStreak !== sc.streak)) {
      hud.gold.classList.toggle('ready', sc.golden);
      hud.gold.querySelector('[data-s3d=goldText]').textContent = sc.golden ? 'Goldener Schneeball bereit!' : '3 in Folge = goldener Schneeball!';
      hud.dots.forEach((d, i) => d.classList.toggle('on', sc.golden || i < sc.streak));
      if (sc.golden && shownGold === false) sound.play('sparkle');
      shownGold = sc.golden; shownStreak = sc.streak;
    }
    const gold = goldReady();
    kidBall.material = gold ? goldMat : snowMat;
    kidBall.scale.setScalar(gold ? 1.6 : 1);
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
    fitCamera(camera, w / h);
    camBase.copy(camera.position);
  }
  size();
  const ro = window.ResizeObserver ? new ResizeObserver(size) : null;
  if (ro) ro.observe(container);
  window.addEventListener('resize', size);
  window.addEventListener('orientationchange', size);

  /* --- Erscheinen der Figuren --- */
  function spawn(wave) {
    const kind = L.spawnKind(spawnN++);
    const a = kind === 'flocke' && !flocke.active ? flocke : grinches.find(g => !g.active);
    if (!a) return;
    const free = world.cover.filter(c => !actors.some(x => x.active && x.cover === c));
    if (!free.length) return;
    const c = free[Math.floor(Math.random() * free.length)];
    Object.assign(a, {
      active: true, cover: c, age: 0, hit: false, hitT: 0, leaving: false, leaveT: 0, state: 'idle',
      dir: c.x > 2 ? -1 : c.x < -2 ? 1 : (Math.random() < 0.5 ? -1 : 1),
      speed: a.kind === 'flocke' ? 1.3 : 2.2 + Math.max(0, waveIdx) * 0.45,
      life: a.kind === 'flocke' ? 2.4 : 1.6 + Math.random() * 0.9,
      throwAt: -1, throwT: -1, waveAt: -1
    });
    if (a.kind === 'grinch' && Math.random() < wave.throwChance) a.throwAt = 0.45 + Math.random() * (a.life - 0.9);
    if (a.kind === 'flocke') a.waveAt = 0.9;
    a.x = c.x; a.obj.position.set(c.x, -1.6, c.z - 0.7); a.obj.visible = true;
  }
  function startSled() {
    const dir = Math.random() < 0.5 ? 1 : -1;
    Object.assign(sled, { active: true, hit: false, hitT: 0, dir, speed: 6.5, x: -13 * dir });
    sledObj.position.set(sled.x, 0, world.lanes[1].z + 2.2);
    sledObj.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    sledRider.rotation.y = dir > 0 ? -1.1 : 1.1;     // Grinch schaut frech zu uns
    sledObj.visible = true;
  }
  const faceCam = o => Math.atan2(camera.position.x - o.position.x, camera.position.z - o.position.z);
  function stepActor(a, dt) {
    const o = a.obj;
    a.age += dt;
    let anim = 'run', at = t;
    if (a.hit) {
      a.hitT += dt; anim = 'hit'; at = a.hitT;
      if (a.hitT > 0.75 && !a.leaving) { a.leaving = true; a.leaveT = 0; }
    } else if (a.throwT >= 0) {
      a.throwT += dt; anim = 'throw'; at = a.throwT; o.rotation.y = faceCam(o);
      if (a.throwT >= 0.5 && !a.thrown) { a.thrown = true; enemyThrow(a); }
      if (a.throwT >= 0.9) { a.throwT = -2; }
    } else if (phase === 'play' && a.throwAt >= 0 && a.age >= a.throwAt && a.throwT === -1 && !a.leaving) {
      a.throwT = 0; a.thrown = false; anim = 'throw'; at = 0; sound.play('grinch');
    } else if (a.waveAt >= 0 && a.age >= a.waveAt && a.age < a.waveAt + 0.7 && !a.leaving) {
      anim = 'throw'; o.rotation.y = faceCam(o);          // Flocke bleibt stehen und winkt
    } else if (a.age < 0.35) {
      anim = 'idle';
    }
    a.state = anim;
    // aus dem Schnee hüpfen
    if (a.age < 0.35) {
      const k = a.age / 0.35;
      o.position.y = -1.6 * (1 - k) * (1 - k) + Math.sin(k * Math.PI) * 0.45;
      o.position.z = a.cover.z - 0.7 * (1 - k);
      o.rotation.y = faceCam(o);
    } else if (!a.leaving) o.position.y = 0;
    if (anim === 'run' && !a.leaving) {
      a.x += a.dir * a.speed * dt;
      if (a.x > 7 || a.x < -7) { a.dir *= -1; a.x = Math.max(-7, Math.min(7, a.x)); }
      o.rotation.y = a.dir * (Math.PI / 2 - 0.45);
    }
    o.position.x = a.x;
    if (!a.leaving && !a.hit && a.throwT < 0 && a.age >= a.life + (a.throwAt >= 0 ? 0.9 : 0)) { a.leaving = true; a.leaveT = 0; }
    if (a.leaving) {
      a.leaveT += dt;
      const k = Math.min(1, a.leaveT / 0.3);
      o.position.y = Math.sin(k * Math.PI) * 0.3 - 1.7 * k * k;
      if (!a.hit) anim = 'idle';
      if (k >= 1) { a.active = false; o.visible = false; return; }
    }
    o.userData.anim(at, anim);
  }
  function stepSled(dt) {
    if (!sled.active) return;
    sled.x += sled.dir * sled.speed * dt;
    sledObj.position.x = sled.x;
    sledObj.position.y = Math.abs(Math.sin(t * 9)) * 0.05;
    if (sled.hit) sled.hitT += dt;
    sledRider.userData.anim(sled.hit ? sled.hitT : t, sled.hit ? 'hit' : 'idle');
    if (t >= jingleAt) { sound.play('jingle'); jingleAt = t + 0.22; }
    if (Math.abs(sled.x) > 14) { sled.active = false; sledObj.visible = false; sledNext = ms + 2500 + Math.random() * 1500; }
  }

  /* --- Würfe --- */
  const handPos = out => { kid.userData.hand.getWorldPosition(out); out.y = Math.max(out.y, 1.55); return out; };
  function enemyThrow(a) {
    if (phase !== 'play') return;          // im „Geschafft!“-Moment wird nicht mehr geworfen
    const from = a.obj.userData.hand.getWorldPosition(V());
    const fwd = camera.getWorldDirection(V());
    const to = camera.position.clone().addScaledVector(fwd, 0.85); to.y -= 0.12; to.x += (Math.random() - 0.5) * 0.3;
    const mesh = makeSnowball(THREE, 'enemy'); scene.add(mesh);
    const v = L.lob(from, to, ENEMY_FLIGHT);
    balls.push({ mesh, kind: 'enemy', p: { x: from.x, y: from.y, z: from.z }, v, prev: { x: from.x, y: from.y, z: from.z }, age: 0, r: mesh.userData.radius });
    mesh.position.copy(from);
    sound.play('whoosh', 0.1);
    if (!warned) { warned = true; banner('Schieß den grünen Ball ab!', 1.4, 'small'); }
  }
  const goldInAir = () => balls.some(b => b.kind === 'golden');
  const goldReady = () => sc.golden && !goldInAir();   // immer nur ein goldener Ball gleichzeitig
  const ownCount = () => balls.reduce((n, b) => n + (b.kind !== 'enemy' ? 1 : 0), 0);
  function throwAt(aimed) {
    if (phase !== 'play' || paused || ownCount() >= L.MAX_OWN_BALLS) return false;
    const from = handPos(V());
    const shot = aimed.v ? L.aim(from, aimed.p, aimed.v, aimed.g || 0) : L.launch(from, aimed.p);
    const kind = goldReady() ? 'golden' : 'own';
    const mesh = makeSnowball(THREE, kind); mesh.position.copy(from); scene.add(mesh);
    balls.push({ mesh, kind, p: { x: from.x, y: from.y, z: from.z }, v: shot.v, prev: { x: from.x, y: from.y, z: from.z }, age: 0, r: mesh.userData.radius });
    throwT = 0.16;   // Wurfanimation, schon beim Ausholen
    sound.play('whoosh');
    return true;
  }
  // Zielhilfe: nächstes Ziel in der Nähe des Fingers (in Bildschirm-Pixeln)
  function nearestTarget(sx, sy, w, h, maxPx) {
    let best = null, bestD = maxPx;
    const consider = (p, v, g, bias) => {
      tmp.set(p.x, p.y, p.z).project(camera);
      if (tmp.z > 1) return;
      const d = Math.hypot((tmp.x + 1) / 2 * w - sx, (1 - tmp.y) / 2 * h - sy) * bias;
      if (d < bestD) { bestD = d; best = { p: { x: p.x, y: p.y, z: p.z }, v, g }; }
    };
    balls.forEach(b => { if (b.kind === 'enemy' && !b.dead) consider(b.p, b.v, L.G, 0.7); });
    [...actors, sled].forEach(a => { if (hittable(a)) consider(centerOf(a, V()), velOf(a), 0, 1); });
    return best;
  }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.9), backPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 22);
  function onPointer(e) {
    if (paused) return;
    sound.unlock();
    if (e.button > 0) return;
    e.preventDefault();
    try { canvas.focus({ preventScroll: true }); } catch (_) {}
    const r = canvas.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
    const hit = nearestTarget(sx, sy, r.width, r.height, Math.max(46, Math.min(r.width, r.height) * 0.09));
    if (hit) { throwAt(hit); return; }
    ndc.set(sx / r.width * 2 - 1, -(sy / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const p = V();
    if (!ray.ray.intersectPlane(aimPlane, p) || p.z < -22) { if (!ray.ray.intersectPlane(backPlane, p)) return; p.y = Math.min(p.y, 6); }
    throwAt({ p });
  }
  function onKey(e) {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (paused) return;
    sound.unlock();
    const r = canvas.getBoundingClientRect();
    const hit = nearestTarget(r.width / 2, r.height / 2, r.width, r.height, Infinity);
    throwAt(hit || { p: { x: 0, y: 0.9, z: -14 } });
  }
  function onMute() { if (!paused) sound.unlock(); setMute(!isMuted()); }
  function onLost(e) {
    e.preventDefault();
    glOk = false;
    const cb = opts.onFail;
    stopGame();
    if (cb) cb();
  }
  canvas.addEventListener('pointerdown', onPointer);
  canvas.addEventListener('keydown', onKey);
  canvas.addEventListener('webglcontextlost', onLost);
  if (hud.mute) hud.mute.addEventListener('click', onMute);

  function stepBalls(dt) {
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      if (b.dead) { scene.remove(b.mesh); balls.splice(i, 1); continue; }   // schon abgeschossen
      b.prev.x = b.p.x; b.prev.y = b.p.y; b.prev.z = b.p.z;
      L.stepBall(b, dt); b.age += dt;
      b.mesh.position.set(b.p.x, b.p.y, b.p.z);
      b.mesh.rotation.x += dt * 8; b.mesh.rotation.z += dt * 5;
      let gone = false;
      if (b.kind === 'enemy') {
        if (b.age >= ENEMY_FLIGHT) { gone = true; snowed(); }
      } else {
        // abgeschossene Grinch-Bälle
        for (const e of balls) {
          if (e.kind !== 'enemy' || e.dead) continue;
          if (L.sweptHit(b.prev, b.p, e.prev, e.p, b.r + e.r + 0.3)) {
            e.dead = true; gone = true; scene.remove(e.mesh);
            sc = L.scoreBall(sc, 'intercept', b.kind === 'golden');
            tmp.set(e.p.x, e.p.y, e.p.z); splash(tmp, 0x8fe05a, 22); splash(tmp, 0xffffff, 14);
            pop(tmp, 'Abgefangen! +1', 'good'); sound.play('hit');
            break;
          }
        }
        if (!gone) for (const a of [...actors, sled]) {
          if (!hittable(a)) continue;
          const c = centerOf(a, V());
          const rr = (a.kind === 'sled' ? sledRider : a.obj).userData.radius * BIG + b.r + 0.3;   // großzügig: Kinderfinger
          if (L.sweptHit(b.prev, b.p, c, c, rr)) { gone = true; hitActor(a, b, c); break; }
        }
        if (!gone && (b.p.y < 0.03 || b.p.z < -45)) {
          gone = true;
          sc = L.scoreBall(sc, 'miss', b.kind === 'golden');
          tmp.set(b.p.x, Math.max(0.05, b.p.y), b.p.z); splash(tmp, 0xffffff, 16); sound.play('plopp', 0.15);
        }
      }
      if (gone || b.dead) { scene.remove(b.mesh); balls.splice(i, 1); }
    }
  }
  function hitActor(a, b, c) {
    a.hit = true; a.hitT = 0; a.throwT = -2;
    if (a.kind === 'flocke') {
      sc = L.scoreBall(sc, 'flocke', b.kind === 'golden');
      splash(c, 0xffffff, 18); pop(c, 'Aua! −1', 'ouch'); sound.play('aua');
      banner('Aua, ich bin\'s doch, Flocke!', 1.4, 'small');
    } else {
      const golden = b.kind === 'golden' && sc.golden;
      const before = sc.score;
      sc = L.scoreBall(sc, 'grinch', b.kind === 'golden');
      splash(c, golden ? 0xffd45a : 0xffffff, golden ? 40 : 24);
      pop(c, `+${sc.score - before}`, golden ? 'gold' : 'good');
      sound.play(golden ? 'golden' : 'hit');
    }
  }
  function snowed() {
    snowedUntil = t + L.SNOWED_MS / 1000;
    if (!reduced) shakeUntil = t + 0.35;
    sound.play('splat');
    if (hud.snow) { hud.snow.classList.remove('on'); void hud.snow.offsetWidth; hud.snow.classList.add('on'); }
  }

  /* --- Ablauf --- */
  function endGame() {
    phase = 'over';
    sound.music(false);
    sound.play('fanfare');
    banner('Geschafft!', 99, 'big');
    balls.forEach(b => scene.remove(b.mesh)); balls.length = 0;
    overAt = t;
  }
  function step(dt) {
    t += dt;
    world.update(t);
    if (phase === 'intro') {
      introT += dt;
      if (introT >= INTRO) {
        phase = 'play';
        banner('Los!', 1.2, 'big'); sound.music(true);
      }
    } else if (phase === 'play') {
      ms += dt * 1000;
      const w = L.waveAt(ms);
      if (w.done) { endGame(); }
      else {
        if (w.index !== waveIdx) {
          waveIdx = w.index;
          sound.play('wave', waveIdx);
          if (waveIdx > 0) banner(w.wave.sled ? `Welle ${waveIdx + 1}: Schlitten-Grinch!` : `Welle ${waveIdx + 1} von ${L.WAVES.length}`, 1.8);
          if (w.wave.sled) { sledNext = ms + 1200; sound.music(true, true); }
        }
        if (ms >= nextSpawn) { spawn(w.wave); nextSpawn = ms + w.wave.spawnEvery * (0.8 + Math.random() * 0.4); }
        if (w.wave.sled && !sled.active && ms >= sledNext) startSled();
      }
    }
    actors.forEach(a => { if (a.active) stepActor(a, dt); });
    stepSled(dt);
    stepBalls(dt);
    for (let i = splashes.length - 1; i >= 0; i--) if (!splashes[i].update(dt)) splashes.splice(i, 1);
    // Kind
    if (throwT >= 0) { throwT += dt; if (throwT > 0.5) throwT = -1; }
    if (t < snowedUntil) kid.userData.anim(t, 'snowed');
    else if (throwT >= 0) kid.userData.anim(throwT, 'throw');
    else kid.userData.anim(t, 'idle');
    // Kamera wackelt kurz, wenn man getroffen wird
    camera.position.copy(camBase);
    if (t < shakeUntil) { const k = (shakeUntil - t) / 0.35; camera.position.x += Math.sin(t * 61) * 0.06 * k; camera.position.y += Math.sin(t * 47) * 0.05 * k; }
    // Texte
    for (let i = pops.length - 1; i >= 0; i--) if (t - pops[i].born > 1) { pops[i].el.remove(); pops.splice(i, 1); }
    if (hud.banner && bannerUntil >= 0 && t > bannerUntil) { hud.banner.classList.remove('show'); bannerUntil = -1; }
    if (hud.snow && snowedUntil >= 0 && t > snowedUntil) { hud.snow.classList.remove('on'); snowedUntil = -1; }
    sound.tick();
    updateHud();
  }
  function frame(now) {
    raf = 0;
    if (!alive || paused) { if (looping) { looping = false; dbg.loops--; } return; }
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    step(dt);
    renderer.render(scene, camera);
    dbg.frames++;
    if (phase === 'over' && t - overAt > 0.9) {   // kurz „Geschafft!“ zeigen, dann Lob von Flocke (finish in ui.js)
      looping = false; dbg.loops--;
      if (!ended) { ended = true; freeze(); if (opts.onEnd) opts.onEnd(sc.score); }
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
  banner(`Bereit, ${NAMES[player]}?`, INTRO - 0.2, 'big');
  updateHud();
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
    else if (!ended) loop();          // auch im „Geschafft!“-Moment weiter, damit onEnd sicher kommt
  }
  function stopGame() {
    if (!alive) return;
    alive = false;
    cancelAnimationFrame(raf); raf = 0;
    if (looping) { looping = false; dbg.loops--; }
    canvas.removeEventListener('pointerdown', onPointer);
    canvas.removeEventListener('keydown', onKey);
    canvas.removeEventListener('webglcontextlost', onLost);
    if (hud.mute) hud.mute.removeEventListener('click', onMute);
    window.removeEventListener('resize', size);
    window.removeEventListener('orientationchange', size);
    if (ro) ro.disconnect();
    if (ended) setTimeout(sound.close, 1500); else sound.close();   // Fanfare am Ende ausklingen lassen
    balls.forEach(b => scene.remove(b.mesh)); balls.length = 0;
    splashes.forEach(s => s.dispose()); splashes.length = 0;
    pops.forEach(p => p.el.remove()); pops.length = 0;
    if (hud.banner) { hud.banner.classList.remove('show'); hud.banner.textContent = ''; }
    if (hud.snow) hud.snow.classList.remove('on');
    container.classList.remove('paused');
    world.dispose();
    if (faceTex) faceTex.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    dbg.disposed++;
    if (game && game.stop === stopGame) game = null;
  }
  return {
    pause, stop: stopGame,
    get state() { return { phase, ms, score: sc.score, golden: sc.golden, streak: sc.streak, ownBalls: ownCount(), goldenBalls: balls.filter(b => b.kind === 'golden').length, enemyBalls: balls.length - ownCount(), actors: actors.filter(a => a.active).length + (sled.active ? 1 : 0), paused, audio: sound.state, wave: waveIdx }; },
    // nur für Tests: Zeit vorspulen, Grinch-Wurf erzwingen
    _skip(toMs) { if (phase === 'intro') introT = INTRO; ms = Math.max(ms, toMs); },
    _setGolden() { sc = { score: sc.score, streak: 0, golden: true }; },
    _enemyThrow() { enemyThrow(grinches.find(g => g.active && !g.hit) || grinches[0]); },
    _targets() {
      const r = canvas.getBoundingClientRect();
      return [...actors, sled].filter(hittable).map(a => { const c = centerOf(a, V()).project(camera); return { kind: a.kind, x: r.left + (c.x + 1) / 2 * r.width, y: r.top + (1 - c.y) / 2 * r.height }; });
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
const models = await loadModels(THREE);

window.Schnee3D = {
  supported, start, stop, pause,
  get _frames() { return dbg.frames; },
  get _loops() { return dbg.loops; },
  get _disposed() { return dbg.disposed; },
  get _state() { return game ? game.state : null; },
  _skip(ms) { if (game) game._skip(ms); },
  _enemyThrow() { if (game) game._enemyThrow(); },
  _setGolden() { if (game) game._setGolden(); },
  _targets() { return game ? game._targets() : []; }
};
document.dispatchEvent(new Event('schnee3d:ready'));
