/* Klick-Test für spiele.html: node tests/spiele.e2e.js [handy|desktop|rest] (startet eigenen Server; ohne Angabe alles) */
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

// Freies Spiel: der Dialog zählt die Punkte hoch; fertig, wenn darunter Rekord oder nächstes Ziel steht
const freiEnde = page => until(page, () => document.querySelector('#rbox.rende .rinfo > *'), null, 40000);
const knopf = (page, text) => page.locator('#rbox .btn', { hasText: text }).click();

// Die Spiele öffnen sich sonst erst auf der Reise
async function seite(browser, viewport) {
  const page = await browser.newPage({ viewport });
  await page.addInitScript(() => { for (const k of ['anton', 'emil']) if (!localStorage.getItem('spiele:reise:' + k)) localStorage.setItem('spiele:reise:' + k, '{"v":2,"st":{"1":{"s":1,"p":1},"2":{"s":1,"p":1},"3":{"s":1,"p":1},"4":{"s":1,"p":1}},"szenen":[0,3]}'); });
  return page;
}

async function schnee3d(page, viewport, label) {
  const L = `${label} 3D`;
  const phase = (p, ms = 15000) => until(page, x => Schnee3D._state && Schnee3D._state.phase === x, p, ms);
  const hearts = who => page.locator(`#schnee3d [data-s3d=${who}Hearts] i:not(.gone)`).count();
  // Wurf der Seite, die dran ist, mit gewünschtem Ausgang (beim fahrenden Fenster notfalls kurz warten)
  const shoot = async want => { await phase('winkel'); await until(page, w => Schnee3D._shoot(w), want, 6000); await phase('nach'); };
  const grinchTurn = async hit => { await page.evaluate(h => Schnee3D._grinch(h), hit); await phase('grinch'); await phase('nach'); };
  const label3d = n => page.locator(`#schnee3d [data-s3d=${n}]`).innerText();
  const hide = () => page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  const show = () => page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });

  await page.click('button[data-game="schneeball"]');
  check(/Pfeil/.test(await page.locator('#introText').innerText()), `${L}: Anleitung erklärt den Pfeil`);
  check(await page.locator('#go').innerText() === 'Gegen den Grinch' && await page.locator('#goVersus').isVisible(), `${L}: Gegner zur Wahl`);
  await page.click('#go');
  check(await until(page, () => window.Schnee3D && Schnee3D._state), `${L}: startet`);
  await page.evaluate(() => Schnee3D._giftChance(0));      // Geschenke kommen im Test nur auf Zuruf
  check(await page.locator('#schnee3d canvas').count() === 1 && await page.locator('#schneeball').isHidden(), `${L}: ein WebGL-Canvas, kein 2D-Raster`);
  check(await page.evaluate(() => Schnee3D._loops) === 1, `${L}: genau eine Render-Schleife`);
  const face = page.locator('#schnee3d [data-s3d=face]');
  check(await face.isVisible() && /anton-gesicht\.jpg$/.test(await face.getAttribute('src')), `${L}: Gesicht im HUD`);
  check(await hearts('links') === 3 && await hearts('rechts') === 3 && /Runde 1 von 5/.test(await label3d('round')), `${L}: Runde 1, beide haben 3 Herzen`);
  const box = await page.locator('#schnee3d canvas').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height * 0.6;
  await page.mouse.click(cx, cy);
  check((await st(page)).phase === 'intro', `${L}: Tippen vor dem Start tut nichts`);

  // 1. Tipp: Pfeil schwenkt und bleibt stehen; 2. Tipp: Stärke läuft und der Ball fliegt
  await phase('winkel');
  const first = await st(page);
  check(first.models && first.tris > 0 && first.calls < 150, `${L}: Blender-Figuren im Spiel (${first.tris} Dreiecke, ${first.calls} Draw-Calls)`);
  const a1 = (await st(page)).angle; await sleep(300); const a2 = (await st(page)).angle;
  check(a1 !== a2 && await page.locator('#schnee3d [data-s3d=arrow]').evaluate(e => e.classList.contains('on')), `${L}: Pfeil schwenkt (${Math.round(a1)}° → ${Math.round(a2)}°)`);
  check(/Pfeil anhalten/.test(await page.locator('#schnee3d [data-s3d=tip]').innerText()), `${L}: Hinweis „Pfeil anhalten“`);
  await page.mouse.click(cx, cy);
  const s1 = await st(page); await sleep(500); const s2 = await st(page);
  check(s1.phase === 'staerke' && s1.angle === s2.angle, `${L}: erster Tipp hält den Pfeil an (${Math.round(s1.angle)}°)`);
  check(s1.power !== s2.power && s2.throws === 0, `${L}: Stärke läuft, noch kein Wurf`);
  check(/werfen/.test(await page.locator('#schnee3d [data-s3d=tip]').innerText()), `${L}: Hinweis „werfen“`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-3d-pfeil.png` });
  await page.mouse.click(cx, cy);
  const s3 = await st(page);
  check(s3.throws === 1 && s3.angle === s1.angle, `${L}: zweiter Tipp wirft`);
  check(await until(page, () => Schnee3D._state.ball, null, 3000), `${L}: Schneeball fliegt`);
  await page.mouse.click(cx, cy);
  check((await st(page)).throws === 1, `${L}: Tippen im Flug wirft nicht noch einmal`);

  // Grinch wirft zurück: daneben kostet nichts, ein Treffer kostet ein Herz
  await phase('nach');
  await page.evaluate(() => Schnee3D._hearts(3, 3));
  await page.evaluate(() => Schnee3D._grinch(false));
  check(await phase('grinch') && /Grinch wirft/.test(await label3d('tip')), `${L}: Grinch ist dran`);
  await phase('nach');
  check((await st(page)).links === 3, `${L}: Grinch wirft daneben, alle Herzen da`);

  // Leertaste: zweimal, gedrückt halten zählt nur einmal; Doppeltippen wirft nicht versehentlich
  await phase('winkel');
  await page.focus('#schnee3d canvas');
  await page.keyboard.down(' '); await page.keyboard.down(' '); await page.keyboard.down(' '); await page.keyboard.up(' ');
  check((await st(page)).phase === 'staerke', `${L}: Leertaste hält den Pfeil an, Halten wirft nicht`);
  await sleep(350); await page.keyboard.press(' ');
  check((await st(page)).throws === 2, `${L}: Leertaste wirft`);
  await phase('nach'); await page.evaluate(() => Schnee3D._hearts(3, 3));
  await grinchTurn(true);
  check((await st(page)).links === 2 && await hearts('links') === 2, `${L}: Grinch trifft, ein Herz weg`);
  await phase('winkel');
  await page.evaluate(() => { const c = document.querySelector('#schnee3d canvas'); for (let i = 0; i < 2; i++) c.dispatchEvent(new PointerEvent('pointerdown', { button: 0, isPrimary: true, bubbles: true, cancelable: true })); });
  check((await st(page)).phase === 'staerke', `${L}: Doppeltippen wirft nicht`);

  // Iglu, Flocke, Treffer, goldener Ball
  await page.evaluate(() => { Schnee3D._round(1); Schnee3D._grinch(false); });
  await shoot('hindernis');
  check((await st(page)).rechts === 3, `${L}: Iglu hält den Ball auf`);
  await page.evaluate(() => Schnee3D._grinch(false));
  await shoot('flocke');
  check((await st(page)).rechts === 3 && /Flocke/.test(await label3d('banner')), `${L}: Flocke getroffen kostet kein Herz`);
  for (const left of [2, 1]) {
    await page.evaluate(() => Schnee3D._grinch(false));
    await shoot('rechts');
    check((await st(page)).rechts === left && await hearts('rechts') === left, `${L}: Grinch getroffen, noch ${left} Herzen`);
  }
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-3d-treffer.png` });
  check(/Goldener Schneeball/.test(await label3d('banner')), `${L}: zwei Treffer in Folge → goldener Schneeball`);
  await page.evaluate(() => { Schnee3D._hearts(3, 3); Schnee3D._grinch(false); });
  await phase('winkel');
  check((await st(page)).golden, `${L}: nächster Wurf ist golden`);
  await shoot('rechts');
  check((await st(page)).rechts === 1, `${L}: goldener Treffer kostet 2 Herzen`);

  // Runde gewonnen → nächstes Hindernis, volle Herzen; alle Runden sind spielbar
  await page.evaluate(() => { Schnee3D._hearts(1, 1); Schnee3D._grinch(false); });
  await shoot('rechts');
  check(await phase('rundenende') && /Runde 1 geschafft/.test(await label3d('banner')), `${L}: Runde 1 geschafft`);
  await phase('winkel');
  const r2 = await st(page);
  check(r2.round === 2 && r2.links === 3 && r2.rechts === 3 && !r2.golden && /Runde 2 von 5/.test(await label3d('round')), `${L}: Runde 2 mit vollen Herzen`);
  for (const n of [2, 3, 4, 5]) {
    await page.evaluate(n => Schnee3D._round(n), n);
    await phase('winkel');
    if (n === 5) check((await st(page)).wind !== 0 && /Wind/.test(await label3d('round')), `${L}: Runde 5 hat Wind`);
    await shoot('rechts');
    const s = await st(page);
    check(s.rechts === 2 && s.calls < 150, `${L}: Runde ${n} ist zu gewinnen (${s.calls} Draw-Calls)`);
    if (n === 4) { await grinchTurn(true); check((await st(page)).links === 2, `${L}: Grinch trifft auch durchs fahrende Fenster`); }
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-3d-runde${n}.png` });
  }
  // Eis bricht, Spur des letzten Wurfs, Geschenk
  await page.evaluate(() => { Schnee3D._round(2); Schnee3D._grinch(false); });
  await phase('winkel');
  check(!(await st(page)).trail, `${L}: erster Wurf der Runde ohne Spur`);
  const top0 = (await st(page)).wall.top;
  await shoot('hindernis');
  check((await st(page)).wall.top < top0 - 0.3, `${L}: getroffener Eisturm wird niedriger`);
  await phase('winkel');
  check((await st(page)).trail, `${L}: Spur des letzten Wurfs ist zu sehen`);
  await page.evaluate(() => { Schnee3D._round(1); Schnee3D._hearts(2, 3); Schnee3D._grinch(false); });
  await phase('winkel');
  check((await st(page)).wall.top !== top0 - 0.4 && !(await st(page)).trail, `${L}: neue Runde beginnt frisch`);
  await page.evaluate(() => Schnee3D._gift());
  check((await st(page)).gift && await page.evaluate(() => Schnee3D._shootGift()), `${L}: Geschenk ist erreichbar`);
  await phase('nach');
  check((await st(page)).links === 3 && await hearts('links') === 3 && !(await st(page)).gift, `${L}: Geschenk bringt ein Herz zurück`);
  await page.evaluate(() => { Schnee3D._hearts(3, 3); Schnee3D._grinch(false); });
  await phase('winkel');
  await page.evaluate(() => { Schnee3D._gift(); Schnee3D._shootGift(); });
  await phase('nach'); await phase('winkel');
  check((await st(page)).golden, `${L}: Geschenk bei vollen Herzen gibt einen goldenen Ball`);

  await page.evaluate(() => { Schnee3D._round(1); Schnee3D._grinch(false); });
  await shoot('boden');

  // Töne und Stumm-Knopf
  check(soundReqs.size >= 9, `${L}: Geräusch-Dateien angefragt (${soundReqs.size})`);
  check(await page.evaluate(() => window.__abs) > 0, `${L}: Geräusche spielen`);
  await page.click('#schnee3d [data-s3d=mute]');
  const muted = await page.evaluate(() => window.__abs);
  await phase('grinch'); await phase('flug');
  check(await page.evaluate(() => window.__abs) === muted, `${L}: stumm → kein Geräusch gestartet`);
  check(await page.evaluate(() => localStorage.getItem('spiele:stumm')) === '1', `${L}: Stumm-Knopf`);
  await page.click('#schnee3d [data-s3d=mute]');
  check(await page.evaluate(() => localStorage.getItem('spiele:stumm')) === '0', `${L}: Ton wieder an`);

  // Pause bei verstecktem Tab: alles steht, Tippen zählt nicht
  await phase('winkel');
  await hide();
  const p1 = await page.evaluate(() => [Schnee3D._frames, Schnee3D._state.t]);
  await page.evaluate(() => Schnee3D._tap()); await sleep(500);
  const p2 = await page.evaluate(() => [Schnee3D._frames, Schnee3D._state.t, Schnee3D._loops, Schnee3D._state.audio, Schnee3D._state.phase]);
  check(await page.locator('#pause').isVisible(), `${L}: Pause sichtbar`);
  check(p1[0] === p2[0] && p1[1] === p2[1] && p2[2] === 0 && p2[4] === 'winkel', `${L}: Pause friert alles ein`);
  check(p2[3] !== 'running', `${L}: Ton pausiert (${p2[3]})`);
  await show(); await page.click('#resume'); await sleep(300);
  const p3 = await page.evaluate(() => [Schnee3D._state.t, Schnee3D._loops]);
  check(p3[0] > p2[1] && p3[0] - p2[1] < 1 && p3[1] === 1, `${L}: weiter ohne Zeitsprung`);

  // Drehen: Canvas passt sich an, Pfeil sitzt weiter an der Hand
  const fit = () => page.evaluate(() => {
    const c = document.querySelector('#schnee3d canvas'), r = c.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    const a = document.querySelector('#schnee3d [data-s3d=arrow]').getBoundingClientRect();
    return r.width > 0 && Math.abs(c.width - Math.round(r.width * d)) <= 1 && Math.abs(c.height - Math.round(r.height * d)) <= 1 && r.bottom <= innerHeight + 1
      && a.left >= r.left && a.right < r.left + r.width / 2 && a.bottom < r.bottom && a.top > r.top;
  });
  await page.setViewportSize({ width: viewport.height, height: viewport.width }); await sleep(500);
  check(await fit(), `${L}: Spielfeld und Pfeil passen nach dem Drehen`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-3d-gedreht.png` });
  await page.setViewportSize(viewport); await sleep(500);
  check(await fit(), `${L}: Spielfeld und Pfeil passen nach dem Zurückdrehen`);

  // Zurück mitten im Flug: Schleife steht, Renderer weg
  await phase('winkel'); await page.evaluate(() => { Schnee3D._tap(60); Schnee3D._tap(0.9); }); await phase('flug');
  const disposed = await page.evaluate(() => Schnee3D._disposed);
  await page.click('#back');
  const f1 = await page.evaluate(() => Schnee3D._frames); await sleep(300);
  const gone = await page.evaluate(() => ({ frames: Schnee3D._frames, loops: Schnee3D._loops, disposed: Schnee3D._disposed, state: Schnee3D._state, canvases: document.querySelectorAll('#schnee3d canvas').length }));
  check(gone.frames === f1 && gone.loops === 0 && gone.disposed === disposed + 1 && gone.state === null && gone.canvases === 0, `${L}: nach Zurück ist alles aufgeräumt`);

  // Alle Runden geschafft → Rekord; Tab im Ergebnis-Moment versteckt geht nicht verloren
  const best = () => page.evaluate(() => Core.getBest(Core.safeStore(window), 'schneeball-runden', 'anton'));
  await page.click('button[data-game="schneeball"]'); await page.click('#go');
  await phase('winkel');
  check((await st(page)).round === 1 && (await st(page)).throws === 0 && await page.locator('#schnee3d canvas').count() === 1, `${L}: Neustart beginnt von vorn`);
  // zuerst verlieren: Runde 2 erreicht
  await page.evaluate(() => { Schnee3D._round(2); Schnee3D._hearts(1, 3); Schnee3D._grinch(true); });
  await shoot('hindernis');
  await phase('over');
  check(await freiEnde(page), `${L}: Ende nach Niederlage`);
  check(/Gut gekämpft, Anton/.test(await page.locator('#rdlgH').innerText()) && await best() === 2, `${L}: Niederlage tröstet, Rekord Runde 2`);
  await knopf(page, 'Nochmal'); await phase('winkel');
  await page.evaluate(() => { Schnee3D._round(5); Schnee3D._hearts(3, 1); });
  await shoot('rechts');
  await phase('over');
  check(/Alle Runden geschafft/.test(await label3d('banner')), `${L}: „Alle Runden geschafft!“`);
  await hide(); await sleep(1800);
  check(await page.locator('#rbox.rende').count() === 0 || await page.locator('#rdlg').isHidden(), `${L}: Ende wartet in der Pause`);
  await show(); await page.click('#resume');
  check(await freiEnde(page), `${L}: Ende zeigt die Punkte`);
  check(/Alle 5 Runden/.test(await page.locator('#rdlgH').innerText()) && Number(await page.locator('#rbox .rzahl').innerText()) > 0 && await best() === 6, `${L}: Rekord im Ende-Dialog`);
  check(await page.evaluate(() => Schnee3D._state === null && Schnee3D._loops === 0) && await page.locator('#schnee3d canvas.s3d-still').count() === 1, `${L}: Renderer frei, Standbild bleibt`);

  // Anton gegen Emil: beide werfen selbst, Sterne je Runde, wer 3 hat gewinnt, kein Rekord
  await knopf(page, 'Andere Spiele');
  await page.click('button[data-game="schneeball"]'); await page.click('#goVersus');
  await phase('winkel');
  check((await st(page)).versus && await label3d('rechtsName') === 'Emil' && /emil/.test(await page.getAttribute('#schnee3d [data-s3d=rechtsFace]', 'src')) && /^Anton:/.test(await label3d('tip')), `${L}: Anton gegen Emil, Anton beginnt`);
  await shoot('hindernis');
  await phase('winkel');
  check((await st(page)).turn === 'rechts' && /^Emil:/.test(await label3d('tip')), `${L}: dann ist Emil dran`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-3d-emil.png` });
  await shoot('links');
  check((await st(page)).links === 2, `${L}: Emil trifft Anton`);
  await page.evaluate(() => Schnee3D._hearts(3, 1));
  await shoot('rechts');
  await phase('rundenende');
  check((await st(page)).stars.links === 1 && /Anton ★/.test(await label3d('linksName')), `${L}: Stern für Anton`);
  await phase('winkel');
  check((await st(page)).turn === 'rechts' && (await st(page)).round === 2, `${L}: in Runde 2 fängt Emil an`);
  for (let k = 0; k < 3; k++) {
    await phase('winkel');
    if ((await st(page)).turn === 'links') await shoot('hindernis');
    await phase('winkel');
    await page.evaluate(() => Schnee3D._hearts(1, 3));
    await shoot('links');
    await until(page, () => ['rundenende', 'over'].includes(Schnee3D._state.phase));
    if (k < 2) await phase('intro');
  }
  check((await st(page)).stars.rechts === 3 && (await st(page)).phase === 'over', `${L}: Emil hat 3 Sterne`);
  check(await until(page, () => !document.querySelector('#end').hidden, null, 6000) && await page.locator('#endH').innerText() === 'Emil gewinnt!' && /3 zu 1/.test(await page.locator('#endScore').innerText()), `${L}: „Emil gewinnt!“ 3 zu 1`);
  check(await best() === 6 && await page.evaluate(() => Core.getBest(Core.safeStore(window), 'schneeball-runden', 'emil')) === null, `${L}: Duell zu zweit ändert keinen Rekord`);
  await page.click('#again'); await until(page, () => Schnee3D._state);
  check((await st(page)).versus, `${L}: Nochmal bleibt bei Anton gegen Emil`);

  // Kontext verloren → 2D-Version übernimmt
  await page.evaluate(() => { const c = document.querySelector('#schnee3d canvas'); const g = c.getContext('webgl2') || c.getContext('webgl'); g.getExtension('WEBGL_lose_context').loseContext(); });
  check(await until(page, () => !document.querySelector('#schneeball').hidden && document.querySelectorAll('#schneeball .hole').length === 9, null, 4000), `${L}: Kontext verloren → 2D startet`);
  check(await page.locator('#schnee3d canvas').count() === 0 && await page.evaluate(() => Schnee3D._loops) === 0, `${L}: 3D nach Kontextverlust aufgeräumt`);
  await page.click('#back');
  check(/Rekord: [\d.]+ Punkte/.test(await page.locator('button[data-game="schneeball"]').innerText()), `${L}: Rekord auf Kachel`);
}

// 3D-Modul lädt langsam: Hinweis, Pause greift auch dann; kaputtes Modul → sofort 2D
// Hängende .glb-Downloads (> 4 s): 3D startet trotzdem, mit Code-Figuren (nicht 2D)
async function slowModels(browser, viewport, label) {
  const page = await seite(browser, viewport);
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
  let page = await seite(browser, viewport);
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

  page = await seite(browser, viewport);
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
  const page = await seite(browser, viewport);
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
  const page = await seite(browser, viewport);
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
  const zu = () => until(page, () => document.querySelector('.card') && !document.querySelector('.card.open:not(.done)'), null, 15000);
  check(await page.locator('#memory .card.open').count() === 16, `${label}: am Anfang liegen alle Karten kurz offen`);
  await zu();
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
    await page.waitForFunction(lvl => document.querySelector('#level') && document.querySelector('#level').textContent === String(lvl), n + 1, { timeout: 15000 });
    await zu();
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
  check(await hearts() === 5, `${label}: einmal gesehene Karte kostet noch nichts`);
  await cards.nth(c).click(); await cards.nth(b).click();
  await page.waitForTimeout(1150);
  check(await hearts() === 4, `${label}: zweimal gesehene Karte kostet ein Herz`);
  for (let k = 0; k < 4; k++) { await cards.nth(c).click(); await cards.nth(b).click(); await page.waitForTimeout(1100); }
  check(await freiEnde(page) && /Level 5/.test(await page.locator('#rdlgH').innerText()), `${label}: Spielende nach dem letzten Herz zeigt Level 5`);
  await knopf(page, 'Andere Spiele');
  check(/Rekord: [\d.]+ Punkte/.test(await page.locator('button[data-game="memory"]').innerText()), `${label}: Memory-Rekord auf Kachel`);

  // Schneeballschlacht in 3D
  await schnee3d(page, viewport, label);

  // Iglu: Canvas vorhanden und passt sich an
  await page.click('button[data-game="iglu"]');
  check(await page.locator('#go').innerText() === 'Los geht\'s!' && await page.locator('#goVersus').isHidden(), `${label}: Iglu hat nur einen Startknopf`);
  await page.click('#go');
  const canvas = page.locator('#iglu canvas');
  await canvas.waitFor();
  const S = f => page.evaluate(`(() => { const ig = IgluTest.state, g = ig.g; return ${f}; })()`);
  const play = () => until(page, () => IgluTest.state.phase === 'spiel');
  const piece = kind => page.evaluate(k => { const s = IgluTest.state; s.g.piece = { kind: k, color: 'honig', cells: Iglu.SHAPES[k].map(c => c.slice()), x: 3, y: 0 }; s.fall = 0; }, kind);
  const shown = async () => page.evaluate(() => [...document.querySelectorAll('#iglu canvas, .ig-btn')].every(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; }));
  check(/Runde 1/.test(await page.locator('#igMsg').innerText()), `${label}: Iglu kündigt Runde 1 an`);
  await play();
  check(await shown(), `${label}: Iglu-Feld und Knöpfe ohne Scrollen sichtbar`);
  check(await page.evaluate(() => { const c = document.querySelector('#iglu canvas'); return Math.abs(c.clientWidth / c.clientHeight - c.width / c.height) < .01; }), `${label}: Iglu-Feld ist nicht verzerrt`);
  await piece('ecke');
  await page.keyboard.press('ArrowLeft'); check(await S('g.piece.x') === 2, `${label}: Pfeiltaste schiebt`);
  await page.click('[data-ig=right]'); check(await S('g.piece.x') === 3, `${label}: Knopf schiebt`);
  const cells = await S('JSON.stringify(g.piece.cells)');
  await page.click('[data-ig=turn]'); check(await S('JSON.stringify(g.piece.cells)') !== cells, `${label}: Knopf dreht`);
  await piece('ecke');
  const box = await canvas.boundingBox(), mx = box.x + box.width / 2, my = box.y + box.height * .5, s = await page.evaluate(() => (document.querySelector('#iglu canvas').clientHeight) / 13);
  await page.mouse.click(mx, my); check(await S('JSON.stringify(g.piece.cells)') !== cells, `${label}: Tippen dreht`);
  await piece('ecke');
  await page.mouse.move(mx, my); await page.mouse.down(); await page.mouse.move(mx - s * 5, my, { steps: 10 }); await page.mouse.up();
  check(await S('g.piece.x') < 3, `${label}: Ziehen schiebt`);
  await piece('ecke');
  await page.mouse.move(mx, my); await page.mouse.down(); await page.mouse.move(mx, my + 90, { steps: 3 }); await page.mouse.up();
  check(await S('g.grid.flat().filter(Boolean).length') === 3, `${label}: Wischen nach unten lässt fallen`);
  await page.evaluate(() => { const g = IgluTest.state.g; g.grid[9] = Array(7).fill('eis'); g.grid[9][3] = null; g.grid[8] = Array(7).fill(null); g.grid[7] = Array(7).fill(null); });
  await piece('krume'); await page.click('[data-ig=drop]');
  check(await S('g.rings') === 1, `${label}: volle Reihe wird ein Ring`);
  if (SHOTS) { await sleep(250); await page.screenshot({ path: `${SHOTS}/spiele-${label}-iglu.png` }); }
  const pausedAt = await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); return IgluTest.state.t; });
  await sleep(300);
  check(await S('ig.t') === pausedAt && await page.locator('#pause').isVisible(), `${label}: Iglu pausiert`);
  await page.evaluate(() => { delete document.hidden; }); await page.click('#resume');
  await page.setViewportSize({ width: viewport.height, height: viewport.width }); await sleep(300);
  check(await shown(), `${label}: Iglu passt nach dem Drehen`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/spiele-${label}-iglu-gedreht.png` });
  await page.setViewportSize(viewport); await sleep(200);
  // Herz weg, Runde neu, Runde gewonnen
  const win = () => page.evaluate(() => { const g = IgluTest.state.g; g.rings = g.goal - 1; g.grid[9] = Array(7).fill('eis'); g.grid[9][3] = null; for (let y = 0; y < 9; y++) g.grid[y][3] = null; g.piece = { kind: 'krume', color: 'eis', cells: [[0, 0]], x: 3, y: 0 }; IgluTest.land(); });
  const tooHigh = () => page.evaluate(() => { const g = IgluTest.state.g; for (let y = 1; y < 10; y++) { g.grid[y] = Array(7).fill('minze'); g.grid[y][0] = null; } g.piece = { kind: 'krume', color: 'eis', cells: [[0, 0]], x: 3, y: 0 }; IgluTest.land(); });
  await play(); await tooHigh();
  check(await S('g.hearts') === 2 && await page.locator('#stat .hearts i:not(.gone)').count() === 2, `${label}: zu hoher Stapel kostet ein Herz`);
  await play(); await page.evaluate(() => { IgluTest.state.g.hearts = 1; }); await tooHigh();
  check(/Lawine|lawine/.test(await page.locator('#igMsg').innerText()), `${label}: ohne Herzen beginnt die Runde neu`);
  await until(page, () => IgluTest.state.phase === 'spiel' && IgluTest.state.g.hearts === 3); check(await S('g.round') === 1 && await S('g.rings') === 0, `${label}: Runde 1 beginnt neu`);
  for (let n = 1; n <= 5; n++) {
    check(await S('g.round') === n, `${label}: Iglu-Runde ${n}`);
    if (SHOTS && n === 3) { await page.evaluate(() => { IgluTest.state.wind.next = 1.2; }); await sleep(200); await page.screenshot({ path: `${SHOTS}/spiele-${label}-iglu-wind.png` }); }
    await win();
    if (SHOTS && n === 2) { await sleep(900); await page.screenshot({ path: `${SHOTS}/spiele-${label}-iglu-geschafft.png` }); }
    if (n < 5) { await until(page, r => IgluTest.state.g.round === r, n + 1); await play(); }
  }
  check(await freiEnde(page) && /Alle 5 Iglus/.test(await page.locator('#rdlgH').innerText()), `${label}: alle Iglus gebaut`);
  await knopf(page, 'Andere Spiele');
  check(/Rekord: [\d.]+ Punkte/.test(await page.locator('button[data-game="iglu"]').innerText()), `${label}: Iglu-Rekord auf Kachel`);

  // Rekord erscheint auf Kachel
  await page.evaluate(() => { localStorage.removeItem('spiele:memory-punkte:anton'); Core.saveScore(Core.safeStore(window), 'memory-level', 'anton', 7, 'high'); });   // ohne Punkte gilt der alte Rekord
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
    const part = process.argv[2], on = p => !part || part === p;
    if (on('handy')) await run(browser, { width: 390, height: 844 }, 'handy');
    if (on('desktop')) await run(browser, { width: 1200, height: 900 }, 'desktop');
    if (on('rest')) {
      await fallback(browser, { width: 390, height: 844 }, 'handy ohne WebGL');
      await slowModule(browser, { width: 390, height: 844 }, 'handy langsames Modul');
      await slowModels(browser, { width: 390, height: 844 }, 'handy hängende Figuren');
    }
  } catch (e) {
    console.log('FAIL ' + (e && e.message || e)); failures++;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  console.log(failures ? `${failures} Fehler` : 'alles ok');
  process.exit(failures ? 1 : 0);
})();
