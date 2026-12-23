/* Finale und Punkte im freien Spiel: node tests/finale.e2e.js (eigener Server, Bilder nach $SHOTS, Standard /tmp) */
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8700 + Math.floor(Math.random() * 90), URL = `http://127.0.0.1:${PORT}/spiele.html`, SHOTS = process.env.SHOTS || '/tmp';
let fehler = 0; const check = (ok, n) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}`); if (!ok) fehler++; };
const SPIELE = {
  async iglu(p, shot) {
    for (let r = 1; r <= 5; r++) {
      await p.waitForFunction(n => IgluTest.state && IgluTest.state.g.round === n && IgluTest.state.phase === 'spiel', r, { timeout: 15000 });
      await p.evaluate(() => { const g = IgluTest.state.g; g.rings = g.goal - 1; g.grid[9] = Array(7).fill('eis'); IgluTest.land(); });
    }
    await p.waitForFunction(() => IgluTest.state.finale && IgluTest.state.finale.an >= 3, null, { timeout: 15000 }); await shot('mitte');
    await p.waitForFunction(() => IgluTest.state.finale.an === 5 && IgluTest.state.finale.t > 3.9, null, { timeout: 15000 }); await shot('fertig');
  },
  async schneeball(p, shot) {
    await p.waitForFunction(() => window.Schnee3D && Schnee3D._state && Schnee3D._state.phase === 'winkel', null, { timeout: 30000 });
    await p.evaluate(() => Schnee3D._round(5));
    await p.waitForFunction(() => Schnee3D._state.phase === 'winkel', null, { timeout: 30000 });
    await p.evaluate(() => { Schnee3D._hearts(3, 0); Schnee3D._tap(50); Schnee3D._tap(.1); });
    await p.waitForFunction(() => [...document.querySelectorAll('.s3d-pop')].some(e => e.textContent === '+100'), null, { timeout: 30000 }); await shot('mitte');
  },
  async memory(p, shot) {
    const zu = () => p.waitForFunction(() => document.querySelector('.card') && !document.querySelector('.card.open:not(.done)'), null, { timeout: 15000 }); await zu();
    await p.evaluate(() => { const c = [...document.querySelectorAll('.card')], s = {}; c.forEach((x, i) => { const k = x.querySelector('img').getAttribute('src'); if (k in s) { c[s[k]].click(); x.click(); } else s[k] = i; }); });
    await p.waitForSelector('.packen'); await p.waitForTimeout(850); await shot('mitte');
    await p.waitForFunction(() => /24|20/.test(String(document.querySelectorAll('.card').length)), null, { timeout: 15000 }); await zu();   // Level 2
    // absichtlich verlieren: dieselben falschen Karten immer wieder
    for (let i = 0; i < 8 && !(await p.locator('#rbox.rende').count()); i++) {
      await p.evaluate(() => { const c = [...document.querySelectorAll('.card')], q = x => x.querySelector('img').getAttribute('src'), j = c.findIndex(x => q(x) !== q(c[0])); c[0].click(); c[j].click(); });
      await p.waitForTimeout(1200);
    }
  }
};
async function lauf(b, name, spiel, opt) {
  const ctx = await b.newContext(opt), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(10000);
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const shot = n => p.screenshot({ path: `${SHOTS}/finale-${spiel}-${name}-${n}.png` });
  await p.goto(URL);
  await p.evaluate(() => localStorage.setItem('spiele:reise:anton', '{"v":2,"st":{"1":{"s":1,"p":1},"2":{"s":1,"p":1},"3":{"s":1,"p":1},"4":{"s":1,"p":1}},"szenen":[0,3]}'));   // Spiele offen
  await p.click('[data-player=anton]');
  await p.evaluate(s => localStorage.setItem(`spiele:${s}-punkte:anton`, 500), spiel);
  await p.click(`[data-game=${spiel}]`);
  await p.waitForFunction(s => s !== 'schneeball' || !document.querySelector('#goVersus').hidden, spiel, { timeout: 20000 });
  await p.click('#go');
  if (spiel !== 'schneeball') {                    // Titel darf nicht unter der Herzanzeige liegen
    await p.waitForSelector('#stat:not(:empty)');
    check(await p.evaluate(() => { const t = document.querySelector('#title'), r = document.createRange(); r.selectNodeContents(t); return r.getBoundingClientRect().right <= document.querySelector('#stat').getBoundingClientRect().left + 1; }), `${spiel} ${name}: Titel frei`);
  }
  await SPIELE[spiel](p, shot);
  await p.waitForSelector('#rbox .rneu', { timeout: 40000 }); await p.waitForTimeout(300); await shot('ende');
  await p.locator('#rbox .btn', { hasText: 'Andere Spiele' }).click();
  const rec = await p.locator(`[data-game=${spiel}] .rec`).innerText();
  check(/Punkte/.test(rec) && !/ 500 /.test(rec), `${spiel} ${name}: ${rec}`);
  check(!errs.length, `${spiel} ${name}: keine Fehler ${errs.join(' | ')}`); await ctx.close();
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' }); let b;
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(URL)).ok) break; } catch (_) {} await new Promise(r => setTimeout(r, 100)); }
    b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const alle = { computer: { viewport: { width: 1200, height: 800 } }, handy: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } };
    const r = await Promise.allSettled(Object.keys(SPIELE).flatMap(s => Object.entries(alle).map(([n, o]) => lauf(b, n, s, o))));
    r.forEach(x => { if (x.status === 'rejected') { console.error(String(x.reason)); fehler++; } });
  } catch (e) { console.error(e); fehler++; } finally { if (b) await b.close(); srv.kill(); }
  console.log(fehler ? `${fehler} Fehler` : 'alles ok'); process.exit(fehler ? 1 : 0);
})();
