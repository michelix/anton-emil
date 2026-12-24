/* Geheimnis-Seite: Eisfenster und Merken. node tests/geheimnis.e2e.js (eigener Server, Bilder nach $SHOTS, Standard /tmp) */
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8700 + Math.floor(Math.random() * 90), BASE = `http://127.0.0.1:${PORT}/`, SHOTS = process.env.SHOTS || '/tmp';
let fehler = 0; const check = (ok, n) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}`); if (!ok) fehler++; };
async function lauf(b, name, opt) {
  const ctx = await b.newContext(opt), p = await ctx.newPage(), errs = []; p.setDefaultTimeout(15000);
  p.on('pageerror', e => errs.push(String(e))); p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
  const shot = n => p.screenshot({ path: `${SHOTS}/geheimnis-${name}-${n}.png` }), { width: W, height: H } = opt.viewport;
  const offen = () => p.evaluate(() => localStorage.getItem('geheimnis:offen')), titel = () => p.locator('.hero.show').count();
  await p.goto(BASE + 'geheimnis.html'); check(await p.locator('#start').isVisible(), `${name}: erstes Mal mit Startbildschirm`);
  await p.locator('#go').dispatchEvent('click'); await p.waitForTimeout(2600); await shot('1-eis');
  check(await p.locator('#eis').isVisible() && !(await titel()) && !(await offen()), `${name}: Eisfenster verdeckt alles`);
  await p.mouse.move(1, H * .03); await p.mouse.down();
  for (let r = 0; r < 14 && !(await p.locator('#eis.weg').count()); r++) { const y = H * (.03 + r * .072); await p.mouse.move(r % 2 ? W - 1 : 1, y, { steps: 2 }); await p.mouse.move(r % 2 ? 1 : W - 1, y, { steps: 8 }); if (r === 8) { await shot('2-wischen'); check(!(await p.locator('#eis.weg').count()), `${name}: gut halb frei reicht noch nicht`); } }
  await p.mouse.up(); await p.waitForSelector('.hero.show'); await p.waitForTimeout(2600); await shot('3-offen');
  check(await offen() === '1' && !(await p.locator('#eis').isVisible()), `${name}: nach dem Wischen ist alles frei und gemerkt`);
  await p.mouse.wheel(0, 500); await p.waitForTimeout(400); check(opt.isMobile || await p.evaluate(() => scrollY > 100), `${name}: Seite lässt sich wieder scrollen`);
  await p.goto(BASE + 'kalender.html'); await p.goBack(); await p.waitForSelector('.hero.show'); check(!(await p.locator('#start').isVisible()), `${name}: Zurück im Browser zeigt die freie Seite`);
  await p.locator('#comicAuf').evaluate(a => a.click()); check(await p.locator('#comic img').isVisible(), `${name}: Comic öffnet sich auf der Seite`); await p.locator('#comic button').click(); check(!(await p.locator('#comic').isVisible()), `${name}: und geht wieder zu`);
  await p.waitForFunction(() => !(history.state && history.state.comic));   // erst der eigene Schritt zurück, dann weiter
  await p.goto(BASE); await p.goto(BASE + 'geheimnis.html'); check(await p.locator('#start').isVisible() && !(await titel()), `${name}: von der Startseite aus ist wieder alles zu`);
  await p.goto(BASE + 'kalender.html'); await p.locator('a[href="geheimnis.html#offen"]').evaluate(a => a.click()); await p.waitForSelector('.hero.show'); check(!(await p.locator('#start').isVisible()), `${name}: zurück vom Kalender ist die Seite frei`); await p.waitForTimeout(1500); await shot('4-wieder');
  await abenteuer(p, name, shot); check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: nichts ragt seitlich heraus`); await p.reload();
  await p.click('#btnSound'); check(await p.locator('#btnSound').getAttribute('aria-pressed') === 'true', `${name}: erster Tipp startet die Musik`);
  await p.click('#btnSound'); check(await p.locator('#btnSound').getAttribute('aria-pressed') === 'false', `${name}: zweiter Tipp schaltet sie aus`);
  await p.locator('#nochmal').click(); await p.waitForSelector('#start', { state: 'visible' }); check(!(await titel()) && await offen() === '1', `${name}: noch einmal lüften geht, der Film bleibt frei`);
  check(await p.locator('.sterne .an').count() === 0, `${name}: und der Berg beginnt von vorn`); await p.locator('#go').dispatchEvent('click'); await p.waitForTimeout(17000); check(await p.locator('#eis').isVisible() && !(await titel()) && /Wischt überall/.test(await p.locator('.bubble').innerText()), `${name}: ohne Wischen bleibt es zu, Flocke erinnert`);
  check(!errs.length, `${name}: keine Fehler ${errs.join(' | ')}`); await ctx.close();
}
/* Die fünf Abenteuer: erst alle ziehen und tippen, wie es die Kinder tun */
async function abenteuer(p, name, shot) {
  await p.locator('#down').click(); await p.waitForTimeout(1200); await shot('5-berg');
  check(await p.locator('.ort').count() === 5 && await p.locator('.sterne .an').count() === 0, `${name}: fünf Abenteuer am Berg, noch kein Stern`);
  check(await p.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect().top; return y('#berg') < y('.when') && y('.when') < y('.story') && y('.story') < y('.trau') && y('.trau') < y('.eltern'); }) && !(await p.locator('.eltern dl').isVisible()), `${name}: erst Abenteuer, dann Tage, dann Spiele, die Daten für die Eltern zugeklappt`);
  const pt = (x, y) => p.evaluate(([x, y]) => { const q = new DOMPoint(x, y).matrixTransform(document.querySelector('svg.szene').getScreenCTM()); return [q.x, q.y]; }, [x, y]);
  const zieh = async (a, b) => { await p.mouse.move(...await pt(...a)); await p.mouse.down(); await p.mouse.move(...await pt(...b), { steps: 14 }); await p.mouse.up(); }, tipp = async (x, y) => p.mouse.click(...await pt(x, y));
  const TUN = {
    gondel: () => zieh([110, 330], [470, 200]),
    fondue: async () => { await zieh([70, 424], [300, 320]); await p.waitForTimeout(1100); for (const x of [138, 460, 528]) { await tipp(x, 424); await p.waitForTimeout(1100); } },
    sauna: async () => { for (let i = 0; i < 7; i++) await tipp(360, 300); },
    schlafen: async () => { for (let i = 0; i < 4; i++) await tipp(80, 300); },
    nordlicht: async () => { for (const y of [180, 120, 220, 150]) await zieh([10, y], [590, y - 40]); }
  };
  const passt = () => p.evaluate(() => [...document.querySelectorAll('#abenteuer .abtext, #abZu, .geschafft #abWeiter')].every(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; }) && (r => r.width >= 190 && r.height >= 190)(document.querySelector('svg.szene').getBoundingClientRect()));
  await p.locator('.ort button').first().dispatchEvent('click'); let n = 0;
  for (const [id, tun] of Object.entries(TUN)) {
    await p.waitForTimeout(500); let ok = await passt(); await shot(`6-${id}-a`); check(!(await p.locator('.geschafft').count()), `${name}: ${id} wartet aufs Mitmachen`);
    await tun(); await p.waitForSelector('.geschafft', { timeout: 6000 }); await p.waitForTimeout(1300); ok = ok && await passt(); await shot(`6-${id}-b`); n++;
    check(ok && await p.locator('.sterne .an').count() === n, `${name}: ${id} klappt, passt auf den Bildschirm und gibt einen Stern`);
    if (n === 1) { await p.goBack(); check(!(await p.locator('#abenteuer').isVisible()) && await p.locator('.hero.show').count() === 1, `${name}: Zurück-Taste führt zum Berg`); await p.waitForTimeout(300); await shot('7-berg-1'); await p.locator('.ort button').nth(1).dispatchEvent('click'); }
    else await p.locator('#abWeiter').click();
  }
  await p.locator('#abenteuer').waitFor({ state: 'hidden' }); await p.waitForTimeout(900); await shot('7-berg-alle'); check(await p.locator('#bergWeiter').isVisible(), `${name}: alle fünf Sterne, weiter zu den Tagen`);
  await p.locator('#bergWeiter').click(); await p.waitForTimeout(1300); await shot('8-tage'); const erst = await p.locator('#flockeSagt').innerText(); await p.locator('#fragt').click(); check(await p.locator('#flockeSagt').innerText() !== erst, `${name}: Flocke erzählt mehr`);
  check(await p.evaluate(() => { document.getElementById('wann').scrollIntoView(); return document.querySelector('.when .weiter').getBoundingClientRect().bottom <= innerHeight; }), `${name}: Tage, Iglu und beide Knöpfe passen auf einen Bildschirm`); await shot('8-tage');
  for (const [von, ziel] of [['.when', 'wer'], ['.story', 'trau']]) { await p.locator(von + ' .weiter').click(); await p.waitForTimeout(1300); await shot('8-' + ziel); check(await p.evaluate(z => Math.abs(document.getElementById(z).getBoundingClientRect().top) < 3, ziel), `${name}: „Weiter“ führt zu ${ziel}`); }
  check(await p.locator('#baustelle .stein.leer').count() === 52 && await p.locator('#baustelle img').count() === 0 && await p.evaluate(() => (document.getElementById('wann').scrollIntoView(), document.querySelector('.trau').getBoundingClientRect().top >= innerHeight - 2)), `${name}: Iglu ist noch im Bau, der Grinch schaut nicht herein`);
  await p.locator('.trau').scrollIntoViewIfNeeded(); await kitzeln(p, name, shot);
  await p.locator('.eltern summary').click(); check(await p.locator('.eltern a').count() === 2 && await p.locator('.eltern dl').isVisible(), `${name}: Daten für die Eltern klappen auf`);
  await p.locator('.fam').scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await p.screenshot({ path: `${SHOTS}/geheimnis-${name}-9-ganz.png`, fullPage: true });
}
/* Mit der Feder streichen, dann noch einmal mit der Tastatur: Er niest erst, wenn die Anzeige voll ist, und danach geht es von vorn los */
async function kitzeln(p, name, shot) {
  const sagt = () => p.locator('#grinchSagt').innerText(), niest = () => p.waitForFunction(() => /TSCHI/.test(document.getElementById('grinchSagt').textContent), null, { timeout: 6000 });
  await p.locator('#grinch').scrollIntoViewIfNeeded(); await p.waitForTimeout(300); const r = await p.locator('#grinch').boundingBox(); let zuege = 0;
  for (; zuege < 60 && !/Ha…/.test(await sagt()); zuege++) { await p.mouse.move(r.x + r.width * (zuege % 2 ? .3 : .6), r.y + r.height * .5, { steps: 10 }); if (!zuege) await p.mouse.down(); if (zuege === 6) await shot('10-lacht'); }
  await p.mouse.up(); check(zuege > 5 && zuege < 60, `${name}: Grinch lacht erst und holt dann Luft (${zuege} Striche)`);
  await niest(); await p.waitForTimeout(600); await shot('10-hatschi'); check(await p.locator('.gschnee svg').count() > 9, `${name}: Grinch niest, Schnee fliegt über die Seite`);
  await p.waitForFunction(() => /Gesundheit/.test(document.getElementById('grinchSagt').textContent)); await p.waitForTimeout(700); await shot('10-danach'); await p.waitForTimeout(3200);
  await p.locator('#grinch').focus(); for (let i = 0; i < 12 && !/Ha…/.test(await sagt()); i++) await p.keyboard.press('Enter'); await niest(); check(true, `${name}: und mit Enter noch einmal`);
  await p.waitForTimeout(6500); check(await p.locator('.gschnee').count() === 0, `${name}: der Schnee ist wieder weg`);
}
/* Mit Tastatur, ohne Bewegung, auf kleinen und queren Handys und dem Tablet */
async function tasten(b, name, W, H) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }), p = await ctx.newPage(); p.setDefaultTimeout(15000); let ok = true;
  await p.goto(BASE + 'geheimnis.html#offen'); await p.waitForSelector('.hero.show'); await p.locator('#berg').scrollIntoViewIfNeeded(); await p.evaluate(() => document.getElementById('berg').scrollIntoView()); await p.waitForTimeout(400); await p.screenshot({ path: `${SHOTS}/geheimnis-${name}-5-berg.png` });
  check(await p.evaluate(() => { const r = [...document.querySelectorAll('.ort button')].map(e => e.getBoundingClientRect()); return r.every((a, i) => a.left >= 0 && a.right <= innerWidth && r.every((b, k) => k <= i || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top)); }), `${name}: Abenteuer überlappen nicht`);
  await p.locator('.ort button').first().dispatchEvent('click');
  for (let s = 0; s < 5; s++) {
    for (let i = 0; i < 12 && !(await p.locator('.geschafft').count()); i++) { const d = p.locator('.ding:not(.weg)').first(); if (await d.count()) { await d.focus(); await p.keyboard.press('Enter'); } await p.waitForTimeout(60); }
    await p.waitForSelector('.geschafft', { timeout: 5000 }); ok = ok && await p.evaluate(() => { const a = document.querySelector('.abtext').getBoundingClientRect(), z = document.querySelector('svg.szene').getBoundingClientRect(); return a.bottom <= innerHeight + 1 && a.right <= innerWidth + 1 && z.height > 150; });
    if (s === 3) await p.screenshot({ path: `${SHOTS}/geheimnis-${name}-6-schlafen.png` }); await p.locator('#abWeiter').click(); await p.waitForTimeout(80);
  }
  await p.locator('#bergWeiter').waitFor(); check(ok, `${name}: alle Abenteuer gehen mit Enter und passen hin`); check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: nichts ragt heraus`); await ctx.close();
}
/* Wie am echten Handy: Finger statt Maus, „Bewegung reduzieren“ an, Adressleiste fährt mittendrin ein */
async function finger(b, name, reducedMotion) {
  const W = 390, H = 760, ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, reducedMotion }), p = await ctx.newPage(); p.setDefaultTimeout(15000);
  const frei = () => p.evaluate(() => { const c = document.getElementById('eis'), a = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, t = 0; for (let i = 3; i < a.length; i += 400) { t++; if (a[i] < 60) n++; } return n / t; });
  await p.goto(BASE + 'geheimnis.html'); await p.locator('#go').dispatchEvent('click'); await p.waitForTimeout(1500);
  check(await p.locator('#eis').isVisible() && !(await p.locator('.hero.show').count()), `${name}: Eisfenster ist da`);
  const cdp = await ctx.newCDPSession(p), tipp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const zug = async y => { await tipp('touchStart', 10, y); for (let i = 1; i <= 10; i++) { await tipp('touchMove', 10 + i * 37, y); await p.waitForTimeout(20); } await tipp('touchEnd'); };
  const vor = await frei(); check(vor === 0, `${name}: anfangs ganz zugefroren`); await zug(H * .2); await p.waitForTimeout(100); const nach = await frei(); check(nach > vor + .04, `${name}: Finger wischt Eis weg (${vor.toFixed(2)} auf ${nach.toFixed(2)})`);
  await p.setViewportSize({ width: W, height: H + 56 }); await p.waitForTimeout(200); check(await frei() > nach - .02, `${name}: Adressleiste friert nichts wieder zu`);
  for (let r = 0; r < 15 && !(await p.locator('#eis.weg').count()); r++) await zug(H * (.03 + r * .072));
  await p.waitForSelector('.hero.show'); check(await p.evaluate(() => localStorage.getItem('geheimnis:offen')) === '1', `${name}: danach offen und gemerkt`);
  await p.locator('#berg').evaluate(e => e.scrollIntoView()); await p.locator('.ort button').first().dispatchEvent('click'); await p.waitForTimeout(400); const q = await p.evaluate(() => [[110, 330], [480, 200]].map(([x, y]) => { const r = new DOMPoint(x, y).matrixTransform(document.querySelector('svg.szene').getScreenCTM()); return [r.x, r.y]; }));
  await tipp('touchStart', ...q[0]); for (let i = 1; i <= 12; i++) { await tipp('touchMove', q[0][0] + (q[1][0] - q[0][0]) * i / 12, q[0][1] + (q[1][1] - q[0][1]) * i / 12); await p.waitForTimeout(20); } await tipp('touchEnd'); await p.waitForSelector('.geschafft', { timeout: 5000 }).catch(() => {}); check(await p.locator('.geschafft').count() === 1, `${name}: Finger zieht die Gondel hinauf`); await ctx.close();
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' }); let b;
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch (_) {} await new Promise(r => setTimeout(r, 100)); }
    b = await chromium.launch();
    const r = await Promise.allSettled([lauf(b, 'computer', { viewport: { width: 1280, height: 800 } }), lauf(b, 'handy', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })]);
    r.push(...await Promise.allSettled([finger(b, 'finger', 'no-preference'), finger(b, 'finger, wenig Bewegung', 'reduce'), tasten(b, 'klein', 320, 568), tasten(b, 'quer', 844, 390), tasten(b, 'tablet', 820, 1180)]));
    r.forEach(x => { if (x.status === 'rejected') { console.error(String(x.reason)); fehler++; } });
  } catch (e) { console.error(e); fehler++; } finally { if (b) await b.close(); srv.kill(); }
  console.log(fehler ? `${fehler} Fehler` : 'alles ok'); process.exit(fehler ? 1 : 0);
})();
