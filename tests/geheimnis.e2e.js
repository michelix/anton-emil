/* Geheimnis-Seite: Eisfenster und Merken. node tests/geheimnis.e2e.js (eigener Server, Bilder nach $SHOTS, Standard /tmp) */
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8700 + Math.floor(Math.random() * 90), BASE = `http://127.0.0.1:${PORT}/`, SHOTS = process.env.SHOTS || '/tmp';
let fehler = 0; const check = (ok, n) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}`); if (!ok) fehler++; };
async function lauf(b, name, opt) {
  const ctx = await b.newContext(opt), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(15000);
  p.on('pageerror', e => errs.push(String(e))); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  const shot = n => p.screenshot({ path: `${SHOTS}/geheimnis-${name}-${n}.png` }), { width: W, height: H } = opt.viewport;
  const offen = () => p.evaluate(() => localStorage.getItem('geheimnis:offen')), titel = () => p.locator('.hero.show').count();
  await p.goto(BASE + 'geheimnis.html'); check(await p.locator('#start').isVisible(), `${name}: erstes Mal mit Startbildschirm`);
  await p.locator('#go').dispatchEvent('click'); await p.waitForTimeout(2600); await shot('1-eis');
  check(await p.locator('#eis').isVisible() && !(await titel()) && !(await offen()), `${name}: Eisfenster verdeckt alles`);
  await p.mouse.move(1, H * .03); await p.mouse.down();
  for (let r = 0; r < 14 && !(await p.locator('#eis.weg').count()); r++) { const y = H * (.03 + r * .072); await p.mouse.move(r % 2 ? W - 1 : 1, y, { steps: 2 }); await p.mouse.move(r % 2 ? 1 : W - 1, y, { steps: 8 }); if (r === 8) { await shot('2-wischen'); check(!(await p.locator('#eis.weg').count()), `${name}: gut halb frei reicht noch nicht`); } }
  await p.mouse.up(); await p.waitForSelector('.hero.show'); await p.waitForTimeout(2600); await shot('3-offen');
  check(await offen() === '1' && !(await p.locator('#eis').isVisible()), `${name}: nach dem Wischen ist alles frei und gemerkt`);
  await p.mouse.wheel(0, 500); await p.waitForTimeout(400); check(opt.isMobile || await p.evaluate(() => scrollY > 100), `${name}: Seite lässt sich wieder scrollen`);
  await p.goto(BASE + 'kalender.html'); await p.goBack(); await p.waitForSelector('.hero.show'); check(!(await p.locator('#start').isVisible()), `${name}: Zurück im Browser zeigt die freie Seite`);
  await p.locator('#comicAuf').evaluate(a => a.click()); check(await p.locator('#comic img').isVisible(), `${name}: Comic öffnet sich auf der Seite`); await p.locator('#comic button').click(); check(!(await p.locator('#comic').isVisible()), `${name}: und geht wieder zu`);
  await p.goto(BASE); await p.goto(BASE + 'geheimnis.html'); check(await p.locator('#start').isVisible() && !(await titel()), `${name}: von der Startseite aus ist wieder alles zu`);
  await p.goto(BASE + 'kalender.html'); await p.locator('a[href="geheimnis.html#offen"]').evaluate(a => a.click()); await p.waitForSelector('.hero.show'); check(!(await p.locator('#start').isVisible()), `${name}: zurück vom Kalender ist die Seite frei`); await p.waitForTimeout(1500); await shot('4-wieder');
  const frei = () => p.locator('.panel.frei').count(), bilder = () => p.evaluate(() => [...document.querySelectorAll('.panel img')].every(i => i.complete && i.naturalWidth));
  await p.locator('.wait').scrollIntoViewIfNeeded(); check(await p.locator('.panel').count() === 5 && !(await frei()) && await p.locator('.panel.dran .schnee b').innerText() === '1', `${name}: Ablauf liegt unter Schnee, Bild 1 ist dran`);
  await p.locator('.schnee').first().dispatchEvent('click'); await p.locator('.schnee').first().waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {}); check(await frei() === 1 && !(await p.locator('.schnee').first().isVisible()) && await p.locator('.panel.dran .schnee b').innerText() === '2', `${name}: Antippen legt Bild 1 frei, dann ist Bild 2 dran`);
  for (const q of await p.locator('.panel').all()) { await q.scrollIntoViewIfNeeded(); await p.waitForTimeout(150); }
  await p.locator('.wait').screenshot({ path: `${SHOTS}/geheimnis-${name}-5-schnee.png` }); await p.locator('#allbtn').dispatchEvent('click'); await p.waitForTimeout(2200); check(await frei() === 5 && await bilder(), `${name}: Alle aufdecken zeigt alle fünf Bilder`);
  await p.locator('.wait').screenshot({ path: `${SHOTS}/geheimnis-${name}-6-ablauf.png` }); check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: nichts ragt seitlich heraus`); await p.reload();
  await p.click('#btnSound'); check(await p.locator('#btnSound').getAttribute('aria-pressed') === 'true', `${name}: erster Tipp startet die Musik`);
  await p.click('#btnSound'); check(await p.locator('#btnSound').getAttribute('aria-pressed') === 'false', `${name}: zweiter Tipp schaltet sie aus`);
  await p.locator('#nochmal').click(); await p.waitForSelector('#start', { state: 'visible' }); check(!(await titel()) && await offen() === '1', `${name}: noch einmal lüften geht, der Film bleibt frei`);
  await p.locator('#go').dispatchEvent('click'); await p.waitForTimeout(17000); check(await p.locator('#eis').isVisible() && !(await titel()) && /Wischt überall/.test(await p.locator('.bubble').innerText()), `${name}: ohne Wischen bleibt es zu, Flocke erinnert`);
  check(!errs.length, `${name}: keine Fehler ${errs.join(' | ')}`); await ctx.close();
}
/* Wie am echten Handy: Finger statt Maus, „Bewegung reduzieren“ an, Adressleiste fährt mittendrin ein */
async function finger(b, name, reducedMotion) {
  const W = 390, H = 760, ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, reducedMotion }), p = await ctx.newPage(); p.setDefaultTimeout(15000);
  const frei = () => p.evaluate(() => { const c = document.getElementById('eis'), a = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, t = 0; for (let i = 3; i < a.length; i += 400) { t++; if (a[i] < 60) n++; } return n / t; });
  await p.goto(BASE + 'geheimnis.html'); await p.locator('#go').dispatchEvent('click'); await p.waitForTimeout(1500);
  check(await p.locator('#eis').isVisible() && !(await p.locator('.hero.show').count()), `${name}: Eisfenster ist da`);
  const cdp = await ctx.newCDPSession(p), tipp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const zug = async y => { await tipp('touchStart', 10, y); for (let i = 1; i <= 10; i++) { await tipp('touchMove', 10 + i * 37, y); await p.waitForTimeout(20); } await tipp('touchEnd'); };
  const vor = await frei(); check(vor === 0, `${name}: anfangs ganz zugefroren`); await zug(H * .2); await p.waitForTimeout(100); const nach = await frei(); check(nach > vor + .04, `${name}: Finger wischt Eis weg (${vor.toFixed(2)} auf ${nach.toFixed(2)})`);
  await p.setViewportSize({ width: W, height: H + 56 }); await p.waitForTimeout(200); check(await frei() > nach - .02, `${name}: Adressleiste friert nichts wieder zu`);
  for (let r = 0; r < 15 && !(await p.locator('#eis.weg').count()); r++) await zug(H * (.03 + r * .072));
  await p.waitForSelector('.hero.show'); check(await p.evaluate(() => localStorage.getItem('geheimnis:offen')) === '1', `${name}: danach offen und gemerkt`); await ctx.close();
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' }); let b;
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch (_) {} await new Promise(r => setTimeout(r, 100)); }
    b = await chromium.launch();
    const r = await Promise.allSettled([lauf(b, 'computer', { viewport: { width: 1280, height: 800 } }), lauf(b, 'handy', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })]);
    r.push(...await Promise.allSettled([finger(b, 'finger', 'no-preference'), finger(b, 'finger, wenig Bewegung', 'reduce')]));
    r.forEach(x => { if (x.status === 'rejected') { console.error(String(x.reason)); fehler++; } });
  } catch (e) { console.error(e); fehler++; } finally { if (b) await b.close(); srv.kill(); }
  console.log(fehler ? `${fehler} Fehler` : 'alles ok'); process.exit(fehler ? 1 : 0);
})();
