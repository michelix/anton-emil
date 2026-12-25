/* Leben auf der Reisekarte: Schnee, Bäume und der Grinch zum Antippen, fliegende Geschenke. Karte und Ablauf in reise.js */
(function () {
  'use strict';
  const S = window.Spielecke; if (!S) return;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const bild = (src, cls) => { const i = el('img', cls); i.src = src; i.alt = ''; i.draggable = false; return i; };

  /* ---------- Töne: die Aufnahmen aus der Schneeballschlacht, geladen beim ersten Antippen ---------- */
  const puffer = {};
  function ton(name, vol) {
    const ac = S.ac; if (!ac || S.stumm()) return;
    puffer[name] = puffer[name] || fetch(`sounds/${name}.mp3`).then(r => r.arrayBuffer()).then(d => new Promise((ok, no) => ac.decodeAudioData(d, ok, no)));
    puffer[name].then(b => { const q = ac.createBufferSource(), g = ac.createGain(); q.buffer = b; g.gain.value = vol; q.connect(g); g.connect(ac.destination); q.start(); }).catch(() => {});
  }

  /* ---------- Was der Grinch sagt ----------
     Ein Spruch bleibt stehen, bis man den Grinch oder die Blase antippt */
  const SPRUCH = [
    ['Ätsch! Fang mich doch!', 'Geschenke? Welche Geschenke?', 'Ich bin ein Baum. Ganz ehrlich!', 'Psst! Hier wohnt gar kein Grinch.', 'Du triffst doch nicht mal einen Elefanten!'],
    ['Ich hab mich nicht verlaufen. Der Wald steht falsch!', 'Schon wieder du? Hast du keine Ferien?', 'Hier riecht es nach Mut. Igitt!', 'Dein Eisbär hat Schnee am Popo!', 'Pfoten weg! Alles meins!'],
    ['M-m-mir ist gar nicht k-k-kalt!', 'Nicht näher kommen! Ich bin kitzlig!', 'Meine Zehen sind schon Eiszapfen!', 'Können wir kurz Pause machen?', 'Wer hat den Berg so hoch gebaut?'],
    ['Gefangen? Ich? Bin längst wieder weg!', 'Schöner Baum. Schade um die Kugeln!', 'Alle Geschenke weg. Mir ist so langweilig!', 'Mich kriegst du nie! Na gut, zwölfmal vielleicht.', 'Ich wollte nur kurz am Baum schnuppern!']     // nach dem Sieg
  ];
  const GETROFFEN = ['HATSCHI! Direkt in die Nase!', 'He! Das kitzelt!', 'Menno! Meine schöne Kapuze!', 'Mmh, schmeckt nach … Schnee.', 'Das war bestimmt nur Glück!', 'Aua, mein Stolz!'];
  const RUNDE = { 5: 'Fünf Treffer! Das sag ich dem Christkind!', 10: 'Zehn Treffer! Bist du ein Schneeball-Roboter?', 20: 'Zwanzig! Ich gebe auf. Nein, doch nicht!' };
  let treffer = 0, zaehler = 0;
  const naechster = liste => liste[zaehler++ % liste.length];

  /* Alles liegt in einer Ebene über den Stationen; nur Grinch, Sprechblase und Bäume fangen Tipps ab */
  function leben(map, m, wer) {
    const lage = el('div', 'rleben'), schnee = el('div', 'rschnee'); schnee.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 40; i++) {                 // jede Flocke ist ein Streifen über die ganze Höhe, so genügt eine Verschiebung
      const f = el('i'), g = 4 + i * 7 % 6, d = 9 + i * 5 % 9;
      f.style.cssText = `left:${(i * .618 % 1 * 120 - 10).toFixed(1)}%;--g:${g}px;--d:${d}s;animation-delay:${-(i * .377 % 1 * d).toFixed(2)}s`; schnee.append(f);
    }
    const pct = (x, y) => `left:${x / m.w * 100}%;top:${y / m.h * 100}%`, breit = b => `width:${b / m.w * 100}%`;
    m.baeume.forEach(([x, y, h]) => {
      const b = el('button', 'rbaum'); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); b.style.cssText = `${pct(x, y)};${breit(h * .51)}`;
      b.append(bild('img/karte/baum.webp'));
      b.addEventListener('click', () => rieseln(b)); lage.append(b);
    });
    map.append(lage, schnee);

    let platz = -1, busy = false, versteckt = true;
    const gr = el('div', 'rgr'), kopf = el('button', 'rgrkopf'), blase = el('button', 'rgrsagt');
    kopf.type = blase.type = 'button'; kopf.setAttribute('aria-label', 'Den Grinch mit einem Schneeball bewerfen');
    const gesicht = bild('img/karte/grinch.webp'), voll = bild('img/karte/grinch-schnee.webp', 'voll'), rein = el('span'); rein.append(gesicht, voll); kopf.append(rein);
    const huegel = el('span', 'rhuegel'); gr.append(kopf, huegel, blase); lage.append(gr);
    gr.hidden = true;
    blase.addEventListener('click', () => { blase.hidden = true; });
    kopf.addEventListener('click', () => { if (!busy) werfen(); });

    /* Verstecke, die nächsten drei zuerst und gemischt, nach dem Sieg auf der ganzen Karte, nie zweimal dasselbe. Genommen wird das erste,
       bei dem Kopf und Sprechblase keine offene Station verdecken und kein Schild */
    function auftauchen(text) {
      const [x, y] = wer.ort(), liste = m.verstecke.map(([a, b], i) => ({ i, d: Math.hypot(a - x, b - y) })).filter(v => v.i !== platz).sort((a, b) => a.d - b.d).map(v => v.i);
      const nah = liste.slice(0, wer.kapitel() > 2 ? 9 : 3).sort(() => Math.random() - .5), alle = [...nah, ...liste.slice(nah.length)];
      blase.textContent = text; blase.hidden = false; gr.hidden = false; versteckt = false; gr.classList.remove('oben');
      const setz = i => { platz = i; const [a, b, seite] = m.verstecke[i]; gr.style.cssText = `${pct(a, b)};${breit(m.kopf)}`; gr.dataset.seite = seite; };
      const verdeckt = i => {
        setz(i); const eigen = [kopf, blase].map(e => e.getBoundingClientRect()), fern = wer.kapitel() > 2 && (eigen[1].top < 0 || eigen[0].bottom > innerHeight) ? .5 : 0;
        return fern + [...map.querySelectorAll('.rort:not([disabled]),.rkap,.rfestbaum,.rbuch')].filter(e => { const q = e.getBoundingClientRect(); return eigen.some(k => k.left < q.right && k.right > q.left && k.top < q.bottom && k.bottom > q.top); }).length;
      };
      let best = alle[0], wenig = 99;                // nirgends ganz frei: dort, wo er am wenigsten verdeckt
      for (const i of alle) { const n = verdeckt(i); if (n < wenig) { wenig = n; best = i; } if (!n) break; }
      setz(best);
      void gr.offsetWidth; gr.classList.add('oben');
    }
    function weg() { versteckt = true; gr.hidden = true; }
    async function werfen() {
      busy = true; ton('wurf', .5);
      const ball = el('i', 'rball'); lage.append(ball);
      await flug(map, ball, wer.hand(), mitte(map, kopf), 60, 380); ball.remove();
      if (!gr.isConnected || versteckt) { busy = false; return; }
      treffer++; ton('treffer', .7); ton('grinch', .45); S.tone(45, .05, .25, .1, 'triangle');
      klecks(lage, mitte(map, kopf), 12); gr.classList.add('schneeig'); blase.hidden = true;
      kopf.classList.remove('niest'); void kopf.offsetWidth; kopf.classList.add('niest');
      await pause(750); if (!versteckt) gr.classList.remove('oben'); await pause(300);
      kopf.classList.remove('niest'); busy = false;
      if (gr.isConnected && !versteckt) auftauchen(RUNDE[treffer] || naechster(treffer % 2 ? GETROFFEN : SPRUCH[wer.kapitel()]));
    }
    function rieseln(b) {
      b.classList.remove('wackelt'); void b.offsetWidth; b.classList.add('wackelt');
      S.tone(81, 0, .12, .05, 'triangle'); S.tone(76, .07, .14, .04, 'triangle');
      const [x, y] = mitte(map, b), h = b.offsetHeight;
      klecks(lage, [x, y - h * .1], 9, h * .45);
    }
    return {
      // am Gipfel hält er selbst das letzte Geschenk; nach dem Sieg ist er ausgebüxt und treibt wieder Unsinn
      zeigen(da) { if (!da) { weg(); return; } if (!busy) { gr.classList.remove('schneeig'); auftauchen(naechster(SPRUCH[wer.kapitel()])); } },
      weg, get lage() { return lage; }
    };
  }

  /* ---------- Bewegung ---------- */
  const pause = ms => new Promise(ok => setTimeout(ok, S.reduced ? 0 : ms));
  function mitte(map, e) { const k = map.getBoundingClientRect(), r = e.getBoundingClientRect(); return [r.left - k.left - map.clientLeft + r.width / 2, r.top - k.top - map.clientTop + r.height / 2]; }
  function flug(map, e, [ax, ay], [bx, by], hoehe, ms, k0 = 1, k1 = 1) {
    if (S.reduced || !e.animate) return Promise.resolve();
    const bilder = [];
    for (let i = 0; i <= 14; i++) { const q = i / 14; bilder.push({ transform: `translate(${(ax + (bx - ax) * q).toFixed(1)}px,${(ay + (by - ay) * q - 4 * hoehe * q * (1 - q)).toFixed(1)}px) translate(-50%,-50%) rotate(${(q * 360) | 0}deg) scale(${(k0 + (k1 - k0) * q).toFixed(2)})` }); }
    return new Promise(ok => { const a = e.animate(bilder, { duration: ms, fill: 'both' }); a.onfinish = a.oncancel = ok; });
  }
  function klecks(lage, [x, y], n, fall = 40) {
    if (S.reduced) return;
    for (let i = 0; i < n; i++) {
      const p = el('i', 'rball klein'), a = i / n * Math.PI * 2, w = 22 + i * 13 % 26; lage.append(p);
      const s = `translate(${x}px,${y}px) translate(-50%,-50%)`, h = `translate(${x + Math.cos(a) * w}px,${y + Math.sin(a) * w * .6}px) translate(-50%,-50%)`, z = `translate(${x + Math.cos(a) * w * 1.3}px,${y + fall + Math.sin(a) * w * .6}px) translate(-50%,-50%) scale(.5)`;
      p.animate([{ transform: s, opacity: 1 }, { transform: h, opacity: 1, offset: .35 }, { transform: z, opacity: 0 }], { duration: 650 + i * 30, easing: 'ease-out', fill: 'both' }).onfinish = () => p.remove();
    }
  }
  async function geschenk(map, lage, src, von, nach) {
    const g = bild(src, 'rfliegt'); lage.append(g); S.chime([72, 79, 84], .09, .1);
    await flug(map, g, von, nach, Math.min(160, 50 + Math.hypot(von[0] - nach[0], von[1] - nach[1]) * .3), 950, 1.5, .7); g.remove();
    S.tone(60, 0, .18, .1, 'triangle');
  }
  window.Jagd = { leben, geschenk, mitte, schritt: () => ton('schritt', .35) };
})();
