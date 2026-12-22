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
  await p.mouse.move(0, H * .3); await p.mouse.down();
  for (let r = 0; r < 9 && !(await p.locator('#eis.weg').count()); r++) { await p.mouse.move(r % 2 ? 0 : W, H * (.1 + r * .1), { steps: 8 }); if (r === 3) await shot('2-wischen'); }
  await p.mouse.up(); await p.waitForSelector('.hero.show'); await p.waitForTimeout(2600); await shot('3-offen');
  check(await offen() === '1' && !(await p.locator('#eis').isVisible()), `${name}: nach dem Wischen ist alles frei und gemerkt`);
  await p.mouse.wheel(0, 500); await p.waitForTimeout(400); check(opt.isMobile || await p.evaluate(() => scrollY > 100), `${name}: Seite lässt sich wieder scrollen`);
  await p.reload(); check(!(await p.locator('#start').isVisible()) && await titel() === 1, `${name}: zweites Mal ohne Startbildschirm`); await p.waitForTimeout(1500); await shot('4-wieder');
  await p.click('#btnSound'); check(await p.locator('#btnSound').getAttribute('aria-pressed') === 'true', `${name}: erster Tipp startet die Musik`);
  await p.click('#btnSound'); check(await p.locator('#btnSound').getAttribute('aria-pressed') === 'false', `${name}: zweiter Tipp schaltet sie aus`);
  await p.locator('#nochmal').click(); await p.waitForSelector('#start', { state: 'visible' }); check(!(await offen()), `${name}: noch einmal lüften geht`);
  await p.locator('#go').dispatchEvent('click'); const t = Date.now(); await p.waitForSelector('.hero.show', { timeout: 25000 }); check(true, `${name}: ohne Wischen öffnet Flocke nach ${Math.round((Date.now() - t) / 1000)} s`);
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
