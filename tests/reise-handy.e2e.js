/* Reisekarte am Handy: Kreise rund, Lauf zur nächsten Station überlebt die Adressleiste: node tests/reise-handy.e2e.js */
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8800 + Math.floor(Math.random() * 90), URL = `http://127.0.0.1:${PORT}/spiele.html`;
let fehler = 0; const check = (ok, n) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}`); if (!ok) fehler++; };
async function karte(b, w, h) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await c.newPage();
  await c.addInitScript(() => { if (localStorage.getItem('spiele:reise:anton')) return; const st = {}; for (let i = 1; i <= 4; i++) st[i] = { s: 3, p: 990 }; localStorage.setItem('spiele:reise:anton', JSON.stringify({ v: 2, st, szenen: [0, 4] })); });
  p.on('pageerror', e => check(false, String(e)));
  await p.goto(URL); await p.tap('[data-player=anton]'); await p.tap('#reiseLos'); await p.waitForTimeout(200);
  return p;
}
async function form(b, name, w, h) {
  const p = await karte(b, w, h);
  const r = await p.$$eval('.rort', a => a.map(e => { const q = e.getBoundingClientRect(); return { d: Math.abs(q.width - q.height), w: q.width, abs: getComputedStyle(e.querySelector('img')).position }; }));
  // Safari streckt den Knopf, sobald das Bild im Fluss liegt; Chromium zeigt das nicht, darum auch die Position prüfen
  check(r.every(x => x.d < 1 && x.abs === 'absolute'), `${name}: Kreise sind rund`);
  check(r.every(x => x.w >= 40), `${name}: Stationen groß genug zum Tippen (${Math.min(...r.map(x => x.w)) | 0})`);
  check(await p.evaluate(() => { const q = document.querySelector('.rort.jetzt').getBoundingClientRect(); return q.top >= 60 && q.bottom <= innerHeight; }), `${name}: nächste Station ist zu sehen`);
  check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: kein Querscrollen`);
  await p.context().close();
}
async function lauf(b) {
  const p = await karte(b, 390, 660);
  await p.tap('[data-nr="5"]'); await p.locator('#rbox .btn', { hasText: 'Los' }).tap();
  await p.waitForFunction(() => document.querySelector('.card') && !document.querySelector('.card.open:not(.done)'), null, { timeout: 20000 });
  await p.evaluate(() => { const c = [...document.querySelectorAll('.card')], s = {}; c.forEach((x, i) => { const k = x.querySelector('img').getAttribute('src'); if (k in s) { c[s[k]].click(); x.click(); } else s[k] = i; }); });
  await p.waitForSelector('#rbox .rgesch', { timeout: 20000 });
  await p.evaluate(() => { window.L = []; const m = document.querySelector('#rmap'); (function f() { const r = document.querySelector('.rich'); if (r && m.offsetWidth) { const q = r.getBoundingClientRect(), k = m.getBoundingClientRect(); L.push([q.x - k.x, q.y - k.y]); } requestAnimationFrame(f); })(); });
  await p.locator('#rbox .btn', { hasText: 'Weiter' }).tap();
  for (const h of [716, 660, 716, 660]) { await p.waitForTimeout(450); await p.setViewportSize({ width: 390, height: h }); }   // Adressleiste fährt ein und aus
  await p.waitForTimeout(1500);
  const { sprung, zurueck, weg } = await p.evaluate(() => { let sprung = 0, zurueck = 0; for (let i = 1; i < L.length; i++) { sprung = Math.max(sprung, Math.hypot(L[i][0] - L[i - 1][0], (L[i][1] - L[i - 1][1]) * .5)); zurueck = Math.max(zurueck, L[i][0] - L[i - 1][0]); } return { sprung, zurueck, weg: L[0][0] - L[L.length - 1][0] }; });
  check(weg > 25 && sprung < 20 && zurueck < 3, `Figur läuft durch, ohne zurückzuspringen (Weg ${weg | 0}, größter Schritt ${sprung | 0}, zurück ${zurueck | 0})`);
  check(await p.locator('.rort.jetzt[data-nr="6"]').count() === 1, 'Station 6 ist offen');
  await p.setViewportSize({ width: 844, height: 340 }); await p.waitForSelector('.rmap.quer'); check(true, 'Drehen zeichnet die Querkarte');
  await p.context().close();
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
  let b;
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(URL)).ok) break; } catch (_) {} await new Promise(r => setTimeout(r, 100)); }
    b = await chromium.launch();
    await form(b, 'hochkant', 390, 660); await form(b, 'klein', 360, 560); await form(b, 'quer', 844, 340); await lauf(b);
  } catch (e) { console.error(e); fehler++; } finally { if (b) await b.close(); srv.kill(); }
  console.log(fehler ? `${fehler} Fehler` : 'alles ok'); process.exit(fehler ? 1 : 0);
})();
