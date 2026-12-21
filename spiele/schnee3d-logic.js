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
  const Schnee3DLogic = { G, TOTAL, MAX_OWN_BALLS, SNOWED_MS, WAVES, waveAt, launch, stepBall, sphereHit, score };
  if (typeof module !== 'undefined' && module.exports) module.exports = Schnee3DLogic; else root.Schnee3DLogic = Schnee3DLogic;
})(this);
