/* Iglu-Kalender im Browser: node tests/kalender.e2e.js (eigener Server, Bilder nach $SHOTS, Standard /tmp) */
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8600 + Math.floor(Math.random() * 90), BASE = `http://127.0.0.1:${PORT}/`, SHOTS = process.env.SHOTS || '/tmp';
let fehler = 0; const check = (ok, n) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}`); if (!ok) fehler++; };
async function lauf(b, name, opt) {
  const ctx = await b.newContext({ timezoneId: 'Europe/Berlin', ...opt }), p = await ctx.newPage(), errs = [];
  await p.addInitScript(() => { const A = window.Audio; window.Audio = function (s) { return (window.__bgm = new A(s)); }; });
  const laeuft = n => p.waitForFunction(n => window.__bgm && !window.__bgm.paused && window.__bgm.src.includes(n), n, { timeout: 5000 }).then(() => true, () => false); p.setDefaultTimeout(8000);
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  const shot = (n, full) => p.screenshot({ path: `${SHOTS}/kalender-${name}-${n}.png`, fullPage: !!full }), text = s => p.locator(s).innerText();
  const am = async d => { await p.clock.setFixedTime(new Date(d + 'T18:00:00+01:00')); await p.goto(BASE + 'kalender.html'); }, stein = () => p.locator('.stein.da').count();
  await am('2026-12-22'); check(/Geduld/.test(await text('#karte')) && await p.locator('.tag.zu').count() === 53, `${name}: vor Heiligabend ist alles zu`); await shot('vorher');
  await p.click('[data-i="0"]'); check(/2 Tagen/.test(await text('#blase')), `${name}: Flocke vertröstet`);
  check(await laeuft('teddy-bear'), `${name}: Musik läuft nach dem ersten Tippen`);
  await p.click('#musik'); check(await p.evaluate(() => window.__bgm.paused), `${name}: Musik aus`); await p.reload(); check(await p.locator('#musik').getAttribute('aria-pressed') === 'false', `${name}: „aus“ bleibt gemerkt`); await p.click('#musik'); check(await laeuft('teddy-bear'), `${name}: Musik wieder an`);
  await am('2026-12-24'); check(await p.locator('.karte .wer img').count() === 2, `${name}: Heiligabend für beide`);
  await p.click('.karte .btn'); check(await stein() === 1 && /Nummer 1/.test(await text('#blase')), `${name}: erster Stein sitzt`);
  await am('2027-01-14'); check(await stein() === 1 && await p.locator('.tag.offen').count() === 21, `${name}: Stand bleibt, verpasste Tage sind offen`);
  await p.locator('.wahl button', { hasText: 'Fisch' }).click(); check(await p.locator('.karte .btn').count() === 0, `${name}: falsche Antwort, kein Stein`);
  await p.locator('.wahl button', { hasText: 'Käse' }).click(); await shot('quiz', true); await p.click('.karte .btn'); check(await stein() === 2, `${name}: richtige Antwort, Stein`);
  await p.click('[data-i="4"]'); await p.click('.karte .btn'); check(/Pfütze/.test(await text('#karte')), `${name}: Witz löst sich auf`); await p.click('.karte .btn'); check(await stein() === 3, `${name}: verpasster Tag nachgeholt`);
  await p.click('[data-i="22"]'); check(await stein() === 3 && /morgen/.test(await text('#blase')), `${name}: morgen bleibt zu`);
  await p.evaluate(() => localStorage.setItem('kalender:iglu', JSON.stringify([...Array(22).keys()]))); await am('2027-01-15'); await shot('mitte', true); await shot('mitte-oben');
  check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: kein Querscrollen`);
  await am('2027-02-14'); await p.click('.karte .btn'); check(await stein() === 52 && await p.locator('.szene.fertig').count() === 1, `${name}: am Ziel leuchtet das fertige Iglu`); check(await laeuft('dreamy-flashback'), `${name}: Finale mit eigener Musik`); 
  await p.waitForTimeout(2200); await shot('finale-1'); await p.waitForTimeout(2100); await shot('finale-2'); await p.waitForFunction(() => /Heute Nacht/.test(document.querySelector('#blase').textContent)); await p.waitForTimeout(1800); await shot('finale-3');
  check(await p.locator('.innen').isVisible() && await p.locator('.innen img').evaluate(i => i.naturalWidth === 700), `${name}: Kamera landet im Iglu`);
  await p.click('#wechsel'); await p.waitForTimeout(1200); check(!(await p.locator('.innen').isVisible()), `${name}: von außen ansehen`); await shot('finale-aussen'); await p.click('#wechsel'); await p.waitForTimeout(1200); check(await p.locator('.innen').isVisible(), `${name}: und wieder hinein`);
  await am('2027-02-20'); check(await p.locator('.szene.fertig').count() === 1 && await p.locator('.tag.da').count() === 53, `${name}: danach bleibt alles offen`);
  await p.goto(BASE + 'kalender.html?vorschau'); await p.fill('#probeRegler', '40'); await p.click('#probeFuellen'); check(await stein() === 40 && await p.evaluate(() => JSON.parse(localStorage.getItem('kalender:iglu')).length) === 53, `${name}: Vorschau lässt den echten Stand in Ruhe`);
  await p.goto(BASE + 'geheimnis.html'); check(await p.locator('a[href="kalender.html"]').count() === 1, `${name}: Knopf auf der Geheimnis-Seite`);
  for (const [d, n] of [['2026-12-24', 0], ['2027-01-05', 12], ['2027-02-14', 53]]) {
    const q = await ctx.newPage(); await q.clock.setFixedTime(new Date(d + 'T10:00:00')); await q.addInitScript(n => localStorage.setItem('kalender:iglu', JSON.stringify(Array.from({ length: n }, (_, i) => i))), n); await q.goto(BASE + 'geheimnis.html#offen');
    check(n === 53 ? await q.locator('#baustelle img').count() === 1 : await q.locator('#baustelle .stein.da').count() === n && await q.locator('#baustelle .naechster').count() === 1, `${name}: Baustelle am ${d} zeigt den Stand aus dem Kalender`);
    if (n === 12) { await q.locator('.when').scrollIntoViewIfNeeded(); await q.waitForTimeout(400); await q.locator('.when').screenshot({ path: `${SHOTS}/kalender-${name}-baustelle.png` }); } await q.close();
  }
  await p.goto(BASE + 'geheimnis.html#offen'); await p.reload(); await p.waitForTimeout(900); await p.locator('.when').scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await p.locator('.when').screenshot({ path: `${SHOTS}/kalender-${name}-knopf.png` });
  check(!errs.length, `${name}: keine Fehler ${errs.join(' | ')}`); await ctx.close();
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' }); let b;
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch (_) {} await new Promise(r => setTimeout(r, 100)); }
    b = await chromium.launch();
    const r = await Promise.allSettled([lauf(b, 'computer', { viewport: { width: 1280, height: 800 } }), lauf(b, 'handy', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })]);
    r.forEach(x => { if (x.status === 'rejected') { console.error(String(x.reason)); fehler++; } });
  } catch (e) { console.error(e); fehler++; } finally { if (b) await b.close(); srv.kill(); }
  console.log(fehler ? `${fehler} Fehler` : 'alles ok'); process.exit(fehler ? 1 : 0);
})();
