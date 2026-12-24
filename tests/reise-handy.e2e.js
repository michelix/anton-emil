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
  const r = await p.$$eval('.rort', a => a.map(e => { const q = e.getBoundingClientRect(); return { d: Math.abs(q.width - q.height), w: q.width, abs: getComputedStyle(e.querySelector('.rding')).position }; }));
  // Safari streckt den Knopf, sobald das Bild im Fluss liegt; Chromium zeigt das nicht, darum auch die Position prüfen
  check(r.every(x => x.d < 1 && x.abs === 'absolute'), `${name}: Stationen sind nicht verzerrt`);
  check(r.every(x => x.w >= 40), `${name}: Stationen groß genug zum Tippen (${Math.min(...r.map(x => x.w)) | 0})`);
  check(await p.evaluate(() => { const q = document.querySelector('.rort.jetzt').getBoundingClientRect(); return q.top >= 60 && q.bottom <= innerHeight; }), `${name}: nächste Station ist zu sehen`);
  check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: kein Querscrollen`);
  // Der Grinch lugt hervor, verdeckt nichts und flüchtet nach einem Treffer woandershin; sein Spruch bleibt bis zum Tippen stehen
  const wo = () => p.evaluate(() => { const e = document.querySelector('.rgr'), k = [e.querySelector('.rgrkopf'), e.querySelector('.rgrsagt')].map(x => x.getBoundingClientRect()), m = document.querySelector('#rmap').getBoundingClientRect();
    return { ort: e.style.cssText, text: e.querySelector('.rgrsagt').textContent, drin: k.every(r => r.left >= m.left && r.right <= m.right), frei: ![...document.querySelectorAll('.rort:not([disabled])')].some(o => { const q = o.getBoundingClientRect(); return k.some(r => r.left < q.right && r.right > q.left && r.top < q.bottom && r.bottom > q.top); }) }; });
  let gut = true, vorher = await wo();
  for (let i = 0; i < 6; i++) {
    gut = gut && vorher.drin && vorher.frei; await p.locator('.rgrkopf').tap(); await p.waitForTimeout(1900); const jetzt = await wo();
    gut = gut && jetzt.ort !== vorher.ort && jetzt.text !== vorher.text; vorher = jetzt;
  }
  check(gut, `${name}: Grinch flüchtet nach jedem Treffer und verdeckt keine offene Station`);
  await p.locator('.rgrsagt').tap(); check(await p.locator('.rgrsagt').isHidden(), `${name}: Sprechblase lässt sich wegtippen`);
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
  const { sprung, zurueck, weg } = await p.evaluate(() => { let sprung = 0, zurueck = 0; for (let i = 1; i < L.length; i++) { sprung = Math.max(sprung, Math.hypot(L[i][0] - L[i - 1][0], (L[i][1] - L[i - 1][1]) * .5)); zurueck = Math.max(zurueck, L[i - 1][0] - L[i][0]); } return { sprung, zurueck, weg: L[L.length - 1][0] - L[0][0] }; });
  check(weg > 25 && sprung < 20 && zurueck < 8, `Figur läuft durch, ohne zurückzuspringen (Weg ${weg | 0}, größter Schritt ${sprung | 0}, zurück ${zurueck | 0})`);
  check(await p.locator('.rort.jetzt[data-nr="6"]').count() === 1, 'Station 6 ist offen');
  await p.setViewportSize({ width: 844, height: 340 }); await p.waitForSelector('.rmap.quer'); check(true, 'Drehen zeichnet die Querkarte');
  await p.context().close();
}
// Nach jedem Sieg steht die Figur an der nächsten offenen Station, auch wenn spätere Stationen schon geschafft sind
async function weiterlaufen(b, name, w, h, geschafft, nr, soll) {
  const c = await b.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); p.on('pageerror', e => check(false, String(e)));
  await c.addInitScript(g => { const st = {}; g.forEach(i => { st[i] = { s: 3, p: 990 }; }); localStorage.setItem('spiele:reise:anton', JSON.stringify({ v: 2, st, szenen: [0, 4, 8] })); }, geschafft);
  await p.goto(URL); await p.click('[data-player=anton]'); await p.click('#reiseLos');
  await p.evaluate(() => { const o = Spielecke.playStation; Spielecke.playStation = q => { window.Q = q; o.call(Spielecke, q); }; });
  await p.click(`[data-nr="${nr}"]`); await p.locator('#rbox .btn', { hasText: 'Los' }).click(); await p.waitForTimeout(300);
  await p.evaluate(() => Q.fertig(true, { herzen: 3, zuege: 8, paare: 6, warm: 80, punkte: 200, wuerfe: 3, sekunden: 40, reihen: 4 }));
  await p.waitForSelector('#rbox .rgesch,#rbox .rneu,#rbox .rfast', { timeout: 15000 }); await p.waitForTimeout(200); await p.locator('#rbox .btn', { hasText: 'Weiter' }).click();
  await p.waitForSelector(`.rort.jetzt[data-nr="${soll}"]:not([disabled])`, { timeout: 15000 }).catch(() => {});
  const r = await p.evaluate(s => { const m = e => { const q = e.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, f = m(document.querySelector('.rich')), d = [...document.querySelectorAll('.rort')].map(e => { const q = m(e); return [Math.hypot(q[0] - f[0], q[1] - f[1]), +e.dataset.nr]; }).sort((a, b) => a[0] - b[0]); return { jetzt: (document.querySelector('.rort.jetzt') || { dataset: {} }).dataset.nr, nah: d.slice(0, 2).map(x => x[1]).includes(s) }; }, soll);
  check(r.jetzt === String(soll) && r.nah, `${name}: nach Station ${nr} weiter zu ${soll} (offen: ${r.jetzt})`); await c.close();
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
  let b;
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(URL)).ok) break; } catch (_) {} await new Promise(r => setTimeout(r, 100)); }
    b = await chromium.launch();
    await Promise.all([form(b, 'hochkant', 390, 660), form(b, 'klein', 360, 560), form(b, 'quer', 844, 340)]); await lauf(b);
    const zehn = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], ohne7 = zehn.filter(n => n !== 7);
    await Promise.all([weiterlaufen(b, '9 und 10 schon geschafft', 1366, 820, ohne7, 7, 11), weiterlaufen(b, 'dasselbe am Handy', 390, 700, ohne7, 7, 11), weiterlaufen(b, 'alte Station noch mal', 1366, 820, zehn, 8, 11), weiterlaufen(b, 'der Reihe nach', 1366, 820, [1, 2, 3, 4], 5, 6)]);
  } catch (e) { console.error(e); fehler++; } finally { if (b) await b.close(); srv.kill(); }
  console.log(fehler ? `${fehler} Fehler` : 'alles ok'); process.exit(fehler ? 1 : 0);
})();
