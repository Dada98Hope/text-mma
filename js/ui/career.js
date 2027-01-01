/* Career mode's screens: a new fighter, the world being made, and the hub with its four tabs. Draws what js/career knows. */
(function (MMA) {
  const { el, $, icon, svg, clamp } = MMA, C = MMA.Career, KEY = 'text-mma-career-1', T = MMA.TIERS;
  const TABS = [['home', 'home', 'Career'], ['ranks', 'bars', 'Rankings'], ['world', 'globe', 'World'], ['you', 'person', 'Fighter']];
  let W = null, tab = 'home', mode = 'hub', draft = null, view = { org: null, page: 'news' }, play = null, unsaved = false;

  /* ---------- saving ---------- */
  function load() { try { const t = localStorage.getItem(KEY); return t ? C.unpack(t) : null; } catch (e) { return null; } }
  function save() { try { localStorage.setItem(KEY, C.pack(W)); unsaved = false; } catch (e) { unsaved = true; } }

  /* ---------- to another device and back ---------- */
  const fileOf = () => { const f = C.toFile(W); return { name: f.name, blob: new Blob([f.text], { type: 'application/json' }) }; };
  function download() {
    const f = fileOf(), a = el('a', { href: URL.createObjectURL(f.blob), download: f.name, hidden: true });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  /* The phone's own share sheet: AirDrop, messages, files. Only where it takes this kind of file. */
  const canSend = (() => { try { return matchMedia('(pointer: coarse)').matches && !!navigator.canShare && navigator.canShare({ files: [new File(['{}'], 'career.json', { type: 'application/json' })] }); } catch (e) { return false; } })();
  function send() { const f = fileOf(); navigator.share({ files: [new File([f.blob], f.name, { type: 'application/json' })] }).catch(e => { if (e.name !== 'AbortError') download(); }); }
  function pickFile() {
    const box = el('input', { type: 'file', accept: '.json,application/json', hidden: true, 'data-k': 'file', onchange: () => { const f = box.files[0]; box.remove(); if (f) bring(f); }, oncancel: () => box.remove() });
    document.body.append(box); box.click();
  }
  async function bring(file) {
    let got;
    try { got = file.size > 3e7 ? { error: 'This is not a Text MMA career file.' } : C.fromFile(await file.text()); } catch (e) { got = { error: 'The file could not be opened.' }; }
    if (got.error) return ask('That did not work', got.error + (W ? ' Nothing here has changed.' : ''));
    const there = got.W, q = C.me(there), put = () => { W = there; draft = null; mode = 'hub'; tab = 'home'; view = { org: null, page: 'news' }; done(true); };
    if (!W) return put();
    const p = W.me == null ? null : C.me(W), old = p && there.seed === W.seed && q.id === p.id && there.week < W.week, what = x => `${C.me(x).n}, ${C.record(C.me(x))}, ${C.date(x)}`;
    ask(old ? 'Go back to an older save?' : 'Replace the career on this device?', p ? `${old ? 'The file is older than what you have here. ' : ''}Here now: ${what(W)}. In the file: ${what(there)}. The one here will be gone unless you download it first.` : `The world on this device will be replaced by ${what(there)}.`, 'Replace it', put);
  }
  const transfer = () => block('Play on another device', el('p', {}, 'Download your career, then import the file in this game on the other device. Devices do not update each other, so always take the newest file with you.'),
    el('div', { class: 'moves' }, btn('Download career', download, 'plain strong'), canSend ? btn('Send career', send) : null, btn('Import career', pickFile)));

  /* ---------- small pieces ---------- */
  const money = n => (Math.abs(n) >= 1e6 ? `$${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2)}M` : `$${Math.round(n).toLocaleString('en-US')}`);
  const up = s => s.replace(/^./, c => c.toUpperCase()), weeks = n => (n <= 0 ? 'this week' : n === 1 ? '1 week' : `${n} weeks`);
  const bg = p => MMA.BACKGROUNDS[p.bg].name, ovr = p => Math.round(C.ovr(p)), age = (p, w) => Math.floor(C.age(W, p, w));
  const btn = (text, onclick, cls = 'plain', k) => el('button', { type: 'button', class: cls, onclick, 'data-k': k || text }, text);
  const block = (title, ...kids) => el('section', { class: 'block' }, title ? el('h2', {}, title) : null, ...kids);
  const limits = p => Object.fromEntries(C.KEYS.map((k, i) => [k, Math.round(C.ceiling(p, i))]));
  const crest = (p, o = {}) => MMA.crest(C.stats(p), Object.assign({ number: true, ghost: p.t && p.id === W.me ? limits(p) : null }, o));
  const ordinal = at => (at === 0 ? 'Champion' : `#${at}`);
  const link = p => (!p ? 'Unknown' : p.x ? el('span', {}, p.n) : el('button', { type: 'button', class: 'name-link', onclick: () => profile(p), 'data-k': 'p' + p.id }, p.n));
  /* How much career is left in the body. It only ever goes down. */
  const longevity = (p, label = 'Career longevity') => {
    const v = Math.round(p.lon);
    return el('div', { class: 'life', role: 'img', 'aria-label': `${label}: ${v} percent, ${C.bodyText(p.lon).toLowerCase()}` },
      el('p', {}, el('b', {}, label), el('span', {}, `${v}%, ${C.bodyText(p.lon).toLowerCase()}`)), el('div', { class: 'life-bar' + (v < 25 ? ' low' : v < 50 ? ' mid' : '') }, ...Array.from({ length: 20 }, (_, i) => el('i', { class: i * 5 < p.lon ? 'on' : '' }))));
  };
  const facts = rows => el('dl', { class: 'facts' }, ...rows.filter(Boolean).flatMap(([a, b]) => [el('dt', {}, a), el('dd', {}, b)]));
  function ask(title, text, action, go) {
    const box = $('c-ask');
    box.replaceChildren(el('h2', {}, title), el('p', {}, text), ...(action ? [el('button', { type: 'button', class: 'cta', onclick: () => { box.close(); go(); } }, action)] : []), el('button', { type: 'button', class: 'plain', onclick: () => box.close() }, action ? 'Go back' : 'OK'));
    box.showModal();
  }

  /* ---------- the title screen ---------- */
  function home() {
    const p = W && C.me(W), o = p && C.orgOf(W, p);
    $('go-career').replaceChildren(el('span', { class: 'who' }, MMA.bigName('span', 'Career'),
      p ? el('span', { class: 'style' }, p.n) : el('span', { class: 'style' }, 'Start at 18. Fight your way up.'),
      el('span', { class: 'gameplan' }, p ? (p.ret ? `Retired, ${C.record(p)}` : `${age(p)} years old, ${C.record(p)}${o ? `, ${o.name}` : ''}`) : 'Six tiers and a world with its own history'),
      el('span', { class: 'edit' }, icon('play'), p ? (p.ret ? 'Look back' : 'Continue') : 'New career')), ...(p ? [crest(p, { labels: true })] : []));
    $('go-single').replaceChildren(el('span', { class: 'who' }, MMA.bigName('span', 'One fight'), el('span', { class: 'style' }, 'Any two fighters, any rules'), el('span', { class: 'gameplan' }, 'Set up both corners yourself'), el('span', { class: 'edit' }, icon('play'), 'Set it up')));
  }

  /* ---------- a new fighter ---------- */
  const dice = () => new MMA.RNG(Math.random() * 2 ** 32);
  function fresh() {
    const r = dice(), c = r.int(0, MMA.NATIONS.length - 1), a = MMA.NAMES[c];
    draft = { n: `${r.pick(a.first)} ${r.pick(a.last)}`, c, from: C.prospect(r, r.pick(Object.keys(MMA.BACKGROUNDS))) };
    mode = 'new';
  }
  function newPane() {
    const d = draft, art = el('div', { class: 'new-art' }), note = el('p', { class: 'new-note' });
    const show = () => {
      const s = Object.fromEntries(C.KEYS.map((k, i) => [k, Math.round(d.from.s[i])])), g = Object.fromEntries(C.KEYS.map((k, i) => [k, Math.round(clamp(d.from.pot + d.from.t[i], 5, 99))]));
      art.replaceChildren(MMA.crest(s, { labels: true, number: true, ghost: g }));
      note.replaceChildren(el('b', {}, `Potential ${Math.round(d.from.pot)}`), el('span', {}, 'The outline is how good they could become.'));
      for (const x of list.children) x.classList.toggle('on', x.dataset.bg === d.from.bg);
    };
    const name = el('input', { type: 'text', class: 'name-input', 'aria-label': 'Name', maxLength: 24, value: d.n, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done', onkeydown: e => { if (e.key === 'Enter') name.blur(); }, oninput: () => { d.n = name.value; fit(); } });
    const fit = () => name.style.setProperty('--wide', MMA.wide(name.value || 'Name'));
    const list = el('div', { class: 'styles', role: 'radiogroup', 'aria-label': 'Fighting style' }, ...Object.entries(MMA.BACKGROUNDS).map(([k, b]) => el('div', { class: 'style-row', 'data-bg': k }, el('label', {},
      el('input', { type: 'radio', name: 'c-style', value: k, checked: k === d.from.bg, onchange: () => { const { pot, level } = d.from, t = C.shape(dice(), k); d.from = { bg: k, t, pot, level, s: t.map(x => clamp(level + x * .8, 5, 95)) }; show(); } }), MMA.crest(b.typical), el('span', {}, el('b', {}, b.name), el('small', {}, b.blurb.split('. ')[0] + '.'))))));
    const from = el('select', { class: 'pick', 'aria-label': 'Nationality', onchange: e => { d.c = +e.target.value; } }, ...MMA.NATIONS.map((n, i) => el('option', { value: i, selected: i === d.c }, n.name)));
    const roll = el('button', { type: 'button', class: 'roll', 'data-k': 'roll', onclick: () => { d.from = C.prospect(dice(), d.from.bg); show(); } }, icon('dice'), el('span', {}, 'New talent'));
    const all = el('button', { type: 'button', class: 'roll', 'data-k': 'all', onclick: () => { fresh(); render(); } }, icon('dice'), el('span', {}, 'New person'));
    fit();
    return [el('header', { class: 'band' }, el('div', { class: 'band-in' }, el('div', { class: 'band-who' }, el('p', { class: 'band-date' }, '18 years old, no fights'), name, from), art), note, el('div', { class: 'rolls' }, roll, all)),
      el('div', { class: 'c-page' }, el('section', { class: 'block bring' }, el('p', {}, 'Started on another device?'), btn('Import career', pickFile)), block('Style', list)), show];
  }
  function start() {
    const d = draft, name = d.n.trim() || 'Nobody Special', go = () => { C.begin(W, { n: name, c: d.c, from: d.from }); draft = null; mode = 'hub'; tab = 'home'; view = { org: null, page: 'news' }; save(); render(); };
    if (W && W.me == null) return go();
    /* the history of the sport, a year at a time */
    mode = 'build'; render();
    const it = C.create(Math.floor(Math.random() * 2 ** 31), new Date().getFullYear()), box = $('c-body');
    const year = el('p', { class: 'build-year' }), line = el('p', { class: 'build-line' }), bar = el('i');
    box.replaceChildren(el('div', { class: 'build', 'aria-live': 'off' }, el('p', {}, 'Writing the history of the sport'), year, line, el('div', { class: 'track' }, bar)));
    const step = () => {
      if (mode !== 'build') return;
      const x = it.next();
      if (x.done) { W = x.value; return go(); }
      const { W: w, year: y, done, of } = x.value, big = w.years[w.years.length - 1], champ = big && w.people[big.champ], best = big && w.people[big.best];
      year.textContent = y; bar.style.width = 100 * done / of + '%';
      line.textContent = champ ? `${champ.n} is champion of the world` : best ? `${best.n} is the fighter of the year` : 'The sport is finding its feet';
      setTimeout(step, 70);
    };
    step();
  }

  /* ---------- the hub ---------- */
  function band(p) {
    const o = C.orgOf(W, p), at = o && C.rank(W, p);
    return el('header', { class: 'band' }, el('div', { class: 'band-in' }, el('div', { class: 'band-who' }, el('p', { class: 'band-date' }, p.ret ? `Retired in ${C.year(W, p.ret)}` : C.date(W)), MMA.bigName('h1', p.n),
      el('p', { class: 'band-line' }, `${bg(p)}, ${age(p, p.ret || W.week)}`), el('p', { class: 'band-rec' }, C.record(p)),
      el('p', { class: 'band-line' }, o ? `${p.of || at === 0 ? ordinal(at) + ' in ' : 'New in '}${o.name}` : p.ret ? C.verdict(W, p) : 'No contract')), crest(p, { labels: true })),
      el('div', { class: 'band-foot' }, longevity(p), el('p', {}, el('b', {}, 'Potential'), el('span', {}, String(Math.round(p.pot))))));
  }

  function fightCard(b) {
    const p = C.me(W), foe = W.people[b.foe], o = C.org(W, b.org), left = b.week - W.week, two = b.red ? [p, foe] : [foe, p], half = (x, i) => el('div', { class: `half ${i ? 'blue' : 'red'}` }, MMA.bigName('p', x.n), el('p', {}, `${bg(x)}, ${C.record(x)}`), el('p', {}, o.champ === x.id ? 'Champion' : `${ordinal(C.rank(W, x))}, overall ${ovr(x)}`));
    return el('section', { class: 'bill' }, el('div', { class: 'bill-sides' }, half(two[0], 0), half(two[1], 1), el('span', { class: 'vs', 'aria-hidden': 'true' }, 'VS')),
      el('div', { class: 'bill-foot' }, el('div', {}, el('b', {}, `${o.name} ${b.ev}`), el('p', {}, `${b.title ? 'For the title. ' : ''}${left <= 0 ? 'Fight week is here' : `${C.date(W, b.week)}, ${weeks(left)} away`}`), el('p', {}, `${money(b.pay)}, and the same again if you win`), job() ? el('p', { class: 'warn' }, job()) : null),
        el('div', { class: 'bill-do' }, btn('Look them up', () => profile(foe)), left <= 0 ? btn('Just the result', () => fight(true)) : btn('Pull out', () => ask('Pull out of the fight?', 'You lose the purse, and the matchmaker will hold it against you far more than turning a fight down.' + (o.champ === W.me ? ' They will also take your title away.' : W.my.no ? ' It will end your contract.' : ''), 'Pull out', () => { C.walkOut(W); done(); })))));
  }
  const KIND = { title: 'Title shot', defense: 'Title defense', up: 'Step up', even: 'Even match', down: 'Should win' };      // offers from before there were matchmakers
  const mood = () => { const t = [C.mood(W), job()].filter(Boolean).join(' '); return t ? el('p', { class: 'warn' }, t) : null; };
  const job = () => (C.onTheLine(W, C.me(W)) ? 'Your job is on the line. Lose the next one and they may let you go.' : '');
  function offers() {
    const o = C.orgOf(W, C.me(W)), my = W.my;
    return block(my.offers.length > 1 ? 'They let you choose' : 'They want you to fight', mood(), el('div', { class: 'offers' }, ...my.offers.map(x => {
      const foe = W.people[x.foe], left = x.week - W.week, no = () => { C.refuse(W, x); done(); };
      return el('article', { class: 'offer' + (x.title ? ' gold' : '') }, el('p', { class: 'kind' }, KIND[x.kind] || x.kind), el('h3', {}, link(foe)), el('p', {}, `${o.champ === foe.id ? 'Champion' : ordinal(C.rank(W, foe))}, ${C.record(foe)}, ${bg(foe)}, ${age(foe)}`),
        el('p', {}, `Overall ${ovr(foe)}. ${weeks(left)} to get ready.`), x.why ? el('p', { class: 'why' }, x.why) : null, el('p', { class: 'pay' }, el('b', {}, money(x.pay)), ', and the same again if you win'),
        el('div', { class: 'offer-do' }, btn('Turn it down', () => (!x.soft && x.why && my.offers.length < 2 && ((my.no || 0) > 1 || (o.champ === W.me && my.no)) ? ask(o.champ === W.me ? 'Give up your title?' : 'Lose your contract?', C.mood(W), 'Turn it down', no) : no()), 'plain', 'no' + x.foe), btn('Take the fight', () => { C.accept(W, x); done(true); }, 'plain strong', 'take' + x.foe)));
    })), el('p', { class: 'note' }, `They want an answer within ${weeks(Math.max(1, Math.min(...my.offers.map(x => x.until)) - W.week))}. ${my.offers.some(x => x.why && !x.soft) ? 'No answer counts as a no.' : 'They will not hold it against you if you say no.'}`));
  }
  function deals() {
    const now = C.orgOf(W, C.me(W));
    return block(now ? 'Someone else wants you' : W.my.last || W.my.left ? 'Who will have you' : 'Choose where to start', el('div', { class: 'offers' }, ...W.my.deals.map(d => {
      const o = C.org(W, d.org), champ = W.people[o.champ], r = C.rules(o), list = o.m.map(id => W.people[id]), go = () => { C.signWith(W, d); view.org = null; done(true); };
      return el('article', { class: 'offer' }, el('p', { class: 'kind' }, `Tier ${o.tier}, ${T[o.tier].name.toLowerCase()}`), el('h3', {}, el('button', { type: 'button', class: 'name-link', onclick: () => club(o), 'data-k': 'o' + o.id }, o.name)),
        el('p', {}, `${o.city}. ${r.rounds.length} × ${MMA.fmt(r.rounds[0])} in the ${r.venue}.${o.rules.soccerKicks ? ' Soccer kicks allowed.' : ''}`), el('p', {}, `${champ ? `Champion ${champ.n}. ` : 'No champion. '}Average fighter ${Math.round(list.reduce((n, x) => n + C.ovr(x), 0) / Math.max(1, list.length))}.`), el('p', {}, el('b', {}, `${C.booker(W, o).name}. `), C.booker(W, o).blurb),
        el('div', { class: 'offer-foot' }, el('b', {}, `From ${money(Math.round(T[o.tier].purse * d.pay / 50) * 50)} a fight`), btn('Sign', () => (now && now.champ === W.me ? ask('Give up your title?', `Signing with ${o.name} means leaving the ${now.name} title behind.`, `Sign with ${o.name}`, go) : go()), 'plain strong', 'sign' + o.id)));
    })));
  }
  function aftermath(L) {
    const foe = W.people[L.foe], how = L.how === 'KO' ? `by ${/stoppage/.test(L.detail) ? L.detail : 'knockout'} in round ${L.round}` : L.how === 'SUB' ? `by ${L.detail} in round ${L.round}` : L.how === 'DEC' ? 'on the scorecards' : '';
    const moved = L.cut || L.to == null ? null : L.to === 0 ? 'Champion' : L.from === L.to ? `Still ${ordinal(L.to)}` : `${ordinal(L.from)} to ${ordinal(L.to)}`;
    return el('section', { class: 'block after ' + (L.won ? 'up' : L.lost ? 'down' : '') }, el('h2', {}, L.newChamp ? 'You are the champion' : L.lostBelt ? 'You lost the title' : L.won ? (L.title ? 'You keep the title' : 'You won') : L.lost ? 'You lost' : 'A draw'),
      el('p', {}, L.won ? 'Against ' : L.lost ? 'To ' : 'With ', link(foe), ` ${how}`.trimEnd() + '.'), facts([['Paid', money(L.pay)], moved && ['Ranking', moved], ['Longevity', `−${L.cost}%`], L.hurt.length && ['Injuries', L.hurt.map(h => `${h.name} (${weeks(h.until - L.week)})`).join(', ')], L.cut && ['Contract', `${C.org(W, L.org).name} let you go${typeof L.cut === 'string' ? ` after ${L.cut}` : ''}`]]));
  }
  function training(p) {
    const my = W.my, s = C.stats(p), lim = limits(p), set = (k, v) => { my[k] = v; done(); }, hurt = C.hurtNow(W), g = MMA.GYMS[my.gym];
    return block('Training', hurt.length ? el('p', { class: 'warn' }, `Hurt: ${hurt.map(h => `${h.name.replace(/^./, c => c.toLowerCase())}, ${weeks(h.until - W.week)}`).join('; ')}. You learn about half as fast.`) : null,
      el('div', { class: 'focus', role: 'group', 'aria-label': 'What to work on' }, ...[[-1, 'Everything', ''], ...MMA.STATS.map((x, i) => [i, x.label, `${s[x.key]}`])].map(([i, name, v]) => el('button', { type: 'button', 'aria-pressed': String(my.focus === i), 'data-k': 'f' + i, 'aria-label': i < 0 ? 'Work on everything' : `Work on ${name}, now ${v}, limit ${lim[C.KEYS[i]]}`, onclick: () => set('focus', i) }, el('span', {}, name), v ? el('b', {}, v) : null))),
      el('div', { class: 'seg', role: 'group', 'aria-label': 'How hard' }, ...Object.entries(MMA.TRAINING).map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(my.level === k), 'data-k': k, onclick: () => set('level', k) }, t.name))),
      el('p', { class: 'note' }, { light: 'Slow progress, but easy on the body.', normal: 'Steady progress at a normal cost.', hard: 'Learns fastest. More injuries, and it uses up your longevity.' }[my.level]),
      el('button', { type: 'button', class: 'line-btn', onclick: gyms, 'data-k': 'gym' }, el('span', {}, el('b', {}, g.name), el('small', {}, `${g.fee ? `${money(g.fee)} a week` : 'Free'}. You have ${money(my.cash)}.`)), icon('next')));
  }
  function gyms() {
    sheet('Gyms', [el('p', { class: 'note' }, `You have ${money(W.my.cash)}. Better gyms teach faster. If you run out of money, you move down.`), el('div', { class: 'presets' }, ...MMA.GYMS.map((g, i) => el('label', {}, el('input', { type: 'radio', name: 'gym', checked: W.my.gym === i, disabled: g.fee * 8 > W.my.cash && i > W.my.gym, onchange: () => { W.my.gym = i; done(); } }), el('b', {}, g.name), el('small', {}, `${g.fee ? money(g.fee) + ' a week' : 'Free'}${g.fee * 8 > W.my.cash && i > W.my.gym ? ', too expensive' : ''}`))))]);
  }
  const news = list => el('ul', { class: 'news' }, ...list.map(x => el('li', { class: x.big >= 7 ? 'big' : '' }, el('time', {}, C.date(W, x.w)), el('p', {}, x.text))));
  const mine = x => x.big >= 7 || (W.me != null && x.org === C.me(W).org && x.org != null);

  function homePane(p) {
    const my = W.my, L = my.last && W.week - my.last.week < 2 && (p.org == null || p.org === my.last.org) ? my.last : null, o = C.orgOf(W, p), wait = Math.max(p.out, C.healedBy(W)) - W.week;
    if (p.ret) return [retired(p)];
    const main = [L ? aftermath(L) : null, my.fight ? fightCard(my.fight) : null, !my.fight && my.deals.length ? deals() : null, o && !my.fight && my.offers.length ? offers() : null,
      o && !my.fight && !my.offers.length ? block(wait > 0 ? 'Resting' : 'Waiting for a fight', mood(), el('p', {}, wait > 0 ? `Cleared to fight again in ${weeks(wait)}. Offers come in before then.` : 'The matchmaker will call when there is a fight that makes sense for them.')) : null];
    return [el('div', { class: 'col' }, ...main.filter(Boolean)), el('div', { class: 'col' }, training(p), block('News', news(W.news.filter(mine).slice(0, 6))))];
  }
  function retired(p) {
    const big = C.log(W, p.id).filter(f => f.res === 'W').sort((a, b) => b.org.tier * (b.title ? 2 : 1) - a.org.tier * (a.title ? 2 : 1))[0];
    return el('div', { class: 'col' }, el('section', { class: 'block after' }, el('h2', {}, C.verdict(W, p)), el('p', {}, W.my.done ? W.my.done.why : ''), facts([['Record', C.record(p)], ['Finishes', `${p.ko} by knockout, ${p.sb} by submission`], ['Titles', p.tt ? `${p.tt} won, ${p.df} defenses` : 'None'], ['Highest level', T[p.top].name], ['Best overall', String(ovr({ pk: p.pk }))], ['Earned', money(W.my.earned)], big && ['Biggest win', `${big.foe.n}, ${C.year(W, big.week)}`], ['All-time', `#${C.greats(W).indexOf(p) + 1} in history`]])),
      block('What next', el('div', { class: 'offers' }, btn('New fighter in this world', () => { W.me = null; W.my = null; fresh(); render(); }, 'plain strong'), btn('Start a whole new world', () => ask('Leave this world behind?', 'This world, its history and your career in it will be gone for good.', 'Make a new world', wipe)))), chart(p));
  }
  function wipe() { W = null; try { localStorage.removeItem(KEY); } catch (e) { /* nothing was saved */ } fresh(); render(); }

  /* ---------- rankings ---------- */
  function table(list, at = i => i + 1, side = p => ovr(p)) {
    return el('ol', { class: 'table' }, ...list.map((p, i) => el('li', {}, el('button', { type: 'button', class: 'tr' + (p.id === W.me ? ' me' : ''), 'data-k': 't' + p.id, onclick: () => profile(p) }, el('span', { class: 'at' }, at(i, p)), el('span', { class: 'nm' }, el('b', {}, p.n), el('small', {}, `${bg(p)}, ${age(p, p.ret || W.week)}`)), el('span', { class: 'rec' }, C.record(p)), el('span', { class: 'ov' }, side(p))))));
  }
  function ranksPane(p) {
    const own = C.orgOf(W, p), at = view.org === 'top' ? 'top' : C.org(W, view.org) && W.orgs.find(o => o.id === view.org) || own || W.orgs.find(o => o.tier === 6);
    const pick = el('select', { class: 'pick wide', 'aria-label': 'Ranking', 'data-k': 'pick', onchange: e => { view.org = e.target.value === 'top' ? 'top' : +e.target.value; render(true); } }, el('option', { value: 'top', selected: at === 'top' }, 'Top 50 in the world'),
      ...[6, 5, 4, 3, 2, 1].map(t => el('optgroup', { label: `Tier ${t}: ${T[t].name}` }, ...W.orgs.filter(o => o.tier === t).map(o => el('option', { value: o.id, selected: at === o }, o.name + (o === own ? ' (yours)' : ''))))));
    if (at === 'top') return [el('div', { class: 'col one' }, pick, table(C.world(W).slice(0, 50)))];
    const order = C.ranking(W, at), champ = at.champ != null;
    return [el('div', { class: 'col one' }, pick, el('button', { type: 'button', class: 'line-btn', onclick: () => club(at), 'data-k': 'club' }, el('span', {}, el('b', {}, `Tier ${at.tier}, ${T[at.tier].name.toLowerCase()}`), el('small', {}, `${at.city}, since ${C.year(W, at.from)}. Past champions and rules.`)), icon('next')),
      table(order, i => (champ ? (i ? i : 'C') : i + 1)))];
  }
  function club(o) {
    const r = C.rules(o), t = C.rules(o, true), champ = W.people[o.champ], past = o.reigns.slice().reverse(), open = !!o.m, line = open ? C.view(W, o).line : [];
    sheet(o.name, [facts([['Level', `Tier ${o.tier}, ${T[o.tier].name.toLowerCase()}`], ['Home', `${o.city}, ${o.nation}`], ['Founded', String(C.year(W, o.from))], ['Fights', `${r.rounds.length} × ${MMA.fmt(r.rounds[0])} in the ${r.venue}`], ['Title fights', `${t.rounds.length} × ${MMA.fmt(t.rounds[0])}`], open && ['Matchmaking', `${C.booker(W, o).name}. ${C.booker(W, o).blurb}`], line.length && [champ ? 'Next title shot' : 'Title contenders', champ ? line[0].n : line.slice(0, 2).map(p => p.n).join(' and ')], ['On the ground', [o.rules.groundElbows && 'elbows', o.rules.groundKnees && 'knees', o.rules.soccerKicks && 'soccer kicks'].filter(Boolean).join(', ') || 'punches only']]),
      el('h3', {}, 'Champions'), el('ul', { class: 'reigns' }, ...(champ ? [el('li', { class: 'now' }, el('span', {}, link(champ)), el('small', {}, `Since ${C.date(W, o.since)}, ${o.df} defense${o.df === 1 ? '' : 's'}`))] : [el('li', {}, 'The title is vacant')]), ...past.map(([id, a, b, d]) => el('li', {}, el('span', {}, link(W.people[id])), el('small', {}, `${C.year(W, a)}–${C.year(W, b)}, ${d} defense${d === 1 ? '' : 's'}`))))]);
  }

  /* ---------- the world ---------- */
  function worldPane() {
    const pages = [['news', 'News'], ['years', 'History'], ['greats', 'All-time']];
    const body = view.page === 'news' ? news(W.news) : view.page === 'greats' ? [el('p', { class: 'note' }, 'Ranked by titles, defenses and wins. Higher tiers count for far more.'), table(C.greats(W).slice(0, 50), i => i + 1, p => (W.hall.includes(p.id) ? 'Hall' : p.ret ? '' : 'Active'))]
      : el('ul', { class: 'years' }, ...W.years.slice().reverse().map(y => el('li', {}, el('b', {}, String(y.y)), el('p', {}, el('small', {}, 'World champion'), y.champ != null ? link(W.people[y.champ]) : 'Vacant'), el('p', {}, el('small', {}, 'Fighter of the year'), y.best != null ? link(W.people[y.best]) : 'Nobody'))));
    return [el('div', { class: 'col one' }, el('div', { class: 'seg', role: 'group', 'aria-label': 'World' }, ...pages.map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(view.page === k), 'data-k': 'w' + k, onclick: () => { view.page = k; render(true); } }, t))), ...[].concat(body))];
  }

  /* ---------- fighters ---------- */
  function bars(p) {
    const s = C.stats(p), lim = p.t ? limits(p) : null, show = p.id === W.me;
    return el('div', { class: 'levels' }, ...MMA.STATS.map(x => el('div', { class: 'level' }, el('span', {}, x.label), el('div', { class: 'track' }, el('i', { style: `width:${s[x.key]}%` }), show && lim ? el('u', { style: `left:${lim[x.key]}%` }) : null), el('b', {}, String(s[x.key])))));
  }
  function log(p) {
    const f = C.log(W, p.id);
    const gone = p.w + p.l + p.d - f.length, rest = gone > 0 ? el('p', { class: 'note' }, `${gone} older fight${gone > 1 ? 's are' : ' is'} no longer on record.`) : null;
    return f.length ? el('div', {}, el('ol', { class: 'log' }, ...f.map(x => el('li', {}, el('b', { class: 'res ' + x.res }, x.res), el('p', {}, el('span', {}, link(x.foe)), el('small', {}, `${{ KO: up(x.detail || 'knockout'), SUB: up(x.detail), DEC: 'Decision', Draw: 'Draw' }[x.how]}${x.how === 'KO' || x.how === 'SUB' ? `, round ${x.round}` : ''}`)), el('p', {}, el('span', {}, x.org ? x.org.name : ''), el('small', {}, `${C.date(W, x.week)}${x.title ? ', title fight' : ''}`))))), rest) : rest || el('p', { class: 'note' }, 'No fights on record yet.');
  }
  /* Overall, four times a year. */
  function chart(p) {
    const d = W.my && W.my.line;
    if (!d || d.length < 3) return '';
    const a = d[0][0], b = d[d.length - 1][0], lo = Math.floor(Math.min(...d.map(x => x[1])) / 10) * 10, hi = Math.ceil(Math.max(...d.map(x => x[1]), p.pot) / 10) * 10, X = w => 26 + 288 * (w - a) / (b - a), Y = v => 104 - 94 * (v - lo) / (hi - lo);
    const t = (x, y, s, anchor) => { const n = svg('text', { x, y, 'text-anchor': anchor || 'start' }); n.textContent = s; return n; };
    return block('Overall through the years', svg('svg', { viewBox: '0 0 320 124', class: 'graph', role: 'img', 'aria-label': `Overall went from ${d[0][1]} to ${d[d.length - 1][1]}` }, ...[lo, (lo + hi) / 2, hi].flatMap(v => [svg('path', { d: `M26 ${Y(v)}H314`, class: 'grid' }), t(20, Y(v) + 4, String(v), 'end')]),
      svg('path', { d: `M26 ${Y(p.pot)}H314`, class: 'pot' }), svg('path', { d: 'M' + d.map(x => `${X(x[0]).toFixed(1)} ${Y(x[1]).toFixed(1)}`).join('L'), class: 'run' }), t(26, 121, `Age ${Math.floor(C.age(W, p, a))}`), t(314, 121, `Age ${Math.floor(C.age(W, p, b))}`, 'end')), el('p', { class: 'note' }, 'The dashed line is your potential.'));
  }
  const WEAR = { 'chin.legs': 'Legs take kicks worse', 'strike.power': 'Less power in the hands', 'grapple.drive': 'Weaker drive', 'chin.skin': 'Scar tissue, cuts easily', 'chin.jaw': 'Punch resistance is fading' };
  function youPane(p) {
    const my = W.my, wear = Object.entries(my.wear).filter(([, v]) => v >= 1), past = C.pastPrime(W, p);
    return [el('div', { class: 'col' }, block('Abilities', bars(p), el('p', { class: 'note' }, 'The mark on each bar is your limit. Working on one thing for long enough moves its limit up.')), block('Body', longevity(p), facts([['Shape', p.ret ? 'Retired' : past ? 'Past your best years. The body is slowing down.' : age(p) < 27 ? 'Still growing' : 'In your best years'], ['Injuries', C.hurtNow(W).map(h => `${h.name}, ${weeks(h.until - W.week)}`).join(', ') || 'None'], wear.length && ['Lasting damage', wear.map(([k, v]) => `${WEAR[k]} (−${Math.round(v)})`).join(', ')]])),
      block('Career', facts([['Finishes', `${p.ko} by knockout, ${p.sb} by submission`], ['Titles', p.tt ? `${p.tt} won, ${p.df} defenses` : 'None yet'], ['Money', `${money(my.cash)} now, ${money(my.earned)} earned`], ['From', MMA.NATIONS[p.c].name]]), p.ret ? null : btn('Retire', () => ask('Retire for good?', `${p.n} will never fight again. The world goes on, and you can start over in it at 18.`, 'Retire', () => { C.end(W, 'You walked away on your own terms.'); tab = 'home'; done(true); }))), p.ret ? '' : chart(p)),
    el('div', { class: 'col' }, transfer(), block('Fights', log(p)))];
  }
  function profile(p) {
    if (!p || p.x) return;
    const o = C.orgOf(W, p), at = o && C.rank(W, p), me = W.me != null && C.me(W);
    sheet(null, [facts([['Record', `${C.record(p)}, ${p.ko} by knockout, ${p.sb} by submission`], ['Organization', o ? `${p.of || at === 0 ? ordinal(at) + ' in ' : ''}${o.name}` : p.ret ? `Retired in ${C.year(W, p.ret)}` : 'Free agent'], ['Titles', p.tt ? `${p.tt} won, ${p.df} defenses` : 'None'], p.foty && ['Fighter of the year', `${p.foty} time${p.foty > 1 ? 's' : ''}`], W.hall.includes(p.id) && ['Honors', 'Hall of Fame'], ['From', MMA.NATIONS[p.c].name]]),
      p.ret ? null : longevity(p), el('h3', {}, p.ret ? 'At their best' : 'Abilities'), bars(p), el('h3', {}, 'Fights'), log(p)], p, me && p.id === me.id ? 'red' : 'blue');
  }
  function sheet(title, kids, p, color = '') {
    const box = $('c-sheet'), close = el('button', { type: 'button', class: 'done', onclick: () => box.close() }, 'Done');
    box.className = 'sheet full c-sheet ' + color; box.setAttribute('aria-label', title || p.n);
    const head = p ? el('div', { class: 'id' }, el('header', { class: 'sheet-top' }, el('h2', {}, `${bg(p)}, ${p.ret ? `retired at ${age(p, p.ret)}` : `${age(p)} years old`}`), close),
      el('div', { class: 'id-card' }, el('div', {}, MMA.bigName('p', p.n), el('p', { class: 'sub-title' }, `Overall ${ovr(p)}`), el('p', { class: 'sub-title' }, `Potential ${C.scoutText(W, p)}`)), el('div', { class: 'art' }, crest(p, { labels: true })))) : el('header', { class: 'sheet-top' }, el('h2', {}, title), close);
    const body = el('div', { class: 'sheet-body' }, ...kids.filter(Boolean));
    box.replaceChildren(head, body);
    if (!box.open) box.showModal();
    body.scrollTop = 0; close.focus({ preventScroll: true });
  }

  /* ---------- time ---------- */
  function go() {
    const my = W.my;
    if (my.fight && my.fight.week <= W.week) return fight(false);
    C.advance(W, my.fight ? 60 : 4);
    done(true);
  }
  function fight(quick) {
    save();                                               // leaving halfway through changes nothing: it is the same fight again
    const cfg = C.fightConfig(W);
    const settle = F => { C.settle(W, F); tab = 'home'; mode = 'hub'; done(true); };
    if (quick) { const F = new MMA.Fight(cfg); F.skipToEnd(); return settle(F); }
    play(cfg, settle);
  }
  /* After anything changes: keep it, and draw it. */
  function done(top) { save(); render(top); }

  /* ---------- drawing ---------- */
  function render(top) {
    const box = $('c-body'), foot = $('c-foot'), hold = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null, at = box.scrollTop;
    $('career').dataset.mode = mode;
    $('c-title').textContent = mode === 'new' ? 'New fighter' : mode === 'build' ? 'New world' : TABS.find(t => t[0] === tab)[2];
    if (mode === 'build') { box.replaceChildren(); foot.replaceChildren(); return; }
    if (mode === 'new') {
      const [head, body, show] = newPane();
      box.replaceChildren(head, body); show(); foot.replaceChildren(el('button', { type: 'button', class: 'cta', onclick: start }, 'Turn professional')); if (top !== false) box.scrollTop = 0;
    } else {
      const p = C.me(W), my = W.my, ready = my.fight && my.fight.week <= W.week, pane = { home: homePane, ranks: ranksPane, world: worldPane, you: youPane }[tab](p);
      box.replaceChildren(...(tab === 'home' || tab === 'you' ? [band(p)] : []), ...(unsaved ? [el('p', { class: 'warn c-page' }, 'This browser will not save your career. It is gone when you close the page.')] : []), el('div', { class: 'c-page' + (pane.length > 1 ? ' two' : '') }, ...pane));
      box.scrollTop = top ? 0 : at;
      const act = p.ret || (!C.orgOf(W, p) && my.deals.length) ? null : ready ? 'Fight night' : my.fight ? 'Train until fight week' : 'Train for 4 weeks';
      foot.replaceChildren(...(act ? [el('button', { type: 'button', class: 'cta' + (ready ? ' ready' : ''), 'data-k': 'go', onclick: go }, act)] : []),
        el('nav', { 'aria-label': 'Career' }, ...TABS.map(([k, ic, name]) => el('button', { type: 'button', class: 'key', 'data-k': 'tab' + k, 'aria-current': tab === k ? 'page' : null, onclick: () => { tab = k; render(true); } }, icon(ic), el('span', {}, name)))));
    }
    if (hold) { const b = $('career').querySelector(`[data-k="${hold}"]`); if (b) b.focus({ preventScroll: true }); }
  }

  MMA.CareerView = {
    /* `start` plays a fight on the fight screen and calls back with it once it is over */
    init(start) { play = start; W = load(); for (const id of ['c-sheet', 'c-ask']) MMA.tapOutside($(id)); },
    home, open() { if (!W || W.me == null) { if (!draft) fresh(); } else mode = 'hub'; render(true); },
    leave() { if (mode === 'build') { mode = 'new'; } },
    get world() { return W; }
  };
})(globalThis.MMA = globalThis.MMA || {});
