/* Schneeballschlacht 3D: reine Logik, im Browser als window.Schnee3DLogic */
(function (root) {
  const G = 9.8, TOTAL = 45000, MAX_OWN_BALLS = 3, SNOWED_MS = 1200;
  const WAVES = [
    { dur: 15000, spawnEvery: 1500, throwChance: 0.15, sled: false },
    { dur: 15000, spawnEvery: 1150, throwChance: 0.3, sled: false },
    { dur: 15000, spawnEvery: 900, throwChance: 0.45, sled: true }
  ];
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  function waveAt(ms) {
    if (ms >= TOTAL) return { index: WAVES.length - 1, wave: WAVES[WAVES.length - 1], msLeftInWave: 0, done: true };
    let start = 0;
    for (let i = 0; i < WAVES.length; i++) {
      const end = start + WAVES[i].dur;
      if (ms < end) return { index: i, wave: WAVES[i], msLeftInWave: end - ms, done: false };
      start = end;
    }
  }
  function launch(from, to) {
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    const t = clamp(Math.hypot(dx, dy, dz) / 16, 0.35, 1.1);
    return { v: { x: dx / t, y: dy / t + G * t / 2, z: dz / t }, t };
  }
  function stepBall(ball, dt) {
    ball.v.y -= G * dt;
    ball.p.x += ball.v.x * dt; ball.p.y += ball.v.y * dt; ball.p.z += ball.v.z * dt;
    return ball;
  }
  const sphereHit = (a, ra, b, rb) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= ra + rb;
  function score(state, event) {
    const s = { score: state.score, streak: state.streak, golden: state.golden };
    if (event === 'grinch') {
      s.score += s.golden ? 3 : 1; s.golden = false; s.streak += 1;
      if (s.streak >= 3) { s.golden = true; s.streak = 0; }
    } else if (event === 'flocke') { s.score = Math.max(0, s.score - 1); s.streak = 0; }
    else if (event === 'intercept') s.score += 1;
    else if (event === 'miss') s.streak = 0;
    return s;
  }
  // jede 6. Erscheinung ist Flocke (n = Anzahl bisheriger Erscheinungen)
  const spawnKind = n => (n % 6 === 5 ? 'flocke' : 'grinch');
  // Startgeschwindigkeit, damit ein Ball in genau t Sekunden bei `to` ist (Grinch-Würfe)
  function lob(from, to, t) {
    return { x: (to.x - from.x) / t, y: (to.y - from.y) / t + G * t / 2, z: (to.z - from.z) / t };
  }
  // Ort nach t Sekunden bei Geschwindigkeit v (g = Schwerkraft, 0 für Läufer)
  const predict = (p, v, t, g) => ({ x: p.x + v.x * t, y: p.y + v.y * t - g * t * t / 2, z: p.z + v.z * t });
  // Zielhilfe: dorthin werfen, wo das Ziel sein wird, wenn der Ball ankommt
  function aim(from, p, v, g) {
    let target = { x: p.x, y: p.y, z: p.z }, l = launch(from, target);
    for (let i = 0; i < 5; i++) { target = predict(p, v, l.t, g); l = launch(from, target); }
    return { target, v: l.v, t: l.t };
  }
  // Treffen sich zwei Kugeln während eines Schritts (a0→a1, b0→b1)? r = Summe der Radien
  function sweptHit(a0, a1, b0, b1, r) {
    const d0 = { x: a0.x - b0.x, y: a0.y - b0.y, z: a0.z - b0.z };
    const dd = { x: a1.x - b1.x - d0.x, y: a1.y - b1.y - d0.y, z: a1.z - b1.z - d0.z };
    const len2 = dd.x * dd.x + dd.y * dd.y + dd.z * dd.z;
    const s = len2 > 0 ? clamp(-(d0.x * dd.x + d0.y * dd.y + d0.z * dd.z) / len2, 0, 1) : 0;
    return Math.hypot(d0.x + dd.x * s, d0.y + dd.y * s, d0.z + dd.z * s) <= r;
  }
  // wie score(), aber der +3-Bonus zählt nur für den goldenen Ball selbst
  function scoreBall(state, event, ballGolden) {
    if (event !== 'grinch' || !state.golden || ballGolden) return score(state, event);
    const s = score({ score: state.score, streak: state.streak, golden: false }, event);
    s.golden = true; return s;
  }
  const timeLeft = ms => clamp(1 - ms / TOTAL, 0, 1);
  // Ausweichen: 3 Stellen hinter der Mauer (x), Wisch ab SWIPE_PX, Ducken höchstens DUCK_MAX_MS, Lauf dauert MOVE_MS
  const SPOTS = [-2.2, 0, 2.2], SWIPE_PX = 40, DUCK_MAX_MS = 1500, MOVE_MS = 250;
  // Fingerbewegung zwischen Auflegen und Loslassen: bis SWIPE_PX Tippen, sonst die Hauptrichtung (waagerecht gewinnt)
  function classifyGesture(dx, dy) {
    if (Math.hypot(dx, dy) <= SWIPE_PX) return 'tap';
    if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'left' : 'right';
    return dy > 0 ? 'down' : 'up';
  }
  const nextSpot = (i, dir) => clamp(i + (dir === 'left' ? -1 : dir === 'right' ? 1 : 0), 0, SPOTS.length - 1);
  // Grinch-Ball trifft nur, wenn das Kind an der Zielstelle steht und nicht geduckt ist.
  // moving = Zielstelle eines laufenden Wechsels (sonst null/undefined): die zählt statt kidSpot
  function enemyHitsKid({ targetSpot, kidSpot, ducking, moving }) {
    const at = typeof moving === 'number' && moving >= 0 ? moving : kidSpot;
    return at === targetSpot && !ducking;
  }
  const Schnee3DLogic = { G, TOTAL, MAX_OWN_BALLS, SNOWED_MS, WAVES, waveAt, launch, stepBall, sphereHit, score, spawnKind, lob, predict, aim, sweptHit, timeLeft, scoreBall, SPOTS, SWIPE_PX, DUCK_MAX_MS, MOVE_MS, classifyGesture, nextSpot, enemyHitsKid };
  if (typeof module !== 'undefined' && module.exports) module.exports = Schnee3DLogic; else root.Schnee3DLogic = Schnee3DLogic;
})(this);
