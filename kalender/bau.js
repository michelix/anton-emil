/* Zeichnung des Iglus, Stein für Stein. Kalender und Geheimnis-Seite benutzen dieselbe, im Browser als window.IgluBau.
   Aussehen der Steine (.stein.leer/.da/.naechster) steht im CSS der Seite. */
(function () {
  'use strict';
  const K = window.Kalender;
  const W = 640, H = 380;
  const breit = y => W / 2 * Math.pow(Math.max(0, 1 - Math.pow(y / (H * 1.04), 2.3)), .5);
  const punkt = (t, y) => [W / 2 + t * breit(y), H - y + 16 - (1 - t * t) * (12 + 26 * Math.pow(y / H, 3))];
  // Fläche hinter den Steinen, damit zwischen ihnen kein Schnee durchscheint
  function kuppel() {
    const p = []; for (let i = 0; i <= 30; i++) p.push(punkt(-1, 2 + (H - 4) * i / 30));
    for (let i = 0; i <= 10; i++) p.push(punkt(-1 + i / 5, H - 2));
    for (let i = 30; i >= 0; i--) p.push(punkt(1, 2 + (H - 4) * i / 30));
    for (let i = 10; i >= 0; i--) p.push(punkt(-1 + i / 5, 2));
    return p.map(q => q.map(v => v.toFixed(1)).join()).join(' ');
  }
  function steinFormen() {
    const hh = H / K.REIHEN.length, formen = [];
    K.REIHEN.forEach((n, r) => {
      const ya = r * hh + 1.5, yb = (r + 1) * hh - 1.5, felder = [];
      if (r < 3) {                                   // links und rechts der Tür
        const g = (r < 2 ? 78 : 56) / breit(r * hh + hh / 2), h = n / 2;
        for (let i = 0; i < h; i++) felder.push([-1 + (1 - g) * i / h, -1 + (1 - g) * (i + 1) / h]);
        for (let i = 0; i < h; i++) felder.push([g + (1 - g) * i / h, g + (1 - g) * (i + 1) / h]);
      } else for (let i = 0; i < n; i++) felder.push([-1 + 2 * i / n, -1 + 2 * (i + 1) / n]);
      felder.forEach(([a, b]) => {
        const p = []; a += .006; b -= .006;
        for (let i = 0; i <= 5; i++) p.push(punkt(a + (b - a) * i / 5, ya));
        for (let i = 0; i <= 5; i++) p.push(punkt(b + (a - b) * i / 5, yb));
        formen.push(p.map(q => q.map(v => v.toFixed(1)).join()).join(' '));
      });
    });
    return formen;
  }
  const x = W / 2, FARBE = ['#eaf5ff', '#dcecfc', '#cfe3f8'];
  const svg = () => `<svg viewBox="-20 -30 ${W + 40} ${H + 50}" role="img" aria-label="Iglu"><defs><radialGradient id="tl" cy=".9"><stop stop-color="#ffd27a"/><stop offset=".7" stop-color="#ff9d3b"/><stop offset="1" stop-color="#b9561a"/></radialGradient><clipPath id="tc"><path d="M${x - 58} ${H + 8}V${H - 58}A58 58 0 0 1 ${x + 58} ${H - 58}V${H + 8}z"/></clipPath></defs>
    <polygon class="kuppel" points="${kuppel()}"/><g id="steine">${steinFormen().map((p, k) => `<polygon class="stein leer" points="${p}" data-k="${k}"/>`).join('')}</g>
    <path d="M${x - 74} ${H + 8}V${H - 60}A74 74 0 0 1 ${x + 74} ${H - 60}V${H + 8}z" fill="#0b2142" stroke="#8fb6dd" stroke-width="7"/><path class="tuerlicht" d="M${x - 58} ${H + 8}V${H - 58}A58 58 0 0 1 ${x + 58} ${H - 58}V${H + 8}z" fill="url(#tl)"/>
    <g class="gucker" clip-path="url(#tc)"><image href="img/iglu-innen.jpg" x="${x - 95}" y="${H - 132}" width="176" height="158"/></g></svg>`;
  // n Steine sitzen; blinkt: der nächste winkt
  const klasse = (k, n, blinkt) => 'stein ' + (k < n ? 'da' : 'leer') + (k === n && blinkt ? ' naechster' : '');
  window.IgluBau = { svg, klasse, farbe: k => FARBE[k * 7 % 3] };
})();
