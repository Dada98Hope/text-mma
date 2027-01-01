/* Light or dark. Follows the device until the switch is used. Loaded in <head> so the
   page never flashes the wrong theme. */
(function (MMA) {
  const KEY = 'text-mma-theme', root = document.documentElement, device = matchMedia('(prefers-color-scheme: dark)');
  let chosen = null;
  try { chosen = localStorage.getItem(KEY); } catch (e) { /* private window */ }
  if (chosen !== 'dark' && chosen !== 'light') chosen = null;
  const system = () => (device.matches ? 'dark' : 'light'), current = () => chosen || system();

  /* The phone's status bar matches the top of the screen: the red corner on the poster, the page color in a fight. */
  MMA.paintBar = () => { document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue(root.dataset.screen === 'fight' ? '--bg' : '--red-field').trim(); };
  function apply() {
    const t = current(), label = t === 'dark' ? 'Light theme' : 'Dark theme';
    root.dataset.theme = t;
    MMA.paintBar();
    for (const b of document.querySelectorAll('.theme-switch')) { const s = b.querySelector('span'); if (s) s.textContent = label; else b.setAttribute('aria-label', label); }
  }
  function toggle() {
    const next = current() === 'dark' ? 'light' : 'dark';
    chosen = next === system() ? null : next;            // back in step with the device: follow it again
    try { if (chosen) localStorage.setItem(KEY, chosen); else localStorage.removeItem(KEY); } catch (e) { /* works until the page closes */ }
    apply();
  }
  apply();
  device.addEventListener('change', apply);
  document.addEventListener('DOMContentLoaded', () => {
    for (const b of document.querySelectorAll('.theme-switch')) b.addEventListener('click', toggle);
    apply();
  });
})(globalThis.MMA = globalThis.MMA || {});
