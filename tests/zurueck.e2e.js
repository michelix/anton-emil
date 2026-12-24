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
/* Echte Fingertipps am Handy: offene Fenster, Doppeltipps, Neuladen, Comic und Abenteuer */
async function finger(b) {
  const c = await b.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true }), n = 'finger', errs = []; let p;
  const neu = async (szenen = [0, 4]) => {
    if (p) await p.close(); p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(String(e)));
    await p.goto(BASE + 'kalender.html'); await p.goto(BASE + 'geheimnis.html#offen');
    await p.evaluate(s => localStorage.setItem('spiele:reise:anton', s), JSON.stringify({ ...JSON.parse(STAND), szenen }));
    await p.goto(BASE + 'spiele.html', { referer: BASE + 'geheimnis.html' }); await p.tap('[data-player=anton]');
  };
  const wo = () => p.evaluate(() => location.pathname.split('/').pop() + ':' + ['home', 'reise', 'play', 'rdlg', 'pause', 'abenteuer'].filter(i => { const e = document.getElementById(i); return e && !e.hidden; }).join('+') + (document.querySelector('#comic[open]') ? 'comic' : ''));
  // tippt wie ein Finger auf die Stelle, egal was darüber liegt
  const tipp = async (sel, mal = 1) => { const r = await p.locator(sel).boundingBox(); for (let i = 0; i < mal; i++) { await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); if (mal > 1) await p.waitForTimeout(110); } await p.waitForTimeout(600); };
  const ist = async (soll, was) => { const w = await wo(); check(w === soll, `${n}: ${was} (${w})`); };
  const taste = async () => { await p.goBack(); await p.waitForTimeout(500); };
  await neu([]); await p.tap('#reiseLos'); await p.waitForTimeout(300); await ist('spiele.html:reise+rdlg', 'Geschichte ist offen'); await tipp('#rzurueck'); await ist('spiele.html:home', 'Knopf geht auch bei offener Geschichte');
  for (const g of ['iglu', 'rubbel', 'schneeball']) {
    await neu(); await p.tap(`[data-game=${g}]`); await p.waitForTimeout(200); await p.tap('#go'); await p.waitForTimeout(g === 'schneeball' ? 3000 : 700);
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await ist('spiele.html:play+pause', `${g}: Pause`); await tipp('#back'); await ist('spiele.html:home', `${g}: Knopf geht auch in der Pause`);
  }
  await neu(); await p.tap('[data-game=memory]'); await p.waitForTimeout(300); await tipp('#back', 2); await ist('spiele.html:home', 'Doppeltipp im Spiel geht nur eine Ansicht zurück');
  await p.tap('#reiseLos'); await p.waitForTimeout(300); await p.tap('[data-nr="1"]'); await p.tap('#rbox .btn'); await p.waitForTimeout(500); await tipp('#back', 2); await ist('spiele.html:reise', 'Doppeltipp in der Station führt zur Karte');
  // Station geschafft und gleich über den Knopf zurück: Die nächste Station muss offen sein
  await p.tap('[data-nr="5"]'); await p.tap('#rbox .btn'); await p.waitForTimeout(400); await p.evaluate(() => Spielecke.station.fertig(true, { fehler: 0, zeit: 20, paare: 6, zuege: 8, sek: 30 })); await p.waitForTimeout(300);
  await tipp("#back"); await p.waitForSelector(`.rort.jetzt[data-nr="6"]`, { timeout: 8000 }).catch(() => {}); check(await p.locator('.rort.jetzt').getAttribute('data-nr') === '6', `${n}: nach geschaffter Station ist die nächste offen`);
  await neu(); await p.tap('[data-game=memory]'); await p.waitForTimeout(300); await p.reload(); await p.waitForTimeout(700); await taste(); await ist('geheimnis.html:', 'neu geladen im Spiel: Zurück-Taste wirkt sofort');
  await neu(); await tipp('#home>.zurueck'); await ist('geheimnis.html:', 'Knopf führt zum Geheimnis'); await taste(); await ist('kalender.html:', 'danach springt die Zurück-Taste nicht wieder in die Spielecke');
  const berg = async () => { await neu(); await p.goto(BASE + 'kalender.html'); await p.goto(BASE + 'geheimnis.html#offen'); await p.waitForTimeout(400); };
  const los = async () => { await p.tap('#wege button >> nth=0'); await p.waitForTimeout(300); };
  await berg(); await los(); await ist('geheimnis.html:abenteuer', 'Abenteuer offen'); await tipp('#abZu', 2); await ist('geheimnis.html:', 'Zum Berg: Doppeltipp verlässt die Seite nicht');
  await los(); await taste(); await ist('geheimnis.html:', 'Abenteuer: Zurück-Taste'); await los(); await p.reload(); await p.waitForTimeout(600); await taste(); await ist('kalender.html:', 'Abenteuer neu geladen: Zurück-Taste wirkt sofort');
  for (const [weg, was] of [[() => tipp('#comicZu', 2), 'Knopf'], [taste, 'Zurück-Taste']]) { await berg(); await p.locator('#comicAuf').scrollIntoViewIfNeeded(); await p.tap('#comicAuf'); await p.waitForTimeout(300); await ist('geheimnis.html:comic', 'Comic offen'); await weg(); await ist('geheimnis.html:', `Comic: ${was} schließt ihn`); await taste(); await ist('kalender.html:', `Comic: ${was}, danach zurück`); }
  check(!errs.length, `${n}: keine Fehler ${errs.join(' | ')}`); await c.close();
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' }); let b;
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch (_) {} await new Promise(r => setTimeout(r, 100)); }
    b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const r = await Promise.allSettled([['handy', { width: 390, height: 844 }], ['klein', { width: 360, height: 640 }], ['computer', { width: 1280, height: 800 }]].map(([n, v]) => lauf(b, n, v)));
    r.push(...await Promise.allSettled([finger(b)]));
    r.forEach(x => { if (x.status === 'rejected') { console.error(String(x.reason)); fehler++; } });
  } catch (e) { console.error(e); fehler++; } finally { if (b) await b.close(); srv.kill(); }
  console.log(fehler ? `${fehler} Fehler` : 'alles ok'); process.exit(fehler ? 1 : 0);
})();
