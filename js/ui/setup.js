/* The matchup poster, the fighter editor and the rules. Saves the last setup in this browser. */
(function (MMA) {
  const { el, $, clamp, icon } = MMA, KEY = 'text-mma-setup-1';
  const freshRules = id => Object.assign({ preset: id }, JSON.parse(JSON.stringify(MMA.RULESETS[id])));
  const defaults = () => ({
    fighters: [
      { name: 'Dario Vance', background: 'boxing', stats: { ...MMA.BACKGROUNDS.boxing.typical }, shape: {} },
      { name: 'Marek Dvoran', background: 'wrestling', stats: { ...MMA.BACKGROUNDS.wrestling.typical }, shape: {} }
    ],
    rules: freshRules('ufc')
  });
  /* A corner stores its eight main stats. `shape` appears only for stats whose sub-stats were set by
     hand: { strike: { power: 12, ... } }, each a distance from the main stat, so moving the main
     stat carries its sub-stats along. */
  const subsOf = f => {
    const out = MMA.deriveSubs(f.stats, f.background);
    for (const c in f.shape) for (const k in f.shape[c]) out[c][k] = clamp(f.stats[c] + f.shape[c][k], 1, 100);
    return out;
  };
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s) for (const f of s.fighters) {                    // setups saved before chin and cardio existed
        for (const k of ['chin', 'cardio']) if (f.stats[k] == null) f.stats[k] = MMA.BACKGROUNDS[f.background].typical[k];
        const shape = f.shape || {};
        f.shape = {};
        for (const x of MMA.STATS) if (shape[x.key] && Object.keys(x.subs).every(k => Number.isFinite(shape[x.key][k]))) f.shape[x.key] = shape[x.key];
      }
      const ok = s && s.fighters.length === 2 && s.rules.rounds.length
        && s.fighters.every(f => MMA.BACKGROUNDS[f.background] && MMA.STATS.every(x => f.stats[x.key] >= 1 && f.stats[x.key] <= 100));
      return ok ? s : defaults();
    } catch (e) { return defaults(); }
  }
  const state = load();
  const save = () => { poster(); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private window: fine, just not remembered */ } };
  const nameOf = i => state.fighters[i].name.trim() || (i ? 'Blue' : 'Red');
  const plans = () => { const c = MMA.Setup.config(), words = MMA.venueWords(c.rules.venue); return MMA.likelyPlans(c.fighters, c.rules).map(g => MMA.planRows(g, words)); };
  const lengths = r => (r.every(x => x === r[0]) ? `${r.length} × ${MMA.fmt(r[0])}` : r.map(MMA.fmt).join(', '));

  /* ---------- the poster ---------- */
  function poster() {
    const likely = plans(), R = state.rules;
    state.fighters.forEach((f, i) => {
      const bg = MMA.BACKGROUNDS[f.background].name;
      $('side' + i).setAttribute('aria-label', `Edit ${i ? 'blue' : 'red'} corner: ${nameOf(i)}, ${bg}, overall ${MMA.overall(f.stats)}`);
      $('side' + i).replaceChildren(
        el('span', { class: 'who' },
          MMA.bigName('span', nameOf(i)),
          el('span', { class: 'style' }, bg),
          el('span', { class: 'gameplan' }, likely[i][0].name),
          el('span', { class: 'edit' }, icon('edit'), 'Edit')),
        MMA.crest(f.stats, { labels: true, number: true }));
    });
    $('rules-open').replaceChildren(el('span', {}, el('b', {}, R.preset === 'custom' ? 'Custom rules' : MMA.RULESETS[R.preset].name), el('small', {}, `${lengths(R.rounds)} in the ${R.venue}`)), icon('next'));
  }

  const head = (title, done) => el('header', { class: 'sheet-top' }, el('h2', {}, title), el('button', { type: 'button', class: 'done', onclick: done }, 'Done'));
  const seg = (label, options, get, set) => {
    const btns = options.map(([v, t]) => el('button', { type: 'button', onclick: () => { set(v); show(); } }, t));
    const show = () => btns.forEach((b, n) => b.setAttribute('aria-pressed', String(options[n][0] === get())));
    show();
    return { node: el('div', { class: 'seg', role: 'group', 'aria-label': label }, ...btns), show };
  };

  /* ---------- a fighter ---------- */
  let tab = 'style';
  function edit(i) {
    const box = $('editor'), f = state.fighters[i], rows = {}, close = () => box.close();
    const art = el('div', { class: 'art' }), sub = el('p', { class: 'sub-title' }), body = el('div', { class: 'sheet-body' });
    const name = el('input', { type: 'text', class: 'name-input', 'aria-label': 'Name', maxLength: 24, value: f.name, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done',
      onkeydown: e => { if (e.key === 'Enter') name.blur(); }, oninput: e => { f.name = e.target.value; fit(); save(); } });
    const fit = () => name.style.setProperty('--wide', MMA.wide(name.value || 'Red'));
    const top = () => { art.replaceChildren(MMA.crest(f.stats, { labels: true, number: true })); sub.textContent = MMA.BACKGROUNDS[f.background].name; };

    /* A whole new fighter in one tap. Undo steps back through the ones before. */
    const past = [], swap = next => { Object.assign(f, next); name.value = f.name; fit(); top(); save(); draw(); body.scrollTop = 0; undo.hidden = !past.length; };
    const roll = el('button', { type: 'button', class: 'roll', 'aria-label': 'Random fighter', onclick: () => {
      past.push(JSON.parse(JSON.stringify(f)));
      swap(MMA.randomFighter(new MMA.RNG(Math.random() * 2 ** 32), state.fighters.map(x => x.name.trim().split(/\s+/).pop())));
    } }, icon('dice'), el('span', {}, 'Random', el('i', {}, ' fighter')));
    const undo = el('button', { type: 'button', class: 'roll', hidden: true, 'aria-label': 'Undo random fighter', onclick: () => { swap(past.pop()); if (undo.hidden) roll.focus(); } }, icon('undo'));

    /* style */
    function stylePane() {
      const bg = MMA.BACKGROUNDS[f.background], subs = subsOf(f), diff = [];
      for (const s of MMA.STATS) for (const k in s.subs) diff.push([s.subs[k], subs[s.key][k] - f.stats[s.key]]);
      diff.sort((a, b) => b[1] - a[1]);
      const list = a => a.map(([n], k) => (k ? n.toLowerCase() : n)).join(', ');
      return el('div', { class: 'styles', role: 'radiogroup', 'aria-label': 'Fighting style' }, ...Object.entries(MMA.BACKGROUNDS).map(([key, b]) => {
        const on = key === f.background;
        return el('div', { class: 'style-row' + (on ? ' on' : '') },
          el('label', {}, el('input', { type: 'radio', name: 'style', value: key, checked: on, onchange: () => { f.background = key; top(); save(); draw(); body.querySelector('input:checked').focus({ preventScroll: true }); } }),
            MMA.crest(b.typical), el('b', {}, b.name)),
          on ? el('div', { class: 'about' }, el('p', {}, bg.blurb),
            el('dl', {}, el('dt', {}, 'Strong at'), el('dd', {}, list(diff.slice(0, 4))), el('dt', {}, 'Weak at'), el('dd', {}, list(diff.slice(-4).reverse()))),
            el('button', { type: 'button', class: 'plain', onclick: () => { Object.assign(f.stats, bg.typical); f.shape = {}; top(); save(); draw(); } }, `Load typical ${bg.name} stats`)) : null);
      }));
    }

    /* stats */
    const put = (pair, v, from) => { for (const n of [pair.range, pair.num]) if (n !== from) n.value = v; pair.range.style.setProperty('--v', v); };
    /* Redraw one stat and its sub-stats, leaving alone the box being typed in. */
    const show = (k, from) => {
      const row = rows[k], vals = subsOf(f)[k];
      put(row, f.stats[k], from);
      for (const s in row.subs) put(row.subs[s], vals[s], from);
      row.reset.hidden = row.custom.hidden = !f.shape[k];
    };
    const setStat = (k, v, from) => { f.stats[k] = v; show(k, from); top(); save(); };
    const setSub = (k, s, v, from) => {
      const vals = subsOf(f)[k], keys = Object.keys(vals);
      if (vals[s] === v) return show(k, from);
      vals[s] = v;
      const main = f.stats[k] = Math.round(keys.reduce((t, x) => t + vals[x], 0) / keys.length);
      f.shape[k] = Object.fromEntries(keys.map(x => [x, vals[x] - main]));
      show(k, from); top(); save();
    };
    /* A slider and a number box that set the same value. */
    const pair = (id, label, set) => {
      const range = el('input', { type: 'range', min: 1, max: 100, 'aria-label': `${label} slider`, oninput: e => set(+e.target.value, range) });
      const num = el('input', { type: 'number', id, min: 1, max: 100, inputMode: 'numeric', onfocus: e => e.target.select(),
        oninput: e => { const v = Math.round(+e.target.value); if (v >= 1 && v <= 100) set(v, num); },
        onchange: e => set(clamp(Math.round(+e.target.value) || 1, 1, 100)) });
      return { range, num };
    };
    function statsPane() {
      const out = el('div', { class: 'stats' }, ...MMA.STATS.map(s => {
        const id = `s-${s.key}`, main = pair(id, s.label, (v, from) => setStat(s.key, v, from)), subs = {}, custom = el('em', {}, 'Custom');
        const reset = el('button', { type: 'button', class: 'plain', onclick: () => { delete f.shape[s.key]; show(s.key); top(); save(); more.focus(); } }, `Reset to ${MMA.BACKGROUNDS[f.background].name} sub-stats`);
        const panel = el('div', { class: 'subs', id: `${id}-subs`, hidden: true, role: 'group', 'aria-label': `${s.label} sub-stats` },
          ...Object.entries(s.subs).map(([k, label]) => {
            const p = subs[k] = pair(`${id}-${k}`, label, (v, from) => setSub(s.key, k, v, from));
            return el('div', { class: 'sub' }, el('label', { htmlFor: `${id}-${k}` }, label), p.num, p.range);
          }), reset);
        const more = el('button', { type: 'button', class: 'more-subs', 'aria-label': `${s.label} sub-stats`, 'aria-controls': panel.id, 'aria-expanded': 'false',
          onclick: () => { panel.hidden = !panel.hidden; more.setAttribute('aria-expanded', String(!panel.hidden)); } }, icon('down'));
        rows[s.key] = { ...main, subs, custom, reset };
        return el('section', { class: 'stat' }, el('label', { htmlFor: id }, el('b', {}, s.label), custom, el('small', {}, s.hint)), main.num, more, main.range, panel);
      }));
      for (const s of MMA.STATS) show(s.key);
      return out;
    }

    /* plan */
    const planPane = () => el('div', { class: 'plan-cards' },
      ...plans()[i].map(p => el('section', {}, el('h3', {}, p.label), el('p', { class: 'plan-name' }, p.name), el('dl', {}, ...p.subs.flatMap(s => [el('dt', {}, s.label), el('dd', {}, s.name)])))),
      el('p', { class: 'note' }, 'The most likely plan for this matchup, from both fighters’ stats and styles. The camp can see it differently on fight night, and plans change during the fight.'));

    function draw() { body.replaceChildren(tab === 'style' ? stylePane() : tab === 'stats' ? statsPane() : planPane()); }
    const tabs = seg('Fighter', [['style', 'Style'], ['stats', 'Stats'], ['plan', 'Game plan']], () => tab, v => { tab = v; draw(); body.scrollTop = 0; });
    box.className = 'sheet full ' + (i ? 'blue' : 'red');
    box.setAttribute('aria-label', i ? 'Blue corner' : 'Red corner');
    box.replaceChildren(el('div', { class: 'id' }, head(i ? 'Blue corner' : 'Red corner', close), el('div', { class: 'id-card' }, el('div', {}, name, sub, el('div', { class: 'rolls' }, roll, undo)), art)), tabs.node, body);
    fit(); top(); draw();
    box.showModal();
    box.querySelector('.done').focus({ preventScroll: true });
  }

  /* ---------- rules ---------- */
  function rules() {
    const box = $('rules'), parts = [], again = () => parts.forEach(p => p.show());
    const same = (a, b) => Object.keys(b).every(k => k === 'name' || k === 'sub' || JSON.stringify(a[k]) === JSON.stringify(b[k]));
    const edited = () => { const r = state.rules; r.preset = Object.keys(MMA.RULESETS).find(k => same(r, MMA.RULESETS[k])) || 'custom'; again(); save(); };
    const add = p => { parts.push(p); return p.node; }, R = () => state.rules;

    const presets = Object.entries(MMA.RULESETS).map(([k, p]) => ({ k, input: el('input', { type: 'radio', name: 'preset', value: k, onchange: () => { state.rules = freshRules(k); again(); save(); } }), p }));
    const custom = el('input', { type: 'radio', name: 'preset', value: 'custom' }), customRow = el('label', {}, custom, el('b', {}, 'Custom'), el('small', {}, 'Your own settings'));
    const list = el('div', { class: 'presets', role: 'radiogroup', 'aria-label': 'Rule set' }, ...presets.map(x => el('label', {}, x.input, el('b', {}, x.p.name), el('small', {}, x.p.sub))), customRow);
    parts.push({ show() { for (const x of presets) x.input.checked = R().preset === x.k; custom.checked = R().preset === 'custom'; customRow.hidden = R().preset !== 'custom'; } });

    const row = (label, control) => el('div', { class: 'opt' }, el('span', {}, label), control);
    const rounds = el('div', { class: 'round-list' });
    let steps = [];
    parts.push({ show() {
      const n = R().rounds.length;
      if (steps.length === n) return steps.forEach(s => s.show());
      steps = R().rounds.map((_, k) => MMA.stepper(`round ${k + 1} length`, () => MMA.fmt(R().rounds[k]), d => { R().rounds[k] = clamp((Math.round(R().rounds[k] / 30) + d) * 30, 30, 3600); edited(); }));
      rounds.replaceChildren(...steps.map((s, k) => row(`Round ${k + 1}`, s.node)));
    } });
    const count = add(MMA.stepper('rounds', () => String(R().rounds.length), d => { const r = R().rounds; if (d > 0 && r.length < 12) r.push(r[r.length - 1]); else if (d < 0 && r.length > 1) r.pop(); edited(); }));
    const rest = add(MMA.stepper('rest', () => `${R().rest} sec`, d => { R().rest = clamp((Math.round(R().rest / 5) + d) * 5, 5, 300); edited(); }));
    const pick = (label, key, options) => row(label, add(seg(label, options, () => R()[key], v => { R()[key] = v; edited(); })));
    const tick = (key, label) => { const input = el('input', { type: 'checkbox', class: 'switch', role: 'switch', onchange: e => { R()[key] = e.target.checked; edited(); } }); parts.push({ show() { input.checked = R()[key]; } }); return el('label', { class: 'opt' }, el('span', {}, label), input); };

    box.replaceChildren(head('Rules', () => box.close()), el('div', { class: 'sheet-body' }, list,
      el('h3', {}, 'Time'), row('Rounds', count), rounds, row('Rest between rounds', rest),
      el('h3', {}, 'Officials'), pick('Fighting area', 'venue', [['cage', 'Cage'], ['ring', 'Ring']]), pick('Judging', 'scoring', [['must', 'By round'], ['whole', 'Whole fight']]), pick('Referee stand-ups', 'patience', [['quick', 'Quick'], ['normal', 'Normal'], ['long', 'Patient']]),
      el('h3', {}, 'Allowed on the ground'), tick('groundElbows', 'Elbows'), tick('groundKnees', 'Knees to the head'), tick('soccerKicks', 'Soccer kicks and stomps')));
    again();
    box.showModal();
    box.querySelector('.done').focus({ preventScroll: true });
  }

  MMA.Setup = {
    init(onStart) {
      poster();
      $('side0').addEventListener('click', () => edit(0));
      $('side1').addEventListener('click', () => edit(1));
      $('rules-open').addEventListener('click', rules);
      $('setup-form').addEventListener('submit', e => { e.preventDefault(); onStart(MMA.Setup.config()); });
      for (const id of ['editor', 'rules']) MMA.tapOutside($(id));
    },
    config() {
      const fighters = state.fighters.map((f, i) => ({ name: nameOf(i), background: f.background, stats: { ...f.stats }, subs: subsOf(f) }));
      return { fighters, rules: JSON.parse(JSON.stringify(state.rules)) };
    }
  };
})(globalThis.MMA = globalThis.MMA || {});
