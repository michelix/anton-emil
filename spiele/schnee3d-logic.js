/* Schneeball-Duell: reine Logik, im Browser als window.Schnee3DLogic.
   Seitenansicht: x = waagerecht (Kind links bei -SIDE, Grinch rechts bei +SIDE), y = Höhe. */
(function (root) {
  const G = 9.8, HEARTS = 5, SIDE = 3.4;
  const KID_HAND = { x: -SIDE + 0.55, y: 1.1 }, GRINCH_HAND = { x: SIDE - 0.55, y: 1.2 };
  const ANGLE_MIN = 15, ANGLE_MAX = 75, ANGLE_SECS = 3.4;   // Pfeil: Winkel in Grad, Sekunden für einmal auf und ab
  const POWER_SECS = 2.6;                                   // Stärke: Sekunden für einmal grün → rot → grün
  const V_MIN = 3, V_MAX = 11;                              // Abwurfgeschwindigkeit bei Stärke 0 und 1
  const GRINCH_HIT = 0.35;                                  // so oft trifft der Grinch
  const BALL_R = 0.16;
  // Trefferflächen als Kreise
  const TARGETS = {
    grinch: [{ x: SIDE, y: 0.55, r: 0.5 }, { x: SIDE, y: 1.2, r: 0.55 }, { x: SIDE, y: 1.75, r: 0.6 }],
    kid: [{ x: -SIDE, y: 0.5, r: 0.4 }, { x: -SIDE, y: 1.3, r: 0.5 }],
    flocke: [{ x: 2.05, y: 0.45, r: 0.36 }],
    iglu: [{ x: 0, y: 0, r: 1.4 }]
  };
  // gleichmäßig von 0 nach 1 und zurück
  function pendel(t, secs) { const k = (t / secs) % 1; return k < 0.5 ? k * 2 : 2 - k * 2; }
  const angleAt = t => ANGLE_MIN + (ANGLE_MAX - ANGLE_MIN) * pendel(t, ANGLE_SECS);
  const powerAt = t => pendel(t, POWER_SECS);
  function kidVelocity(angle, power) {
    const v = V_MIN + (V_MAX - V_MIN) * power, a = angle * Math.PI / 180;
    return { x: Math.cos(a) * v, y: Math.sin(a) * v };
  }
  function stepBall(b, dt) {
    b.v.y -= G * dt; b.p.x += b.v.x * dt; b.p.y += b.v.y * dt;
    return b;
  }
  // Abstand Strecke a→b zum Punkt c
  function segDist(a, b, c) {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    const s = l2 > 0 ? Math.min(1, Math.max(0, ((c.x - a.x) * dx + (c.y - a.y) * dy) / l2)) : 0;
    return Math.hypot(a.x + dx * s - c.x, a.y + dy * s - c.y);
  }
  // Was trifft der Ball auf dem Weg a→b? 'grinch' | 'kid' | 'flocke' | 'iglu' | 'boden' | null (eigener Werfer zählt nicht)
  function hitTest(a, b, from) {
    for (const n of ['iglu', 'flocke', 'grinch', 'kid']) {
      if (n === from) continue;
      if (TARGETS[n].some(c => segDist(a, b, c) <= c.r + BALL_R)) return n;
    }
    return b.y < 0.03 ? 'boden' : null;
  }
  // Ganzen Wurf durchrechnen (für Tests und den Grinch)
  function simulate(from, v, who) {
    const b = { p: { x: from.x, y: from.y }, v: { x: v.x, y: v.y } };
    for (let i = 0; i < 600; i++) {
      const a = { x: b.p.x, y: b.p.y };
      stepBall(b, 1 / 120);
      const h = hitTest(a, b.p, who);
      if (h) return { hit: h, x: b.p.x, t: (i + 1) / 120 };
    }
    return { hit: 'boden', x: b.p.x, t: 5 };
  }
  // Wurf des Grinchs: hoher Bogen, der genau trifft oder knapp davor bzw. dahinter landet
  function grinchThrow(hit, rnd = Math.random) {
    const a = (52 + rnd() * 12) * Math.PI / 180;
    const to = hit ? { x: -SIDE, y: 1.1 } : rnd() < 0.5 ? { x: -2.25 + rnd() * 0.15, y: 0 } : { x: -SIDE - 2.6 - rnd() * 0.8, y: 0 };
    const dx = GRINCH_HAND.x - to.x, dy = to.y - GRINCH_HAND.y;
    const v = Math.sqrt(G * dx * dx / (2 * Math.cos(a) ** 2 * (dx * Math.tan(a) - dy)));
    return { x: -Math.cos(a) * v, y: Math.sin(a) * v };
  }
  // Der allererste Wurf des Grinchs geht immer daneben
  const grinchHits = (n, rnd = Math.random) => n > 0 && rnd() < GRINCH_HIT;
  const Schnee3DLogic = { G, HEARTS, SIDE, KID_HAND, GRINCH_HAND, ANGLE_MIN, ANGLE_MAX, ANGLE_SECS, POWER_SECS, GRINCH_HIT, BALL_R, TARGETS, pendel, angleAt, powerAt, kidVelocity, stepBall, hitTest, simulate, grinchThrow, grinchHits };
  if (typeof module !== 'undefined' && module.exports) module.exports = Schnee3DLogic; else root.Schnee3DLogic = Schnee3DLogic;
})(this);
