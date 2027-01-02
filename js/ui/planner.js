/*
 * The planner: every part of a fight plan, and what the coach thinks of each choice. Used before a fight and in the breaks.
 * planner({ title, by, says, game, counsel, words, use }): counsel comes from MMA.counsel or fight.counsel(), and use(game) gets the plan when it is taken.
 */
(function (MMA) {
  const { el, $, icon } = MMA, LABEL = { off: 'Offense', def: 'Defense' };
  const word = gap => (gap === 0 ? ['Coach’s pick', 'fits'] : gap <= 6 ? ['Also good', 'fits'] : gap >= 30 ? ['The coach is against it', 'bad-fit'] : null);

  MMA.planner = function ({ title, by, says, game, counsel, words, use }) {
    const box = $('planner'), body = el('div', { class: 'sheet-body' }), text = s => MMA.fill(s, words);
    let g = MMA.fixGame(game), open = null, fine = false;
    const at = (side, key) => (key === side ? g[side] : g[side + 'Subs'][key]);
    /* one part of the plan. Tapping it shows every choice, the coach's favorites first */
    const part = (side, key, label, list) => {
      const now = list.find(x => x.id === at(side, key)) || list[0], tag = word(now.gap), isOpen = open === key;
      const head = el('button', { type: 'button', class: 'line-btn part' + (key === side ? ' main' : ''), 'aria-expanded': String(isOpen), 'data-k': 'p' + key, onclick: () => { open = isOpen ? null : key; draw('p' + key); } },
        el('span', {}, el('small', {}, label), el('b', {}, text(now.name)), tag ? el('small', { class: tag[1] }, tag[0]) : null), icon('next'));
      if (!isOpen) return [head];
      return [head, el('div', { class: 'choices', role: 'group', 'aria-label': label }, ...list.slice().sort((a, b) => a.gap - b.gap).map(x => {
        const t = word(x.gap);
        return el('button', { type: 'button', 'aria-pressed': String(x.id === now.id), 'data-k': 'o' + x.id, onclick: () => { g = counsel.choose(g, key, x.id); open = null; draw('p' + key); } }, el('b', {}, text(x.name)), el('small', {}, text(x.cue)), t ? el('small', { class: t[1] }, t[0]) : null);
      }))];
    };
    const draw = hold => {
      const all = counsel.advise(g), best = JSON.stringify(counsel.draft()) === JSON.stringify(g);
      body.replaceChildren(el('div', { class: 'coach' }, el('q', {}, text(says)), el('p', {}, el('b', {}, by))),
        ...['off', 'def'].flatMap(side => part(side, side, LABEL[side], all[side])),
        el('button', { type: 'button', class: 'fine', 'aria-expanded': String(fine), 'data-k': 'fine', onclick: () => { fine = !fine; open = null; draw('fine'); } }, 'Fine-tune', icon('down')),
        ...(fine ? ['off', 'def'].flatMap(side => [el('h3', {}, LABEL[side]), ...MMA.SLOTS[side].flatMap(([slot, label]) => part(side, slot, label, all[slot]))]) : []),
        el('button', { type: 'button', class: 'plain', 'data-k': 'coach', disabled: best, onclick: () => { g = counsel.draft(); open = null; draw('coach'); } }, best ? 'This is the coach’s plan' : 'Take the coach’s plan'));
      const b = hold && body.querySelector(`[data-k="${hold}"]`); if (b) b.focus({ preventScroll: true });
    };
    draw(); box.setAttribute('aria-label', title);
    box.replaceChildren(el('header', { class: 'sheet-top' }, el('h2', {}, title), el('button', { type: 'button', class: 'done quiet', onclick: () => box.close() }, 'Cancel')), body,
      el('footer', { class: 'planner-foot' }, el('button', { type: 'button', class: 'cta', onclick: () => { box.close(); use(g); } }, 'Use this plan')));
    box.showModal(); body.scrollTop = 0;
  };
})(globalThis.MMA = globalThis.MMA || {});
