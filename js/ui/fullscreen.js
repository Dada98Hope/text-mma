/* Full screen. Browsers that allow it get a real switch. Safari on an iPhone does not, so there the button explains the home screen instead,
   which does the same. Opened from the home screen the game fills the screen already, and needs neither. */
(function (MMA) {
  const { $, el, icon } = MMA, root = document.documentElement, box = $('full-guide');
  const enter = root.requestFullscreen || root.webkitRequestFullscreen, exit = document.exitFullscreen || document.webkitExitFullscreen;      // webkit: Safari before 16.4
  const can = !!enter && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled), isOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const app = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches, guide = !can && /iPhone|iPod/.test(navigator.userAgent);
  const calm = x => { if (x && x.catch) x.catch(() => {}); };                 // the browser may say no: then nothing happens
  function toggle() {
    if (can) calm(isOn() ? exit.call(document) : enter.call(root, { navigationUI: 'hide' }));
    else box.showModal();
  }
  function label() {
    const text = isOn() ? 'Leave full screen' : 'Full screen';
    for (const b of document.querySelectorAll('.full-switch')) {
      const row = b.classList.contains('row');
      b.hidden = app || !(can || (guide && !row));                            // nobody should leave a fight to read the guide
      b.replaceChildren(icon(isOn() ? 'shrink' : 'grow'), ...(row ? [el('span', {}, text)] : []));
      if (!row) b.setAttribute('aria-label', text);
    }
  }
  for (const b of document.querySelectorAll('.full-switch')) b.addEventListener('click', toggle);
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, label);
  document.addEventListener('keydown', e => {
    if (app || !can || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.key.toLowerCase() !== 'f' || e.target.closest('input, textarea, select')) return;
    toggle();
  });
  box.replaceChildren(el('h2', {}, 'Full screen on iPhone'), el('p', {}, 'Safari does not let games fill the screen. The home screen does:'),
    el('ol', {}, ...['Tap the Share button, in Safari’s bar or behind its three dots.', 'Choose Add to Home Screen, further down the list.', 'Open the game with its new icon.'].map(t => el('li', {}, t))),
    el('p', {}, 'The game on your home screen keeps its own careers. To take yours along, download it first: Fighter, then Play on another device. Then import it there.'),
    el('button', { type: 'button', class: 'plain', onclick: () => box.close() }, 'OK'));
  MMA.tapOutside(box);
  label();
})(globalThis.MMA = globalThis.MMA || {});
