/* Ties the screens to the engine: playback speed, skipping, pausing, starting and leaving fights. */
(function (MMA) {
  const { $, el, icon } = MMA, TICK = 100, root = document.documentElement;
  let fight = null, view = null, speed = 1, playing = true, last = 0, config = null, before = false, after = null, told = false;

  function screen(name) {
    root.dataset.screen = name;
    for (const id of ['home', 'setup', 'career', 'fight']) $(id).hidden = id !== name;
    if (name !== 'fight') $('result').hidden = true;
    if (name === 'home') MMA.CareerView.home();
    $('fight').inert = false;
    MMA.paintBar();
  }
  /* The two halves of the poster part to show the cage. */
  function open() { const s = $('shutter'); s.hidden = false; s.classList.remove('go'); void s.offsetWidth; s.classList.add('go'); setTimeout(() => { s.hidden = true; }, 750); }
  /* `career` is for career fights, which are fought once: over(fight) the moment it ends, so it is saved before anybody taps anything, and then() when the player moves on. */
  function start(cfg, career = null) {
    config = cfg; after = career; told = false;
    $('restart').hidden = $('leave').hidden = !!career;
    if (view) view.arena.stop();
    screen('fight'); open();
    $('fight').dataset.view = 'feed';
    fight = new MMA.Fight(cfg);
    view = new MMA.FightView(fight, a => (after ? finish() : a === 'rematch' ? start(config) : leave()));
    playing = true; last = performance.now(); MMA.Sound.fight(true, fight);
    refresh(); awake(); $('play').focus({ preventScroll: true });
  }
  function report() { if (after && !told && fight.phase === 'done') { told = true; after.over(fight); } }
  function finish() { const { then } = after; report(); leave('career'); then(); }
  function leave(to = 'setup') {
    if (view) view.arena.stop();
    fight = view = null; awake(); MMA.Sound.fight(false);
    screen(to);
  }
  const put = (id, name, text, label) => { const b = $(id); if (b.dataset.now === name + text) return; b.dataset.now = name + text; b.replaceChildren(icon(name), el('span', {}, text)); if (label) b.setAttribute('aria-label', label); };
  function refresh() {
    if (!fight) return;
    report();
    view.arena.run(playing, speed);
    const p = fight.phase, over = p === 'done', ending = p === 'over' || p === 'decision';
    put('play', playing ? 'pause' : 'play', playing ? 'Pause' : 'Play');
    put('skip', 'skip', 'Skip'); $('skip').setAttribute('aria-label', p === 'intro' ? 'Skip intro' : p === 'rest' ? 'Skip break' : ending ? 'Skip to the result' : 'Skip round');
    put('more', 'menu', 'Menu');
    $('fight').classList.toggle('ended', over);
    for (const b of $('speeds').children) b.setAttribute('aria-pressed', String(+b.dataset.x === speed));
  }
  function jump(fn) { if (!fight) return; MMA.Sound.quiet(fn); if (fight.phase === 'round' && fight.clock <= 1) MMA.Sound.play('bell'); last = performance.now(); view.render(); view.arena.snap(); refresh(); awake(); }
  /* Keeps a phone's screen on while a fight is playing. Browsers only allow it over https or localhost. */
  let lock = null, asking = false;
  async function awake() {
    const want = !!fight && playing && fight.phase !== 'done' && document.visibilityState === 'visible';
    if (!navigator.wakeLock || asking) return;
    if (!want) { if (lock) { lock.release().catch(() => {}); lock = null; } return; }
    if (lock && !lock.released) return;
    asking = true;
    try { lock = await navigator.wakeLock.request('screen'); } catch (e) { /* low battery or not allowed: the fight still plays */ }
    asking = false;
    if (!fight || !playing) awake();
  }
  const setSpeed = x => { speed = x; refresh(); };
  const play = on => { if (!fight || fight.phase === 'done') return; playing = on; last = performance.now(); refresh(); awake(); };

  setInterval(() => {
    if (!fight || !playing || fight.phase === 'done') return;
    const now = performance.now(), dt = Math.min(2, (now - last) / 1000);
    last = now;
    fight.advance(dt * speed);
    view.render(); refresh();
    if (fight.phase === 'done') awake();
  }, TICK);

  for (const b of document.querySelectorAll('[data-icon]')) b.prepend(icon(b.dataset.icon));
  for (let x = 1; x <= 5; x++) $('speeds').append(el('button', { type: 'button', 'data-x': x, 'aria-label': `${x} times speed`, onclick: () => setSpeed(x) }, x + '×'));
  $('play').addEventListener('click', () => play(!playing));
  $('skip').addEventListener('click', () => jump(() => fight.skipPhase()));
  for (const b of $('views').children) b.addEventListener('click', () => view.setView(b.dataset.view));
  $('to-result').addEventListener('click', () => view.reveal());

  /* The menu pauses the fight and picks it up again when it closes. */
  const menu = $('menu'), pick = (id, fn) => $(id).addEventListener('click', () => { before = false; menu.close(); fn(); });
  $('more').addEventListener('click', () => { before = playing; play(false); menu.showModal(); });
  menu.addEventListener('close', () => { if (before) play(true); });
  MMA.tapOutside(menu);
  $('resume').addEventListener('click', () => { before = true; menu.close(); });
  pick('skip-end', () => jump(() => fight.skipToEnd()));
  pick('restart', () => start(config));
  pick('leave', () => leave());

  document.addEventListener('visibilitychange', awake);
  document.addEventListener('keydown', e => {
    if (!fight || menu.open || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key >= '1' && e.key <= '5') setSpeed(+e.key);
    else if (e.key === 'm') MMA.Sound.toggle();
    else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); play(!playing); }
  });
  MMA.app = { get fight() { return fight; }, start, leave };
  MMA.Setup.init(cfg => start(cfg));
  MMA.CareerView.init((cfg, career) => start(cfg, career));
  $('go-single').addEventListener('click', () => screen('setup'));
  $('go-career').addEventListener('click', async () => { await MMA.CareerView.ready; screen('career'); MMA.CareerView.open(); });
  for (const b of document.querySelectorAll('.to-home')) b.addEventListener('click', () => { MMA.CareerView.leave(); screen('home'); });
  screen('home');
})(globalThis.MMA = globalThis.MMA || {});
