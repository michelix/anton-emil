/* Iglu bauen: Logik in normierten Koordinaten 0..1, im Browser als window.Iglu */
(function (root) {
  const GOAL = 20, ROWS = [6, 5, 4, 3, 2];
  const caught = (bearX, bearW, itemX, itemW) => Math.abs(bearX - itemX) < (bearW + itemW) / 2;
  const apply = (blocks, kind) => (kind === 'block' ? Math.min(GOAL, blocks + 1) : Math.max(0, blocks - 1));
  function rows(blocks) { let left = blocks; return ROWS.map(n => { const r = Math.min(n, Math.max(0, left)); left -= r; return r; }); }
  const Iglu = { GOAL, ROWS, caught, apply, rows };
  if (typeof module !== 'undefined' && module.exports) module.exports = Iglu; else root.Iglu = Iglu;
})(this);
