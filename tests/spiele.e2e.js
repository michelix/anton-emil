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

  // Memory: 12 Karten
  await page.click('button[data-game="memory"]');
  await page.click('#go');
  const cards = page.locator('#memory .card');
  await cards.first().waitFor();
  check(await cards.count() === 12, `${label}: 12 Memory-Karten`);
  let visible = 0; for (let i = 0; i < 12; i++) if (await cards.nth(i).isVisible()) visible++;
  check(visible === 12, `${label}: alle Karten sichtbar`);
  await cards.nth(0).click(); await cards.nth(0).click(); // Doppeltippen
  check(await page.locator('#moves').innerText() === '0', `${label}: Doppeltippen zählt keinen Zug`);
  await cards.nth(1).click();
  check(await page.locator('#moves').innerText() === '1', `${label}: ein Zug nach zwei Karten`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-memory.png` });
  await page.click('#back');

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
  await page.evaluate(() => Core.saveScore(Core.safeStore(window), 'memory', 'anton', 9, 'low'));
  await page.reload();
  await page.waitForLoadState('load');
  check(/9 Züge/.test(await page.locator('button[data-game="memory"]').innerText()), `${label}: Rekord auf Kachel`);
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
