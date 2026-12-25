/* Christbaum am Ende der Reise: node tests/baum.e2e.js (eigener Server, Bilder nach $SHOTS, Standard /tmp) */
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8800 + Math.floor(Math.random() * 90), URL = `http://127.0.0.1:${PORT}/spiele.html`, SHOTS = process.env.SHOTS || '/tmp';
let fehler = 0; const check = (ok, n) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}`); if (!ok) fehler++; };
async function lauf(browser, name, opt) {
  const ctx = await browser.newContext(opt), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(8000);
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const shot = n => p.screenshot({ path: `${SHOTS}/baum-${name}-${n}.png` }), text = () => p.locator('.btext').innerText(), stand = () => p.evaluate(() => JSON.parse(localStorage.getItem('spiele:reise:anton')).baum);
  const gross = () => p.evaluate(() => [...document.querySelectorAll('.bpaket:not(:disabled)')].every(e => { const r = e.getBoundingClientRect(); return r.width >= 44 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }));
  await p.goto(URL); await p.evaluate(() => { const st = {}; for (let i = 1; i <= 12; i++) st[i] = { s: 2, p: 800 }; localStorage.setItem('spiele:reise:anton', JSON.stringify({ v: 2, st, szenen: [0, 4, 8, 12] })); localStorage.setItem('spiele:spieler', 'anton'); localStorage.setItem('geheimnis:offen', '1'); });
  await p.reload(); await p.click('#reiseLos'); check(/Schmück/.test(await p.locator('.rfestbaum').innerText()), `${name}: alte fertige Reise bekommt den Baum auch`);
  await p.locator('.rfestbaum').click(); await p.waitForTimeout(1600); check(await gross(), `${name}: 12 Geschenke groß genug und im Bild`);
  await p.locator('.bpaket.gold').click(); check(/zum Schluss/.test(await text()), `${name}: das goldene Geschenk wartet`);
  // antippen, dann auf den Baum tippen
  const b = await p.locator('.bbaum').boundingBox(), hin = (x, y) => [b.x + b.width * x, b.y + b.height * y];
  await p.locator('.bpaket').nth(0).click(); await p.waitForTimeout(600); await p.mouse.click(...hin(.4, .64)); await p.waitForTimeout(500);
  let s = await stand(); check(s.da[0] && Math.hypot(s.da[0][0] - 40, s.da[0][1] - 60) < 3, `${name}: Schmuck hängt, wo getippt wurde ${JSON.stringify(s.da[0])}`);
  // ziehen, und neben dem Baum loslassen
  const zieh = async (von, x, y) => { const r = await von.boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.mouse.move(...hin(x, y), { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500); };
  await p.locator('.bpaket').nth(1).click(); await p.waitForTimeout(600); await zieh(p.locator('.bhand'), .55, .45); s = await stand(); check(s.da[1] && Math.abs(s.da[1][0] - 55) < 6, `${name}: ziehen geht auch ${JSON.stringify(s.da[1])}`);
  await zieh(p.locator('.bbaum .bteil').first(), -.05, .1); s = await stand(); check(s.da[0][0] > 25 && s.da[0][1] < 35 && s.da[0][1] >= 15, `${name}: daneben losgelassen rutscht es an den Baum ${JSON.stringify(s.da[0])}`);
  // mittendrin zur Karte und wieder zurück
  await p.locator('.bpaket').nth(2).click(); await p.keyboard.press('Escape'); check(await p.locator('#rfest').isHidden() && (await stand()).da.filter(Boolean).length === 3, `${name}: Escape schließt, nichts geht verloren`);
  await p.locator('.rfestbaum').click(); await p.waitForTimeout(1300); check(await p.locator('.bpaket:not(:disabled)').count() === 9 && await p.locator('.bbaum .bteil').count() === 3, `${name}: es geht dort weiter`);
  // nur mit der Tastatur
  await p.locator('.bpaket').nth(3).focus(); await p.keyboard.press('Enter'); await p.locator('.bzweige').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(200); check(!!(await stand()).da[3], `${name}: Tastatur hängt auf`);
  for (let i = 4; i < 11; i++) await p.locator('.bpaket').nth(i).click();     // schnelles Tippen
  await p.locator('.bzweige').click({ position: { x: b.width / 2, y: b.height / 2 }, force: true }); await p.waitForTimeout(500);
  s = await stand(); const eng = s.da.some((o, i) => s.da.some((q, j) => j > i && Math.hypot(o[0] - q[0], (o[1] - q[1]) / .69) < 8)); check(s.da.every(Boolean) && !eng, `${name}: alle elf hängen, keines verdeckt ein anderes`); await shot('voll');
  await p.locator('.bpaket.gold').click(); await p.locator('.bhand').click({ force: true }); await p.waitForSelector('.bfilm', { timeout: 12000 }); check((await stand()).fertig, `${name}: Stern sitzt, Leinwand ist da`); await p.waitForTimeout(1300); await shot('leinwand');
  await p.goBack(); await p.waitForTimeout(500); check(await p.locator('#rfest').isHidden() && await p.locator('#reise').isVisible(), `${name}: Zurück-Taste führt zur Karte`); await p.locator('#rbox .btn').click();
  // zweites Mal: ungesehen gleich zum Stern, danach drei Kugeln, dann eine
  for (const n of [0, 3, 1, 1]) {
    await p.locator('.rfestbaum').click(); await p.waitForTimeout(700); check(await p.locator('.bbeute').count() === n, `${name}: der Grinch hat ${n} stibitzt`); if (n === 3) await shot('dieb');
    for (let i = 0; i < n; i++) await p.locator('.bbeute').first().click({ force: true });
    await p.waitForTimeout(300); await p.locator('button.bstern').click({ force: true }); await p.waitForSelector('.bfilm', { timeout: 12000 }); await p.waitForTimeout(1000);
    await p.locator('.bfilm').click({ force: true }); await p.waitForFunction(() => rvideo.currentTime > .3, null, { timeout: 15000 }); await p.keyboard.press('Escape'); check(await p.locator('#rfilm').isHidden() && await p.locator('#rfest').isVisible(), `${name}: nach dem Film wieder beim Baum`);
    if (n === 1 && (await stand()).gesehen === 4) break; await p.locator('.bzu').click();
  }
  await p.locator('.bhilf', { hasText: 'neu' }).click(); await p.waitForTimeout(1300); check(await p.locator('.bpaket:not(:disabled)').count() === 12, `${name}: neu schmücken`); await p.locator('.bzu').click();
  // Geschichtenbuch: alle erlebten Szenen der Reihe nach, danach wieder zu
  const buch = p.locator('.rbuch'); check(await buch.evaluate(e => { const r = e.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }), `${name}: Geschichtenbuch groß genug`);
  await buch.click({ force: true }); await p.waitForSelector('#rbox.rszene, #rbox .rwer'); let seiten = 0; while (await p.locator('#rbox .btn', { hasText: 'Weiter' }).isVisible() && seiten < 30) { seiten++; await p.locator('#rbox .btn', { hasText: 'Weiter' }).click(); await p.waitForTimeout(60); }
  check(seiten > 5 && await p.locator('.rbuch.auf').count() === 0, `${name}: Geschichte läuft ganz durch (${seiten} Bilder), Buch wieder zu`);
  // Nach dem Sieg treibt der Grinch wieder Unsinn auf der Karte und lässt sich abschießen
  const gr = () => p.evaluate(() => { const g = document.querySelector('.rgr'); return { da: !g.hidden, ort: g.style.cssText, text: g.querySelector('.rgrsagt').textContent }; }), orte = new Set();
  let g = await gr(); check(g.da, `${name}: Grinch ist auch auf der fertigen Karte`); await shot('grinch');
  for (let i = 0; i < 6; i++) { orte.add(g.ort); await p.locator('.rgrkopf').click(); await p.waitForFunction(o => { const e = document.querySelector('.rgr'); return !e.hidden && e.style.cssText !== o; }, g.ort); await p.waitForTimeout(700); g = await gr(); }
  check(orte.size >= 2, `${name}: nach jedem Treffer woanders (${orte.size} Verstecke)`);
  check(await p.locator('.rfestbaum.an').count() === 1 && await p.locator('.rfestbaum .bteil').count() === 12, `${name}: abgebrochenes Neuschmücken lässt den Baum ganz`);
  await p.evaluate(() => localStorage.removeItem('geheimnis:offen')); await p.locator('.rfestbaum').click(); await p.waitForTimeout(600); check(await p.locator('.bfilm').count() === 0 && /Zahlenschloss/.test(await p.locator('.bleinwand').innerText()), `${name}: ohne Geheimnis kein Film`);
  check(errs.length === 0, `${name}: keine Fehler ${errs.join(' | ')}`); await ctx.close();
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' }); let b;
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(URL)).ok) break; } catch (_) {} await new Promise(r => setTimeout(r, 100)); }
    b = await chromium.launch();
    for (const [n, o] of Object.entries({ computer: { viewport: { width: 1280, height: 800 } }, handy: { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }, ruhig: { viewport: { width: 844, height: 390 }, reducedMotion: 'reduce' } }).filter(([n]) => !process.argv[2] || n === process.argv[2])) await lauf(b, n, o).catch(e => { console.error(n, e.message); fehler++; });
  } finally { if (b) await b.close(); srv.kill(); }
  console.log(fehler ? `${fehler} Fehler` : 'alles ok'); process.exit(fehler ? 1 : 0);
})();
