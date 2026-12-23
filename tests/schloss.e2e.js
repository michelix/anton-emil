/* Zahlenschloss: Eingabe über die Tasten, Schloss springt auf, Geschenk öffnen. node tests/schloss.e2e.js (eigener Server, Bilder nach $SHOTS, Standard /tmp) */
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8800 + Math.floor(Math.random() * 90), BASE = `http://127.0.0.1:${PORT}/`, SHOTS = process.env.SHOTS || '/tmp';
let fehler = 0; const check = (ok, n) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}`); if (!ok) fehler++; };
/* Der Code steht absichtlich nirgends im Klartext: aus den Prüfsummen der Seite suchen */
const code = p => p.evaluate(() => [260614552, 257634587].map(z => { for (let i = 0; i < 1e5; i++) { const s = String(i).padStart(5, '0'); if ([...s].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0) + 11) >>> 0, 7) === z) return s; } }).join(''));
async function lauf(b, name, W, H, handy, reducedMotion) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: handy, isMobile: handy, deviceScaleFactor: handy ? 2 : 1, reducedMotion }), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(20000);
  p.on('pageerror', e => errs.push(String(e))); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  const shot = n => p.screenshot({ path: `${SHOTS}/schloss-${name}-${n}.png` }), hat = k => p.evaluate(k => document.getElementById('gift').classList.contains(k), k);
  const tip = async s => { const q = await p.locator(s).boundingBox(), x = q.x + q.width / 2, y = q.y + q.height * .17; handy ? await p.touchscreen.tap(x, y) : await p.mouse.click(x, y); };
  const taste = z => p.locator('#tasten button', { hasText: z }).evaluate(e => e.click()), absenden = () => p.locator('.open-btn').evaluate(e => e.click());
  await p.goto(BASE); await p.evaluate(() => localStorage.setItem('geheimnis:offen', '1')); /* schon einmal gelüftet */ await p.waitForTimeout(500); await shot('0-start');
  check(await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), k = r('#go'), t = r('.psst p'), f = r('.zeigt'), ueber = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; return k.top >= 0 && k.bottom <= innerHeight && k.right <= innerWidth && f.height > 60 && !ueber(k, t) && !ueber(k, f) && !ueber(f, t); }), `${name}: Start passt auf den Bildschirm, nichts verdeckt sich`);
  await p.locator('#go').dispatchEvent('click'); await p.waitForTimeout(1100);
  /* Flockes Geschichte bleibt stehen, bis man tippt */
  const text = () => p.locator('#szeneText').innerText(), sichtbar = () => p.evaluate(() => ['#szeneText', '#weiter', '#szeneBild'].every(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && r.height > 40; }) && document.querySelector('#weiter').offsetHeight < 62);
  const eins = await text(); await p.waitForTimeout(5500); check(/^Hallo Anton/.test(eins) && await text() === eins, `${name}: Flockes Text wartet auf den Tipp`);
  let alle = await sichtbar(); await shot('0a-flocke'); await p.click('#weiter'); await p.waitForTimeout(500); alle = alle && await sichtbar(); await shot('0b-grinch'); await p.click('#davor'); check(await text() === eins, `${name}: Zurück geht auch`); await p.waitForTimeout(400);
  for (let i = 0; i < 3; i++) { await p.mouse.click(W / 2, 20); await p.waitForTimeout(500); alle = alle && await sichtbar(); } await shot('0c-los'); check(alle && await p.locator('#weiter').innerText() === 'Los geht’s!', `${name}: vier Seiten, alles passt, Tippen irgendwo blättert weiter`);
  await p.click('#weiter'); await p.waitForTimeout(500); check(!(await p.locator('#erzaehlt').isVisible()) && /Schloss/.test(await p.locator('#bubble').innerText()), `${name}: danach sagt Flocke, was zu tun ist`);
  await shot('1-zu'); check(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth), `${name}: alles auf einer Seite, nichts zu scrollen`);
  const da = () => p.locator('#lupe.da').count(), passt = () => p.evaluate(() => [...document.querySelectorAll('.platte, .tasten button, .cell input, #tip')].every(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1 && r.height > 20; }));
  check(!(await da()), `${name}: Schloss ist erst klein`); await tip('#tipp'); await p.waitForTimeout(1000); check(await da() === 1 && !(await hat('offen')) && await passt(), `${name}: Antippen holt das Schloss heran, alles passt auf den Bildschirm`);
  await p.click('#zuklein'); await p.locator('.platte').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {}); check(!(await da()) && !(await p.locator('.platte').isVisible()), `${name}: Kreuz macht es wieder klein`); await tip('#tipp'); await p.waitForTimeout(900);
  for (const z of '0000000000') await taste(z); await absenden(); check(!(await hat('auf')) && await p.locator('.row.bad').count() === 2 && await da() === 1 && /^Hmm/.test(await p.locator('#tip').innerText()) && await passt(), `${name}: falscher Code, Schloss bleibt groß und sagt es`);
  for (let i = 0; i < 10; i++) await taste('Löschen'); check(await p.evaluate(() => [...document.querySelectorAll('.cell input')].every(i => !i.value)), `${name}: Löschen löscht alles`);
  for (const z of '123') await taste(z); await p.waitForTimeout(3000); await shot('2-eingabe'); for (let i = 0; i < 4; i++) await taste('Löschen');
  for (const z of await code(p)) await taste(z); await absenden();
  await p.waitForFunction(() => document.getElementById('gift').classList.contains('auf')); check(!(await da()), `${name}: nach dem richtigen Code wird das Schloss wieder klein`); await p.waitForTimeout(400); await shot('3-schloss-auf');
  await p.waitForFunction(() => document.getElementById('gift').classList.contains('bereit')); check(!(await hat('offen')), `${name}: Geschenk wartet auf den Tipp`); await p.waitForTimeout(1800); await shot('4-bereit');
  await tip('#tipp'); await p.waitForTimeout(900); check(await hat('offen'), `${name}: Tipp auf die Schleife öffnet`); await shot('5-offen');
  await p.waitForURL('**/geheimnis.html', { waitUntil: 'commit' }); await p.waitForSelector('#startTitle'); check(await p.locator('#startTitle').textContent() === 'Das Geschenk ist offen!', `${name}: weiter zum Geheimnis`); await p.waitForTimeout(500); await shot('6-offen');
  await p.locator('#go').dispatchEvent('click'); await p.waitForTimeout(1500); check(await p.locator('#eis').isVisible() && !(await p.locator('.hero.show').count()), `${name}: Eisfenster kommt auch, wenn es schon einmal frei war`);
  check(!errs.length, `${name}: keine Fehler ${errs.join(' | ')}`); await ctx.close();
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' }); await new Promise(r => setTimeout(r, 700));
  const b = await chromium.launch();
  try {
    await Promise.all([lauf(b, 'computer', 1440, 900, false), lauf(b, 'handy', 390, 844, true), lauf(b, 'klein', 320, 568, true)]);
    await Promise.all([lauf(b, 'quer', 844, 390, true), lauf(b, 'tablet', 820, 1180, true), lauf(b, 'ruhig', 390, 760, true, 'reduce')]);
  } catch (e) { check(false, String(e)); } finally { await b.close(); srv.kill(); }
  process.exit(fehler ? 1 : 0);
})();
