/* Klick-Test für spiele.html: node tests/spiele.e2e.js (startet eigenen Server) */
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PORT = 8000 + Math.floor(Math.random() * 900);
const URL = `http://127.0.0.1:${PORT}/spiele.html`;
const SHOTS = process.env.SHOTS; // Ordner für Screenshots, z.B. /tmp

const sleep = ms => new Promise(r => setTimeout(r, ms));
let failures = 0, soundReqs = new Set();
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
  check((await st(page)).hint && await page.locator('#schnee3d [data-s3d=hint]').isVisible(), `${L}: Anleitung „Tippen = werfen · Wischen = ausweichen“ beim Start`);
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

  check(!(await st(page)).hint, `${L}: Anleitung nach 2 s wieder weg`);

  // Ausweichen: Wisch nach links bewegt das Kind und wirft keinen Ball
  await page.evaluate(() => Schnee3D._calm());   // ab hier werfen nur noch die Test-Würfe
  await until(page, () => Schnee3D._state.ownBalls === 0 && Schnee3D._state.enemyBalls === 0, null, 4000);
  const cx = box.x + box.width * 0.5, cy = box.y + box.height * 0.55;
  async function swipe(dx, dy) {
    await page.mouse.move(cx, cy); await page.mouse.down();
    for (let i = 1; i <= 3; i++) await page.mouse.move(cx + dx * i / 3, cy + dy * i / 3);
    await page.mouse.up();
  }
  const d0 = await st(page);
  await swipe(-120, 10);
  const d1 = await st(page);
  check(d1.spot === d0.spot - 1 && d1.ownBalls === 0, `${L}: Wisch nach links bewegt das Kind (${d0.spot} → ${d1.spot}) und wirft keinen Ball (${d1.ownBalls})`);
  check(await until(page, () => !Schnee3D._state.moving && Math.abs(Schnee3D._state.kidX - (-2.2)) < 0.01, null, 3000), `${L}: Kind kommt an der linken Stelle an`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-3d-links.png` });
  await swipe(-120, 0);
  check((await st(page)).spot === 0 && (await st(page)).ownBalls === 0, `${L}: am Rand bleibt das Kind stehen, kein Wurf`);
  // kleiner Wackler (< 40 px) zählt als Tippen und wirft
  await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 15, cy - 12); await page.mouse.move(cx + 22, cy - 18); await page.mouse.up();
  check((await st(page)).ownBalls === 1 && (await st(page)).spot === 0, `${L}: kleiner Wackler wirft`);
  // Pfeiltasten: rechts zurück zur Mitte
  await page.keyboard.press('ArrowRight');
  check(await until(page, () => Schnee3D._state.spot === 1 && !Schnee3D._state.moving, null, 3000), `${L}: Pfeil rechts wechselt die Stelle`);
  await until(page, () => Schnee3D._state.ownBalls === 0, null, 4000);

  // geduckt → Grinch-Ball trifft nicht; Landeschatten am Boden, verschwindet mit dem Ball
  await page.evaluate(() => Schnee3D._enemyThrow());
  check((await st(page)).rings === 1 && await page.evaluate(() => Schnee3D._rings) === 1, `${L}: Landeschatten am Boden`);
  await swipe(0, 120);
  const dk = await st(page);
  check(dk.ducking && dk.ownBalls === 0, `${L}: Wisch nach unten duckt, ohne Wurf`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-3d-ducken.png` });
  check(await until(page, () => Schnee3D._state.dodges >= 1 && Schnee3D._state.enemyBalls === 0, null, 4000), `${L}: geduckt → Grinch-Ball fliegt vorbei`);
  check(!(await page.locator('#schnee3d [data-s3d=snow]').evaluate(e => e.classList.contains('on'))), `${L}: geduckt → kein Schnee auf dem Schirm`);
  check((await st(page)).rings === 0 && await page.evaluate(() => Schnee3D._rings) === 0, `${L}: Landeschatten weg, wenn der Ball gelandet ist`);
  check(await until(page, () => !Schnee3D._state.ducking, null, 3000), `${L}: nach höchstens 1,5 s steht das Kind wieder auf`);
  await swipe(0, 120);
  await page.mouse.click(cx, cy - 80);
  check(!(await st(page)).ducking && (await st(page)).ownBalls === 0, `${L}: geduckt Tippen = aufstehen, kein Wurf`);
  // zur Seite laufen, nachdem der Grinch geworfen hat → auch vorbei
  await page.evaluate(() => Schnee3D._enemyThrow());
  await swipe(120, 0);
  check(await until(page, () => Schnee3D._state.dodges >= 2 && Schnee3D._state.enemyBalls === 0, null, 4000), `${L}: weggelaufen → Grinch-Ball fliegt vorbei`);
  await page.focus('#schnee3d canvas'); await page.keyboard.press('ArrowLeft');
  await until(page, () => Schnee3D._state.spot === 1 && !Schnee3D._state.moving, null, 3000);

  // stehen bleiben → Grinch wirft zurück: Schnee auf dem Schirm
  await page.evaluate(() => Schnee3D._enemyThrow());
  check((await st(page)).enemyBalls >= 1, `${L}: Grinch-Ball fliegt`);
  check(await until(page, () => document.querySelector('#schnee3d [data-s3d=snow]').classList.contains('on'), null, 4000), `${L}: getroffen → Schnee auf dem Schirm`);
  check((await st(page)).rings === 0 && await page.evaluate(() => Schnee3D._rings) === 0, `${L}: Landeschatten weg nach dem Treffer`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-3d-schnee.png` });

  // Geräusche: Samples wurden geladen und spielen; stumm → kein AudioBufferSourceNode wird gestartet
  check(soundReqs.size >= 9, `${L}: Geräusch-Dateien angefragt (${soundReqs.size})`);
  check(await page.evaluate(() => window.__abs) > 0, `${L}: Geräusche spielen`);
  // Stumm-Knopf
  await page.click('#schnee3d [data-s3d=mute]');
  await sleep(100);
  const absMuted = await page.evaluate(() => window.__abs);
  await page.focus('#schnee3d canvas'); await page.keyboard.press('ArrowLeft');
  await page.evaluate(() => Schnee3D._enemyThrow());
  await sleep(500);
  check(await page.evaluate(() => window.__abs) === absMuted, `${L}: stumm → kein Geräusch gestartet`);
  check(await page.getAttribute('#schnee3d [data-s3d=mute]', 'aria-pressed') === 'true' && await page.evaluate(() => localStorage.getItem('spiele:stumm')) === '1', `${L}: Stumm-Knopf`);
  await page.click('#schnee3d [data-s3d=mute]');
  check(await page.evaluate(() => localStorage.getItem('spiele:stumm')) === '0', `${L}: Ton wieder an`);
  await page.focus('#schnee3d canvas'); await page.keyboard.press('ArrowRight'); await sleep(200);
  check(await page.evaluate(() => window.__abs) > absMuted, `${L}: Ton wieder an → Geräusche spielen`);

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

  // Zurück zum Menü: Schleife steht, Renderer weg, kein Landeschatten bleibt hängen
  await page.evaluate(() => Schnee3D._enemyThrow());
  check(await page.evaluate(() => Schnee3D._rings) === 1, `${L}: Landeschatten vor dem Zurück`);
  const disposed = await page.evaluate(() => Schnee3D._disposed);
  await page.click('#back');
  const f1 = await page.evaluate(() => Schnee3D._frames);
  await sleep(400);
  const gone = await page.evaluate(() => ({ frames: Schnee3D._frames, loops: Schnee3D._loops, disposed: Schnee3D._disposed, state: Schnee3D._state, canvases: document.querySelectorAll('#schnee3d canvas').length }));
  check(gone.frames === f1 && gone.loops === 0, `${L}: nach Zurück keine Animation mehr`);
  check(gone.disposed === disposed + 1 && gone.state === null && gone.canvases === 0, `${L}: Renderer freigegeben`);
  check(await page.evaluate(() => Schnee3D._rings) === 0, `${L}: Stop nimmt den Landeschatten mit`);

  // Neustart doppelt nichts; Ende → Flockes Lob und Rekord
  await page.click('button[data-game="schneeball"]');
  await page.click('#go');
  await until(page, () => Schnee3D._state);
  check(await page.locator('#schnee3d canvas').count() === 1 && await page.evaluate(() => Schnee3D._loops) === 1, `${L}: Neustart: ein Canvas, eine Schleife`);
  await sleep(300);
  const st2 = await st(page);
  check(st2.models && st2.tris > 0 && Math.abs(st2.tris - first.tris) / first.tris < 0.1, `${L}: Neustart zeigt wieder die Blender-Figuren (${first.tris} / ${st2.tris} Dreiecke)`);
  await page.evaluate(() => Schnee3D._skip(43000));
  await until(page, () => Schnee3D._state.phase === 'play');
  await page.evaluate(() => Schnee3D._enemyThrow());
  check(await page.evaluate(() => Schnee3D._rings) === 1, `${L}: Landeschatten kurz vor Schluss`);
  await page.evaluate(() => Schnee3D._skip(44950));
  const endThrow = await page.evaluate(() => new Promise(res => {
    const f = () => { const s = Schnee3D._state; if (s && s.phase === 'over') { Schnee3D._enemyThrow(); res(Schnee3D._state.enemyBalls); return; } requestAnimationFrame(f); };
    f();
  }));
  check(endThrow === 0, `${L}: im „Geschafft!“-Moment wirft kein Grinch mehr`);
  check(await page.evaluate(() => Schnee3D._rings) === 0, `${L}: Spielende nimmt den Landeschatten mit`);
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
// Hängende .glb-Downloads (> 4 s): 3D startet trotzdem, mit Code-Figuren (nicht 2D)
async function slowModels(browser, viewport, label) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.route('**/models/*.glb', async route => { await sleep(9000); try { await route.continue(); } catch (_) {} });
  await page.goto(URL, { waitUntil: 'commit' });
  await page.waitForFunction(() => document.readyState !== 'loading');
  await page.click('button[data-player="anton"]');
  await page.click('button[data-game="schneeball"]');
  await page.click('#go');
  check(await until(page, () => window.Schnee3D && Schnee3D._state, null, 8000), `${label}: 3D startet trotz hängender Figuren`);
  check(await page.locator('#schneeball').isHidden() && await page.locator('#schnee3d canvas').count() === 1, `${label}: kein 2D-Rückfall`);
  check((await st(page)).models === false, `${label}: Code-Figuren statt Blender-Figuren`);
  check(errors.length === 0, `${label}: keine Seitenfehler ${errors.join(' | ')}`);
  await page.close();
}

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
  soundReqs = new Set();
  page.on('request', r => { const m = /\/sounds\/(\w+)\.mp3$/.exec(r.url()); if (m) soundReqs.add(m[1]); });
  await page.addInitScript(() => {
    window.__abs = 0;
    const o = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { window.__abs++; return o.apply(this, a); };
  });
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
    browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    await run(browser, { width: 390, height: 844 }, 'handy');
    await run(browser, { width: 1200, height: 900 }, 'desktop');
    await fallback(browser, { width: 390, height: 844 }, 'handy ohne WebGL');
    await slowModule(browser, { width: 390, height: 844 }, 'handy langsames Modul');
    await slowModels(browser, { width: 390, height: 844 }, 'handy hängende Figuren');
  } catch (e) {
    console.log('FAIL ' + (e && e.message || e)); failures++;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  console.log(failures ? `${failures} Fehler` : 'alles ok');
  process.exit(failures ? 1 : 0);
})();
