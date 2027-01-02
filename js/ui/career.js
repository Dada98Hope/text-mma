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
  const transfer = () => block('Play on another device', el('p', {}, 'Download your career, then import the file in this game on the other device. Devices do not update each other, so always take the newest file with you.'),
    el('div', { class: 'moves' }, btn('Download career', download, 'plain strong'), canSend ? btn('Send career', send) : null, btn('Import career', pickFile)));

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
  const advice = x => { const q = C.read(W, W.people[x.foe]), says = C.coachOn(W, x); return quote(says, `: ${MMA.CHANCES[q.chance].toLowerCase()}. Overall ${about(q.all)}, and you are ${ovr(C.me(W))}.`); };
  const crest = (p, o = {}) => MMA.crest(C.stats(p), Object.assign({ number: true, ghost: p.t && p.id === W.me && sure(p) ? limits(p) : null }, o));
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
      el('span', { class: 'style' }, !loaded ? 'Opening your career' : p ? p.n : 'Start at 18. Fight your way up.'),
      el('span', { class: 'gameplan' }, !loaded ? '' : p ? (p.ret ? `Retired, ${C.record(p)}` : `${age(p)} years old, ${C.record(p)}${o ? `, ${o.name}` : ''}`) : 'Six tiers and a world with its own history'),
      el('span', { class: 'edit' }, icon('play'), p ? (p.ret ? 'Look back' : 'Continue') : loaded ? 'New career' : 'Career')), ...(p ? [crest(p, { labels: true })] : []));
    $('go-single').replaceChildren(el('span', { class: 'who' }, MMA.bigName('span', 'One fight'), el('span', { class: 'style' }, 'Any two fighters, any rules'), el('span', { class: 'gameplan' }, 'Set up both corners yourself'), el('span', { class: 'edit' }, icon('play'), 'Set it up')));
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
    const show = () => { const c = set || MMA.CLASSES[d.cls], lb = Math.round(c.limit * (c.walk + c.span * d.build)); press(list, d.cls); press(size, d.build + 1); say.textContent = `${MMA.BUILDS[d.build + 1].blurb} ${c.id === 'heavy' && lb <= c.limit ? `About ${C.about(lb)}, so there is nothing to cut.` : `About ${C.about(lb)} between fights, and ${C.kg(c.limit)} on the scale.`}`; };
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
      note.replaceChildren(el('q', {}, d.says.join(' ')), el('span', {}, el('b', {}, coach.name), ` ${coach.about}`), el('span', {}, d.left === ROLLS ? 'Your talent is hidden, and coaches can be wrong.' : d.left ? 'New talent, and no way back to the old one.' : 'That was the last one. This is who you are.'));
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
      el('div', { class: 'c-page' }, el('section', { class: 'block bring' }, el('p', {}, 'Started on another device?'), btn('Import career', pickFile)), ...classes(d, keep), block('Style', list)), show];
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
      el('p', { class: 'band-line' }, o ? `${p.of || at === 0 ? ordinal(at) + ' in ' : 'New in '}${o.name}` : p.ret ? C.verdict(W, p) : 'No contract'), el('p', { class: 'band-line band-cash' }, el('b', {}, money(W.my.cash)), ' in the bank')), crest(p, { labels: true })),
      el('div', { class: 'band-foot' }, longevity(p), el('p', {}, el('b', {}, 'Potential'), el('span', { class: C.known(W, p) ? '' : 'unknown' }, C.scoutText(W, p)))));
  }

  function fightCard(b) {
    const p = C.me(W), foe = W.people[b.foe], o = C.org(W, b.org), left = b.week - W.week, hurt = C.excuse(W), hurtIn = hurt && b.brave !== hurt.name + hurt.until ? hurt : null, two = b.red ? [p, foe] : [foe, p], half = (x, i) => el('div', { class: `half ${i ? 'blue' : 'red'}` }, MMA.bigName('p', x.n, tag(x)), el('p', {}, `${bg(x)}, ${C.record(x)}`), el('p', {}, `${age(x)} years old`), C.cls(W) ? el('p', {}, b.wt ? `${C.kg((x === p ? b.wt : b.wt.foe).in)} on the scale` : C.sizeText(W, x)) : null);
    return el('section', { class: 'bill' }, el('div', { class: 'bill-sides' }, half(two[0], 0), half(two[1], 1), el('span', { class: 'vs', 'aria-hidden': 'true' }, 'VS')),
      el('div', { class: 'bill-foot' }, el('div', {}, el('b', {}, `${o.name} ${b.ev}`), el('p', {}, `${b.title ? 'For the title. ' : b.top ? 'Contender fight. ' : ''}${left <= 0 ? 'Fight week is here' : `Fight in ${weeks(left)}, ${C.day(W, b.week)}`}`), el('p', {}, `${up(length(o, b.title || b.top))}.${ways(o)}`), el('p', {}, `${money(b.pay)}, and the same again if you win`), job() ? el('p', { class: 'warn' }, job()) : null),
        b.wt ? weighed(b) : C.mustWeigh(W) ? el('p', { class: 'warn' }, 'You still have to make weight.') : null, C.mustDecide(W) ? decide(b) : null, hurtIn ? camp(b, hurtIn) : null, advice(b), planLine(), ...selling(o, b), onCard(o, b),
        el('div', { class: 'bill-do' }, btn('Look them up', () => profile(foe)), C.mustDecide(W) ? null : C.mustWeigh(W) ? btn('Go to the weigh-in', () => scale()) : left <= 0 ? btn('Just the result', () => fight(true)) : null, hurtIn || b.wt || C.mustDecide(W) ? null : hurt ? btn('Pull out hurt', () => ask('Pull out with a doctor\'s note?', outText(b, o), 'Pull out', () => { C.withdraw(W); done(true); })) : left <= 0 || C.mustWeigh(W) ? null : btn('Pull out', () => ask('Pull out of the fight?', 'You lose the purse, and the matchmaker will hold it against you far more than turning a fight down.' + (o.champ === W.me ? ' They will also take your title away.' : W.my.no ? ' It will end your contract.' : ''), 'Pull out', () => { C.walkOut(W); done(); })))));
  }
  /* Hurt while getting ready for it. Staying in and pulling out are both fine, and you can still change your mind before the weigh-in. */
  const AILS = { hand: 'You would feel that hand with everything it hits.', arm: 'Your punches and your grip on that side would suffer.', leg: 'You would move worse and kick with less on that side.', ribs: 'You would run out of breath sooner, and they will go after the ribs.' };
  const outText = (b, o) => `If you pull out you do not get the purse, but nobody holds it against you. ${o.champ === W.me ? 'You keep the title, and the' : 'The'} fight does not count in your contract. They look for somebody else for ${C.last(W.people[b.foe].n)}, and call you again when you are healed.`;
  function camp(b, h) {
    const o = C.org(W, b.org), spare = b.week - h.until, go = b.week - W.week;
    return el('div', { class: 'decide camp' }, el('p', {}, el('b', {}, 'You are hurt.'), ` ${h.name}, about ${weeks(h.until - W.week)} to heal${go > 0 ? `, and the fight is in ${weeks(go)}` : ', and it is fight week'}. `,
      spare >= 4 ? `The doctor says it heals in time, but you lose a good part of your camp.` : spare >= 0 ? 'The doctor says it only just heals in time, with hardly any real training before the fight.' : `The doctor says it will not be healed by then. ${AILS[h.kind] || ''}`),
      el('div', { class: 'offer-do' }, btn('Pull out', () => { C.withdraw(W); done(true); }, 'plain', 'campOut'), btn('Stay in the fight', () => { b.brave = h.name + h.until; done(); }, 'plain strong', 'campIn')), el('p', { class: 'note' }, outText(b, o)));
  }
  /* The plan for the fight: the coach's, until you make your own. */
  function planLine() {
    const q = C.plan(W), b = W.my.fight, o = C.org(W, b.org), words = MMA.venueWords(C.rules(o).venue), name = x => MMA.fill(x.name, words), by = C.coach(W).name;
    const open = () => MMA.planner({ title: 'Fight plan', by, says: `${MMA.OFFENSE[q.counsel.draft().off].cue} And on defense: ${MMA.DEFENSE[q.counsel.draft().def].cue}`, game: q.game, counsel: q.counsel, words, use: g => { if (JSON.stringify(g) === JSON.stringify(q.counsel.draft())) delete b.plan; else b.plan = g; done(); } });
    return el('button', { type: 'button', class: 'line-btn', 'data-k': 'plan', onclick: open }, el('span', {}, el('b', {}, 'Fight plan'), el('small', {}, `${name(MMA.OFFENSE[q.game.off])}. ${name(MMA.DEFENSE[q.game.def])}.`), el('small', { class: q.mine ? 'fits' : '' }, q.mine ? 'Your own plan' : `Made by ${by}. Tap to change it.`)), icon('next'));
  }
  /* How much people want to see your fight, and how many bought a ticket. */
  function selling(o, b) {
    const x = C.myBout(W), h = C.hype(W, o, x || { a: W.me, b: b.foe, title: b.title, top: b.top, tk: (b.sell || []).reduce((n, s) => n + s[1], 0) }), g = x && C.gate(W, o);
    return [el('div', {}, meter('Hype', h.n), whys(h.why)), g ? el('p', { class: 'note' }, `${g.hall}. ${seats(g.sold, g.cap)}.`) : null, b.heard && !C.provoked(W) ? el('p', { class: 'heard' }, el('b', {}, `${C.last(W.people[b.foe].n)}: `), b.heard) : null].filter(Boolean);
  }
  /* What you can do to sell it. Each thing once. */
  function promote(b) {
    const can = C.canSell(W), done0 = b.sell || [], foe = W.people[b.foe], late = b.week <= W.week, S = MMA.SELL, left = MMA.SELL_MOST - done0.filter(x => !S[x[0]].late && !S[x[0]].answer).length, you = C.last(foe.n), name = { you, me: C.last(C.me(W).n) };
    if (!can.length && !done0.length) return null;
    const v = C.voice(W, foe), mine = C.voice(W, C.me(W)), tone = C.tone(b), hot = C.feud(W, C.me(W), foe) >= 30, some = can.some(k => !S[k].answer);
    const row = k => { const q = C.suits(W, k), peace = k === 'respect' && hot; return el('button', { type: 'button', class: 'line-btn', 'data-k': 'sell' + k, onclick: () => { C.sell(W, k); done(); } }, el('span', {}, el('b', {}, peace ? 'Make peace' : S[k].name), el('small', {}, peace ? 'Cools the bad blood down. Less to talk about, but a cleaner fight.' : S[k].blurb), q.why ? el('small', { class: q.warn ? 'bad-fit' : 'fits' }, q.why) : null), icon('next')); };
    const group = (k, title, ...first) => { const list = can.filter(x => S[x].group === k); return list.length ? [el('h3', {}, title), ...first, ...list.map(row)] : []; };
    const shut = some && tone ? (tone === 'bad' ? (late ? 'After what you said, a handshake would fool nobody.' : 'After what you said, kind words would fool nobody.') : C.provoked(W) ? '' : `You spoke well of ${you}, so insults are off the table unless they start it.`) : '';
    return block('Sell the fight', some ? el('p', { class: 'note first' }, late ? 'The face-off. One chance, and every camera is on you.' : `More hype sells more tickets, and a full house pays you extra. You can do ${left === MMA.SELL_MOST ? 'three things' : left === 2 ? 'two more things' : 'one more thing'} before fight week.`) : null,
      can.length ? el('p', { class: 'who-talks' }, el('b', {}, `${you}: `), `${MMA.VOICES[v].name.toLowerCase()}. ${MMA.REACT[v]}`, mine ? el('span', {}, el('b', {}, 'You: '), `known as a ${{ talk: 'trash talker', kind: 'good sport', show: 'showman', cold: 'cold one' }[mine]}.`) : null) : null,
      done0.length ? el('ul', { class: 'sold' }, ...done0.map(([k, gain, say, did]) => el('li', {}, el('p', {}, el('b', {}, S[k].name), el('span', { class: 'plus' }, `+${gain} hype`)), el('p', {}, did || MMA.fill(S[k].did[0], name)), say ? el('p', { class: 'heard' }, el('b', {}, `${you}: `), say) : null))) : null,
      ...group('answer', `${you} went after you`, el('p', { class: 'heard' }, b.heard)), ...group('say', 'What you say'), ...group('show', 'For the cameras'), ...group('late', 'The face-off'), shut ? el('p', { class: 'note' }, shut) : null);
  }
  function onCard(o, b) {
    const x = C.myBout(W);
    return x ? el('button', { type: 'button', class: 'line-btn', 'data-k': 'card', onclick: () => openEvent(o, o.card.no) }, el('span', {}, el('b', {}, C.slot(o.card, x)), el('small', {}, `${o.card.list.length} fights on the card. ${b.week <= W.week ? 'Watch the others too.' : 'See who else is fighting.'}`)), icon('next'))
      : el('p', { class: 'note' }, 'The full card comes out about a month before.');
  }
  /* How long a fight is, and what is at stake. */
  const length = (o, long) => {
    const { rounds: r, extra } = C.rules(o, long), n = r.length - 1;
    return r[0] === r[n] ? `${r.length} rounds of ${MMA.fmt(r[0])}${extra ? ', and one more if the judges have it even' : ''}` : `a ${MMA.fmt(r[0])} round, then ${n === 1 ? 'one' : 'two'} of ${MMA.fmt(r[1])}`;
  };
  /* What else is unusual about fights there, as a sentence, or nothing. */
  const ways = o => { const r = C.rules(o), w = [r.rest > 60 && `${r.rest / 60}-minute breaks`, r.scoring === 'whole' && 'judged as one whole fight'].filter(Boolean); return w.length ? ` ${up(w.join(', '))}.` : ''; };
  const KIND = { title: 'Title shot', defense: 'Title defense', up: 'Step up', even: 'Even match', down: 'Should win' };      // offers from before there were matchmakers
  const mood = () => { const t = [C.mood(W), job()].filter(Boolean).join(' '); return t ? el('p', { class: 'warn' }, t) : null; };
  const job = () => (C.onTheLine(W, C.me(W)) ? 'Your job is on the line. Lose the next one and they may let you go.' : '');
  function offers() {
    const o = C.orgOf(W, C.me(W)), my = W.my;
    return block(my.offers.length > 1 ? 'They let you choose' : 'They want you to fight', mood(), el('div', { class: 'offers' }, ...my.offers.map(x => {
      const foe = W.people[x.foe], left = x.week - W.week, no = () => { C.refuse(W, x); done(); };
      return el('article', { class: 'offer' + (x.title ? ' gold' : '') }, el('p', { class: 'kind' }, KIND[x.kind] || x.kind), el('h3', {}, link(foe, tag(foe))), el('p', {}, [isNew(foe), C.record(foe), bg(foe), age(foe), C.cls(W) && C.sizeText(W, foe).toLowerCase()].filter(Boolean).join(', ')),
        el('p', {}, `At ${o.name} ${o.ev + (x.week > o.next ? 1 : 0)}. ${x.top && x.kind !== 'Title eliminator' ? `Contender fight, ${length(o, true)}` : up(length(o, x.title || x.top))}.${ways(o)}`), el('p', {}, el('b', {}, `Fight in ${weeks(left)}`), `, ${C.day(W, x.week)}`), x.why ? el('p', { class: 'why' }, x.why) : null, advice(x), el('p', { class: 'pay' }, el('b', {}, money(x.pay)), ', and the same again if you win'),
        el('div', { class: 'offer-do' }, btn('Turn it down', () => (!x.soft && x.why && my.offers.length < 2 && ((my.no || 0) > 1 || (o.champ === W.me && my.no)) ? ask(o.champ === W.me ? 'Give up your title?' : 'Lose your contract?', C.mood(W), 'Turn it down', no) : no()), 'plain', 'no' + x.foe), btn('Take the fight', () => { C.accept(W, x); done(true); }, 'plain strong', 'take' + x.foe)));
    })), el('p', { class: 'note' }, `They want an answer within ${weeks(Math.max(1, Math.min(...my.offers.map(x => x.until)) - W.week))}. ${my.offers.some(x => x.why && !x.soft) ? 'No answer counts as a no.' : 'They will not hold it against you if you say no.'}`));
  }
  /* ---------- contracts ---------- */
  const fightsOf = n => (n === 1 ? '1 fight' : `${n} fights`), pct = x => `${Math.round(x * 100)}%`, K = MMA.CLAUSES;
  const clauses = (c, good) => Object.keys(K).filter(k => c[k] && !!K[k].good === good);
  /* The terms in a few lines. */
  const summary = d => {
    const o = C.org(W, d.org), pay = money(C.show0(o, d.pay)), owed = C.owed(W, d), a = clauses(d.c, true), b = clauses(d.c, false);
    return el('dl', { class: 'facts terms' }, ...[['Length', fightsOf(d.n)], ['To show', `from ${pay}`], ['To win', 'the same again'], d.raise && ['After a win', `+${pct(d.raise)}`], d.sign && ['For signing', money(C.signing(W, d))], a.length && ['For you', a.map(k => K[k].name).join(', ')], b.length && ['For them', b.map(k => K[k].name).join(', ')], owed && ['To get out now', `−${money(owed)}`]].filter(Boolean).flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));
  };
  function signing(d) {
    const o = C.org(W, d.org), now = C.orgOf(W, C.me(W)), my = W.my, other = now && now !== o, owed = C.owed(W, d), why = [];
    const go = () => { const got = C.signWith(W, d); $('c-sheet').close(); view.org = null; done(true); if (got === 'matched') ask('They matched it', `${now.name} pays you the same as ${o.name} would have. That is their right, so you stay with them.`); };
    if (other && now.champ === W.me) why.push(`You leave the ${now.name} title behind.`);
    if (owed) why.push(`Getting out of your contract costs ${money(owed)}.`);
    if (other && C.overdue(W) && my.deal.c.match && o.tier <= now.tier) why.push(`${now.name} may match this offer, and then you stay with them.`);
    return why.length ? ask(`Sign with ${o.name}?`, why.join(' '), `Sign with ${o.name}`, go) : go();
  }
  const broke = d => (C.canSign(W, d) ? null : el('p', { class: 'warn' }, `You cannot pay the ${money(C.owed(W, d))} it takes to get out of your contract. Ask them to pay it, or wait.`));
  const signBtn = d => { const b = btn('Sign', () => signing(d), 'plain strong', 'sign' + d.org); b.disabled = !C.canSign(W, d); return b; };
  function deals() {
    const my = W.my, now = C.orgOf(W, C.me(W)), over = C.overdue(W), others = my.deals.filter(d => !now || d.org !== now.id).length, left = Math.min(...my.deals.map(d => d.until)) - W.week;
    return block(over ? 'Your contract is over' : now ? (others ? 'Someone else wants you' : 'They want to keep you') : my.last || my.left ? 'Who will have you' : 'Choose where to start', el('div', { class: 'offers' }, ...my.deals.map((d, i) => {
      const o = C.org(W, d.org), champ = W.people[o.champ], r = C.rules(o), own = now === o;
      return el('article', { class: 'offer' }, el('p', { class: 'kind' }, d.kind === 'early' ? `New contract, on top of the fight you have left` : d.kind === 'renew' ? 'New contract where you are' : `Tier ${o.tier}, ${T[o.tier].name.toLowerCase()}`), el('h3', {}, el('button', { type: 'button', class: 'name-link', onclick: () => club(o), 'data-k': 'o' + o.id }, o.name)),
        ...(own ? [el('p', {}, d.kind === 'early' ? 'Sign now and you are safe. Fight out your contract first, and a win makes you worth more, but a loss makes you worth less.' : 'You keep your place in the ranking.')] : [el('p', {}, `${o.city}. ${up(length(o))}. In the ${r.venue}.${ways(o)}${o.rules.soccerKicks ? ' Soccer kicks allowed.' : ''}`), el('p', {}, champ ? `Champion ${champ.n}.` : 'No champion.'), el('p', {}, el('b', {}, 'Signs: '), `${C.taste(W, o).name.toLowerCase()}. ${C.taste(W, o).blurb}`), el('p', {}, el('b', {}, 'Matchmaker: '), `${C.booker(W, o).name.toLowerCase()}. ${C.booker(W, o).blurb}`), C.pitch(W, o, C.me(W)) ? el('p', { class: 'why' }, C.pitch(W, o, C.me(W))) : null, quote(C.fit(W, o, i))]),
        summary(d), broke(d), el('div', { class: 'offer-do' }, btn(d.agreed ? 'Read it again' : d.tries ? 'Negotiate' : 'Their last offer', () => talks(d), 'plain', 'talk' + o.id), signBtn(d)));
    })), left < 500 ? el('p', { class: 'note' }, `They want an answer within ${weeks(Math.max(1, left))}.${over ? ' If you sign nowhere, you are a free agent.' : ''}`) : null);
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
      box.replaceChildren(el('p', { class: 'dealer' }, el('b', {}, o.name), ` ${S.name}. ${S.blurb}`), el('p', { class: 'heard' }, el('b', {}, 'They say: '), d.say),
        L.up.length || L.down.length ? el('p', { class: 'whys' }, [L.up.length && `For you: ${list2(L.up)}.`, L.down.length && `Against you: ${list2(L.down)}.`].filter(Boolean).join(' ')) : '',
        row('n', 'Fights', String(want.n), String(d.n)), row('pay', 'To show', cash(want, 'pay'), cash(d, 'pay')), row('sign', 'For signing', cash(want, 'sign'), cash(d, 'sign')), row('raise', 'More after a win', pct(want.raise), pct(d.raise)),
        el('p', { class: 'note' }, 'A win pays the show money again. Your rank and your name add to it.'),
        ...group(true, 'Clauses for you'), ...group(false, 'Clauses for them'), broke(d) || '',
        el('div', { class: 'talk-foot' }, open && !same ? quote(C.hint(W, d, want)) : el('p', { class: 'note' }, open ? `Change what you want to change. They will listen ${d.tries === 1 ? 'one more time' : d.tries === 2 ? 'twice more' : 'three times'}.` : d.agreed ? 'You have a deal. Only your name is missing.' : 'They will not change it again.'),
          el('div', { class: 'offer-do' }, same ? btn('Think about it', () => $('c-sheet').close()) : btn('Undo changes', () => { reset(); draw(); }), same ? signBtn(d) : btn('Ask for this', put, 'plain strong', 'put'))));
      if (hold) { const b = box.querySelector(`[data-k="${hold}"]:not(:disabled)`); if (b) b.focus({ preventScroll: true }); }
    }
    draw(); sheet('Contract talks', [box]); $('c-sheet').addEventListener('close', () => render(false), { once: true });
  }
  /* The contract you have. */
  function contract() {
    const d = W.my.deal, o = C.orgOf(W, C.me(W)); if (!d || !o) return null;
    const open = () => sheet('Your contract', [el('p', { class: 'dealer' }, el('b', {}, o.name)), facts([['Fights left', d.left > 0 ? `${d.left} of ${d.n}` : 'None'], ['To show', `from ${money(C.show0(o, W.my.pay || 1))}`], ['To win', 'the same again'], ['After a win', d.raise ? `+${pct(d.raise)}` : 'No raise'], ['Since', C.date(W, d.from)]]),
      ...[[true, 'Clauses for you'], [false, 'Clauses for them']].flatMap(([good, title]) => { const a = clauses(d.c, good); return a.length ? [el('h3', {}, title), el('ul', { class: 'clauses' }, ...a.map(k => el('li', {}, el('b', {}, K[k].name), el('small', {}, K[k].blurb))))] : []; }),
      el('p', { class: 'note' }, d.left <= 0 ? 'You have fought out this contract.' : `They can let you go after bad results. Leaving early costs ${money(Math.round(C.show0(o, W.my.pay || 1) * d.left * MMA.DEALS.quit / 50) * 50)}${d.c.out ? ', but a higher tier may sign you for free' : ''}.`)]);
    return block('Contract', el('button', { type: 'button', class: 'line-btn first', 'data-k': 'deal', onclick: open }, el('span', {}, el('b', {}, d.left > 0 ? `${d.left} of ${fightsOf(d.n)} left` : 'No fights left'), el('small', {}, `${o.name}. From ${money(C.show0(o, W.my.pay || 1))} to show, and the same again to win.`)), icon('next')));
  }
  /* A fight that fell through on the scale. */
  function calledOff() {
    const x = W.my.off; if (!x || W.my.fight || W.week - x.week > 1) return null;
    const foe = W.people[x.foe];
    if (x.what) {
      const sub = x.sub != null && W.people[x.sub], left = x.until - W.week;
      return block('Out hurt', el('p', {}, x.by === 'doc' ? 'The doctors will not clear you, so you will not fight ' : 'You pulled out of the fight with ', link(foe), `. ${x.what.replace(/^./, c => c.toUpperCase())}${left > 0 ? `, ${weeks(left)} to heal` : ''}. `, ...(sub ? [link(sub), ' takes your place.'] : [x.early ? `There is time enough to find ${C.last(foe.n)} somebody else.` : 'They found nobody else, so the fight is off.'])),
        el('p', { class: 'heard' }, el('b', {}, `${C.last(foe.n)}: `), x.say), el('p', { class: 'note' }, `It does not count as a fight in your contract, and nobody blames you.${x.belt && C.org(W, x.org).champ === W.me ? ' You keep the title.' : ''} They call again when you are healed.`));
    }
    return block('No fight', el('p', {}, x.by === 'foe' ? `You missed weight by ${C.kg(x.miss)}, and ` : 'You will not fight ', link(foe), x.by === 'foe' ? ' will not fight you. You get no money, and the matchmaker will remember it.' : `, who missed weight by ${C.kg(x.miss)}. Making weight still paid you ${money(x.pay)}.`), x.say ? el('p', { class: 'heard' }, el('b', {}, `${C.last(foe.n)}: `), x.say) : null, el('p', { class: 'note' }, 'It does not count as a fight in your contract.'));
  }
  /* They missed weight, and it is up to you. */
  const decide = b => { const foe = W.people[b.foe], then = fn => () => { fn(W); const box = $('c-sheet'); if (box.open) box.close(); else done(true); };
    return el('div', { class: 'decide' }, el('p', {}, el('b', {}, 'It is up to you.'), ` ${C.last(foe.n)} came in ${C.kg(b.wt.foe.over)} too heavy. Half of their purse is ${money(b.wt.half)}.`), el('div', { class: 'offer-do' }, btn('Call it off', then(C.sendHome), 'plain', 'callOff'), btn(`Fight for ${money(b.wt.half)} more`, then(C.takeHalf), 'plain strong', 'takeHalf')), el('p', { class: 'note' }, `Call it off and you still get ${money(C.goHome(W))} for making weight. Nobody will blame you.`)); };
  /* Why the ranking moved as far as it did. */
  const list = a => a.join(', ').replace(/, ([^,]*)$/, ' and $1'), list2 = a => list(a.slice(0, 4));
  const climbed = w => (w && (w.up.length || w.down.length) ? el('p', { class: 'note' }, [w.up.length && `What moved you up: ${list(w.up)}.`, w.down.length && `What held you back: ${list(w.down)}.`].filter(Boolean).join(' ')) : null);
  function aftermath(L) {
    const foe = W.people[L.foe], how = L.how === 'KO' ? `by ${/stoppage/.test(L.detail) ? L.detail : 'knockout'} in round ${L.round}` : L.how === 'SUB' ? `by ${L.detail} in round ${L.round}` : L.how === 'DEC' ? 'on the scorecards' : '';
    const moved = L.cut || L.to == null ? null : L.to === 0 ? 'Champion' : L.from == null ? `New at ${ordinal(L.to)}` : L.from === L.to ? `Still ${ordinal(L.to)}` : `${ordinal(L.from)} to ${ordinal(L.to)}`;
    return el('section', { class: 'block after ' + (L.won ? 'up' : L.lost ? 'down' : '') }, el('h2', {}, L.newChamp ? 'You are the champion' : L.lostBelt ? 'You lost the title' : L.won ? (L.title ? 'You keep the title' : 'You won') : L.lost ? 'You lost' : 'A draw'),
      el('p', {}, L.won ? 'Against ' : L.lost ? 'To ' : 'With ', link(foe, L.tag), ` ${how}`.trimEnd() + '.'), L.word ? el('p', { class: 'last-word' }, L.word) : null, facts([['Paid', money(L.pay)], L.wt && L.wt.fine && ['Missed weight', `−${money(L.wt.fine)}`], L.wt && L.wt.bonus && ['They missed weight', `+${money(L.wt.bonus)}`], L.fin && ['Finish bonus', money(L.fin)], L.extra && ['From ticket sales', money(L.extra)], L.gate && ['Crowd', seats(L.gate[1], L.gate[2], true)], L.buzz && ['Your name', L.buzz > 1.5 ? 'Much bigger now' : L.buzz > 0 ? 'A little bigger' : L.buzz > -1.5 ? 'A little smaller' : 'Much smaller now'], moved && ['Ranking', moved], ['Longevity', `−${L.cost}%`], L.hurt.length && ['Injuries', L.hurt.map(h => `${h.name} (${weeks(h.until - L.week)})`).join(', ')], L.cut && ['Contract', `${C.org(W, L.org).name} let you go${typeof L.cut === 'string' ? ` after ${L.cut}` : ''}`], L.over && ['Contract', `Over, and ${C.org(W, L.org).name} has no new one for you`], L.held && ['Contract', 'Three more fights, because you won the title']]), climbed(L.why));
  }
  function training(p) {
    const my = W.my, s = C.stats(p), lim = limits(p), set = (k, v) => { my[k] = v; done(); }, hurt = C.hurtNow(W), g = MMA.GYMS[my.gym], got = C.gains(W), by = i => (got && i >= 0 ? got.by[i] : 0), time = got && (got.weeks === 1 ? 'the last week' : `the last ${got.weeks} weeks`);
    return block('Training', hurt.length ? el('p', { class: 'warn' }, `Hurt: ${hurt.map(h => `${h.name.replace(/^./, c => c.toLowerCase())}, ${weeks(h.until - W.week)}`).join('; ')}. You learn about half as fast.`) : null,
      el('div', { class: 'focus', role: 'group', 'aria-label': 'What to work on' }, ...[[-1, 'Everything', ''], ...MMA.STATS.map((x, i) => [i, x.label, `${s[x.key]}`])].map(([i, name, v]) => el('button', { type: 'button', 'aria-pressed': String(my.focus === i), 'data-k': 'f' + i, 'aria-label': i < 0 ? 'Work on everything' : `Work on ${name}, now ${v}, ${sure(p) ? `limit ${lim[C.KEYS[i]]}` : 'limit not known yet'}${by(i) ? `, ${by(i) > 0 ? 'up' : 'down'} ${Math.abs(by(i)).toFixed(1)} in ${time}` : ''}`, onclick: () => set('focus', i) }, el('span', {}, name), v ? el('b', {}, v) : null, by(i) ? el('small', { class: by(i) > 0 ? 'up' : 'down' }, `${by(i) > 0 ? '▲' : '▼'}${Math.abs(by(i)).toFixed(1)}`) : null))),
      got ? el('p', { class: 'note gains' }, got.by.some(x => x) ? `Arrows show what changed in ${time}.` : `Nothing changed in ${time}.`) : null,
      el('div', { class: 'seg', role: 'group', 'aria-label': 'How hard' }, ...Object.entries(MMA.TRAINING).map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(my.level === k), 'data-k': k, onclick: () => set('level', k) }, t.name))),
      el('p', { class: 'note' }, { light: 'Slow progress, but easy on the body.', normal: 'Steady progress at a normal cost.', hard: 'Learns fastest. More injuries, and it uses up your longevity.' }[my.level]),
      el('button', { type: 'button', class: 'line-btn', onclick: gyms, 'data-k': 'gym' }, el('span', {}, el('b', {}, g.name), el('small', {}, `${g.fee ? `${money(g.fee)} a week` : 'Free'}. You have ${money(my.cash)}.`)), icon('next')));
  }
  /* ---------- weight ---------- */
  const WORN = [[.06, 'You will hardly feel it on fight night.'], [.145, 'It will cost you a little on fight night.'], [.33, 'You will be a bit flat on fight night.'], [.65, 'You will be drained on fight night.'], [1, 'You will be badly drained on fight night.'], [99, 'There will be little left of you on fight night.']], worn = d => WORN.find(x => d < x[0])[1];
  function weight() {
    const my = W.my, c = C.cls(W); if (!c || !my.body) return null;
    const b = my.fight, lb = my.body.lean + my.body.fat, lim = C.limit(W, b && b.title), set = (k, v) => { my[k] = v; done(); }, on = b && !b.wt ? C.forecast(W, b.week, b.title) : null, food = MMA.FOOD[my.food];
    const lo = Math.min(lb, lim, on ? on.lb : lb) * .97, hi = Math.max(lb, lim, on ? on.lb : lb) * 1.03, at = n => `left:${(100 * (n - lo) / (hi - lo)).toFixed(1)}%`, left = b ? b.week - W.week : 0;
    const now = C.eating(W, my.body, my.eat, b && !b.wt ? left : null, b && b.title), mark = (cls, n, text) => el('i', { class: cls, style: at(n) }, text ? el('span', {}, text) : null);
    return block('Weight and food', el('p', { class: 'lbs' }, el('b', {}, C.kg(lb)), ` ${Math.round(C.fatness(my.body) * 100)}% fat. ${C.sizeText(W, C.me(W))}.`),
      el('div', { class: 'scale', role: 'img', 'aria-label': `You weigh ${C.kg(lb)}, the limit is ${C.kg(lim)}${on ? `, and you would weigh ${C.kg(on.lb)} in fight week` : ''}` }, mark('lim', lim, `Limit ${C.kg(lim)}`), on && left > 0 && Math.abs(on.lb - lb) > .4 ? mark('then', on.lb) : null, mark('now', lb)),
      el('p', { class: on && on.pct > .08 ? 'warn' : 'cut' }, b && b.wt ? 'You have been on the scale. Eat and drink, and get ready.' : !b ? (lb > lim ? `${C.less(lb, lim)} over the limit. That is fine without a fight.` : 'Under the limit already.') : on.over ? `${left > 0 ? `About ${C.kg(on.lb)} in fight week. ` : ''}${C.less(on.lb, lim)} to sweat off: ${C.cutText(on.pct)}.` : 'No weight cut needed.'),
      el('div', { class: 'focus eats', role: 'group', 'aria-label': 'How to eat' }, ...Object.entries(MMA.EATING).map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(my.eat === k), 'data-k': 'e' + k, onclick: () => set('eat', k) }, el('span', {}, t.name)))),
      el('p', { class: 'note' }, `${MMA.EATING[my.eat].blurb}${my.eat === 'auto' ? ` This week: ${MMA.EATING[now].name.toLowerCase()}.` : ''}`),
      el('button', { type: 'button', class: 'line-btn', onclick: foods, 'data-k': 'food' }, el('span', {}, el('b', {}, food.name), el('small', {}, `${food.fee ? `${money(food.fee)} a week` : 'Free'}. ${food.blurb.replace(/^Free, and it/, 'It')}`)), icon('next')));
  }
  function foods() {
    const dear = (f, i) => f.fee * 8 > W.my.cash && i > W.my.food;
    sheet('Food', [el('p', { class: 'note' }, `You have ${money(W.my.cash)}. Better food protects your muscle on a diet and makes weight cuts easier.`), el('div', { class: 'presets' }, ...MMA.FOOD.map((f, i) => el('label', {}, el('input', { type: 'radio', name: 'food', checked: W.my.food === i, disabled: dear(f, i), onchange: () => { W.my.food = i; done(); } }), el('b', {}, f.name), el('small', {}, `${f.fee ? money(f.fee) + ' a week' : 'Free'}${dear(f, i) ? ', too expensive' : ''}. ${f.blurb.replace(/^Free, and it/, 'It')}`))))]);
  }
  /* The weigh-in. What you do in the last days is up to you. */
  function scale() {
    const b = W.my.fight, q = C.cuts(W), x = C.myBout(W), o = C.org(W, b.org), hall = C.gate && x ? C.gate(W, o).hall : o.city, go = k => { C.weighIn(W, k); save(); reveal(b, q.limit, hall); };                    // kept first, so closing the page changes nothing
    sheet('Weigh-in', [el('p', {}, `You weigh ${C.kg(q.lb)}. The limit is ${C.kg(q.limit)}${b.title ? ' for a title fight' : q.limit > C.cls(W).limit ? ', with the extra half a kilo everybody gets when no title is on the line' : ''}.`),
      ...(q.list.length ? [el('p', { class: q.pct > .08 ? 'warn' : '' }, `${C.less(q.lb, q.limit)} has to go. That is ${C.cutText(q.pct)}.`), ...q.list.map(x => { const n = Math.round(x.odds * 100); return el('button', { type: 'button', class: 'line-btn cut-btn', 'data-k': 'cut' + x.k, onclick: () => go(x.k) }, el('span', {}, el('b', {}, MMA.CUTS[x.k].name), el('small', {}, `${MMA.CUTS[x.k].blurb} ${worn(x.drain)}`)), el('span', { class: `odds ${n >= 75 ? 'good' : n >= 40 ? '' : 'poor'}` }, el('b', {}, `${n}%`), el('small', {}, 'to make it'))); }),
        el('p', { class: 'note' }, `If you miss, ${C.last(W.people[b.foe].n)} can take half of your purse or call the fight off${b.title ? ', and you cannot win the title' : ''}. The matchmaker will remember it too.`)] : [el('p', {}, 'Nothing to cut.'), btn('Step on the scale', () => go('none'), 'plain strong')])]);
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
      ...judged(b), w.took != null ? el('p', {}, `${w.took === W.me ? 'You lost' : `${foe.n} lost`} the title on the scale.`) : null, w.off ? el('p', {}, 'The title is not on the line any more.') : b.no != null ? el('p', {}, `${b.no === W.me ? 'You' : foe.n} cannot win the title tonight.`) : null, w.gone ? null : el('p', { class: 'note' }, `In the cage it will be about ${C.about(w.night)} against ${C.about(w.foe.night)}.`));
  }
  /* Careers from before there were weight classes pick one, once. */
  function choose() {
    const d = { cls: 3, build: 0 };
    $('c-body').replaceChildren(band(C.me(W)), el('div', { class: 'c-page' }, block('Your sport has weight classes now', el('p', {}, 'Pick the class this world fights in, and how big you are for it. Everything you have done so far stays as it is.')), ...classes(d, () => {})));
    $('c-foot').replaceChildren(el('button', { type: 'button', class: 'cta', 'data-k': 'go', onclick: () => { C.pickClass(W, d.cls, d.build); done(true); } }, 'Continue career'));
    $('c-title').textContent = 'Weight class';
  }

  function gyms() {
    sheet('Gyms', [el('p', { class: 'note' }, `You have ${money(W.my.cash)}. Better gyms teach faster. If you run out of money, you move down.`), el('div', { class: 'presets' }, ...MMA.GYMS.map((g, i) => el('label', {}, el('input', { type: 'radio', name: 'gym', checked: W.my.gym === i, disabled: g.fee * 8 > W.my.cash && i > W.my.gym, onchange: () => { W.my.gym = i; done(); } }), el('b', {}, g.name), el('small', {}, `${g.fee ? money(g.fee) + ' a week' : 'Free'}${g.fee * 8 > W.my.cash && i > W.my.gym ? ', too expensive' : ''}`))))]);
  }
  const news = list => el('ul', { class: 'news' }, ...list.map(x => el('li', { class: x.big >= 7 ? 'big' : '' }, el('time', {}, C.date(W, x.w)), el('p', {}, x.text))));
  const mine = x => x.big >= 7 || (W.me != null && x.org === C.me(W).org && x.org != null);

  function homePane(p) {
    const my = W.my, L = my.last && W.week - my.last.week < 2 && (p.org == null || p.org === my.last.org) ? my.last : null, o = C.orgOf(W, p), wait = Math.max(p.out, C.healedBy(W)) - W.week;
    if (p.ret) return [el('div', { class: 'col' }, tonight(), retired(p))];
    const main = [L ? aftermath(L) : null, calledOff(), tonight(), my.fight ? fightCard(my.fight) : null, my.fight ? promote(my.fight) : null, !my.fight && my.deals.length ? deals() : null, o && !my.fight && my.offers.length ? offers() : null,
      o && !my.fight && !my.offers.length && !C.overdue(W) ? block(wait > 0 ? 'Resting' : 'Waiting for a fight', mood(), el('p', {}, wait > 0 ? `Cleared to fight again in ${weeks(wait)}. Offers come in before then.` : 'The matchmaker will call when there is a fight that makes sense for them.')) : null];
    return [el('div', { class: 'col' }, ...main.filter(Boolean)), el('div', { class: 'col' }, contract(), training(p), weight(), block('News', news(W.news.filter(mine).slice(0, 6))))];
  }
  function retired(p) {
    const big = C.log(W, p.id).filter(f => f.res === 'W').sort((a, b) => b.org.tier * (b.title ? 2 : 1) - a.org.tier * (a.title ? 2 : 1))[0];
    return el('div', { class: 'col' }, el('section', { class: 'block after' }, el('h2', {}, C.verdict(W, p)), el('p', {}, W.my.done ? W.my.done.why : ''), facts([['Record', C.record(p)], ['Finishes', `${p.ko} by KO, ${p.sb} by SUB`], ['Titles', titleCount(p) || 'None'], ['Highest level', T[p.top].name], ['Best overall', String(ovr({ pk: p.pk }))], ['Earned', money(W.my.earned)], big && ['Biggest win', `${big.foe.n}, ${C.year(W, big.week)}`], ['All-time', `#${C.greats(W).indexOf(p) + 1} in history`]])), p.tt ? block('Titles', belts(p)) : '',
      block('What next', el('div', { class: 'offers' }, btn('New fighter in this world', () => { W.me = null; W.my = null; fresh(); save(); render(); }, 'plain strong'), btn('Start a whole new world', () => ask('Leave this world behind?', 'This world, its history and your career in it will be gone for good.', 'Make a new world', wipe)))), chart(p));
  }
  function wipe() { W = null; saves++; MMA.Store.del(KEY); fresh(); render(); }

  /* ---------- rankings ---------- */
  const dots = form => el('span', { class: 'form', role: 'img', 'aria-label': form.length ? `Last ${form.length === 1 ? 'fight' : `${form.length} fights`}, newest last: ${form.map(x => ({ W: 'won', L: 'lost', D: 'draw' }[x])).join(', ')}` : 'No fights yet' }, ...form.map(x => el('i', { class: x })));
  /* Under the rank: places won or lost since before the last show, or that somebody is new. */
  const moved = m => (!m ? null : m.from != null ? el('small', { class: 'mv' }, 'New') : m.by ? el('small', { class: `mv ${m.by > 0 ? 'up' : 'down'}`, role: 'img', 'aria-label': `${m.by > 0 ? 'up' : 'down'} ${Math.abs(m.by)}` }, `${m.by > 0 ? '▲' : '▼'}${Math.abs(m.by)}`) : null);
  const CAME = { up: 'Promoted from tier ', down: 'Demoted from tier ', same: 'Moved within tier ', back: 'Back here again', first: 'First contract', '': 'Just signed' };
  const came = m => (m && m.from != null ? el('small', { class: 'came ' + m.from }, CAME[m.from] + (/^(up|down|same)$/.test(m.from) ? m.tier : '')) : null);
  function table(list, at = i => i + 1, side = null, form = null, moves = {}) {
    return el('ol', { class: 'table' + (form ? ' with-form' : '') }, ...list.map((p, i) => el('li', {}, el('button', { type: 'button', class: 'tr' + (p.id === W.me ? ' me' : ''), 'data-k': 't' + p.id, onclick: () => profile(p) }, el('span', { class: 'at' }, at(i, p), moved(moves[p.id])), el('span', { class: 'nm' }, el('b', {}, p.n), el('small', {}, `${bg(p)}, ${age(p, p.ret || W.week)}`), came(moves[p.id])), form ? dots(form[p.id]) : null, el('span', { class: 'rec' }, C.record(p)), side ? el('span', { class: 'ov' }, side(p)) : null))));
  }
  function ranksPane(p) {
    const own = C.orgOf(W, p), at = view.org === 'top' ? 'top' : C.org(W, view.org) && W.orgs.find(o => o.id === view.org) || own || W.orgs.find(o => o.tier === 6);
    const pick = el('select', { class: 'pick wide', 'aria-label': 'Ranking', 'data-k': 'pick', onchange: e => { view.org = e.target.value === 'top' ? 'top' : +e.target.value; render(true); } }, el('option', { value: 'top', selected: at === 'top' }, 'Top 50 in the world'),
      ...[6, 5, 4, 3, 2, 1].map(t => el('optgroup', { label: `Tier ${t}: ${T[t].name}` }, ...W.orgs.filter(o => o.tier === t).map(o => el('option', { value: o.id, selected: at === o }, o.name + (o === own ? ' (yours)' : ''))))));
    if (at === 'top') { const best = C.world(W).slice(0, 50); return [el('div', { class: 'col one' }, pick, table(best, undefined, undefined, C.form(W, best)))]; }
    const order = C.ranking(W, at), champ = at.champ != null;
    return [el('div', { class: 'col one' }, pick, el('button', { type: 'button', class: 'line-btn', onclick: () => club(at), 'data-k': 'club' }, el('span', {}, el('b', {}, `Tier ${at.tier}, ${T[at.tier].name.toLowerCase()}`), el('small', {}, `${at.city}, since ${C.year(W, at.from)}. Past champions and rules.`)), icon('next')),
      at.seen ? el('p', { class: 'note' }, `Arrows show the places won or lost since before ${titleOf(at, at.seen.no)}. NR means not ranked: they have not fought here yet.`) : null, table(order, (i, p) => (champ && !i ? 'C' : p.of ? i + (champ ? 0 : 1) : 'NR'), undefined, C.form(W, order), C.moves(W, at)))];
  }
  function club(o) {
    const r = C.rules(o), t = C.rules(o, true), champ = W.people[o.champ], past = o.reigns.slice().reverse(), open = !!o.m, line = open ? C.view(W, o).line : [];
    sheet(o.name, [open && o.card ? el('button', { type: 'button', class: 'line-btn', onclick: () => openEvent(o, o.card.no) }, el('span', {}, el('b', {}, titleOf(o, o.card.no)), el('small', {}, `${C.day(W, o.card.week)}, ${o.card.list.length} fights`)), icon('next')) : null, facts([['Level', `Tier ${o.tier}, ${T[o.tier].name.toLowerCase()}`], ['Home', `${o.city}, ${o.nation}`], ['Founded', String(C.year(W, o.from))], ['Held in', `A ${r.venue}`], C.cls(W) && ['Weight class', `${C.cls(W).name}, ${C.kg(C.cls(W).limit)}`], open && ['Halls', C.halls(o).map(h => `${h[2].replace(o.city + ' ', '')} (${many(h[3])})`).join(', ')], ['Fights', up(length(o))], ['Title and contender fights', r.rounds.join() === t.rounds.join() ? 'The same' : up(length(o, true))], ['Between rounds', r.rest === 60 ? '1 minute' : `${r.rest / 60} minutes`], ['Judging', r.scoring === 'whole' ? 'The whole fight at once, no draws' : 'Round by round'], open && ['Signs', `${C.taste(W, o).name}. ${C.taste(W, o).blurb}`], open && ['Matchmaking', `${C.booker(W, o).name}. ${C.booker(W, o).blurb}`], line.length && [champ ? 'Next title shot' : 'Title contenders', champ ? line[0].n : line.slice(0, 2).map(p => p.n).join(' and ')], ['On the ground', [o.rules.groundElbows && 'elbows', o.rules.groundKnees && 'knees', o.rules.soccerKicks && 'soccer kicks'].filter(Boolean).join(', ') || 'punches only']]),
      el('h3', {}, 'Champions'), el('ul', { class: 'reigns' }, ...(champ ? [el('li', { class: 'now' }, el('span', {}, link(champ)), el('small', {}, `Since ${C.date(W, o.since)}, ${o.df} defense${o.df === 1 ? '' : 's'}`))] : [el('li', {}, 'The title is vacant')]), ...past.map(([id, a, b, d]) => el('li', {}, el('span', {}, link(W.people[id])), el('small', {}, `${C.year(W, a)}–${C.year(W, b)}, ${d} defense${d === 1 ? '' : 's'}`))))]);
  }

  /* ---------- events ---------- */
  const titleOf = (o, no) => `${o.name} ${no}`, open = o => o.card && o.card.week <= W.week && o.card.list.some(x => !x.done);
  function openEvent(o, no) { for (const d of ['c-sheet', 'c-ask']) if ($(d).open) $(d).close(); tab = 'events'; mode = 'hub'; view.event = [o.id, no]; render(true); }
  /* Shows that are on right now, for the front page. */
  function tonight() {
    const on = C.tonight(W).filter(o => open(o) && !(W.my.fight && W.my.fight.org === o.id));
    return on.length ? block('On tonight', el('div', { class: 'shows' }, ...on.map(o => show(o, o.card.no, o.card.week, o.card.list)))) : null;
  }
  function show(o, no, week, list) {
    const past = (o.past || []).find(p => p[0] === no), x = list[0], a = W.people[x.a || x[0]], b = W.people[x.b || x[1]], left = week - W.week, mine = W.my.fight && C.myBout(W) && W.my.fight.org === o.id && week === W.my.fight.week, over = !o.card || o.card.no !== no, belt = over ? (C.resultOf(W, o, week, x[0], x[1]) || [])[7] : x.title;
    return el('button', { type: 'button', class: 'show' + (mine || left === 0 && !over ? ' now' : ''), 'data-k': `e${o.id}.${no}`, onclick: () => openEvent(o, no) },
      el('time', {}, el('b', {}, C.day(W, week).split(' ')[0]), C.day(W, week).split(' ')[1]),
      el('span', {}, el('b', {}, titleOf(o, no)), el('small', {}, ...(a && b ? [over ? null : rk(a), `${a.n} vs `, over ? null : rk(b), `${b.n}${belt ? ', for the title' : !over && x.top ? ', contender fight' : ''}`].filter(Boolean) : [])), el('small', {}, [`Tier ${o.tier}`, `${list.length} fights`, over ? '' : `hype ${C.eventHype(W, o)}`, over ? (past && past[3] && past[3][3] >= past[3][2] * .985 ? 'sold out' : '') : left <= 0 ? 'tonight' : `in ${weeks(left)}`, mine ? 'you are fighting' : !over && o.card.stop && left > 0 ? 'you will be there' : ''].filter(Boolean).join(', '))), icon('next'));
  }
  function eventsPane(p) {
    const at = view.event && C.org(W, view.event[0]), own = C.orgOf(W, p);
    if (at) { const page = eventPage(at, view.event[1]); if (page) return page; }
    view.event = null;
    const past = view.shows === 'past', seg = el('div', { class: 'seg', role: 'group', 'aria-label': 'Events' }, ...[['', 'Coming up'], ['past', 'Results']].map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(past === !!k), 'data-k': 's' + k, onclick: () => { view.shows = k; render(true); } }, t)));
    const list = past ? W.orgs.flatMap(o => o.past.map(x => [o, x[0], x[1], x[2]])).filter(x => x[3].length).sort((a, b) => b[2] - a[2] || b[0].tier - a[0].tier) : W.orgs.filter(o => o.card && o.card.list.length).map(o => [o, o.card.no, o.card.week, o.card.list]).sort((a, b) => a[2] - b[2] || b[0].tier - a[0].tier);
    const mine = list.filter(x => x[0] === own), rest = list.filter(x => x[0] !== own).slice(0, 40), rows = l => el('div', { class: 'shows' }, ...l.map(x => show(...x)));
    return [el('div', { class: 'col one' }, seg,
      own ? block(own.name, mine.length ? rows(mine) : el('p', { class: 'note' }, past ? 'No shows on record yet.' : `The next show is ${titleOf(own, own.ev)}, in ${weeks(own.next - W.week)}. The card comes out about a month before.`)) : null,
      rest.length ? block(own ? 'Everywhere else' : 'All organizations', rows(rest)) : el('p', { class: 'note' }, past ? 'Results show up here after the first shows.' : 'No cards are out yet. Train for a few weeks and look again.'))];
  }
  /* One show, from the main event down. */
  function eventPage(o, no) {
    const live = o.card && o.card.no === no ? o.card : null, old = live ? null : (o.past || []).find(x => x[0] === no);
    if (!live && !old) return null;
    const week = live ? live.week : old[1], list = live ? live.list : old[2].map(([a, b, miss]) => ({ a, b, miss, done: 1 })), left = week - W.week, on = live && left <= 0, rest = list.filter(x => !x.done), card = live || { list };
    const fights = list.map(x => ({ x, a: W.people[x.a], b: W.people[x.b], r: x.done ? C.resultOf(W, o, week, x.a, x.b) : null, slot: C.slot(card, x), mine: live && C.isMine(W, x) && !x.done })).filter(f => f.a && f.b && (!f.x.done || f.r)), main = fights[0];
    if (!main) return null;
    const how = r => ({ K: 'KO', S: 'SUB', D: 'DEC', X: 'DRAW' }[r[4][0]]), end = r => (r[4].length > 1 ? `${W.ends[+r[4].slice(1)] || 'knockout'}, round ${r[5]}, ${MMA.fmt(r[8])}` : r[4] === 'X' ? 'a draw' : 'decision');
    const here = p => live && p.org === o.id, info = p => (live ? [here(p) ? isNew(p) : '', C.record(p)].filter(Boolean).join(', ') : bg(p)), side = (f, p, i) => el('div', { class: `who ${i ? 'blue' : 'red'}${f.r && f.r[3] !== i ? ' lost' : ''}` }, el('b', {}, link(p, here(p) ? tag(p) : '')), el('small', {}, p.x ? '' : info(p)));
    const had = old && old[3], g = live ? C.gate(W, o) : null, top = live && !main.x.done ? C.hype(W, o, main.x) : null, hot = f => { if (!live || f.x.done || f === main) return ''; const h = C.hype(W, o, f.x); return h.why.find(w => !/^The (title|winner)/.test(w)) || ''; };
    const row = f => el('li', { class: 'bout' + (f.mine ? ' mine' : '') }, side(f, f.a, 0), el('span', { class: 'mid' }, f.r ? how(f.r) : 'vs'), side(f, f.b, 1),
      heavy(f) ? el('p', { class: 'under missed' }, el('span', {}, `${heavy(f)}.`)) : null, f.r || /event/.test(f.slot) || on || (f.slot !== 'Undercard' && hot(f)) || f.x.top || (f.x.title && !f.r) ? el('p', { class: 'under' }, el('span', {}, [/event/.test(f.slot) ? f.slot : '', f.x.title || (f.r && f.r[7]) ? 'for the title' : f.x.top ? 'contender fight' : '', f.r ? end(f.r) : '', f.slot !== 'Undercard' && hot(f).replace(/^(The|They|There|Everybody|Two)/, c => c.toLowerCase())].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase())), on && !f.x.done ? btn(f.mine ? 'Your fight' : 'Watch', () => watch(o, f.x), 'plain' + (f.mine ? ' strong' : ''), `b${f.x.a}`) : null) : null);
    const heavy = f => (f.x.miss || []).map((n, i) => (n ? `${(i ? f.b : f.a).n} missed weight by ${C.kg(n)}` : '')).filter(Boolean).join(', ');
    const half = (p, i) => el('div', { class: `half ${i ? 'blue' : 'red'}` }, MMA.bigName('p', p.n, here(p) ? tag(p) : ''), el('p', {}, p.x ? '' : bg(p)), live && !p.x ? el('p', {}, info(p)) : null), low = fights.filter(f => f.slot === 'Undercard'), next = on && C.nextBout(live);
    const state = on ? (rest.length ? `Tonight. ${rest.length === list.length ? `${list.length} fights` : `${rest.length} of ${list.length} fights to go`}.` : 'Tonight. All fights are done.') : live ? `In ${weeks(left)}. ${list.length} fights.` : `${list.length} fights.`;
    return [el('div', { class: 'col' }, el('button', { type: 'button', class: 'plain back-btn', 'data-k': 'all', onclick: () => { view.event = null; render(true); } }, icon('back'), 'All events'),
      el('section', { class: 'bill' }, el('div', { class: 'bill-sides' }, half(main.a, 0), half(main.b, 1), el('span', { class: 'vs', 'aria-hidden': 'true' }, 'VS')),
        el('div', { class: 'bill-foot' }, el('div', {}, el('b', {}, titleOf(o, no)), el('p', {}, `${C.day(W, week)}, ${g ? g.hall : had ? had[0] : o.city}. In the ${o.rules.venue}. ${up(length(o))}.`), el('p', {}, state), g || had ? el('p', {}, `${g ? seats(g.sold, g.cap, on) : seats(had[3], had[2], true)}.`) : null),
          g || had ? el('div', {}, meter('Event Hype', g ? g.hype : had[4]), top ? whys(top.why) : null) : null,
          on && rest.length ? el('div', { class: 'bill-do' }, C.isMine(W, next) ? null : btn('Skip the next fight', () => { C.decide(W, o, next); done(); }), rest.some(x => !C.isMine(W, x)) ? btn('Results for the rest', () => { for (const x of live.list.slice().reverse()) C.decide(W, o, x); done(); }) : null) : null,
          live && !on ? el('button', { type: 'button', class: 'plain', 'aria-pressed': String(!!live.stop), 'data-k': 'stop', onclick: () => { live.stop = live.stop ? 0 : 1; done(); } }, live.stop ? 'Time will stop here. Undo' : 'Stop here when the day comes') : null))),
      el('div', { class: 'col' }, block('Main card', el('ol', { class: 'bouts' }, ...fights.filter(f => f.slot !== 'Undercard').map(row)), ...((live && live.off) || []).map(([a, b, n]) => el('p', { class: 'note' }, `Called off: ${W.people[a].n} will not fight ${W.people[b].n}, who missed weight by ${C.kg(n)}.`))), low.length ? block('Undercard', el('ol', { class: 'bouts' }, ...low.map(row))) : null)];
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
  function worldPane() {
    const pages = [['news', 'News'], ['years', 'History'], ['greats', 'All-time']];
    const body = view.page === 'news' ? news(W.news) : view.page === 'greats' ? [el('p', { class: 'note' }, 'Ranked by titles, defenses and wins. Higher tiers count for far more.'), table(C.greats(W).slice(0, 50), i => i + 1, p => (W.hall.includes(p.id) ? 'Hall' : p.ret ? '' : 'Active'))]
      : el('ul', { class: 'years' }, ...W.years.slice().reverse().map(y => el('li', {}, el('b', {}, String(y.y)), el('p', {}, el('small', {}, 'World champion'), y.champ != null ? link(W.people[y.champ]) : 'Vacant'), el('p', {}, el('small', {}, 'Fighter of the year'), y.best != null ? link(W.people[y.best]) : 'Nobody'))));
    return [el('div', { class: 'col one' }, el('div', { class: 'seg', role: 'group', 'aria-label': 'World' }, ...pages.map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(view.page === k), 'data-k': 'w' + k, onclick: () => { view.page = k; render(true); } }, t))), ...[].concat(body))];
  }

  /* ---------- fighters ---------- */
  function bars(p) {
    const s = C.stats(p), lim = p.t ? limits(p) : null, show = p.id === W.me && sure(p);
    return el('div', { class: 'levels' }, ...MMA.STATS.map(x => el('div', { class: 'level' }, el('span', {}, x.label), el('div', { class: 'track' }, el('i', { style: `width:${s[x.key]}%` }), show && lim ? el('u', { style: `left:${lim[x.key]}%` }) : null), el('b', {}, String(s[x.key])))));
  }
  function log(p) {
    const f = C.log(W, p.id);
    const gone = p.w + p.l + p.d - f.length, rest = gone > 0 ? el('p', { class: 'note' }, `${gone} older fight${gone > 1 ? 's are' : ' is'} no longer on record.`) : null;
    return f.length ? el('div', {}, el('ol', { class: 'log' }, ...f.map(x => el('li', {}, el('b', { class: 'res ' + x.res }, x.res), el('p', {}, el('span', {}, link(x.foe, x.tag)), el('small', {}, `${{ KO: up(x.detail || 'knockout'), SUB: up(x.detail), DEC: 'Decision', Draw: 'Draw' }[x.how]}${x.how === 'KO' || x.how === 'SUB' ? `, round ${x.round}` : ''}`)), el('p', {}, el('span', {}, x.org ? x.org.name : ''), el('small', {}, `${C.date(W, x.week)}${x.title ? `, ${{ won: 'won the title', kept: 'defended the title', lost: 'lost the title' }[x.belt] || 'title fight'}` : ''}`))))), rest) : rest || el('p', { class: 'note' }, 'No fights on record yet.');
  }
  /* Overall, four times a year. */
  function chart(p) {
    const d = W.my && W.my.line;
    if (!d || d.length < 3) return '';
    const a = d[0][0], b = d[d.length - 1][0], lo = Math.floor(Math.min(...d.map(x => x[1])) / 10) * 10, hi = Math.ceil(Math.max(...d.map(x => x[1]), sure(p) ? p.pot : 0) / 10) * 10, X = w => 26 + 288 * (w - a) / (b - a), Y = v => 104 - 94 * (v - lo) / (hi - lo);
    const t = (x, y, s, anchor) => { const n = svg('text', { x, y, 'text-anchor': anchor || 'start' }); n.textContent = s; return n; };
    return block('Overall through the years', svg('svg', { viewBox: '0 0 320 124', class: 'graph', role: 'img', 'aria-label': `Overall went from ${d[0][1]} to ${d[d.length - 1][1]}` }, ...[lo, (lo + hi) / 2, hi].flatMap(v => [svg('path', { d: `M26 ${Y(v)}H314`, class: 'grid' }), t(20, Y(v) + 4, String(v), 'end')]),
      ...(sure(p) ? [svg('path', { d: `M26 ${Y(p.pot)}H314`, class: 'pot' })] : []), svg('path', { d: 'M' + d.map(x => `${X(x[0]).toFixed(1)} ${Y(x[1]).toFixed(1)}`).join('L'), class: 'run' }), t(26, 121, `Age ${Math.floor(C.age(W, p, a))}`), t(314, 121, `Age ${Math.floor(C.age(W, p, b))}`, 'end')), sure(p) ? el('p', { class: 'note' }, 'The dashed line is your potential.') : null);
  }
  const WEAR = { 'chin.legs': 'Legs take kicks worse', 'strike.power': 'Less power in the hands', 'grapple.drive': 'Weaker drive', 'chin.skin': 'Scar tissue, cuts easily', 'chin.jaw': 'Punch resistance is fading' };
  function youPane(p) {
    const my = W.my, wear = Object.entries(my.wear).filter(([, v]) => v >= 1), past = C.pastPrime(W, p);
    return [el('div', { class: 'col' }, block('Abilities', bars(p), el('p', { class: 'note' }, sure(p) ? 'The mark on each bar is your limit. Working on one thing for long enough moves its limit up.' : 'You do not know your limits yet. Every fight tells you more, and by 27 you will know. Working on one thing for long enough moves its limit up.')), block('Body', longevity(p), facts([['Shape', p.ret ? 'Retired' : past ? 'Past your best years. The body is slowing down.' : age(p) < 27 ? 'Still growing' : 'In your best years'], ['Injuries', C.hurtNow(W).map(h => `${h.name}, ${weeks(h.until - W.week)}`).join(', ') || 'None'], wear.length && ['Lasting damage', wear.map(([k, v]) => `${WEAR[k]} (−${Math.round(v)})`).join(', ')]])),
      block('Career', facts([['Finishes', `${p.ko} by KO, ${p.sb} by SUB`], ['Titles', titleCount(p) || 'None yet'], ['Money', `${money(my.cash)} now, ${money(my.earned)} earned`], ['From', MMA.NATIONS[p.c].name], ['Your name', C.fameText(p)], ['Known as', C.voice(W, p) ? MMA.VOICES[C.voice(W, p)].name : 'Nobody has heard you talk yet']]), p.ret ? null : btn('Retire', () => ask('Retire for good?', `${p.n} will never fight again. The world goes on, and you can start over in it at 18.`, 'Retire', () => { C.end(W, 'You walked away on your own terms.'); tab = 'home'; done(true); }))), p.ret ? '' : chart(p)),
    el('div', { class: 'col' }, p.tt ? block('Titles', belts(p)) : '', transfer(), block('Fights', log(p)))];
  }
  /* What your coach makes of somebody. */
  const EMBLEM = ' The emblem shows what is usual for the style.';
  function guess(p) {
    const q = C.read(W, p), at = i => MMA.STATS[i].label;
    return [el('h3', {}, `What ${C.coach(W).name} thinks`), facts([['Best at', at(q.best)], ['Weakest at', at(q.weak)], q.chance != null && ['Against you', MMA.CHANCES[q.chance]], !p.ret && ['Body', C.bodyText(p.lon)]]),
      el('p', { class: 'note' }, p.ret ? `A guess at their best years, from old tape.${EMBLEM}` : q.tape < 5 ? `There is not much tape yet, so this could be well off.${EMBLEM}` : `A guess from watching tape. Coaches can be wrong.${EMBLEM}`)];
  }
  /* Everybody fights under a contract, and people talk about what is in it. */
  function terms(p, o) {
    const d = o && C.dealOf(W, p); if (!d) return [];
    const has = Object.keys(MMA.CLAUSES).filter(k => d.c[k]).map(k => MMA.CLAUSES[k].name);
    return [['Contract', d.left > 0 ? `${d.left} of ${d.n} fights left` : 'Fought out, talking'], ['To show', `from ${money(C.show0(o, C.payOf(W, p)))}, the same again to win${d.raise ? `, +${pct(d.raise)} after a win` : ''}`], has.length && ['Clauses', has.join(', ')]];
  }
  function profile(p) {
    if (!p || p.x) return;
    const o = C.orgOf(W, p), at = o && C.rank(W, p), me = W.me != null && C.me(W);
    sheet(null, [facts([['Record', `${C.record(p)}, ${p.ko}\u00a0by\u00a0KO, ${p.sb}\u00a0by\u00a0SUB`], ['Organization', o ? `${p.of || at === 0 ? ordinal(at) + ' in ' : ''}${o.name}` : p.ret ? `Retired in ${C.year(W, p.ret)}` : 'Free agent'], ['Titles', titleCount(p) || 'None'], ...terms(p, o), p.foty && ['Fighter of the year', `${p.foty} time${p.foty > 1 ? 's' : ''}`], W.hall.includes(p.id) && ['Honors', 'Hall of Fame'], ['From', MMA.NATIONS[p.c].name], C.cls(W) && !p.ret && ['Weight', `${C.sizeText(W, p)}, about ${C.about(C.walk(W, p))} between fights`], p.miss && ['Last weigh-in', 'Missed weight'], C.voice(W, p) && ['Personality', MMA.VOICES[C.voice(W, p)].name], !p.ret && ['Ticket sales', C.fameText(p)], me && p !== me && C.feud(W, me, p) >= 20 && ['Between you', 'Bad blood']]),
      ...(p.tt ? [el('h3', {}, 'Titles'), belts(p)] : []), ...(yours(p) ? [p.ret ? null : longevity(p), el('h3', {}, p.ret ? 'At their best' : 'Abilities'), bars(p)] : guess(p)), el('h3', {}, 'Fights'), log(p)], p, me && p.id === me.id ? 'red' : 'blue');
  }
  function sheet(title, kids, p, color = '') {
    const box = $('c-sheet'), close = el('button', { type: 'button', class: 'done', onclick: () => box.close() }, 'Done');
    const q = p && !yours(p) ? C.read(W, p) : null;
    box.className = 'sheet full c-sheet ' + color; box.setAttribute('aria-label', title || p.n);
    const head = p ? el('div', { class: 'id' }, el('header', { class: 'sheet-top' }, el('h2', {}, `${bg(p)}, ${p.ret ? `retired at ${age(p, p.ret)}` : `${age(p)} years old`}`), close),
      el('div', { class: 'id-card' }, el('div', {}, MMA.bigName('p', p.n, tag(p)), el('p', { class: 'rec' }, C.record(p)), ...(yours(p) ? [`Overall ${ovr(p)}`, `Potential ${C.scoutText(W, p)}`] : [`Overall ${about(q.all)}`, q.pot && `Potential ${about(q.pot)}`]).filter(Boolean).map(t => el('p', { class: 'sub-title' }, t))), el('div', { class: 'art' }, yours(p) ? crest(p, { labels: true }) : MMA.crest(MMA.BACKGROUNDS[p.bg].typical, { labels: true })))) : el('header', { class: 'sheet-top' }, el('h2', {}, title), close);
    const body = el('div', { class: 'sheet-body' }, ...kids.filter(Boolean));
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
      box.replaceChildren(...(tab === 'home' || tab === 'you' ? [band(p)] : []), ...(unsaved ? [el('p', { class: 'warn c-page' }, 'This browser will not save your career, so it is gone when you close the page. To keep it, use Download career in the Fighter tab.')] : []), el('div', { class: 'c-page' + (pane.length > 1 ? ' two' : '') }, ...pane));
      box.scrollTop = top ? 0 : at;
      const show = eventAction(), act = show ? show[0] : p.ret || (!C.orgOf(W, p) && my.deals.length) ? null : ready ? (C.mustWeigh(W) ? 'Weigh-in' : C.mustDecide(W) ? 'Decide' : 'Fight night') : my.fight ? 'Train until fight week' : 'Train for 4 weeks';
      const big = act && el('button', { type: 'button', class: 'cta' + ((show ? show[2] : ready) ? ' ready' : ''), 'data-k': 'go', onclick: show ? show[1] : go }, act);
      foot.replaceChildren(...(!act ? [] : show || ready ? [big] : [el('div', { class: 'pace' }, el('button', { type: 'button', class: 'cta slow', 'data-k': 'week', onclick: () => arrive(C.advance(W, 1)) }, 'Train 1 week'), big)]),
        el('nav', { 'aria-label': 'Career' }, ...TABS.map(([k, ic, name]) => el('button', { type: 'button', class: 'key', 'data-k': 'tab' + k, 'aria-current': tab === k ? 'page' : null, onclick: () => { if (tab === k) view.event = null; tab = k; render(true); } }, icon(ic), el('span', {}, name)))));
    }
    if (hold) { const b = $('career').querySelector(`[data-k="${hold}"]`); if (b) b.focus({ preventScroll: true }); }
  }

  MMA.CareerView = {
    /* `start` plays a fight on the fight screen. It calls over(fight) when it ends and then() when the player moves on */
    init(start) { play = start; ready = load(); for (const id of ['c-sheet', 'c-ask']) MMA.tapOutside($(id)); },
    home, open() { if (!W || W.me == null) { if (!draft) fresh(); } else mode = 'hub'; render(true); },
    leave() { if (mode === 'build') { mode = 'new'; } },
    get ready() { return ready; }, get world() { return W; }
  };
})(globalThis.MMA = globalThis.MMA || {});
