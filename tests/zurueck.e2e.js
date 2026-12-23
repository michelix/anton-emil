/* Zurück-Wege: node tests/zurueck.e2e.js (Knopf oben links und Zurück im Browser/Handy) */
const { chromium } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 8800 + Math.floor(Math.random() * 90), BASE = `http://127.0.0.1:${PORT}/`;
let fehler = 0; const check = (ok, n) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}`); if (!ok) fehler++; };
const STAND = JSON.stringify({ v: 2, st: Object.fromEntries([1, 2, 3, 4].map(n => [n, { s: 1, p: 1 }])), szenen: [0, 4] });
async function lauf(b, name, viewport) {
  const p = await b.newPage({ viewport }), errs = []; p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(String(e)));
  const wo = () => p.evaluate(() => ['home', 'reise', 'play'].filter(i => !document.getElementById(i).hidden).join());
  const zurueck = async () => { await p.goBack(); await p.waitForTimeout(150); };
  // groß genug, oben links, nichts liegt darüber, kein Querscrollen
  const gut = sel => p.evaluate(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(), o = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.height >= 44 && r.width >= 80 && r.top >= 0 && r.top < 30 && r.left < innerWidth * .2 && e.contains(o) && document.documentElement.scrollWidth <= innerWidth; }, sel);
  await p.goto(BASE + 'geheimnis.html#offen'); await p.goto(BASE + 'spiele.html');
  await p.evaluate(s => localStorage.setItem('spiele:reise:anton', s), STAND); await p.click('[data-player=anton]');
  check(await gut('#home>.zurueck'), `${name}: Knopf in der Spielecke`); await p.evaluate(() => scrollTo(0, 400)); await p.waitForTimeout(100); check(await gut('#home>.zurueck'), `${name}: bleibt beim Rollen stehen`);
  await p.click('#reiseLos'); await p.waitForTimeout(150); check(await gut('#rzurueck'), `${name}: Knopf auf der Karte`);
  await p.click('[data-nr="3"]'); await zurueck(); check(await wo() === 'home' && await p.locator('#rdlg').isHidden(), `${name}: Zurück schließt auch das Fenster der Station`);
  await p.click('#reiseLos'); await p.click('[data-nr="3"]'); await p.click('#rbox .btn'); check(await wo() === 'play' && /Karte/.test(await p.locator('#back').innerText()) && await gut('#back'), `${name}: Station nennt die Karte als Ziel`);
  await zurueck(); check(await wo() === 'reise', `${name}: Browser-Zurück: Station zur Karte`); await zurueck(); check(await wo() === 'home', `${name}: Browser-Zurück: Karte zur Spielecke`);
  for (const g of ['memory', 'iglu', 'rubbel', 'schneeball']) {
    await p.click(`[data-game=${g}]`); await p.waitForTimeout(100); await p.click('#go'); await p.waitForTimeout(g === 'schneeball' ? 1500 : 500);
    check(await gut('#back') && await p.evaluate(() => { const r = [...document.querySelectorAll('#play .bar > *')].filter(e => e.offsetWidth && getComputedStyle(e).fontSize !== '0px').map(e => e.getBoundingClientRect()); return r.every((a, i) => !i || a.left >= r[i - 1].right - 1) && r[r.length - 1].right <= innerWidth; }), `${name}: ${g}: Leiste ohne Überlappung`);
    if (g === 'iglu') await p.click('#back'); else await zurueck();
    await p.waitForTimeout(100); check(await wo() === 'home', `${name}: ${g}: zurück zur Spielecke`);
  }
  await zurueck(); check(/geheimnis\.html#offen/.test(p.url()), `${name}: danach verlässt Zurück die Spielecke`);
  await p.goto(BASE + 'spiele.html'); await p.click('#home>.zurueck'); await p.waitForURL(/geheimnis\.html#offen/); check(true, `${name}: Knopf führt zum Geheimnis`);
  await p.goto(BASE + 'kalender.html'); check(await gut('.zurueck'), `${name}: Knopf im Kalender`); await p.evaluate(() => scrollTo(0, 500)); check(await gut('.zurueck'), `${name}: Kalender: bleibt stehen`);
  check(!errs.length, `${name}: keine Fehler ${errs.join(' | ')}`); await p.close();
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' }); let b;
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch (_) {} await new Promise(r => setTimeout(r, 100)); }
    b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const r = await Promise.allSettled([['handy', { width: 390, height: 844 }], ['klein', { width: 360, height: 640 }], ['computer', { width: 1280, height: 800 }]].map(([n, v]) => lauf(b, n, v)));
    r.forEach(x => { if (x.status === 'rejected') { console.error(String(x.reason)); fehler++; } });
  } catch (e) { console.error(e); fehler++; } finally { if (b) await b.close(); srv.kill(); }
  console.log(fehler ? `${fehler} Fehler` : 'alles ok'); process.exit(fehler ? 1 : 0);
})();
