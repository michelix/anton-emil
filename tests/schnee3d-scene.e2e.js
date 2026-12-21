/* Vorschau-Test für die 3D-Welt: node tests/schnee3d-scene.e2e.js (startet eigenen Server)
   Prüft: Blender-Figuren (models/*.glb) geladen, keine Konsolenfehler, Canvas nicht einfarbig, Draw-Calls im Rahmen,
   Rückfall auf die Code-Figuren, wenn die .glb fehlen (404). Screenshots nach $SHOTS (Standard /tmp). */
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PORT = 8000 + Math.floor(Math.random() * 900);
const BASE = `http://127.0.0.1:${PORT}/tests/schnee3d-scene.html`;
const SHOTS = process.env.SHOTS || '/tmp';

const sleep = ms => new Promise(r => setTimeout(r, ms));
let failures = 0;
function check(ok, name) { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`); if (!ok) failures++; }

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(BASE); if (r.ok) return; } catch (_) {}
    await sleep(100);
  }
  throw new Error('Server startet nicht');
}

async function shot(browser, query, viewport, file, maxCalls, opts = {}) {
  const page = await browser.newPage({ viewport });
  const errors = [], missing = [];
  // Rückfall-Test: alle .glb mit 404 beantworten; diese 404 sind erwartet, alles andere bleibt ein Fehler
  // unvollständige Figur: grinch.glb ist in Wahrheit anton.glb (ohne Augen/AugenAua/FussL…) → alle auf Code-Figuren
  if (opts.wrongModel) await page.route('**/models/grinch.glb', r => r.fulfill({ path: path.join(ROOT, 'models/anton.glb'), contentType: 'model/gltf-binary' }));
  if (opts.noModels) await page.route('**/models/*.glb', r => { missing.push(r.request().url()); return r.fulfill({ status: 404, body: 'weg' }); });
  const expected = t => opts.noModels && /\.glb\b|404 \(Not Found\)|status of 404/.test(t);
  page.on('console', m => { if (m.type() === 'error' && !expected(m.text())) errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('requestfailed', r => errors.push('request failed: ' + r.url()));
  page.on('response', r => { if (r.status() >= 400 && !(opts.noModels && /\.glb$/.test(r.url()))) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(`${BASE}?${query}&still`);
  try { await page.waitForFunction(() => window.__ready === true, null, { timeout: 20000 }); }
  catch (_) { errors.push('Vorschau wurde nicht fertig'); }
  await sleep(300);
  const variance = await page.evaluate(() => window.__variance ? window.__variance() : 0);
  const stats = await page.evaluate(() => window.__stats || {});
  await page.screenshot({ path: `${SHOTS}/${file}` });
  check(errors.length === 0, `${file}: keine Konsolenfehler ${errors.length ? JSON.stringify(errors) : ''}`);
  check(variance > 100, `${file}: Bild nicht einfarbig (Varianz ${Math.round(variance)})`);
  if (maxCalls) check(stats.calls > 0 && stats.calls < maxCalls, `${file}: Draw-Calls ${stats.calls} < ${maxCalls}`);
  const models = await page.evaluate(() => window.__models);
  if (opts.wrongModel) {
    check(models === false, `${file}: Figur ohne nötige Teile → Code-Figuren statt Absturz (models=${models})`);
  } else if (opts.noModels) {
    check(models === false && missing.length >= 4, `${file}: ohne .glb → Code-Figuren (models=${models}, 404=${missing.length})`);
  } else {
    check(models === true, `${file}: Blender-Figuren geladen (models=${models})`);
  }
  console.log(`     ${SHOTS}/${file}`);
  await page.close();
}

(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  let browser;
  try {
    await waitForServer();
    browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    await shot(browser, 'view=lineup', { width: 1400, height: 700 }, 'schnee3d-lineup.png');
    await shot(browser, 'view=game&kid=anton', { width: 1200, height: 800 }, 'schnee3d-game-anton.png', 150);
    await shot(browser, 'view=game&kid=emil', { width: 390, height: 844 }, 'schnee3d-game-emil-phone.png', 150);
    await shot(browser, 'view=backs', { width: 800, height: 600 }, 'schnee3d-kids-back.png');
    await shot(browser, 'view=closeup', { width: 1200, height: 700 }, 'schnee3d-closeup.png');
    await shot(browser, 'view=faces', { width: 1200, height: 700 }, 'schnee3d-faces.png');
    await shot(browser, 'view=game&kid=anton', { width: 1200, height: 800 }, 'schnee3d-fallback.png', 150, { noModels: true });
    await shot(browser, 'view=game&kid=anton', { width: 1200, height: 800 }, 'schnee3d-fallback-teile.png', 150, { wrongModel: true });
  } catch (e) {
    console.error(e); failures++;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  console.log(failures ? `${failures} Fehler` : 'alles ok');
  process.exit(failures ? 1 : 0);
})();
