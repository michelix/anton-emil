/* Pack-Memory (was kommt in den Rucksack?): Logik, im Browser als window.Memory
   Stufen: 4x4, 4x5, 4x6, 5x6, danach immer 6x6 (18 Paare = alle Bilder).
   Ein Herz kostet nur ein Fehler, den man hätte vermeiden können:
   die zweite Karte war schon einmal offen, oder die passende Karte zur ersten war schon einmal offen. */
(function (root) {
  const THINGS = ['stiefel', 'skihose', 'schianzug', 'muetze', 'handschuhe', 'socken', 'unterwaesche', 'handtuch', 'rucksack'];
  const IDS = THINGS.flatMap(t => [t + '-a', t + '-b']);   // jedes Ding in zwei Varianten (Farbe/Form)
  const GRIDS = [[4, 4], [4, 5], [4, 6], [5, 6], [6, 6]];
  const LIVES = 5, MAX_LIVES = 5;
  const grid = level => GRIDS[Math.min(level, GRIDS.length) - 1];
  const pairs = level => { const [a, b] = grid(level); return a * b / 2; };
  function shuffle(arr, rand) {
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
  }
  function newGame(rand, level = 1) {
    const ids = shuffle(IDS.slice(), rand).slice(0, pairs(level));
    const deck = shuffle(ids.concat(ids), rand);
    return { level, cards: deck.map(id => ({ id, open: false, done: false, seen: false })), first: null, moves: 0, busy: false, slip: false };
  }
  function flip(st, i) {
    const c = st.cards[i];
    if (!c || st.busy || c.open || c.done) return 'ignored';
    c.open = true;
    if (st.first === null) { st.first = i; st.slip = false; return 'first'; }
    const fi = st.first, a = st.cards[fi]; st.first = null; st.moves++;
    if (a.id === c.id) { a.done = c.done = true; a.open = c.open = false; a.seen = c.seen = true; st.slip = false; return 'match'; }
    const partnerSeen = st.cards.some((x, j) => j !== fi && x.id === a.id && x.seen);
    st.slip = c.seen || partnerSeen;
    a.seen = c.seen = true;
    st.busy = true; return 'miss';
  }
  function cover(st) { st.cards.forEach(c => { if (!c.done) c.open = false; }); st.first = null; st.busy = false; }
  const won = st => st.cards.every(c => c.done);
  const Memory = { IDS, GRIDS, LIVES, MAX_LIVES, grid, pairs, newGame, flip, cover, won };
  if (typeof module !== 'undefined' && module.exports) module.exports = Memory; else root.Memory = Memory;
})(this);
