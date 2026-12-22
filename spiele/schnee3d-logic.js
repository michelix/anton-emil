/* Schneeball-Duell: reine Logik, im Browser als window.Schnee3DLogic.
   Seitenansicht: x = waagerecht (Seite „links“ bei -SIDE, Seite „rechts“ bei +SIDE), y = Höhe. */
(function (root) {
  const G = 9.8, HEARTS = 3, SIDE = 3.4, STARS_TO_WIN = 3;
  const HAND = { links: { x: -SIDE + 0.55, y: 1.1 }, rechts: { x: SIDE - 0.55, y: 1.1 } };
  const DIR = { links: 1, rechts: -1 };                     // Wurfrichtung
  const other = side => (side === 'links' ? 'rechts' : 'links');
  const ANGLE_MIN = 15, ANGLE_MAX = 75, ANGLE_SECS = 3.4;   // Pfeil: Winkel in Grad, Sekunden für einmal auf und ab
  const POWER_SECS = 2.6;                                   // Stärke: Sekunden für einmal grün → rot → grün
  const V_MIN = 3, V_MAX = 11;                              // Abwurfgeschwindigkeit bei Stärke 0 und 1
  const BALL_R = 0.16, STEP = 1 / 120;
  /* Hindernis in der Mitte: 'iglu' (Kuppel), 'turm' (Mauer bis top) oder 'fenster' (Mauer mit Loch der halben Höhe loch um mitte).
     fahrt = so weit fährt das Fenster nach oben und unten, wind = größte Seitenbeschleunigung, grinch = Trefferquote */
  const ROUNDS = [
    { name: 'Iglu', kind: 'iglu', grinch: 0.3 },
    { name: 'Hoher Eisturm', kind: 'turm', top: 2.5, grinch: 0.35 },
    { name: 'Durch das Fenster', kind: 'fenster', mitte: 2.4, loch: 0.85, fahrt: 0, grinch: 0.4 },
    { name: 'Das Fenster fährt', kind: 'fenster', mitte: 2.5, loch: 0.85, fahrt: 0.6, grinch: 0.45 },
    { name: 'Fenster und Wind', kind: 'fenster', mitte: 2.5, loch: 0.85, fahrt: 0.6, wind: 1.4, grinch: 0.5 }
  ];
  const WALL_HALF = 0.35, WALL_OVER = 2, IGLU_R = 1.4, FAHRT_SECS = 5;
  // Trefferflächen als Kreise; x = Abstand zur eigenen Seite
  const BODY = {
    grinch: [{ y: 0.55, r: 0.5 }, { y: 1.2, r: 0.55 }, { y: 1.75, r: 0.6 }],
    kind: [{ y: 0.5, r: 0.4 }, { y: 1.3, r: 0.5 }]
  };
  const FLOCKE = { x: 2.05, y: 0.45, r: 0.36 };             // steht nur beim Grinch im Weg
  // gleichmäßig von 0 nach 1 und zurück
  function pendel(t, secs) { const k = (t / secs) % 1; return k < 0.5 ? k * 2 : 2 - k * 2; }
  const angleAt = t => ANGLE_MIN + (ANGLE_MAX - ANGLE_MIN) * pendel(t, ANGLE_SECS);
  const powerAt = t => pendel(t, POWER_SECS);
  const windowShift = (round, t) => (round.fahrt ? Math.sin(t / FAHRT_SECS * Math.PI * 2) * round.fahrt : 0);
  // Mauerstücke zur Zeit t als [y0, y1]
  function wallParts(round, t) {
    if (round.kind === 'turm') return [[-1, round.top]];
    if (round.kind !== 'fenster') return [];
    const c = round.mitte + windowShift(round, t);
    return [[-3, c - round.loch], [c + round.loch, c + round.loch + WALL_OVER]];
  }
  function velocity(side, angle, power) {
    const v = V_MIN + (V_MAX - V_MIN) * power, a = angle * Math.PI / 180;
    return { x: Math.cos(a) * v * DIR[side], y: Math.sin(a) * v };
  }
  function stepBall(b, dt, wind = 0) {
    b.v.x += wind * dt; b.v.y -= G * dt; b.p.x += b.v.x * dt; b.p.y += b.v.y * dt;
    return b;
  }
  /* Was berührt der Ball bei p? 'links' | 'rechts' | 'flocke' | 'hindernis' | 'boden' | null (der Werfer selbst zählt nicht)
     ctx = { from, foe: 'grinch' | 'kind', round, wind } */
  function hitTest(p, ctx, t) {
    const near = (x, y, r) => Math.hypot(p.x - x, p.y - y) <= r + BALL_R;
    if (ctx.round.kind === 'iglu' ? near(0, 0, IGLU_R) : wallParts(ctx.round, t).some(([y0, y1]) =>
      Math.hypot(Math.max(0, Math.abs(p.x) - WALL_HALF), Math.max(y0 - p.y, 0, p.y - y1)) <= BALL_R)) return 'hindernis';
    if (ctx.foe === 'grinch' && near(FLOCKE.x, FLOCKE.y, FLOCKE.r)) return 'flocke';
    if (ctx.from !== 'links' && BODY.kind.some(c => near(-SIDE, c.y, c.r))) return 'links';
    if (ctx.from !== 'rechts' && BODY[ctx.foe].some(c => near(SIDE, c.y, c.r))) return 'rechts';
    return p.y < 0.03 ? 'boden' : null;
  }
  // Ganzen Wurf durchrechnen; t0 = Zeit beim Loslassen (für das fahrende Fenster)
  function simulate(v, ctx, t0 = 0) {
    const h = HAND[ctx.from], b = { p: { x: h.x, y: h.y }, v: { x: v.x, y: v.y } };
    for (let i = 1; i <= 720; i++) {
      stepBall(b, STEP, ctx.wind || 0);
      const hit = hitTest(b.p, ctx, t0 + i * STEP);
      if (hit) return { hit, x: b.p.x, t: i * STEP };
    }
    return { hit: 'boden', x: b.p.x, t: 6 };
  }
  // Sucht einen Wurf mit dem gewünschten Ausgang (Grinch und Tests); null, wenn es gerade keinen gibt
  function plan(want, ctx, t0 = 0, rnd = Math.random) {
    for (let i = 0; i < 500; i++) {
      const angle = 25 + rnd() * 50, power = 0.3 + rnd() * 0.7;
      if (want.includes(simulate(velocity(ctx.from, angle, power), ctx, t0).hit)) return { angle, power };
    }
    return null;
  }
  // Der allererste Wurf des Grinchs geht immer daneben
  const grinchHits = (n, round, rnd = Math.random) => n > 0 && rnd() < round.grinch;
  // Wind je Wurf: mal von links, mal von rechts, schwach oder stark
  const windFor = (round, rnd = Math.random) => (round.wind ? round.wind * (rnd() < 0.5 ? -1 : 1) * (rnd() < 0.5 ? 0.5 : 1) : 0);
  // Zwei Treffer hintereinander → der nächste Ball ist golden und kostet 2 Herzen
  function streak(s, hit) {
    if (s.golden) return { n: 0, golden: false };
    const n = hit ? s.n + 1 : 0;
    return n >= 2 ? { n: 0, golden: true } : { n, golden: false };
  }
  const Schnee3DLogic = { G, HEARTS, SIDE, STARS_TO_WIN, HAND, DIR, other, ANGLE_MIN, ANGLE_MAX, ANGLE_SECS, POWER_SECS, BALL_R, STEP, ROUNDS, WALL_HALF, WALL_OVER, FLOCKE, pendel, angleAt, powerAt, windowShift, wallParts, velocity, stepBall, hitTest, simulate, plan, grinchHits, windFor, streak };
  if (typeof module !== 'undefined' && module.exports) module.exports = Schnee3DLogic; else root.Schnee3DLogic = Schnee3DLogic;
})(this);
