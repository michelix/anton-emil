/* Hintergrundmusik der Spielecke: läuft nur auf der Spielauswahl, nicht während eines Spiels. */
(function () {
  const home = document.getElementById('home');
  if (!home) return;
  const KEY = 'spielecke-musik';
  const bgm = new Audio('musik/schlitten-galopp.mp3');
  bgm.loop = true; bgm.volume = .45; bgm.preload = 'auto';
  let on = true;
  try { on = localStorage.getItem(KEY) !== 'aus'; } catch (e) {}
  let unlocked = false;

  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'musik-btn';
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/><path class="x" d="M3 3l18 18"/></svg>';
  const css = document.createElement('style');
  css.textContent = '.musik-btn{position:fixed;right:14px;bottom:14px;z-index:30;width:52px;height:52px;border-radius:50%;border:4px solid var(--gold,#c9a227);background:var(--paper,#fff8e7);color:var(--green,#1f5a2c);display:grid;place-items:center;cursor:pointer;box-shadow:0 4px 0 #0003}.musik-btn svg{width:26px;height:26px}.musik-btn .x{display:none}.musik-btn.off{color:var(--red,#c8202a)}.musik-btn.off .x{display:inline}.musik-btn[hidden]{display:none}';
  document.head.appendChild(css); document.body.appendChild(btn);

  function render() {
    btn.classList.toggle('off', !on);
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Musik aus' : 'Musik an');
    btn.hidden = home.hidden;
  }
  function update() {
    render();
    if (on && unlocked && !home.hidden && !document.hidden) bgm.play().catch(() => {});
    else bgm.pause();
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
  new MutationObserver(update).observe(home, { attributes: true, attributeFilter: ['hidden'] });
  update();
})();
