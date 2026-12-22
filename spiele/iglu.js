/* Flockes Iglu-Baustelle: Regeln ohne Zeichnen, im Browser als window.Iglu.
   Schneebrocken fallen ins Feld, jede volle Reihe wird ein Ring am Iglu. */
(function (root) {
  const COLS = 7, ROWS = 10, HEARTS = 3, SHOVEL = 4;   // SHOVEL = Reihen, die Flocke bei zu hohem Stapel freischaufelt
  const SHAPES = {
    krume: [[0, 0]],
    paar: [[0, 0], [1, 0]],
    balken: [[0, 0], [1, 0], [2, 0]],
    ecke: [[0, 0], [0, 1], [1, 1]],
    klotz: [[0, 0], [1, 0], [0, 1], [1, 1]],
    schale: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]]
  };
  const COLOR = { krume: 'eis', paar: 'beere', balken: 'minze', ecke: 'honig', klotz: 'eis', schale: 'beere' };
  const EASY = ['krume', 'paar', 'paar', 'balken', 'ecke', 'ecke'];
  // fall = Sekunden je Kästchen; bag = Brocken, die gemischt nacheinander kommen; wind = Sekunden zwischen zwei Böen
  const ROUNDS = [
    { name: 'Schneehöhle', goal: 4, fall: 1, bag: EASY },
    { name: 'Iglu', goal: 6, fall: .85, bag: [...EASY, 'klotz'] },
    { name: 'Windnacht', goal: 8, fall: .8, bag: [...EASY, 'klotz'], wind: 7, night: true },
    { name: 'Glatteis', goal: 10, fall: .7, bag: [...EASY, 'krume', 'klotz', 'schale'] },
    { name: 'Eispalast', goal: 12, fall: .5, bag: [...EASY, 'krume', 'klotz', 'schale'] }
  ];
  const width = cells => Math.max(...cells.map(c => c[0])) + 1;
  const height = cells => Math.max(...cells.map(c => c[1])) + 1;
  const turn = cells => { const h = height(cells); return cells.map(([x, y]) => [h - 1 - y, x]); };
  const emptyRow = () => Array(COLS).fill(null);

  function draw(g) {
    if (!g.bag.length) {
      g.bag = ROUNDS[g.round - 1].bag.slice();
      for (let i = g.bag.length - 1; i > 0; i--) { const j = Math.floor(g.rand() * (i + 1)); [g.bag[i], g.bag[j]] = [g.bag[j], g.bag[i]]; }
    }
    return g.bag.pop();
  }
  const fits = (g, cells, px, py) => cells.every(([x, y]) => {
    const cx = px + x, cy = py + y;
    return cx >= 0 && cx < COLS && cy >= 0 && cy < ROWS && !g.grid[cy][cx];
  });
  function newRound(round, rand = Math.random) {
    const g = { round, rand, goal: ROUNDS[round - 1].goal, rings: 0, hearts: HEARTS, grid: Array.from({ length: ROWS }, emptyRow), bag: [], piece: null, next: null };
    g.next = draw(g);
    spawn(g);
    return g;
  }
  // Neuer Brocken oben; ist dort kein Platz, schaufelt Flocke unten frei (ein Herz)
  function spawn(g) {
    const kind = g.next, cells = SHAPES[kind].map(c => c.slice());
    const x = Math.floor((COLS - width(cells)) / 2);
    let shoveled = false;
    if (!fits(g, cells, x, 0)) {
      shoveled = true; g.hearts--;
      g.grid = [...Array.from({ length: SHOVEL }, emptyRow), ...g.grid.slice(0, ROWS - SHOVEL)];
    }
    g.next = draw(g);
    g.piece = { kind, color: COLOR[kind], cells, x, y: 0 };
    return shoveled;
  }
  function move(g, dx, dy = 0) {
    const p = g.piece;
    if (!p || !fits(g, p.cells, p.x + dx, p.y + dy)) return false;
    p.x += dx; p.y += dy; return true;
  }
  // Dreht um die Mitte; an Wand oder Stapel rückt der Brocken ein Stück zur Seite
  function rotate(g) {
    const p = g.piece; if (!p) return false;
    const cells = turn(p.cells);
    const x = p.x + Math.floor((width(p.cells) - width(cells)) / 2), y = p.y + Math.floor((height(p.cells) - height(cells)) / 2);
    for (const [kx, ky] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, -2]]) {
      if (fits(g, cells, x + kx, y + ky)) { p.cells = cells; p.x = x + kx; p.y = y + ky; return true; }
    }
    return false;
  }
  function landY(g) { const p = g.piece; let y = p.y; while (fits(g, p.cells, p.x, y + 1)) y++; return y; }
  const grounded = g => !!g.piece && !fits(g, g.piece.cells, g.piece.x, g.piece.y + 1);
  /* Brocken festsetzen. Liefert die vollen Reihen (für die Animation) und was dadurch passiert ist. */
  function land(g) {
    const p = g.piece;
    p.y = landY(g);
    p.cells.forEach(([x, y]) => { g.grid[p.y + y][p.x + x] = p.color; });
    const rows = [];
    g.grid.forEach((r, y) => { if (r.every(Boolean)) rows.push({ y, cells: r.slice() }); });
    if (rows.length) {
      const rest = g.grid.filter(r => !r.every(Boolean));
      g.grid = [...Array.from({ length: rows.length }, emptyRow), ...rest];
      g.rings = Math.min(g.goal, g.rings + rows.length);
    }
    g.piece = null;
    const won = g.rings >= g.goal;
    const shoveled = won ? false : spawn(g);
    return { rows, won, shoveled, lost: g.hearts <= 0 };
  }
  const Iglu = { COLS, ROWS, HEARTS, SHOVEL, SHAPES, COLOR, ROUNDS, newRound, move, rotate, landY, grounded, land, turn, width, height };
  if (typeof module !== 'undefined' && module.exports) module.exports = Iglu; else root.Iglu = Iglu;
})(this);
