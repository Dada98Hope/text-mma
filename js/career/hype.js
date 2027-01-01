/*
 * Career mode: hype. Every fight on a card has some, for reasons people would recognize, and it grows while the fighters talk.
 * Together the fights make the Event Hype. That decides which hall the organization books and how many seats are sold.
 * On a card: card.ven = [city, number in MMA.NATIONS, hall, seats], card.luck, and for every fight x.tk (points from talking). card.gate = [hype, sold] is
 * fixed on the night. In o.past a show keeps [hall, city, seats, sold, hype] at the end.
 * Yours: fight.sell = [[what, points, answer]], my.foes = { id: bad blood }, my.mic = how often you did each thing, my.busy = weeks of training given away, and p.buzz = what your name gained by it.
 */
(function (MMA) {
  const C = MMA.Career, clamp = MMA.clamp, V = MMA.VOICES, KEYS = Object.keys(V), SUM = KEYS.reduce((n, k) => n + V[k].share, 0), NORM = MMA.USUAL_NAME;
  const mix = (...n) => { let h = 2166136261; for (const x of n) { h = Math.imul(h ^ (x | 0), 16777619); h ^= h >>> 13; } return ((h >>> 0) % 99991) / 99991; };      // the same numbers always give the same answer, from 0 to 1

  /* ---------- who they are ---------- */
  const voiceOf = id => { let at = mix(id, 977) * SUM; for (const k of KEYS) { at -= V[k].share; if (at < 0) return k; } return 'plain'; };
  const MINE = { trash: 'talk', shove: 'talk', respect: 'kind', finish: 'show', workout: 'show', media: 'show', stare: 'cold' };
  /* A fighter's personality. Yours is what you have done so far, and nothing before that. */
  C.voice = function (W, p) {
    if (p.id !== W.me) return voiceOf(p.id);
    const n = {}; for (const k in (W.my && W.my.mic) || {}) n[MINE[k]] = (n[MINE[k]] || 0) + W.my.mic[k];
    const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
    return best && best[1] >= 2 ? best[0] : '';
  };
  /* What a personality adds to a name that already wins. */
  C.charm = p => (p.you ? p.buzz || 0 : 9 * (V[voiceOf(p.id)].mic - .45) * Math.min(1, p.w / 6));
  C.fameText = p => MMA.NAMES_SELL.find(x => C.draw(p) < x[0])[1];

  /* ---------- between two people ---------- */
  /* Bad blood, 0 to 100. Yours comes from what you said. Everybody else's comes from who they are and where they meet. */
  C.feud = function (W, a, b) {
    if (a.id === W.me || b.id === W.me) return (W.my && W.my.foes && W.my.foes[a.id === W.me ? b.id : a.id]) || 0;
    const h = Math.max(V[voiceOf(a.id)].heat, V[voiceOf(b.id)].heat), luck = mix(Math.min(a.id, b.id), Math.max(a.id, b.id), 31);
    return luck < h * .3 ? Math.round(30 + 200 * luck) : 0;
  };
  const star = (p, t) => clamp(42 + .85 * (C.draw(p) - NORM[t]), 8, 100);
  /* How much people want to see a fight, 0 to 100, and why, best reason first. */
  C.hype = function (W, o, x) {
    const a = W.people[x.a], b = W.people[x.b], t = o.tier, [hi, lo] = [star(a, t), star(b, t)].sort((p, q) => q - p), why = [], add = (n, text) => { if (n) why.push([n, text]); return n; }, s = C.series(W, o, a, b), feud = C.feud(W, a, b), at = o.card && o.card.ven ? o.card.ven[1] : -1;
    let n = .6 * hi + .28 * lo;
    if (hi >= 68) why.push([(hi - 55) / 3, `${C.last((star(a, t) >= star(b, t) ? a : b).n)} sells tickets`]);
    if (x.title) n += add(14, 'The title is on the line'); else if (x.top) n += add(6, 'The winner should be next in line for the title');
    if (s) n += add(s.n > 1 ? 13 : 8, s.n > 1 ? 'The third fight between them, and it is one win each' : 'They have met before, and it is not settled');
    if (feud) n += add(Math.round(2 + feud / 10), 'There is bad blood');
    for (const p of [a, b]) if (p.st >= 3) n += add(Math.min(6, p.st), `${C.last(p.n)} has won ${p.st} in a row`);
    if (a.w > 2 && b.w > 2 && a.ko + a.sb > a.w * .6 && b.ko + b.sb > b.w * .6) n += add(4, 'Two finishers');
    if (a.c !== b.c) for (const p of [a, b]) if (p.c === at) n += add(4, `${C.last(p.n)} fights in front of the home crowd`);
    if (a.c === b.c && o.tier > 2 && x.top) n += add(3, `The best of ${MMA.NATIONS[a.c].name}`);
    const talk = x.tk || 0; n += talk; if (talk > 4) why.push([talk, talk > 9 ? 'Everybody is talking about it' : 'The talking has started']);
    return { n: Math.round(clamp(n, 1, 100)), why: why.sort((p, q) => q[0] - p[0]).map(w => w[1]) };
  };

  /* ---------- the whole night ---------- */
  const WEIGHT = [.5, .2, .11, .07, .04];
  /* Event Hype, 0 to 100: the main event counts for half, and the rest of the card for the other half. */
  C.eventHype = function (W, o) {
    const c = o.card; if (c.gate) return c.gate[0];
    const list = c.list.map(x => C.hype(W, o, x).n); if (!list.length) return 0;
    const rest = list.slice(WEIGHT.length), low = rest.length ? rest.reduce((a, b) => a + b, 0) / rest.length : 30;
    let n = WEIGHT.reduce((s, w, i) => s + w * (list[i] == null ? 25 : list[i]), 0) + .08 * low;
    if (c.no % 50 === 0) n += 8;                                                       // a round number is a party
    return Math.round(clamp(n * 1.08, 1, 100));
  };
  /* Tickets wanted, next to what fills the usual hall. The whole world watches the very biggest nights. */
  const pull = (h, t) => { const d = h - MMA.USUAL_HYPE[t]; return Math.exp(d / (t === 6 && d > 0 ? 9 : 25)); };
  const hall = (o, city, nation, size) => {
    const v = MMA.HALLS[o.tier][size], k = mix(nation, MMA.NATIONS[nation].cities.indexOf(city), o.tier, size);
    return [city, nation, `${city} ${v.names[Math.floor(k * v.names.length)]}`, Math.round((v.lo + (v.hi - v.lo) * (k * 7 % 1)) / 10) * 10];
  };
  const homeOf = o => MMA.NATIONS.findIndex(n => n.name === o.nation);
  /* The three halls an organization uses at home. */
  C.halls = o => [0, 1, 2].map(s => hall(o, o.city, homeOf(o), s));
  /* They book the hall when the card is announced, by how big they think it will be. Bigger organizations travel. */
  C.findHall = function (W, o) {
    const c = o.card, k = n => mix(W.seed, o.id, c.no, n), far = o.tier === 6 && k(1) < .5, nation = far ? Math.floor(k(2) * MMA.NATIONS.length) : homeOf(o), cities = MMA.NATIONS[nation].cities;
    const city = !far && (o.tier < 3 || k(3) < .4) ? o.city : cities[Math.floor(k(4) * cities.length)];
    c.luck = Math.round((.88 + .24 * k(5)) * 100) / 100; c.ven = hall(o, city, nation, 1);
    const want = pull(C.eventHype(W, o) + 3, o.tier) * (.92 + .16 * k(6)), big = o.tier === 6 ? 2.7 : 1.4;
    c.ven = hall(o, city, nation, want > big ? 2 : want < .55 ? 0 : 1);
  };
  /* Seats: { hype, hall, city, cap, sold, full }. Before the night it is what has been sold so far. */
  const SOON = [1, .84, .7, .58, .46, .36];
  C.gate = function (W, o) {
    const c = o.card, [city, , name, cap] = c.ven, hype = C.eventHype(W, o), base = hall(o, city, c.ven[1], 1)[3], left = Math.max(0, c.week - W.week);
    const sold = c.gate ? c.gate[1] : Math.round(Math.min(cap, Math.max(cap * .12, base * pull(hype, o.tier) * c.luck)) * (left ? SOON[Math.min(left, 5)] : 1));
    return { hype, hall: name, city, cap, sold, left, full: sold >= cap * .985 };
  };
  /* The doors open: from here on the numbers stay what they are. */
  C.doors = function (W, o) { const c = o.card; if (c.gate) return; const g = C.gate(W, o); c.gate = [g.hype, g.full ? g.cap : g.sold]; for (const x of c.list) x.hy = C.hype(W, o, x).n; };
  C.crowd = (W, o, two) => { if (!o.card || !o.card.ven) return null; const g = C.gate(W, o); return { hall: g.hall, cap: g.cap, sold: g.sold, hype: g.hype, love: two && two.map(p => C.love(W, o, p)) }; };
  /* How much a crowd is behind somebody, 0 to 1: their own country, a big name, and how they talk. */
  const LIKED = { talk: -.24, cold: -.12, show: .1, plain: .03, kind: .08, quiet: 0 };
  C.love = (W, o, p) => clamp(.32 + .004 * star(p, o.tier) + (o.card.ven[1] === p.c ? .28 : 0) + (LIKED[C.voice(W, p)] || 0), .05, 1);

  /* ---------- the weeks before ---------- */
  const quote = (W, me, you, k) => MMA.fill(W.rng.pick(V[k].lines.filter((l, i, all) => all.length < 4 || !W.news.slice(0, 40).some(x => x.text.includes(l.split('{you}').pop().slice(-18))))) || V[k].lines[0], { you: C.last(you.n), me: C.last(me.n) });
  /* Everybody else sells their fights too, or does not. */
  C.talk = function (W, o) {
    const r = W.rng, c = o.card; if (c.week <= W.week) return;
    c.list.slice(0, 5).forEach((x, i) => {
      for (const [id, other] of [[x.a, x.b], [x.b, x.a]]) {
        if (id === W.me) continue;
        const p = W.people[id], q = W.people[other], k = voiceOf(id), m = V[k]; if (!r.chance(.1 + .4 * m.mic)) continue;
        x.tk = Math.min(20, Math.round(((x.tk || 0) + r.range(.5, 1.5) + 3 * m.mic) * 10) / 10);
        if (other === W.me && W.my.fight) { W.my.fight.heard = quote(W, p, q, k); if (r.chance(m.heat * .5)) stir(W, id, 15); }
        else if (i === 0 && m.mic > .4 && (o.tier === 6 || (W.me != null && W.people[W.me].org === o.id)) && r.chance(.45)) C.news(W, MMA.fill(r.pick(MMA.HEADLINES[k]), { me: p.n, you: q.n, org: `${o.name} ${c.no}`, line: quote(W, p, q, k) }), o.tier === 6 ? 6 : 5, o.id);
      }
    });
  };
  const stir = (W, id, n) => { const f = W.my.foes = W.my.foes || {}; f[id] = clamp(Math.round((f[id] || 0) + n), 0, 100); if (!f[id]) delete f[id]; };

  /* ---------- you ---------- */
  /* What you can still do for your fight. Each thing once, three in all, and a face-off in fight week. */
  C.canSell = function (W) {
    const b = W.my.fight; if (!b) return [];
    const done = (b.sell || []).map(x => x[0]), late = b.week <= W.week, left = MMA.SELL_MOST - done.filter(k => !MMA.SELL[k].late).length;
    return Object.keys(MMA.SELL).filter(k => !done.includes(k) && (MMA.SELL[k].late ? late && !done.some(d => MMA.SELL[d].late) : !late && left > 0));
  };
  C.sell = function (W, k) {
    if (!C.canSell(W).includes(k)) return null;
    const my = W.my, b = my.fight, S = MMA.SELL[k], r = W.rng, p = C.me(W), foe = W.people[b.foe], v = C.voice(W, foe), o = C.org(W, b.org), x = C.myBout(W);
    /* a bigger name makes a bigger headline, and an opponent who answers makes it last */
    const gain = Math.round(r.range(...S.gain) * (.8 + .4 * star(p, o.tier) / 100) * (k === 'trash' || k === 'shove' ? .85 + .35 * V[v].mic : 1)), list = (MMA.REPLIES[k] || {})[v], say = list ? MMA.fill(r.pick(list), { me: C.last(p.n), you: C.last(foe.n) }) : '';
    const out = [k, gain, say]; b.sell = (b.sell || []).concat([out]);
    if (S.cost) my.busy = Math.round(((my.busy || 0) + S.cost) * 10) / 10;
    if (S.fine) { const fine = Math.round(b.pay * S.fine / 10) * 10; my.cash = Math.max(0, my.cash - fine); b.fine = fine; }
    if (S.heat) stir(W, foe.id, S.heat);
    my.mic = my.mic || {}; my.mic[k] = (my.mic[k] || 0) + 1;
    if (x) { lift(W, b, x); if (o.card.gate && !o.card.list.some(y => y.done)) { delete o.card.gate; C.doors(W, o); } }                 // the last seats go at the door
    return out;
  };
  const points = b => (b.sell || []).reduce((n, x) => n + x[1], 0);
  /* What you said before the card was out counts from the day it is announced. */
  const lift = (W, b, x) => { const all = points(b), more = all - (b.lent || 0); x.tk = Math.round(((x.tk || 0) + more) * 10) / 10; b.lent = all; };
  C.lend = function (W) { const b = W.my && W.my.fight, x = b && C.myBout(W); if (x) lift(W, b, x); };
  /* Your fight is over: what it paid on top, and what people think of you now. Call it before the fight is taken off the books. */
  C.payoff = function (W, { won, lost, how }) {
    const b = W.my.fight, p = C.me(W), o = C.org(W, b.org), x = C.myBout(W), g = x ? C.gate(W, o) : null, hype = x ? x.hy || C.hype(W, o, x).n : 0;
    let n = won ? .3 + hype / 200 : 0;
    for (const [k] of b.sell || []) { const S = MMA.SELL[k]; n += won ? (S.finish && (how === 'KO' || how === 'SUB') ? S.finish : S.win) : lost ? S.lose : 0; }
    p.buzz = Math.round(clamp((p.buzz || 0) + n, -6, 14) * 100) / 100;
    if (W.my.foes && W.my.foes[b.foe]) stir(W, b.foe, -15);
    const extra = g ? Math.round(b.pay * (g.sold / g.cap) * clamp((hype - 35) / 130, 0, .4) / 10) * 10 : 0;
    return { extra, gate: g && [g.hall, g.sold, g.cap, g.hype], hype, buzz: Math.round(n * 10) / 10 };
  };
  /* People forget. */
  C.forget = p => { if (p.buzz) p.buzz = Math.abs(p.buzz) < .05 ? 0 : Math.round(p.buzz * .988 * 1000) / 1000; };
})(globalThis.MMA = globalThis.MMA || {});
