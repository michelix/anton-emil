/* Comic-Memory: Logik, im Browser als window.Memory */
(function (root) {
  const IDS = ['flocke', 'grinch', 'christkind', 'iglu', 'familie', 'geschenk'];
  function newGame(rand) {
    const ids = IDS.concat(IDS);
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    return { cards: ids.map(id => ({ id, open: false, done: false })), first: null, moves: 0, busy: false };
  }
  function flip(st, i) {
    const c = st.cards[i];
    if (!c || st.busy || c.open || c.done) return 'ignored';
    c.open = true;
    if (st.first === null) { st.first = i; return 'first'; }
    const a = st.cards[st.first]; st.first = null; st.moves++;
    if (a.id === c.id) { a.done = c.done = true; a.open = c.open = false; return 'match'; }
    st.busy = true; return 'miss';
  }
  function cover(st) { st.cards.forEach(c => { if (!c.done) c.open = false; }); st.first = null; st.busy = false; }
  const won = st => st.cards.every(c => c.done);
  const Memory = { IDS, newGame, flip, cover, won };
  if (typeof module !== 'undefined' && module.exports) module.exports = Memory; else root.Memory = Memory;
})(this);
