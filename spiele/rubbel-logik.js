/* Eis-Detektive: Regeln ohne Anzeige, im Browser als window.Rubbel
   Das Eis ist ein Raster aus Zellen (ZELLE Einheiten). wische() und tick() ändern den Stand und melden Ereignisse zurück. */
(function (root) {
  const ZELLE = 20, HAND = 44, FEUERHAND = 1.9, FEUER_SEK = 5, KOMBO_SEK = 6, KOMBO_MAX = 5;
  const KITZEL_SEK = 4, KITZEL_WEG = 850, BOSS_WEG = 1250, BOSS_LEBEN = 3, KAKAO = 50;
  const FARBEN = ['rot', 'blau', 'gruen'], BILDER = ['stube', 'gipfel', 'wald'];
  const RAENGE = [[1, 'Frostnase'], [3, 'Eis-Spürnase'], [5, 'Eis-Detektiv'], [7, 'Meisterdetektiv'], [10, 'Eis-Legende']];

  function plan(level) {
    const boss = level % 3 === 0;
    return {
      boss, bild: BILDER[(level - 1) % 3],
      geschenke: boss ? 0 : Math.min(7, 3 + Math.floor((level - 1) * .6)),
      grinche: boss || level === 1 ? 0 : level < 5 ? 1 : level < 8 ? 2 : 3,
      kosten: boss ? .05 : Math.min(.3, .11 + .016 * (level - 1)),      // Wärme je Zelle
      fund: Math.max(5, 12 - .6 * level),                  // Wärme je Geschenk
      wind: boss ? Math.min(6, 2.6 + .26 * level) : Math.min(4.5, .7 + .3 * level),   // Wärme je Sekunde
      tempo: 120 + 22 * level                              // Grinch bei der Jagd
    };
  }
  const abst = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function stelle(w, h, r, andere, rand) {
    const m = r + 25;
    for (let weit = 300; ; weit -= 15) for (let i = 0; i < 25; i++) {
      const p = { x: m + rand() * (w - 2 * m), y: m + rand() * (h - 2 * m) };
      if (weit < 60 || andere.every(d => abst(d, p) >= weit)) return p;
    }
  }
  // Spur aus Punkten, die vom Ding wegführt; die beste von mehreren Richtungen
  function spur(ding, andere, w, h, rand) {
    let beste = [];
    for (let v = 0; v < 24 && beste.length < 5; v++) {
      let a = rand() * Math.PI * 2, x = ding.x + Math.cos(a) * (ding.r + 28), y = ding.y + Math.sin(a) * (ding.r + 28);
      const s = [], bieg = (rand() - .5) * .5;
      while (s.length < 5 && x > 35 && y > 35 && x < w - 35 && y < h - 35 && andere.every(d => Math.hypot(d.x - x, d.y - y) > d.r + 35)) {
        s.push({ x, y, a, da: false }); a += bieg; x += Math.cos(a) * 62; y += Math.sin(a) * 62;
      }
      if (s.length > beste.length) beste = s;
    }
    return beste;
  }
  function neu(level, w, h, rand = Math.random) {
    const p = plan(level), cols = Math.ceil(w / ZELLE), rows = Math.ceil(h / ZELLE), dinge = [];
    const dazu = (art, r, extra) => dinge.push(Object.assign({ art, r, weg: false, wach: 0, kitzel: 0, spur: [] }, stelle(w, h, r, dinge, rand), extra));
    for (let i = 0; i < p.geschenke; i++) dazu('geschenk', 68, { farbe: FARBEN[i % 3] });
    for (let i = 0; i < p.grinche; i++) dazu('grinch', 95, {});
    dinge.forEach(d => { d.spur = spur(d, dinge.filter(x => x !== d), w, h, rand); });
    if (p.boss) { dazu('boss', 100, { leben: BOSS_LEBEN, puste: 5 }); const a = rand() * 6.28; dinge[0].vx = Math.cos(a); dinge[0].vy = Math.sin(a); }
    return { level, plan: p, w, h, cols, rows, frei: new Uint8Array(cols * rows), dinge, warm: 100, kombo: 0, seit: 99, feuer: 0, heiss: 0, funde: 0, punkte: 0, fertig: false, kalt: false, rand };
  }
  const handgroesse = st => HAND * (st.heiss > 0 ? FEUERHAND : 1);
  // Zellen im Kreis setzen (an = 1 frei, 0 zugefroren); gibt die Zahl der geänderten Zellen zurück
  function kreis(st, x, y, r, an) {
    let n = 0;
    for (let cy = Math.max(0, Math.floor((y - r) / ZELLE)); cy <= Math.min(st.rows - 1, Math.floor((y + r) / ZELLE)); cy++)
      for (let cx = Math.max(0, Math.floor((x - r) / ZELLE)); cx <= Math.min(st.cols - 1, Math.floor((x + r) / ZELLE)); cx++) {
        const i = cy * st.cols + cx;
        if (st.frei[i] !== an && Math.hypot((cx + .5) * ZELLE - x, (cy + .5) * ZELLE - y) <= r) { st.frei[i] = an; n++; }
      }
    return n;
  }
  function istFrei(st, x, y) { const cx = Math.floor(x / ZELLE), cy = Math.floor(y / ZELLE); return cx >= 0 && cy >= 0 && cx < st.cols && cy < st.rows && st.frei[cy * st.cols + cx] === 1; }
  function anteil(st, d) {
    let n = 0, f = 0; const r = d.r * .8;
    for (let y = d.y - r; y <= d.y + r; y += ZELLE) for (let x = d.x - r; x <= d.x + r; x += ZELLE) if (Math.hypot(x - d.x, y - d.y) <= r) { n++; if (istFrei(st, x, y)) f++; }
    return n ? f / n : 0;
  }
  const waerme = (st, n) => { st.warm = Math.max(0, Math.min(100, st.warm + n)); };
  // Ein Fund: Kombo, Flammen, Punkte
  function fund(st, d, typ, wert, warm, ev) {
    st.kombo = st.seit <= KOMBO_SEK ? Math.min(KOMBO_MAX, st.kombo + 1) : 1;
    st.seit = 0; st.funde++; waerme(st, warm);
    const p = wert * st.kombo; st.punkte += p;
    ev.push({ typ, ding: d, x: d.x, y: d.y, wert: p, kombo: st.kombo });
    st.feuer += st.kombo > 1 ? 2 : 1;
    if (st.feuer >= 3) { st.feuer = 0; st.heiss = FEUER_SEK; ev.push({ typ: 'feuer' }); }
  }
  function pruefeFertig(st, ev) {
    if (st.fertig || st.dinge.some(d => (d.art === 'geschenk' || d.art === 'boss') && !d.weg)) return;
    st.fertig = true; ev.push({ typ: 'fertig' });
  }
  function wische(st, x0, y0, x1, y1) {
    const ev = [];
    if (st.fertig || st.kalt) return ev;
    const q = handgroesse(st), weg = Math.hypot(x1 - x0, y1 - y0), s = Math.max(1, Math.ceil(weg / (q * .4)));
    let neuFrei = 0;
    for (let i = 1; i <= s; i++) {
      const x = x0 + (x1 - x0) * i / s, y = y0 + (y1 - y0) * i / s;
      neuFrei += kreis(st, x, y, q, 1);
      for (const d of st.dinge) {
        if (d.weg || !(d.art === 'boss' || d.wach > 0) || Math.hypot(x - d.x, y - d.y) > d.r + q * .5) continue;
        d.kitzel += weg / s / (d.art === 'boss' ? BOSS_WEG : KITZEL_WEG);
      }
    }
    if (st.heiss <= 0) waerme(st, -neuFrei * st.plan.kosten);
    for (const d of st.dinge) {
      if (d.weg) continue;
      if (d.art === 'geschenk' || d.art === 'grinch') for (const p of d.spur) if (!p.da && istFrei(st, p.x, p.y)) {
        p.da = true;
        if (d.art === 'geschenk') { st.punkte += 10; ev.push({ typ: 'stern', x: p.x, y: p.y, nr: d.spur.filter(z => z.da).length }); }
      }
      if (d.art === 'geschenk' && neuFrei && anteil(st, d) >= .55) { d.weg = true; kreis(st, d.x, d.y, d.r + 30, 1); fund(st, d, 'geschenk', 100, st.plan.fund, ev); }
      else if (d.art === 'grinch') {
        if (d.wach > 0) { if (d.kitzel >= 1) { d.weg = true; d.wach = 0; kreis(st, d.x, d.y, d.r + 30, 1); fund(st, d, 'gekitzelt', 200, 12, ev); } }
        else if (neuFrei && anteil(st, d) >= .45) { d.wach = KITZEL_SEK; d.kitzel = 0; ev.push({ typ: 'wach', ding: d, x: d.x, y: d.y }); }
      } else if (d.art === 'boss' && d.kitzel >= 1) {
        d.kitzel = 0; d.leben--;
        if (d.leben <= 0) { d.weg = true; fund(st, d, 'gefangen', 500, 20, ev); }
        else {
          fund(st, d, 'treffer', 150, 8, ev);
          const p = stelle(st.w, st.h, d.r, [{ x: d.x, y: d.y }], st.rand); d.x = p.x; d.y = p.y; d.puste = 3;
          friere(st, d.x, d.y, 260, ev);
        }
      }
    }
    pruefeFertig(st, ev);
    if (st.warm <= 0 && !st.fertig) { st.kalt = true; ev.push({ typ: 'kalt' }); }
    return ev;
  }
  function friere(st, x, y, r, ev) { kreis(st, x, y, r, 0); ev.push({ typ: 'zu', x, y, r }); }
  function tick(st, dt) {
    const ev = [];
    if (st.fertig || st.kalt || !dt) return ev;
    st.seit += dt; if (st.seit > KOMBO_SEK) st.kombo = 0;
    if (st.heiss > 0) { st.heiss -= dt; if (st.heiss <= 0) { st.heiss = 0; ev.push({ typ: 'feuerAus' }); } }
    else waerme(st, -st.plan.wind * dt);
    for (const d of st.dinge) {
      if (d.weg) continue;
      if (d.art === 'grinch' && d.wach > 0) {
        d.wach -= dt;
        if (d.wach <= 0) { d.wach = 0; d.kitzel = 0; waerme(st, -12); friere(st, d.x, d.y, 300, ev); ev.push({ typ: 'gepustet', ding: d, x: d.x, y: d.y }); }
      } else if (d.art === 'boss') {
        d.kitzel = Math.max(0, d.kitzel - dt * .1);
        const v = st.plan.tempo * (1 + .3 * (BOSS_LEBEN - d.leben)) * (d.kitzel > .05 ? .55 : 1), m = d.r + 5;
        d.x += d.vx * v * dt; d.y += d.vy * v * dt;
        if (d.x < m || d.x > st.w - m) { d.vx = d.x < m ? Math.abs(d.vx) : -Math.abs(d.vx); d.x = Math.max(m, Math.min(st.w - m, d.x)); }
        if (d.y < m || d.y > st.h - m) { d.vy = d.y < m ? Math.abs(d.vy) : -Math.abs(d.vy); d.y = Math.max(m, Math.min(st.h - m, d.y)); }
        d.puste -= dt;
        if (d.puste <= 0) { d.puste = 4; const a = st.rand() * 6.28; d.vx = Math.cos(a); d.vy = Math.sin(a); friere(st, d.x, d.y, 210, ev); }
      }
    }
    if (st.warm <= 0) { st.kalt = true; ev.push({ typ: 'kalt' }); }
    return ev;
  }
  function kakao(st) { st.kalt = false; st.warm = KAKAO; }
  const sterne = st => (st.warm >= 60 ? 3 : st.warm >= 30 ? 2 : 1);
  const bonus = st => ({ runde: 100 + 50 * st.level, warm: Math.round(st.warm) * 3 });
  const rang = geschafft => { let r = RAENGE[0], nach = null; for (const x of RAENGE) if (geschafft >= x[0]) r = x; else if (!nach) nach = x; return { name: r[1], nach: nach && { name: nach[1], fehlt: nach[0] - geschafft } }; };
  const Rubbel = { ZELLE, HAND, KOMBO_SEK, KOMBO_MAX, FEUER_SEK, KITZEL_SEK, BOSS_LEBEN, KAKAO, plan, neu, wische, tick, handgroesse, istFrei, anteil, kakao, sterne, bonus, rang };
  if (typeof module !== 'undefined' && module.exports) module.exports = Rubbel; else root.Rubbel = Rubbel;
})(this);
