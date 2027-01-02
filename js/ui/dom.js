/* Small building blocks shared by every screen: elements, icons, the stat octagon, steppers and comparison rows. */
(function (MMA) {
  const el = MMA.el = function (tag, props = {}, ...kids) {
    const n = document.createElement(tag);
    for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k in n && k !== 'list') n[k] = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...kids.filter(x => x != null));
    return n;
  };
  MMA.$ = id => document.getElementById(id);

  /* A tap that starts and ends outside a sheet closes it. Dragging a slider off its edge does not. */
  MMA.tapOutside = box => { let out = false; box.addEventListener('pointerdown', e => { out = e.target === box; }); box.addEventListener('click', e => { if (out && e.target === box) box.close(); }); };

  /* A fighter's name as large as its space allows: the last name is measured, so it always fits on one line. */
  let pen = null;
  const wide = MMA.wide = text => {
    pen = pen || document.createElement('canvas').getContext('2d');
    pen.font = `800 100px ${getComputedStyle(document.documentElement).getPropertyValue('--display')}`;
    return Math.max(1.5, pen.measureText(text).width / 98).toFixed(3);
  };
  /* A rank as it stands next to a name: 'C' for a champion or '#3'. */
  MMA.rank = t => (t ? el('i', { class: 'rk' + (t === 'C' ? ' champ' : ''), role: 'img', 'aria-label': t === 'C' ? 'Champion' : `Ranked ${t.slice(1)}` }, t) : null);
  MMA.bigName = function (tag, name, rank) {
    const words = name.trim().split(/\s+/), last = words.pop(), first = words.join(' ');
    return el(tag, { class: 'big-name', style: `--wide:${wide(last.toUpperCase())}` }, first || rank ? el('small', {}, MMA.rank(rank), first) : null, last);
  };

  const NS = 'http://www.w3.org/2000/svg';
  const svg = MMA.svg = (tag, props, ...kids) => { const n = document.createElementNS(NS, tag); for (const k in props) n.setAttribute(k, props[k]); n.append(...kids); return n; };
  const ICONS = {
    info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v5.5M12 7.6h.01', list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', belt: 'M7 9H2v6h5M17 9h5v6h-5M12 6l5 2.5v7L12 18l-5-2.5v-7z',
    target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8', horn: 'M4 10v4h3l9 5V5l-9 5zM19 9.5a4 4 0 0 1 0 5M8 14.5V20h3v-4', barbell: 'M2 12h2M20 12h2M7 12h10M4 8.5v7M7 6v12M17 6v12M20 8.5v7',
    scale: 'M4 4h16v16H4zM8 11a4.5 4.5 0 0 1 8 0zM12 11l1.5-2.5', paper: 'M6 3h8l4 4v14H6zM9 12h6M9 16h4', heart: 'M12 20C5 15 3 12 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 12 19 15 12 20',
    grow: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', shrink: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
    play: 'M8 5v14l11-7z', pause: 'M7 5h4v14H7zM13 5h4v14h-4z', skip: 'M5 5v14l8-7zM13 5v14l8-7z',
    menu: 'M4 7h16M4 12h16M4 17h16', close: 'M6 6l12 12M18 6L6 18', edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', next: 'M9 5l7 7-7 7', down: 'M5 9l7 7 7-7',
    crowd: 'M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M5.5 20v-1.5a6.5 6.5 0 0 1 13 0V20M4 11.5a2.5 2.5 0 0 1 .6-4.6M1.5 18a5 5 0 0 1 2.6-4M20 11.5a2.5 2.5 0 0 0-.6-4.6M22.5 18a5 5 0 0 0-2.6-4',
    sound: 'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', theme: 'M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18', back: 'M15 5l-7 7 7 7', home: 'M4 11l8-7 8 7v9H4z', bars: 'M5 20v-7M12 20V4M19 20v-11', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c3.5 3 3.5 15 0 18M12 3c-3.5 3-3.5 15 0 18', person: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c0-5 4-7 8-7s8 2 8 7', ticket: 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4zM15 6v2.5M15 10.8v2.4M15 15.5V18', leave: 'M10 4H5v16h5M9 12h11M16 8l4 4-4 4', end: 'M5 5v14l11-7zM18 5v14', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', dice: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01', again: 'M5 12a7 7 0 1 0 2.4-5.3M7 3v4h4'
  };
  const SOLID = /^(play|pause|skip)$/;
  MMA.icon = name => svg('svg', { viewBox: '0 0 24 24', class: 'icon' + (SOLID.test(name) ? ' solid' : ''), 'aria-hidden': 'true' }, svg('path', { d: ICONS[name] }));

  /* A fighter's emblem: their eight stats drawn on the eight corners of a cage. */
  const corner = (i, r) => { const a = -Math.PI / 2 + Math.PI / 8 + i * Math.PI / 4; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const ring = r => Array.from({ length: 8 }, (_, i) => corner(i, r).map(v => v.toFixed(2)).join()).join(' ');
  const reach = v => 5 + 43 * Math.pow(Math.max(0, Math.min(100, v)) / 100, 1.7);                     // spread out, so good and great look different
  MMA.overall = stats => Math.round(MMA.STATS.reduce((t, s) => t + stats[s.key], 0) / MMA.STATS.length);
  MMA.crest = function (stats, { labels = false, number = false, also = null, ghost = null } = {}) {
    const shape = s => MMA.STATS.map((x, i) => corner(i, reach(s[x.key])).map(v => v.toFixed(2)).join()).join(' '), box = labels ? '-76 -65 166 130' : '-52 -52 104 104';
    const out = svg('svg', { viewBox: box, class: 'crest', 'aria-hidden': 'true' }, svg('polygon', { points: ring(50), class: 'rim' }), svg('polygon', { points: ring(25), class: 'inner' }));
    for (let i = 0; i < 8; i++) { const [x, y] = corner(i, 50); out.append(svg('path', { d: `M0 0L${x.toFixed(2)} ${y.toFixed(2)}`, class: 'spoke' })); }
    out.append(svg('polygon', { points: shape(stats), class: 'shape' }));
    if (ghost) out.append(svg('polygon', { points: shape(ghost), class: 'ghost' }));
    if (also) out.append(svg('polygon', { points: shape(also), class: 'shape other' }));
    if (labels) MMA.STATS.forEach((s, i) => {                                        // each name sits just outside its own corner
      const [x, y] = corner(i, 54), side = Math.abs(x) > 25, t = svg('text', { x, y: side ? y + 4 : y + (y > 0 ? 11 : -2), dx: side ? Math.sign(x) : Math.sign(x) * 2, 'text-anchor': !side ? 'middle' : x > 0 ? 'start' : 'end', class: 'label' });
      t.textContent = s.label; out.append(t);
    });
    if (number) { const t = svg('text', { x: 0, y: 9.5, 'text-anchor': 'middle', class: 'total' }); t.textContent = MMA.overall(stats); out.append(t); }
    return out;
  };

  /* Minus and plus with the value between them. Hold a button to keep going. */
  MMA.stepper = function (label, text, move) {
    const out = el('output', {}), btn = (dir, name) => {
      let timer = 0;
      const stop = () => { clearTimeout(timer); timer = 0; }, go = () => { move(dir); show(); };
      const b = el('button', { type: 'button', class: 'step', 'aria-label': `${name} ${label}`, onclick: e => { if (e.detail === 0) go(); },
        onpointerdown: e => { if (e.button) return; go(); const again = wait => { timer = setTimeout(() => { go(); again(80); }, wait); }; again(420); addEventListener('pointerup', stop, { once: true }); addEventListener('pointercancel', stop, { once: true }); },
        onpointerleave: stop }, MMA.icon(dir > 0 ? 'plus' : 'minus'));
      return b;
    };
    const show = () => { const t = text(); if (out.textContent !== t) out.textContent = t; };
    show();
    return { node: el('div', { class: 'stepper', role: 'group', 'aria-label': label }, btn(-1, 'Less:'), out, btn(1, 'More:')), show };
  };

  /* Something only worth a tap. */
  MMA.more = (title, ...kids) => el('details', { class: 'more' }, el('summary', { 'data-k': 'more' + title }, title, MMA.icon('down')), ...kids.filter(Boolean));

  /* Rows that compare two fighters: red value, label, blue value, and a bar split between them. */
  MMA.versus = function (rows) {
    const parts = rows.map(([label]) => ({ a: el('b', { class: 'red' }), b: el('b', { class: 'blue' }), l: el('i', { class: 'red' }), r: el('i', { class: 'blue' }), label }));
    const node = el('div', { class: 'versus-rows' }, ...parts.map(p => el('div', { class: 'vs-row' }, p.a, el('span', {}, p.label), p.b, el('div', { class: 'split' }, p.l, p.r))));
    return { node, update(x, y) {
      rows.forEach(([, text, value], n) => {
        const p = parts[n], a = value(x), b = value(y), ta = String(text(x)), tb = String(text(y));
        if (p.a.textContent !== ta) p.a.textContent = ta;
        if (p.b.textContent !== tb) p.b.textContent = tb;
        p.l.style.flexGrow = a + b ? a : 1; p.r.style.flexGrow = a + b ? b : 1; p.l.parentNode.classList.toggle('none', !(a + b));
      });
    } };
  };
})(globalThis.MMA = globalThis.MMA || {});
