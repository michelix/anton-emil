/* Die fünf Abenteuer der Iglu-Nacht (geheimnis.html). In jedem gibt es etwas zu tun, danach leuchtet ein Stern am Berg.
   Jede Szene ist ein SVG (600 x 520) und bekommt { svg, still, klang, stand(0..1), fertig() }.
   Tippen reicht überall, Ziehen geht auch; mit der Tastatur löst Enter das Gleiche aus. Ablauf laut Iglu-Lodge. */
'use strict';
const BILD = 'img/abenteuer/', RAND = 'stroke="#14223a" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
const bild = (n, x, y, w, h, mehr = '') => `<image href="${BILD}${n}.webp" x="${x}" y="${y}" width="${w}" height="${h}" ${mehr}/>`;
const voll = (n, wo = 'xMidYMid') => bild(n, 0, 0, 600, 520, `preserveAspectRatio="${wo} slice"`);
const ort = (svg, e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; };
const setzen = (g, x, y, s = 1) => g.setAttribute('transform', `translate(${x} ${y}) scale(${s})`);
/* Bewegt etwas von a nach b, bei „Bewegung reduzieren“ sofort */
const fahren = (ms, still, f) => new Promise(ok => {
  if (still) { f(1); return ok(); }
  const t0 = performance.now(); let fertig = false; const ende = () => { if (!fertig) { fertig = true; f(1); ok(); } };
  const schritt = t => { if (fertig) return; const k = Math.min(1, Math.max(0, (t - t0) / ms)); if (k >= 1) return ende(); f(1 - (1 - k) ** 3); requestAnimationFrame(schritt); };
  requestAnimationFrame(schritt); setTimeout(ende, ms + 400);   // auch wenn der Browser gerade keine Bilder zeichnet
});
const enter = (el, f) => el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } });

const SZENEN = [
  {
    id: 'gondel', kurz: 'Gondel', bild: 'img/ablauf/gondel.webp', hinten: 'tag', zeit: '16:00 Uhr', titel: 'Mit der Gondel auf den Berg',
    text: 'Mit der Gondel fahrt ihr hinauf zur Station Höfatsblick. Im Wintergarten wartet euer Guide.', tun: 'Zieht die Gondel den Berg hinauf!',
    malen: () => `${voll('tag')}<path d="M-20 330L620 110" stroke="#14223a" stroke-width="6"/>
      <g transform="translate(470 108)"><path d="M0 60L70 10 150 60V210H0z" fill="#a8652c" ${RAND}/><path d="M-14 66L70 4 164 66" fill="none" stroke="#f4f8ff" stroke-width="20" stroke-linejoin="round" stroke-linecap="round"/><rect x="24" y="92" width="38" height="38" rx="6" fill="#ffcf6e" ${RAND}/><rect x="78" y="92" width="46" height="118" fill="#7c4517" ${RAND}/></g>
      <path d="M400 330Q500 290 620 306V540H300z" fill="#eaf3ff"/>
      <g class="ding" tabindex="0" role="button" aria-label="Gondel hinaufziehen"><g transform="scale(.8) translate(-370 -52)"><path d="M350 56l40-10M370 54v52" ${RAND.replace('"5"', '"10"')}/><rect x="242" y="106" width="256" height="190" rx="30" fill="#d7263d" ${RAND}/><path d="M252 128q8-14 24-15h188q16 1 24 15z" fill="#ff6a5e"/><clipPath id="fenster"><rect x="262" y="146" width="216" height="98" rx="10"/></clipPath><rect x="262" y="146" width="216" height="98" fill="#bfe2ff"/><g clip-path="url(#fenster)">${bild('an-jubel', 262, 133, 126, 340)}${bild('em-daumen', 350, 142, 142, 315)}</g><rect x="262" y="146" width="216" height="98" rx="10" fill="none" ${RAND}/><path d="M245 258h250" stroke="#fdf3dc" stroke-width="8"/></g></g>`,
    spielen({ svg, still, klang, stand, fertig }) {
      const g = svg.querySelector('.ding'), hoch = t => setzen(g, 105 + t * 330, 287 - t * 113.4, 1 - t * .35); let t = 0, griff = null, weit = 0, stufe = 0, aus = false;
      const zu = n => { t = Math.max(0, Math.min(1, n)); hoch(t); stand(t); const s = Math.floor(t * 8); if (s > stufe) { stufe = s; klang(67 + s * 2); } if (t > .97 && !aus) { aus = true; hoch(1); fertig(); } };
      const stoss = () => { if (aus) return; const von = t; fahren(350, still, k => { if (!aus) zu(von + .22 * k); }); };
      hoch(0); enter(g, stoss);
      svg.addEventListener('pointerdown', e => { if (aus) return; griff = ort(svg, e)[0]; weit = 0; try { svg.setPointerCapture(e.pointerId); } catch (_) {} });
      svg.addEventListener('pointermove', e => { if (griff === null || aus) return; const x = ort(svg, e)[0]; weit += Math.abs(x - griff); zu(t + (x - griff) / 330); griff = x; });
      svg.addEventListener('pointerup', () => { if (griff !== null && weit < 8) stoss(); griff = null; });
      svg.addEventListener('pointercancel', () => { griff = null; });
    }
  },
  {
    id: 'fondue', kurz: 'Käsefondue', bild: 'img/ablauf/fondue.webp', hinten: 'restaurant', zeit: 'Abendessen', titel: 'Käsefondue für alle',
    text: 'Im Iglu-Restaurant sitzt ihr gemeinsam am Tisch und tunkt Brot in geschmolzenen Käse. Mmmh!', tun: 'Flocke hat Hunger! Tunkt das Brot in den Käse!',
    malen: () => `${voll('restaurant')}<g class="esser">${bild('fl-jubel', 200, 40, 200, 303)}</g>
      <path d="M-10 400Q300 368 610 400V540H-10z" fill="#a8652c" ${RAND}/><path d="M-10 452Q300 420 610 452" stroke="#7c4517" stroke-width="5" fill="none"/>
      <path d="M212 318h176q-3 88-88 88t-88-88z" fill="#d7263d" ${RAND}/><ellipse cx="300" cy="318" rx="88" ry="20" fill="#ffd66b" ${RAND}/><path d="M232 326q6 44 18 44t12-38z" fill="#ffd66b" ${RAND}/>
      <g fill="#fdf3dc" ${RAND}><ellipse cx="105" cy="452" rx="88" ry="22"/><ellipse cx="495" cy="452" rx="88" ry="22"/></g>
      ${[70, 138, 460, 528].map((x, i) => `<g class="ding brot" data-x="${x}" tabindex="0" role="button" aria-label="Brot ${i + 1} eintunken"><rect x="-44" y="-44" width="88" height="88" fill="transparent"/><path d="M0-16V-74" ${RAND.replace('"5"', '"7"')}/><rect x="-27" y="-24" width="54" height="48" rx="11" fill="#f0c987" ${RAND}/><path class="kaese" d="M-27 0q14-12 27 0t27 0v14q0 10-10 10h-34q-10 0-10-10z" fill="#ffd66b" ${RAND} visibility="hidden"/></g>`).join('')}`,
    spielen({ svg, still, klang, stand, fertig }) {
      const brote = [...svg.querySelectorAll('.brot')], esser = svg.querySelector('.esser'); let satt = 0, nimm = null;
      brote.forEach(g => {
        g.o = [+g.dataset.x, 424]; setzen(g, ...g.o);
        const tunken = async () => {
          if (g.weg) return; g.weg = true; g.classList.add('weg'); const [a, b] = g.o;
          await fahren(420, still, k => setzen(g, a + (300 - a) * k, b + (330 - b) * k - Math.sin(k * 3.14) * 70)); g.querySelector('.kaese').setAttribute('visibility', 'visible'); klang(60);
          await fahren(550, still, k => setzen(g, 300 + 5 * k, 330 - 186 * k, 1 - .55 * k)); g.remove(); satt++; klang(72, 76, 79); stand(satt / 4);
          if (!still) esser.animate([{ transform: 'none' }, { transform: 'translateY(-16px)' }, { transform: 'none' }], 320);
          if (satt === 4) fertig();
        };
        enter(g, tunken);
        g.addEventListener('pointerdown', e => { if (g.weg) return; nimm = g; const p = ort(svg, e); g.d = [g.o[0] - p[0], g.o[1] - p[1]]; try { g.setPointerCapture(e.pointerId); } catch (_) {} });
        g.addEventListener('pointermove', e => { if (nimm !== g || g.weg) return; const p = ort(svg, e); g.o = [p[0] + g.d[0], p[1] + g.d[1]]; setzen(g, ...g.o); });
        const los = () => { if (nimm === g) { nimm = null; tunken(); } }; g.addEventListener('pointerup', los); g.addEventListener('pointercancel', los);
      });
    }
  },
  {
    id: 'sauna', kurz: 'Fass-Sauna', bild: 'img/ablauf/sauna.webp', ecke: '78%', hinten: 'nachtberg', zeit: 'Aufwärmen', titel: 'Schwitzen in der Fass-Sauna',
    text: 'Die Sauna sieht aus wie ein großes Holzfass. Drinnen ist es heiß, und ihr könnt dabei die Sterne sehen!', tun: 'Heizt die Sauna ein! Tippt ganz oft auf das Fass!',
    malen: () => `${voll('nachtberg', 'xMidYMax')}<g class="dampf" fill="#fff"></g>
      <g class="ding" tabindex="0" role="button" aria-label="Sauna einheizen"><g transform="translate(90 -8) scale(1.5)"><rect x="196" y="66" width="28" height="52" fill="#5b616e" ${RAND}/><circle cx="180" cy="196" r="98" fill="#b8733a" ${RAND}/><circle cx="180" cy="196" r="82" fill="#d99a55" ${RAND}/><path d="M130 131v130M155 118v156M205 118v156M230 131v130" stroke="#8a4f1f" stroke-width="4"/><path d="M144 278V180q0-32 36-32t36 32v98z" fill="#7c4517" ${RAND}/><rect class="glut" x="158" y="174" width="44" height="44" rx="8" fill="#5a4a3a" ${RAND}/><path d="M180 174v44M158 196h44" stroke="#14223a" stroke-width="3"/><path d="M92 168a92 92 0 0 1 176 0q8 16-6 14-12-4-16-18-22-44-66-44t-66 44q-4 14-16 18-14 2-6-14z" fill="#f4f8ff" ${RAND}/></g></g>
      <path d="M-10 440Q150 408 320 428T610 420V540H-10z" fill="#eaf3ff"/>${bild('fl-zeig', 18, 268, 152, 207)}
      <g transform="translate(548 150)"><path d="M-16 0a16 16 0 0 1 32 0V188a30 30 0 1 1-32 0z" fill="#f4f8ff" ${RAND}/><circle cy="212" r="19" fill="#d7263d"/><rect class="grad" x="-7" y="196" width="14" height="10" fill="#d7263d"/></g>`,
    spielen({ svg, still, klang, stand, fertig }) {
      const g = svg.querySelector('.ding'), grad = svg.querySelector('.grad'), glut = svg.querySelector('.glut'), dampf = svg.querySelector('.dampf'), N = 7; let n = 0;
      const wolke = () => { const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'), x = 405 + Math.random() * 14; dampf.append(c); const w = Math.random() * 90 - 60, r = 16 + Math.random() * 16;
        fahren(1500, still, k => { c.setAttribute('cx', x + w * k); c.setAttribute('cy', 84 - 110 * k); c.setAttribute('r', r + 34 * k); c.setAttribute('opacity', .85 * (1 - k)); }).then(() => c.remove()); };
      const heiz = () => {
        if (n >= N) return; n++; const h = 196 * n / N; grad.setAttribute('y', 200 - h); grad.setAttribute('height', h + 6); glut.setAttribute('fill', ['#5a4a3a', '#8a5a2c', '#b8722c', '#dc8a2e', '#f3a43a', '#ffb94c', '#ffcf6e', '#ffe08a'][n]);
        wolke(); wolke(); klang(58 + n * 3); stand(n / N); if (!still) g.animate([{ transform: 'none' }, { transform: 'translateY(5px)' }, { transform: 'none' }], 160);
        if (n === N) { if (!still) { let i = 0; const u = setInterval(() => { wolke(); if (++i > 14 || !svg.isConnected) clearInterval(u); }, 260); } fertig(); }
      };
      enter(g, heiz); g.addEventListener('pointerdown', heiz);
    }
  },
  {
    id: 'schlafen', kurz: 'Schlafen', bild: 'img/ablauf/schlafen.webp', hinten: 'restaurant', zeit: 'Nachtruhe', titel: 'Schlafen im Iglu',
    text: 'Warm eingepackt im dicken Schlafsack schlaft ihr im Iglu, und Flocke kuschelt in der Mitte. Gute Nacht!', tun: 'Schlafenszeit! Pustet die Laterne aus: Tippt auf das Licht!',
    malen: () => { const sack = (x, y, s, f, h, t, kopf) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-6C62-6 92 40 90 92C104 150 112 210 114 300H-114C-112 210-104 150-90 92C-92 40-62-6 0-6z" fill="${f}" ${RAND}/><g fill="none" stroke="#14223a" stroke-opacity=".45" stroke-width="4"><path d="M-96 186Q0 216 96 186M-104 236Q0 266 104 236"/></g><ellipse cy="72" rx="76" ry="70" fill="${t}" ${RAND}/>${kopf}<path d="M-84 104Q0 158 84 104L92 146Q0 196-92 146z" fill="${h}" ${RAND}/></g>`;
      return `${voll('restaurant')}${sack(228, 262, .86, '#2f8a57', '#3fa56b', '#1c5636', bild('kopf-an', -66, -30, 140, 160))}${sack(500, 262, .86, '#e8862e', '#ffa552', '#8f4a12', bild('kopf-em', -66, -30, 140, 160))}${sack(364, 284, .8, '#7d4fc0', '#9b6fdc', '#46297a', bild('kopf-fl', -76, -18, 152, 128))}
      <rect class="nacht" width="600" height="520" fill="#071a44" opacity="0"/><g class="zzz" fill="#fff" font-size="54" font-weight="800" opacity="0"><text x="250" y="222">Z</text><text x="292" y="176" font-size="42">z</text><text x="380" y="236">Z</text><text x="424" y="190" font-size="42">z</text><text x="516" y="222">Z</text><text x="554" y="180" font-size="42">z</text></g>
      <g class="ding" tabindex="0" role="button" aria-label="Laterne auspusten"><radialGradient id="schein"><stop stop-color="#fff0b8" stop-opacity=".95"/><stop offset=".35" stop-color="#ffb84d" stop-opacity=".5"/><stop offset="1" stop-color="#ffb84d" stop-opacity="0"/></radialGradient><rect x="0" y="110" width="150" height="260" fill="transparent"/><g class="flamme"><circle class="schein" cx="52" cy="238" r="150" fill="url(#schein)"/></g></g>`; },
    spielen({ svg, still, klang, stand, fertig }) {
      const g = svg.querySelector('.ding'), fl = svg.querySelector('.flamme'), sch = svg.querySelector('.schein'), nacht = svg.querySelector('.nacht'), zzz = svg.querySelector('.zzz'), N = 4; let n = 0;
      const puste = () => {
        if (n >= N) return; n++; klang(74 - n * 4); stand(n / N); sch.setAttribute('opacity', 1 - n / N); sch.setAttribute('r', 150 - n * 22); nacht.setAttribute('opacity', .19 * n);
        if (!still) fl.animate([{ transform: 'none' }, { transform: 'translateX(12px)' }, { transform: 'translateX(-8px)' }, { transform: 'none' }], 260);
        if (n === N) { fahren(1200, still, k => zzz.setAttribute('opacity', k)); fertig(); }
      };
      enter(g, puste); g.addEventListener('pointerdown', puste);
    }
  },
  {
    id: 'nordlicht', kurz: 'Nordlichter', bild: 'img/ablauf/mehr.webp', hinten: 'nachtberg', zeit: 'Und noch', titel: '… und vieles mehr!',
    text: 'Lasst euch überraschen, was oben am Berg sonst noch alles auf euch wartet!', tun: 'Malt mit dem Finger bunte Lichter an den Himmel!',
    malen: () => `${voll('nachtberg', 'xMidYMax')}<filter id="weich" x="-50%" y="-20%" width="200%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>${['#3ddc97', '#36e0d0', '#7fb2ff', '#c07bff'].map((c, i) => `<linearGradient id="nl${i}" x2="0" y2="1"><stop stop-color="${c}" stop-opacity="0"/><stop offset=".75" stop-color="${c}" stop-opacity=".42"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>`).join('')}
      <g class="licht" filter="url(#weich)" style="mix-blend-mode:screen"></g><g class="ding" tabindex="0" role="button" aria-label="Nordlichter malen"><rect width="600" height="520" fill="transparent"/></g>
      <g class="freunde" pointer-events="none">${bild('an-jubel', 150, 262, 92, 248)}${bild('em-jubel', 358, 262, 92, 248)}${bild('fl-jubel', 228, 292, 144, 218)}</g>`,
    spielen({ svg, still, klang, stand, fertig }) {
      const g = svg.querySelector('.ding'), licht = svg.querySelector('.licht'), da = new Set(), S = 15; let an = false, vor = null, aus = false, zahl = 0;
      const strich = (x, y) => {
        const s = Math.max(0, Math.min(S - 1, Math.floor(x / 600 * S))), neu = !da.has(s); y = Math.max(50, Math.min(270, y));
        if (zahl++ < 320) { const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.setAttribute('x', x - 13); const h = 120 + Math.random() * 110; r.setAttribute('y', y + 50 + Math.sin(x / 38) * 24 - h); r.setAttribute('width', 26); r.setAttribute('height', h); r.setAttribute('fill', `url(#nl${Math.floor(zahl / 13 + Math.random() * 1.6) % 4})`); licht.append(r); }
        if (neu || zahl % 14 === 0) { da.add(s); klang([72, 74, 76, 79, 81][s % 5] + (s > 7 ? 12 : 0)); const k = Math.min(1, da.size / (S - 2), zahl / 110); stand(k); if (k === 1 && !aus) { aus = true; if (!still) svg.querySelector('.freunde').animate([{ transform: 'none' }, { transform: 'translateY(-22px)' }, { transform: 'none' }], { duration: 480, iterations: 4 }); fertig(); } }
      };
      const zug = p => { const v = vor || p, n = Math.max(1, Math.ceil(Math.hypot(p[0] - v[0], p[1] - v[1]) / 16)); for (let i = 1; i <= n; i++) strich(v[0] + (p[0] - v[0]) * i / n, v[1] + (p[1] - v[1]) * i / n); vor = p; };
      enter(g, () => { for (let i = 0; i < S; i++) if (!da.has(i)) { [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(k => strich((i + .05 + k * .1) * 600 / S, 160 + Math.sin(i + k) * 60)); if (i % 3 === 2) break; } });
      svg.addEventListener('pointerdown', e => { an = true; vor = null; zug(ort(svg, e)); try { svg.setPointerCapture(e.pointerId); } catch (_) {} });
      svg.addEventListener('pointermove', e => { if (an) zug(ort(svg, e)); });
      ['pointerup', 'pointercancel'].forEach(t => svg.addEventListener(t, () => { an = false; }));
    }
  }
];

/* Berg und Abenteuer-Fenster. klang(...Töne), feier(x, y) kommen von der Seite. */
function abenteuer({ klang, feier, still, sage }) {
  const berg = document.getElementById('berg'), wege = document.getElementById('wege'), fenster = document.getElementById('abenteuer'), $ = s => fenster.querySelector(s);
  let da = new Set(), jetzt = null, lauf = 0;
  try { da = new Set(JSON.parse(sessionStorage.getItem('abenteuer') || '[]').filter(i => SZENEN.some(s => s.id === i))); } catch (_) {}
  wege.innerHTML = SZENEN.map((s, i) => `<li class="ort o${i + 1}"><button type="button" data-i="${i}"><i style="background-image:url(${s.bild});background-position:${s.ecke || '50%'} 50%"></i><span>${s.kurz}</span></button></li>`).join('');
  const knoepfe = [...wege.querySelectorAll('button')], sterne = document.getElementById('sterne');
  sterne.innerHTML = SZENEN.map(() => '<i>★</i>').join('');
  function zeigen() {
    const offen = SZENEN.findIndex(s => !da.has(s.id)), rest = SZENEN.length - da.size;
    knoepfe.forEach((b, i) => { const ok = da.has(SZENEN[i].id); b.classList.toggle('war', ok); b.classList.toggle('dran', i === offen); b.setAttribute('aria-label', SZENEN[i].kurz + (ok ? ', schon entdeckt' : '')); });
    [...sterne.children].forEach((s, i) => s.classList.toggle('an', i < da.size)); sterne.setAttribute('aria-label', `${da.size} von ${SZENEN.length} Sternen`);
    berg.classList.toggle('alle', !rest);
    sage(!rest ? 'Ihr habt alles entdeckt! Und wann geht es endlich los?' : !da.size ? 'Tippt ein Abenteuer an!' : rest === 1 ? 'Noch ein Abenteuer wartet auf euch!' : `Super! Noch ${rest} Abenteuer warten auf euch!`);
  }
  function starten(i) {
    const s = SZENEN[i], nr = ++lauf; jetzt = i; fenster.classList.remove('geschafft'); fenster.style.setProperty('--bild', `url(${BILD}${s.hinten}.webp)`);
    $('#abZeit').textContent = s.zeit; $('#abText').textContent = s.tun; $('#abTitel').textContent = s.titel; $('#abStand').style.transform = 'scaleX(0)';
    const alt = $('svg.szene'), svg = alt.cloneNode(false); svg.innerHTML = `<clipPath id="rahmen"><rect x="4" y="4" width="592" height="512" rx="26"/></clipPath><g clip-path="url(#rahmen)">${s.malen()}</g><rect x="4" y="4" width="592" height="512" rx="26" fill="none" stroke="#ffc861" stroke-width="8" pointer-events="none"/>`; alt.replaceWith(svg);
    s.spielen({ svg, still, klang: (...t) => klang(t), stand: k => { $('#abStand').style.transform = `scaleX(${k})`; }, fertig: () => setTimeout(() => { if (nr === lauf && jetzt === i) geschafft(s); }, still ? 0 : 700) });
    $('#abTitel').focus({ preventScroll: true });
  }
  function geschafft(s) {
    da.add(s.id); try { sessionStorage.setItem('abenteuer', JSON.stringify([...da])); } catch (_) {}
    zeigen(); $('#abText').textContent = s.text; const mehr = da.size < SZENEN.length; $('#abWeiter').textContent = mehr ? 'Nächstes Abenteuer' : 'Zurück zum Berg';
    fenster.classList.add('geschafft'); klang([79, 84, 88, 91]); feier(.5, .4); $('#abWeiter').focus({ preventScroll: true });
  }
  const draussen = an => [...document.body.children].forEach(e => { if (e !== fenster && !e.matches('script,style,canvas,.ctrl')) e.inert = an; });
  function auf(i) { if (weg) return; fenster.hidden = false; document.documentElement.classList.add('drin'); draussen(true); history.pushState({ abenteuer: 1 }, ''); starten(i); klang([74, 81]); }
  function zu() { if (jetzt === null) return; const b = knoepfe[jetzt]; jetzt = null; lauf++; fenster.hidden = true; document.documentElement.classList.remove('drin'); draussen(false); $('svg.szene').innerHTML = ''; berg.scrollIntoView({ block: 'start' }); (da.size === SZENEN.length ? document.getElementById('bergWeiter') : b).focus({ preventScroll: true }); if (da.size === SZENEN.length) feier(.5, .5); }
  let weg = 0;
  const raus = () => { if (jetzt === null) return; zu(); weg = setTimeout(() => { weg = 0; }, 600); history.back(); };   // sofort schließen: Ein Doppeltipp ginge sonst zwei Seiten zurück. Auch die Zurück-Taste am Handy führt zum Berg
  addEventListener('popstate', e => {
    if (weg) { clearTimeout(weg); weg = 0; return; }
    if (jetzt !== null) zu(); else if (e.state && e.state.abenteuer) history.back();   // „Vorwärts“ gibt es hier nicht
  });
  if (history.state && history.state.abenteuer) { weg = setTimeout(() => { weg = 0; }, 600); history.back(); }   // mitten im Abenteuer neu geladen
  wege.addEventListener('click', e => { const b = e.target.closest('button'); if (b && jetzt === null) auf(+b.dataset.i); });
  $('#abZu').addEventListener('click', raus);
  $('#abWeiter').addEventListener('click', () => { const n = SZENEN.length, naechst = SZENEN.map((_, k) => (jetzt + 1 + k) % n).find(k => !da.has(SZENEN[k].id)); naechst === undefined ? raus() : starten(naechst); });
  addEventListener('keydown', e => { if (e.key === 'Escape') raus(); });
  zeigen();
}
