/* Checks career mode: worlds are sound, whole careers play out with the real engine, and a save continues exactly where it was. Run: node tools/test-career.js */
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const MMA = require('./load.js'), C = MMA.Career, T = MMA.TIERS, WORLDS = 18, PARTS = Math.max(1, Math.min(+process.env.WORKERS || 6, require('os').cpus().length - 2));
const problems = {}, bad = (k, x) => { (problems[k] = problems[k] || []).push(x); }, avg = a => a.reduce((x, y) => x + y, 0) / a.length;
/* every weight class, and one world from before there were any */
const make = seed => { const k = Math.floor(seed / 31) % 9, it = C.create(seed, 2027, k < 8 ? k : null); let x; while (!(x = it.next()).done); return x.value; };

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
  const wk = /^week (\d+)\/52$/.exec(C.weekOf(W)), soon = C.weekOf(W, W.week + 52); if (!wk || +wk[1] < 1 || +wk[1] > 52 || (C.year(W) - W.start) * 52 + +wk[1] - 1 !== W.week || soon !== `${C.weekOf(W)} of ${C.year(W) + 1}`) bad('week of the year', `${at} ${C.weekOf(W)} ${soon}`);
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
/* Who gets signed while the world is watched, by what the organization looks for. */
const signed = [], join = C.join;
C.join = (W, p, o) => { if (book.on && o.tier > 1 && p.id !== W.me) signed.push({ tier: o.tier, taste: C.taste(W, o).name, age: C.age(W, p), up: C.guess(W, o, p) - C.ovr(p), home: MMA.NATIONS[p.c].name === o.nation ? 1 : 0, fin: p.w ? (p.ko + p.sb) / p.w : .5, draw: C.draw(p), win: p.w / Math.max(1, p.w + p.l), old: p.org == null || C.age(W, p) > 30 ? 1 : 0 }); return join(W, p, o); };
/* Scouts: an opinion that stays the same, misses in both directions, and gets better with age and with the size of the organization. */
const guesses = [];
function scouts(W) {
  for (const o of W.orgs) if (!C.taste(W, o) || (o.tier === 6 && /Home|Second/.test(C.taste(W, o).name))) bad('taste', o.name);
  for (const p of Object.values(W.people)) if (p.s && !p.ret) for (const o of W.orgs) {
    const g = C.guess(W, o, p); if (g !== C.guess(W, o, p) || g < Math.floor(C.ovr(p)) || g > 99) bad('scouts', `${o.name} ${p.n} ${g}`);
    if (p.pot > C.ovr(p) + 15 && p.pot < 85) guesses.push([g - p.pot, C.age(W, p), o.tier]);
  }
}
/* Whole rankings have to make sense, not only single climbs: nobody with only losses near the top or above many winners, a first win never reaches the top at once, and people who have not fought come last. */
const tables = { n: 0, odd: 0, top: 0, first: 0, high: 0 };
function table(W, at) {
  for (const o of W.orgs) {
    const all = C.ranking(W, o), list = all.filter(p => p.of || p.id === o.champ); if (list.length < 10) continue; tables.n++;
    if (all.some((p, i) => i >= list.length ? p.of || p.id === o.champ : !list.includes(p)) || new Set(o.m).size !== o.m.length || all.length !== o.m.length || (o.champ != null && all[0].id !== o.champ)) bad('a broken ranking', `${at} ${o.name}`);
    list.forEach((p, i) => { const only = p.run && !/[WD]/.test(p.run); if (only && i < 5) tables.top++; if (only && list.slice(i + 1).some(q => q.run && !/[LD]/.test(q.run))) tables.odd++; if (p.run === 'W') { tables.first++; if (i < 5) tables.high++; } });
  }
}
/* Ranking changes: what the game says, against our own notes from before every show and every move. */
const notes = new WeakMap(), noted = W => { if (!notes.has(W)) notes.set(W, { rank: {}, from: {}, came: {}, kinds: {} }); return notes.get(W); }, apply = C.apply, leave = C.leaveOrg, join2 = C.join;
C.apply = (W, o, ...rest) => { const n = noted(W); if (!n.rank[o.id] || n.rank[o.id].no !== o.ev) n.rank[o.id] = { no: o.ev, at: Object.fromEntries(o.m.filter(id => W.people[id].of || id === o.champ).map(id => [id, C.rank(W, W.people[id])])) }; return apply(W, o, ...rest); };
C.leaveOrg = (W, p) => { if (p.org != null && p.of) noted(W).from[p.id] = p.org; return leave(W, p); };
C.join = (W, p, o) => { const out = join2(W, p, o), n = noted(W); n.came[p.id] = n.from[p.id]; return out; };
const told = {};
function moves(W, at) {
  const n = noted(W);
  for (const o of W.orgs) {
    const before = n.rank[o.id], m = C.moves(W, o); if (!before) continue;               // no show since we started looking
    for (const id of o.m) {
      const p = W.people[id], x = m[id], was = p.of ? before.at[id] : null;
      if (was != null ? x.by !== was - C.rank(W, p) : !x || x.from == null) { bad('ranking change', `${at} ${o.name} ${p.n} ${JSON.stringify(x)} ${was} ${C.rank(W, p)}`); continue; }
      if (was != null) { told[x.by > 0 ? 'rose' : x.by ? 'fell' : 'stayed'] = (told[x.by > 0 ? 'rose' : x.by ? 'fell' : 'stayed'] || 0) + 1; continue; }
      told[x.from] = (told[x.from] || 0) + 1;
      const old = n.came[id] != null && C.org(W, n.came[id]), want = !old ? null : old === o ? 'back' : old.tier < o.tier ? 'up' : old.tier > o.tier ? 'down' : 'same';
      if (want && (x.from !== want || x.tier !== old.tier) || (x.from === 'first') !== (p.w + p.l + p.d === p.of)) bad('where a new fighter came from', `${at} ${p.n} ${JSON.stringify(x)} ${want}`);
    }
  }
}
/* The coach on opponents: a guess that stays the same, never the exact numbers, mostly right, and looking changes nothing in the world. */
const reads = { n: 0, in: 0, odds: [0, 0, 0, 0, 0], real: [0, 0, 0, 0, 0] };
function opinions(W, at) {
  const p = C.me(W); if (p.ret) return;
  const was = C.pack(W), o = C.orgOf(W, p) || W.orgs[0];
  for (const id of o.m) {
    const q = W.people[id]; if (q === p) continue;
    const e = C.read(W, q), v = C.ovr(q); if (JSON.stringify(e) !== JSON.stringify(C.read(W, q))) bad('the coach changes their mind', `${at} ${q.n}`);
    if (!(e.all[1] - e.all[0] >= 4) || e.pot && (e.pot[1] - e.pot[0] < 4 || e.pot[0] < e.all[0]) || e.chance == null) bad('coach gives it away', `${at} ${q.n} ${JSON.stringify(e)}`);
    reads.n++; if (v >= e.all[0] - .5 && v <= e.all[1] + .5) reads.in++; reads.odds[e.chance]++; reads.real[e.chance] += MMA.sigmoid(C.edge(p, q));
  }
  C.fit(W, o); if (C.pack(W) !== was) bad('looking at somebody changed the world', at);
}
let files = 0;
const at0 = W => `world ${W.seed}`;
const kinds = {}, tally = k => { kinds[k] = (kinds[k] || 0) + 1; };
/* What the matchmakers of a whole world did: who met whom, and how good an idea it was. */
const book = { on: false, all: [] }, bout = C.bout;
const show = C.show;
C.show = (W, o) => { if (book.on) { const n = o.card.list.length, k = o.tier + ':' + n; sum0.cards[k] = (sum0.cards[k] || 0) + 1; } return show(W, o); };
C.bout = (W, o, a, b, title, top, no) => {
  const x = o.card && o.card.list.find(x => x.a === a.id && x.b === b.id), off = !!(x && x.miss); if (off) scales.off++;      // missed weight turns a title fight into an ordinary one
  if (book.on) {
    const order = C.ranking(W, o), v = C.view(W, o), x = v.info.get(a.id), y = v.info.get(b.id), c = MMA.sigmoid(C.edge(a, b)), rival = a.id === o.champ ? y : x;
    if (a === b || a.org !== o.id || b.org !== o.id) bad('booked somebody else’s fighter', o.name);
    if (b.id === o.champ || (a.id !== o.champ && order.indexOf(a) > order.indexOf(b) && !off)) bad('worse ranked fighter in the red corner', `${o.name} ${a.n} ${b.n}`);
    if (title && o.champ != null && a.id !== o.champ && b.id !== o.champ) bad('title fight without the champion', o.name);
    if (!title && !off && (a.id === o.champ || b.id === o.champ)) bad('champion fights for nothing', o.name);
    book.all.push({ style: C.booker(W, o).name, title, top, at: rival.at, gap: Math.abs(x.at - y.at) / order.length, again: !title && (a.met || [])[0] === b.id, hot: a.st >= 2 || b.st >= 2, cold: a.st <= -2 || b.st <= -2, safe: x.prospect !== y.prospect ? (x.prospect ? c : 1 - c) : null });
  }
  const before = (!o.seen || o.seen.no !== o.ev) && [a, b].map(p => C.rankTag(W, p)).join(), had = o.champ, fresh = [a, b].map(p => !p.of);
  bout(W, o, a, b, title, top, no); if (no != null && o.champ === no) bad('won the title after missing weight', `${o.name} ${no}`);
  /* fights go as long as the organization says, and only title and contender fights get the long format */
  const f = W.fights[W.fights.length - 1], R = C.rules(o, title || top), n = R.rounds.length, judged = 'DX'.includes(f[4][0]), at = R.rounds[f[5] - 1] || (f[5] === n + 1 && R.extra); if (!at || f[8] > at || (judged && (f[5] < n || f[8] !== at)) || (R.scoring === 'whole' && f[3] === 2) || (title && top) || (top && !off && [a, b].some(p => p.id === o.champ))) bad('rounds', `${title} ${top} ${f}`);
  /* the record book knows how both were ranked going in */
  const tags = [b, a].map(p => C.log(W, p.id)[0].tag); if (book.on && (before !== false && tags.join() !== before || fresh.some((x, i) => x !== (tags[i] === '')) || !off && tags.includes('C') !== !!(title && had != null && !fresh[[a.id, b.id].indexOf(had)]))) bad('rank at the time', `${title} ${tags} ${before} ${fresh}`);
};
/* No endless rematches, and hype that stays what it is: looking changes nothing, halls are never overfull, and tickets only sell for shows that exist. */
const hypes = { rows: [], re: 0, n: 0 };
{ const show = C.show; C.show = function (W, o) { const c = o.card; show(W, o); const p = o.past[0]; if (!c.list.length) return;      // everybody pulled out, so there was no show
  if (!p || p[0] !== c.no || !p[3] || !(p[3][3] > 0 && p[3][3] <= p[3][2]) || !(p[3][4] >= 1 && p[3][4] <= 100)) bad('attendance', `${o.name} ${JSON.stringify(p && p[3])}`); else if (book.on) hypes.rows.push([o.tier, p[3][4], p[3][3] / p[3][2], p[3][3]]); }; }
function hype(W, at) {
  const was = C.pack(W);
  for (const o of W.orgs) if (o.card) {
    const c = o.card, g = C.gate(W, o), h = C.halls(o); if (!(g.sold >= 0 && g.sold <= g.cap) || !(g.hype >= 1 && g.hype <= 100) || !g.hall.startsWith(g.city) || h.length !== 3 || h[0][3] >= h[1][3] || h[1][3] >= h[2][3]) bad('seats', `${at} ${o.name} ${JSON.stringify(g)}`);
    for (const x of c.list) { const q = C.hype(W, o, x), s = C.series(W, o, W.people[x.a], W.people[x.b]); if (!(q.n >= 1 && q.n <= 100) || (x.title && !x.done && !q.why.includes('The title is on the line'))) bad('hype', `${at} ${JSON.stringify(q)}`); if (!x.done) { hypes.n++; if (s) { hypes.re++; if (s.n > 2 || c.week - s.week < 10) bad('another rematch', `${at} ${o.name} ${s.n} ${W.week - s.week}`); } } }
  }
  if (C.pack(W) !== was) bad('looking at the hype changed the world', at);
}
/* Every format can be simulated, and the long one is never shorter. */
for (const [k, f] of Object.entries(MMA.FORMATS)) for (const r of [f.rounds, f.long]) {
  const p = MMA.QUICK.pace[r.join()], sum = a => a.reduce((x, y) => x + y, 0);
  if (!p || p[1].length !== r.length + (r === f.rounds && f.extra ? 1 : 0) || Math.abs(sum(p[1]) - 1) > .011 || sum(f.long) < sum(f.rounds)) bad('format', `${k} ${r}`);
}
/* A save from before formats: everybody picks one, the same every time it is opened, and nothing changes where you are signed. */
function refit(W) {
  const old = JSON.parse(C.pack(W)), mine = W.me == null ? null : W.people[W.me].org; for (const o of old.orgs) delete o.form;
  const text = JSON.stringify(old), [a, b] = [C.unpack(text), C.unpack(text)];
  if (C.pack(a) !== C.pack(b)) bad('formats differ each time', at0(W));
  for (const o of a.orgs) {
    const r = C.rules(o), ok = C.formats(o.tier, o.rules.venue === 'ring').some(x => x[0] === o.form);
    if (o.id === mine ? r.rounds.join() !== Array(3).fill(o.tier === 1 ? 180 : 300).join() || r.scoring !== 'must' || r.extra : !ok) bad('format for an old save', `${o.name} ${o.form}`);
  }
}
/* To a file and back: the same career, and a damaged file is turned away. */
function transfer(W) {
  const file = C.toFile(W), back = C.fromFile(file.text);
  if (!/^text-mma-[a-z0-9-]+\.json$/.test(file.name)) bad('file name', file.name);
  if (back.error || C.pack(back.W) !== C.pack(W)) bad('career does not survive the file', `${at0(W)} ${back.error}`);
  for (const [why, f] of Object.entries({
    'not json': () => 'hello', 'other json': () => '[1,2]', 'empty': () => '', 'cut short': t => t.slice(0, t.length * .7), 'other game': t => t.replace('text-mma', 'chess'), 'newer': t => t.replace('"v":2', '"v":3'),
    'no fighter': t => { const x = JSON.parse(t); x.career.me = null; return JSON.stringify(x); }, 'lost person': t => { const x = JSON.parse(t); delete x.career.people[x.career.orgs[0].m[0]]; return JSON.stringify(x); },
    'nonsense on the scale': t => { const x = JSON.parse(t); if (x.career.my.body) x.career.my.body.fat = 'a lot'; else x.career.cls = 99; return JSON.stringify(x); }, 'no such class': t => { const x = JSON.parse(t); x.career.cls = 'giant'; return JSON.stringify(x); },
    'nonsense in the contract': t => { const x = JSON.parse(t); if (x.career.my.deal) x.career.my.deal.n = 'many'; else x.career.my.deals = [{ org: -1 }]; return JSON.stringify(x); }, 'text for money': t => { const x = JSON.parse(t); x.career.my.cash = 'lots'; return JSON.stringify(x); }, 'no stats': t => { const x = JSON.parse(t); x.career.people[x.career.orgs[0].m[0]].s = null; return JSON.stringify(x); }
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
/* Selling a fight: everything once, three things and a face-off at most, and the hype goes up by what it says. */
function sell(W, r, at) {
  const b = W.my.fight, can = C.canSell(W), late = b.week <= W.week; if (!can.length) return;
  /* one story at a time: kind words and insults never stand side by side, unless the opponent started it */
  const tone = C.tone(b), jab = C.provoked(W), before = C.pack(W); for (const q of can) { const s = C.suits(W, q); if (!(s.mul > .4 && s.mul < 1.9) || (tone === 'bad' && /good words|like you/.test(s.why)) || (s.warn && !s.why)) bad('what suits you', `${at} ${q} ${JSON.stringify(s)}`); } if (C.pack(W) !== before) bad('looking at what to say changed the world', at);
  if (can.some(q => MMA.SELL[q].answer) !== jab || can.some(q => !MMA.SELL[q].answer && MMA.SELL[q].tone && tone && MMA.SELL[q].tone !== tone)) bad('two stories at once', `${at} ${tone} ${can}`);
  const k = r.pick(can), x = C.myBout(W), was = x && (x.tk || 0), dice = W.my.cash, got = C.sell(W, k);
  if (!got || got[0] !== k || !(got[1] > 0) || C.canSell(W).includes(k) || b.sell.filter(y => !MMA.SELL[y[0]].late && !MMA.SELL[y[0]].answer).length > MMA.SELL_MOST || b.sell.length > MMA.SELL_MOST + 2 || (!MMA.SELL[k].answer && !!MMA.SELL[k].late !== late)) bad('selling a fight', `${at} ${k} ${JSON.stringify(b.sell)}`);
  if (/\{|undefined/.test(got[2] + got[3]) || !got[3]) bad('words with a gap', `${at} ${got}`);
  if (x && Math.abs(x.tk - was - got[1]) > .2) bad('selling a fight', `${at} ${k} ${was} ${x.tk} ${got[1]}`); if (W.my.cash > dice || W.my.cash < 0 || C.sell(W, k)) bad('selling twice', at);
  hypes.sold = hypes.sold || {}; hypes.sold[k] = (hypes.sold[k] || 0) + 1;
}
/* Weight: bodies stay bodies, nobody eats themselves out of reason, and the scale is the same for everybody. */
const scales = { n: 0, miss: 0, foe: 0, off: 0, refused: 0, title: 0 };
function weigh(W, r, at) {
  const my = W.my, b = my.fight, c = C.cls(W), p = C.me(W), o = C.org(W, b.org), foe = W.people[b.foe];
  if (!c) { if (C.mustWeigh(W) || C.weighIn(W) || C.fightConfig(W).fighters.some(f => f.body)) bad('weight in a world without classes', at); return true; }
  const q = C.cuts(W), had = o.champ, title = b.title, lon = p.lon, cash0 = my.cash, deal = my.deal && my.deal.left, how = r.pick(['easy', 'hard', 'all']), dice = W.rng.s; if (!C.mustWeigh(W) || C.cuts(W).lb !== q.lb || W.rng.s !== dice) bad('looking at the scale', at);
  const t = C.weighIn(W, how), odds = (q.list.find(x => x.k === how) || {}).odds; scales.n++;
  if (!t || C.mustWeigh(W) || C.weighIn(W, how)) { bad('weigh-in', at); return true; }
  if (t.in > t.lb + .5 || t.night < t.in - 1 || t.drain < 0 || t.drain > 2 || (t.over ? t.in !== q.limit + t.over : t.in > q.limit) || (!q.over && t.drain) || p.lon > lon || (odds === 0 && !t.over) || (odds === 1 && t.over)) bad('the scale', `${at} ${JSON.stringify(t)} ${odds} limit ${q.limit} over ${q.over} body ${lon} to ${p.lon}`);
  const most = C.limit(W, title); if (t.foe.over ? t.foe.in !== most + t.foe.over : t.foe.in > c.limit) bad('their weight', `${at} ${title} ${JSON.stringify(t.foe)}`);
  /* whoever made weight decides: half of the purse, or no fight */
  const alone = t.over && !t.foe.over, free = !t.over && t.foe.over;
  if (!!t.fine !== !!(alone && !t.gone) || (t.fine && Math.abs(t.fine - b.pay / 2) > 10) || !!t.gone !== !!(alone && !my.fight) || t.bonus || !!t.ask !== !!free || (free && !(t.half > 0)) || !!t.said !== !!alone) bad('the choice after missing weight', `${at} ${JSON.stringify(t)}`);
  if (t.over) { scales.miss++; if (!p.miss) bad('missed weight and nobody remembers', at); } else if (p.miss) bad('made weight and still blamed', at); if (t.foe.over) scales.foe++;
  if (title && (t.over || t.foe.over)) { scales.title++; if (had != null && (had === p.id ? t.over : t.foe.over) && o.champ != null) bad('kept the title without making weight', at); if (b.title && t.over && b.no !== p.id) bad('can win the title after missing weight', at); }
  const called = who => { const x = my.off; if (my.fight || p.bk || foe.bk || !x || x.by !== who || x.foe !== foe.id || (o.card && o.card.list.some(y => y.a === p.id || y.b === p.id)) || (my.deal && my.deal.left !== deal)) bad('called off on the scale', `${at} ${who} ${JSON.stringify(x)}`); };
  if (t.gone) { scales.gone = (scales.gone || 0) + 1; if (my.cash !== cash0) bad('paid without a fight', at); called('foe'); return false; }
  if (t.ask) { const V = C.unpack(C.pack(W)); if (!C.mustDecide(V)) bad('the choice is not kept', at); C.fightConfig(V); if (C.mustDecide(V) || !V.my.fight.wt.bonus) bad('a fight without an answer', at);
    if (r.chance(.3)) { const due = C.goHome(W), got = C.sendHome(W); scales.refused++; if (got !== due || my.cash !== cash0 + due || C.sendHome(W) || C.takeHalf(W)) bad('sent home', at); called('me'); return false; }
    if (C.takeHalf(W) !== t.half || t.bonus !== t.half || C.mustDecide(W) || C.takeHalf(W) || C.sendHome(W)) bad('taking half', at); }
  const f = C.fightConfig(W).fighters[b.red ? 0 : 1].body; if (f.drain !== t.drain || f.size !== C.size(W, p)) bad('the body in the fight', at);
  return true;
}
function body(W, at) {
  const c = C.cls(W), x = W.my.body; if (!c) return; const lb = x.lean + x.fat, f = C.fatness(x), s = C.size(W, C.me(W));
  if (!(lb > c.limit * (c.id === 'heavy' ? .62 : .85) && lb < c.limit * (c.id === 'heavy' ? 1.35 : 1.5)) || !(f > .05 && f < .33) || !(s >= -1.6 && s <= 1.6)) bad('a body out of reason', `${at} ${c.name} ${lb} ${f} ${s}`);
}
/* Contracts: always one while you are somewhere, talks that never make an offer worse, and money that adds up. */
const ink = { signed: 0, early: 0, renew: 0, paid: 0, poor: 0, matched: 0, held: 0, over: 0, free: 0, fin: 0, busy: 0, yes: 0, less: 0, no: 0, last: 0, walk: 0, clauses: {} };
function contract(W, at) {
  const p = C.me(W), my = W.my, d = my.deal; if (p.ret) return;
  if ((p.org != null) !== !!d || (d && (d.org !== p.org || !(d.left >= 0 && d.left <= d.n) || d.c.fee))) bad('no contract where you fight', `${at} ${p.org} ${JSON.stringify(d)}`);
  if (d && C.overdue(W) && (my.fight || my.offers.length)) bad('a fight after the last one', at); if (p.org == null && !my.deals.length) bad('nobody at all wants you', at);
  for (const x of my.deals) { const o = C.org(W, x.org), same = x.org === p.org; if (!o || !(x.n >= 1 && x.n <= MMA.DEALS.most) || !(x.pay > 0) || !(x.room >= 0) || (x.kind === 'new') === same || (x.kind === 'early') !== (same && d.left > 0) || (p.org != null && !same && !C.overdue(W) && o.tier <= C.orgOf(W, p).tier) || (C.owed(W, x) > 0 && (same || C.overdue(W) || (d.c.out && o.tier > C.orgOf(W, p).tier)))) bad('a strange contract offer', `${at} ${JSON.stringify(x)} ${JSON.stringify(d)}`); }
}
function wish(W, r, d) { let t = { n: d.n, pay: d.pay, sign: d.sign, raise: d.raise, c: { ...d.c } }; for (let i = r.int(1, 6); i > 0; i--) { if (r.chance(.4)) { const k = r.pick(C.clausesFor(W, d)); if (t.c[k]) delete t.c[k]; else t.c[k] = 1; } else t = C.nudge(W, d, t, r.pick(['n', 'pay', 'sign', 'raise']), r.chance(.75) ? 1 : -1) || t; } return t; }
function sign(W, r, at) {
  const my = W.my, p = C.me(W), d = r.pick(my.deals), o = C.org(W, d.org), was = p.org, of = p.of, seat = o.m.indexOf(p.id);
  for (let g = 0; g < 5 && d.tries > 0 && my.deals.includes(d) && r.chance(.7); g++) {
    const t = wish(W, r, d); if (C.sameTerms(t, d)) continue; const look = C.pack(W); C.hint(W, d, t); C.leverage(W, o, p); C.clausesFor(W, d); if (C.pack(W) !== look) bad('looking at a contract changed the world', at);
    const before = C.asked(W, d, d), ask = C.asked(W, d, t), room = d.room, tries = d.tries, got = C.bargain(W, d, t), after = C.asked(W, d, d); ink[got]++;
    if (!got || (got === 'yes') !== (ask <= room) || (got === 'yes' ? !C.sameTerms(d, t) || d.tries : d.tries >= tries) || (got !== 'yes' && after < before - 1e-6) || after > room + 1e-6 && after > before + 1e-6 || (got === 'less' && after <= before) || !d.say || /undefined/.test(d.say) || (got === 'walk') === my.deals.includes(d) || (got === 'walk' && (d.kind !== 'new' || d.stay))) bad('talks', `${at} ${got} ${before} ${ask} ${after} room ${room} ${JSON.stringify(d)}`);
  }
  if (!my.deals.includes(d)) return;
  if (d.tries === 0 && C.bargain(W, d, wish(W, r, d))) bad('talks after the last word', at);
  const owed = C.owed(W, d), bonus = C.signing(W, d), cash = my.cash, left = my.deal && my.deal.left, ok = C.canSign(W, d), over = was != null && C.overdue(W), got = C.signWith(W, d);
  if (!ok) { ink.poor++; if (got || my.cash !== cash || p.org !== was) bad('signed without the money', at); return; }
  ink.signed++; if (owed) ink.paid++; if (d.kind !== 'new') ink[d.kind]++; for (const k in my.deal.c) ink.clauses[k] = (ink.clauses[k] || 0) + 1;
  if (got === 'matched') { ink.matched++; if (!over || p.org !== was || p.of !== of || my.deal.n !== d.n || my.cash < cash) bad('matched', at); }
  else if (got !== 'signed' || p.org !== d.org || my.cash !== cash + bonus - owed || my.cash < 0 || Math.abs(my.pay - d.pay) > 1e-9 || my.deal.left !== d.n + (d.kind === 'early' ? left : 0) || (d.kind === 'new' ? p.of !== 0 : p.of !== of || o.m.indexOf(p.id) !== seat)) bad('signing', `${at} ${got} ${cash} ${bonus} ${owed} ${my.cash} ${JSON.stringify(my.deal)}`);
  if (my.deals.length || o.m.length > T[o.tier].size + 1) bad('after signing', at);
}
/* Everybody else lives by the same rules: a contract wherever they fight, one fight less every time, a raise after a win, and nobody fights without one. */
const paper = { fights: 0, bought: 0, clause: 0, over: 0, level: 0, matched: 0, back: 0, again: 0, dropped: 0, held: 0 };
function papers(W, at) {
  for (const o of W.orgs) for (const id of o.m) { const p = W.people[id], d = p.deal; if (id === W.me ? d : !d || !(d.n >= 1 && d.left >= 0 && d.left <= d.n && d.pay > 0) || d.c.fee || (o.tier === 6 && d.c.out) || Object.keys(d.c).some(k => !MMA.CLAUSES[k])) bad('everybody has a contract', `${at} ${p.n} ${JSON.stringify(d)}`); }
  for (const id in W.people) { const p = W.people[id]; if (p.org == null && p.deal) bad('a contract with nobody', `${at} ${p.n}`); }
}
{ const fought = C.fought, hire = C.hire, renew = C.renew, release = C.release; let renewing = false;
  C.fought = function (W, o, p, won, belt) {
    const d = p.deal, left = d && d.left, pay = d && d.pay; if (!d || left <= 0) bad('a fight without a contract', `${o.name} ${p.n} ${left}`); fought.call(this, W, o, p, won, belt); paper.fights++; if (!d) return;
    const held = belt && d.c.champ && left - 1 < 3; if (held) paper.held++; if (d.left !== (held ? 3 : left - 1) || (won ? d.pay < pay : d.pay !== pay)) bad('a fight that does not count', `${left} ${d.left}`);
  };
  C.hire = function (W, o, p) {
    const old = C.orgOf(W, p), d = p.deal, fee = old ? C.quitFee(W, { org: o.id }, p) : 0, up = old && o.tier > old.tier, yes = hire.call(this, W, o, p);
    if (old && !up && d.left > 0) bad('taken out of a contract at the same level', p.n); if (old && d.left > 0 && !d.c.out && !fee) bad('leaves for nothing', p.n); if (!yes && !(d.left <= 0 && d.c.match && p.org === old.id)) bad('matched without the right to', p.n);
    paper[!yes ? 'matched' : !old ? 'back' : fee ? 'bought' : d.left > 0 ? 'clause' : up ? 'over' : 'level']++; if (!p.deal || p.deal === d) bad('moves without a new contract', p.n); return yes;
  };
  C.release = function (W, p) { if (renewing) paper.dropped++; return release.call(this, W, p); };
  C.renew = function (W, early) { const open = W.orgs.flatMap(o => o.m.map(id => W.people[id])).filter(p => p.deal && p.deal.left <= 0 && !p.bk); renewing = true; renew.call(this, W, early); renewing = false; if (!early) for (const p of open) { if (p.deal && p.deal.left <= 0) bad('fought out and nothing signed', p.n); if (p.deal) paper.again++; } }; }
/* What a fight does to a contract. */
function count(W, L, deal, left, show, at) {
  const my = W.my, held = L.newChamp && deal.c.champ && left - 1 < 3, fin = deal.c.fin && L.won && (L.how === 'KO' || L.how === 'SUB'); if (held) ink.held++; if (L.fin) ink.fin++; if (L.over) ink.free++;
  if (!!L.fin !== !!fin || !!L.held !== !!(held && !L.cut && !C.me(W).ret)) bad('a clause that does nothing', `${at} ${JSON.stringify(L)}`);
  if (L.cut || L.over || C.me(W).ret) { if (my.deal && !C.me(W).ret) bad('a contract without a fighter', at); return; }
  if (my.deal !== deal || deal.left !== (held ? 3 : left - 1) || (L.won ? my.pay < show : my.pay !== show)) bad('fights left', `${at} ${left} ${deal.left} ${show} ${my.pay}`); if (!deal.left) { ink.over++; if (!my.deals.length) bad('over and nobody to talk to', at); }
}
/* Careers from before contracts had terms go on, and may still leave for a higher tier. A promise of fights is kept, and hard bargaining pays off but not without limits. */
function oldDeals() {
  const W = make(4 * 31), r = new MMA.RNG(5); C.begin(W, { n: 'A B', c: 1, from: C.prospect(r, 'boxing'), build: 0 }); const first = C.pack(W); C.signWith(W, W.my.deals[0]);
  const V = JSON.parse(C.pack(W)); delete V.my.deal; V.my.deals = [{ org: W.orgs.find(o => o.tier === 2).id, pay: 1.1, until: W.week + 8 }, { org: W.orgs.find(o => o.tier === 6).id, pay: 1, until: W.week + 8 }];
  const X = C.unpack(JSON.stringify(V)); if (!X.my.deal || !X.my.deal.c.out || X.my.deals.some(d => !d.base || C.owed(X, d)) || C.pack(C.unpack(C.pack(X))) !== C.pack(X) || C.fromFile(C.toFile(X).text).error) bad('a contract from before', JSON.stringify(X.my.deal));
  W.my.deal.c.busy = 1; W.my.deal.idle = 11; const cash = W.my.cash, offers = C.offersFor; C.offersFor = () => []; let g = 0; while (g++ < 30 && W.my.earned === 0) { W.my.hole = null; C.advance(W, 1); W.my.offers = []; } C.offersFor = offers; if (!(W.my.earned > 0)) bad('no fights and no money', `${cash} ${W.my.cash}`); else ink.busy++;
  let better = 0, n = 0; for (let i = 0; i < 60; i++) { const Y = C.unpack(first); Y.rng.s = i * 2654435761 >>> 0; Y.my.deals = Y.my.deals.map(d => Object.assign(C.draft(Y, C.org(Y, d.org), 'new', d.until), { stay: 1 })); for (const d of Y.my.deals.slice()) { const start = d.pay; for (let g = 0; g < 4 && d.tries; g++) { const t = C.nudge(Y, d, d, 'pay', 1); if (!t) break; C.bargain(Y, d, t); } n++; if (d.pay > start + 1e-9) better++; if (d.pay > start * 1.35) bad('too much money for somebody new', `${start} ${d.pay}`); if (!Y.my.deals.includes(d)) bad('a first contract that is gone', i); } }
  if (better < n * .2 || better > n * .95) bad('asking for more', `${better} of ${n}`);
}
/* Hurt while getting ready: out without a black mark, and only then. */
function notBlamed(W, kind, at) {
  const x = W.my.off, foe = W.people[x.foe], sub = x.sub != null && W.people[x.sub], o = C.org(W, x.org); tally(kind); if (sub) tally('somebody steps in');
  if (!x.what || !(x.until > W.week) || !x.say || !foe || (sub && sub === foe) || (o.card && o.card.list.some(y => !y.done && (y.a === W.me || y.b === W.me))) || C.me(W).bk) bad('out hurt', `${at} ${kind} ${JSON.stringify(x)}`);
}
function hurtInCamp(W, r, at) {
  const my = W.my, b = my.fight, h = C.excuse(W), o = C.org(W, b.org);
  if (!h) { if (C.withdraw(W) || my.fight !== b) bad('pulls out hurt without being hurt', at); return; }
  if (b.wt || h.until <= W.week || (b.at != null && !(h.at >= b.at))) bad('an old injury as an excuse', `${at} ${JSON.stringify(h)}`);
  if (r.chance(.4)) { tally('fights on hurt'); return; }
  const was = JSON.stringify([my.no, my.wait, my.cash, my.deal, o.champ, C.me(W).org, C.me(W).elo]), foe = W.people[b.foe];
  if (!C.withdraw(W) || my.fight) bad('cannot pull out hurt', at);
  if (JSON.stringify([my.no, my.wait, my.cash, my.deal, o.champ, C.me(W).org, C.me(W).elo]) !== was) bad('pulling out hurt is punished', at);
  if (foe.bk && !(o.card && o.card.list.some(y => y.a === foe.id || y.b === foe.id))) bad('left without an opponent', at);
  notBlamed(W, 'pulls out hurt', at);
}
/* One whole career, making all sorts of choices. */
function career(W, seed, out) {
  const r = new MMA.RNG(seed), from = C.prospect(r, r.pick(Object.keys(MMA.BACKGROUNDS))), name = `Test Player${seed}`;
  const p = C.begin(W, { n: name, c: r.int(0, 14), from, build: r.int(-1, 1) }), my = W.my, at = `world ${W.seed} career ${seed}`;
  if (Math.abs(C.age(W, p) - 18) > .01) bad('starting age', at);
  if (!my.deals.length || my.deals.some(d => C.org(W, d.org).tier !== 1)) bad('starting tier', at);
  if (C.known(W, p)) bad('talent known before the first fight', at);
  sign(W, r, at); if (p.org == null) C.signWith(W, my.deals[0]);
  let life = 100, fights = 0, width = 99;
  const past = {};
  for (let n = 0; !p.ret; n++) {
    if (n > 3000) { bad('career never ends', at); break; }
    const o = C.orgOf(W, p);
    if (my.deals.length && !my.fight && (!o || r.chance(C.overdue(W) ? .8 : .5))) sign(W, r, at); contract(W, at);
    if (my.offers.length > 2 || my.offers.some(x => !x.kind || !x.why || !(x.pay > 0) || x.week <= W.week || x.until <= W.week)) bad('offer makes no sense', `${at} ${JSON.stringify(my.offers)}`);
    const now = C.orgOf(W, p);
    for (const x of my.offers) { const c = now.champ; if (x.title !== (c == null ? x.kind === 'For the vacant title' : c === p.id || c === x.foe)) bad('title fight without a champion', `${at} ${x.kind}`); tally(x.kind); }
    /* saying no: remembered, and too often costs the belt or the contract */
    if (!my.fight && my.offers.length === 1 && r.chance(.12)) {
      const x = my.offers[0], held = now.champ === p.id, was = my.no || 0; C.refuse(W, x);
      if (x.soft ? (my.no || 0) !== was : held ? was + 1 >= 2 && now.champ === p.id : was + 1 >= 3 ? p.org != null : my.no !== was + 1) bad('saying no', `${at} ${was} ${my.no}`);
    }
    if (!my.fight && my.offers.length && r.chance(.85)) { const x = r.pick(my.offers), foe = W.people[x.foe]; if (foe.org !== p.org || foe.ret || foe === p) bad('offer', at); C.accept(W, x); }
    if (my.fight) hurtInCamp(W, r, at);
    if (my.fight && r.chance(.02)) { const was = my.no || 0, org = p.org, champ = C.orgOf(W, p).champ === p.id; C.walkOut(W); if (p.org === org && !champ && my.no !== was + 2) bad('walking out costs nothing', at); }
    my.gym = [4, 3, 2, 1, 0].find(g => my.cash >= MMA.GYMS[g].fee * 20); my.level = r.pick(['light', 'normal', 'hard']); my.focus = r.int(-1, 7); if (my.body) { if (r.chance(.15)) my.eat = r.pick(['auto', 'auto', ...Object.keys(MMA.EATING)]); my.food = my.cash > 9000 ? 2 : my.cash > 1500 ? 1 : 0; body(W, at); }
    /* half of them sell their fights */
    if (my.fight && seed % 2 && r.chance(.7)) sell(W, r, at);
    const slow = n % 9 > 5, s0 = p.s.slice(), w0 = W.week, why = C.advance(W, slow ? 1 : my.fight ? 60 : 4), G = C.gains(W);
    if (slow) {                                                                         // a week at a time: one week goes by, and the arrows look back a month
      past[w0] = s0; const was = G && past[W.week - G.weeks]; tally('single week');
      if (W.week - w0 > 1 || !p.ret && W.week > w0 && (!G || G.weeks < 1 || G.weeks > 4 || was && G.by.some((x, i) => Math.abs(x - (p.s[i] - was[i])) > .051))) bad('one week of training', `${at} ${W.week - w0} ${JSON.stringify(G)}`);
    } else
    if (!p.ret && W.week > w0) { if (!G || G.weeks !== W.week - w0 || G.by.some((x, i) => Math.abs(x - (p.s[i] - s0[i])) > .051)) bad('training gains', `${at} ${JSON.stringify(G)}`); else for (const x of G.by) tally(x > 0 ? 'gain' : x < 0 ? 'loss' : 'even'); }
    if (my.cash < 0) bad('money', `${at} ${my.cash}`);
    if (why === 'hurt' && !my.fight && my.off && my.off.by === 'doc' && my.off.week === W.week) notBlamed(W, 'not cleared', at);
    if (why === 'fight') {
      if (seed % 2) sell(W, r, at);
      const belt = C.orgOf(W, p).champ; if (my.fight.title ? belt != null && belt !== p.id && belt !== my.fight.foe : belt === p.id || belt === my.fight.foe) bad('title on the line without the champion', at);
      const bout = C.myBout(W), slot = C.slot(C.org(W, my.fight.org).card, bout); sum0.places[slot] = (sum0.places[slot] || 0) + 1;
      if (!weigh(W, r, at)) continue;
      const cfg = C.fightConfig(W), K = cfg.crowd; if (!K || !K.hall || !(K.sold > 0 && K.sold <= K.cap) || K.love.length !== 2 || K.love.some(x => !(x >= .05 && x <= 1))) bad('crowd for the fight', `${at} ${JSON.stringify(K)}`);
      const b = my.fight, F = new MMA.Fight(cfg), carried = cfg.fighters[b.red ? 0 : 1].carry.length, harms = F.f[b.red ? 0 : 1].harms.length;
      if (carried !== harms) bad('injury not carried into the fight', `${at} ${carried} ${harms}`);
      F.skipToEnd(); if (!F.result) { bad('fight without a result', at); break; }
      const n0 = p.w + p.l + p.d, warned = C.onTheLine(W, p), cash = my.cash, deal = my.deal, left = deal.left, show = my.pay, L = C.settle(W, F); fights++;
      count(W, L, deal, left, show, at);
      if (!L.gate || L.gate[1] > L.gate[2] || !(L.extra >= 0 && L.extra <= L.pay * .65) || my.cash !== cash + L.pay || !(Math.abs(p.buzz || 0) <= 14)) bad('ticket sales', `${at} ${JSON.stringify(L.gate)} ${L.extra} ${L.pay} ${p.buzz}`);
      hypes.gate = (hypes.gate || 0) + (L.extra > 0 ? 1 : 0);
      if (L.cut && ((!warned || L.won) && !/^missing weight/.test(L.cut) || p.org != null || my.deal)) bad('let go without a warning', `${at} ${L.cut}`);
      if (typeof L.word !== 'string' || /\{|undefined/.test(L.word) || (L.word && !b.sell)) bad('the last word', `${at} ${L.word}`); if (L.word) tally('last word');
      if (L.cut) tally('let go');
      if (!L.cut && !p.ret && /LLLL$/.test(p.run || '')) bad('kept after four losses in a row', at);
      if (p.w + p.l + p.d !== n0 + 1 || (L.won && F.result.winner !== (b.red ? 0 : 1))) bad('record', at);
      if (b.no === p.id && L.newChamp) bad('won the title after missing weight', at);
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
    if (n % 10 === 0) { table(W, at); moves(W, at); opinions(W, at); hype(W, at); }
    for (const x of my.offers) { const old = (my.said || []).slice(-12), fresh = !x.says, dice = W.rng.s, s = C.coachOn(W, x); if (!s || s !== C.coachOn(W, x) || W.rng.s !== dice) bad('what the coach says', `${at} ${s}`); if (fresh && old.some(l => s.startsWith(l))) bad('the coach repeats a line', `${at} ${s}`); }
    if (n === 60) { transfer(W); refit(W); files++; }
    if (!p.ret && C.age(W, p) > 30 && r.chance(.004)) C.end(W, 'Enough.');
  }
  if (C.log(W, p.id).length !== p.w + p.l + p.d || p.w + p.l + p.d !== fights) bad('fights on record', `${at} ${C.log(W, p.id).length} ${fights}`);
  if (seed % 3 === 0) { transfer(W); files++; }                                        // a finished career can move too
  sound(W, at + ' after'); C.verdict(W, p); C.scoutText(W, p);
  out.push({ age: C.age(W, p, p.ret), top: p.top, fights });
}
/* Nobody climbs far past the one they beat, and a plan of your own is used, kept and survives a broken save. */
function climbs() {
  const W = make(5 * 31), apply = C.apply; let n = 0;
  C.apply = function (W, o, a, b, res, title, no) {
    const old = C.ranking(W, o), few = old.filter(p => p.of).length < 8, top = o.champ, x = old.indexOf(a), y = old.indexOf(b), out = apply.call(C, W, o, a, b, res, title, no);
    if (title) return out; const now = C.ranking(W, o);
    for (const [p, was, other, won] of [[a, x, y, res.win === 0], [b, y, x, res.win === 1]]) { n++; const at = now.indexOf(p); if (won ? at > was || (!few && at < Math.min(was, other) - 16) || (p.of === 1 && !few && was > 6 && at < 4) || (p.of > 2 && old[other].id !== top && other < was && was - other < 4 && at > now.indexOf(p === a ? b : a)) || !out.up.concat(out.down).every(t => typeof t === 'string' && !/undefined|NaN/.test(t)) : res.win !== 2 && p.of > 1 && at < was - 1 || at < 0) bad('a strange climb', `${was} against ${other} to ${at}, ${JSON.stringify(res.how)} ${won}`); }
    return out;
  };
  try {
    C.begin(W, { n: 'A B', c: 1, from: C.prospect(new MMA.RNG(3), 'boxing'), build: 0 }); C.signWith(W, W.my.deals[0]); let g = 0, fights = 0;
    while (g++ < 400 && fights < 6 && !C.me(W).ret) {
      if (!W.my.fight && W.my.deals.length && !C.orgOf(W, C.me(W))) C.signWith(W, W.my.deals[0]);
      if (!W.my.fight && W.my.offers.length) {
        C.accept(W, W.my.offers[0]); const q = C.plan(W), dice = W.rng.s, all = q.counsel.advise(q.game);
        if (q.mine || !MMA.fixGame(q.game) || JSON.stringify(C.plan(W).game) !== JSON.stringify(q.game) || W.rng.s !== dice) bad('the plan of the coach', g);
        for (const k in all) for (const x of all[k]) if (!MMA.fixGame(q.counsel.choose(q.game, k, x.id)) || (x.gap === 0 && ![q.game.off, q.game.def, ...Object.values(q.game.offSubs), ...Object.values(q.game.defSubs)].includes(x.id))) bad('a choice in the plan', `${k} ${x.id} ${x.gap}`);
        W.my.fight.plan = q.counsel.choose(q.game, 'off', 'kicks');
        const V = C.unpack(C.pack(W)); if (!C.plan(V).mine || C.plan(V).game.off !== 'kicks') bad('a plan does not last', g);
        for (const junk of [7, 'x', {}, { off: 'kicks' }, { ...W.my.fight.plan, off: '__proto__' }, { ...W.my.fight.plan, defSubs: null }]) { V.my.fight.plan = junk; if (C.plan(V).mine) bad('a broken plan', JSON.stringify(junk)); }
      }
      if (C.advance(W, 4) === 'fight') { const red = W.my.fight.red, F = new MMA.Fight(C.fightConfig(W)); if (F.f[red ? 0 : 1].openers.off !== 'kicks') bad('the plan is not used', g); F.skipToEnd(); C.settle(W, F); fights++; }
    }
    if (n < 200 || fights < 3) bad('too little to check in climbs', `${n} ${fights}`);
  } finally { C.apply = apply; }
}
/* A career from before the ranking was a list: it gets sorted out on loading, once, and the arrows start from there. */
function oldRanks() {
  const W = make(9 * 31); C.begin(W, { n: 'A B', c: 1, from: C.prospect(new MMA.RNG(3), 'boxing'), build: 0 }); C.signWith(W, W.my.deals[0]); let g = 0; while (g++ < 30) { W.my.offers = []; C.advance(W, 4); }
  const V = JSON.parse(C.pack(W)); V.places = 1; for (const o of V.orgs) { o.m.reverse(); o.m.forEach((id, i) => { V.people[id].lim = 800 + i; V.people[id].low = 700; }); }
  const X = C.unpack(JSON.stringify(V)), text = C.pack(X); if (C.pack(C.unpack(text)) !== text) bad('old rankings', 'not the same twice');
  for (const o of X.orgs) { const list = C.ranking(X, o), m = C.moves(X, o); if (list.some(p => p.lim != null || p.low != null || (m[p.id] && m[p.id].by))) bad('old rankings', `${o.name} keeps old marks`); if (list.slice(1, 5).some(p => p.of === 1) && list.filter(p => p.of > 1).length > 5) bad('old rankings', `${o.name} has one win in the top five`); }
}
/* The chance on the button is the real one, and harder cuts are safer and cost more. */
function chances() {
  const W = make(2 * 31), from = C.prospect(new MMA.RNG(3), 'boxing'); C.begin(W, { n: 'A B', c: 1, from, build: 1 }); C.signWith(W, W.my.deals[0]); let g = 0;
  while (!W.my.fight && g++ < 90) { if (W.my.offers.length) C.accept(W, W.my.offers[0]); else C.advance(W, 4); } while (W.my.fight.week > W.week && g++ < 90) C.advance(W, 60);
  const lim = C.limit(W, W.my.fight.title), keep = JSON.stringify([W.my.fight, W.my.body, C.me(W).lon]), home = C.orgOf(W, C.me(W)), foe = W.people[W.my.fight.foe], card = JSON.stringify(home.card);
  for (const pct of [.03, .045, .06, .085, .12]) {
    W.my.body.fat = lim / (1 - pct) - W.my.body.lean; const fat = W.my.body.fat, list = C.cuts(W).list; let last = null;
    for (const x of list) {
      if (last && (x.odds < last.odds || x.drain < last.drain && x.odds > .5 && last.odds > .5)) bad('a harder cut is not harder', `${pct} ${JSON.stringify(list)}`); last = x; let n = 0;
      for (let i = 0; i < 300; i++) { const [b, body, lon] = JSON.parse(keep); W.my.fight = b; W.my.body = { ...body, fat }; C.me(W).lon = lon; delete C.me(W).miss; home.card = JSON.parse(card); foe.bk = C.me(W).bk = 1; W.my.off = null; W.rng.s = (i * 2654435761 + pct * 1e6) >>> 0; const t = C.weighIn(W, x.k); if (!t.over) n++; else if (!(t.over >= .5 && t.over < lim * .15)) bad('missed by a strange amount', `${pct} ${x.k} ${t.over}`); }
      if (Math.abs(n / 300 - x.odds) > .1) bad('the chance is not the real one', `${pct} ${x.k} says ${x.odds}, is ${n / 300}`);
    }
  }
}
/* News from 1.13.0 said pounds. */
function kilos() {
  const old = make(7), say = ['A B misses weight by 3.5 pounds for X 1.', 'A B misses weight by half a pound for X 1.', 'A B will not fight C D, who missed weight by 2 lb.', 'A B misses weight by 1 kg for X 1.']; old.news = say.map(text => ({ w: 1, text, big: 1, org: null }));
  if (C.unpack(C.pack(old)).news.map(x => x.text.match(/by (.*?)( for|\.$)/)[1]).join() !== '1.6 kg,0.2 kg,0.9 kg,1 kg') bad('pounds in old news', C.unpack(C.pack(old)).news.map(x => x.text).join());
}
/* Coaches: right more often than not, never the same line twice, and a new style keeps the person. */
function coaches() {
  const r = new MMA.RNG(3), all = [...MMA.VERDICTS.flat(), ...Object.values(MMA.TRAITS).flat(2), ...MMA.ODDS.flat(), ...Object.values(MMA.WATCH).flat(), ...Object.values(MMA.HOLES).flat(), ...MMA.NOTAPE, ...Object.values(MMA.AGAIN).flat(), ...MMA.BELT, ...MMA.FIT.flat()];
  for (const s of MMA.STATS) if (!(MMA.WATCH[s.key] || []).length || !(MMA.HOLES[s.key] || []).length) bad('coach lines', s.key);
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
  sound(W, at); papers(W, at); scouts(W); sum.years.push(W.years.length);
  if (W.years.length < 35 || W.years.length > 55 || C.year(W) !== 2027) bad('history length', `${at} ${W.years.length}`);
  for (let t = 1; t <= 6; t++) sum.tiers[t].push(avg(W.orgs.filter(o => o.tier === t).flatMap(o => o.m.map(id => C.ovr(W.people[id])))));
  for (const p of Object.values(W.people)) if (p.drop) sum.drop.push(p.drop);
  if (!W.hall.length) bad('no Hall of Famers', at);
  /* the same seed makes the same world, and a saved world goes on like the original */
  if (i % 6 === 0 && C.pack(make(W.seed)) !== C.pack(W)) bad('not the same world twice', at);
  for (const o of W.orgs) for (const id of o.m) { const q = W.people[id]; if (id !== W.me && id !== o.champ && !q.bk && /LLLL$/.test(q.run || '') && W.week - q.last > 4) bad('loser kept too long', `${o.name} ${q.n}`); }
  const copy = C.unpack(C.pack(W)); book.on = true; for (let n = 0; n < 60; n++) C.tick(W); book.on = false; for (let n = 0; n < 60; n++) C.tick(copy);
  if (C.pack(W) !== C.pack(copy)) bad('save does not continue the same', at); papers(W, at);
  if (i % 6 === 1) { const X = JSON.parse(C.pack(W)); for (const id in X.people) delete X.people[id].deal; const Y = C.unpack(JSON.stringify(X)); papers(Y, at + ' from before'); if (C.pack(C.unpack(C.pack(Y))) !== C.pack(Y)) bad('old world with new contracts', at); for (let n = 0; n < 30; n++) C.tick(Y); papers(Y, at + ' later'); }
  for (let k = 0; k < (i % 6 === 0 ? 3 : 1); k++) { career(W, i * 10 + k, sum.careers); W.me = null; W.my = null; }
  sum.size.push(C.pack(W).length);
}
const blank = () => ({ years: [], drop: [], careers: [], size: [], fights: [], kinds: {}, tiers: [0, [], [], [], [], [], []] });
if (!isMainThread) { const sum = blank(); if (!workerData) { coaches(); kilos(); chances(); climbs(); oldRanks(); oldDeals(); } for (let i = workerData; i < WORLDS; i += PARTS) run(i, sum); sum.paper = paper; sum.fights = book.all; sum.told = told; sum.tables = tables; sum.reads = reads; sum.signed = signed; const off = f => { const q = guesses.filter(f).map(g => g[0]); return [q.length, q.reduce((n, x) => n + x, 0), q.reduce((n, x) => n + Math.abs(x), 0), q.filter(x => Math.abs(x) < .6).length]; }; sum.guess = { young: off(g => g[1] < 21), grown: off(g => g[1] > 25), small: off(g => g[1] < 21 && g[2] < 3), big: off(g => g[1] < 21 && g[2] > 4) }; sum.kinds = kinds; sum.files = files; sum.events = sum0; sum.ink = ink; sum.scales = scales; sum.hypes = hypes; parentPort.postMessage({ sum, problems }); }
else {
  const all = blank(); let left = PARTS;
  for (let p = 0; p < PARTS; p++) new Worker(__filename, { workerData: p }).on('error', e => { console.error(e); process.exit(1); }).on('message', m => {
    for (const k in m.problems) (problems[k] = problems[k] || []).push(...m.problems[k]);
    for (const k of ['years', 'drop', 'careers', 'size', 'fights']) all[k].push(...m.sum[k]);
    (all.signed = all.signed || []).push(...m.sum.signed); all.guess = all.guess || {}; for (const k in m.sum.guess) all.guess[k] = m.sum.guess[k].map((x, n) => x + ((all.guess[k] || [])[n] || 0));
    for (let t = 1; t <= 6; t++) all.tiers[t].push(...m.sum.tiers[t]);
    all.files = (all.files || 0) + m.sum.files; all.told = all.told || {}; all.tables = all.tables || {}; for (const k in m.sum.tables) all.tables[k] = (all.tables[k] || 0) + m.sum.tables[k]; all.reads = all.reads || { n: 0, in: 0, odds: [0, 0, 0, 0, 0], real: [0, 0, 0, 0, 0] }; all.reads.n += m.sum.reads.n; all.reads.in += m.sum.reads.in; for (const k of ['odds', 'real']) m.sum.reads[k].forEach((x, i) => { all.reads[k][i] += x; }); for (const k in m.sum.told) all.told[k] = (all.told[k] || 0) + m.sum.told[k];
    all.paper = all.paper || {}; for (const k in m.sum.paper) all.paper[k] = (all.paper[k] || 0) + m.sum.paper[k];
    for (const k in m.sum.kinds) all.kinds[k] = (all.kinds[k] || 0) + m.sum.kinds[k];
    (all.events = all.events || []).push(m.sum.events); (all.hypes = all.hypes || []).push(m.sum.hypes); all.ink = all.ink || { clauses: {} }; all.scales = all.scales || {}; for (const k in m.sum.ink) if (k !== 'clauses') all.ink[k] = (all.ink[k] || 0) + m.sum.ink[k]; for (const k in m.sum.ink.clauses) all.ink.clauses[k] = (all.ink.clauses[k] || 0) + m.sum.ink.clauses[k]; for (const k in m.sum.scales) all.scales[k] = (all.scales[k] || 0) + m.sum.scales[k];
    if (--left) return;
    const add = k => all.events.reduce((t, e) => { for (const x in e[k]) t[x] = (t[x] || 0) + e[k][x]; return t; }, {}), sizes = Object.entries(add('cards')).map(([k, n]) => [...k.split(':').map(Number), n]), total = sizes.reduce((t, x) => t + x[2], 0);
    const mean = t => { const s = sizes.filter(x => x[0] === t); return s.reduce((n, x) => n + x[1] * x[2], 0) / s.reduce((n, x) => n + x[2], 0); }, thin = sizes.filter(x => x[1] < 4).reduce((n, x) => n + x[2], 0) / total, seen = all.events.reduce((n, e) => n + e.watched, 0);
    if (!seen || thin > .03 || [1, 2, 3, 4, 5, 6].some(t => mean(t) < 5)) bad('cards too thin', `${seen} ${thin}`);
    console.log(`Events: ${total} shows, fights per card by tier ${[1, 2, 3, 4, 5, 6].map(t => mean(t).toFixed(1)).join(' ')}, ${(thin * 100).toFixed(1)}% with fewer than 4. ${seen} fights watched. Your place: ${Object.entries(add('places')).map(x => x.join(' ')).join(', ')}.`);
    for (const k in all.paper) if (!all.paper[k]) bad('contracts of others: never happens', k); console.log('Contracts of others:', Object.entries(all.paper).map(x => x.join(' ')).join(', ') + '.');
    const tiers = all.tiers.slice(1).map(avg);
    if (tiers.some((v, t) => t && v < tiers[t - 1] + 3)) bad('higher tiers are not better', tiers.map(v => v.toFixed(1)).join());
    if (Math.max(...all.drop) - Math.min(...all.drop) < 8) bad('everyone ages alike', '');
    if (Math.max(...all.size) > 2.4e6) bad('save too big', Math.max(...all.size));
    const top = all.careers.filter(c => c.top === 6).length; if (top > all.careers.length * .8 || !top) bad('the climb is too easy or impossible', `${top} of ${all.careers.length} reached tier 6`);
    if (!all.files) bad('career files', 'never tested');
    /* matchmaking: close in the ranking, real contenders, few repeats, and a style you can tell from the results */
    const part = (a, f) => a.filter(f).length / a.length, fights = all.fights.filter(f => !f.title), safe = s => avg(fights.filter(f => f.safe != null && f.style === s).map(f => f.safe));
    const M = { gap: avg(fights.map(f => f.gap)), contender: part(all.fights.filter(f => f.title), f => f.at <= 5), again: part(fights, f => f.again), clash: part(fights.filter(f => f.hot), f => f.cold), star: safe('Star builder'), deep: safe('Sink or swim') };
    if (M.gap > .2 || M.contender < .8 || M.again > .01 || M.clash > .12 || M.star < M.deep + .04) bad('matchmaking', JSON.stringify(M));
    for (const k of ['rose', 'fell', 'stayed', 'up', 'down', 'same', 'back', 'first']) if (!all.told[k]) bad('ranking change never seen', k);
    const Q = all.tables, rate = { odd: Q.odd / Q.n, top: Q.top / Q.n, high: Q.high / Q.first };
    if (!(Q.n > 300 && Q.first > 300) || rate.odd > .6 || rate.top > .15 || rate.high > .12) bad('rankings that make no sense', JSON.stringify(rate));
    console.log(`Rankings: ${Q.n} looked at, only losses above an unbeaten fighter ${rate.odd.toFixed(2)} a list, only losses in the top 5 ${rate.top.toFixed(2)} a list, one win and top 5 ${(100 * rate.high).toFixed(0)}%.`);
    console.log('Ranking changes:', Object.entries(all.told).map(x => x.join(' ')).join(', '));
    const R = all.reads, hit = R.in / R.n, real = R.real.map((x, i) => x / R.odds[i]);
    if (hit < .75 || hit > .98 || real.some((x, i) => !(x > (i ? real[i - 1] + .05 : 0)))) bad('the coach does not know', `${hit} ${real}`);
    console.log(`Coaches: ${R.n} looks, right about the overall ${(hit * 100).toFixed(0)}% of the time. Real chance from a long shot to easy: ${real.map(x => (x * 100).toFixed(0) + '%').join(' ')}.`);
    /* signings: every taste gets more of what it looks for than the others do */
    const G = Object.fromEntries(Object.entries(all.guess).map(([k, [n, sum, abs, exact]]) => [k, { lean: sum / n, off: abs / n, exact: exact / n }]));
    if (Math.abs(G.young.lean) > 1 || G.young.off < 3 || G.young.off > 8 || G.young.exact > .2 || G.grown.off > G.young.off * .6 || G.big.off > G.small.off * .85) bad('scouts', JSON.stringify(G));
    const want = { 'Young talent': 'up', 'Proven winners': 'win', 'Big names': 'draw', Finishers: 'fin', 'Home crowd': 'home', 'Second chances': 'old' }, told = [];
    for (const [t, k] of Object.entries(want)) { const mine = all.signed.filter(x => x.taste === t), a = avg(mine.map(x => x[k])), b = [2, 3, 4, 5, 6].reduce((n, l) => { const own = mine.filter(x => x.tier === l).length, rest = all.signed.filter(x => x.tier === l && x.taste !== t); return n + (own && rest.length ? own / mine.length * avg(rest.map(x => x[k])) : 0); }, 0);      // against others of the same level
      told.push(`${t} ${a.toFixed(2)} against ${b.toFixed(2)}`); if (!(a > b * 1.04)) bad('a taste that changes nothing', told[told.length - 1]); }
    console.log(`Signings: ${all.signed.length}. ${told.join(', ')}. Scouts miss by ${G.young.off.toFixed(1)} under 21 and ${G.grown.off.toFixed(1)} over 25; small organizations ${G.small.off.toFixed(1)}, big ones ${G.big.off.toFixed(1)}.`);
    const never = ['Title shot', 'Title defense', 'For the vacant title', 'Title eliminator', 'Their prospect', 'Building you up', 'Loser leaves', 'Step up', 'Way back', 'Defend your place', 'Crowd pleaser', 'Ranking fight', 'Short notice', 'Rematch', 'pulls out hurt', 'not cleared', 'fights on hurt', 'somebody steps in'].filter(k => !all.kinds[k]);
    if (never.length) bad('kinds of offers never made', never.join());
    const tops = part(all.fights, f => f.top); if (tops < .02 || tops > .2) bad('contender fights', tops);
    console.log(`Matchmaking: ${all.fights.length} bookings, ${(tops * 100).toFixed(1)}% contender fights, ${(M.contender * 100).toFixed(0)}% of title fights with a top contender, prospects expected to win ${(M.star * 100).toFixed(0)}% for star builders and ${(M.deep * 100).toFixed(0)}% for sink or swim.`, Object.entries(all.kinds).sort((a, b) => b[1] - a[1]).map(x => x.join(' ')).join(', '));
    console.log(`${WORLDS} worlds of ${Math.min(...all.years)}-${Math.max(...all.years)} years, ${all.careers.length} careers, ${all.careers.reduce((n, c) => n + c.fights, 0)} fights. Overall by tier ${tiers.map(v => v.toFixed(0)).join(' ')}. ${top} careers reached tier 6. Careers end at ${avg(all.careers.map(c => c.age)).toFixed(1)}. ${all.files} careers moved by file. Biggest save ${(Math.max(...all.size) / 1e6).toFixed(2)} MB.`);
    /* hype: bigger shows sell more, full halls happen but not every night, and people rarely meet twice */
    const H = all.hypes.flatMap(h => h.rows), n = k => all.hypes.reduce((s, h) => s + (h[k] || 0), 0), by = [1, 2, 3, 4, 5, 6].map(t => avg(H.filter(h => h[0] === t).map(h => h[3]))), cut = H.map(h => h[1]).sort((a, b) => a - b)[H.length >> 1], full = a => avg(a.map(h => h[2])), out = part(H, h => h[2] >= .985), re = n('re') / n('n');
    const soldOnce = all.hypes.reduce((s, h) => { for (const k in h.sold) s[k] = (s[k] || 0) + h.sold[k]; return s; }, {});
    if (by.some((v, i) => i && v < by[i - 1] * 1.2) || full(H.filter(h => h[1] > cut)) < full(H.filter(h => h[1] <= cut)) + .04 || out < .1 || out > .6 || re > .03 || Object.keys(MMA.SELL).some(k => !soldOnce[k]) || !n('gate')) bad('hype and tickets', JSON.stringify([by, out, re, soldOnce]));
    console.log(`Hype: people per show by tier ${by.map(v => Math.round(v)).join(' ')}, ${(out * 100).toFixed(0)}% sold out, ${(re * 100).toFixed(1)}% of fights are rematches, ${Object.values(soldOnce).reduce((a, b) => a + b, 0)} fights sold by you.`);
    /* contracts: everything happens somewhere, and a missed weight calls off some fights but not most */
    const I = all.ink, Z = all.scales, rare = Object.keys(I).filter(k => k !== 'clauses' && k !== 'poor' && !I[k]).concat(Object.keys(MMA.CLAUSES).filter(k => k !== 'fee' && !I.clauses[k]));
    if (rare.length) bad('never seen in contracts', rare.join()); if (!Z.gone || Z.gone > (Z.miss - Z.foe * 0) * .45 || !Z.refused) bad('called off on the scale', JSON.stringify(Z));
    const { clauses: cl, ...kinds } = I; console.log(`Contracts: ${Object.entries(kinds).map(x => x.join(' ')).join(', ')}. Clauses: ${Object.entries(cl).map(x => x.join(' ')).join(', ')}. Scale: ${Object.entries(Z).map(x => x.join(' ')).join(', ')}.`);
    for (const k in problems) console.log(`FAIL ${k} ×${problems[k].length}:`, [...new Set(problems[k])].slice(0, 5));
    console.log(Object.keys(problems).length ? 'FAILED' : 'All checks passed.');
    process.exit(Object.keys(problems).length ? 1 : 0);
  });
}
