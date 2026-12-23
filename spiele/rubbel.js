/* Eis-Detektive: Anzeige, Finger, Effekte und Töne. Regeln in rubbel-logik.js, Rahmen in ui.js (window.Spielecke) */
(function () {
  'use strict';
  const R = window.Rubbel, S = window.Spielecke;
  if (!R || !S) return;
  const $ = s => document.querySelector(s), q = n => document.querySelector(`#rubbel [data-r=${n}]`);
  const feld = q('feld'), cv = q('bild'), ctx = cv.getContext('2d'), karte = q('karte');
  const eis = document.createElement('canvas'), ex = eis.getContext('2d');        // das Eis mit den freien Stellen
  const voll = document.createElement('canvas'), vx = voll.getContext('2d');      // unberührtes Eis, zum Wiederzufrieren
  const TAU = Math.PI * 2, FARBE = { anton: '#d8232f', emil: '#2467c9' };
  const bilder = {};
  const lade = n => bilder[n] || (bilder[n] = Object.assign(new Image(), { src: `img/rubbel/${n}.webp` }));
  let st = null, sp = null, W = 800, H = 1100, k = 1, t = 0;
  let teile = [], texte = [], flieger = [], finger = new Map(), hand = null, wackel = 0, eisWeg = 0, laeuft = false, glitzer = 1.5, wisch = 0, klopf = 0;

  /* ---------- Eis malen ---------- */
  function farn(x, px, py, w, l, tiefe) {
    if (l < 9 || !tiefe) return;
    let qx = px, qy = py; const n = 7;
    x.lineWidth = Math.max(1, tiefe * 1.3); x.beginPath(); x.moveTo(px, py);
    for (let i = 0; i < n; i++) { w += (Math.random() - .5) * .16; qx += Math.cos(w) * l / n; qy += Math.sin(w) * l / n; x.lineTo(qx, qy); }
    x.stroke();
    for (let i = 1; i < n; i++) { const f = i / n, ax = px + (qx - px) * f, ay = py + (qy - py) * f, m = l * .42 * (1 - f * .6); farn(x, ax, ay, w + .95, m, tiefe - 1); farn(x, ax, ay, w - .95, m, tiefe - 1); }
  }
  function maleEis() {
    const x = vx; x.setTransform(k, 0, 0, k, 0, 0); x.globalCompositeOperation = 'source-over';
    const g = x.createLinearGradient(0, 0, W * .4, H); g.addColorStop(0, '#5f93c4'); g.addColorStop(.5, '#8fb9de'); g.addColorStop(1, '#c4def4'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 45; i++) { const a = Math.random() * W, b = Math.random() * H, r = 60 + Math.random() * 200, f = x.createRadialGradient(a, b, 0, a, b, r); f.addColorStop(0, '#ffffff33'); f.addColorStop(1, '#ffffff00'); x.fillStyle = f; x.fillRect(a - r, b - r, 2 * r, 2 * r); }
    x.strokeStyle = '#ffffff85'; x.lineCap = 'round';
    for (let i = 0; i < 26; i++) { const s = i % 4, p = Math.random(); farn(x, s === 0 ? 0 : s === 1 ? W : p * W, s === 2 ? 0 : s === 3 ? H : p * H, [0, 3.14, 1.57, -1.57][s] + (Math.random() - .5), 220 + Math.random() * 260, 3); }
    ex.setTransform(1, 0, 0, 1, 0, 0); ex.globalCompositeOperation = 'source-over'; ex.drawImage(voll, 0, 0); ex.setTransform(k, 0, 0, k, 0, 0);
  }
  function kratz(x0, y0, x1, y1, r) {
    ex.globalCompositeOperation = 'destination-out';
    const s = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (r * .3)));
    for (let i = 1; i <= s; i++) {
      const u = x0 + (x1 - x0) * i / s, o = y0 + (y1 - y0) * i / s, g = ex.createRadialGradient(u, o, r * .6, u, o, r * 1.12);
      g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); ex.fillStyle = g; ex.beginPath(); ex.arc(u, o, r * 1.12, 0, TAU); ex.fill();
    }
  }
  const zuFrieren = [];                                    // wachsende Eiskreise nach dem Pusten
  function friert(dt) {
    for (let i = zuFrieren.length - 1; i >= 0; i--) {
      const z = zuFrieren[i]; z.t = Math.min(1, z.t + dt * 3);
      ex.save(); ex.globalCompositeOperation = 'source-over'; ex.beginPath(); ex.arc(z.x, z.y, z.r * z.t, 0, TAU); ex.clip();
      ex.setTransform(1, 0, 0, 1, 0, 0); ex.drawImage(voll, 0, 0); ex.restore();
      if (z.t >= 1) { zuFrieren.splice(i, 1); nachkratzen(z); }
    }
  }
  // Wo während des Zufrierens schon wieder gerubbelt wurde, bleibt es frei
  function nachkratzen(z) {
    const Z = R.ZELLE;
    for (let y = z.y - z.r; y <= z.y + z.r; y += Z) for (let x = z.x - z.r; x <= z.x + z.r; x += Z) if (R.istFrei(st, x, y) && Math.hypot(x - z.x, y - z.y) < z.r - 10) kratz(x, y, x, y, 18);
  }

  /* ---------- Größe: ein festes Feld, das immer ganz auf den Bildschirm passt ---------- */
  function groesse() {
    if (!st || $('#rubbel').hidden) return;
    const r = feld.parentElement.getBoundingClientRect(), oben = feld.getBoundingClientRect().top + scrollY;
    const bw = r.width, bh = Math.max(230, innerHeight - oben - 12), f = Math.min(bw / W, bh / H);
    feld.style.width = Math.floor(W * f) + 'px'; feld.style.height = Math.floor(H * f) + 'px';
  }
  function feldWahl() {
    const r = $('#rubbel').getBoundingClientRect(), hoch = innerHeight - feld.getBoundingClientRect().top - 12;
    // gleich viel Eis auf jedem Bildschirm, nur die Form richtet sich nach dem Platz
    const form = Math.max(.56, Math.min(1.75, r.width / Math.max(230, hoch)));
    W = Math.round(Math.sqrt(880000 * form)); H = Math.round(880000 / W);
    const b = Math.min(r.width, hoch * form);
    k = Math.min(1.5, Math.max(.6, b * Math.min(2, devicePixelRatio || 1) / W));
    for (const c of [cv, eis, voll]) { c.width = Math.round(W * k); c.height = Math.round(H * k); }
  }
  addEventListener('resize', groesse);

  /* ---------- Kratzgeräusch: Rauschen, so laut wie die Hand schnell ist ---------- */
  let laut = null;
  function rauschen() {
    const ac = S.ac; if (!ac || laut) return;
    const n = ac.sampleRate, b = ac.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = .8; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(ac.destination); s.start(); laut = { s, f, g };
  }
  function kratzTon(v) { if (laut) { laut.g.gain.setTargetAtTime(S.stumm() ? 0 : Math.min(.07, v), S.ac.currentTime, .04); laut.f.frequency.setTargetAtTime(st && st.heiss > 0 ? 1100 : 3200, S.ac.currentTime, .05); } }
  const brumm = m => { try { if (navigator.vibrate) navigator.vibrate(m); } catch (_) {} };

  /* ---------- Effekte ---------- */
  function spritz(x, y, n, farben, kraft, art = 'eis') {
    if (S.reduced) n = Math.ceil(n / 5);
    for (let i = 0; i < n && teile.length < 420; i++) { const a = Math.random() * TAU, v = kraft * (.3 + Math.random()); teile.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - kraft * .4, g: art === 'glut' ? -260 : 900, l: .5 + Math.random() * .7, r: 4 + Math.random() * 9, a, d: (Math.random() - .5) * 12, f: farben[i % farben.length], art }); }
  }
  const BUNT = ['#ffd23f', '#ff4d5a', '#5fd35f', '#58b7ff', '#ffffff'], KALT = ['#ffffff', '#d5ecff', '#a9d3f5'];
  function text(s, x, y, gross = 54, farbe = '#ffd45a') { texte.push({ s, x: Math.max(150, Math.min(W - 150, x)), y: Math.max(90, y), gross, farbe, l: 1.25 }); }
  let bannerUhr = 0, zuletztY = H;                       // die Meldung steht dort, wo gerade nicht gerubbelt wird
  function banner(s, cls = '') { const b = q('banner'); b.textContent = s; b.className = 'rb-banner ' + cls + (zuletztY < H * .5 ? ' unten' : ''); void b.offsetWidth; b.classList.add('an'); clearTimeout(bannerUhr); bannerUhr = setTimeout(() => b.classList.remove('an'), 1500); }
  function stern(x, r, r2) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, w = i % 2 ? r2 : r; x.lineTo(Math.cos(a) * w, Math.sin(a) * w); } x.closePath(); }

  /* ---------- Bild ---------- */
  function ding(name, x, y, b, dreh = 0, sx = 1, sy = 1) { const im = lade(name); if (!im.naturalWidth) return; const h = b * im.naturalHeight / im.naturalWidth; ctx.save(); ctx.translate(x, y); ctx.rotate(dreh); ctx.scale(sx, sy); ctx.drawImage(im, -b / 2, -h / 2, b, h); ctx.restore(); }
  function pfote(p) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a - Math.PI / 2); ctx.fillStyle = '#7fd13b'; ctx.strokeStyle = '#2f6b12'; ctx.lineWidth = 3;
    for (const [a, b, c, d] of [[0, 7, 17, 13], [-19, -10, 6, 9], [-7, -19, 6, 9], [8, -19, 6, 9], [20, -9, 6, 9]]) { ctx.beginPath(); ctx.ellipse(a, b, c, d, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  function male() {
    ctx.setTransform(k, 0, 0, k, 0, 0);
    if (wackel > 0 && !S.reduced) { const w = wackel * 26; ctx.translate(W / 2 + (Math.random() - .5) * w, H / 2 + (Math.random() - .5) * w); ctx.scale(1 + w / Math.min(W, H), 1 + w / Math.min(W, H)); ctx.translate(-W / 2, -H / 2); }
    const bg = lade(st.plan.bild); ctx.fillStyle = '#234a86'; ctx.fillRect(0, 0, W, H);
    if (bg.naturalWidth) { const f = Math.max(W / bg.naturalWidth, H / bg.naturalHeight), b = bg.naturalWidth * f, h = bg.naturalHeight * f; ctx.save(); if (st.level % 6 > 3) { ctx.translate(W, 0); ctx.scale(-1, 1); } ctx.drawImage(bg, -(b - W) * .62, -(h - H) / 2, b, h); ctx.restore(); }
    for (const d of st.dinge) {
      for (const p of d.spur) {
        if (d.art === 'grinch') { if (!d.weg) pfote(p); }
        else if (!p.da) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(t * 3 + p.x) * .2); ctx.fillStyle = '#ffd94a'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 3; stern(ctx, 21, 9); ctx.fill(); ctx.stroke(); ctx.restore(); }
      }
      if (d.weg) continue;
      if (d.art === 'geschenk') ding(d.farbe, d.x, d.y, d.r * 2.1, Math.sin(t * 2 + d.x) * .04);
      else { const z = d.wach > 0 || d.art === 'boss' && d.kitzel > .05, w = z ? Math.sin(t * 34) * .09 * (.4 + d.kitzel) : 0; ding('grinch', d.x, d.y, d.r * 2.1, w, 1 + w * .5, 1 - w * .5); }
    }
    if (eisWeg < 1) { ctx.save(); ctx.globalAlpha = 1 - eisWeg; ctx.drawImage(eis, 0, 0, W, H); ctx.restore(); }
    // Jagd: Schatten und Augen scheinen durchs Eis
    for (const d of st.dinge) if (d.art === 'boss' && !d.weg && !R.istFrei(st, d.x, d.y)) {
      ctx.save(); ctx.translate(d.x, d.y + Math.sin(t * 9) * 5); const g = ctx.createRadialGradient(0, 0, 20, 0, 0, d.r * 1.15); g.addColorStop(0, '#12301cb8'); g.addColorStop(1, '#12301c00'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, d.r * 1.15, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e8ff4a'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 27 + d.vx * 8, -8 + d.vy * 6, 15, t % 3 < .12 ? 2 : 11, s * .35, 0, TAU); ctx.fill(); } ctx.restore();
    }
    // Kitzelring: grün füllt sich, der weiße Rand läuft ab
    for (const d of st.dinge) if (!d.weg && (d.wach > 0 || d.art === 'boss')) {
      ctx.lineCap = 'round'; ctx.lineWidth = 18; ctx.strokeStyle = '#0d173699'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 26, 0, TAU); ctx.stroke();
      ctx.lineWidth = 12; ctx.strokeStyle = '#7ee04a'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 26, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, d.kitzel)); ctx.stroke();
      if (d.wach > 0) { ctx.lineWidth = 6; ctx.strokeStyle = d.wach < 1.3 ? '#ff4d5a' : '#fff'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r + 44, -Math.PI / 2, -Math.PI / 2 + TAU * d.wach / R.KITZEL_SEK); ctx.stroke(); }
      if (d.art === 'boss') { ctx.font = '40px "Baloo 2",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 7; ctx.strokeStyle = '#0d1736'; const h = '♥'.repeat(d.leben) + '♡'.repeat(R.BOSS_LEBEN - d.leben); ctx.strokeText(h, d.x, d.y - d.r - 48); ctx.fillStyle = '#ff5a66'; ctx.fillText(h, d.x, d.y - d.r - 48); }
    }
    // Gefundenes hüpft groß heraus und fliegt nach oben zur Leiste
    for (const f of flieger) if (f.t > 0) {
      const a = f.t / f.dauer, auf = Math.min(1, a / .35), ab = Math.max(0, (a - .5) / .5), g = (1 + .55 * Math.sin(auf * Math.PI / 2)) * (1 - ab * .75);
      ctx.globalAlpha = 1 - ab * ab; ding(f.name, f.x + (W * .6 - f.x) * ab * ab * f.flug, f.y - 35 * auf - (f.y + 60) * ab * ab, f.b * g, f.dreh * a * 6 + Math.sin(a * 14) * .12); ctx.globalAlpha = 1;
    }
    for (const p of teile) {
      ctx.save(); ctx.globalAlpha = Math.min(1, p.l * 2.2); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.f;
      if (p.art === 'stern') { stern(ctx, p.r * 1.5, p.r * .7); ctx.fill(); } else if (p.art === 'glut') { ctx.beginPath(); ctx.arc(0, 0, p.r, 0, TAU); ctx.fill(); } else ctx.fillRect(-p.r, -p.r * .55, p.r * 2, p.r * 1.1);
      ctx.restore();
    }
    if (hand && st.heiss > 0) { const r = R.handgroesse(st) * (1.1 + Math.sin(t * 20) * .06), g = ctx.createRadialGradient(hand.x, hand.y, 0, hand.x, hand.y, r * 1.3); g.addColorStop(0, '#fff3b0cc'); g.addColorStop(.5, '#ff9a2ea0'); g.addColorStop(1, '#ff3b1e00'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hand.x, hand.y, r * 1.3, 0, TAU); ctx.fill(); }
    if (hand) handschuh(hand.x, hand.y, st.heiss > 0 ? 1.55 : 1);
    ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    for (const x of texte) { const a = 1.25 - x.l, s = a < .12 ? .5 + a * 5 : 1.1 - Math.min(.1, (a - .12) * .5); ctx.save(); ctx.globalAlpha = Math.min(1, x.l * 3); ctx.translate(x.x, x.y - a * 75); ctx.scale(s, s); ctx.font = `800 ${x.gross}px "Baloo 2",sans-serif`; ctx.lineWidth = x.gross * .24; ctx.strokeStyle = '#3a2412'; ctx.strokeText(x.s, 0, 0); ctx.fillStyle = x.farbe; ctx.fillText(x.s, 0, 0); ctx.restore(); }
    if (st.warm < 25 && laeuft) { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .65); g.addColorStop(0, '#fff0'); g.addColorStop(1, `rgba(235,247,255,${.55 + (S.reduced ? 0 : Math.sin(t * 7) * .2)})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  }
  function handschuh(x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-.25); ctx.scale(s, s); ctx.fillStyle = FARBE[S.player] || FARBE.anton; ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-22, 40); ctx.lineTo(-26, -8); ctx.bezierCurveTo(-26, -48, 26, -48, 26, -8); ctx.lineTo(24, 2); ctx.bezierCurveTo(38, -14, 52, 0, 42, 14); ctx.lineTo(22, 40); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.rect(-28, 36, 56, 20); ctx.fill(); ctx.stroke(); ctx.restore();
  }

  /* ---------- Leiste über dem Feld ---------- */
  let hudAlt = '';
  function hud() {
    const w = q('warm'); w.style.transform = `scaleX(${st.warm / 100})`; q('leiste').classList.toggle('kalt', st.warm < 25); q('leiste').classList.toggle('heiss', st.heiss > 0);
    q('punkte').textContent = (sp.punkte + st.punkte).toLocaleString('de-DE');
    const boss = st.dinge.find(d => d.art === 'boss'), ges = st.dinge.filter(d => d.art === 'geschenk');
    const neu = [ges.map(d => d.farbe + d.weg), boss && boss.leben, st.feuer, st.heiss > 0, sp.kakao].join();
    if (neu === hudAlt) return; hudAlt = neu;
    q('ziele').innerHTML = boss ? `<img src="img/rubbel/gold.webp" class="${boss.weg ? '' : 'aus'}" alt="Goldenes Geschenk">` : ges.map(d => `<img src="img/rubbel/${d.farbe}.webp" class="${d.weg ? '' : 'aus'}" alt="">`).join('');
    q('ziele').setAttribute('aria-label', boss ? 'Fang den Grinch' : `${ges.filter(d => d.weg).length} von ${ges.length} Geschenken`);
    q('flammen').innerHTML = [0, 1, 2].map(i => `<svg viewBox="0 0 24 30" class="${st.heiss > 0 || i < st.feuer ? 'an' : ''}"><path d="M12 1c1 6 9 9 9 18a9 9 0 0 1-18 0c0-4 2-6 4-9 1 2 2 3 3 3 1-4 0-8 2-12z"/></svg>`).join('');
    q('kakao').classList.toggle('aus', !sp.kakao);
  }

  /* ---------- Ereignisse ---------- */
  const TON = [72, 74, 76, 79, 81, 84, 86, 88];
  function melde(ev) {
    for (const e of ev) {
      if (e.typ === 'stern') { sp.stern += 10; S.tone(TON[Math.min(7, e.nr + 1)] + 12, 0, .22, .09); spritz(e.x, e.y, 7, ['#ffd23f', '#fff3b0'], 260, 'stern'); }
      else if (e.typ === 'geschenk') {
        sp.geschenke += e.wert; kratz(e.x, e.y, e.x, e.y, e.ding.r + 30); jubel(e, 40);
        S.chime([72, 76, 79, 84].map(m => m + (e.kombo - 1) * 2), .06, .16); brumm(35);
      } else if (e.typ === 'wach') { banner('Kitzel ihn! Schnell rubbeln!', 'rot'); S.chime([50, 49, 45], .09, .14, 'triangle'); wackel = .5; brumm([30, 40, 30]); }
      else if (e.typ === 'gekitzelt' || e.typ === 'treffer') {
        sp.grinch += e.wert; if (e.typ === 'gekitzelt') kratz(e.x, e.y, e.x, e.y, e.ding.r + 30);
        jubel(e, 50); banner(e.typ === 'gekitzelt' ? 'Hihihi! Weg ist er!' : e.ding.leben === 1 ? 'Noch einmal!' : 'Erwischt! Er flitzt weg!'); S.chime([67, 71, 74, 79, 83], .05, .15, 'triangle'); wackel = .6; brumm(60);
      } else if (e.typ === 'gefangen') {
        sp.grinch += e.wert; jubel(e, 130); banner('Grinch gefangen!', 'gross'); S.chime([60, 64, 67, 72, 76, 79, 84, 88], .07, .17); wackel = 1; brumm([60, 40, 60, 40, 120]);
      } else if (e.typ === 'zu') { zuFrieren.push({ x: e.x, y: e.y, r: e.r, t: 0 }); spritz(e.x, e.y, 26, KALT, 620); S.tone(40, 0, .4, .12, 'triangle'); }
      else if (e.typ === 'gepustet') { banner('Huiii! Alles wieder zu!', 'blau'); wackel = .8; S.chime([62, 57, 52, 47], .07, .12, 'triangle'); brumm(120); }
      else if (e.typ === 'feuer') { banner('Feuerhand!', 'gross'); S.chime([60, 67, 72, 79, 84, 91], .04, .15, 'sawtooth'); brumm([40, 30, 80]); }
      else if (e.typ === 'feuerAus') S.tone(55, 0, .3, .08, 'triangle');
      else if (e.typ === 'fertig') geschafft();
      else if (e.typ === 'kalt') kalt();
    }
    rekordJagd();
  }
  function jubel(e, n) {
    if (e.typ !== 'treffer') flieger.push({ name: e.typ === 'geschenk' ? e.ding.farbe : 'grinch', x: e.x, y: e.y, b: e.ding.r * 2.1, t: 0, dauer: 1.1, flug: e.typ === 'geschenk' ? 1 : 0, dreh: e.typ === 'geschenk' ? 0 : 1 });
    if (e.typ === 'gefangen') flieger.push({ name: 'gold', x: W / 2, y: H / 2, b: 330, t: -.5, dauer: 3, flug: 0, dreh: 0 });
    spritz(e.x, e.y, n, BUNT, 760, 'stern'); spritz(e.x, e.y, n / 2, BUNT, 560); wackel = Math.max(wackel, .35);
    text('+' + e.wert, e.x, e.y - 40, 50 + e.kombo * 8); if (e.kombo > 1) text(`Kombo ×${e.kombo}!`, e.x, e.y + 45, 46 + e.kombo * 7, '#fff');
  }
  // Unterwegs Rekorde überholen: erst den des Bruders, dann den eigenen
  function rekordJagd() {
    const p = sp.punkte + st.punkte;
    for (const z of sp.jagd) if (!z.da && p > z.wert) { z.da = true; setTimeout(() => { if (laeuft) { banner(z.text, 'gross'); S.chime([79, 84, 88, 91], .08, .16); } }, 900); }
  }

  /* ---------- Karte zwischen den Runden: bleibt stehen, bis jemand weitertippt ---------- */
  function zeigeKarte(bild, titel, zeilen, knopf, fn, sterne) {
    laeuft = false; kratzTon(0); finger.clear();
    karte.textContent = '';
    const box = document.createElement('div'); box.className = 'frame';
    const im = document.createElement('img'); im.src = bild; im.alt = '';
    const h = document.createElement('h3'); h.textContent = titel;
    box.append(im, h);
    if (sterne) { const s = document.createElement('p'); s.className = 'rb-sterne'; s.setAttribute('aria-label', `${sterne} von 3 Sternen`); for (let i = 0; i < 3; i++) { const e = document.createElement('i'); e.textContent = '★'; if (i < sterne) { e.className = 'an'; e.style.animationDelay = .25 + i * .28 + 's'; S.tone(76 + i * 5, .3 + i * .28, .3, .13); } s.append(e); } box.append(s); }
    zeilen.forEach(z => { const p = document.createElement('p'); p.textContent = z; box.append(p); });
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = knopf;
    b.addEventListener('click', () => { karte.hidden = true; fn(); });
    box.append(b); karte.append(box); karte.hidden = false; b.focus({ preventScroll: true });
  }
  const ANSAGE = l => { const p = R.plan(l); return p.boss ? ['Achtung, Jagd!', 'Der Grinch flitzt unter dem Eis herum. Kitzel ihn dreimal durch schnelles Rubbeln!'] : l === 2 ? ['Vorsicht, Grinch!', 'Grüne Pfoten führen zu ihm. Wacht er auf, kitzel ihn schnell, sonst friert er alles zu!'] : ['Weiter geht\'s!', `${p.geschenke} Geschenke, ${p.grinche === 1 ? 'ein Grinch' : p.grinche + ' Grinche'} und kälterer Wind!`]; };
  function funken() {
    for (let i = 0; i < 6; i++) S.spaeter(() => spritz(W * (.15 + Math.random() * .7), H * (.2 + Math.random() * .5), 30, BUNT, 800, 'stern'), i * 160);
    S.spaeter(() => S.chime([72, 76, 79, 84, 88, 91], .08, .16), 250);
  }
  function geschafft() {
    laeuft = false; kratzTon(0); finger.clear(); hand = null;
    if (sp.station) { S.spaeter(() => sp.station.fertig(true, { warm: st.warm, punkte: st.punkte, nochmal: !sp.kakao }), 1900); funken(); return; }
    const b = R.bonus(st), s = R.sterne(st), v = R.rang(sp.runden).name;
    sp.punkte += st.punkte + b.runde + b.warm; st.punkte = 0; sp.runde += b.runde; sp.warm += b.warm; sp.runden++;
    S.rubbelSichern(sp.punkte); rekordJagd();
    const boss = st.plan.boss, rang = R.rang(sp.runden), l = st.level;
    funken();
    S.spaeter(() => {
      const [t1, t2] = ANSAGE(l + 1), zeilen = [`+${b.runde} für die Runde, +${b.warm} für warme Hände`];
      if (rang.name !== v) zeilen.push(`Neuer Rang: ${rang.name}!`);
      zeilen.push(`${t1} ${t2}`);
      zeigeKarte(boss ? 'img/rubbel/gold.webp' : 'img/start/flocke-jubelt.webp', boss ? 'Grinch gefangen!' : `Runde ${l} geschafft!`, zeilen, `Runde ${l + 1}`, () => runde(l + 1), s);
    }, 1700);
  }
  function kalt() {
    laeuft = false; kratzTon(0); finger.clear(); hand = null; S.chime([60, 55, 50], .14, .13, 'triangle');
    if (sp.kakao) {
      sp.kakao = false;
      S.spaeter(() => zeigeKarte('img/flocke.jpg', 'Kalte Hände!', ['Flocke bringt dir einen heißen Kakao. Den gibt es nur einmal!'], 'Weiterrubbeln!', () => { R.kakao(st); hudAlt = ''; laeuft = true; S.chime([72, 79, 84], .08, .15); }), 700);
      return;
    }
    S.spaeter(sp.station ? () => sp.station.fertig(false, {}) : ende, 900);
  }
  function ende() {
    sp.punkte += st.punkte; st.punkte = 0; laeuft = false;
    const r = R.rang(sp.runden), n = r.nach;
    const zeilen = [['Geschenke gefunden', sp.geschenke], ['Sternenstaub', sp.stern], ['Grinch gekitzelt', sp.grinch], [`${sp.runden} ${sp.runden === 1 ? 'Runde' : 'Runden'} geschafft`, sp.runde], ['Warme Hände', sp.warm]].filter(z => z[1] > 0).map(z => ({ text: z[0], wert: z[1] }));
    const bruder = sp.jagd.find(z => z.wer), p = sp.punkte;
    S.rubbelEnde(`Dein Rang: ${r.name}!`, zeilen, p, [
      n && `Noch ${n.fehlt} ${n.fehlt === 1 ? 'Runde' : 'Runden'} bis zum Rang ${n.name}!`,
      bruder && (p > bruder.wert ? `Mehr als ${bruder.wer}! Da muss ${bruder.wer} wohl nochmal ran.` : `${bruder.wer} hat ${bruder.wert.toLocaleString('de-DE')} Punkte. Den Rekord holst du dir!`)
    ].filter(Boolean));
  }

  /* ---------- Ablauf ---------- */
  function runde(l) {
    feldWahl(); st = R.neu(l, W, H); if (sp.station) st.plan.bild = sp.station.bild; teile = []; texte = []; flieger = []; zuFrieren.length = 0; finger.clear(); hand = null; zuletztY = H; eisWeg = 0; wackel = 0; glitzer = .8; hudAlt = '';
    lade(st.plan.bild); lade(R.plan(l + 1).bild); maleEis();
    $('#stat').innerHTML = sp.station ? '' : '<small>Runde</small>' + l;
    laeuft = true; hud(); groesse();
    banner(st.plan.boss ? 'Fang den Grinch!' : `Finde ${st.plan.geschenke} Geschenke!`, st.plan.boss ? 'rot' : '');
  }
  function schritt(dt) {
    t += dt;
    if (laeuft) {
      melde(R.tick(st, dt));
      if (st.warm < 25 && (klopf -= dt) <= 0) { klopf = .3 + st.warm / 40; S.tone(43, 0, .12, .12, 'triangle'); }
      if ((glitzer -= dt) <= 0) {                       // kurzes Glitzern am Anfang einer Spur, die noch unter dem Eis liegt
        glitzer = 1.6; const a = st.dinge.filter(d => !d.weg && d.spur.length && !d.spur.some(p => R.istFrei(st, p.x, p.y)));
        if (a.length) { const d = a[Math.floor(Math.random() * a.length)], p = d.spur[d.spur.length - 1]; for (let i = 0; i < 5; i++) teile.push({ x: p.x + (Math.random() - .5) * 50, y: p.y + (Math.random() - .5) * 50, vx: 0, vy: -20, g: 0, l: .5 + i * .16, r: 5 + Math.random() * 6, a: 0, d: 2, f: '#fff', art: 'stern' }); }
      }
      if (st.heiss > 0 && hand) spritz(hand.x, hand.y, 2, ['#ffd23f', '#ff8a2e', '#ff4d2e'], 160, 'glut');
    } else if (st.fertig) eisWeg = Math.min(1, eisWeg + dt * 1.4);
    if (zuFrieren.length) friert(dt);
    wisch *= Math.pow(.02, dt); kratzTon(laeuft ? wisch : 0);
    wackel = Math.max(0, wackel - dt * 1.8);
    for (const p of teile) { p.l -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.d * dt; }
    teile = teile.filter(p => p.l > 0);
    for (const f of flieger) f.t += dt; flieger = flieger.filter(f => f.t < f.dauer);
    for (const x of texte) x.l -= dt; texte = texte.filter(x => x.l > 0);
    male(); hud();
  }
  function rubbeln(a, x, y) {
    if (!laeuft) return;
    const weg = Math.hypot(x - a.x, y - a.y), r = R.handgroesse(st), vorher = st.frei[Math.floor(y / R.ZELLE) * st.cols + Math.floor(x / R.ZELLE)];
    kratz(a.x, a.y, x, y, r);
    const ev = R.wische(st, a.x, a.y, x, y);
    if (!vorher && weg > 4) spritz(x, y, st.heiss > 0 ? 3 : 2, KALT, 300);
    wisch = Math.min(.07, wisch + weg / 9000); hand = { x, y }; zuletztY = y; a.x = x; a.y = y;
    melde(ev);
  }
  const ort = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  cv.addEventListener('pointerdown', e => { if (!laeuft || S.pause || e.button > 0) return; e.preventDefault(); rauschen(); try { cv.setPointerCapture(e.pointerId); } catch (_) {} const [x, y] = ort(e), a = { x, y }; finger.set(e.pointerId, a); rubbeln(a, x, y); });
  cv.addEventListener('pointermove', e => { const a = finger.get(e.pointerId); if (S.pause) return; if (a) rubbeln(a, ...ort(e)); else if (e.pointerType === 'mouse' && laeuft) { const [x, y] = ort(e); hand = { x, y }; } });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { finger.delete(e.pointerId); if (e.pointerType !== 'mouse' && !finger.size) hand = null; });
  // Tastatur: Pfeile schieben die Hand
  cv.addEventListener('keydown', e => {
    const v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!v || !laeuft || S.pause) return;
    e.preventDefault(); const a = hand ? { x: hand.x, y: hand.y } : { x: W / 2, y: H / 2 };
    rubbeln(a, Math.max(0, Math.min(W - 1, a.x + v[0] * 45)), Math.max(0, Math.min(H - 1, a.y + v[1] * 45)));
  });

  window.RubbelSpiel = {
    // jagd = Rekorde zum Überholen: { wert, text, wer? }
    // station = Station der Reise: { runde, bild, fertig(geschafft, ergebnis) }, sonst freies Spiel
    start(jagd, station) { ['rot', 'blau', 'gruen', 'gold', 'grinch'].forEach(lade); sp = { punkte: 0, runden: 0, geschenke: 0, stern: 0, grinch: 0, runde: 0, warm: 0, kakao: true, jagd, station }; karte.hidden = true; rauschen(); runde(station ? station.runde : 1); return schritt; },
    stop() { laeuft = false; finger.clear(); clearTimeout(bannerUhr); q('banner').classList.remove('an'); karte.hidden = true; if (laut) laut.g.gain.setTargetAtTime(0, S.ac.currentTime, .02); },
    _test: { get st() { return st; }, get sp() { return sp; }, get laeuft() { return laeuft; }, runde, melde, get feld() { return [W, H]; } }   // nur für tests/rubbel.e2e.js
  };
})();
