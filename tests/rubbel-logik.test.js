const test = require('node:test'); const assert = require('node:assert');
const R = require('../spiele/rubbel-logik.js');
const zufall = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const typen = ev => ev.map(e => e.typ);
// Rubbelt ein Ding in engen Bahnen frei
function rubbel(st, d) { let ev = []; for (let y = -d.r; y <= d.r; y += 35) ev = ev.concat(R.wische(st, d.x - d.r, d.y + y, d.x + d.r, d.y + y)); return ev; }
const geschenke = st => st.dinge.filter(d => d.art === 'geschenk');

test('jede dritte Runde ist eine Jagd, sonst werden es mehr Geschenke', () => {
  assert.deepStrictEqual([1, 2, 3, 4, 5, 6].map(l => R.plan(l).boss), [false, false, true, false, false, true]);
  assert.strictEqual(R.plan(1).geschenke, 3); assert.strictEqual(R.plan(1).grinche, 0); assert.strictEqual(R.plan(2).grinche, 1);
  assert.ok(R.plan(8).geschenke > R.plan(1).geschenke); assert.ok(R.plan(40).geschenke <= 7);
});
test('alles liegt im Feld, nichts überdeckt sich, jede Spur ist da', () => {
  for (const [w, h] of [[800, 1100], [1200, 760]]) for (let s = 1; s < 60; s++) for (const l of [1, 5, 8, 20]) {
    const st = R.neu(l, w, h, zufall(s));
    st.dinge.forEach((d, i) => {
      assert.ok(d.x > d.r && d.y > d.r && d.x < w - d.r && d.y < h - d.r);
      st.dinge.slice(i + 1).forEach(e => assert.ok(Math.hypot(d.x - e.x, d.y - e.y) > d.r + e.r - 30, `Runde ${l}, Samen ${s}`));
      assert.ok(d.spur.length >= 2, `Spur in Runde ${l}, Samen ${s}`);
    });
  }
});
test('Rubbeln kühlt nur bei neuem Eis', () => {
  const st = R.neu(1, 800, 1100, zufall(3)); st.dinge = [{ art: 'geschenk', x: 700, y: 1000, r: 68, spur: [] }];
  R.wische(st, 100, 100, 400, 100); const w = st.warm; assert.ok(w < 100);
  R.wische(st, 100, 100, 400, 100); assert.strictEqual(st.warm, w);
});
test('Funde kurz hintereinander geben Kombo und Feuerhand, alle Geschenke beenden die Runde', () => {
  const st = R.neu(1, 800, 1100, zufall(5)), [a, b, c] = geschenke(st);
  let f = rubbel(st, a).find(e => e.typ === 'geschenk'); assert.strictEqual(f.wert, 100); assert.strictEqual(st.feuer, 1);
  const ev = rubbel(st, b); f = ev.find(e => e.typ === 'geschenk'); assert.strictEqual(f.wert, 200);
  assert.ok(typen(ev).includes('feuer')); assert.ok(R.handgroesse(st) > R.HAND);
  R.wische(st, 10, 10, 11, 10); st.warm = 50; R.wische(st, 10, 1090, 790, 1090); assert.ok(st.warm >= 50, 'Feuerhand kühlt nicht aus');
  if (!c.weg) assert.ok(typen(rubbel(st, c)).includes('fertig')); assert.ok(st.fertig);
});
test('nach 6 Sekunden ist die Kombo weg', () => {
  const st = R.neu(1, 800, 1100, zufall(5)), [a, b] = geschenke(st); rubbel(st, a);
  for (let i = 0; i < 70; i++) R.tick(st, .1);
  assert.strictEqual(rubbel(st, b).find(e => e.typ === 'geschenk').kombo, 1);
});
test('Grinch: rechtzeitig gekitzelt verschwindet er, sonst friert er zu', () => {
  const grinch = () => { const st = R.neu(2, 800, 1100, zufall(9)); const d = st.dinge.find(x => x.art === 'grinch'); st.dinge = [d, { art: 'geschenk', x: -500, y: -500, r: 68, spur: [] }]; return [st, d]; };
  let [st, d] = grinch(); let ev = rubbel(st, d); assert.ok(typen(ev).includes('wach'));
  for (let i = 0; i < 6 && !d.weg; i++) ev = ev.concat(R.wische(st, d.x - 80, d.y, d.x + 80, d.y), R.wische(st, d.x + 80, d.y, d.x - 80, d.y));
  assert.ok(typen(ev).includes('gekitzelt'));
  [st, d] = grinch(); d.wach = .1; R.wische(st, d.x, d.y, d.x + 1, d.y); assert.ok(R.istFrei(st, d.x, d.y));
  ev = R.tick(st, .2); assert.ok(typen(ev).includes('gepustet')); assert.ok(!R.istFrei(st, d.x, d.y)); assert.ok(!d.weg);
});
test('Jagd: dreimal kitzeln fängt den Grinch', () => {
  const st = R.neu(3, 800, 1100, zufall(4)), d = st.dinge[0]; let ev = [];
  for (let i = 0; i < 60 && !d.weg; i++) { ev = ev.concat(R.wische(st, d.x - 70, d.y, d.x + 70, d.y), R.wische(st, d.x + 70, d.y, d.x - 70, d.y)); st.warm = 100; }
  assert.deepStrictEqual(typen(ev).filter(t => ['treffer', 'gefangen', 'fertig'].includes(t)), ['treffer', 'treffer', 'gefangen', 'fertig']);
});
test('der gejagte Grinch bleibt im Feld', () => {
  const st = R.neu(9, 1200, 760, zufall(8)), d = st.dinge[0];
  for (let i = 0; i < 3000; i++) { R.tick(st, .05); st.warm = 100; assert.ok(d.x >= d.r && d.x <= 1200 - d.r && d.y >= d.r && d.y <= 760 - d.r); }
});
test('kalte Hände stoppen, Kakao wärmt', () => {
  const st = R.neu(1, 800, 1100, zufall(2)); st.warm = .01; assert.deepStrictEqual(typen(R.tick(st, 1)), ['kalt']);
  assert.deepStrictEqual(R.wische(st, 0, 0, 500, 500), []); R.kakao(st); assert.strictEqual(st.warm, R.KAKAO); assert.ok(!st.kalt);
});
test('Ränge steigen mit den Runden', () => {
  assert.strictEqual(R.rang(0).name, 'Frostnase'); assert.strictEqual(R.rang(4).name, 'Eis-Spürnase'); assert.deepStrictEqual(R.rang(4).nach, { name: 'Eis-Detektiv', fehlt: 1 }); assert.strictEqual(R.rang(30).nach, null);
});
// Wer in Bahnen sucht und jeder gefundenen Spur folgt, schafft die ersten Runden mit dem einen Kakao fast immer
test('Runde 1 und 2 sind mit Spurenlesen gut machbar', () => {
  for (const l of [1, 2]) {
    let ok = 0;
    for (let s = 1; s <= 40; s++) {
      const st = R.neu(l, 800, 1100, zufall(s * 77)); let kakao = true;
      const geh = (x0, y0, x, y) => { R.wische(st, x0, y0, x, y); R.tick(st, Math.max(.05, Math.hypot(x - x0, y - y0) / 800)); if (st.kalt && kakao) { kakao = false; R.kakao(st); } };
      for (let y = 60; y < 1100 && !st.fertig && !st.kalt; y += 200) for (let x = 0; x < 800 && !st.fertig; x += 40) {
        geh(x, y, x + 40, y);
        for (const d of geschenke(st)) if (!d.weg && d.spur.some(p => p.da)) { for (const p of d.spur.slice().reverse()) geh(p.x, p.y, p.x + 1, p.y); rubbel(st, d); R.tick(st, 1); }
      }
      if (st.fertig) ok++;
    }
    assert.ok(ok >= 32, `Runde ${l}: ${ok} von 40`);
  }
});
