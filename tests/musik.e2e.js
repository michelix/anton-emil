/* Musik an den Übergängen: blendet aus, wechselt und kommt wieder. node tests/musik.e2e.js (eigener Server) */
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
const PORT = 8900 + Math.floor(Math.random() * 90), BASE = `http://127.0.0.1:${PORT}/`;
let fehler = 0; const check = (ok, n) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}`); if (!ok) fehler++; };
const code = p => p.evaluate(() => [260614552, 257634587].map(z => { for (let i = 0; i < 1e5; i++) { const s = String(i).padStart(5, '0'); if ([...s].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0) + 11) >>> 0, 7) === z) return s; } }).join(''));
/* ios: Lautstärke lässt sich dort nicht verstellen, sie bleibt immer 1 */
async function lauf(b, name, ios) {
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 } }), errs = [];
  await ctx.addInitScript(ios => {
    if (ios) Object.defineProperty(HTMLMediaElement.prototype, 'volume', { get: () => 1, set() {} });
    const A = window.Audio; window.Audio = function (s) { return (window.__bgm = new A(s)); };
  }, ios);
  const p = await ctx.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => errs.push(String(e)));
  const ist = () => p.evaluate(() => ({ an: !__bgm.paused, src: __bgm.src.split('/').pop(), v: __bgm.volume, t: __bgm.currentTime }));
  const wird = async (datei, v, text, ms = 6000) => {
    const ok = await p.waitForFunction(([d, v, ios]) => datei(d) && (ios || Math.abs(__bgm.volume - v) < .02), [datei, v, ios], { timeout: ms }).then(() => 1, () => 0);
    check(ok, `${name}: ${text} ${ok ? '' : JSON.stringify(await ist())}`);
  };
  const still = async (text, ms = 3000) => check(await p.waitForFunction(() => __bgm.paused, null, { timeout: ms }).then(() => 1, () => 0), `${name}: ${text}`);
  await ctx.addInitScript(() => { window.datei = d => !__bgm.paused && __bgm.src.includes(d); });

  await p.goto(BASE); await p.locator('#go').dispatchEvent('click'); await wird('snow-queen', .6, 'Rätselmusik beginnt');
  await p.keyboard.press('Tab'); for (let i = 0; i < 4; i++) { await p.waitForTimeout(400); await p.evaluate(() => document.getElementById('weiter').click()); }
  await p.locator('#tipp').evaluate(e => e.click()); for (const z of await code(p)) await p.locator('#tasten button', { hasText: z }).evaluate(e => e.click());
  await p.locator('.open-btn').evaluate(e => e.click());
  await still('Code stimmt: Rätselmusik blendet aus', 2500); await p.waitForFunction(() => document.getElementById('gift').classList.contains('auf')); check(!(await ist()).an, `${name}: Schloss springt in der Stille auf`);
  await wird('frost-waltz', .25, 'danach leise der Festwalzer', 9000); await p.waitForFunction(() => document.getElementById('gift').classList.contains('bereit'));
  await p.locator('#tipp').evaluate(e => e.click()); await wird('frost-waltz', .6, 'Geschenk offen: Walzer wird groß', 2600); await still('vor der nächsten Seite ausgeblendet', 5000);
  await p.waitForURL('**/geheimnis.html'); await p.waitForSelector('#startTitle'); await p.waitForTimeout(400);

  await p.locator('#go').dispatchEvent('click'); await wird('frost-waltz', .3, 'beim Eiswischen leise');
  await p.waitForTimeout(2500); await p.mouse.move(1, 24); await p.mouse.down(); for (let r = 0; r < 14 && !(await p.locator('#eis.weg').count()); r++) { const y = 800 * (.03 + r * .072); await p.mouse.move(r % 2 ? 1199 : 1, y, { steps: 2 }); await p.mouse.move(r % 2 ? 1 : 1199, y, { steps: 8 }); } await p.mouse.up();
  await still('Eis weg: kurz still', 3000); await wird('frost-waltz', .6, 'Überraschung: Walzer groß'); check((await ist()).t < 5, `${name}: Walzer beginnt dafür von vorn`);
  await p.evaluate(() => document.querySelector('#wege button').click()); await wird('frost-waltz', .27, 'im Abenteuer leiser'); await p.evaluate(() => document.getElementById('abZu').click()); await wird('frost-waltz', .6, 'danach wieder normal');
  await p.click('#btnSound'); check(!(await ist()).an, `${name}: Musik-Knopf wirkt sofort`); await p.click('#btnSound'); await wird('frost-waltz', .6, 'und wieder an');

  await p.goto(BASE + 'spiele.html'); await p.evaluate(() => localStorage.setItem('spielecke-musik', 'an')); await p.locator('[data-player="anton"]').click(); await wird('sugar-plum', .45, 'Spielecke');
  await p.evaluate(() => Musik.spiele('karte')); await p.waitForTimeout(150); const mitte = await ist(); check(mitte.src.includes('sugar') && (ios || mitte.v < .45), `${name}: altes Stück blendet erst aus`);
  await wird('snow-queen', .6, 'dann die Karte'); await p.evaluate(() => { Musik.spiele('memory'); Musik.spiele('iglu'); Musik.spiele('karte'); }); await p.waitForTimeout(1500); await wird('snow-queen', .6, 'schnelles Hin und Her endet richtig');
  await p.evaluate(() => { document.getElementById('end').hidden = false; }); await wird('snow-queen', .24, 'Ergebnis-Fenster: leiser'); await p.evaluate(() => { document.getElementById('end').hidden = true; }); await wird('snow-queen', .6, 'danach normal');
  await p.evaluate(() => Musik.still(true)); await still('Film: Musik blendet aus', 1500); await p.evaluate(() => Musik.still(false)); await wird('snow-queen', .6, 'nach dem Film wieder da');
  check(!errs.length, `${name}: keine Fehler ${errs.join(' | ')}`); await ctx.close();
}
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' }); await new Promise(r => setTimeout(r, 700));
  const b = await chromium.launch();
  try { await Promise.all([lauf(b, 'computer', false), lauf(b, 'iphone', true)]); } catch (e) { check(false, String(e)); } finally { await b.close(); srv.kill(); }
  process.exit(fehler ? 1 : 0);
})();
