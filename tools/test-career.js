/* Checks career mode: worlds are sound, whole careers play out with the real engine, and a save continues exactly where it was. Run: node tools/test-career.js */
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const MMA = require('./load.js'), C = MMA.Career, T = MMA.TIERS, WORLDS = 18, PARTS = Math.max(1, Math.min(+process.env.WORKERS || 6, require('os').cpus().length - 2));
const problems = {}, bad = (k, x) => { (problems[k] = problems[k] || []).push(x); }, avg = a => a.reduce((x, y) => x + y, 0) / a.length;
const make = seed => { const it = C.create(seed, 2027); let x; while (!(x = it.next()).done); return x.value; };

/* Everything that must be true of a world at any moment. */
function sound(W, at) {
  const seen = new Set(), people = Object.values(W.people);
  for (let t = 1; t <= 6; t++) { const n = W.orgs.filter(o => o.tier === t).length; if (t === 6 ? n !== 1 : n < 3) bad('organizations in a tier', `${at} tier ${t}: ${n}`); }
  if (new Set(W.orgs.map(o => o.name)).size !== W.orgs.length) bad('two organizations with one name', at);
  for (const o of W.orgs) {
    if (o.m.length > T[o.tier].size + 1 || o.m.length < T[o.tier].size * .5) bad('roster size', `${at} ${o.name} ${o.m.length}`);
    if (o.champ != null && !o.m.includes(o.champ)) bad('champion fights elsewhere', `${at} ${o.name}`);
    for (const id of o.m) { const p = W.people[id]; if (!p || p.ret || p.x || p.org !== o.id) bad('roster', `${at} ${o.name} ${id}`); if (seen.has(id)) bad('two contracts', `${at} ${id}`); seen.add(id); }
    for (const x of o.reigns) if (!W.people[x[0]]) bad('forgotten champion', `${at} ${o.name}`);
  }
  /* titles: one reign for every title won, and the fights say the same */
  const won = {}; for (const o of W.orgs.concat(W.gone)) for (const id of o.reigns.map(x => x[0]).concat(o.champ == null ? [] : [o.champ])) won[id] = (won[id] || 0) + 1;
  for (const p of people) if (!p.x && (p.tt || 0) !== (won[p.id] || 0)) bad('titles', `${at} ${p.n} ${p.tt} ${won[p.id]}`);
  for (const id of W.orgs.map(o => o.champ).concat(W.me).filter(x => x != null)) {
    const p = W.people[id], all = C.titles(W, p), recent = all.filter(t => t.from > W.week - 2500), fights = C.log(W, id).filter(f => f.title);
    if (all.length !== p.tt) bad('titles on a profile', `${at} ${p.n}`);
    for (const t of recent) { const mine = fights.filter(f => f.org === t.org && f.week >= t.from && (t.to == null || f.week <= t.to)); if (mine.filter(f => f.belt === 'won').length !== 1 || mine.filter(f => f.belt === 'kept').length !== t.df) bad('title fights on a profile', `${at} ${p.n} ${t.org.name} ${t.df} ${mine.map(f => f.belt)}`); }
  }
  const top = W.orgs[0].m.map(id => W.people[id]), form = C.form(W, top);
  for (const p of top) if (form[p.id].join('') !== C.log(W, p.id).slice(0, 5).reverse().map(f => f.res).join('')) bad('last five fights', `${at} ${p.n} ${form[p.id]}`);
  for (const o of W.orgs) { const tags = o.m.map(id => C.rankTag(W, W.people[id])).filter(Boolean); if (new Set(tags).size !== tags.length || tags.includes('C') !== (o.champ != null)) bad('two fighters with one rank', `${at} ${o.name}`); }
  for (const id of W.free) if (seen.has(id) || W.people[id].ret) bad('free agent', `${at} ${id}`);
  /* cards: everybody once, both free and healthy, the title fight on top, and nobody waits for a show that is over */
  const on = new Set();
  for (const o of W.orgs) {
    const c = o.card; if (!c) { if (o.next <= W.week) bad('show forgotten', `${at} ${o.name}`); continue; }
    if (c.week < W.week || c.week !== o.next || c.no !== o.ev || c.week - W.week > C.LEAD || !c.list.length) bad('card', `${at} ${o.name} ${c.week} ${W.week} ${o.next} ${c.list.length}`);
    c.list.forEach((x, i) => { for (const id of [x.a, x.b]) { if (on.has(id)) bad('on a card twice', `${at} ${id}`); on.add(id); const p = W.people[id]; if (!x.done && (!p || p.org !== o.id || !p.bk || p.out > c.week && id !== W.me)) bad('cannot be on the card', `${at} ${o.name} ${p && p.n}`); } if (x.title && i) bad('title fight is not the main event', `${at} ${o.name}`); });
  }
  for (const p of people) {
    if (p.x || p.ret) continue;
    if (!p.s.every(v => v >= 1 && v <= 100) || !(p.lon >= 0 && p.lon <= 100) || !Number.isFinite(p.elo) || !(p.pot >= 40 && p.pot <= 99)) bad('numbers', `${at} ${p.n}`);
    if (p.id !== W.me && !seen.has(p.id) && !W.free.includes(p.id)) bad('lost fighter', `${at} ${p.n}`);
    if (C.age(W, p) < 17.9 || C.age(W, p) > 47) bad('age', `${at} ${p.n} ${C.age(W, p)}`);
    if (p.bk && !on.has(p.id) && p.id !== W.me && !(W.my && W.my.fight && W.my.fight.foe === p.id)) bad('booked with nobody', `${at} ${p.n}`);
  }
  for (const f of W.fights) if (!W.people[f[1]] || !W.people[f[2]] || !C.org(W, f[6])) { bad('fight with nobody', `${at} ${f}`); break; }
}
let files = 0;
const at0 = W => `world ${W.seed}`;
const kinds = {}, tally = k => { kinds[k] = (kinds[k] || 0) + 1; };
/* What the matchmakers of a whole world did: who met whom, and how good an idea it was. */
const book = { on: false, all: [] }, bout = C.bout;
const show = C.show;
C.show = (W, o) => { if (book.on) { const n = o.card.list.length, k = o.tier + ':' + n; sum0.cards[k] = (sum0.cards[k] || 0) + 1; } return show(W, o); };
C.bout = (W, o, a, b, title) => {
  if (book.on) {
    const order = C.ranking(W, o), v = C.view(W, o), x = v.info.get(a.id), y = v.info.get(b.id), c = MMA.sigmoid(C.edge(a, b)), rival = a.id === o.champ ? y : x;
    if (a === b || a.org !== o.id || b.org !== o.id) bad('booked somebody else’s fighter', o.name);
    if (b.id === o.champ || (a.id !== o.champ && order.indexOf(a) > order.indexOf(b))) bad('worse ranked fighter in the red corner', `${o.name} ${a.n} ${b.n}`);
    if (title && o.champ != null && a.id !== o.champ && b.id !== o.champ) bad('title fight without the champion', o.name);
    if (!title && (a.id === o.champ || b.id === o.champ)) bad('champion fights for nothing', o.name);
    book.all.push({ style: C.booker(W, o).name, title, at: rival.at, gap: Math.abs(x.at - y.at) / order.length, again: !title && (a.met || [])[0] === b.id, hot: a.st >= 2 || b.st >= 2, cold: a.st <= -2 || b.st <= -2, safe: x.prospect !== y.prospect ? (x.prospect ? c : 1 - c) : null });
  }
  return bout(W, o, a, b, title);
};
/* To a file and back: the same career, and a damaged file is turned away. */
function transfer(W) {
  const file = C.toFile(W), back = C.fromFile(file.text);
  if (!/^text-mma-[a-z0-9-]+\.json$/.test(file.name)) bad('file name', file.name);
  if (back.error || C.pack(back.W) !== C.pack(W)) bad('career does not survive the file', `${at0(W)} ${back.error}`);
  for (const [why, f] of Object.entries({
    'not json': () => 'hello', 'other json': () => '[1,2]', 'empty': () => '', 'cut short': t => t.slice(0, t.length * .7), 'other game': t => t.replace('text-mma', 'chess'), 'newer': t => t.replace('"v":2', '"v":3'),
    'no fighter': t => { const x = JSON.parse(t); x.career.me = null; return JSON.stringify(x); }, 'lost person': t => { const x = JSON.parse(t); delete x.career.people[x.career.orgs[0].m[0]]; return JSON.stringify(x); },
    'text for money': t => { const x = JSON.parse(t); x.career.my.cash = 'lots'; return JSON.stringify(x); }, 'no stats': t => { const x = JSON.parse(t); x.career.people[x.career.orgs[0].m[0]].s = null; return JSON.stringify(x); }
  })) { let r; try { r = C.fromFile(f(file.text)); } catch (e) { r = null; } if (!r || !r.error || r.W) bad('bad file accepted', why); }
}
/* Being there: watched fights are the ones in the record book, and the rest of the night goes on without you. */
function night(W, at) {
  for (const o of C.tonight(W)) {
    const card = o.card, x = C.nextBout(card); if (!x || C.isMine(W, x)) continue;
    const cfg = C.watchConfig(W, o, x), F = new MMA.Fight(cfg), a = W.people[x.a], n = a.w + a.l + a.d; F.skipToEnd(); C.witness(W, o, x, F); C.witness(W, o, x, F);
    const rec = C.resultOf(W, o, card.week, x.a, x.b), q = F.result;
    if (!rec || rec[3] !== (q.winner == null ? 2 : q.winner) || rec[5] !== q.round || a.w + a.l + a.d !== n + 1) bad('watched fight and record differ', at);
    sum0.watched++;
  }
}
const sum0 = { watched: 0, cards: {}, places: {} };
/* One whole career, making all sorts of choices. */
function career(W, seed, out) {
  const r = new MMA.RNG(seed), from = C.prospect(r, r.pick(Object.keys(MMA.BACKGROUNDS))), name = `Test Player${seed}`;
  const p = C.begin(W, { n: name, c: r.int(0, 14), from }), my = W.my, at = `world ${W.seed} career ${seed}`;
  if (Math.abs(C.age(W, p) - 18) > .01) bad('starting age', at);
  if (!my.deals.length || my.deals.some(d => C.org(W, d.org).tier !== 1)) bad('starting tier', at);
  if (C.known(W, p)) bad('talent known before the first fight', at);
  C.signWith(W, my.deals[0]);
  let life = 100, fights = 0, width = 99;
  for (let n = 0; !p.ret; n++) {
    if (n > 3000) { bad('career never ends', at); break; }
    const o = C.orgOf(W, p);
    if (my.deals.length && !my.fight && (!o || r.chance(.7))) C.signWith(W, r.pick(my.deals));
    if (my.offers.length > 2 || my.offers.some(x => !x.kind || !x.why || !(x.pay > 0) || x.week <= W.week || x.until <= W.week)) bad('offer makes no sense', `${at} ${JSON.stringify(my.offers)}`);
    const now = C.orgOf(W, p);
    for (const x of my.offers) { const c = now.champ; if (x.title !== (c == null ? x.kind === 'For the vacant title' : c === p.id || c === x.foe)) bad('title fight without a champion', `${at} ${x.kind}`); tally(x.kind); }
    /* saying no: remembered, and too often costs the belt or the contract */
    if (!my.fight && my.offers.length === 1 && r.chance(.12)) {
      const x = my.offers[0], held = now.champ === p.id, was = my.no || 0; C.refuse(W, x);
      if (x.soft ? (my.no || 0) !== was : held ? was + 1 >= 2 && now.champ === p.id : was + 1 >= 3 ? p.org != null : my.no !== was + 1) bad('saying no', `${at} ${was} ${my.no}`);
    }
    if (!my.fight && my.offers.length && r.chance(.85)) { const x = r.pick(my.offers), foe = W.people[x.foe]; if (foe.org !== p.org || foe.ret || foe === p) bad('offer', at); C.accept(W, x); }
    if (my.fight && r.chance(.02)) C.walkOut(W);
    my.gym = [4, 3, 2, 1, 0].find(g => my.cash >= MMA.GYMS[g].fee * 20); my.level = r.pick(['light', 'normal', 'hard']); my.focus = r.int(-1, 7);
    const why = C.advance(W, my.fight ? 60 : 4);
    if (my.cash < 0) bad('money', `${at} ${my.cash}`);
    if (why === 'fight') {
      const belt = C.orgOf(W, p).champ; if (my.fight.title ? belt != null && belt !== p.id && belt !== my.fight.foe : belt === p.id || belt === my.fight.foe) bad('title on the line without the champion', at);
      const bout = C.myBout(W), slot = C.slot(C.org(W, my.fight.org).card, bout); sum0.places[slot] = (sum0.places[slot] || 0) + 1;
      const cfg = C.fightConfig(W), b = my.fight, F = new MMA.Fight(cfg), carried = cfg.fighters[b.red ? 0 : 1].carry.length, harms = F.f[b.red ? 0 : 1].harms.length;
      if (carried !== harms) bad('injury not carried into the fight', `${at} ${carried} ${harms}`);
      F.skipToEnd(); if (!F.result) { bad('fight without a result', at); break; }
      const n0 = p.w + p.l + p.d, warned = C.onTheLine(W, p), L = C.settle(W, F); fights++;
      if (L.cut && (!warned || L.won || p.org != null)) bad('let go without a warning', `${at} ${L.cut}`);
      if (L.cut) tally('let go');
      if (!L.cut && !p.ret && /LLLL$/.test(p.run || '')) bad('kept after four losses in a row', at);
      if (p.w + p.l + p.d !== n0 + 1 || (L.won && F.result.winner !== (b.red ? 0 : 1))) bad('record', at);
      if (L.newChamp && !p.ret && C.orgOf(W, p).champ !== p.id) bad('title', at);
    }
    /* what you know about your talent is never wrong, and only gets sharper */
    const k = C.known(W, p), wide = k && k[1] - k[0];
    if (k ? k[0] > Math.max(Math.round(p.pot), Math.round(C.ovr(p))) || k[1] < Math.round(p.pot) || wide > width + 1 || (fights < 3 && C.age(W, p) < 20 && wide < 8 && k[0] > C.ovr(p) + 1 && k[1] < 99) || ((p.ret || C.age(W, p) >= 27) && wide) : fights) bad('what you know about your talent', `${at} ${k} ${p.pot} ${width}`);
    if (k) width = wide;
    if (p.lon > life + 1e-9) bad('longevity went up', at); life = p.lon;
    if (r.chance(.05)) { const o = r.pick(W.orgs.filter(o => o.card)); if (o) o.card.stop = 1; }
    if (why === 'event' && !C.tonight(W).length) bad('stopped for nothing', at);
    night(W, at);
    if (n % 40 === 0) sound(W, at);
    if (n === 60) { transfer(W); files++; }
    if (!p.ret && C.age(W, p) > 30 && r.chance(.004)) C.end(W, 'Enough.');
  }
  if (C.log(W, p.id).length !== p.w + p.l + p.d || p.w + p.l + p.d !== fights) bad('fights on record', `${at} ${C.log(W, p.id).length} ${fights}`);
  if (seed % 3 === 0) { transfer(W); files++; }                                        // a finished career can move too
  sound(W, at + ' after'); C.verdict(W, p); C.scoutText(W, p);
  out.push({ age: C.age(W, p, p.ret), top: p.top, fights });
}
/* Coaches: right more often than not, never the same line twice, and a new style keeps the person. */
function coaches() {
  const r = new MMA.RNG(3), all = [...MMA.VERDICTS.flat(), ...Object.values(MMA.TRAITS).flat(2)];
  if (all.length < 150 || new Set(all).size !== all.length || all.some(x => x.length > 90)) bad('coach lines', all.length);
  for (const c of MMA.COACHES) {
    const by = [[], [], [], [], []];
    for (let i = 0; i < 1500; i++) {
      const f = C.prospect(r, r.pick(Object.keys(MMA.BACKGROUNDS))), v = C.verdictOn(r, f, c), g = C.restyle(C.restyle(f, 'judo'), f.bg); by[v].push(f.pot);
      if (g.pot !== f.pot || g.t.some((x, n) => Math.abs(x - f.t[n]) > 1e-6)) bad('a new style changed the person', c.name);
      if (i < 100) { const said = []; for (let n = 0; n < 4; n++) said.push(...C.coachSays(r, f, c, said)); if (new Set(said).size !== said.length) bad('a coach repeats a line', c.name); }
    }
    const low = avg([...by[0], ...by[1]]), high = avg([...by[3], ...by[4]]); if (!(high > low + 6)) bad('a coach who knows nothing', `${c.name} ${low} ${high}`);
  }
}
function run(i, sum) {
  const W = make(i * 31 + 7), at = `world ${W.seed}`;
  sound(W, at); sum.years.push(W.years.length);
  if (W.years.length < 35 || W.years.length > 55 || C.year(W) !== 2027) bad('history length', `${at} ${W.years.length}`);
  for (let t = 1; t <= 6; t++) sum.tiers[t].push(avg(W.orgs.filter(o => o.tier === t).flatMap(o => o.m.map(id => C.ovr(W.people[id])))));
  for (const p of Object.values(W.people)) if (p.drop) sum.drop.push(p.drop);
  if (!W.hall.length) bad('no Hall of Famers', at);
  /* the same seed makes the same world, and a saved world goes on like the original */
  if (i % 6 === 0 && C.pack(make(W.seed)) !== C.pack(W)) bad('not the same world twice', at);
  for (const o of W.orgs) for (const id of o.m) { const q = W.people[id]; if (id !== W.me && id !== o.champ && !q.bk && /LLLL$/.test(q.run || '') && W.week - q.last > 4) bad('loser kept too long', `${o.name} ${q.n}`); }
  const copy = C.unpack(C.pack(W)); book.on = true; for (let n = 0; n < 60; n++) C.tick(W); book.on = false; for (let n = 0; n < 60; n++) C.tick(copy);
  if (C.pack(W) !== C.pack(copy)) bad('save does not continue the same', at);
  for (let k = 0; k < (i % 6 === 0 ? 3 : 1); k++) { career(W, i * 10 + k, sum.careers); W.me = null; W.my = null; }
  sum.size.push(C.pack(W).length);
}
const blank = () => ({ years: [], drop: [], careers: [], size: [], fights: [], kinds: {}, tiers: [0, [], [], [], [], [], []] });
if (!isMainThread) { const sum = blank(); if (!workerData) coaches(); for (let i = workerData; i < WORLDS; i += PARTS) run(i, sum); sum.fights = book.all; sum.kinds = kinds; sum.files = files; sum.events = sum0; parentPort.postMessage({ sum, problems }); }
else {
  const all = blank(); let left = PARTS;
  for (let p = 0; p < PARTS; p++) new Worker(__filename, { workerData: p }).on('error', e => { console.error(e); process.exit(1); }).on('message', m => {
    for (const k in m.problems) (problems[k] = problems[k] || []).push(...m.problems[k]);
    for (const k of ['years', 'drop', 'careers', 'size', 'fights']) all[k].push(...m.sum[k]);
    for (let t = 1; t <= 6; t++) all.tiers[t].push(...m.sum.tiers[t]);
    all.files = (all.files || 0) + m.sum.files;
    for (const k in m.sum.kinds) all.kinds[k] = (all.kinds[k] || 0) + m.sum.kinds[k];
    (all.events = all.events || []).push(m.sum.events);
    if (--left) return;
    const add = k => all.events.reduce((t, e) => { for (const x in e[k]) t[x] = (t[x] || 0) + e[k][x]; return t; }, {}), sizes = Object.entries(add('cards')).map(([k, n]) => [...k.split(':').map(Number), n]), total = sizes.reduce((t, x) => t + x[2], 0);
    const mean = t => { const s = sizes.filter(x => x[0] === t); return s.reduce((n, x) => n + x[1] * x[2], 0) / s.reduce((n, x) => n + x[2], 0); }, thin = sizes.filter(x => x[1] < 4).reduce((n, x) => n + x[2], 0) / total, seen = all.events.reduce((n, e) => n + e.watched, 0);
    if (!seen || thin > .03 || [1, 2, 3, 4, 5, 6].some(t => mean(t) < 5)) bad('cards too thin', `${seen} ${thin}`);
    console.log(`Events: ${total} shows, fights per card by tier ${[1, 2, 3, 4, 5, 6].map(t => mean(t).toFixed(1)).join(' ')}, ${(thin * 100).toFixed(1)}% with fewer than 4. ${seen} fights watched. Your place: ${Object.entries(add('places')).map(x => x.join(' ')).join(', ')}.`);
    const tiers = all.tiers.slice(1).map(avg);
    if (tiers.some((v, t) => t && v < tiers[t - 1] + 3)) bad('higher tiers are not better', tiers.map(v => v.toFixed(1)).join());
    if (Math.max(...all.drop) - Math.min(...all.drop) < 8) bad('everyone ages alike', '');
    if (Math.max(...all.size) > 2.4e6) bad('save too big', Math.max(...all.size));
    const top = all.careers.filter(c => c.top === 6).length; if (top > all.careers.length * .8 || !top) bad('the climb is too easy or impossible', `${top} of ${all.careers.length} reached tier 6`);
    if (!all.files) bad('career files', 'never tested');
    /* matchmaking: close in the ranking, real contenders, few repeats, and a style you can tell from the results */
    const part = (a, f) => a.filter(f).length / a.length, fights = all.fights.filter(f => !f.title), safe = s => avg(fights.filter(f => f.safe != null && f.style === s).map(f => f.safe));
    const M = { gap: avg(fights.map(f => f.gap)), contender: part(all.fights.filter(f => f.title), f => f.at <= 5), again: part(fights, f => f.again), clash: part(fights.filter(f => f.hot), f => f.cold), star: safe('Star builder'), deep: safe('Sink or swim') };
    if (M.gap > .2 || M.contender < .85 || M.again > .01 || M.clash > .12 || M.star < M.deep + .04) bad('matchmaking', JSON.stringify(M));
    const never = ['Title shot', 'Title defense', 'For the vacant title', 'Title eliminator', 'Their prospect', 'Building you up', 'Loser leaves', 'Step up', 'Way back', 'Defend your place', 'Crowd pleaser', 'Ranking fight', 'Short notice', 'Rematch'].filter(k => !all.kinds[k]);
    if (never.length) bad('kinds of offers never made', never.join());
    console.log(`Matchmaking: ${all.fights.length} bookings, ${(M.contender * 100).toFixed(0)}% of title fights with a top contender, prospects expected to win ${(M.star * 100).toFixed(0)}% for star builders and ${(M.deep * 100).toFixed(0)}% for sink or swim.`, Object.entries(all.kinds).sort((a, b) => b[1] - a[1]).map(x => x.join(' ')).join(', '));
    console.log(`${WORLDS} worlds of ${Math.min(...all.years)}-${Math.max(...all.years)} years, ${all.careers.length} careers, ${all.careers.reduce((n, c) => n + c.fights, 0)} fights. Overall by tier ${tiers.map(v => v.toFixed(0)).join(' ')}. ${top} careers reached tier 6. Careers end at ${avg(all.careers.map(c => c.age)).toFixed(1)}. ${all.files} careers moved by file. Biggest save ${(Math.max(...all.size) / 1e6).toFixed(2)} MB.`);
    for (const k in problems) console.log(`FAIL ${k} ×${problems[k].length}:`, [...new Set(problems[k])].slice(0, 5));
    console.log(Object.keys(problems).length ? 'FAILED' : 'All checks passed.');
    process.exit(Object.keys(problems).length ? 1 : 0);
  });
}
