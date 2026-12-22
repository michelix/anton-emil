/* Schneeball-Duell: reine Logik, im Browser als window.Schnee3DLogic.
   Seitenansicht: x = waagerecht (Seite „links“ negativ, Seite „rechts“ positiv), y = Höhe.
   Die Figuren sind klein gegen ihren Abstand (etwa 1 : 7), sonst trifft jeder Wurf. */
(function (root) {
  const G = 9.8, HEARTS = 3, STARS_TO_WIN = 3;
  const SIDE_MIN = 4.4, SIDE_MAX = 5.2, HILLS = [0, 0.7, 1.3];     // Abstand zur Mitte und Hügelhöhen
  const HAND = { x: 0.42, y: 0.8 };                         // Hand vor bzw. über den Füßen
  const DIR = { links: 1, rechts: -1 };                     // Wurfrichtung
  const other = side => (side === 'links' ? 'rechts' : 'links');
  const ANGLE_MIN = 15, ANGLE_MAX = 75, ANGLE_SECS = 3.4;   // Pfeil: Winkel in Grad, Sekunden für einmal auf und ab
  const POWER_SECS = 3;                                     // Stärke: Sekunden für einmal grün → rot → grün
  const V_MIN = 5, V_MAX = 13;                              // Abwurfgeschwindigkeit bei Stärke 0 und 1
  const BALL_R = 0.13, BLOCK = 0.4, STEP = 1 / 120;
  /* Hindernis in der Mitte: 'iglu' (Kuppel), 'turm' (Mauer bis top) oder 'fenster' (Mauer mit Loch der halben Höhe loch um mitte).
     fahrt = so weit fährt das Fenster nach oben und unten, wind = größte Seitenbeschleunigung, grinch = Trefferquote */
  const ROUNDS = [
    { name: 'Iglu', kind: 'iglu', grinch: 0.2 },
    { name: 'Hoher Eisturm', kind: 'turm', top: 3.2, grinch: 0.25 },
    { name: 'Durch das Fenster', kind: 'fenster', mitte: 3, loch: 0.9, fahrt: 0, grinch: 0.3 },
    { name: 'Das Fenster fährt', kind: 'fenster', mitte: 3, loch: 0.9, fahrt: 0.7, grinch: 0.35 },
    { name: 'Fenster und Wind', kind: 'fenster', mitte: 3, loch: 0.9, fahrt: 0.7, wind: 1.2, grinch: 0.4 }
  ];
  const WALL_HALF = 0.35, WALL_OVER = 2, IGLU_R = 1.4, FAHRT_SECS = 5, TOP_MIN = 1.6, LOCH_EXTRA = 0.8;
  // Trefferflächen als Kreise über den Füßen
  const BODY = {
    grinch: [{ y: 0.36, r: 0.32 }, { y: 0.78, r: 0.35 }, { y: 1.14, r: 0.4 }],
    kind: [{ y: 0.36, r: 0.29 }, { y: 0.95, r: 0.36 }]
  };
  const FLOCKE = { vor: 1.9, y: 0.33, r: 0.26 };            // steht nur beim Grinch im Weg, so weit vor ihm
  const HILL_TOP = 0.75, HILL_FOOT = 1.5;                   // halbe Breite oben und am Fuß
  const GIFT_R = 0.45;
  /* Aufstellung einer Runde { links: {x, y}, rechts: {x, y} }: Runde 1 eben, danach anderer Abstand und Hügel.
     Bei Anton gegen Emil stehen beide gleich, damit es gerecht ist. */
  function lineup(i, gleich, rnd = Math.random) {
    const far = () => SIDE_MIN + rnd() * (SIDE_MAX - SIDE_MIN), hill = () => (i === 0 ? 0 : HILLS[Math.floor(rnd() * HILLS.length)]);
    const l = { x: -far(), y: hill() };
    return { links: l, rechts: gleich ? { x: -l.x, y: l.y } : { x: far(), y: hill() } };
  }
  const handOf = (pos, side) => ({ x: pos[side].x + HAND.x * DIR[side], y: pos[side].y + HAND.y });
  // Bodenhöhe samt Hügeln
  function groundAt(pos, x) {
    return Math.max(...['links', 'rechts'].map(s => {
      const d = Math.abs(x - pos[s].x);
      return pos[s].y * Math.min(1, Math.max(0, (HILL_FOOT - d) / (HILL_FOOT - HILL_TOP)));
    }));
  }
  // gleichmäßig von 0 nach 1 und zurück
  function pendel(t, secs) { const k = (t / secs) % 1; return k < 0.5 ? k * 2 : 2 - k * 2; }
  const angleAt = t => ANGLE_MIN + (ANGLE_MAX - ANGLE_MIN) * pendel(t, ANGLE_SECS);
  const powerAt = t => pendel(t, POWER_SECS);
  const windowShift = (round, t) => (round.fahrt ? Math.sin(t / FAHRT_SECS * Math.PI * 2) * round.fahrt : 0);
  // Mauerstücke zur Zeit t als [y0, y1]; unten/oben = schon herausgeschlagene Höhe am Fensterrand
  function wallParts(round, t) {
    if (round.kind === 'turm') return [[-1, round.top]];
    if (round.kind !== 'fenster') return [];
    const c = round.mitte + windowShift(round, t);
    return [[-3, c - round.loch - (round.unten || 0)], [c + round.loch + (round.oben || 0), c + round.loch + WALL_OVER]];
  }
  // Ein Treffer auf Höhe y bricht einen Eisblock heraus; true, wenn noch einer da war (round wird verändert)
  function breakIce(round, y, t) {
    if (round.kind === 'turm') { if (round.top - BLOCK < TOP_MIN) return false; round.top -= BLOCK; return true; }
    if (round.kind !== 'fenster') return false;
    const k = y < round.mitte + windowShift(round, t) ? 'unten' : 'oben';
    if ((round[k] || 0) + BLOCK > LOCH_EXTRA + 1e-9) return false;
    round[k] = (round[k] || 0) + BLOCK; return true;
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
     ctx = { from, foe: 'grinch' | 'kind', round, wind, pos } */
  function hitTest(p, ctx, t) {
    const near = (x, y, r) => Math.hypot(p.x - x, p.y - y) <= r + BALL_R;
    if (ctx.round.kind === 'iglu' ? near(0, 0, IGLU_R) : wallParts(ctx.round, t).some(([y0, y1]) =>
      Math.hypot(Math.max(0, Math.abs(p.x) - WALL_HALF), Math.max(y0 - p.y, 0, p.y - y1)) <= BALL_R)) return 'hindernis';
    const pos = ctx.pos, on = (side, body) => ctx.from !== side && body.some(c => near(pos[side].x, pos[side].y + c.y, c.r));
    if (ctx.foe === 'grinch' && near(pos.rechts.x - FLOCKE.vor, FLOCKE.y, FLOCKE.r)) return 'flocke';
    if (on('links', BODY.kind)) return 'links';
    if (on('rechts', BODY[ctx.foe])) return 'rechts';
    return p.y < groundAt(pos, p.x) + 0.03 ? 'boden' : null;
  }
  // Ganzen Wurf durchrechnen; t0 = Zeit beim Loslassen (für das fahrende Fenster)
  function simulate(v, ctx, t0 = 0) {
    const h = handOf(ctx.pos, ctx.from), b = { p: { x: h.x, y: h.y }, v: { x: v.x, y: v.y } };
    for (let i = 1; i <= 720; i++) {
      stepBall(b, STEP, ctx.wind || 0);
      const hit = hitTest(b.p, ctx, t0 + i * STEP);
      if (hit) return { hit, x: b.p.x, t: i * STEP };
    }
    return { hit: 'boden', x: b.p.x, t: 6 };
  }
  // Sucht einen Wurf mit dem gewünschten Ausgang (Grinch und Tests); null, wenn es gerade keinen gibt
  function plan(want, ctx, t0 = 0, rnd = Math.random) {
    for (let i = 0; i < 1200; i++) {
      const angle = 25 + rnd() * 50, power = 0.3 + rnd() * 0.7;
      if (want.includes(simulate(velocity(ctx.from, angle, power), ctx, t0).hit)) return { angle, power };
    }
    return null;
  }
  // Platz für das fliegende Geschenk: der höchste Punkt eines Wurfs, der auch den Gegner trifft
  const GIFT_TOP = 4.4;
  function giftSpot(ctx, t0 = 0, rnd = Math.random) {
    const p = plan([other(ctx.from)], ctx, t0, rnd);
    if (!p) return null;
    const h = handOf(ctx.pos, ctx.from), v = velocity(ctx.from, p.angle, p.power), top = h.y + v.y * v.y / (2 * G);
    // hohe Bogen: Geschenk tiefer an dieselbe Bahn hängen, damit es im Bild bleibt
    const y = Math.min(top, GIFT_TOP), t = (v.y - Math.sqrt(Math.max(0, v.y * v.y - 2 * G * (y - h.y)))) / G;
    return { x: h.x + v.x * t + (ctx.wind || 0) * t * t / 2, y };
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
  const Schnee3DLogic = { G, HEARTS, STARS_TO_WIN, SIDE_MIN, SIDE_MAX, HILLS, HILL_TOP, HILL_FOOT, DIR, other, ANGLE_MIN, ANGLE_MAX, ANGLE_SECS, POWER_SECS, BALL_R, BLOCK, STEP, ROUNDS, WALL_HALF, WALL_OVER, FLOCKE, GIFT_R, lineup, handOf, groundAt, pendel, angleAt, powerAt, windowShift, wallParts, breakIce, velocity, stepBall, hitTest, simulate, plan, giftSpot, grinchHits, windFor, streak };
  if (typeof module !== 'undefined' && module.exports) module.exports = Schnee3DLogic; else root.Schnee3DLogic = Schnee3DLogic;
})(this);
