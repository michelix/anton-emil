/* Schneeballschlacht: Logik, im Browser als window.Schneeball */
(function (root) {
  const DURATION = 45000;
  const spawnDelay = ms => Math.round(Math.max(450, 1100 - Math.min(ms, DURATION) / DURATION * 650));
  const pickKind = r => (r < 0.2 ? 'flocke' : 'grinch');
  const hit = (score, kind) => (kind === 'grinch' ? { score: score + 1, delta: 1 } : { score: Math.max(0, score - 1), delta: -1 });
  const Schneeball = { DURATION, spawnDelay, pickKind, hit };
  if (typeof module !== 'undefined' && module.exports) module.exports = Schneeball; else root.Schneeball = Schneeball;
})(this);
