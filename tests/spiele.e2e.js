/* Klick-Test für spiele.html: node tests/spiele.e2e.js (startet eigenen Server) */
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PORT = 8000 + Math.floor(Math.random() * 900);
const URL = `http://127.0.0.1:${PORT}/spiele.html`;
const SHOTS = process.env.SHOTS; // Ordner für Screenshots, z.B. /tmp

const sleep = ms => new Promise(r => setTimeout(r, ms));
let failures = 0;
function check(ok, name) { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`); if (!ok) failures++; }

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(URL); if (r.ok) return; } catch (_) {}
    await sleep(100);
  }
  throw new Error('Server startet nicht');
}

async function run(browser, viewport, label) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('requestfailed', r => errors.push('request failed: ' + r.url()));
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });

  await page.goto(URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForLoadState('load');
  check(await page.locator('h1').innerText() === 'Flockes Spielecke', `${label}: Überschrift`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-home.png`, fullPage: true });

  // Spieler wählen und gemerkt
  await page.click('button[data-player="anton"]');
  check(await page.getAttribute('button[data-player="anton"]', 'aria-pressed') === 'true', `${label}: Anton gewählt`);
  check(await page.evaluate(() => localStorage.getItem('spiele:spieler')) === 'anton', `${label}: Spieler gemerkt`);

  // Memory: Level 1 mit 4x4, dann mehr Karten, bis die Herzen weg sind
  await page.click('button[data-game="memory"]');
  await page.click('#go');
  const cards = page.locator('#memory .card');
  await cards.first().waitFor();
  check(await cards.count() === 16, `${label}: Level 1 hat 16 Memory-Karten`);
  const hearts = () => page.locator('#hearts i:not(.gone)').count();
  check(await page.locator('#level').innerText() === '1' && await hearts() === 5, `${label}: Level 1 mit 5 Herzen`);
  const srcs = () => page.$$eval('#memory .card img', imgs => imgs.map(i => i.getAttribute('src')));
  const cardsInView = () => page.$$eval('#memory .card', cs => cs.every(c => { const r = c.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; }));
  check(await cardsInView(), `${label}: alle 16 Karten ohne Scrollen sichtbar`);
  await cards.nth(0).click(); await cards.nth(0).click(); // Doppeltippen
  check(await page.locator('#memory .card.open').count() === 1, `${label}: Doppeltippen deckt nichts zu`);
  await page.waitForTimeout(50);
  // Paare über die Bildquellen lösen, Level für Level
  for (const [n, size] of [[1, 20], [2, 24], [3, 30], [4, 36]]) {
    const s = await srcs(); const done = new Set();
    for (let i = 0; i < s.length; i++) {
      if (done.has(i) || await cards.nth(i).evaluate(c => c.classList.contains('done'))) continue;
      const j = s.findIndex((x, k) => k !== i && x === s[i]);
      if (!(await cards.nth(i).evaluate(c => c.classList.contains('open')))) await cards.nth(i).click();
      await cards.nth(j).click(); done.add(i); done.add(j);
    }
    await page.waitForSelector('#levelup:not([hidden])');
    await page.waitForFunction(lvl => document.querySelector('#level') && document.querySelector('#level').textContent === String(lvl), n + 1, { timeout: 5000 });
    check(await cards.count() === size, `${label}: Level ${n + 1} hat ${size} Karten`);
  }
  check(await cardsInView(), `${label}: alle 36 Karten ohne Scrollen sichtbar`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-memory.png` });
  // zwei neue falsche Karten kosten nichts, eine schon gesehene schon
  const s5 = await srcs();
  const a = 0, b = s5.findIndex(x => x !== s5[0]), c = s5.findIndex((x, k) => k !== a && k !== b && x !== s5[a] && x !== s5[b] && s5.indexOf(x) === k);
  await cards.nth(a).click(); await cards.nth(b).click();
  await page.waitForTimeout(1150);
  check(await hearts() === 5, `${label}: neue Karten daneben kosten kein Herz`);
  await cards.nth(c).click(); await cards.nth(b).click();
  await page.waitForTimeout(1150);
  check(await hearts() === 4, `${label}: schon gesehene Karte kostet ein Herz`);
  for (let k = 0; k < 4; k++) { await cards.nth(c).click(); await cards.nth(b).click(); await page.waitForTimeout(1100); }
  await page.waitForSelector('#end:not([hidden])', { timeout: 3000 });
  check(/Level 5/.test(await page.locator('#endScore').innerText()), `${label}: Spielende nach dem letzten Herz zeigt Level 5`);
  await page.click('#toHome');
  check(/Rekord: Level 5/.test(await page.locator('button[data-game="memory"]').innerText()), `${label}: Memory-Rekord auf Kachel`);

  // Schneeball: Haufen antippen
  await page.click('button[data-game="schneeball"]');
  await page.click('#go');
  const holes = page.locator('#schneeball .hole');
  await holes.first().waitFor();
  check(await holes.count() === 9, `${label}: 9 Schneehaufen`);
  await page.waitForSelector('#schneeball .hole.up', { timeout: 4000 });
  await page.locator('#schneeball .hole.up').first().click();
  for (let i = 0; i < 9; i++) await holes.nth(i).click();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-schneeball.png` });

  // Pause bei verstecktem Tab
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const bar1 = await page.evaluate(() => document.querySelector('#timebar').style.transform);
  await sleep(600);
  const bar2 = await page.evaluate(() => document.querySelector('#timebar').style.transform);
  check(await page.locator('#pause').isVisible(), `${label}: Pause sichtbar`);
  check(bar1 === bar2, `${label}: Zeit steht in der Pause`);
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await page.click('#resume');
  await page.click('#back');

  // Iglu: Canvas vorhanden und passt sich an
  await page.click('button[data-game="iglu"]');
  await page.click('#go');
  const canvas = page.locator('#iglu canvas');
  await canvas.waitFor();
  check(await canvas.isVisible(), `${label}: Iglu-Canvas sichtbar`);
  await page.keyboard.down('ArrowLeft'); await sleep(300); await page.keyboard.up('ArrowLeft');
  const box = await canvas.boundingBox();
  await page.mouse.click(box.x + box.width * 0.8, box.y + box.height * 0.8);
  await sleep(700);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-iglu.png` });
  await page.setViewportSize({ width: viewport.height, height: viewport.width });
  await sleep(300);
  const box2 = await canvas.boundingBox();
  const inView = box2.width <= viewport.height && box2.width > 0 &&
    await page.evaluate(() => { const c = document.querySelector('#iglu canvas'); return c.width === Math.round(c.getBoundingClientRect().width * (window.devicePixelRatio || 1)); });
  check(inView, `${label}: Canvas skaliert beim Drehen`);
  await page.setViewportSize(viewport);
  await page.click('#back');

  // Rekord erscheint auf Kachel
  await page.evaluate(() => Core.saveScore(Core.safeStore(window), 'memory-level', 'anton', 7, 'high'));
  await page.reload();
  await page.waitForLoadState('load');
  check(/Level 7/.test(await page.locator('button[data-game="memory"]').innerText()), `${label}: Rekord auf Kachel`);
  check(await page.getAttribute('button[data-player="anton"]', 'aria-pressed') === 'true', `${label}: Spieler nach Neuladen gemerkt`);

  // Geheimnis-Seite verlinkt die Spielecke
  await page.goto(`http://127.0.0.1:${PORT}/geheimnis.html`);
  check(await page.locator('a[href="spiele.html"]').count() === 1, `${label}: Knopf auf geheimnis.html`);

  check(errors.length === 0, `${label}: keine Konsolenfehler ${errors.join(' | ')}`);
  await page.close();
}

(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  let browser;
  try {
    await waitForServer();
    browser = await chromium.launch();
    await run(browser, { width: 390, height: 844 }, 'handy');
    await run(browser, { width: 1200, height: 900 }, 'desktop');
  } catch (e) {
    console.log('FAIL ' + (e && e.message || e)); failures++;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  console.log(failures ? `${failures} Fehler` : 'alles ok');
  process.exit(failures ? 1 : 0);
})();
