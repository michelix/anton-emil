/* Musik der Spielecke: Startseite, Karte der Reise und in jedem Spiel ein eigenes Stück */
(function () {
  const home = document.getElementById('home');
  if (!home) return;
  const KEY = 'spielecke-musik';
  // Datei und Lautstärke; ein einziges Audio-Element, weil iOS jedes neue erst nach einer Berührung spielen lässt
  const STUECKE = {
    start: ['musik/spielecke-sugar-plum-fairies.mp3', .45],
    karte: ['musik/schloss-snow-queen.mp3', .6],
    memory: ['musik/memory-winter-chimes.mp3', .3],
    iglu: ['musik/iglu-the-builder.mp3', .3],
    schneeball: ['musik/schneeball-scheming-weasel.mp3', .35],
    rubbel: ['musik/geheimnis-frost-waltz.mp3', .35],
    sieg: ['musik/sieg-evening-melodrama.mp3', .5]
  };
  const bgm = new Audio(STUECKE.start[0]);
  bgm.loop = true; bgm.volume = STUECKE.start[1]; bgm.preload = 'auto';
  let on = true, stueck = 'start', unlocked = false, still = false;
  try { on = localStorage.getItem(KEY) !== 'aus'; } catch (e) {}
  const stumm = () => { try { return localStorage.getItem('spiele:stumm') === '1'; } catch (e) { return false; } };   // Stumm-Knopf der Schneeballschlacht
  const play = document.getElementById('play'), reise = document.getElementById('reise');

  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'musik-btn';
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/><path class="x" d="M3 3l18 18"/></svg>';
  const css = document.createElement('style');
  css.textContent = '.musik-btn{position:fixed;right:14px;bottom:14px;z-index:20;width:52px;height:52px;flex:none;border-radius:50%;border:4px solid var(--gold,#c9a227);background:var(--paper,#fff8e7);color:var(--green,#1f5a2c);display:grid;place-items:center;padding:0;cursor:pointer;box-shadow:0 4px 0 #0003}.bar .musik-btn{position:static;width:48px;height:48px;box-shadow:none}.musik-btn svg{width:26px;height:26px}.musik-btn .x{display:none}.musik-btn.off{color:var(--red,#c8202a)}.musik-btn.off .x{display:inline}.musik-btn[hidden]{display:none}';
  document.head.appendChild(css); document.body.appendChild(btn);

  const hier = () => !home.hidden || (reise && !reise.hidden) || !play.hidden;   // wo überhaupt Musik läuft
  function render() {
    btn.classList.toggle('off', !on);
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Musik aus' : 'Musik an');
    btn.hidden = !hier();
    const platz = !home.hidden ? document.body : reise && !reise.hidden ? reise.querySelector('.bar') : play.querySelector('.bar');
    if (btn.parentNode !== platz) platz.appendChild(btn);
  }
  function update() {
    render();
    if (on && !still && unlocked && hier() && !document.hidden && !(!play.hidden && stumm())) bgm.play().catch(() => {});
    else bgm.pause();
  }
  function spiele(name) {
    if (STUECKE[name] && name !== stueck) { stueck = name; bgm.src = STUECKE[name][0]; bgm.volume = STUECKE[name][1]; }
    update();
  }
  btn.addEventListener('click', () => {
    on = !on; unlocked = true;
    try { localStorage.setItem(KEY, on ? 'an' : 'aus'); } catch (e) {}
    update();
  });
  // Browser erlauben Ton erst nach der ersten Berührung
  const unlock = () => { if (unlocked) return; unlocked = true; update(); };
  document.addEventListener('pointerdown', unlock, { once: true, capture: true });
  document.addEventListener('keydown', unlock, { once: true, capture: true });
  document.addEventListener('visibilitychange', update);
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.s3d-mute')) setTimeout(update, 0); });
  const mo = new MutationObserver(update);
  [home, reise, play].forEach(n => n && mo.observe(n, { attributes: true, attributeFilter: ['hidden'] }));
  window.Musik = { spiele, still: ja => { still = ja; update(); }, get zustand() { return { stueck, laeuft: !bgm.paused, datei: bgm.src }; } };
  update();
})();
