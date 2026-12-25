/* Reise von Anfang bis Ende: node tests/reise.e2e.js [computer|handy] (eigener Server, Bilder nach $SHOTS, Standard /tmp) */
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8900 + Math.floor(Math.random() * 90), URL = `http://127.0.0.1:${PORT}/spiele.html`, SHOTS = process.env.SHOTS || '/tmp';
let fehler = 0; const check = (ok, n) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}`); if (!ok) fehler++; };
// Nach dem Sieg: alle Geschenke auf, Flocke hilft, Stern auf die Spitze (Einzelheiten in baum.e2e.js)
async function schmuecken(page, name, shot, quer) {
  await page.waitForSelector('#rfest:not([hidden]) .bpaket', { timeout: 20000 }); await page.waitForTimeout(1500); await shot('baum-dunkel'); check(await quer(), `${name}: Baum ohne Querscrollen`);
  for (let i = 0; i < 5; i++) await page.locator('.bpaket').nth(i).click();
  await page.click('.bhilf'); await page.waitForFunction(() => document.querySelectorAll('.bbaum .bteil').length === 11, null, { timeout: 15000 }); await page.waitForTimeout(300);
  await page.locator('.bpaket.gold').click(); await page.locator('.bhand').click({ force: true }); await page.waitForSelector('.bleinwand:not([hidden])', { timeout: 15000 }); await page.waitForTimeout(1300); await shot('leinwand');
}
// Geheimnis gelüftet: Station 12 noch einmal als neu gewonnen, dann den Film ansehen
async function film(page, name, shot, quer) {
  await page.evaluate(() => { localStorage.setItem('geheimnis:offen', '1'); const k = 'spiele:reise:anton', d = JSON.parse(localStorage.getItem(k)); delete d.st[12]; delete d.baum; localStorage.setItem(k, JSON.stringify(d)); });
  await page.reload(); await page.click('#reiseLos'); check(await page.locator('.rfestbaum').count() === 0, `${name}: Christbaum erst nach Station 12`);
  await page.locator('[data-nr="12"]').click(); await page.locator('#rbox .btn', { hasText: 'Los' }).click();
  await page.waitForFunction(() => window.Schnee3D && Schnee3D._state && Schnee3D._state.phase === 'winkel', null, { timeout: 30000 });
  await page.evaluate(() => { Schnee3D._hearts(3, 0); Schnee3D._tap(50); Schnee3D._tap(.1); });
  await page.waitForSelector('#rbox .rgesch', { timeout: 40000 }); await page.waitForTimeout(150);
  while (await page.locator('#rbox .btn', { hasText: 'Weiter' }).count()) { await page.locator('#rbox .btn', { hasText: 'Weiter' }).click(); await page.waitForTimeout(100); }
  await schmuecken(page, name, shot, quer);
  const v = () => page.evaluate(() => { const x = document.querySelector('#rvideo'); return { t: x.currentTime, d: x.duration, p: x.paused, w: x.videoWidth, f: x.error && x.error.message }; });
  await page.click('.bfilm', { force: true }); await page.waitForFunction(() => document.querySelector('#rvideo').currentTime > 1, null, { timeout: 20000 }).catch(() => {});
  const a = await v(); check(a.t > 1 && !a.p && a.w === 1280 && Math.abs(a.d - 124.6) < 1, `${name}: Film läuft ${JSON.stringify(a)}`);
  check(!(await page.evaluate(() => Musik.zustand.laeuft)), `${name}: Musik schweigt beim Film`); check(await quer(), `${name}: Film ohne Querscrollen`); await shot('film');
  await page.evaluate(() => document.querySelector('#rvideo').dispatchEvent(new Event('ended'))); check(await page.locator('#rfilmEnde').isVisible(), `${name}: Knöpfe am Filmende`); await shot('filmende');
  await page.click('#rfilmWeiter'); check(await page.locator('#rfilm').isHidden() && (await v()).p, `${name}: Film geschlossen`);
  check(/gefangen/.test(await page.locator('#rbox').innerText()), `${name}: Sterne und Punkte erst nach dem Film`);
  await page.waitForFunction(() => Musik.zustand.laeuft, null, { timeout: 4000 }); check(true, `${name}: Musik läuft wieder`);
  await page.locator('#rbox .btn', { hasText: 'Zur Karte' }).click(); await page.waitForTimeout(300); await shot('baumkino'); check(await page.locator('.rfestbaum.an').isVisible(), `${name}: der Baum steht auf der Karte`);
}
async function lauf(browser, name, opt) {
  const ctx = await browser.newContext(opt), page = await ctx.newPage(), errs = []; page.setDefaultTimeout(8000);
  page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  const shot = n => page.screenshot({ path: `${SHOTS}/reise-${name}-${n}.png` });
  const klick = t => page.locator('#rbox .btn', { hasText: t }).click();
  const quer = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  await page.goto(URL); await page.click('#reiseLos');
  check(await page.locator('#reise').isHidden(), `${name}: ohne Spieler keine Reise`);
  check(await page.locator('.tile.zu').count() === 4, `${name}: ohne Spieler sind die Spiele zu`);
  await page.evaluate(() => localStorage.setItem('spiele:memory-level:anton', 3));   // ein alter Rekord öffnet nichts
  await page.click('[data-player=anton]'); await shot('start');
  check(await page.locator('.tile.zu').count() === 4, `${name}: alle Spiele noch verschlossen`);
  await page.click('[data-game=iglu]');
  check(/Station 2/.test(await page.locator('#bubble').innerText()) && await page.locator('#play').isHidden(), `${name}: Flocke zeigt den Weg zur Reise`);
  await page.click('#reiseLos');
  check(await page.locator('#rbox').innerText().then(t => /Hähähä/.test(t)), `${name}: Geschichte beginnt`); await shot('szene');
  for (let i = 0; i < 3; i++) await klick('Weiter');
  check(await page.locator('.rort:not([disabled])').count() === 1, `${name}: nur Station 1 offen`);
  check(await quer(), `${name}: kein Querscrollen auf der Karte`); await page.waitForTimeout(300); await shot('karte');
  for (let nr = 1; nr <= 12; nr++) {
    await page.locator(`[data-nr="${nr}"]`).click(); if (nr === 1) await shot('station');
    await klick('Los');
    const spiel = ['memory', 'iglu', 'rubbel', 'schneeball'][(nr - 1) % 4];
    if (spiel === 'memory') {                      // Paare anhand der Bilder finden
      const srcs = await page.$$eval('.card img', a => a.map(i => i.getAttribute('src'))), seen = {};
      if (nr === 1) { await page.waitForTimeout(400); await shot('memory'); }
      const zu = () => page.waitForFunction(() => document.querySelector('.card') && !document.querySelector('.card.open:not(.done)'), null, { timeout: 15000 });
      await zu();
      if (nr === 5) {                              // absichtlich verlieren: danach hilft Flocke mit zwei Paaren
        for (let i = 0; i < 9 && !/Fast geschafft/.test(await page.locator('#rbox').innerText()); i++) {
          await page.evaluate(() => { const c = [...document.querySelectorAll('.card')], q = x => x.querySelector('img').getAttribute('src'), j = c.findIndex(x => q(x) !== q(c[0])); c[0].click(); c[j].click(); }); await page.waitForTimeout(1200);
        }
        await klick('Nochmal'); check(await page.locator('.card.done').count() === 4, `${name}: Flocke hat 2 Paare gefunden`); await page.waitForTimeout(400); await shot('hilfe'); await zu();
        srcs.splice(0, 99, ...await page.$$eval('.card', a => a.map((c, i) => (c.classList.contains('done') ? 'fertig' + i : c.querySelector('img').getAttribute('src')))));
      }
      for (let i = 0; i < srcs.length; i++) { if (srcs[i] in seen) { await page.$$eval('.card', (c, [a, b]) => { c[a].click(); c[b].click(); }, [seen[srcs[i]], i]); } else seen[srcs[i]] = i; }
    } else if (spiel === 'iglu') {
      await page.waitForFunction(() => IgluTest.state.phase === 'spiel', null, { timeout: 8000 });
      if (nr === 2) await shot('iglu');
      await page.evaluate(() => { const g = IgluTest.state.g; g.rings = g.goal - 1; g.grid[9] = Array(7).fill('eis'); IgluTest.land(); });
    } else if (spiel === 'rubbel') {
      await page.waitForFunction(() => RubbelSpiel._test.laeuft); await page.waitForTimeout(500); await shot('eis' + nr);
      check(await page.evaluate(() => RubbelSpiel._test.st.plan.bild) === { 3: 'stube', 7: 'wald', 11: 'gipfel' }[nr], `${name}: Eis-Station ${nr} mit eigenem Bild`);
      const kalt = () => page.evaluate(() => { RubbelSpiel._test.st.warm = .001; });
      if (nr === 3) {                              // auskühlen, Kakao, auskühlen: nur diese Station noch mal
        await kalt(); await page.click('.rb-karte .btn'); await kalt();
        await page.waitForFunction(() => /Fast geschafft/.test(document.querySelector('#rbox').innerText)); await klick('Nochmal'); await page.waitForFunction(() => RubbelSpiel._test.laeuft && RubbelSpiel._test.st.warm > 60);
      }
      await page.evaluate(() => { const T = RubbelSpiel._test; T.st.dinge.forEach(d => { d.weg = true; }); T.st.fertig = true; T.melde([{ typ: 'fertig' }]); });
    } else {
      await page.waitForFunction(() => window.Schnee3D && Schnee3D._state && Schnee3D._state.phase === 'winkel', null, { timeout: 30000 });
      if (nr === 4) await shot('duell');
      if (nr === 4) {                              // einmal verlieren: nur diese Station noch mal
        await page.evaluate(() => { Schnee3D._hearts(0, 3); Schnee3D._tap(50); Schnee3D._tap(.1); });
        await page.waitForFunction(() => /Fast geschafft/.test(document.querySelector('#rbox').innerText), null, { timeout: 30000 }); await shot('verloren');
        await klick('Nochmal'); await page.waitForFunction(() => Schnee3D._state && Schnee3D._state.phase === 'winkel' && Schnee3D._state.links === 3, null, { timeout: 30000 });
      }
      await page.evaluate(() => { Schnee3D._hearts(3, 0); Schnee3D._tap(50); Schnee3D._tap(.1); });
    }
    await page.waitForSelector('#rbox.rende', { timeout: 30000 });
    if (nr === 1) { await page.waitForTimeout(1200); await shot('zaehlt'); }
    await page.waitForSelector('#rbox .rgesch', { timeout: 15000 }); await page.waitForTimeout(150);
    if (nr === 1 || nr === 4) await shot('ende' + nr);
    const m = await page.evaluate(() => Musik.zustand);
    check(m.laeuft && m.stueck === spiel, `${name}: Station ${nr} geschafft, Musik ${m.stueck}`);
    await klick('Weiter');
    if (nr <= 4) { check(/freigeschaltet/.test(await page.locator('#rbox').innerText()), `${name}: Spiel ${nr} freigeschaltet`); if (nr === 1) { await page.waitForTimeout(300); await shot('frei'); } await klick('Weiter'); }
    if (nr % 4 === 0) { if (nr === 12) await shot('niesen'); const n = nr === 12 ? 3 : 2; for (let i = 0; i < n; i++) await klick('Weiter'); }
    if (nr < 12) await page.waitForSelector(`.rort.jetzt[data-nr="${nr + 1}"]`, { timeout: 8000 });
    if (nr === 5) await shot('karte6');
  }
  await schmuecken(page, name, shot, quer);
  check(await page.locator('.bfilm').count() === 0 && /Zahlenschloss/.test(await page.locator('.bleinwand').innerText()), `${name}: Film verrät das Geheimnis nicht vorab`);
  await page.locator('.bhilf', { hasText: 'Weiter' }).click(); await page.waitForTimeout(700); await shot('sieg');
  check(/gefangen/.test(await page.locator('#rbox').innerText()), `${name}: Grinch gefangen`);
  await klick('Zur Karte');
  check(await page.locator('#rgesch').innerText() === '12 von 12', `${name}: 12 Geschenke`); await shot('fertig');
  await page.evaluate(() => { const k = 'spiele:reise:anton', d = JSON.parse(localStorage.getItem(k)); d.st[1].p = 900; localStorage.setItem(k, JSON.stringify(d)); });
  await page.reload(); await page.click('#reiseLos');
  await film(page, name, shot, quer);
  check(await page.locator('.rort.da').count() === 12, `${name}: Spielstand bleibt nach dem Neuladen`);
  await page.locator('[data-nr="1"]').click(); await klick('Los');
  await page.waitForFunction(() => document.querySelector('.card') && !document.querySelector('.card.open:not(.done)'), null, { timeout: 15000 });
  await page.evaluate(() => { const c = [...document.querySelectorAll('.card')], s = {}; c.forEach((x, i) => { const k = x.querySelector('img').getAttribute('src'); if (k in s) { c[s[k]].click(); x.click(); } else s[k] = i; }); });
  await page.waitForSelector('#rbox .rneu', { timeout: 20000 }).catch(async e => { await shot('fehler'); throw e; }); await page.waitForTimeout(350); await shot('rekord'); check(true, `${name}: Rekord geschlagen`);
  await klick('Weiter'); await page.click('#rzurueck'); await page.click('[data-player=emil]');
  check(/beginnt/.test(await page.locator('#reiseStand').innerText()), `${name}: Emil hat seine eigene Reise`);
  check(await page.locator('.tile.zu').count() === 4, `${name}: bei Emil sind die Spiele noch zu`);
  await page.click('[data-player=anton]'); check(await page.locator('.tile.zu').count() === 0, `${name}: bei Anton sind alle offen`);
  await page.click('[data-game=memory]'); await page.click('#go');
  check(/Level/.test(await page.locator('#stat').innerText()) && (await page.evaluate(() => Musik.zustand.stueck)) === 'memory', `${name}: freies Spiel mit eigener Musik`);
  check(errs.length === 0, `${name}: keine Fehler ${errs.join(' | ')}`); await ctx.close();
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
  let b;
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(URL)).ok) break; } catch (_) {} await new Promise(r => setTimeout(r, 100)); }
    b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const alle = { computer: { viewport: { width: 1280, height: 800 } }, handy: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } };
    const r = await Promise.allSettled(Object.entries(alle).filter(([n]) => !process.argv[2] || n === process.argv[2]).map(([n, o]) => lauf(b, n, o)));
    r.forEach(x => { if (x.status === 'rejected') { console.error(x.reason); fehler++; } });
  } catch (e) { console.error(e); fehler++; } finally { if (b) await b.close(); srv.kill(); }
  console.log(fehler ? `${fehler} Fehler` : 'alles ok'); process.exit(fehler ? 1 : 0);
})();
