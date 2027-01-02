/* Career mode's screens: a new fighter, the world being made, and the hub with its five tabs. Draws what js/career knows. */
(function (MMA) {
  const { el, $, icon, svg, clamp } = MMA, C = MMA.Career, KEY = 'text-mma-career-1', DRAFT = 'text-mma-draft', ROLLS = 3, T = MMA.TIERS;
  const TABS = [['home', 'home', 'Career'], ['ranks', 'bars', 'Rankings'], ['events', 'ticket', 'Events'], ['world', 'globe', 'World'], ['you', 'person', 'Fighter']];
  let W = null, tab = 'home', mode = 'hub', draft = null, view = { org: null, page: 'news' }, play = null, unsaved = false;

  /* ---------- saving ---------- */
  let ready = null, loaded = false, noted = null, saves = 0;                            // noted: a new fighter you were still making
  async function load() {
    const [career, sheet] = await Promise.all([MMA.Store.get(KEY), MMA.Store.get(DRAFT)]);
    try { W = career ? C.unpack(career) : null; } catch (e) { W = null; }
    noted = sheet; loaded = true; home();
  }
  /* Runs after everything you do. The word at the top says that it worked. */
  async function save() {
    const mine = ++saves, ok = await MMA.Store.set(KEY, C.pack(W));
    if (mine !== saves) return;                                                          // something newer is on its way
    const n = $('c-saved'), changed = unsaved === ok; unsaved = !ok;
    n.textContent = ok ? 'Saved' : 'Not saved'; n.className = ''; void n.offsetWidth; n.className = ok ? 'ok' : 'bad';
    if (changed && mode === 'hub' && !$('career').hidden) render(false);
  }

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
  const movePage = () => ({ title: 'Another device', body: [el('p', {}, 'Download your career here, then import the file on the other device.'), el('div', { class: 'rows' }, btn('Download career', download, 'plain strong'), canSend ? btn('Send career', send) : null, btn('Import career', pickFile)), el('p', { class: 'note' }, 'Devices do not update each other, so always take the newest file with you.')] });

  /* ---------- small pieces ---------- */
  const money = n => (Math.abs(n) >= 1e6 ? `$${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2)}M` : `$${Math.round(n).toLocaleString('en-US')}`);
  const up = s => s.replace(/^./, c => c.toUpperCase()), weeks = n => (n <= 0 ? 'this week' : n === 1 ? '1 week' : `${n} weeks`);
  const bg = p => MMA.BACKGROUNDS[p.bg].name, ovr = p => Math.round(C.ovr(p)), age = (p, w) => Math.floor(C.age(W, p, w));
  const btn = (text, onclick, cls = 'plain', k) => el('button', { type: 'button', class: cls, onclick, 'data-k': k || text }, text);
  const block = (title, ...kids) => el('section', { class: 'block' }, title ? el('h2', {}, title) : null, ...kids);
  const limits = p => Object.fromEntries(C.KEYS.map((k, i) => [k, Math.round(C.ceiling(p, i))]));
  /* Limits only show once you know how good you can get. */
  const sure = p => p.ret || C.age(W, p) >= 27;
  /* You know your own numbers, and those of fighters you once were. Everybody else is the coach's guess. */
  const yours = p => p.id === W.me || !!p.you, about = a => `about ${a[0]}\u2060–\u2060${a[1]}`;
  const quote = (says, more) => el('div', { class: 'coach' }, el('q', {}, says), el('p', {}, el('b', {}, C.coach(W).name), more));
  /* How a fight looks to the coach, in two words, and one line of advice. The odds are in the two words already, so the line leaves them out. */
  const ODDS = [['Long shot', 'poor'], ['Hard fight', 'hard'], ['Even', ''], ['Should win', 'good'], ['Easy win', 'good']], odds = x => ODDS[C.read(W, W.people[x.foe]).chance];
  const tip = x => { const s = C.coachOn(W, x), first = MMA.ODDS.flat().find(t => s.startsWith(t) && s.length > t.length + 4); return first ? s.slice(first.length).trim() : s; };
  /* Up to three big numbers next to each other, and what is only worth a tap. */
  const figs = (...list) => el('div', { class: 'figs' }, ...list.filter(Boolean).map(([big, small, cls]) => el('p', {}, el('b', { class: `${cls || ''}${/^[A-Z][a-z]+ /.test(big) ? ' word' : ''}` }, big), el('small', {}, small))));
  const more = MMA.more;
  const row = (k, title, text, go, o = {}) => el('button', { type: 'button', class: 'line-btn', 'data-k': k, onclick: go }, el('span', {}, el('b', {}, title), text ? el('small', { class: o.cls || '' }, text) : null), o.dot ? el('i', { class: 'dot' }) : null, icon('next'));
  const crest = (p, o = {}) => MMA.crest(C.stats(p), Object.assign({ number: true, ghost: p.t && p.id === W.me && sure(p) ? limits(p) : null }, o));
  /* Long lists start short. The rest is one tap away, and you are always in it. */
  const few = (k, list, n = 10) => (view.all === k || list.length <= n + 2 ? [list, null] : [list.slice(0, n).concat(list.slice(n).filter(p => p && p.id === W.me)), btn(`Show all ${list.length}`, () => { view.all = k; render(false); }, 'plain', 'showall')]);
  const ordinal = at => (at === 0 ? 'Champion' : `#${at}`);
  const link = (p, rank) => (!p ? 'Unknown' : p.x ? el('span', {}, p.n) : el('button', { type: 'button', class: 'name-link', onclick: () => profile(p), 'data-k': 'p' + p.id }, MMA.rank(rank), p.n));
  const tag = p => C.rankTag(W, p), rk = p => MMA.rank(tag(p)), isNew = p => (tag(p) ? '' : 'New here');
  /* The titles somebody has held: where, when, and how often they defended each. */
  const belts = p => el('ul', { class: 'belts' }, ...C.titles(W, p).map(t => el('li', { class: t.to == null ? 'now' : '' },
    el('span', {}, el('button', { type: 'button', class: 'name-link', onclick: () => club(t.org), 'data-k': `belt${t.org.id}.${t.from}` }, t.org.name), el('small', {}, `Tier ${t.org.tier}, ${T[t.org.tier].name.toLowerCase()}`)),
    el('span', {}, el('b', {}, t.df ? `Defended ${t.df === 1 ? 'once' : t.df === 2 ? 'twice' : `${t.df} times`}` : t.to == null ? 'No defense yet' : 'Never defended'), el('small', {}, t.to == null ? `Since ${C.date(W, t.from)}` : `${C.date(W, t.from)} to ${C.date(W, t.to)}`)))));
  const titleCount = p => { const t = C.titles(W, p), d = t.reduce((n, x) => n + x.df, 0); return t.length ? `${t.length} won, ${d} defense${d === 1 ? '' : 's'}` : ''; };
  /* How much career is left in the body. It only ever goes down. */
  const longevity = (p, label = 'Career longevity') => {
    const v = Math.round(p.lon);
    return el('div', { class: 'life', role: 'img', 'aria-label': `${label}: ${v} percent, ${C.bodyText(p.lon).toLowerCase()}` },
      el('p', {}, el('b', {}, label), el('span', {}, `${v}%, ${C.bodyText(p.lon).toLowerCase()}`)), el('div', { class: 'life-bar' + (v < 25 ? ' low' : v < 50 ? ' mid' : '') }, ...Array.from({ length: 20 }, (_, i) => el('i', { class: i * 5 < p.lon ? 'on' : '' }))));
  };
  /* Hype, as a bar that fills up. */
  const HEAT = [[35, 'quiet'], [55, 'some interest'], [72, 'building'], [86, 'hot'], [999, 'huge']];
  const meter = (label, n) => { const text = HEAT.find(x => n < x[0])[1]; return el('div', { class: 'life hype', role: 'img', 'aria-label': `${label}: ${n} of 100, ${text}` }, el('p', {}, el('b', {}, label), el('span', {}, `${n}, ${text}`)), el('div', { class: 'life-bar' }, ...Array.from({ length: 20 }, (_, i) => el('i', { class: i * 5 < n ? 'on' : '' })))); };
  const many = n => n.toLocaleString('en-US'), seats = (sold, cap, over) => (sold >= cap * .985 ? `Sold out, ${many(sold)} people` : `${many(sold)} of ${many(cap)} seats ${over ? 'filled' : 'sold'}`);
  const whys = list => (list.length ? el('p', { class: 'whys' }, list.slice(0, 3).join('. ') + '.') : null);
  const facts = (rows, cls = '') => el('dl', { class: 'facts' + cls }, ...rows.filter(Boolean).flatMap(([a, b]) => [el('dt', {}, a), el('dd', {}, b)]));
  function ask(title, text, action, go) {
    const box = $('c-ask');
    box.replaceChildren(el('h2', {}, title), el('p', {}, text), ...(action ? [el('button', { type: 'button', class: 'cta', onclick: () => { box.close(); go(); } }, action)] : []), el('button', { type: 'button', class: 'plain', onclick: () => box.close() }, action ? 'Go back' : 'OK'));
    box.showModal();
  }

  /* ---------- the title screen ---------- */
  function home() {
    const p = W && C.me(W);
    $('go-career').replaceChildren(el('span', { class: 'who' }, MMA.bigName('span', 'Career'),
      el('span', { class: 'style' }, !loaded ? 'Opening your career' : p ? p.n : 'Start at 18. Fight your way up.'),
      p ? el('span', { class: 'gameplan' }, p.ret ? `Retired, ${C.record(p)}` : C.record(p)) : null,
      el('span', { class: 'edit' }, icon('play'), p ? (p.ret ? 'Look back' : 'Continue') : loaded ? 'New career' : 'Career')), ...(p ? [crest(p, { labels: true })] : []));
    $('go-single').replaceChildren(el('span', { class: 'who' }, MMA.bigName('span', 'One fight'), el('span', { class: 'style' }, 'Any two fighters, any rules'), el('span', { class: 'edit' }, icon('play'), 'Set it up')));
  }

  /* ---------- a new fighter ---------- */
  const dice = () => new MMA.RNG(Math.random() * 2 ** 32);
  /* Who you will be. The talent is rolled but never shown, and kept with the rolls you have left, so opening the page again changes nothing. */
  const person = r => { const c = r.int(0, MMA.NATIONS.length - 1), a = MMA.NAMES[c]; return { n: `${r.pick(a.first)} ${r.pick(a.last)}`, c }; };
  const keep = () => { noted = draft ? JSON.stringify(draft) : null; if (draft) MMA.Store.set(DRAFT, noted); else MMA.Store.del(DRAFT); };
  /* The coach watches whoever was just rolled. */
  const listen = d => { d.says = C.coachSays(dice(), d.from, MMA.COACHES[d.coach], d.said); d.said = d.said.concat(d.says); return d; };
  /* Which class, and how big for it. A world that already has a class keeps it. */
  function classes(d, changed) {
    const set = W && W.cls != null ? MMA.CLASSES[W.cls] : null, say = el('p', { class: 'note', 'aria-live': 'polite' });
    const press = (box, i) => [...box.children].forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
    const list = el('div', { class: 'focus classes', role: 'group', 'aria-label': 'Weight class' }, ...MMA.CLASSES.map((c, i) => el('button', { type: 'button', 'data-k': 'c' + c.id, onclick: () => { d.cls = i; show(); changed(); } }, el('span', {}, c.name), el('small', {}, C.kg(c.limit)))));
    const size = el('div', { class: 'seg', role: 'group', 'aria-label': 'Your size' }, ...['Small', 'Average', 'Big'].map((t, i) => el('button', { type: 'button', 'data-k': 'z' + i, onclick: () => { d.build = i - 1; show(); changed(); } }, t)));
    const show = () => { const c = set || MMA.CLASSES[d.cls], lb = Math.round(c.limit * (c.walk + c.span * d.build)); press(list, d.cls); press(size, d.build + 1); say.textContent = `${MMA.BUILDS[d.build + 1].blurb} About ${C.about(lb)} between fights.`; };
    show();
    return [block('Weight class', set ? el('p', {}, `Everybody in this world fights at ${set.name.toLowerCase()}, ${C.kg(set.limit)}.`) : list), block('Your size in the class', size, say)];
  }
  function kept() {
    try {
      const d = JSON.parse(noted), f = d.from, ok = a => Array.isArray(a) && a.length === 8 && a.every(Number.isFinite);
      if (!MMA.COACHES[d.coach] || !Array.isArray(d.says) || !d.says.length || ![...d.says, ...d.said].every(x => typeof x === 'string')) { d.coach = dice().int(0, MMA.COACHES.length - 1); d.said = []; listen(d); }
      if (!MMA.CLASSES[d.cls] || ![-1, 0, 1].includes(d.build)) { d.cls = 3; d.build = 0; }
      return typeof d.n === 'string' && MMA.NATIONS[d.c] && Number.isInteger(d.left) && d.left >= 0 && d.left <= ROLLS && MMA.BACKGROUNDS[f.bg] && ok(f.t) && ok(f.s) && Number.isFinite(f.pot) && Number.isFinite(f.level) ? d : null;
    } catch (e) { return null; }
  }
  function fresh() {
    const r = dice();
    draft = kept() || listen(Object.assign(person(r), { from: C.prospect(r, r.pick(Object.keys(MMA.BACKGROUNDS))), left: ROLLS, coach: r.int(0, MMA.COACHES.length - 1), said: [], cls: 3, build: 0 }));
    keep(); mode = 'new';
  }
  function newPane() {
    const d = draft, coach = MMA.COACHES[d.coach], art = el('div', { class: 'new-art' }), note = el('div', { class: 'new-note', 'aria-live': 'polite' });
    const show = () => {
      art.replaceChildren(MMA.crest(MMA.BACKGROUNDS[d.from.bg].typical, { labels: true }));          // what the style looks like, not what you are
      note.replaceChildren(el('q', {}, d.says.join(' ')), el('span', {}, el('b', {}, coach.name), ` ${coach.about}`), d.left === ROLLS ? el('span', {}, 'Your talent is hidden. This is only a hint.') : d.left ? '' : el('span', {}, 'This is who you are.'));
      roll.disabled = !d.left; roll.lastChild.textContent = d.left ? `Reroll talent (${d.left})` : 'No rerolls left';
      for (const x of list.children) x.classList.toggle('on', x.dataset.bg === d.from.bg);
      keep();
    };
    const name = el('input', { type: 'text', class: 'name-input', 'aria-label': 'Name', maxLength: 24, value: d.n, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done', onkeydown: e => { if (e.key === 'Enter') name.blur(); }, oninput: () => { d.n = name.value; fit(); keep(); } });
    const fit = () => name.style.setProperty('--wide', MMA.wide(name.value || 'Name'));
    const list = el('div', { class: 'styles', role: 'radiogroup', 'aria-label': 'Fighting style' }, ...Object.entries(MMA.BACKGROUNDS).map(([k, b]) => el('div', { class: 'style-row', 'data-bg': k }, el('label', {},
      el('input', { type: 'radio', name: 'c-style', value: k, checked: k === d.from.bg, onchange: () => { d.from = C.restyle(d.from, k); show(); } }), MMA.crest(b.typical), el('span', {}, el('b', {}, b.name), el('small', {}, b.blurb.split('. ')[0] + '.'))))));
    const from = el('select', { class: 'pick', 'aria-label': 'Nationality', onchange: e => { d.c = +e.target.value; keep(); } }, ...MMA.NATIONS.map((n, i) => el('option', { value: i, selected: i === d.c }, n.name)));
    const roll = el('button', { type: 'button', class: 'roll', 'data-k': 'roll', onclick: () => { if (!d.left) return; d.left--; d.from = C.prospect(dice(), d.from.bg); listen(d); show(); } }, icon('dice'), el('span', {}, ''));
    const all = el('button', { type: 'button', class: 'roll', 'data-k': 'all', onclick: () => { Object.assign(d, person(dice())); keep(); render(false); } }, icon('dice'), el('span', {}, 'New name'));
    fit();
    return [el('header', { class: 'band' }, el('div', { class: 'band-in' }, el('div', { class: 'band-who' }, el('p', { class: 'band-date' }, '18 years old, no fights'), name, from), art), note, el('div', { class: 'rolls' }, roll, all)),
      el('div', { class: 'c-page' }, el('div', { class: 'rows bring' }, row('bring', 'Import career', 'From another device', pickFile)), ...classes(d, keep), block('Style', list)), show];
  }
  function start() {
    const d = draft, name = d.n.trim() || 'Nobody Special', go = () => { C.begin(W, { n: name, c: d.c, from: d.from, coach: d.coach, build: d.build, cls: d.cls }); draft = null; keep(); mode = 'hub'; tab = 'home'; view = { org: null, page: 'news' }; save(); render(); };
    if (W && W.me == null) return go();
    /* the history of the sport, a year at a time */
    mode = 'build'; render();
    const it = C.create(Math.floor(Math.random() * 2 ** 31), new Date().getFullYear(), d.cls), box = $('c-body');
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
    return el('header', { class: 'band' }, el('div', { class: 'band-in' }, el('div', { class: 'band-who' }, el('p', { class: 'band-date' }, p.ret ? `Retired in ${C.year(W, p.ret)}` : `${C.date(W)}, ${C.weekOf(W)}`), MMA.bigName('h1', p.n, tag(p)),
      el('p', { class: 'band-line' }, `${bg(p)}, ${age(p, p.ret || W.week)}${C.cls(W) ? `, ${C.cls(W).name.toLowerCase()}` : ''}`), el('p', { class: 'band-rec' }, C.record(p)),
      el('p', { class: 'band-line' }, o ? `${p.of || at === 0 ? ordinal(at) + ' in ' : 'New in '}${o.name}` : p.ret ? C.verdict(W, p) : 'No contract'), el('p', { class: 'band-line band-cash' }, el('b', { 'aria-label': `${money(W.my.cash)} in the bank` }, money(W.my.cash)))), crest(p, { labels: true })),
      el('div', { class: 'band-foot' }, longevity(p), el('p', {}, el('b', {}, 'Potential'), el('span', { class: C.known(W, p) ? '' : 'unknown' }, C.scoutText(W, p)))));
  }

  /* Your next fight, behind the big card on the front page. */
  function fightPage() {
    const b = W.my.fight; if (!b) return null;
    const p = C.me(W), foe = W.people[b.foe], o = C.org(W, b.org), left = b.week - W.week, hurt = C.excuse(W), hurtIn = hurt && b.brave !== hurt.name + hurt.until ? hurt : null, two = b.red ? [p, foe] : [foe, p], q = C.read(W, foe), due = C.mustWeigh(W) || C.mustDecide(W);
    const half = (x, i) => el('div', { class: `half ${i ? 'blue' : 'red'}` }, MMA.bigName('p', x.n, tag(x)), el('p', {}, `${C.record(x)}, ${bg(x)}`), b.wt ? el('p', {}, C.kg((x === p ? b.wt : b.wt.foe).in)) : null);
    return { title: b.title ? forTitle(b.org) : b.top ? 'Contender fight' : 'Next fight', body: [el('div', { class: 'bill' }, el('div', { class: 'bill-sides' }, half(two[0], 0), half(two[1], 1), el('span', { class: 'vs', 'aria-hidden': 'true' }, 'VS'))),
      figs([left <= 0 ? 'Now' : String(left), left <= 0 ? 'fight week' : left === 1 ? 'week' : 'weeks'], [money(b.pay), 'twice if you win'], [...odds(b).slice(0, 1), 'coach says', odds(b)[1]]),
      C.mustDecide(W) ? decide(b) : hurtIn ? camp(b, hurtIn) : null, job() ? el('p', { class: 'warn' }, job()) : null, b.wt && !b.wt.ask ? weighed(b) : b.wt && b.wt.in < b.wt.lb ? el('p', { class: 'note' }, worn(b.wt.drain)) : null, quote(tip(b)),
      el('div', { class: 'rows' }, row('foe', foe.n, `${bg(foe)}, ${age(foe)}`, () => profile(foe)), planRow(), onCard(o, b)),
      more('Details', facts([['Event', `${o.name} ${b.ev}`], ['Date', C.day(W, b.week)], ['Length', `${up(length(o, b.title || b.top))}.${ways(o)}`], ['You', `Overall ${ovr(p)}`], [C.last(foe.n), `Overall ${about(q.all)}`], C.cls(W) && ['Size', `${C.sizeText(W, foe)}`]])),
      el('div', { class: 'bill-do' }, !due && left <= 0 ? btn('Just the result', () => { $('c-sheet').close(); fight(true); }) : null, hurtIn || b.wt || due ? null : hurt ? btn('Pull out hurt', () => ask('Pull out with a doctor\'s note?', outText(b, o), 'Pull out', () => { C.withdraw(W); done(true); })) : left <= 0 ? null : btn('Pull out', () => ask('Pull out of the fight?', 'You lose the purse, and the matchmaker will hold it against you far more than turning a fight down.' + (o.champ === W.me ? ' They will also take your title away.' : W.my.no ? ' It will end your contract.' : ''), 'Pull out', () => { C.walkOut(W); done(true); })))] };
  }
  /* Hurt while getting ready for it. Staying in and pulling out are both fine, and you can still change your mind before the weigh-in. */
  const AILS = { hand: 'You would feel that hand with everything it hits.', arm: 'Your punches and your grip on that side would suffer.', leg: 'You would move worse and kick with less on that side.', ribs: 'You would run out of breath sooner, and they will go after the ribs.' };
  const outText = (b, o) => `Pull out and you get no purse, but nobody blames you${o.champ === W.me ? ', and you keep the title' : ''}. They call again when you are healed.`;
  function camp(b, h) {
    const o = C.org(W, b.org), spare = b.week - h.until, go = b.week - W.week;
    return el('div', { class: 'decide camp' }, el('p', {}, el('b', {}, `${h.name}.`), ` Heals in ${weeks(h.until - W.week)}${go > 0 ? `, fight in ${weeks(go)}` : ', and it is fight week'}. `,
      spare >= 4 ? 'In time, but it costs you part of your camp.' : spare >= 0 ? 'Only just in time, with hardly any training.' : `Not in time. ${AILS[h.kind] || ''}`),
      el('div', { class: 'offer-do' }, btn('Pull out', () => { C.withdraw(W); done(true); }, 'plain', 'campOut'), btn('Stay in the fight', () => { b.brave = h.name + h.until; done(); }, 'plain strong', 'campIn')), el('p', { class: 'note' }, outText(b, o)));
  }
  /* The plan for the fight: the coach's, until you make your own. */
  const planName = () => { const o = C.org(W, W.my.fight.org); return MMA.fill(MMA.OFFENSE[C.plan(W).game.off].name, MMA.venueWords(C.rules(o).venue)); };
  function openPlan() {
    const q = C.plan(W), b = W.my.fight, words = MMA.venueWords(C.rules(C.org(W, b.org)).venue), by = C.coach(W).name;
    MMA.planner({ title: 'Fight plan', by, says: `${MMA.OFFENSE[q.counsel.draft().off].cue} And on defense: ${MMA.DEFENSE[q.counsel.draft().def].cue}`, game: q.game, counsel: q.counsel, words, use: g => { if (JSON.stringify(g) === JSON.stringify(q.counsel.draft())) delete b.plan; else b.plan = g; done(); } });
  }
  const planRow = () => row('plan', 'Fight plan', `${planName()}${C.plan(W).mine ? ', your own plan' : ''}`, openPlan, { cls: C.plan(W).mine ? 'fits' : '' });
  /* How much people want to see your fight, and how many bought a ticket. */
  const heat = b => { const o = C.org(W, b.org); return C.hype(W, o, C.myBout(W) || { a: W.me, b: b.foe, title: b.title, top: b.top, tk: (b.sell || []).reduce((n, s) => n + s[1], 0) }); };
  function hypePage() {
    const b = W.my.fight; if (!b) return null;
    const o = C.org(W, b.org), h = heat(b), g = C.myBout(W) && C.gate(W, o);
    return { title: 'Hype', body: [meter('Hype', h.n), g ? el('p', { class: 'note' }, `${g.hall}. ${seats(g.sold, g.cap)}.`) : null, b.heard && !C.provoked(W) ? el('p', { class: 'heard' }, el('b', {}, `${C.last(W.people[b.foe].n)}: `), b.heard) : null, h.why.length ? more('Why', whys(h.why)) : null, ...promote(b)] };
  }
  /* What you can do to sell it. Each thing once. */
  function promote(b) {
    const can = C.canSell(W), done0 = b.sell || [], foe = W.people[b.foe], late = b.week <= W.week, S = MMA.SELL, left = MMA.SELL_MOST - done0.filter(x => !S[x[0]].late && !S[x[0]].answer).length, you = C.last(foe.n), name = { you, me: C.last(C.me(W).n) };
    if (!can.length && !done0.length) return [];
    const v = C.voice(W, foe), tone = C.tone(b), hot = C.feud(W, C.me(W), foe) >= 30, some = can.some(k => !S[k].answer);
    const row = k => { const q = C.suits(W, k), peace = k === 'respect' && hot; return el('button', { type: 'button', class: 'line-btn', 'data-k': 'sell' + k, onclick: () => { C.sell(W, k); done(); } }, el('span', {}, el('b', {}, peace ? 'Make peace' : S[k].name), el('small', {}, peace ? 'Cools the bad blood down. Less to talk about, but a cleaner fight.' : S[k].blurb), q.why ? el('small', { class: q.warn ? 'bad-fit' : 'fits' }, q.why) : null), icon('next')); };
    const group = (k, title, ...first) => { const list = can.filter(x => S[x].group === k); return list.length ? [el('h3', {}, title), ...first, ...list.map(row)] : []; };
    const shut = some && tone ? (tone === 'bad' ? (late ? 'After what you said, a handshake would fool nobody.' : 'After what you said, kind words would fool nobody.') : C.provoked(W) ? '' : `You spoke well of ${you}, so insults are off the table unless they start it.`) : '';
    return [some ? el('h3', {}, late ? 'The face-off' : 'Sell the fight') : null, some ? el('p', { class: 'note' }, late ? 'One chance, and every camera is on you.' : `${left} left before fight week. A full house pays you extra.`) : null,
      can.length ? el('p', { class: 'who-talks' }, el('b', {}, `${you}: `), MMA.REACT[v]) : null,
      done0.length ? el('ul', { class: 'sold' }, ...done0.map(([k, gain, say, did]) => el('li', {}, el('p', {}, el('b', {}, S[k].name), el('span', { class: 'plus' }, `+${gain} hype`)), el('p', {}, did || MMA.fill(S[k].did[0], name)), say ? el('p', { class: 'heard' }, el('b', {}, `${you}: `), say) : null))) : null,
      ...group('answer', `${you} went after you`, el('p', { class: 'heard' }, b.heard)), ...group('say', 'What you say'), ...group('show', 'For the cameras'), ...group('late', 'What you do'), shut ? el('p', { class: 'note' }, shut) : null];
  }
  function onCard(o, b) {
    const x = C.myBout(W);
    return x ? el('button', { type: 'button', class: 'line-btn', 'data-k': 'card', onclick: () => openEvent(o, o.card.no) }, el('span', {}, el('b', {}, C.slot(o.card, x)), el('small', {}, `${o.card.list.length} fights on the card`)), icon('next'))
      : null;
  }
  /* How long a fight is, and what is at stake. */
  const length = (o, long) => {
    const { rounds: r, extra } = C.rules(o, long), n = r.length - 1;
    return r[0] === r[n] ? `${r.length} rounds of ${MMA.fmt(r[0])}${extra ? ', and one more if the judges have it even' : ''}` : `a ${MMA.fmt(r[0])} round, then ${n === 1 ? 'one' : 'two'} of ${MMA.fmt(r[1])}`;
  };
  /* What else is unusual about fights there, as a sentence, or nothing. */
  const ways = o => { const r = C.rules(o), w = [r.rest > 60 && `${r.rest / 60}-minute breaks`, r.scoring === 'whole' && 'judged as one whole fight'].filter(Boolean); return w.length ? ` ${up(w.join(', '))}.` : ''; };
  /* Your own title fight, by what you have at stake. */
  const forTitle = org => (C.org(W, org).champ === W.me ? 'Title defense' : 'Title fight');
  const KIND = { title: 'Title shot', defense: 'Title defense', up: 'Step up', even: 'Even match', down: 'Should win' };      // offers from before there were matchmakers
  const mood = () => { const t = [C.mood(W), job()].filter(Boolean).join(' '); return t ? el('p', { class: 'warn' }, t) : null; };
  const job = () => (C.onTheLine(W, C.me(W)) ? 'Your job is on the line. Lose the next one and they may let you go.' : '');
  /* Everything that waits for your answer, one at a time: contracts first, then fights. */
  let nth = 0;
  const waiting = () => { const my = W.my, p = C.me(W); return p.ret || my.fight ? [] : [...my.deals.map(d => ({ d, k: 'd' + d.org })), ...(C.orgOf(W, p) ? my.offers.map(x => ({ x, k: 'x' + x.foe })) : [])]; };
  const openOffer = i => { nth = i; page(offerPage); };
  function offerPage() {
    const all = waiting(); if (!all.length) return null;
    nth = Math.min(nth, all.length - 1);
    const go = n => () => { nth = n; page(offerPage); }, turn = (n, ic, label) => el('button', { type: 'button', class: 'turn', 'aria-label': label, 'data-k': 'turn' + ic, disabled: !all[n], onclick: go(n) }, icon(ic));
    const x = all[nth].d ? dealPage(all[nth].d) : boutPage(all[nth].x);
    return Object.assign(x, { pager: all.length > 1 ? el('span', { class: 'pager' }, turn(nth - 1, 'back', 'Previous offer'), `${nth + 1} of ${all.length}`, turn(nth + 1, 'next', 'Next offer')) : null });
  }
  const answer = left => `Answer within ${weeks(Math.max(1, left))}.`;
  function boutPage(x) {
    const o = C.orgOf(W, C.me(W)), my = W.my, foe = W.people[x.foe], left = x.week - W.week, q = C.read(W, foe), no = () => { C.refuse(W, x); done(); };
    return { title: x.title ? `${forTitle(C.me(W).org)} offer` : 'Fight offer', color: 'blue', gold: x.title, who: foe,
      body: [figs([left <= 0 ? 'Now' : String(left), left === 1 ? 'week' : left <= 0 ? 'this week' : 'weeks'], [money(x.pay), 'twice if you win'], [odds(x)[0], 'coach says', odds(x)[1]]), mood(), quote(tip(x)),
        el('div', { class: 'rows' }, row('foe', `About ${C.last(foe.n)}`, [isNew(foe), `${age(foe)} years old`].filter(Boolean).join(', '), () => profile(foe))),
        more('Why this fight?', el('p', { class: 'why' }, x.why || 'It is a fight that makes sense for them.'), facts([['Kind', KIND[x.kind] || x.kind], ['Event', `${o.name} ${o.ev + (x.week > o.next ? 1 : 0)}`], ['Date', C.day(W, x.week)], ['Length', `${up(length(o, x.title || x.top))}.${ways(o)}`], ['You', `Overall ${ovr(C.me(W))}`], [C.last(foe.n), `Overall ${about(q.all)}`], C.cls(W) && ['Size', C.sizeText(W, foe)]])),
        el('p', { class: 'note' }, `${answer(x.until - W.week)} ${x.why && !x.soft ? 'No answer counts as a no.' : 'You can say no without a grudge.'}`)],
      foot: [btn('Turn down', () => (!x.soft && x.why && my.offers.length < 2 && ((my.no || 0) > 1 || (o.champ === W.me && my.no)) ? ask(o.champ === W.me ? 'Give up your title?' : 'Lose your contract?', C.mood(W), 'Turn it down', no) : no()), 'cta quiet', 'no' + x.foe), btn('Take it', () => { C.accept(W, x); done(true); }, 'cta', 'take' + x.foe)] };
  }
  /* ---------- contracts ---------- */
  const fightsOf = n => (n === 1 ? '1 fight' : `${n} fights`), pct = x => `${Math.round(x * 100)}%`, K = MMA.CLAUSES;
  const clauses = (c, good) => Object.keys(K).filter(k => c[k] && !!K[k].good === good);
  /* What else is in it, good things first. */
  const extras = d => { const owed = C.owed(W, d), tags = [d.sign && [1, `${money(C.signing(W, d))} for signing`], ...clauses(d.c, true).map(k => [1, K[k].name]), ...clauses(d.c, false).map(k => [0, K[k].name]), owed && [0, `${money(owed)} to get out now`]].filter(Boolean); return tags.length ? el('ul', { class: 'tags' }, ...tags.map(([good, t]) => el('li', { class: good ? 'good' : '' }, el('b', { 'aria-hidden': 'true' }, good ? '+' : '−'), t))) : null; };
  const meaning = c => { const a = Object.keys(K).filter(k => c[k]); return a.length ? more('What the clauses mean', el('ul', { class: 'clauses' }, ...a.map(k => el('li', {}, el('b', {}, K[k].name), el('small', {}, K[k].blurb))))) : null; };
  function signing(d) {
    const o = C.org(W, d.org), now = C.orgOf(W, C.me(W)), my = W.my, other = now && now !== o, owed = C.owed(W, d), why = [];
    const go = () => { const got = C.signWith(W, d); $('c-sheet').close(); view.org = null; done(true); if (got === 'matched') ask('They matched it', `${now.name} pays you the same as ${o.name} would have. That is their right, so you stay with them.`); };
    if (other && now.champ === W.me) why.push(`You leave the ${now.name} title behind.`);
    if (owed) why.push(`Getting out of your contract costs ${money(owed)}.`);
    if (other && C.overdue(W) && my.deal.c.match && o.tier <= now.tier) why.push(`${now.name} may match this offer, and then you stay with them.`);
    return why.length ? ask(`Sign with ${o.name}?`, why.join(' '), `Sign with ${o.name}`, go) : go();
  }
  const broke = d => (C.canSign(W, d) ? null : el('p', { class: 'warn' }, `You cannot pay the ${money(C.owed(W, d))} it takes to get out of your contract. Ask them to pay it, or wait.`));
  const signBtn = (d, cls = 'plain strong') => { const b = btn('Sign', () => signing(d), cls, 'sign' + d.org); b.disabled = !C.canSign(W, d); return b; };
  function dealPage(d) {
    const o = C.org(W, d.org), champ = W.people[o.champ], r = C.rules(o), own = C.orgOf(W, C.me(W)) === o, left = d.until - W.week;
    return { title: own ? 'New contract' : 'Contract offer', org: o,
      body: [figs([String(d.n), d.n === 1 ? 'fight' : 'fights'], [money(C.show0(o, d.pay)), 'twice if you win'], [d.raise ? `+${pct(d.raise)}` : '0%', 'after a win']), extras(d), broke(d),
        own ? el('p', {}, d.kind === 'early' ? 'On top of the fight you have left. Sign now and you are safe. Win first and you are worth more.' : 'You keep your place in the ranking.') : quote(C.fit(W, o, W.my.deals.indexOf(d))), meaning(d.c),
        own ? null : more('About them', C.pitch(W, o, C.me(W)) ? el('p', { class: 'why' }, C.pitch(W, o, C.me(W))) : null, facts([['Home', o.city], ['Length', `${up(length(o))}.${ways(o)}`], ['Held in', `The ${r.venue}${o.rules.soccerKicks ? ', soccer kicks allowed' : ''}`], ['Champion', champ ? champ.n : 'None'], ['Signs', C.taste(W, o).name], ['Matchmaker', C.booker(W, o).name]]), el('p', { class: 'note' }, `${C.taste(W, o).blurb} ${C.booker(W, o).blurb}`), btn('Look them up', () => club(o), 'plain', 'o' + o.id)),
        left < 500 ? el('p', { class: 'note' }, `${answer(left)}${C.overdue(W) ? ' Sign nowhere and you are a free agent.' : ''}`) : null],
      foot: [btn(d.agreed ? 'Read again' : d.tries ? 'Negotiate' : 'Last offer', () => talks(d), 'cta quiet', 'talk' + o.id), signBtn(d, 'cta')] };
  }
  /* Contract talks: change what you like, see what your coach thinks, and ask. */
  function talks(d) {
    let want = { n: d.n, pay: d.pay, sign: d.sign, raise: d.raise, c: Object.assign({}, d.c) };
    const o = C.org(W, d.org), S = C.dealer(W, o), L = C.leverage(W, o, C.me(W)), box = el('div', { class: 'talks' });
    const reset = () => { want = { n: d.n, pay: d.pay, sign: d.sign, raise: d.raise, c: Object.assign({}, d.c) }; };
    const put = () => { const got = C.bargain(W, d, want); save(); if (got === 'walk') { $('c-sheet').close(); done(true); return ask('They walked out', `${d.say} The offer from ${o.name} is gone.`); } reset(); draw(); box.parentNode.scrollTop = 0; };
    function draw() {
      const hold = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null, open = d.tries > 0, same = C.sameTerms(d, want), list = C.clausesFor(W, d), at = (k, v) => [el('small', { class: 'was' }, same || v == null ? '' : v)];
      const row = (k, name, text, was) => { const less = C.nudge(W, d, want, k, -1), more = C.nudge(W, d, want, k, 1), step = (x, sign, word) => el('button', { type: 'button', class: 'step', 'data-k': `${k}${word}`, disabled: !open || !x, 'aria-label': `${name}: ${word}`, onclick: () => { want = x; draw(); } }, sign);
        return el('div', { class: 'opt' }, el('span', {}, name, text !== was ? el('small', {}, `They offer ${was}`) : null), el('div', { class: 'stepper' }, step(less, '−', 'less'), el('output', {}, text), step(more, '+', 'more'))); };
      const cash = (t, k) => money(k === 'pay' ? C.show0(o, t.pay) : Math.round(C.show0(o, t.pay) * t.sign / 50) * 50);
      const pick = k => el('button', { type: 'button', 'aria-pressed': String(!!want.c[k]), disabled: !open, 'data-k': 'cl' + k, onclick: () => { const c = Object.assign({}, want.c); if (c[k]) delete c[k]; else c[k] = 1; want = Object.assign({}, want, { c }); draw(); } }, el('b', {}, K[k].name), el('small', {}, k === 'fee' ? `They pay the ${money(C.quitFee(W, d))} it costs to leave your contract now.` : K[k].blurb), !want.c[k] !== !d.c[k] ? el('small', { class: 'fits' }, want.c[k] ? (K[k].good ? 'You ask for this' : 'You give them this') : K[k].good ? 'You give this up' : 'You want this out') : null);
      const group = (good, title) => { const a = list.filter(k => !!K[k].good === good); return a.length ? [el('h3', {}, title), el('div', { class: 'choices' }, ...a.map(pick))] : []; };
      box.replaceChildren(el('p', { class: 'dealer' }, el('b', {}, o.name)), el('p', { class: 'heard' }, el('b', {}, 'They say: '), d.say),
        row('n', 'Fights', String(want.n), String(d.n)), row('pay', 'To show', cash(want, 'pay'), cash(d, 'pay')), row('sign', 'For signing', cash(want, 'sign'), cash(d, 'sign')), row('raise', 'More after a win', pct(want.raise), pct(d.raise)),
        ...group(true, 'Clauses for you'), ...group(false, 'Clauses for them'), broke(d) || '',
        more('Who you talk to', el('p', {}, `${S.name}. ${S.blurb}`), L.up.length ? el('p', {}, `For you: ${list2(L.up)}.`) : null, L.down.length ? el('p', {}, `Against you: ${list2(L.down)}.`) : null, el('p', {}, 'A win pays the show money again. Your rank and your name add to it.')),
        el('div', { class: 'talk-foot' }, open && !same ? quote(C.hint(W, d, want)) : el('p', { class: 'note' }, open ? `They will listen ${d.tries === 1 ? 'one more time' : d.tries === 2 ? 'twice more' : 'three times'}.` : d.agreed ? 'You have a deal. Only your name is missing.' : 'They will not change it again.'),
          el('div', { class: 'offer-do' }, same ? btn('Think about it', () => $('c-sheet').close()) : btn('Undo changes', () => { reset(); draw(); }), same ? signBtn(d) : btn('Ask for this', put, 'plain strong', 'put'))));
      if (hold) { const b = box.querySelector(`[data-k="${hold}"]:not(:disabled)`); if (b) b.focus({ preventScroll: true }); }
    }
    sheet('Contract talks', [box]); draw(); $('c-sheet').addEventListener('close', () => render(false), { once: true });
  }
  /* The contract you have. */
  function contract() {
    const d = W.my.deal, o = C.orgOf(W, C.me(W)); if (!d || !o) return null;
    return { title: 'Your contract', body: [el('p', { class: 'dealer' }, el('b', {}, o.name)), figs([String(Math.max(0, d.left)), d.left === 1 ? 'fight left' : 'fights left'], [money(C.show0(o, W.my.pay || 1)), 'twice if you win'], [d.raise ? `+${pct(d.raise)}` : '0%', 'after a win']), extras(Object.assign({}, d, { sign: 0, org: o.id })), meaning(d.c),
      el('p', { class: 'note' }, d.left <= 0 ? 'You have fought out this contract.' : `Leaving early costs ${money(Math.round(C.show0(o, W.my.pay || 1) * d.left * MMA.DEALS.quit / 50) * 50)}${d.c.out ? ', or nothing if a higher tier signs you' : ''}. They can let you go after bad results.`), btn('Look them up', () => club(o), 'plain', 'o' + o.id)] };
  }
  /* A fight that fell through on the scale. */
  function calledOff() {
    const x = W.my.off; if (!x || W.my.fight || W.week - x.week > 1) return null;
    const page = (title, ...body) => ({ title, foe, body });
    const foe = W.people[x.foe];
    if (x.what) {
      const sub = x.sub != null && W.people[x.sub], left = x.until - W.week;
      return page('Out hurt', el('p', {}, x.by === 'doc' ? 'The doctors will not clear you, so you will not fight ' : 'You pulled out of the fight with ', link(foe), `. ${x.what.replace(/^./, c => c.toUpperCase())}${left > 0 ? `, ${weeks(left)} to heal` : ''}. `, ...(sub ? [link(sub), ' takes your place.'] : [x.early ? `There is time enough to find ${C.last(foe.n)} somebody else.` : 'They found nobody else, so the fight is off.'])),
        el('p', { class: 'heard' }, el('b', {}, `${C.last(foe.n)}: `), x.say), el('p', { class: 'note' }, `Nobody blames you, and it does not count in your contract.${x.belt && C.org(W, x.org).champ === W.me ? ' You keep the title.' : ''}`));
    }
    return page('No fight', el('p', {}, x.by === 'foe' ? `You missed weight by ${C.kg(x.miss)}, and ` : 'You will not fight ', link(foe), x.by === 'foe' ? ' will not fight you. You get no money, and the matchmaker will remember it.' : `, who missed weight by ${C.kg(x.miss)}. Making weight still paid you ${money(x.pay)}.`), x.say ? el('p', { class: 'heard' }, el('b', {}, `${C.last(foe.n)}: `), x.say) : null, el('p', { class: 'note' }, 'It does not count in your contract.'));
  }
  /* They missed weight, and it is up to you. */
  const decide = b => { const foe = W.people[b.foe], then = fn => () => { fn(W); const box = $('c-sheet'); if (box.open) box.close(); else done(true); };
    return el('div', { class: 'decide' }, el('p', {}, el('b', {}, 'It is up to you.'), ` ${C.last(foe.n)} came in ${C.kg(b.wt.foe.over)} too heavy. Half of their purse is ${money(b.wt.half)}.`), el('div', { class: 'offer-do' }, btn('Call it off', then(C.sendHome), 'plain', 'callOff'), btn(`Fight for ${money(b.wt.half)} more`, then(C.takeHalf), 'plain strong', 'takeHalf')), el('p', { class: 'note' }, `Call it off and you still get ${money(C.goHome(W))} for making weight. Nobody will blame you.`)); };
  /* Why the ranking moved as far as it did. */
  const list = a => a.join(', ').replace(/, ([^,]*)$/, ' and $1'), list2 = a => list(a.slice(0, 4));
  const climbed = w => (w && (w.up.length || w.down.length) ? el('p', { class: 'note' }, [w.up.length && `What moved you up: ${list(w.up)}.`, w.down.length && `What held you back: ${list(w.down)}.`].filter(Boolean).join(' ')) : null);
  const fresher = p => { const L = W.my.last; return L && W.week - L.week < 2 && (p.org == null || p.org === L.org) ? L : null; };
  const outcome = L => (L.newChamp ? 'Champion' : L.lostBelt ? 'You lost the title' : L.won ? (L.title ? 'You keep the title' : 'You won') : L.lost ? 'You lost' : 'A draw');
  /* From the contract to what was paid. Fights booked before 1.20.1 do not know their first steps, and start at the show money. */
  function payslip(L) {
    const wt = L.wt || {}, show = Math.round((L.pay - (L.extra || 0) - (L.fin || 0) - (wt.bonus || 0) + (wt.fine || 0)) / (L.won ? 2 : 1)), plus = (name, x) => (x ? [name, `${x < 0 ? '−' : '+'}${money(Math.abs(x))}`] : null);
    const known = Array.isArray(L.parts) && L.parts.every(Number.isFinite), [base, named] = known ? L.parts : [show, show];
    return facts([[known ? 'Show money in your contract' : 'Show money for this fight', money(base)], plus('Your rank and name', named - base), plus(L.title ? (L.lostBelt || (!L.newChamp && L.to === 0) ? 'Title defense' : 'Title fight') : /^(Short notice|Rematch|Title eliminator)$/.test(L.kind) ? L.kind : 'This matchup', show - named), plus('For the win', L.won ? show : 0),
      plus('Finish bonus', L.fin), plus('From ticket sales', L.extra), plus('They missed weight', wt.bonus), plus('You missed weight', -(wt.fine || 0)), ['Total', money(L.pay)]], ' sum');
  }
  function aftermath() {
    const L = fresher(C.me(W)); if (!L) return null;
    const foe = W.people[L.foe], how = L.how === 'KO' ? `by ${/stoppage/.test(L.detail) ? L.detail : 'knockout'} in round ${L.round}` : L.how === 'SUB' ? `by ${L.detail} in round ${L.round}` : L.how === 'DEC' ? 'on the scorecards' : '';
    const moved = L.cut || L.to == null ? null : L.to === 0 ? 'Champion' : L.from == null ? `New at ${ordinal(L.to)}` : L.from === L.to ? `Still ${ordinal(L.to)}` : `${ordinal(L.from)} to ${ordinal(L.to)}`;
    return { title: outcome(L), body: [el('p', {}, L.won ? 'Against ' : L.lost ? 'To ' : 'With ', link(foe, L.tag), ` ${how}`.trimEnd() + '.'), L.word ? el('p', { class: 'last-word' }, L.word) : null, facts([['Paid', money(L.pay)], L.gate && ['Crowd', seats(L.gate[1], L.gate[2], true)], L.buzz && ['Your name', L.buzz > 1.5 ? 'Much bigger now' : L.buzz > 0 ? 'A little bigger' : L.buzz > -1.5 ? 'A little smaller' : 'Much smaller now'], moved && ['Ranking', moved], ['Longevity', `−${L.cost}%`], L.hurt.length && ['Injuries', L.hurt.map(h => `${h.name} (${weeks(h.until - L.week)})`).join(', ')], L.cut && ['Contract', `${C.org(W, L.org).name} let you go${typeof L.cut === 'string' ? ` after ${L.cut}` : ''}`], L.over && ['Contract', `Over, and ${C.org(W, L.org).name} has no new one for you`], L.held && ['Contract', 'Three more fights, because you won the title']]), more('How your pay adds up', payslip(L)), climbed(L.why) ? more('Why your ranking moved', climbed(L.why)) : null] };
  }
  function training() {
    const p = C.me(W), my = W.my, s = C.stats(p), lim = limits(p), set = (k, v) => { my[k] = v; done(); }, hurt = C.hurtNow(W), g = MMA.GYMS[my.gym], got = C.gains(W), by = i => (got && i >= 0 ? got.by[i] : 0), time = got && (got.weeks === 1 ? 'the last week' : `the last ${got.weeks} weeks`);
    return { title: 'Training', body: [hurt.length ? el('p', { class: 'warn' }, `Hurt: ${hurt.map(h => `${h.name.replace(/^./, c => c.toLowerCase())}, ${weeks(h.until - W.week)}`).join('; ')}. You learn half as fast.`) : null,
      el('div', { class: 'focus', role: 'group', 'aria-label': 'What to work on' }, ...[[-1, 'Everything', ''], ...MMA.STATS.map((x, i) => [i, x.label, `${s[x.key]}`])].map(([i, name, v]) => el('button', { type: 'button', 'aria-pressed': String(my.focus === i), 'data-k': 'f' + i, 'aria-label': i < 0 ? 'Work on everything' : `Work on ${name}, now ${v}, ${sure(p) ? `limit ${lim[C.KEYS[i]]}` : 'limit not known yet'}${by(i) ? `, ${by(i) > 0 ? 'up' : 'down'} ${Math.abs(by(i)).toFixed(1)} in ${time}` : ''}`, onclick: () => set('focus', i) }, el('span', {}, name), v ? el('b', {}, v) : null, by(i) ? el('small', { class: by(i) > 0 ? 'up' : 'down' }, `${by(i) > 0 ? '▲' : '▼'}${Math.abs(by(i)).toFixed(1)}`) : null))),
      el('div', { class: 'seg', role: 'group', 'aria-label': 'How hard' }, ...Object.entries(MMA.TRAINING).map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(my.level === k), 'data-k': k, onclick: () => set('level', k) }, t.name))),
      el('p', { class: 'note' }, { light: 'Slow, and easy on the body.', normal: 'Steady, at a normal cost.', hard: 'Fastest. More injuries, and it wears you out.' }[my.level]),
      row('gym', g.name, g.fee ? `${money(g.fee)} a week` : 'Free', gyms)] };
  }
  /* ---------- weight ---------- */
  const WORN = [[.06, 'You will hardly feel it on fight night.'], [.145, 'It will cost you a little on fight night.'], [.33, 'You will be a bit flat on fight night.'], [.65, 'You will be drained on fight night.'], [1, 'You will be badly drained on fight night.'], [99, 'There will be little left of you on fight night.']], worn = d => WORN.find(x => d < x[0])[1];
  function weight() {                                                                     // behind its tile
    const my = W.my, c = C.cls(W); if (!c || !my.body) return null;
    const b = my.fight, lb = my.body.lean + my.body.fat, lim = C.limit(W, b && b.title), set = (k, v) => { my[k] = v; done(); }, on = b && !b.wt ? C.forecast(W, b.week, b.title) : null, food = MMA.FOOD[my.food];
    const lo = Math.min(lb, lim, on ? on.lb : lb) * .97, hi = Math.max(lb, lim, on ? on.lb : lb) * 1.03, at = n => `left:${(100 * (n - lo) / (hi - lo)).toFixed(1)}%`, left = b ? b.week - W.week : 0;
    const now = C.eating(W, my.body, my.eat, b && !b.wt ? left : null, b && b.title), mark = (cls, n, text) => el('i', { class: cls, style: at(n) }, text ? el('span', {}, text) : null);
    return { title: 'Weight', body: [el('p', { class: 'lbs' }, el('b', {}, C.kg(lb)), ` ${Math.round(C.fatness(my.body) * 100)}% fat`),
      el('div', { class: 'scale', role: 'img', 'aria-label': `You weigh ${C.kg(lb)}, the limit is ${C.kg(lim)}${on ? `, and you would weigh ${C.kg(on.lb)} in fight week` : ''}` }, mark('lim', lim, `Limit ${C.kg(lim)}`), on && left > 0 && Math.abs(on.lb - lb) > .4 ? mark('then', on.lb) : null, mark('now', lb)),
      el('p', { class: on && on.pct > .08 ? 'warn' : 'cut' }, b && b.wt ? 'You have been on the scale.' : !b ? (lb > lim ? `${C.less(lb, lim)} over. Fine without a fight.` : 'Under the limit.') : on.over ? `${C.less(on.lb, lim)} to sweat off in fight week: ${C.cutText(on.pct)}.` : 'No weight cut needed.'),
      el('div', { class: 'focus eats', role: 'group', 'aria-label': 'How to eat' }, ...Object.entries(MMA.EATING).map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(my.eat === k), 'data-k': 'e' + k, onclick: () => set('eat', k) }, el('span', {}, t.name)))),
      el('p', { class: 'note' }, my.eat === 'auto' ? `This week: ${MMA.EATING[now].name.toLowerCase()}. A diet starts in time for a fight.` : MMA.EATING[my.eat].blurb),
      row('food', food.name, food.fee ? `${money(food.fee)} a week` : 'Free', foods)] };
  }
  function foods() {
    const dear = (f, i) => f.fee * 8 > W.my.cash && i > W.my.food;
    sheet('Food', [el('p', { class: 'note' }, `You have ${money(W.my.cash)}. Better food protects your muscle on a diet and makes weight cuts easier.`), el('div', { class: 'presets' }, ...MMA.FOOD.map((f, i) => el('label', {}, el('input', { type: 'radio', name: 'food', checked: W.my.food === i, disabled: dear(f, i), onchange: () => { W.my.food = i; done(); } }), el('b', {}, f.name), el('small', {}, `${f.fee ? money(f.fee) + ' a week' : 'Free'}${dear(f, i) ? ', too expensive' : ''}. ${f.blurb.replace(/^Free, and it/, 'It')}`))))]);
  }
  /* The weigh-in. What you do in the last days is up to you. */
  const COST = [[.06, 'Costs you nothing'], [.145, 'Costs you a little'], [.33, 'Leaves you a bit flat'], [.65, 'Leaves you drained'], [1, 'Leaves you badly drained'], [99, 'Leaves nothing in you']];
  function scale() {
    const b = W.my.fight, q = C.cuts(W), x = C.myBout(W), o = C.org(W, b.org), hall = C.gate && x ? C.gate(W, o).hall : o.city, go = k => { C.weighIn(W, k); save(); reveal(b, q.limit, hall); };                    // kept first, so closing the page changes nothing
    sheet('Weigh-in', [figs([C.kg(q.lb), 'you now'], [C.kg(q.limit), 'limit'], q.list.length ? [C.less(q.lb, q.limit), 'to cut', q.pct > .08 ? 'poor' : ''] : null),
      ...(q.list.length ? [el('div', { class: 'rows' }, ...q.list.map(x => { const n = Math.round(x.odds * 100); return el('button', { type: 'button', class: 'line-btn cut-btn', 'data-k': 'cut' + x.k, onclick: () => go(x.k) }, el('span', {}, el('b', {}, MMA.CUTS[x.k].name), el('small', {}, `${COST.find(c => x.drain < c[0])[1]}${x.k === 'all' ? ', costs longevity' : ''}`)), el('span', { class: `odds ${n >= 75 ? 'good' : n >= 40 ? '' : 'poor'}` }, el('b', {}, `${n}%`), el('small', {}, 'to make it'))); })),
        more('What they do', facts(q.list.map(x => [MMA.CUTS[x.k].name, MMA.CUTS[x.k].blurb]))),
        more('If you miss', el('p', {}, `${C.last(W.people[b.foe].n)} can take half of your purse or call the fight off${b.title ? ', and you cannot win the title' : ''}. The matchmaker will remember it too.`))] : [btn('Step on the scale', () => go('none'), 'plain strong')])], null, '', { page: 1 });
  }
  /*
   * The scale, in front of everybody: first the opponent, then you, and the number takes its time. The result is already saved, this only shows it.
   * A tap anywhere jumps to the end. People who asked for less motion see the end at once.
   */
  function reveal(b, lim, hall) {
    const box = $('c-sheet'), w = b.wt, foe = W.people[b.foe], o = C.org(W, b.org), you = C.last(foe.n), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, S = MMA.Sound, timers = [];
    const num = n => (Math.round(n / MMA.LBS * 10) / 10).toFixed(1), part = (who, name) => { const n = el('b', { class: 'rv-num' }), v = el('p', { class: 'rv-say' }); return { n, v, node: el('div', { class: `rv-who ${who}` }, el('p', { class: 'rv-name' }, name), el('p', { class: 'rv-scale' }, n, ' kg'), v) }; };
    const A = part('them', foe.n), B = part('me', C.me(W).n), end = el('div', { class: 'rv-end', role: 'status' }), skip = el('button', { type: 'button', class: 'done' }, 'Skip');
    /* where the number slows down: just above the limit when it is close, and nowhere near it when it is not */
    const near = w.how === 'none' ? w.in : lim + (w.over > 2 ? w.over : .5), from = w.how === 'none' ? w.in * 1.03 : w.lb;
    let over = false, frame = 0;
    const at = (ms, fn) => timers.push(setTimeout(() => { if (!over && box.open) fn(); }, ms)), set = (p, n) => { p.n.textContent = num(n); };
    /* the number runs from one weight to another, quickly at first, and trembles before it stops */
    const run = (p, from, to, ms, shake = 0) => { const t0 = performance.now(); cancelAnimationFrame(frame); const step = now => { if (over) return; const k = Math.min(1, Math.max(0, (now - t0) / ms)), e = 1 - Math.pow(1 - k, 3); set(p, from + (to - from) * e + (k < 1 ? shake * Math.sin(now / 70) * e : 0)); if (k < 1) frame = requestAnimationFrame(step); }; frame = requestAnimationFrame(step); };
    const verdict = (p, miss, n) => { set(p, n); p.v.textContent = miss ? `${C.kg(miss)} too heavy` : 'Made weight'; p.node.classList.add(miss ? 'missed' : 'made'); }, beat = p => { S.play('settle', { power: p }); S.play('settle', { power: p * .6, wait: .16 }); }, noise = (what, p) => S.crowd(what, p);
    const finish = () => {
      if (over || !box.open) return; over = true; timers.forEach(clearTimeout); cancelAnimationFrame(frame); box.classList.remove('hush'); box.classList.add('told', w.over ? 'rv-lost' : 'rv-won');
      A.node.hidden = B.node.hidden = false; B.node.classList.add('on'); verdict(A, w.foe.over, w.foe.in); verdict(B, w.over, w.in);
      const n = Math.round(w.odds * 100), luck = w.how === 'none' ? '' : w.over ? (n >= 75 ? `It was ${n}% to work out. Not today.` : n <= 3 ? 'That was never going to be enough.' : `You had a ${n}% chance.`) : n < 40 ? `A ${n}% chance, and you made it.` : '';
      end.replaceChildren(el('h3', {}, w.over ? 'You missed weight' : 'You made weight'), ...(luck ? [el('p', { class: 'rv-luck' }, luck)] : []), weighed(b, true), w.ask ? decide(b) : el('button', { type: 'button', class: 'cta', onclick: () => box.close() }, 'Continue'));
      skip.textContent = 'Done'; S.play('fall', { power: .9 }); noise(w.over ? (w.over > 3 ? 'boo' : 'groan') : 'roar', w.over ? .8 : .75);
      (end.querySelector('.cta, .strong') || skip).focus({ preventScroll: true });
    };
    box.className = 'sheet full c-sheet reveal'; box.setAttribute('aria-label', 'Weigh-in');
    box.replaceChildren(el('header', { class: 'sheet-top' }, el('h2', {}, 'Weigh-in'), skip), el('div', { class: 'sheet-body' }, el('p', { class: 'rv-where' }, `${o.name} ${b.ev}, ${hall}`), A.node, B.node, el('p', { class: 'rv-lim' }, `Limit ${C.kg(lim)}`), end));
    skip.onclick = e => { e.stopPropagation(); if (over) box.close(); else finish(); };
    const tap = e => { if (!over && !e.target.closest('button')) finish(); }, closed = () => { over = true; timers.forEach(clearTimeout); cancelAnimationFrame(frame); box.removeEventListener('click', tap); S.fight(false); tab = 'home'; view.event = null; done(true); };
    box.addEventListener('click', tap); box.addEventListener('close', closed, { once: true });
    if (!box.open) box.showModal();
    S.fight(true, { house: { sold: 160, cap: 200 }, f: [{ short: you }, { short: C.last(C.me(W).n) }] });
    for (const ms of [60, 400, 900]) at(ms, () => S.bed(.3));
    B.node.hidden = true; set(A, w.foe.in * 1.06); set(B, from);
    if (calm) return finish();
    at(250, () => { S.play('settle', { power: .5 }); run(A, w.foe.in * 1.06, w.foe.in, 1100); });
    at(1500, () => { verdict(A, w.foe.over, w.foe.in); S.play('settle', { power: .9 }); noise(w.foe.over ? 'groan' : 'clap', .45); });
    at(2700, () => { B.node.hidden = false; A.node.classList.add('past'); S.play('settle', { power: .6 }); });
    /* close to the limit, and nobody can tell yet on which side */
    at(3100, () => { S.bed(.1); run(B, from, near, 2500, .5); });
    for (const [i, ms] of [3300, 4150, 4900, 5550, 6100, 6550].entries()) at(ms, () => beat(.25 + .1 * i));
    at(5600, () => { box.classList.add('hush'); B.v.textContent = 'Still moving'; run(B, near, near - (w.how === 'none' ? 0 : .35), 1500, .9); });
    at(7100, finish);
  }
  /* What the one who made weight decided. */
  function judged(b) {
    const w = b.wt, foe = W.people[b.foe], you = C.last(foe.n), said = w.said ? [el('p', { class: 'heard' }, el('b', {}, `${you}: `), w.said)] : [];
    if (w.gone) return [el('p', { class: 'warn' }, `${you} will not fight you. There is no fight tonight, and no money.`), ...said];
    if (w.fine) return [el('p', {}, `${you} takes half of your purse, ${money(w.fine)}, and the fight is on.`), ...said];
    if (w.bonus) return [el('p', {}, `You took ${money(w.bonus)} of their purse, and the fight is on.`)];
    return w.over && w.foe.over ? [el('p', {}, 'You both missed, so nobody pays anybody.')] : [];
  }
  /* How it went, for both. */
  function weighed(b, short) {
    const w = b.wt, foe = W.people[b.foe], by = n => `missed weight by ${C.kg(n)}`;
    return el('div', { class: 'weighed' }, el('p', { class: w.over && !short ? 'warn' : '' }, short ? null : el('b', {}, w.over ? `You ${by(w.over)}.` : 'You made weight.'), w.gone ? null : ` ${w.in < w.lb ? worn(w.drain) : 'No weight cut, so you are fresh.'}`), w.foe.over ? el('p', {}, el('b', {}, `${foe.n} ${by(w.foe.over)}.`), ``) : null,
      ...judged(b), w.took != null ? el('p', {}, `${w.took === W.me ? 'You lost' : `${foe.n} lost`} the title on the scale.`) : null, w.off ? el('p', {}, 'The title is not on the line any more.') : b.no != null ? el('p', {}, `${b.no === W.me ? 'You' : foe.n} cannot win the title tonight.`) : null, w.gone || short ? null : el('p', { class: 'note' }, `In the cage it will be about ${C.about(w.night)} against ${C.about(w.foe.night)}.`));
  }
  /* Careers from before there were weight classes pick one, once. */
  function choose() {
    const d = { cls: 3, build: 0 };
    $('c-body').replaceChildren(band(C.me(W)), el('div', { class: 'c-page' }, block('Your sport has weight classes now', el('p', {}, 'Pick the class this world fights in, and how big you are for it. Everything you have done so far stays as it is.')), ...classes(d, () => {})));
    $('c-foot').replaceChildren(el('button', { type: 'button', class: 'cta', 'data-k': 'go', onclick: () => { C.pickClass(W, d.cls, d.build); done(true); } }, 'Continue career'));
    $('c-title').textContent = 'Weight class';
  }

  function gyms() {
    sheet('Gyms', [el('p', { class: 'note' }, `You have ${money(W.my.cash)}. Better gyms teach faster.`), el('div', { class: 'presets' }, ...MMA.GYMS.map((g, i) => el('label', {}, el('input', { type: 'radio', name: 'gym', checked: W.my.gym === i, disabled: g.fee * 8 > W.my.cash && i > W.my.gym, onchange: () => { W.my.gym = i; done(); } }), el('b', {}, g.name), el('small', {}, `${g.fee ? money(g.fee) + ' a week' : 'Free'}${g.fee * 8 > W.my.cash && i > W.my.gym ? ', too expensive' : ''}`))))]);
  }
  /* News by month, two lines each. Tap one to read all of it. */
  const news = list => { let was = ''; return el('ul', { class: 'news' }, ...list.flatMap(x => { const d = C.date(W, x.w), new0 = d !== was; was = d; return [new0 ? el('li', { class: 'month' }, d) : null, el('li', {}, el('button', { type: 'button', 'aria-expanded': 'false', onclick: e => { const b = e.currentTarget, on = b.classList.toggle('open'); b.setAttribute('aria-expanded', String(on)); } }, x.text))].filter(Boolean); })); };
  const mine = x => x.big >= 7 || (W.me != null && x.org === C.me(W).org && x.org != null);

  /* ---------- the front page: what matters now, and a tile for everything else ---------- */
  const lean = p => el('header', { class: 'band lean' }, el('div', { class: 'band-in' }, el('div', { class: 'band-who' }, MMA.bigName('h1', p.n, tag(p)), el('p', { class: 'lean-line' }, el('b', {}, C.record(p)), el('b', { 'aria-label': `${money(W.my.cash)} in the bank` }, money(W.my.cash)))),
    el('button', { type: 'button', class: 'me-btn', 'data-k': 'me', 'aria-label': `Your fighter, overall ${ovr(p)}`, onclick: () => toTab('you') }, crest(p))));
  const toTab = k => { tab = k; render(true); };
  const big = t => el('span', { class: 'big-name', style: `--wide:${MMA.wide(t.toUpperCase())}` }, t);
  const hero = (k, cls, label, side, name, foot, flag, go) => el('button', { type: 'button', class: 'hero ' + cls, 'data-k': k, onclick: go }, el('span', { class: 'now-top' }, el('span', {}, label), side ? el('span', {}, side) : null, icon('next')), name, el('span', { class: 'now-foot' }, ...foot.filter(Boolean).map(t => el('b', {}, t))), flag ? el('span', { class: 'now-flag' }, flag) : null);
  const tile = (k, ic, name, value, go, o = {}) => el('button', { type: 'button', class: 'tile', 'data-k': k, onclick: go }, el('span', { class: 'tile-top' }, icon(ic), el('span', {}, name), o.dot ? el('i', { class: 'dot', role: 'img', 'aria-label': 'needs you' }) : null), el('b', { class: o.cls || '' }, value));
  let seen = -1;                                                                         // the week of the last result you opened
  function homePane(p) {
    const my = W.my, o = C.orgOf(W, p), b = my.fight, L = fresher(p), off = calledOff(), wait = Math.max(p.out, C.healedBy(W)) - W.week, all = waiting(), now = [];
    if (p.ret) return [el('div', { class: 'col' }, tonight(), retired(p))];
    const result = L && { k: 'last', title: outcome(L), text: `Against ${C.last(W.people[L.foe].n)}`, go: () => { seen = L.week; page(aftermath); $('c-sheet').addEventListener('close', () => render(false), { once: true }); },
      node: () => hero('last', L.won ? 'won' : '', `Against ${C.last(W.people[L.foe].n)}`, L.to != null && !L.cut ? ordinal(L.to) : '', big(outcome(L)), [L.how === 'DEC' ? 'Decision' : L.how === 'KO' || L.how === 'SUB' ? `${L.how}, round ${L.round}` : '', `+${money(L.pay)}`], L.cut ? 'They let you go' : L.over ? 'No new contract' : L.hurt.length ? 'You got hurt' : '', result.go) };
    if (b) {
      const foe = W.people[b.foe], left = b.week - W.week, hurt = C.excuse(W); C.coachOn(W, b);
      now.push({ node: () => hero('fight', 'foe' + (b.title ? ' gold' : ''), b.title ? forTitle(b.org) : b.top ? 'Contender fight' : 'Next fight', C.day(W, b.week), MMA.bigName('span', foe.n, tag(foe)), [left <= 0 ? 'Fight week' : weeks(left), odds(b)[0]],
        C.mustDecide(W) ? 'They missed weight. You decide.' : hurt && b.brave !== hurt.name + hurt.until ? 'You are hurt. Fight or pull out?' : job() ? 'Must win' : '', () => page(fightPage)) });
    }
    if (result && seen !== L.week) now.push(result);
    if (off) now.push({ k: 'off', title: off.title, text: `Against ${C.last(off.foe.n)}`, go: () => page(calledOff), node: () => hero('off', '', `Against ${C.last(off.foe.n)}`, '', big(off.title), ['What happened'], '', () => page(calledOff)) });
    const bid = (y, i) => { const go = () => openOffer(i);
      if (y.d) { const d = y.d, q = C.org(W, d.org), own = q === o, pay = money(C.show0(q, d.pay)); return { k: y.k, title: q.name, text: `${own ? 'New contract' : `Tier ${q.tier}`}, ${fightsOf(d.n)}, ${pay}`, dot: 1, go, node: () => hero(y.k, 'paper', own ? 'They want to keep you' : 'Contract offer', own ? '' : `Tier ${q.tier}`, el('span', { class: 'now-org' }, q.name), [fightsOf(d.n), pay], C.overdue(W) ? 'Your contract is over' : '', go) }; }
      const x = y.x, foe = W.people[x.foe]; C.coachOn(W, x);
      return { k: y.k, title: foe.n, text: `${x.title ? `${forTitle(p.org)}, ` : ''}${weeks(x.week - W.week)}, ${money(x.pay)}, ${odds(x)[0].toLowerCase()}`, dot: 1, go, node: () => hero(y.k, 'foe' + (x.title ? ' gold' : ''), x.title ? `${forTitle(p.org)} offer` : 'Fight offer', money(x.pay), MMA.bigName('span', foe.n, tag(foe)), [weeks(x.week - W.week), odds(x)[0]], my.no ? 'They are losing patience' : p.miss ? 'You missed weight last time' : job() ? 'Must win' : '', go) }; };
    const bids = all.map(bid), lines = a => el('div', { class: 'rows' }, ...a.map(x => row(x.k, x.title, x.text, x.go, { dot: x.dot }))), many = bids.length > 2 || (bids.length === 2 && !!all[0].d === !!all[1].d);
    const main = [];
    if (!now.length && many) main.push(el('h2', { class: 'now-title' }, all.every(y => y.x) ? 'Pick your fight' : C.overdue(W) ? 'Your contract is over' : o ? 'Offers' : my.last || my.left ? 'Who will have you' : 'Choose where to start'), lines(bids));
    else { const a = now.concat(bids); if (a.length) main.push(a[0].node()); if (a.length > 1) main.push(lines(a.slice(1))); }
    if (result && seen === L.week && !b) main.push(lines([result]));
    if (o && !b && !all.length && !C.overdue(W)) main.push(el('section', { class: 'quiet-card' }, el('b', {}, wait > 0 ? `Resting, ${weeks(wait)}` : 'Waiting for a fight'), mood()));
    for (const q of C.tonight(W)) if (open(q) && !(b && b.org === q.id)) main.push(lines([{ k: `e${q.id}`, title: titleOf(q, q.card.no), text: 'On tonight', go: () => openEvent(q, q.card.no) }]));
    const head = W.news.find(mine);
    return [el('div', { class: 'col' }, ...main), el('div', { class: 'col' }, tiles(p, o, b), head ? el('button', { type: 'button', class: 'news-line', 'data-k': 'news', onclick: () => page(newsPage) }, el('b', {}, 'News'), el('span', {}, head.text), icon('next')) : null)];
  }
  function tiles(p, o, b) {
    const my = W.my, got = C.gains(W), up = got ? got.by.reduce((n, x) => n + x, 0) / got.by.length : 0, hurt = C.hurtNow(W), d = my.deal, body = my.body, on = b && !b.wt && body ? C.forecast(W, b.week, b.title) : null, lim = body && C.limit(W, b && b.title), sells = b ? C.canSell(W).length : 0;
    return el('div', { class: 'tiles' + (b ? ' six' : '') }, b ? tile('plan', 'target', 'Plan', planName(), openPlan) : null, b ? tile('hype', 'horn', 'Hype', String(heat(b).n), () => page(hypePage), { dot: sells }) : null,
      tile('training', 'barbell', 'Training', Math.abs(up) >= .05 ? `${up > 0 ? '▲' : '▼'} ${Math.abs(up).toFixed(1)}` : MMA.TRAINING[my.level].name, () => page(training), { cls: up >= .05 ? 'good' : up <= -.05 ? 'poor' : '' }),
      body && C.cls(W) ? tile('weight', 'scale', 'Weight', b && b.wt ? 'Weighed in' : on ? (on.over ? `${C.less(on.lb, lim)} to cut` : 'On weight') : C.kg(body.lean + body.fat), () => page(weight), { dot: on && on.pct > .08 }) : null,
      tile('deal', 'paper', 'Contract', !d || !o ? 'None' : d.left > 0 ? `${fightsOf(d.left)} left` : 'Over', () => (d && o ? page(contract) : openOffer(0))),
      tile('body', 'heart', 'Body', hurt.length ? `Hurt, ${weeks(Math.max(...hurt.map(h => h.until)) - W.week)}` : `${Math.round(p.lon)}%`, () => page(bodyPage), { dot: hurt.length && b }));
  }
  const newsPage = () => ({ title: 'News', body: [news(W.news.filter(mine).slice(0, 8)), btn('More news', () => { $('c-sheet').close(); view.org = view.all = null; view.page = 'news'; toTab('world'); })] });
  function retired(p) {
    const big = C.log(W, p.id).filter(f => f.res === 'W').sort((a, b) => b.org.tier * (b.title ? 2 : 1) - a.org.tier * (a.title ? 2 : 1))[0];
    return el('div', { class: 'col' }, el('section', { class: 'block' }, C.orgOf(W, p) ? el('h2', {}, C.verdict(W, p)) : null, figs([String(p.tt), p.tt === 1 ? 'title' : 'titles'], [String(ovr({ pk: p.pk })), 'at your best'], [`#${C.greats(W).indexOf(p) + 1}`, 'of all time'])),
      el('div', { class: 'rows' }, more('Your career', W.my.done ? el('p', {}, W.my.done.why) : null, facts([['Finishes', `${p.ko} by KO, ${p.sb} by SUB`], ['Highest level', T[p.top].name], ['Earned', money(W.my.earned)], big && ['Biggest win', `${big.foe.n}, ${C.year(W, big.week)}`]])), p.tt ? more('Titles', belts(p)) : null, W.my.line && W.my.line.length > 2 ? more('Through the years', chart(p)) : null),
      el('div', { class: 'rows' }, btn('New fighter in this world', () => { W.me = null; W.my = null; fresh(); save(); render(); }, 'plain strong'), btn('Start a whole new world', () => ask('Leave this world behind?', 'This world, its history and your career in it will be gone for good.', 'Make a new world', wipe))));
  }
  function wipe() { W = null; saves++; MMA.Store.del(KEY); fresh(); render(); }

  /* ---------- rankings ---------- */
  const dots = form => el('span', { class: 'form', role: 'img', 'aria-label': form.length ? `Last ${form.length === 1 ? 'fight' : `${form.length} fights`}, newest last: ${form.map(x => ({ W: 'won', L: 'lost', D: 'draw' }[x])).join(', ')}` : 'No fights yet' }, ...form.map(x => el('i', { class: x })));
  /* Under the rank: places won or lost since before the last show, or that somebody is new. */
  const moved = m => (!m ? null : m.from != null ? el('small', { class: 'mv' }, 'New') : m.by ? el('small', { class: `mv ${m.by > 0 ? 'up' : 'down'}`, role: 'img', 'aria-label': `${m.by > 0 ? 'up' : 'down'} ${Math.abs(m.by)}` }, `${m.by > 0 ? '▲' : '▼'}${Math.abs(m.by)}`) : null);
  const CAME = { up: 'Up from tier ', down: 'Down from tier ', same: 'From tier ', back: 'Back again', first: 'First contract', '': 'Just signed' };
  const came = m => (m && m.from != null ? el('small', { class: 'came ' + m.from }, CAME[m.from] + (/^(up|down|same)$/.test(m.from) ? m.tier : '')) : null);
  function table(list, at = i => i + 1, { side = null, form = null, moves = {}, full = list } = {}) {
    return el('ol', { class: 'table' + (form ? ' with-form' : '') }, ...list.map(p => el('li', {}, el('button', { type: 'button', class: 'tr' + (p.id === W.me ? ' me' : ''), 'data-k': 't' + p.id, onclick: () => profile(p) }, el('span', { class: 'at' }, at(full.indexOf(p), p), moved(moves[p.id])), el('span', { class: 'nm' }, el('b', {}, p.n), came(moves[p.id])), form ? dots(form[p.id]) : null, el('span', { class: 'rec' }, C.record(p)), side ? el('span', { class: 'ov' }, side(p)) : null))));
  }
  const times = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
  /* The one on top gets the big card, everybody else a line. */
  const king = (p, label, foot) => hero('t' + p.id, p.id === W.me ? 'own gold' : 'gold', label, C.record(p), MMA.bigName('span', p.n), foot, '', () => profile(p));
  function ranksPane(p) {
    const own = C.orgOf(W, p), at = view.org === 'top' ? 'top' : C.org(W, view.org) && W.orgs.find(o => o.id === view.org) || own || W.orgs.find(o => o.tier === 6);
    const pick = el('select', { class: 'pick wide', 'aria-label': 'Ranking', 'data-k': 'pick', onchange: e => { view.org = e.target.value === 'top' ? 'top' : +e.target.value; view.all = null; render(true); } }, el('option', { value: 'top', selected: at === 'top' }, 'Top 50 in the world'),
      own ? el('optgroup', { label: 'Yours' }, el('option', { value: own.id, selected: at === own }, own.name)) : '', ...[6, 5, 4, 3, 2, 1].map(t => el('optgroup', { label: `Tier ${t}: ${T[t].name}` }, ...W.orgs.filter(o => o.tier === t && o !== own).map(o => el('option', { value: o.id, selected: at === o }, o.name)))));
    if (at === 'top') { const best = C.world(W).slice(0, 50), [show, all] = few('top', best.slice(1)); return [el('div', { class: 'col one' }, pick, best[0] ? king(best[0], 'Best in the world', []) : null, table(show, undefined, { form: C.form(W, best), full: best }), all)]; }
    const order = C.ranking(W, at), champ = at.champ != null, rest = champ ? order.slice(1) : order, [show, all] = few('o' + at.id, rest), moves = C.moves(W, at);
    return [el('div', { class: 'col one' }, el('div', { class: 'pick-row' }, pick, el('button', { type: 'button', class: 'about-btn', onclick: () => club(at), 'data-k': 'club', 'aria-label': `About ${at.name}` }, icon('info'))),
      champ ? king(order[0], 'Champion', [at.df ? times(at.df, 'defense') : 'New champion', `since ${C.year(W, at.since)}`]) : el('section', { class: 'quiet-card' }, el('b', {}, 'The title is vacant')),
      rest.length ? table(show, (i, p) => (p.of ? i + (champ ? 0 : 1) : 'NR'), { form: C.form(W, order), moves, full: order }) : null, all,
      more('What the signs mean', facts([['▲ ▼', 'Places won or lost since the last show'], ['Dots', 'The last five fights, newest on the right'], ['NR', 'Not ranked: has not fought here yet']])))];
  }
  function club(o) {
    const r = C.rules(o), t = C.rules(o, true), champ = W.people[o.champ], past = o.reigns.slice().reverse(), open = !!o.m, line = open ? C.view(W, o).line : [], R = r.rounds;
    sheet(o.name, [figs([String(R.length), R.every(x => x === R[0]) ? `rounds of ${MMA.fmt(R[0])}` : `rounds, the first ${MMA.fmt(R[0])}`], [up(r.venue), 'fighting area'], [String(C.year(W, o.from)), 'founded']),
      el('div', { class: 'rows' }, champ ? row('champ', champ.n, `Champion, ${times(o.df, 'defense')}`, () => profile(champ)) : el('section', { class: 'quiet-card' }, el('b', {}, 'The title is vacant')),
        open && o.card ? row('card', titleOf(o, o.card.no), `${C.day(W, o.card.week)}, ${o.card.list.length} fights`, () => openEvent(o, o.card.no)) : null),
      el('div', { class: 'rows' }, more('Rules', facts([['Fights', up(length(o))], ['Title and contender fights', R.join() === t.rounds.join() ? 'The same' : up(length(o, true))], ['Between rounds', r.rest === 60 ? '1 minute' : `${r.rest / 60} minutes`], ['Judging', r.scoring === 'whole' ? 'The whole fight at once, no draws' : 'Round by round'], ['On the ground', [o.rules.groundElbows && 'elbows', o.rules.groundKnees && 'knees', o.rules.soccerKicks && 'soccer kicks'].filter(Boolean).join(', ') || 'punches only'], C.cls(W) && ['Weight class', `${C.cls(W).name}, ${C.kg(C.cls(W).limit)}`]])),
        open ? more('Who they want', facts([['Signs', C.taste(W, o).name], ['Matchmaker', C.booker(W, o).name], line.length && [champ ? 'Next title shot' : 'Title contenders', champ ? line[0].n : line.slice(0, 2).map(p => p.n).join(' and ')]]), el('p', { class: 'note' }, `${C.taste(W, o).blurb} ${C.booker(W, o).blurb}`)) : null,
        open ? more('Halls', facts(C.halls(o).map(h => [h[2].replace(o.city + ' ', ''), `${many(h[3])} seats`]))) : null,
        past.length ? more('Past champions', el('ul', { class: 'reigns' }, ...past.map(([id, a, b, d]) => el('li', {}, el('span', {}, link(W.people[id])), el('small', {}, `${C.year(W, a)}–${C.year(W, b)}${d ? `, ${times(d, 'defense')}` : ''}`))))) : null)], null, '', { page: 1, org: o, again: () => club(o) });
  }

  /* ---------- events ---------- */
  const titleOf = (o, no) => `${o.name} ${no}`, open = o => o.card && o.card.week <= W.week && o.card.list.some(x => !x.done);
  function openEvent(o, no) { for (const d of ['c-sheet', 'c-ask']) if ($(d).open) $(d).close(); tab = 'events'; mode = 'hub'; view.event = [o.id, no]; render(true); }
  /* Shows that are on right now, for the front page. */
  function tonight() {
    const on = C.tonight(W).filter(o => open(o) && !(W.my.fight && W.my.fight.org === o.id));
    return on.length ? block('On tonight', el('div', { class: 'shows' }, ...on.map(o => show(o, o.card.no, o.card.week, o.card.list)))) : null;
  }
  const lastOf = p => (p.x ? p.n : C.last(p.n));
  function show(o, no, week, list) {
    const x = list[0], a = W.people[x.a || x[0]], b = W.people[x.b || x[1]], left = week - W.week, mine = W.my.fight && C.myBout(W) && W.my.fight.org === o.id && week === W.my.fight.week, over = !o.card || o.card.no !== no, belt = over ? (C.resultOf(W, o, week, x[0], x[1]) || [])[7] : x.title;
    return el('button', { type: 'button', class: 'show' + (mine || left === 0 && !over ? ' now' : ''), 'data-k': `e${o.id}.${no}`, onclick: () => openEvent(o, no) },
      el('time', {}, el('b', {}, C.day(W, week).split(' ')[0]), C.day(W, week).split(' ')[1]),
      el('span', {}, el('b', {}, ...(a && b ? [over ? null : rk(a), `${lastOf(a)} vs `, over ? null : rk(b), lastOf(b)].filter(Boolean) : [titleOf(o, no)])), el('small', {}, `${o.name}${mine ? ', your fight' : !over && left <= 0 ? ', tonight' : ''}`)), belt ? el('em', { class: 'belt-tag' }, 'Title') : null, icon('next'));
  }
  function eventsPane(p) {
    const at = view.event && C.org(W, view.event[0]), own = C.orgOf(W, p);
    if (at) { const page = eventPage(at, view.event[1]); if (page) return page; }
    view.event = null;
    const past = view.shows === 'past', seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Events' }, ...[['', 'Coming up'], ['past', 'Results']].map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(past === !!k), 'data-k': 's' + k, onclick: () => { view.shows = k; view.all = null; render(true); } }, t)));
    const list = past ? W.orgs.flatMap(o => o.past.map(x => [o, x[0], x[1], x[2]])).filter(x => x[3].length).sort((a, b) => b[2] - a[2] || b[0].tier - a[0].tier) : W.orgs.filter(o => o.card && o.card.list.length).map(o => [o, o.card.no, o.card.week, o.card.list]).sort((a, b) => a[2] - b[2] || b[0].tier - a[0].tier);
    const mine = list.filter(x => x[0] === own), [rest, all] = few('e' + view.shows, list.filter(x => x[0] !== own).slice(0, 40), 6), rows = l => el('div', { class: 'shows' }, ...l.map(x => show(...x)));
    return [el('div', { class: 'col one' }, seg,
      own ? (mine.length ? block(own.name, rows(past && view.all !== 'mine' ? mine.slice(0, 3) : mine), past && view.all !== 'mine' && mine.length > 3 ? btn('Show more', () => { view.all = 'mine'; render(false); }, 'plain', 'showmine') : null) : past ? null : el('section', { class: 'quiet-card' }, el('b', {}, own.name), el('p', { class: 'note' }, `Next show in ${weeks(own.next - W.week)}`))) : null,
      rest.length ? block(own ? 'Everywhere else' : 'All organizations', rows(rest), all) : el('p', { class: 'note' }, past ? 'No results yet.' : 'No cards are out yet. Look again in a few weeks.'))];
  }
  /* One show, from the main event down. */
  const short = (p, rank) => (p.x ? el('span', {}, p.n) : el('button', { type: 'button', class: 'name-link', 'aria-label': p.n, onclick: () => profile(p), 'data-k': 'p' + p.id }, MMA.rank(rank), C.last(p.n)));
  function eventPage(o, no) {
    const live = o.card && o.card.no === no ? o.card : null, old = live ? null : (o.past || []).find(x => x[0] === no);
    if (!live && !old) return null;
    const week = live ? live.week : old[1], list = live ? live.list : old[2].map(([a, b, miss]) => ({ a, b, miss, done: 1 })), left = week - W.week, on = live && left <= 0, rest = list.filter(x => !x.done), card = live || { list };
    const fights = list.map(x => ({ x, a: W.people[x.a], b: W.people[x.b], r: x.done ? C.resultOf(W, o, week, x.a, x.b) : null, slot: C.slot(card, x), mine: live && C.isMine(W, x) && !x.done })).filter(f => f.a && f.b && (!f.x.done || f.r)), main = fights[0];
    if (!main) return null;
    const how = r => ({ K: 'KO', S: 'SUB', D: 'DEC', X: 'DRAW' }[r[4][0]]), end = r => (r[4].length > 1 ? `${W.ends[+r[4].slice(1)] || 'knockout'}, round ${r[5]}` : '');
    const here = p => live && p.org === o.id, side = (f, p, i) => el('div', { class: `who ${i ? 'blue' : 'red'}${f.r && f.r[3] !== i ? ' lost' : ''}` }, el('b', {}, short(p, here(p) ? tag(p) : '')));
    const had = old && old[3], g = live ? C.gate(W, o) : null, top = live && !main.x.done ? C.hype(W, o, main.x) : null, sold = g ? g.sold / g.cap : had ? had[3] / had[2] : 0;
    const row = f => el('li', { class: 'bout' + (f.mine ? ' mine' : '') }, side(f, f.a, 0), el('span', { class: 'mid' }, f.r ? how(f.r) : 'vs'), side(f, f.b, 1),
      heavy(f) ? el('p', { class: 'under missed' }, el('span', {}, `${heavy(f)}.`)) : null, (f.r ? end(f.r) || f.r[7] : on) || f.x.top || f.x.title ? el('p', { class: 'under' }, el('span', {}, [f.x.title || (f.r && f.r[7]) ? 'for the title' : f.x.top ? 'contender fight' : '', f.r ? end(f.r) : ''].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase())), on && !f.x.done ? btn(f.mine ? 'Your fight' : 'Watch', () => watch(o, f.x), 'plain' + (f.mine ? ' strong' : ''), `b${f.x.a}`) : null) : null);
    const heavy = f => (f.x.miss || []).map((n, i) => (n ? `${lastOf(i ? f.b : f.a)} missed weight by ${C.kg(n)}` : '')).filter(Boolean).join(', ');
    const half = (p, i) => el('div', { class: `half ${i ? 'blue' : 'red'}` }, MMA.bigName('p', p.n, here(p) ? tag(p) : ''), p.x ? null : el('p', {}, live ? C.record(p) : bg(p))), low = fights.filter(f => f.slot === 'Undercard'), next = on && C.nextBout(live);
    return [el('div', { class: 'col' }, el('button', { type: 'button', class: 'plain back-btn', 'data-k': 'all', onclick: () => { view.event = null; render(true); } }, icon('back'), 'All events'),
      el('section', { class: 'bill' }, el('div', { class: 'bill-sides' }, half(main.a, 0), half(main.b, 1), el('span', { class: 'vs', 'aria-hidden': 'true' }, 'VS')),
        el('div', { class: 'bill-foot' }, el('div', { class: 'bill-name' }, el('b', {}, titleOf(o, no)), el('span', {}, on ? 'Tonight' : C.day(W, week))),
          figs(on ? [String(rest.length), rest.length === 1 ? 'fight to go' : 'fights to go'] : live ? [String(left), left === 1 ? 'week' : 'weeks'] : [String(list.length), 'fights'], g || had ? [sold >= .985 ? 'Full' : `${Math.round(sold * 100)}%`, live && !on ? 'sold' : 'house'] : null, g || had ? [String(g ? g.hype : had[4]), 'hype'] : null),
          more('Details', facts([['Hall', g ? g.hall : had ? had[0] : o.city], (g || had) && ['Seats', g ? seats(g.sold, g.cap, on) : seats(had[3], had[2], true)], ['Area', up(o.rules.venue)], ['Length', up(length(o))]]), top ? whys(top.why) : null),
          on && rest.length ? el('div', { class: 'bill-do' }, C.isMine(W, next) ? null : btn('Skip the next fight', () => { C.decide(W, o, next); done(); }), rest.some(x => !C.isMine(W, x)) ? btn('Results for the rest', () => { for (const x of live.list.slice().reverse()) C.decide(W, o, x); done(); }) : null) : null,
          live && !on ? el('button', { type: 'button', class: 'plain', 'aria-pressed': String(!!live.stop), 'data-k': 'stop', onclick: () => { live.stop = live.stop ? 0 : 1; done(); } }, live.stop ? 'Reminder is on' : 'Remind me') : null))),
      el('div', { class: 'col' }, block('Main card', el('ol', { class: 'bouts' }, ...fights.filter(f => f.slot !== 'Undercard').map(row)), ...((live && live.off) || []).map(([a, b, n]) => el('p', { class: 'note' }, `Called off: ${C.last(W.people[a].n)} will not fight ${C.last(W.people[b].n)}, ${C.kg(n)} too heavy.`))), low.length ? block('Undercard', el('ol', { class: 'bouts' }, ...low.map(row))) : null)];
  }
  function watch(o, x) {
    if (C.isMine(W, x)) return fight(false);
    save();                                               // the same fight again if the page is closed halfway
    play(C.watchConfig(W, o, x), { over: F => { C.witness(W, o, x, F); save(); }, then: () => done(true) });
  }
  /* Time runs until the show, unless something needs you first. */
  function goTo(o) { const card = o.card; card.stop = 1; arrive(C.advance(W, card.week - W.week), o); }
  function arrive(why, want) {
    const here = C.tonight(W), o = want && here.includes(want) ? want : why === 'event' ? here.sort((a, b) => b.tier - a.tier)[0] : null;
    if (o) { tab = 'events'; view.event = [o.id, o.card.no]; } else if (want) { tab = 'home'; view.event = null; }
    done(true);
  }
  /* What the big button does while you look at a show. */
  function eventAction() {
    const o = tab === 'events' && view.event && C.org(W, view.event[0]), card = o && o.card && o.card.no === view.event[1] ? o.card : null;
    if (!card) return null;
    if (card.week > W.week) return ['Go to event night', () => goTo(o), false];
    const x = C.nextBout(card); if (!x) return null;
    return [C.isMine(W, x) ? 'Your fight is next' : card.list.indexOf(x) === 0 ? 'Watch the main event' : card.list.some(y => y.done) ? 'Watch the next fight' : 'Watch from the first fight', () => watch(o, x), true];
  }

  /* ---------- the world ---------- */
  /* The biggest story of the last weeks, and a few more. */
  function headlines() {
    const late = W.news.filter(x => W.week - x.w < 9), top = late.slice().sort((a, b) => b.big - a.big || b.w - a.w)[0], list = (view.all === 'news' ? W.news : W.news.filter(x => x.big >= 5)).filter(x => x !== top);
    return [top ? el('section', { class: 'hero story' }, el('span', { class: 'now-top' }, el('span', {}, C.date(W, top.w))), el('p', {}, top.text)) : null, news(view.all === 'news' ? list : list.slice(0, 6)), view.all === 'news' ? null : btn('All news', () => { view.all = 'news'; render(false); }, 'plain', 'showall')].filter(Boolean);
  }
  function legends() {
    const list = C.greats(W).slice(0, 50), [show, all] = few('greats', list.slice(1));
    return [list[0] ? king(list[0], 'Greatest of all time', [list[0].tt ? times(list[0].tt, 'title') : '']) : null, table(show, undefined, { full: list }), all, more('How they are ranked', el('p', {}, 'By titles, defenses and wins. Higher tiers count for far more.'))].filter(Boolean);
  }
  function seasons() {
    const o = W.orgs.find(o => o.tier === 6), champ = o && W.people[o.champ], [show, all] = few('years', W.years.slice().reverse()), name = id => (id != null ? short(W.people[id]) : '–');
    return [champ ? king(champ, 'World champion', [o.df ? times(o.df, 'defense') : 'New champion', `since ${C.year(W, o.since)}`]) : null, el('ul', { class: 'years' }, el('li', { class: 'top' }, el('span', {}, 'Year'), el('span', {}, 'Champion'), el('span', {}, 'Best fighter')), ...show.map(y => el('li', {}, el('b', {}, String(y.y)), el('p', {}, name(y.champ)), el('p', {}, name(y.best))))), all].filter(Boolean);
  }
  function worldPane() {
    const pages = [['news', 'News'], ['years', 'History'], ['greats', 'All-time']];
    const body = { news: headlines, greats: legends, years: seasons }[view.page]();
    return [el('div', { class: 'col one' }, el('div', { class: 'seg', role: 'group', 'aria-label': 'World' }, ...pages.map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(view.page === k), 'data-k': 'w' + k, onclick: () => { view.page = k; view.all = null; render(true); } }, t))), ...body)];
  }

  /* ---------- fighters ---------- */
  function bars(p) {
    const s = C.stats(p), lim = p.t ? limits(p) : null, show = p.id === W.me && sure(p);
    return el('div', { class: 'levels' }, ...MMA.STATS.map(x => el('div', { class: 'level' }, el('span', {}, x.label), el('div', { class: 'track' }, el('i', { style: `width:${s[x.key]}%` }), show && lim ? el('u', { style: `left:${lim[x.key]}%` }) : null), el('b', {}, String(s[x.key])))));
  }
  function log(p) {
    const f = C.log(W, p.id);
    const gone = p.w + p.l + p.d - f.length, rest = gone > 0 ? el('p', { class: 'note' }, `${gone} older fight${gone > 1 ? 's are' : ' is'} no longer on record.`) : null;
    let was;                                                                            // one heading per organization, not its name on every line
    const head = x => { const o = x.org ? x.org.name : ''; if (o === was) return []; was = o; return [el('li', { class: 'month' }, o || 'Elsewhere')]; };
    return f.length ? el('div', {}, el('ol', { class: 'log' }, ...f.flatMap(x => [...head(x), el('li', {}, el('b', { class: 'res ' + x.res }, x.res), el('p', {}, el('span', {}, link(x.foe, x.tag)), el('small', {}, `${{ KO: 'KO', SUB: up(x.detail), DEC: 'Decision', Draw: 'Draw' }[x.how]}${x.how === 'KO' || x.how === 'SUB' ? `, round ${x.round}` : ''}`)), el('p', {}, el('span', {}, C.date(W, x.week)), stakes(x)))])), rest) : rest || el('p', { class: 'note' }, 'No fights on record yet.');
  }
  /* The last few, in a line each. */
  /* What a title fight was for this fighter. */
  const stakes = x => (x.title ? el('small', { class: 'gold-text' }, { won: 'Won the title', kept: 'Title defense', lost: 'Lost the title' }[x.belt] || 'Title fight') : null);
  const latest = (p, n) => { const f = C.log(W, p.id).slice(0, n); return f.length ? el('ol', { class: 'log brief' }, ...f.map(x => el('li', {}, el('b', { class: 'res ' + x.res }, x.res), el('p', {}, el('span', {}, link(x.foe, x.tag)), stakes(x)), el('p', {}, el('small', {}, { KO: `KO, round ${x.round}`, SUB: `SUB, round ${x.round}`, DEC: 'Decision', Draw: 'Draw' }[x.how]))))) : null; };
  /* Overall, four times a year. */
  function chart(p) {
    const d = W.my && W.my.line;
    if (!d || d.length < 3) return '';
    const a = d[0][0], b = d[d.length - 1][0], lo = Math.floor(Math.min(...d.map(x => x[1])) / 10) * 10, hi = Math.ceil(Math.max(...d.map(x => x[1]), sure(p) ? p.pot : 0) / 10) * 10, X = w => 26 + 288 * (w - a) / (b - a), Y = v => 104 - 94 * (v - lo) / (hi - lo);
    const t = (x, y, s, anchor) => { const n = svg('text', { x, y, 'text-anchor': anchor || 'start' }); n.textContent = s; return n; };
    return el('div', {}, svg('svg', { viewBox: '0 0 320 124', class: 'graph', role: 'img', 'aria-label': `Overall went from ${d[0][1]} to ${d[d.length - 1][1]}` }, ...[lo, (lo + hi) / 2, hi].flatMap(v => [svg('path', { d: `M26 ${Y(v)}H314`, class: 'grid' }), t(20, Y(v) + 4, String(v), 'end')]),
      ...(sure(p) ? [svg('path', { d: `M26 ${Y(p.pot)}H314`, class: 'pot' })] : []), svg('path', { d: 'M' + d.map(x => `${X(x[0]).toFixed(1)} ${Y(x[1]).toFixed(1)}`).join('L'), class: 'run' }), t(26, 121, `Age ${Math.floor(C.age(W, p, a))}`), t(314, 121, `Age ${Math.floor(C.age(W, p, b))}`, 'end')), sure(p) ? el('p', { class: 'note' }, 'Your overall. The dashed line is your potential.') : null);
  }
  const WEAR = { 'chin.legs': 'Legs take kicks worse', 'strike.power': 'Less power in the hands', 'grapple.drive': 'Weaker drive', 'chin.skin': 'Scar tissue, cuts easily', 'chin.jaw': 'Punch resistance is fading' };
  const bodyPage = () => { const p = C.me(W), wear = Object.entries(W.my.wear).filter(([, v]) => v >= 1), hurt = C.hurtNow(W);
    return { title: 'Body', body: [longevity(p), facts([['Shape', p.ret ? 'Retired' : C.pastPrime(W, p) ? 'Past your best years' : age(p) < 27 ? 'Still growing' : 'In your best years'], ['Injuries', hurt.length ? '' : 'None']]), hurt.length ? el('ul', { class: 'tags' }, ...hurt.map(h => el('li', {}, `${h.name}, ${weeks(h.until - W.week)}`))) : null, wear.length ? el('h3', {}, 'Lasting damage') : null, wear.length ? facts(wear.map(([k, v]) => [WEAR[k], `−${Math.round(v)}`])) : null] }; };
  const fightsPage = () => { const p = C.me(W); return { title: 'Fights', body: [figs([C.record(p), 'record'], [String(p.ko), 'by KO'], [String(p.sb), 'by SUB']), log(p)] }; };
  const titlesPage = () => { const p = C.me(W); return { title: 'Titles', body: [p.tt ? belts(p) : el('p', { class: 'note' }, 'No titles yet.')] }; };
  const careerPage = () => { const p = C.me(W), my = W.my, v = C.voice(W, p), g = chart(p);
    return { title: 'Career', body: [figs([money(my.cash), 'now'], [money(my.earned), 'earned']), g || null, facts([['From', MMA.NATIONS[p.c].name], ['Your name', C.fameText(p)], v && ['Known as', MMA.VOICES[v].name]]),
      p.ret ? null : btn('Retire', () => ask('Retire for good?', `${p.n} will never fight again. The world goes on, and you can start over in it at 18.`, 'Retire', () => { $('c-sheet').close(); C.end(W, 'You walked away on your own terms.'); tab = 'home'; done(true); }))] }; };
  function youPane(p) {
    const n = C.titles(W, p).length;
    return [el('div', { class: 'col' }, el('div', { class: 'tiles' }, tile('fights', 'list', 'Fights', C.record(p), () => page(fightsPage)), tile('titles', 'belt', 'Titles', n ? times(n, 'title') : 'None yet', () => page(titlesPage)),
        tile('body', 'heart', 'Body', `${Math.round(p.lon)}%`, () => page(bodyPage)), tile('career', 'bars', 'Career', `${money(W.my.earned)} earned`, () => page(careerPage))),
        el('div', { class: 'rows' }, row('move', 'Play on another device', 'Download or import your career', () => page(movePage)))),
      el('div', { class: 'col' }, el('section', { class: 'block' }, bars(p)), more('How limits work', el('p', {}, `${sure(p) ? 'The mark on each bar is your limit.' : 'You do not know your limits yet. Every fight tells you more, and by 27 you will know.'} Working on one thing for long enough moves its limit up.`)))];
  }
  /* What your coach makes of somebody. */
  function guess(p) {
    const q = C.read(W, p), at = i => MMA.STATS[i].label;
    return facts([['Best at', at(q.best)], ['Weakest at', at(q.weak)], q.chance != null && ['Against you', ODDS[q.chance][0]]]);
  }
  const sureness = p => (p.ret ? 'A guess at their best years, from old tape.' : C.read(W, p).tape < 5 ? 'There is not much tape yet, so this could be well off.' : 'A guess from watching tape. Coaches can be wrong.');
  /* Everybody fights under a contract, and people talk about what is in it. */
  function terms(p, o) {
    const d = o && C.dealOf(W, p); if (!d) return [];
    const has = Object.keys(MMA.CLAUSES).filter(k => d.c[k]).map(k => MMA.CLAUSES[k].name);
    return [['Contract', d.left > 0 ? `${d.left} of ${d.n} fights left` : 'Fought out, talking'], ['To show', `from ${money(C.show0(o, C.payOf(W, p)))}, the same again to win${d.raise ? `, +${pct(d.raise)} after a win` : ''}`], has.length && ['Clauses', has.join(', ')]];
  }
  function profile(p) {
    if (!p || p.x) return;
    const o = C.orgOf(W, p), at = o && C.rank(W, p), me = W.me != null && C.me(W);
    const mine0 = yours(p), n = p.w + p.l + p.d, deal = terms(p, o), tags = [W.hall.includes(p.id) && 'Hall of Fame', p.foty && `Fighter of the year${p.foty > 1 ? ` ×${p.foty}` : ''}`, me && p !== me && C.feud(W, me, p) >= 20 && 'Bad blood', p.miss && 'Missed weight last time'].filter(Boolean);
    sheet(null, [figs([String(p.ko), 'by KO'], [String(p.sb), 'by SUB'], [String(C.titles(W, p).length), C.titles(W, p).length === 1 ? 'title' : 'titles']),
      o ? el('div', { class: 'rows' }, row('club', o.name, `${p.of || at === 0 ? ordinal(at) : 'New here'}, tier ${o.tier}`, () => club(o))) : el('p', { class: 'note' }, p.ret ? `Retired in ${C.year(W, p.ret)}` : 'Free agent'), tags.length ? el('ul', { class: 'tags' }, ...tags.map(t => el('li', {}, t))) : null,
      mine0 ? bars(p) : guess(p), latest(p, 3),
      el('div', { class: 'rows' }, n > 3 ? more('All fights', log(p)) : null, p.tt ? more('Titles', belts(p)) : null, deal.length ? more('Contract', facts(deal)) : null,
        more('More', facts([['From', MMA.NATIONS[p.c].name], C.cls(W) && !p.ret && ['Size', C.sizeText(W, p)], C.cls(W) && !p.ret && ['Between fights', `About ${C.about(C.walk(W, p))}`], C.voice(W, p) && ['Personality', MMA.VOICES[C.voice(W, p)].name], !p.ret && ['Ticket sales', C.fameText(p)], !p.ret && ['Body', C.bodyText(p.lon)]]), mine0 ? null : el('p', { class: 'note' }, `${sureness(p)} The emblem shows what is usual for the style.`)))], p, me && p.id === me.id ? 'red' : 'blue', { page: 1, again: () => profile(p) });
  }
  /*
   * A page behind a tile: a function that gives { title, body, foot, ... } as things are now, or nothing when there is nothing left to show.
   * It is drawn again whenever something changes, in the same place. Somebody you look up on the way goes on top of it, with a way back.
   */
  let under = null, shown = false, here = null, trail = [], stepping = false;             // here: how to open what is on screen again, trail: what is under it
  const opens = () => [...$('c-sheet').querySelectorAll('details[open] > summary')].map(s => s.dataset.k);
  const unfold = list => { for (const s of $('c-sheet').querySelectorAll('details > summary')) if (list.includes(s.dataset.k)) s.parentNode.open = true; };
  const spot = () => { const b = $('c-sheet').querySelector('.sheet-body'); return b ? b.scrollTop : 0; };
  /* Back to what was under it, as you left it. */
  function back() { const x = trail.pop(); if (!x) return $('c-sheet').close(); stepping = true; x.go(); stepping = false; unfold(x.open); $('c-sheet').querySelector('.sheet-body').scrollTop = x.at; }
  function page(make, again) {
    const box = $('c-sheet'), x = make(); if (!x) { if (box.open) box.close(); return; }
    const was = again && box.querySelector('.sheet-body'), at = was ? was.scrollTop : 0, a = document.activeElement, hold = again && a && a.dataset ? a.dataset.k : null, opened = was ? opens() : [];
    under = make; shown = true; here = () => page(make); if (!stepping) trail = [];
    const close = el('button', { type: 'button', class: 'done', 'data-k': 'close', onclick: () => box.close() }, 'Done'), body = el('div', { class: 'sheet-body page-body' }, ...x.body.filter(Boolean)), t = x.org ? T[x.org.tier] : null;
    const top = el('header', { class: 'sheet-top' }, el('h2', {}, x.title), x.pager || null, close);
    box.className = `sheet full c-sheet ${x.color || ''}`; box.setAttribute('aria-label', x.title);
    box.replaceChildren(x.who ? el('div', { class: 'id page-head' + (x.gold ? ' gold' : '') }, top, el('div', { class: 'id-card' }, el('div', {}, MMA.bigName('p', x.who.n, tag(x.who)), el('p', { class: 'rec' }, C.record(x.who)), el('p', { class: 'sub-title' }, bg(x.who))), el('div', { class: 'art' }, MMA.crest(MMA.BACKGROUNDS[x.who.bg].typical))))
      : x.org ? el('div', { class: 'id page-head paper' }, top, el('div', { class: 'org-card' }, el('p', { class: 'org-name' }, x.org.name), el('p', { class: 'sub-title' }, `Tier ${x.org.tier}, ${t.name.toLowerCase()}`))) : top, body, ...(x.foot ? [el('div', { class: 'page-foot' }, ...x.foot)] : []));
    unfold(opened);
    if (!box.open) box.showModal();
    body.scrollTop = at; const back = hold && box.querySelector(`[data-k="${hold}"]:not(:disabled)`); (back || close).focus({ preventScroll: true });
  }
  function sheet(title, kids, p, color = '', o = {}) {
    const box = $('c-sheet');
    if (!stepping) { if (!box.open) trail = []; else if (here) trail.push({ go: here, at: spot(), open: opens() }); }
    const last = trail.length, close = el('button', { type: 'button', class: 'done', onclick: () => back() }, last ? 'Back' : 'Done');
    here = o.again || null; shown = false;
    const q = p && !yours(p) ? C.read(W, p) : null;
    box.className = 'sheet full c-sheet ' + color; box.setAttribute('aria-label', title || p.n);
    const head = p ? el('div', { class: 'id' }, el('header', { class: 'sheet-top' }, el('h2', {}, `${bg(p)}, ${p.ret ? `retired at ${age(p, p.ret)}` : `${age(p)} years old`}`), close),
      el('div', { class: 'id-card' }, el('div', {}, MMA.bigName('p', p.n, tag(p)), el('p', { class: 'rec' }, C.record(p)), ...(yours(p) ? [`Overall ${ovr(p)}`, `Potential ${C.scoutText(W, p)}`] : [`Overall ${about(q.all)}`, q.pot && `Potential ${about(q.pot)}`]).filter(Boolean).map(t => el('p', { class: 'sub-title' }, t))), el('div', { class: 'art' }, yours(p) ? crest(p, { labels: true }) : MMA.crest(MMA.BACKGROUNDS[p.bg].typical, { labels: true }))))
      : o.org ? el('div', { class: 'id page-head paper' }, el('header', { class: 'sheet-top' }, el('h2', {}, `Tier ${o.org.tier}, ${T[o.org.tier].name.toLowerCase()}`), close), el('div', { class: 'org-card' }, el('p', { class: 'org-name' }, o.org.name), el('p', { class: 'sub-title' }, `${o.org.city}, ${o.org.nation}`))) : el('header', { class: 'sheet-top' }, el('h2', {}, title), close);
    const body = el('div', { class: 'sheet-body' + (o.page ? ' page-body' : '') }, ...kids.filter(Boolean));
    box.replaceChildren(head, body);
    if (!box.open) box.showModal();
    body.scrollTop = 0; close.focus({ preventScroll: true });
  }

  /* ---------- time ---------- */
  function go() {
    const my = W.my;
    if (my.fight && my.fight.week <= W.week) return fight(false);
    arrive(C.advance(W, my.fight ? 60 : 4));
  }
  function fight(quick) {
    if (C.mustWeigh(W)) return scale();
    if (C.mustDecide(W)) return sheet('They missed weight', [weighed(W.my.fight, true), decide(W.my.fight)]), $('c-sheet').addEventListener('close', () => done(true), { once: true });
    save();                                               // leaving halfway through changes nothing: it is the same fight again
    const cfg = C.fightConfig(W);
    const over = F => { C.settle(W, F); save(); }, then = () => { tab = 'home'; mode = 'hub'; done(true); };
    if (quick) { const F = new MMA.Fight(cfg); F.skipToEnd(); over(F); return then(); }
    play(Object.assign(cfg, { boss: W.my.fight.red ? 0 : 1, corner: C.coach(W).name }), { over, then });
  }
  /* After anything changes: keep it, and draw it. */
  function done(top) { save(); render(top); }

  /* ---------- drawing ---------- */
  function render(top) {
    const box = $('c-body'), foot = $('c-foot'), hold = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null, at = box.scrollTop;
    $('career').dataset.mode = mode;
    $('c-date').textContent = W && mode === 'hub' ? C.day(W, W.week) : '';
    $('c-title').textContent = mode === 'new' ? 'New fighter' : mode === 'build' ? 'New world' : TABS.find(t => t[0] === tab)[2];
    if (mode === 'build') { box.replaceChildren(); foot.replaceChildren(); return; }
    if (mode === 'hub' && W.cls == null && W.my && !C.me(W).ret) { choose(); if (top) box.scrollTop = 0; return; }
    if (mode === 'new') {
      const [head, body, show] = newPane();
      box.replaceChildren(head, body); show(); foot.replaceChildren(el('button', { type: 'button', class: 'cta', onclick: start }, 'Turn professional')); if (top !== false) box.scrollTop = 0;
    } else {
      const p = C.me(W), my = W.my, ready = my.fight && my.fight.week <= W.week, pane = { home: homePane, ranks: ranksPane, events: eventsPane, world: worldPane, you: youPane }[tab](p);
      box.replaceChildren(...(tab === 'you' || (tab === 'home' && p.ret) ? [band(p)] : tab === 'home' ? [lean(p)] : []), ...(unsaved ? [el('p', { class: 'warn c-page' }, 'This browser will not save your career, so it is gone when you close the page. To keep it, use Download career in the Fighter tab.')] : []), el('div', { class: 'c-page' + (pane.length > 1 ? ' two' : '') + (tab === 'home' && !p.ret ? ' front' : '') }, ...pane));
      box.scrollTop = top ? 0 : at;
      const show = eventAction(), act = show ? show[0] : p.ret || (!C.orgOf(W, p) && my.deals.length) ? null : ready ? (C.mustWeigh(W) ? 'Weigh-in' : C.mustDecide(W) ? 'Decide' : 'Fight night') : my.fight ? 'Train until fight week' : 'Train 4 weeks';
      const big = act && el('button', { type: 'button', class: 'cta' + ((show ? show[2] : ready) ? ' ready' : ''), 'data-k': 'go', onclick: show ? show[1] : go }, act);
      foot.replaceChildren(...(!act ? [] : show || ready ? [big] : [el('div', { class: 'pace' }, el('button', { type: 'button', class: 'cta slow', 'data-k': 'week', 'aria-label': 'Train 1 week', onclick: () => arrive(C.advance(W, 1)) }, '1 week'), big)]),
        el('nav', { 'aria-label': 'Career' }, ...TABS.map(([k, ic, name]) => el('button', { type: 'button', class: 'key', 'data-k': 'tab' + k, 'aria-current': tab === k ? 'page' : null, onclick: () => { if (tab === k) view.event = null; view.all = null; tab = k; render(true); } }, icon(ic), el('span', {}, name)))));
    }
    if (under && shown && $('c-sheet').open) return page(under, true);                    // the page on top is about the same things
    if (hold) { const b = $('career').querySelector(`[data-k="${hold}"]`); if (b) b.focus({ preventScroll: true }); }
  }

  MMA.CareerView = {
    /* `start` plays a fight on the fight screen. It calls over(fight) when it ends and then() when the player moves on */
    init(start) { play = start; ready = load(); for (const id of ['c-sheet', 'c-ask']) MMA.tapOutside($(id)); $('c-sheet').addEventListener('close', () => { if (!$('c-sheet').open) { under = here = null; trail = []; } }); },
    home, open() { if (!W || W.me == null) { if (!draft) fresh(); } else mode = 'hub'; render(true); },
    leave() { if (mode === 'build') { mode = 'new'; } },
    get ready() { return ready; }, get world() { return W; }
  };
})(globalThis.MMA = globalThis.MMA || {});
