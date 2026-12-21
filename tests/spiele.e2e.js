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

const st = page => page.evaluate(() => Schnee3D._state);
async function until(page, fn, arg, ms = 8000) {
  try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (_) { return false; }
}

async function schnee3d(page, viewport, label) {
  const L = `${label} 3D`;
  await page.click('button[data-game="schneeball"]');
  await page.click('#go');
  check(await until(page, () => window.Schnee3D && Schnee3D._state), `${L}: startet`);
  check(await page.locator('#schnee3d canvas').count() === 1 && await page.locator('#schneeball').isHidden(), `${L}: ein WebGL-Canvas, kein 2D-Raster`);
  check(await page.evaluate(() => { const c = document.querySelector('#schnee3d canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }), `${L}: Canvas ist WebGL`);
  check(await page.evaluate(() => Schnee3D._loops) === 1, `${L}: genau eine Render-Schleife`);
  await sleep(300);
  const first = await st(page);   // noch im „Bereit?“-Moment: nur Welt und Kind, gut vergleichbar
  check(first.models && first.tris > 0, `${L}: Blender-Figuren im Spiel (${first.tris} Dreiecke)`);
  // HUD: Punkte und Gesicht
  const face = page.locator('#schnee3d [data-s3d=face]');
  check(await face.isVisible() && /anton-gesicht\.jpg$/.test(await face.getAttribute('src')) && await face.evaluate(i => i.complete && i.naturalWidth > 0), `${L}: Gesicht im HUD`);
  check(await page.locator('#schnee3d [data-s3d=score]').innerText() === '0', `${L}: Punkte 0`);
  check(/Welle 1 von 3/.test(await page.locator('#schnee3d [data-s3d=wave]').innerText()), `${L}: Wellenanzeige`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-3d-intro.png` });

  // Tippen wirft einen Ball; schnelles Mehrfach-Tippen: höchstens 3 eigene Bälle
  await page.evaluate(() => Schnee3D._skip(0));
  await until(page, () => Schnee3D._state.phase === 'play');
  const box = await page.locator('#schnee3d canvas').boundingBox();
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.45);
  check((await st(page)).ownBalls === 1, `${L}: Tippen wirft einen Ball`);
  for (let i = 0; i < 6; i++) await page.mouse.click(box.x + box.width * (0.3 + i * 0.08), box.y + box.height * 0.4);
  const s1 = await st(page);
  check(s1.ownBalls <= 3 && s1.ownBalls >= 2, `${L}: höchstens 3 Bälle gleichzeitig (${s1.ownBalls})`);
  // goldener Schneeball: immer nur einer gleichzeitig in der Luft
  await until(page, () => Schnee3D._state.ownBalls === 0, null, 4000);
  await page.evaluate(() => Schnee3D._setGolden());
  for (let i = 0; i < 3; i++) await page.mouse.click(box.x + box.width * (0.35 + i * 0.1), box.y + box.height * 0.4);
  const sg = await st(page);
  check(sg.ownBalls >= 2 && sg.goldenBalls === 1, `${L}: nur ein goldener Ball gleichzeitig (${sg.goldenBalls} von ${sg.ownBalls})`);
  // auf einen Grinch zielen, bis er getroffen ist
  let scored = false;
  for (let i = 0; i < 30 && !scored; i++) {
    const t = (await page.evaluate(() => Schnee3D._targets())).find(x => x.kind === 'grinch' || x.kind === 'sled');
    if (t) await page.mouse.click(t.x, t.y);
    await sleep(350);
    scored = (await st(page)).score > 0;
  }
  check(scored, `${L}: Grinch getroffen, Punkte steigen`);
  await sleep(100);
  // in einem Rutsch lesen, sonst kann ein Ball dazwischen treffen; HUD wird pro Frame nachgeführt
  check(await until(page, () => document.querySelector('#schnee3d [data-s3d=score]').textContent === String(Schnee3D._state.score), null, 2000), `${L}: HUD zeigt Punkte`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-3d-play.png` });

  // Grinch wirft zurück: Schnee auf dem Schirm
  await page.evaluate(() => Schnee3D._enemyThrow());
  check((await st(page)).enemyBalls >= 1, `${L}: Grinch-Ball fliegt`);
  check(await until(page, () => document.querySelector('#schnee3d [data-s3d=snow]').classList.contains('on'), null, 4000), `${L}: getroffen → Schnee auf dem Schirm`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-3d-schnee.png` });

  // Stumm-Knopf
  await page.click('#schnee3d [data-s3d=mute]');
  check(await page.getAttribute('#schnee3d [data-s3d=mute]', 'aria-pressed') === 'true' && await page.evaluate(() => localStorage.getItem('spiele:stumm')) === '1', `${L}: Stumm-Knopf`);
  await page.click('#schnee3d [data-s3d=mute]');
  check(await page.evaluate(() => localStorage.getItem('spiele:stumm')) === '0', `${L}: Ton wieder an`);

  // Pause bei verstecktem Tab: alles steht
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const p1 = await page.evaluate(() => [Schnee3D._frames, Schnee3D._state.ms]);
  await sleep(600);
  const p2 = await page.evaluate(() => [Schnee3D._frames, Schnee3D._state.ms, Schnee3D._loops, Schnee3D._state.audio]);
  check(await page.locator('#pause').isVisible(), `${L}: Pause sichtbar`);
  check(p1[0] === p2[0] && p1[1] === p2[1] && p2[2] === 0, `${L}: Pause friert Bild und Zeit ein`);
  check(p2[3] !== 'running', `${L}: Ton pausiert (${p2[3]})`);
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await page.click('#resume');
  await sleep(400);
  const p3 = await page.evaluate(() => [Schnee3D._frames, Schnee3D._state.ms, Schnee3D._loops]);
  check(p3[0] > p2[0] && p3[1] > p2[1] && p3[1] - p2[1] < 1000 && p3[2] === 1, `${L}: weiter ohne Zeitsprung`);

  // Drehen: Canvas passt sich an
  await page.setViewportSize({ width: viewport.height, height: viewport.width });
  await sleep(500);
  const fit = () => page.evaluate(() => {
    const c = document.querySelector('#schnee3d canvas'), r = c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    const box = document.querySelector('#schnee3d').getBoundingClientRect();
    return r.width > 0 && Math.abs(c.width - Math.round(r.width * d)) <= 1 && Math.abs(c.height - Math.round(r.height * d)) <= 1 && r.width <= box.width && r.bottom <= window.innerHeight + 1;
  });
  check(await fit(), `${L}: Canvas passt nach dem Drehen`);
  await page.setViewportSize(viewport);
  await sleep(500);
  check(await fit(), `${L}: Canvas passt nach dem Zurückdrehen`);

  // Zurück zum Menü: Schleife steht, Renderer weg
  const disposed = await page.evaluate(() => Schnee3D._disposed);
  await page.click('#back');
  const f1 = await page.evaluate(() => Schnee3D._frames);
  await sleep(400);
  const gone = await page.evaluate(() => ({ frames: Schnee3D._frames, loops: Schnee3D._loops, disposed: Schnee3D._disposed, state: Schnee3D._state, canvases: document.querySelectorAll('#schnee3d canvas').length }));
  check(gone.frames === f1 && gone.loops === 0, `${L}: nach Zurück keine Animation mehr`);
  check(gone.disposed === disposed + 1 && gone.state === null && gone.canvases === 0, `${L}: Renderer freigegeben`);

  // Neustart doppelt nichts; Ende → Flockes Lob und Rekord
  await page.click('button[data-game="schneeball"]');
  await page.click('#go');
  await until(page, () => Schnee3D._state);
  check(await page.locator('#schnee3d canvas').count() === 1 && await page.evaluate(() => Schnee3D._loops) === 1, `${L}: Neustart: ein Canvas, eine Schleife`);
  await sleep(300);
  const st2 = await st(page);
  check(st2.models && st2.tris > 0 && Math.abs(st2.tris - first.tris) / first.tris < 0.1, `${L}: Neustart zeigt wieder die Blender-Figuren (${first.tris} / ${st2.tris} Dreiecke)`);
  await page.evaluate(() => Schnee3D._skip(44950));
  const endThrow = await page.evaluate(() => new Promise(res => {
    const f = () => { const s = Schnee3D._state; if (s && s.phase === 'over') { Schnee3D._enemyThrow(); res(Schnee3D._state.enemyBalls); return; } requestAnimationFrame(f); };
    f();
  }));
  check(endThrow === 0, `${L}: im „Geschafft!“-Moment wirft kein Grinch mehr`);
  check(await page.locator('#schnee3d [data-s3d=banner]').innerText() === 'Geschafft!', `${L}: „Geschafft!“ bleibt stehen`);
  check(await until(page, () => !document.querySelector('#end').hidden, null, 6000), `${L}: Ende zeigt Flockes Lob`);
  check(/Punkt/.test(await page.locator('#endScore').innerText()), `${L}: Punkte im Ende-Dialog`);
  check(await page.evaluate(() => Schnee3D._loops) === 0, `${L}: Schleife steht am Ende`);
  check(await page.evaluate(() => Core.getBest(Core.safeStore(window), 'schneeball', 'anton')) !== null, `${L}: Rekord gespeichert`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-3d-ende.png` });
  check(await page.evaluate(() => Schnee3D._state === null && Schnee3D._loops === 0), `${L}: Renderer hinter dem Ende-Dialog freigegeben`);
  check(await page.locator('#schnee3d canvas.s3d-still').count() === 1, `${L}: Standbild hinter dem Ende-Dialog`);
  await page.click('#again');
  await until(page, () => Schnee3D._state);
  check(await page.locator('#schnee3d canvas').count() === 1 && await page.evaluate(() => Schnee3D._loops) === 1, `${L}: Nochmal: ein Canvas, eine Schleife`);

  // Tab versteckt genau im „Geschafft!“-Moment: nach Weiter trotzdem Lob und Rekord
  await page.evaluate(() => localStorage.removeItem('spiele:schneeball:anton'));
  await page.evaluate(() => Schnee3D._skip(44950));
  const hid = await page.evaluate(() => new Promise(res => {
    const t0 = performance.now();
    const f = () => {
      const s = Schnee3D._state;
      if (s && s.phase === 'over') {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        document.dispatchEvent(new Event('visibilitychange'));
        res(true); return;
      }
      if (performance.now() - t0 > 6000) { res(false); return; }
      requestAnimationFrame(f);
    };
    f();
  }));
  check(hid, `${L}: Tab im Ende-Moment versteckt`);
  await sleep(1500);
  check(await page.locator('#pause').isVisible() && await page.locator('#end').isHidden(), `${L}: Ende wartet in der Pause`);
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await page.click('#resume');
  check(await until(page, () => !document.querySelector('#end').hidden, null, 4000), `${L}: nach Weiter kommt Flockes Lob`);
  check(await page.evaluate(() => Core.getBest(Core.safeStore(window), 'schneeball', 'anton')) !== null, `${L}: Rekord nach Pause im Ende gespeichert`);
  await page.click('#again');
  await until(page, () => Schnee3D._state);

  // Kontext verloren → 2D-Version übernimmt
  await page.evaluate(() => { const c = document.querySelector('#schnee3d canvas'); const g = c.getContext('webgl2') || c.getContext('webgl'); g.getExtension('WEBGL_lose_context').loseContext(); });
  check(await until(page, () => !document.querySelector('#schneeball').hidden && document.querySelectorAll('#schneeball .hole').length === 9, null, 4000), `${L}: Kontext verloren → 2D startet`);
  check(await page.locator('#schnee3d canvas').count() === 0 && await page.evaluate(() => Schnee3D._loops) === 0, `${L}: 3D nach Kontextverlust aufgeräumt`);
  await page.click('#back');
}

// 3D-Modul lädt langsam: Hinweis, Pause greift auch dann; kaputtes Modul → sofort 2D
async function slowModule(browser, viewport, label) {
  let page = await browser.newPage({ viewport });
  await page.route('**/spiele/schnee3d.js', async route => { await sleep(2500); await route.continue(); });
  await page.goto(URL, { waitUntil: 'commit' });   // Modul-Skripte halten „load“ auf
  await page.waitForFunction(() => document.readyState !== 'loading');   // ui.js ist gelaufen, 3D-Modul noch nicht
  await page.click('button[data-player="anton"]');
  await page.click('button[data-game="schneeball"]');
  await page.click('#go');
  await sleep(300);
  check(await page.locator('#schnee3d .s3d-wait').isVisible(), `${label}: „Gleich geht's los…“ während das 3D lädt`);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  check(await until(page, () => window.Schnee3D && Schnee3D._state, null, 8000), `${label}: 3D startet nach dem Laden`);
  await sleep(300);
  const s = await page.evaluate(() => ({ loops: Schnee3D._loops, paused: Schnee3D._state.paused }));
  check(s.loops === 0 && s.paused && await page.locator('#pause').isVisible(), `${label}: verspätetes 3D startet pausiert`);
  check(await page.locator('#schnee3d .s3d-wait').isHidden(), `${label}: Hinweis weg, wenn 3D da ist`);
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await page.click('#resume');
  check(await page.evaluate(() => Schnee3D._loops) === 1, `${label}: nach Weiter läuft es`);
  await page.close();

  page = await browser.newPage({ viewport });
  await page.route('**/spiele/schnee3d.js', route => route.fulfill({ contentType: 'text/javascript', body: "throw new Error('kaputt'); export {};" }));
  await page.goto(URL);
  await page.click('button[data-player="anton"]');
  await page.click('button[data-game="schneeball"]');
  const t0 = Date.now();
  await page.click('#go');
  check(await until(page, () => !document.querySelector('#schneeball').hidden, null, 3000) && Date.now() - t0 < 3000, `${label}: kaputtes 3D-Modul → sofort 2D`);
  check(await page.locator('#schnee3d').isHidden(), `${label}: 3D-Bühne bleibt weg`);
  await page.close();
}

// Ohne WebGL: die bisherige 2D-Schneeballschlacht
async function fallback(browser, viewport, label) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...a) { return /webgl/i.test(type) ? null : orig.call(this, type, ...a); };
  });
  await page.goto(URL);
  await page.click('button[data-player="emil"]');
  await page.click('button[data-game="schneeball"]');
  await page.click('#go');
  const holes = page.locator('#schneeball .hole');
  await holes.first().waitFor();
  check(await holes.count() === 9 && await page.locator('#schnee3d').isHidden(), `${label}: ohne WebGL startet 2D`);
  await page.waitForSelector('#schneeball .hole.up', { timeout: 4000 });
  await page.locator('#schneeball .hole.up').first().click();
  for (let i = 0; i < 9; i++) await holes.nth(i).click();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-schneeball.png` });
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
  check(errors.length === 0, `${label}: keine Konsolenfehler ${errors.join(' | ')}`);
  await page.close();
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

  // Schneeballschlacht in 3D
  await schnee3d(page, viewport, label);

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
    browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    await run(browser, { width: 390, height: 844 }, 'handy');
    await run(browser, { width: 1200, height: 900 }, 'desktop');
    await fallback(browser, { width: 390, height: 844 }, 'handy ohne WebGL');
    await slowModule(browser, { width: 390, height: 844 }, 'handy langsames Modul');
  } catch (e) {
    console.log('FAIL ' + (e && e.message || e)); failures++;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  console.log(failures ? `${failures} Fehler` : 'alles ok');
  process.exit(failures ? 1 : 0);
})();
