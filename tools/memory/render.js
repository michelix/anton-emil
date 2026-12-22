/* Rendert karten.html zu img/memory/<id>.jpg (300x400) */
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1800, height: 1200 } });
  await p.goto('file://' + path.join(__dirname, 'karten.html')); await p.waitForTimeout(300);
  for (const id of Object.keys(require('./karten.js')))
    await p.locator('#' + id).screenshot({ path: path.resolve(__dirname, '../../img/memory/' + id + '.jpg'), type: 'jpeg', quality: 86 });
  await p.locator('#kachel').screenshot({ path: path.resolve(__dirname, '../../img/memory-kachel.jpg'), type: 'jpeg', quality: 86 });
  await p.screenshot({ path: process.argv[2] || '/tmp/karten-uebersicht.png', fullPage: true });
  await b.close();
})();
