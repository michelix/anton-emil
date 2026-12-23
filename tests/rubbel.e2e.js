/* Klick-Test für Eis-Detektive: node tests/rubbel.e2e.js [handy|computer] (SHOTS=Ordner speichert Bilder) */
const { chromium } = require('playwright'), { spawn } = require('child_process'), path = require('path');
const PORT = 8900 + Math.floor(Math.random() * 90), URL = `http://127.0.0.1:${PORT}/spiele.html`, SHOTS = process.env.SHOTS;
let fehler = 0; const check = (ok, n) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}`); if (!ok) fehler++; };
async function lauf(browser, name, opt, touch) {
  const c = await browser.newContext(opt), p = await c.newPage(), errs = []; p.setDefaultTimeout(15000);
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('response', r => r.status() >= 400 && errs.push(r.status() + r.url()));
  const shot = n => SHOTS && p.screenshot({ path: `${SHOTS}/rubbel-${name}-${n}.png` });
  const T = f => p.evaluate(`(()=>{const T=RubbelSpiel._test,st=T.st;return ${f}})()`);
  const cdp = touch ? await c.newCDPSession(p) : null;
  // Wischt mit echten Berührungen (Handy) oder der Maus durch Punkte im Spielfeld
  async function wisch(pts, schritte = 6) {
    const b = await p.locator('#rubbel canvas').boundingBox(), [W, H] = await T('T.feld'), s = pts.map(([x, y]) => [b.x + Math.max(3, Math.min(W - 3, x)) * b.width / W, b.y + Math.max(3, Math.min(H - 3, y)) * b.height / H]);
    const t = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] });
    if (touch) await t('touchStart', s[0]); else { await p.mouse.move(...s[0]); await p.mouse.down(); }
    for (let i = 1; i < s.length; i++) for (let k = 1; k <= schritte; k++) { const q = [0, 1].map(j => s[i - 1][j] + (s[i][j] - s[i - 1][j]) * k / schritte); if (touch) await t('touchMove', q); else await p.mouse.move(...q); }
    if (touch) await t('touchEnd'); else await p.mouse.up();
  }
  const bahnen = d => { const r = d.r * .8, a = []; for (let y = -r, i = 0; y <= r; y += 45, i++) a.push([d.x + (i % 2 ? r : -r), d.y + y], [d.x + (i % 2 ? -r : r), d.y + y]); return a; };
  const passt = () => p.evaluate(() => { const r = document.querySelector('#rubbel canvas').getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth; });
  await p.goto(URL); await p.click('[data-game=rubbel]'); check(await p.locator('#play').isHidden(), `${name}: fragt zuerst, wer spielt`);
  await p.evaluate(() => { localStorage.setItem('spiele:rubbel-punkte:emil', 150); });
  await p.click('[data-player=anton]'); await shot('start');
  check(await p.locator('[data-game=rubbel]').evaluate(e => e.classList.contains('zu')) && /Station 3/.test(await p.locator('[data-game=rubbel] .rec').innerText()), `${name}: öffnet erst nach Station 3`);
  await p.evaluate(() => localStorage.setItem('spiele:reise:anton', '{"v":2,"st":{"1":{"s":1,"p":1},"2":{"s":1,"p":1},"3":{"s":1,"p":1}},"szenen":[0]}')); await p.click('[data-player=anton]');
  await p.click('[data-game=rubbel]'); check(/Emil hat 150 Punkte/.test(await p.locator('#introText').innerText()), `${name}: Rekord des Bruders`); await shot('intro');
  await p.click('#go'); await p.waitForFunction(() => RubbelSpiel._test.laeuft); check(await passt(), `${name}: Feld passt auf den Bildschirm`);
  check((await p.evaluate(() => Musik.zustand.stueck)) === 'rubbel', `${name}: eigene Musik`);
  // Spur aufdecken, dann alle Geschenke
  const sp0 = await T('st.dinge[0].spur.map(q=>[q.x,q.y])'); await wisch(sp0.reverse()); check(await T('st.dinge[0].spur.every(q=>q.da)') && await T('T.sp.stern') >= 20, `${name}: Sternenspur gibt Punkte`); await p.waitForTimeout(150); await shot('spur');
  await wisch(bahnen(await T('({x:st.dinge[0].x,y:st.dinge[0].y,r:68})'))); check(await T('st.dinge[0].weg'), `${name}: Geschenk gefunden`);
  await p.waitForTimeout(120); await shot('fund');
  await wisch(bahnen(await T('({x:st.dinge[1].x,y:st.dinge[1].y,r:68})'))); check(await T('st.dinge[1].weg') && await T('st.kombo') === 2 && await T('st.heiss') > 0, `${name}: Kombo und Feuerhand`); await wisch([[300, 300], [380, 420]]); await p.waitForTimeout(100); await shot('feuer');
  await wisch(bahnen(await T('({x:st.dinge[2].x,y:st.dinge[2].y,r:68})')));
  await p.waitForSelector('#rubbel .rb-karte .btn'); await p.waitForTimeout(1300); await shot('geschafft');
  check(/Runde 1 geschafft/.test(await p.locator('.rb-karte').innerText()) && /Grüne Pfoten/.test(await p.locator('.rb-karte').innerText()), `${name}: Karte erklärt den Grinch`);
  await p.waitForTimeout(1500); check(await p.locator('.rb-karte .btn').isVisible(), `${name}: Karte bleibt stehen`);
  check(await p.evaluate(() => +localStorage.getItem('spiele:rubbel-punkte:anton')) > 500, `${name}: Punkte schon gesichert`);
  await p.click('.rb-karte .btn');
  // Grinch wecken und kitzeln; vorher einmal pusten lassen
  const g = await T('(({x,y,r})=>({x,y,r}))(st.dinge.find(d=>d.art==="grinch"))'); await wisch(bahnen(g), 3); await p.waitForTimeout(100); await shot('grinch');
  if (!(await T('st.dinge.find(d=>d.art==="grinch").weg'))) for (let i = 0; i < 8; i++) await wisch([[g.x - 80, g.y], [g.x + 80, g.y], [g.x - 80, g.y + 20]], 2);
  check(await T('st.dinge.find(d=>d.art==="grinch").weg'), `${name}: Grinch weggekitzelt`);
  await p.evaluate(() => { const T = RubbelSpiel._test; T.sp.punkte += T.st.punkte; T.runde(2); const d = T.st.dinge.find(x => x.art === 'grinch'); d.wach = .05; T.st.frei.fill(1); }); await p.waitForTimeout(700); await shot('gepustet');
  check(await T('st.frei.some(z=>!z)') && await T('st.warm') < 95, `${name}: Grinch friert zu`);
  // Pause hält alles an
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); const w = await T('st.warm'); await p.waitForTimeout(400);
  check(await T('st.warm') === w && await p.locator('#pause').isVisible(), `${name}: Pause`); await p.evaluate(() => { delete document.hidden; }); await p.click('#resume');
  // Jagd
  await p.evaluate(() => { const T = RubbelSpiel._test; T.sp.punkte += T.st.punkte; T.runde(3); }); await p.waitForTimeout(1900); await shot('jagd');
  for (let i = 0; i < 60 && !(await T('st.dinge[0].weg')); i++) { await p.evaluate(() => { RubbelSpiel._test.st.warm = 90; }); const d = await T('({x:st.dinge[0].x,y:st.dinge[0].y})'); await wisch([[d.x - 80, d.y], [d.x + 80, d.y], [d.x - 80, d.y + 10], [d.x + 80, d.y]], 2); if (i === 2) await shot('jagd2'); }
  check(await T('st.dinge[0].weg'), `${name}: Grinch gefangen`); await p.waitForSelector('.rb-karte .btn'); await p.waitForTimeout(1300); await shot('gefangen'); await p.click('.rb-karte .btn');
  // Kakao, dann Ende
  await p.evaluate(() => { RubbelSpiel._test.st.warm = .01; }); await p.waitForSelector('.rb-karte .btn'); check(/Kakao/.test(await p.locator('.rb-karte').innerText()), `${name}: Kakao rettet einmal`); await shot('kakao'); await p.click('.rb-karte .btn');
  check(await T('st.warm') > 40, `${name}: danach warm`); await p.setViewportSize({ width: opt.viewport.height, height: opt.viewport.width }); await p.waitForTimeout(300); check(await passt(), `${name}: passt nach dem Drehen`); await shot('gedreht'); await p.setViewportSize(opt.viewport);
  await p.evaluate(() => { RubbelSpiel._test.st.warm = .01; }); await p.waitForSelector('#rbox .rinfo > *', { timeout: 30000 }); await p.waitForTimeout(400); await shot('ende');
  const t = await p.locator('#rbox').innerText(); check(/Dein Rang/.test(t) && /Mehr als Emil/.test(t), `${name}: Ende mit Rang und Bruder`);
  const [z, s] = await p.evaluate(() => [+document.querySelector('.rzahl').textContent, +localStorage.getItem('spiele:rubbel-punkte:anton')]); check(z === s, `${name}: Summe ${z} = Rekord ${s}`);
  await p.locator('#rbox .btn', { hasText: 'Andere Spiele' }).click(); check(/Rekord: [\d.]+ Punkte/.test(await p.locator('[data-game=rubbel] .rec').innerText()), `${name}: Rekord auf der Kachel`);
  check(!errs.length, `${name}: keine Fehler ${errs.join(' | ')}`); await c.close();
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' }); let b;
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(URL)).ok) break; } catch (_) {} await new Promise(r => setTimeout(r, 100)); }
    b = await chromium.launch();
    const teil = process.argv[2];
    if (teil !== 'computer') await lauf(b, 'handy', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, true);
    if (teil !== 'handy') await lauf(b, 'computer', { viewport: { width: 1280, height: 800 } }, false);
  } catch (e) { check(false, String(e.stack || e)); }
  if (b) await b.close(); srv.kill(); console.log(fehler ? `${fehler} Fehler` : 'alles ok'); process.exit(fehler ? 1 : 0);
})();
