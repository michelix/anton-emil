/* Rekorde je Spieler, im Browser als window.Core */
(function (root) {
  const key = (game, player) => `spiele:${game}:${player}`;
  function memoryStore() { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; }
  function safeStore(win) {
    try { const s = win.localStorage; const t = '__t'; s.setItem(t, '1'); s.removeItem && s.removeItem(t); return s; }
    catch (_) { return memoryStore(); }
  }
  function getBest(store, game, player) {
    const v = store.getItem(key(game, player));
    return v === null || v === undefined || v === '' || isNaN(+v) ? null : +v;
  }
  function saveScore(store, game, player, value, mode) {
    const old = getBest(store, game, player);
    const isNew = old === null || (mode === 'high' ? value > old : value < old);
    if (isNew) { try { store.setItem(key(game, player), value); } catch (_) { /* Speicher voll: Ergebnis trotzdem melden */ } }
    return { best: isNew ? value : old, isNew };
  }
  const Core = { getBest, saveScore, safeStore };
  if (typeof module !== 'undefined' && module.exports) module.exports = Core; else root.Core = Core;
})(this);
