/* Kinderfinger: Beim Tippen rutscht der Finger etwas, oder ein zweiter liegt auf dem Bildschirm. Jeder Knopf muss trotzdem gehen.
   Aufruf: node tests/tippen.e2e.js */
const { chromium } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 8147 + (parseInt(process.argv[2]) || 0), BASE = `http://127.0.0.1:${PORT}/`; let fehler = 0;
// Ohne Angabe alle Größen, sonst eine: node tests/tippen.e2e.js 390x760
const GROESSEN = process.argv[2] ? [process.argv[2].split('x').map(Number)] : [[390, 760], [360, 600], [820, 390]];
const check = (ok, was) => { console.log((ok ? 'ok   ' : 'FEHL ') + was); if (!ok) fehler++; };
const auf = async (p, sel) => { await p.locator(sel).first().click({ force: true }); await p.waitForTimeout(700); };
const REISE = JSON.stringify({ v: 2, st: Object.fromEntries([1, 2, 3, 4].map(n => [n, { s: 1, p: 1 }])), szenen: [0, 4] });
const mitStand = async p => { await p.evaluate(s => localStorage.setItem('spiele:reise:anton', s), REISE); await p.reload(); };
const spiel = g => async p => { await mitStand(p); await auf(p, '[data-player=anton]'); await auf(p, `[data-game=${g}]`); };
/* Jede Ansicht: Name, Seite, Weg dorthin */
const ANSICHTEN = [
  ['Start', 'index.html'], ['Geschichte', 'index.html', p => auf(p, '#go')],
  ['Schloss', 'index.html', async p => { await auf(p, '#go'); for (let i = 0; i < 4; i++) await auf(p, '#weiter'); await auf(p, '#tipp'); await p.waitForTimeout(900); }],
  ['Geheimnis lüften', 'geheimnis.html'], ['Geheimnis', 'geheimnis.html#offen', p => p.waitForTimeout(2300)],
  ['Abenteuer', 'geheimnis.html#offen', p => auf(p, '#wege button')], ['Comic', 'geheimnis.html#offen', p => auf(p, '#comicAuf')],
  ['Kalender', 'kalender.html'], ['Spielecke', 'spiele.html', p => auf(p, '[data-player=anton]')],
  ['Reisekarte', 'spiele.html', async p => { await mitStand(p); await auf(p, '[data-player=anton]'); await auf(p, '#reiseLos'); }],
  ...['iglu', 'memory', 'rubbel', 'schneeball'].map(g => ['Spiel ' + g, 'spiele.html', spiel(g)]),
  ['Memory läuft', 'spiele.html', async p => { await spiel('memory')(p); await auf(p, '#go'); await p.waitForTimeout(3500); }]
];
async function finger(p) {
  const s = await p.context().newCDPSession(p), send = (type, ...pts) => s.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id = 0]) => ({ x, y, id })) });
  return {
    zug: async (x, y, dx, dy, n = 3) => { await send('touchStart', [x, y]); await p.waitForTimeout(30); for (let i = 1; i <= n; i++) { await send('touchMove', [x + dx * i / n, y + dy * i / n]); await p.waitForTimeout(16); } await send('touchEnd'); await p.waitForTimeout(60); },
    zwei: async (x, y, a, b) => { await send('touchStart', [a, b, 1]); await p.waitForTimeout(750); await send('touchStart', [a, b, 1], [x, y, 0]); await p.waitForTimeout(50); await send('touchEnd', [a, b, 1]); await p.waitForTimeout(30); await send('touchEnd'); await p.waitForTimeout(60); }
  };
}
async function ansicht(b, [name, seite, weg], [w, h]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e))); p.setDefaultTimeout(8000);
  // Ist sperre an, wird jeder Klick nur gezählt und löst nichts aus
  await p.addInitScript(() => { window.klicks = []; window.addEventListener('click', e => { if (!window.sperre) return; klicks.push(e.target.closest && e.target.closest('button,a')); e.preventDefault(); e.stopImmediatePropagation(); }, true); });
  // Ausgenommen: die Haltetasten im Iglu-Spiel (wirken schon beim Aufsetzen) und die Bäume der Karte (Zierde, der Grinch lugt davor hervor)
  await p.goto(BASE + seite); if (weg) await weg(p); await p.waitForTimeout(400);
  const f = await finger(p), n = await p.evaluate(() => { sperre = true;
    window.alle = [...document.querySelectorAll('button:not(:disabled),a[href]')].filter(e => !e.closest('[inert],[hidden]') && !e.matches('[data-ig],.rbaum') && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && (!document.querySelector('dialog[open]') || e.closest('dialog[open]')));
    // liegt ein Fenster davor, zählt nur, was darin liegt oder darüber
    const over = [...document.querySelectorAll('.over')].find(o => !o.hidden); if (over) alle = alle.filter(e => over.contains(e) || e.matches('.zurueck'));
    const start = document.querySelector('.start:not(.gone)'); if (start && getComputedStyle(start).display !== 'none') alle = alle.filter(e => start.contains(e));
    if (document.querySelector('.lupe.da')) alle = alle.filter(e => e.id !== 'tipp');
    let tage = 0; alle = alle.filter(e => !e.matches('.tag') || tage++ < 4);   // 53 gleiche Kalendertage: vier reichen
    return alle.length; });
  const schlecht = [];
  for (let i = 0; i < n; i++) {
    const wo = async () => { const r = await p.evaluate(async i => { const e = alle[i]; if (!e.isConnected) return null; e.scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise(f => setTimeout(f, 60)); const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, t = document.elementFromPoint(x, y); klicks = []; return { x, y, frei: !!t && e.contains(t), was: e.id || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 24) || e.className, t: t && (t.id || t.className || t.tagName) + '' }; }, i); return r; };
    const trifft = () => p.evaluate(i => klicks.length === 1 && klicks[0] === alle[i], i);
    let r = await wo(); if (!r) continue;
    if (!r.frei) { schlecht.push(`${r.was}: verdeckt von ${r.t}`); continue; }
    const arten = { genau: () => f.zug(r.x, r.y, 0, 0, 1), rutscht: () => f.zug(r.x, r.y, 4, 22), seitlich: () => f.zug(r.x, r.y, 20, -4), zwei: () => f.zwei(r.x, r.y, 8, h - 8) };
    for (const [a, tu] of Object.entries(arten)) { r = await wo(); if (!r) break; await tu(); if (!await trifft()) schlecht.push(`${r.was}: ${a}`); }
  }
  check(n > 0 && !schlecht.length && !errs.length, `${name} ${w}x${h}: ${n} Knöpfe${schlecht.length ? ' | ' + schlecht.length + 'x daneben: ' + schlecht.slice(0, 9).join(', ') : ''} ${errs.join(' | ')}`);
  await c.close();
}
/* Echtes Rollen darf keinen Knopf auslösen, und der Tipp muss auch wirklich etwas tun */
async function wirkung(b) {
  const c = await b.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true }), p = await c.newPage(), f = await finger(p); p.setDefaultTimeout(8000);
  const mitte = async s => { const r = await p.locator(s).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; }, oben = () => p.evaluate(() => Math.round(document.getElementById('berg').getBoundingClientRect().top));
  await p.goto(BASE + 'geheimnis.html#offen'); await p.waitForTimeout(2500); await f.zug(...await mitte('#down'), 3, -24); await p.waitForTimeout(1200); check(Math.abs(await oben()) < 5, '„Auf ins Abenteuer!“ mit Rutscher führt zum Berg');
  await p.evaluate(() => { scrollTo(0, 0); document.getElementById('down').addEventListener('click', () => { window.zuviel = 1; }); }); await p.waitForTimeout(300); await f.zug(...await mitte('#down'), 0, -260, 12); await p.waitForTimeout(500);
  check(!await p.evaluate(() => window.zuviel) && await p.evaluate(() => scrollY > 100), 'Rollen, das auf dem Knopf beginnt, rollt nur');
  await p.goto(BASE + 'kalender.html'); await f.zug(...await mitte('a.zurueck'), 6, 20); await p.waitForTimeout(900); check(p.url().includes('geheimnis.html'), 'Link mit Rutscher führt zur anderen Seite');
  await p.goto(BASE + 'spiele.html'); await mitStand(p); await f.zug(...await mitte('[data-player=anton]'), 3, 22); await p.tap('[data-game=memory]'); await p.waitForTimeout(400);
  const z = await mitte('#back'); await f.zug(...z, 3, 20); await f.zug(...z, 3, 20); await p.waitForTimeout(700); check(p.url().includes('spiele.html') && await p.locator('#home').isVisible(), 'Doppeltipp mit Rutscher geht nur eine Ansicht zurück');
  await c.close();
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' }); let b;
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch (_) {} await new Promise(r => setTimeout(r, 100)); }
    b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const jobs = [() => wirkung(b), ...GROESSEN.flatMap(v => ANSICHTEN.map(a => () => ansicht(b, a, v)))];
    await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { try { await jobs.shift()(); } catch (e) { check(false, String(e).slice(0, 300)); } } }));
  } catch (e) { console.error(e); fehler++; } finally { if (b) await b.close(); srv.kill(); }
  console.log(fehler ? `${fehler} Fehler` : 'alles ok'); process.exit(fehler ? 1 : 0);
})();
