/* Der Grinch zum Kitzeln: Sein Gesicht ist gezeichnet und wird aus Zahlen berechnet, der Kopf darunter ist das gemalte Bild. */
const GrinchGesicht = (() => {
  'use strict';
  /* Eine Miene: auf = Augen offen, lid = Oberlid (0 offen, 1 zu), zorn = Neigung von Lid und Braue, unten = Unterlid,
     bx/by = Blick, sch = schielt zur Nase, pu = Pupille, zu = Form der zugekniffenen Augen (1 lacht ^, -1 niest ><), br = Brauen hoch,
     mb/mh/ml/mr/mo = Mund: Breite, Höhe der Mitte, linker/rechter Winkel hoch, Oberlippe hoch, ma = offen, za = Zähne, zg = Zunge,
     na/nr = Nase groß/rot, wa = Wangen, tr = Tränen, dr/dy/ds/st = Kopf gedreht/verschoben/Größe/gestaucht */
  const NULL = { auf: 1, lid: .16, zorn: 1, unten: 0, bx: 0, by: 0, pu: 1, zu: 1, br: 0, mb: 1, mh: 0, ml: 1, mr: 1, mo: 0, ma: .55, za: 1, zg: 1, na: 1, nr: 0, wa: 0, tr: 0, rot: 0, dx: 0, dy: 0, ds: 1, st: 1, tropf: 0, sch: 0 };
  const m = o => Object.assign({}, NULL, o);
  const MIENEN = {
    frech: m({}),
    kitzelt: m({ lid: .1, zorn: .25, unten: .42, br: 22, mb: .92, ma: .42, ml: 1.15, mr: .75, wa: .5, na: 1.06, nr: .25, rot: -3, pu: .85, sch: 1, by: .45 }),
    kichert: m({ auf: 0, zu: 1, zorn: -.2, br: 34, mb: 1.02, ma: .95, ml: 1.25, mr: 1.25, wa: .9, tr: .5, na: 1.08, nr: .45, rot: 5, dy: 6 }),
    lacht: m({ auf: 0, zu: 1, zorn: -.35, br: 46, mb: 1.12, ma: 1.45, ml: 1.35, mr: 1.35, wa: 1, tr: 1, na: 1.12, nr: .6, rot: -6, dy: 10 }),
    ha: m({ auf: 1.12, lid: .2, zorn: -.7, br: 52, by: .4, sch: 1.1, pu: .62, mb: .42, mh: 34, ml: -.1, mr: -.1, mo: 12, ma: 1.05, za: .4, zg: .5, na: 1.3, nr: .85, wa: .5, dy: -16, rot: -4, st: 1.03 }),
    haa: m({ auf: 1.18, lid: .42, zorn: -.8, br: 70, by: .2, sch: .9, pu: .55, mb: .56, mh: 30, ml: -.2, mr: -.2, mo: 26, ma: 1.6, za: .6, zg: .5, na: 1.5, nr: 1, wa: .6, dy: -34, rot: -8, st: 1.06 }),
    hatschi: m({ auf: 0, zu: -1, zorn: 1.1, br: 4, mb: .98, mh: 6, ml: -.25, mr: -.25, mo: 34, ma: 1.95, za: 1.2, zg: 1, na: 1.2, nr: 1, wa: 1, dy: 46, ds: 1.12, rot: 3, st: .95 }),
    danach: m({ auf: 1.12, lid: .12, zorn: -.9, br: 48, pu: .6, sch: .9, by: .35, mb: .5, mh: 34, ml: -.35, mr: .25, ma: .1, za: 0, zg: 0, na: 1.28, nr: 1, wa: .45, tropf: 1, rot: 3, dy: 12 })
  };
  const f = n => n.toFixed(1), TINTE = '#17140c';
  const AUGE = [{ x: 342, y: 418, rx: 50, ry: 46, s: 1 }, { x: 536, y: 404, rx: 54, ry: 49, s: -1 }];
  let nr = 0;
  function svg(bild) {
    const k = 'gk' + (++nr);
    const auge = (a, i) => `<g data-e="auge${i}"><clipPath id="${k}e${i}"><ellipse data-e="ec${i}" cx="${a.x}" cy="${a.y}"/></clipPath>
      <ellipse data-e="es${i}" cx="${a.x}" cy="${a.y + 5}" fill="#3a3208" opacity=".35"/><g clip-path="url(#${k}e${i})"><rect x="${a.x - 80}" y="${a.y - 90}" width="160" height="180" fill="url(#${k}gelb)"/>
      <g data-e="pu${i}"><ellipse rx="17" ry="20" fill="#5b2306" stroke="${TINTE}" stroke-width="5"/><ellipse rx="8" ry="10" fill="#1c0a02"/><circle cx="-6" cy="-9" r="5.5" fill="#fff"/></g>
      <path data-e="lid${i}" fill="url(#${k}lid)" stroke="${TINTE}" stroke-width="9"/><path data-e="ul${i}" fill="#c9b83e" stroke="${TINTE}" stroke-width="7"/></g>
      <ellipse data-e="eo${i}" cx="${a.x}" cy="${a.y}" fill="none" stroke="${TINTE}" stroke-width="9"/></g>
      <path data-e="zu${i}" fill="none" stroke="${TINTE}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `<defs><radialGradient id="${k}gelb" cx=".42" cy=".4"><stop offset="0" stop-color="#ffee52"/><stop offset=".7" stop-color="#fbd21a"/><stop offset="1" stop-color="#d99a08"/></radialGradient>
      <linearGradient id="${k}lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8d8420"/><stop offset="1" stop-color="#b9aa34"/></linearGradient>
      <radialGradient id="${k}nase" cx=".36" cy=".28"><stop offset="0" stop-color="#ffd0b8"/><stop offset=".3" stop-color="#e0705a"/><stop offset="1" stop-color="#8f2a1c"/></radialGradient>
      <radialGradient id="${k}rot"><stop offset="0" stop-color="#ff3a22" stop-opacity=".9"/><stop offset=".45" stop-color="#ff3a22" stop-opacity=".35"/><stop offset="1" stop-color="#ff3a22" stop-opacity="0"/></radialGradient>
      <radialGradient id="${k}wa"><stop offset="0" stop-color="#f0743a" stop-opacity=".75"/><stop offset="1" stop-color="#f0743a" stop-opacity="0"/></radialGradient>
      <linearGradient id="${k}zunge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e98a7c"/><stop offset="1" stop-color="#b8402f"/></linearGradient>
      <clipPath id="${k}m"><path data-e="mc"/></clipPath></defs>
    <g data-e="kopf"><image href="${bild}" width="1144" height="1102"/>
      <g data-e="wangen"><ellipse cx="296" cy="545" rx="78" ry="52" fill="url(#${k}wa)"/><ellipse cx="618" cy="535" rx="84" ry="54" fill="url(#${k}wa)"/></g>
      ${AUGE.map(auge).join('')}
      <path data-e="b0" fill="${TINTE}"/><path data-e="b1" fill="${TINTE}"/>
      <g clip-path="url(#${k}m)"><path data-e="mf" fill="#1d0d08"/><ellipse data-e="zunge" fill="url(#${k}zunge)" stroke="#7a2218" stroke-width="5"/><g data-e="zaehne" fill="#fff7dc" stroke="${TINTE}" stroke-width="6" stroke-linejoin="round"></g></g>
      <path data-e="mund" fill="none" stroke="${TINTE}" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/><path data-e="winkel" fill="none" stroke="${TINTE}" stroke-width="9" stroke-linecap="round"/>
      <path data-e="rinne" fill="none" stroke="${TINTE}" stroke-width="6" stroke-linecap="round"/>
      <g data-e="tropfen"><path d="M418 520c-13 26-21 40-21 55a21 21 0 0 0 42 0c0-15-8-29-21-55z" fill="#bfe9f4" stroke="${TINTE}" stroke-width="5"/><ellipse cx="410" cy="574" rx="5" ry="9" fill="#fff"/></g>
      <g data-e="nase"><circle cx="0" cy="0" r="120" data-e="glut" fill="url(#${k}rot)"/><path d="M-26-37C-4-42 36-27 45-10 50 6 18 26 -2 38 -10 42-50 6-53-7-54-20-42-34-26-37z" fill="url(#${k}nase)" stroke="${TINTE}" stroke-width="8" stroke-linejoin="round"/><ellipse cx="-18" cy="-16" rx="13" ry="8" fill="#fff" opacity=".75" transform="rotate(-24 -18 -16)"/></g>
      <g data-e="traenen" fill="#bfe9f4" stroke="${TINTE}" stroke-width="5"><path d="M262 440c-26 8-46 24-44 42 2 16 24 20 34 6 8-12 8-30 10-48z"/><path d="M622 424c28 6 48 20 47 39-1 16-23 21-34 8-9-11-10-28-13-47z"/></g>
    </g>`;
  }
  /* Unterlippe und Oberlippe als Kurven zwischen den Mundwinkeln */
  function mund(p) {
    const cx = 448, cy = 566 + p.mh, w = 178 * p.mb, l = [cx - w, cy - 34 * p.ml], r = [cx + w, cy - 48 * p.mr - 6], o = cy + 14 - p.mo * 1.6, u = cy + 14 + 108 * p.ma;
    const ob = `M${f(l[0])} ${f(l[1])}C${f(cx - w * .5)} ${f(o + 8)} ${f(cx + w * .5)} ${f(o + 2)} ${f(r[0])} ${f(r[1])}`;
    return { l, r, o, u, cx, w, ob, d: `${ob}C${f(cx + w * .72)} ${f(u + 14)} ${f(cx - w * .62)} ${f(u + 18)} ${f(l[0])} ${f(l[1])}Z` };
  }
  function baue(wurzel, bild) {
    wurzel.innerHTML = svg(bild); const e = {}; wurzel.querySelectorAll('[data-e]').forEach(n => { e[n.dataset.e] = n; });
    const set = (n, o) => { for (const k in o) e[n].setAttribute(k, o[k]); };
    return function zeige(p) {
      set('kopf', { transform: `translate(${f(p.dx)} ${f(p.dy)}) translate(500 960) rotate(${p.rot.toFixed(2)}) scale(${(p.ds * (2 - p.st)).toFixed(3)} ${(p.ds * p.st).toFixed(3)}) translate(-500 -960)` });
      AUGE.forEach((a, i) => {
        const off = p.auf > .14, ry = a.ry * Math.max(p.auf, .05), z = p.zorn * a.s;
        e['auge' + i].style.display = off ? '' : 'none'; e['zu' + i].style.display = off ? 'none' : '';
        if (off) {
          for (const n of ['ec', 'eo', 'es']) set(n + i, { rx: a.rx, ry: f(ry) });
          set('pu' + i, { transform: `translate(${f(a.x + (i ? -6 : 6) + p.bx * 24 + p.sch * 20 * a.s)} ${f(a.y + p.by * 22)}) scale(${p.pu.toFixed(2)})` });
          const ly = a.y - ry + 2 * ry * p.lid, n = 20 * z; set('lid' + i, { d: `M${a.x - 80} ${f(ly - n)}Q${a.x} ${f(ly + 6)} ${a.x + 80} ${f(ly + n)}V${a.y - 120}H${a.x - 80}Z` });
          const uy = a.y + ry + 8 - 2 * ry * p.unten; set('ul' + i, { d: `M${a.x - 80} ${f(uy + 20)}Q${a.x} ${f(uy - 22)} ${a.x + 80} ${f(uy + 20)}V${a.y + 120}H${a.x - 80}Z` });
        } else if (p.zu > 0) set('zu' + i, { d: `M${a.x - 50} ${a.y + 20}Q${a.x} ${a.y - 44} ${a.x + 50} ${a.y + 20}` });
        else set('zu' + i, { d: `M${a.x - 46 * a.s} ${a.y - 30}L${a.x + 40 * a.s} ${a.y + 6}L${a.x - 46 * a.s} ${a.y + 34}` });
        // Braue: innen dick, außen spitz
        const by = a.y - 74 - p.br * .8, n = 30 * p.zorn;
        set('b' + i, i ? { d: `M${a.x - 52} ${f(by + 30 + n)}C${a.x - 24} ${f(by - 4 + n * .3)} ${a.x + 26} ${f(by - 14 - n * .5)} ${a.x + 86} ${f(by + 2 - n * .4)}C${a.x + 74} ${f(by + 14 - n * .3)} ${a.x + 22} ${f(by + 20)} ${a.x - 44} ${f(by + 54 + n)}Z` }
          : { d: `M${a.x + 54} ${f(by + 28 + n)}C${a.x + 24} ${f(by - 6 + n * .3)} ${a.x - 26} ${f(by - 14 - n * .5)} ${a.x - 78} ${f(by + 8 - n * .4)}C${a.x - 66} ${f(by + 16 - n * .3)} ${a.x - 16} ${f(by + 18)} ${a.x + 48} ${f(by + 54 + n)}Z` });
      });
      const q = mund(p); set('mc', { d: q.d }); set('mf', { d: q.d }); set('mund', { d: q.d });
      set('winkel', { opacity: Math.max(0, Math.min(1, (p.mb - .55) * 4)).toFixed(2), d: `M${f(q.l[0] - 16)} ${f(q.l[1] + 10)}Q${f(q.l[0] - 4)} ${f(q.l[1] - 14)} ${f(q.l[0] + 18)} ${f(q.l[1] - 14)}M${f(q.r[0] - 24)} ${f(q.r[1] - 10)}Q${f(q.r[0] + 6)} ${f(q.r[1] - 12)} ${f(q.r[0] + 14)} ${f(q.r[1] + 14)}` });
      const grund = (q.l[1] + q.r[1]) / 8 + .75 * (q.u + 16), tief = Math.max(0, grund - q.o); set('zunge', { cx: f(q.cx - 4), cy: f(grund + 6), rx: f(q.w * .52), ry: f(tief * .46 * Math.max(0, p.zg)) });
      const ys = x => { const t = (x - q.l[0]) / (q.r[0] - q.l[0]); return (1 - t) ** 3 * q.l[1] + 3 * (1 - t) ** 2 * t * (q.o + 8) + 3 * (1 - t) * t * t * (q.o + 2) + t ** 3 * q.r[1]; }, h = 32 * p.za;
      e.zaehne.innerHTML = h < 3 ? '' : [[-.56, -.3], [-.22, .16], [.24, .42], [.5, .7]].map(([a, b], i) => { const x1 = q.cx + q.w * a, x2 = q.cx + q.w * b, k = [1, 1, .9, .8][i]; return `<path d="M${f(x1)} ${f(ys(x1) - 12)}L${f(x1 + 5)} ${f(ys(x1) + h * k)}L${f(x2 - 3)} ${f(ys(x2) + h * k)}L${f(x2)} ${f(ys(x2) - 12)}Z"/>`; }).join('');
      set('rinne', { d: `M420 520L422 ${f(ys(422))}` });
      set('nase', { transform: `translate(424 490) scale(${p.na.toFixed(3)})` }); set('glut', { opacity: p.nr.toFixed(2) });
      set('wangen', { opacity: p.wa.toFixed(2) }); set('traenen', { opacity: p.tr.toFixed(2) }); set('tropfen', { opacity: p.tropf.toFixed(2) });
    };
  }
  return { baue, MIENEN };
})();
/* Der Ablauf: Feder führen oder antippen, bis er niest. knopf enthält svg und Textzeile, abschnitt fängt den Schnee auf.
   ton(name) spielt ein Geräusch, leise(k) dämpft die Musik */
function kitzeln({ knopf, text, abschnitt, bild, still, ton, leise }) {
  const M = GrinchGesicht.MIENEN, TINTE = '#17140c', NS = 'http://www.w3.org/2000/svg', RUHE = [820, 610];
  const klemm = (x, a, b) => Math.max(a, Math.min(b, x)), zufall = (a, b) => a + Math.random() * (b - a);
  const FLECK = 'M-60 0c-20-40 20-70 50-56 26-34 80-10 70 26 34 14 20 62-14 60-6 34-52 40-64 12-34 14-62-14-42-42z';
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 1000 1000'); svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `<g class="ggesicht"></g><path d="M-10 862C90 807 190 837 300 825 420 807 480 857 610 837 740 813 850 857 1010 817V1010H-10z" fill="#eef6ff" stroke="${TINTE}" stroke-width="8"/>
    <path d="M-10 965C150 925 300 965 480 945 700 920 840 965 1010 930V1010H-10z" fill="#cfe2f7"/><g class="gspray"></g><g class="gworte"></g>
    <g class="gfeder"><path d="M0 0C38 66 52 152 38 236 30 290 8 338-22 366-74 324-100 216-68 104-56 60-30 20 0 0z" fill="#fff" stroke="${TINTE}" stroke-width="8" stroke-linejoin="round"/><path d="M0 0C38 66 52 152 38 236 30 290 8 338-22 366-16 246-18 126 0 0z" fill="#a9d4f7"/>
      <path d="M-82 166l40 26M-80 226l44 30M-66 282l34 26M44 166L0 200M40 226l-46 36M22 286l-34 26" stroke="${TINTE}" stroke-width="5" fill="none"/><path d="M0 0C-20 126-18 246-22 366q-4 60-22 100" stroke="${TINTE}" stroke-width="9" fill="none" stroke-linecap="round"/></g>`;
  knopf.prepend(svg);
  const q = s => svg.querySelector(s), zeige = GrinchGesicht.baue(q('.ggesicht'), bild), feder = q('.gfeder'), spray = q('.gspray'), worte = q('.gworte'), balken = knopf.querySelector('i');
  q('[data-e=kopf]').insertAdjacentHTML('beforeend', `<g class="gkappe" opacity="0"><path d="M205 236C190 150 300 62 420 40 540 14 700 40 770 128 800 176 780 200 740 188 716 224 670 200 640 182 610 214 560 200 540 172 500 196 450 190 424 168 400 206 340 210 316 196 290 246 214 280 205 236z" fill="#f4f9ff" stroke="${TINTE}" stroke-width="8" stroke-linejoin="round"/><path d="M225 236C250 170 320 100 430 74" stroke="#bcd6f2" stroke-width="12" fill="none" stroke-linecap="round"/></g>`);
  const kappe = q('.gkappe');
  const NACH = ['Gesundheit! Gleich noch einmal?', 'Hört auf! Ich bin gar nicht kitzlig!', 'Na gut, na gut! Ihr habt gewonnen!'];
  const jetzt = Object.assign({}, M.frech), tempo = {}; for (const k in jetzt) tempo[k] = 0;
  let kraft = 0, phase = 'spiel', seit = 0, letzter = -9999, kicherZeit = 0, zwinker = 2500, nieser = 0, dran = false, alt = null, weg = 0, bild0 = 0, laeuft = false, tropfen = [], tipps = 0;
  const f = { x: RUHE[0], y: RUHE[1], zx: RUHE[0], zy: RUHE[1], vx: 0 };
  const sagt = t => { if (text.textContent !== t) text.textContent = t; };

  function wort(t, x, y, g, dreh, farbe, dauer) {
    const n = document.createElementNS(NS, 'text'); n.textContent = t;
    for (const [k, v] of Object.entries({ x, y, 'font-size': g, fill: farbe, stroke: TINTE, 'stroke-width': g * .16 })) n.setAttribute(k, v);
    worte.append(n); const r = `rotate(${dreh}deg)`;
    n.animate([{ transform: r + ' scale(.6)', opacity: 0 }, { transform: r + ' scale(1.08)', opacity: 1, offset: .12 }, { transform: r + ' scale(1)', opacity: 1, offset: .22 }, { transform: r + ' scale(1)', opacity: 1, offset: .75 }, { transform: r + ' translateY(-40px)', opacity: 0 }], { duration: dauer, easing: 'cubic-bezier(.23,1,.32,1)' }).onfinish = () => n.remove();
  }
  function kichern(t) {
    if (t - kicherZeit < 900) return; kicherZeit = t; const s = kraft < .35 ? 1 : kraft < .7 ? 2 : 3; ton('kichern-' + s);
    const links = Math.random() < .5; wort(['hihi', 'hahaha!', 'HAHAHA!'][s - 1], links ? 255 : 745, zufall(120, 210), [80, 92, 108][s - 1], links ? -12 : 10, '#ffc857', 1100);
  }
  function reiz(menge) { if (phase !== 'spiel') return; letzter = performance.now(); kraft = Math.min(1, kraft + menge); kichern(letzter); if (kraft >= 1) holtLuft(); }

  const setze = p => { phase = p; seit = performance.now(); };
  function holtLuft() {
    setze('haa'); leise(.12); ton('einatmen'); sagt('Ha… haa…');
    wort('Ha…', 160, 330, 76, -10, '#ffc857', 1500); setTimeout(() => wort('Haa…', 200, 205, 100, -8, '#ffc857', 1200), 480); setTimeout(() => wort('HAAA…', 740, 150, 132, 8, '#ffc857', 850), 950);
    setTimeout(() => ton('hatschi'), 1560); setTimeout(hatschi, 1710);   // im Geräusch platzt das „Tschi“ nach 0,15 s
  }
  function hatschi() {
    setze('hatschi'); nieser++; kraft = 0; sagt('HAAATSCHI!'); wort('HAAATSCHI!', 500, 170, 168, -5, '#fff', 1900);
    tropfen = Array.from({ length: 60 }, () => { const a = zufall(0, 6.283), v = zufall(500, 1900), n = document.createElementNS(NS, 'ellipse'), g = zufall(5, 24); n.setAttribute('rx', g * 1.8); n.setAttribute('ry', g); spray.append(n); return { n, x: 448, y: 690, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 250, z: zufall(.6, 1.1) }; });
    schnee();
    if (!still) abschnitt.animate([0, -9, 8, -6, 5, -3, 0].map((x, i) => ({ transform: `translate(${x}px,${i % 2 ? 5 : -3}px)` })), { duration: 480 });
    setTimeout(danach, 1700);
  }
  /* Schnee fliegt aus dem Bild, klebt auf der Seite und rutscht herunter */
  function schnee() {
    const a = abschnitt.getBoundingClientRect(), k = knopf.getBoundingClientRect(), sx = k.left - a.left + k.width * .45, sy = k.top - a.top + k.height * .68, gx = k.left - a.left + k.width / 2, gy = k.top - a.top + k.height / 2;
    // nur dorthin, wo die Kinder gerade hinschauen
    const oben = Math.max(0, -a.top), unten = Math.min(a.height, innerHeight - a.top), e = document.createElement('div'); e.className = 'gschnee'; e.setAttribute('aria-hidden', 'true'); abschnitt.append(e);
    const N = 18; let offen = N;
    for (let i = 0; i < N; i++) {
      const g = zufall(46, a.width < 600 ? 110 : 170), n = document.createElementNS(NS, 'svg');
      let x, y, v = 0; do { x = a.width * ((i + .5) / N) + zufall(-60, 60); y = zufall(oben, unten - 60); } while (++v < 12 && Math.abs(x - gx) < k.width * .42 && Math.abs(y - gy) < k.height * .48);   // sein Gesicht bleibt frei
      n.setAttribute('viewBox', '-90 -95 200 180'); n.setAttribute('width', g); n.innerHTML = `<path d="${FLECK}" transform="rotate(${Math.round(zufall(0, 360))})" fill="#f4f9ff" stroke="#9cc3ea" stroke-width="6"/>`; e.append(n);
      const t = (px, py, s) => `translate(${px - g / 2}px,${py - g / 2}px) scale(${s})`, flug = zufall(260, 560), kleben = zufall(1100, 2300), rutsch = zufall(1800, 3000), d = flug + kleben + rutsch;
      n.animate([{ transform: t(sx, sy, .25), opacity: 1, easing: 'cubic-bezier(.23,1,.32,1)' }, { transform: t(x, y, 1.15), opacity: 1, offset: flug / d }, { transform: t(x, y + 6, 1), opacity: 1, offset: (flug + 160) / d }, { transform: t(x, y + 14, 1), opacity: 1, offset: (flug + kleben) / d, easing: 'cubic-bezier(.5,0,.8,.6)' }, { transform: t(x, y + (still ? 30 : 260), .8), opacity: 0 }], { duration: d, fill: 'both' }).onfinish = () => { n.remove(); if (!--offen) e.remove(); };
    }
  }
  function danach() {
    setze('danach'); ton('nachspiel'); leise(1); kraft = 0; sagt(NACH[(nieser - 1) % NACH.length]); wort('Schnief…', 800, 160, 84, 8, '#fff', 1500);
    kappe.setAttribute('opacity', 1); kappe.animate([{ transform: 'translateY(-420px)', easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'translateY(16px) scaleY(.86)', offset: .55 }, { transform: 'translateY(-8px) scaleY(1.05)', offset: .76 }, { transform: 'none' }], { duration: 620 });
    setTimeout(() => {
      kappe.animate([{ transform: 'none', opacity: 1, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'translate(380px,620px) rotate(70deg)', opacity: 0 }], { duration: 650 }); kappe.setAttribute('opacity', 0);
      setze('spiel'); zwinker = performance.now() + 900;
    }, 3400);
  }

  /* Bewegung: Finger oder Maus führt die Feder; Antippen kitzelt auch, mit Tastatur ebenso */
  const ort = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1000, (e.clientY - r.top) / r.height * 1000]; };
  const fuehre = (x, y) => { f.zx = klemm(x, 40, 960); f.zy = klemm(y, 60, 860); };
  knopf.addEventListener('pointerdown', e => { alt = ort(e); weg = 0; dran = true; fuehre(...alt); });
  knopf.addEventListener('pointermove', e => {
    const p = ort(e); fuehre(...p); dran = true;
    if (alt) { const d = Math.hypot(p[0] - alt[0], p[1] - alt[1]); weg += d; if (p[0] > 130 && p[0] < 790 && p[1] > 150 && p[1] < 800 && d > 1) reiz(Math.min(d, 160) / 6200); }
    alt = p;
  });
  const los = () => { alt = null; dran = false; };
  knopf.addEventListener('pointerleave', los); knopf.addEventListener('pointercancel', los); knopf.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') los(); });
  knopf.addEventListener('dragstart', e => e.preventDefault());
  knopf.addEventListener('click', e => { if (e.detail && weg > 60) { weg = 0; return; } tipps = performance.now(); if (!e.detail) fuehre(430, 520); reiz(.13); });

  function ziel(t) {
    if (phase === 'haa') return t - seit < 650 ? M.ha : M.haa;
    if (phase === 'hatschi') return M.hatschi;
    if (phase === 'danach') return M.danach;
    const z = kraft < .06 ? M.frech : kraft < .35 ? M.kitzelt : kraft < .7 ? M.kichert : M.lacht;
    if (kraft >= .06) return z;
    return Object.assign({}, z, { bx: klemm((f.x - 440) / 330, -1, 1), by: klemm((f.y - 410) / 330, -.7, .9), lid: t > zwinker ? 1 : z.lid });
  }
  function takt(t) {
    if (!laeuft) return; requestAnimationFrame(takt);
    const dt = Math.min(.034, (t - bild0) / 1000 || .016); bild0 = t;
    if (t > zwinker + 130) zwinker = t + zufall(2200, 4600);
    const ruhig = t - letzter > 1200; if (phase === 'spiel' && ruhig) kraft = Math.max(0, kraft - dt * .09);
    // jede Zahl der Miene federt zu ihrem Ziel, darum geht jedes Gesicht weich ins nächste über
    const z = ziel(t), hart = phase === 'hatschi' ? 900 : 230, brems = phase === 'hatschi' ? 38 : 21;
    for (const k in jetzt) for (let i = 0; i < 2; i++) { tempo[k] += ((z[k] - jetzt[k]) * hart - tempo[k] * brems) * dt / 2; jetzt[k] += tempo[k] * dt / 2; }
    const p = Object.assign({}, jetzt), lachen = phase === 'spiel' && !ruhig ? kraft : 0;
    if (lachen > .06) { p.rot += Math.sin(t / 48) * (1 + 3.4 * lachen); p.dy += Math.abs(Math.sin(t / 74)) * -20 * lachen; p.ma += Math.sin(t / 55) * .16 * lachen; }
    if (phase === 'haa') { const w = klemm((t - seit) / 1710, 0, 1); p.dx += Math.sin(t / 21) * 7 * w; p.na += Math.sin(t / 60) * .07 * w; }
    else if (phase === 'hatschi') p.dx += Math.sin(t / 19) * 12 * Math.exp(-(t - seit) / 350);
    else if (phase === 'spiel') p.dy += Math.sin(t / 620) * 3;
    zeige(p); balken.style.transform = `scaleX(${phase === 'haa' ? 1 : kraft.toFixed(3)})`; knopf.classList.toggle('voll', phase === 'haa');
    if (phase === 'spiel' && kraft === 0 && ruhig && t - seit > 2500) sagt(nieser ? 'Kitzelt ihn noch einmal!' : 'Kitzelt den Grinch!');
    // Feder: ohne Finger schwebt sie neben ihm und wippt einladend
    if (!dran && t - tipps > 900) { f.zx = RUHE[0]; f.zy = RUHE[1]; }
    const wippt = t - tipps < 700 ? Math.sin(t / 40) * 34 : 0, x0 = f.x, ruhe = !dran && t - tipps > 900;
    f.x += (f.zx + wippt - f.x) * (1 - Math.exp(-dt * 20)); f.y += (f.zy - f.y) * (1 - Math.exp(-dt * 20)); f.vx += (klemm((f.x - x0) / dt / 40, -32, 32) - f.vx) * .2;
    feder.setAttribute('transform', `translate(${f.x.toFixed(1)} ${(f.y + (ruhe ? Math.sin(t / 420) * 14 : 0)).toFixed(1)}) rotate(${(-44 + f.vx + (ruhe ? Math.sin(t / 420) * 7 : 0)).toFixed(1)}) scale(.92)`);
    feder.style.opacity = phase === 'spiel' ? 1 : 0;
    tropfen = tropfen.filter(d => { d.z -= dt; if (d.z <= 0) { d.n.remove(); return false; } d.vy += 1500 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.n.setAttribute('transform', `translate(${d.x.toFixed(1)} ${d.y.toFixed(1)}) rotate(${(Math.atan2(d.vy, d.vx) * 57.3).toFixed(0)})`); d.n.setAttribute('opacity', Math.min(1, d.z * 3).toFixed(2)); return true; });
  }
  new IntersectionObserver(es => { const da = es[es.length - 1].isIntersecting; if (da && !laeuft) { laeuft = true; requestAnimationFrame(takt); } else if (!da) laeuft = false; }).observe(knopf);
  zeige(jetzt);
}
