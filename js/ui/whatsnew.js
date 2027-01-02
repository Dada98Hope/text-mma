/* The version on the title screen, and the list of changes behind it. The list is in js/data/versions.js. */
(function (MMA) {
  const { $, el } = MMA, KEY = 'text-mma-seen', now = MMA.VERSIONS[0].v, button = $('version'), box = $('whats-new');
  let seen = null;
  try { seen = localStorage.getItem(KEY); } catch (e) { /* private window */ }
  const draw = () => button.replaceChildren(el('span', {}, `Version ${now}`), el('b', {}, 'What’s new'), ...(seen === now ? [] : [el('i', { title: 'Not read yet' })]));
  const close = el('button', { type: 'button', class: 'done', onclick: () => box.close() }, 'Done');
  button.addEventListener('click', () => {
    const body = el('div', { class: 'sheet-body' }, ...MMA.VERSIONS.map((x, i) => el('details', { class: 'more release', open: !i }, el('summary', {}, el('span', {}, el('b', {}, x.title), el('small', {}, `Version ${x.v}`)), MMA.icon('down')),
      ...x.parts.flatMap(([name, list]) => [el('h4', {}, name), el('ul', {}, ...list.map(t => el('li', {}, t)))]))));
    box.replaceChildren(el('header', { class: 'sheet-top' }, el('h2', {}, 'What’s new'), close), body);
    box.showModal(); body.scrollTop = 0; close.focus({ preventScroll: true });
    seen = now; try { localStorage.setItem(KEY, now); } catch (e) { /* the dot comes back next time */ }
    draw();
  });
  MMA.tapOutside(box);
  draw();
})(globalThis.MMA = globalThis.MMA || {});
