/*
 * Career mode: the events. Every organization holds a show every couple of months and announces the card weeks before: main event on top, undercard at the bottom.
 * o.next is the week of the next show and o.ev its number. Once announced it is o.card = { no, week, stop, list: [{ a, b, title, top, done }] }, main event first, a in the red corner. `top` marks a contender fight.
 * `stop` means that somebody wants to be there, so time waits. o.past keeps the last shows: [[number, week, [[a, b], ...]], ...].
 * Your own fight is on the card like any other. Fights nobody watches are decided by C.quick; a watched one is the real engine, and what you see is what happened.
 */
(function (MMA) {
  const C = MMA.Career, clamp = MMA.clamp, T = MMA.TIERS, LEAD = C.LEAD = 5, KEEP = 6;
  C.gap = o => T[o.tier].gap + o.id % 3 - 1;
  C.cardSize = o => Math.max(4, Math.round(T[o.tier].size * 2.9 * C.gap(o) / 104));
  const has = (x, p) => x.a === p.id || x.b === p.id;
  const spoken = W => new Set(W.my ? W.my.offers.map(x => x.foe) : []);                  // waiting for your answer

  /* ---------- putting a card together ---------- */
  /* Adds a fight. The champion gets the red corner, and otherwise the better ranked one. Title on top, then whatever sells. */
  function enter(W, o, p, q, title, top) {
    const order = C.ranking(W, o), at = x => order.indexOf(W.people[x]), [a, b] = order.indexOf(p) <= order.indexOf(q) ? [p, q] : [q, p];
    a.bk = b.bk = 1;
    o.card.list.push({ a: a.id, b: b.id, title: title ? 1 : 0, top: top && !title ? 1 : 0, done: 0 });
    const worth = x => (x.title ? 1e4 : x.top ? 40 : 0) + C.draw(W.people[x.a]) + C.draw(W.people[x.b]) - 4 * (at(x.a) + at(x.b)) - (W.people[x.a].of ? 0 : 40) - (W.people[x.b].of ? 0 : 40);
    o.card.list = o.card.list.map(x => [x, worth(x)]).sort((x, y) => y[1] - x[1]).map(x => x[0]);
  }
  C.book = function (W, o) {
    C.tidy(W, o);
    const at = o.next, v = C.view(W, o), my = W.my, mine = my && my.fight && my.fight.org === o.id && my.fight.week === at ? my.fight : null, asked = spoken(W);
    const ready = v.order.filter(p => p.id !== W.me && p.out <= at && !p.bk && !asked.has(p.id) && C.bound(p)), can = new Set(ready), champ = o.champ == null ? null : W.people[o.champ];
    let card = [];
    if (champ) {
      const rival = v.line.find(p => can.has(p)), first = v.line[0], soon = first && first !== rival && first.id !== W.me && v.b.rank > 1 && first.out <= at + C.gap(o) && at - o.lastTitle < 22;   // worth waiting for
      if (can.has(champ) && rival && !soon && at - o.lastTitle >= (v.info.get(rival.id).at <= 5 ? 12 : 26) && !C.holdTitle(W, o, v.line, o.lastTitle, 1, 21)) card = [champ, rival];
    } else { const all = v.line.filter(p => can.has(p)).slice(0, 5), two = all.slice(0, 1).concat(all.slice(1).filter(p => C.may(W, o, all[0], p, true, at)).slice(0, 1)); if (two.length === 2 && !C.holdTitle(W, o, v.line, o.vac, 2, 12)) card = two; }
    const rest = C.pairs(v, ready.filter(p => p !== champ && !card.includes(p)), C.cardSize(o) - (card.length ? 1 : 0) - (mine ? 1 : 0), at);
    o.card = { no: o.ev, week: at, stop: 0, list: [] };
    if (mine) enter(W, o, C.me(W), W.people[mine.foe], mine.title, mine.top);
    if (card.length) enter(W, o, card[0], card[1], true);
    for (const [a, b] of rest) enter(W, o, a, b, false, C.isTop(v, a, b));
    if (!o.card.list.length && (W.me == null || W.people[W.me].org !== o.id)) { o.card = null; o.next++; return; }      // nobody is ready yet, so the show is a week later
    C.lend(W); C.findHall(W, o);
  };
  /* You said yes after the card was announced. */
  C.addMine = function (W) { const b = W.my.fight, o = C.org(W, b.org); if (o.card && o.card.week === b.week) enter(W, o, C.me(W), W.people[b.foe], b.title, b.top); C.lend(W); };
  /* Somebody cannot make it. Gives back who is left without an opponent. */
  C.scratch = function (W, o, p) {
    const i = o && o.card ? o.card.list.findIndex(x => !x.done && has(x, p)) : -1;
    if (i < 0) return null;
    const [x] = o.card.list.splice(i, 1), q = W.people[x.a === p.id ? x.b : x.a];
    p.bk = q.bk = 0;
    return q;
  };
  /* Finds them somebody else, if there is anybody. A champion only defends the title. */
  C.replace = function (W, o, q, title) {
    const v = C.view(W, o), asked = spoken(W), held = q.id === o.champ, can = v.order.filter(x => x !== q && x.id !== W.me && x.id !== o.champ && !x.bk && x.out <= o.card.week && !asked.has(x.id) && C.bound(x) && C.may(W, o, q, x, held, o.card.week));
    const r = held || (title && o.champ == null) ? v.line.find(x => can.includes(x)) : can.map(x => [x, C.value(v, q, x)]).sort((x, y) => y[1] - x[1]).map(x => x[0])[0];
    if (r) enter(W, o, q, r, held || (title && o.champ == null), C.isTop(v, q, r));
    return r || null;
  };
  /* Training camps go wrong: now and then somebody gets hurt after the card is out. */
  function fallout(W, o) {
    const r = W.rng, card = o.card, left = card.week - W.week, open = card.list.filter(x => x.a !== W.me && x.b !== W.me);
    if (left < 1 || !open.length || !r.chance(.06)) return;
    const x = r.pick(open), p = W.people[r.chance(.5) ? x.a : x.b];
    p.out = card.week + r.int(4, 14);
    const q = C.scratch(W, o, p), y = C.canStepIn(W, o, q, left) && !x.title && r.chance(.7) ? null : C.replace(W, o, q, x.title);
    if (!y && !x.title && C.canStepIn(W, o, q, left)) W.my.hole = q.id;
    if (o.tier === 6 || x.title) C.news(W, `${p.n} is hurt and out of ${o.name} ${card.no}. ${y ? `${y.n} steps in against ${q.n}.` : `${q.n} has no opponent.`}`, o.tier, o.id);
  }

  /* ---------- the night itself ---------- */
  /* What your place on the card is called. */
  C.slot = function (card, x) { const i = card.list.indexOf(x), n = card.list.length; return i === 0 ? 'Main event' : i === 1 ? 'Co-main event' : i < Math.min(5, Math.ceil(n * .6)) ? 'Main card' : 'Undercard'; };
  /* Shows that are on right now and wait for somebody: you fight there, or you came to watch. */
  C.tonight = W => W.orgs.filter(o => o.card && o.card.week <= W.week);
  const waits = (W, o) => o.card.stop || (W.my && W.my.fight && W.my.fight.org === o.id && W.my.fight.week <= W.week);
  const isMine = (W, x) => W.me != null && W.my && W.my.fight && (x.a === W.me || x.b === W.me);
  C.isMine = isMine;
  /* The next one to walk out, from the bottom of the card up. */
  C.nextBout = card => { for (let i = card.list.length - 1; i >= 0; i--) if (!card.list[i].done) return card.list[i]; return null; };
  C.decide = function (W, o, x) { if (x.done || isMine(W, x)) return; x.done = 1; C.bout(W, o, W.people[x.a], W.people[x.b], !!x.title, !!x.top, x.no); };
  /* The same two people on the same night always give the same fight, so closing the page halfway changes nothing. */
  C.watchConfig = function (W, o, x) {
    const make = p => ({ name: p.n, background: p.bg, stats: C.stats(p), subs: C.stanceSubs(W, p), body: C.body(W, p, o.card.week), carry: [] }), seed = ((W.seed * 31 + o.id) * 131 + o.card.no * 7919 + x.a * 65537 + x.b * 257) % 2147483647;
    return { fighters: [make(W.people[x.a]), make(W.people[x.b])], rules: C.rules(o, x.title || x.top), seed: Math.abs(Math.round(seed)) + 1, career: true, billing: C.billing(o, x), crowd: C.crowd(W, o, [W.people[x.a], W.people[x.b]]), ranks: [x.a, x.b].map(id => C.rankTag(W, W.people[id])), tape: [x.a, x.b].map(id => C.card(W, W.people[id], C.cls(W) && C.cutOf(W, W.people[id], o.card.week))) };
  };
  C.billing = (o, x, b = {}) => `${o.name} ${x ? `${o.card.no}, ${C.slot(o.card, x).toLowerCase()}` : b.ev}${(x || b).title ? ', for the title' : (x || b).top ? ', contender fight' : ''}`;
  /* A finished fight from the engine, in the words the record books use. */
  C.outcome = function (F) {
    const q = F.result, how = /KO/.test(q.method) ? 'KO' : q.method === 'Submission' ? 'SUB' : q.method === 'Draw' ? 'Draw' : 'DEC';
    return { win: q.winner == null ? 2 : q.winner, how, detail: how === 'KO' || how === 'SUB' ? q.detail : '', round: q.round, sec: Math.round(q.time) };
  };
  C.witness = function (W, o, x, F) {
    if (x.done) return;
    const two = [W.people[x.a], W.people[x.b]]; x.done = 1;
    C.apply(W, o, two[0], two[1], C.outcome(F), !!x.title, x.no);
    two.forEach((p, i) => { const f = F.f[i]; p.out = Math.max(p.out, W.week + 7 + Math.round(f.dmg.head / 10) + f.harms.length * 6); });
  };
  /* Decides what is left and closes the book on the show. */
  C.show = function (W, o) {
    const card = o.card; C.doors(W, o); C.scales(W, o);
    for (let i = card.list.length - 1; i >= 0; i--) C.decide(W, o, card.list[i]);
    if (card.list.length) o.past.unshift([card.no, card.week, card.list.filter(x => x.done).map(x => (x.miss ? [x.a, x.b, x.miss] : [x.a, x.b])), [card.ven[2], card.ven[0], card.ven[3], card.gate[1], card.gate[0]]]); o.past.length = Math.min(o.past.length, KEEP);
    o.card = null; o.ev++; o.next = Math.max(card.week + C.gap(o), W.week + 1);
  };
  /* A week of shows. */
  C.shows = function (W) {
    for (const o of W.orgs) {
      if (o.card) { fallout(W, o); C.talk(W, o); } else if (o.next - W.week <= LEAD) C.book(W, o);
      if (o.card && o.card.week <= W.week) { C.doors(W, o); C.scales(W, o); }
      if (o.card && o.card.week <= W.week && !waits(W, o)) C.show(W, o);
    }
  };
  C.closeNight = W => { for (const o of W.orgs) if (o.card && o.card.week <= W.week) C.show(W, o); };
  /* The result of one fight on a card, from the record book. */
  C.resultOf = (W, o, week, a, b) => { for (let i = W.fights.length - 1; i >= 0 && W.fights[i][0] >= week; i--) { const f = W.fights[i]; if (f[0] === week && f[6] === o.id && f[1] === a && f[2] === b) return f; } return null; };

  /* Worlds from before there were cards get a calendar. A fight you already signed for, or are thinking about, keeps its date. */
  C.calendar = function (W) {
    const p = W.me == null ? null : W.people[W.me], my = W.my;
    for (const o of W.orgs) {
      o.card = null; o.past = [];
      const own = my && p && my.fight && my.fight.org === o.id ? my.fight : null, asked = my && p && !own && p.org === o.id ? my.offers : [];
      o.next = own ? Math.max(own.week, W.week) : asked.length ? Math.max(...asked.map(x => x.week)) : W.week + 2 + (o.id * 5) % C.gap(o);
      if (own) { own.ev = o.ev; own.week = o.next; } for (const x of asked) x.week = o.next;
      if (own && own.week <= W.week) { C.book(W, o); C.doors(W, o); }                    // fight week is now
    }
    for (const o of W.gone) o.past = [];
    W.v = 2;
  };
})(globalThis.MMA = globalThis.MMA || {});
