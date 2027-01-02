/*
 * Career mode: the matchmakers. Every organization books the fights that are good for the organization, and your fighter is one of the
 * people on its list. value() says how much it wants a fight. book() in events.js puts the card together with it, and offersFor() is how you get yours.
 */
(function (MMA) {
  const C = MMA.Career, clamp = MMA.clamp, T = MMA.TIERS, KEYS = Object.keys(MMA.BOOKERS);
  const NEED = [0, 62, 66, 70, 75, 80, 86];                 // potential that makes somebody a prospect, by tier
  C.booker = (W, o) => MMA.BOOKERS[KEYS[(o.id * 7 + W.seed) % KEYS.length]];

  /* ---------- who they want to sign ---------- */
  const WANT = Object.keys(MMA.TASTES), tasteOf = (W, o) => WANT[(o.id * 5 + Math.floor(W.seed / 7)) % (o.tier === 6 ? 4 : WANT.length)];      // the best of the world does not need the last two
  C.taste = (W, o) => MMA.TASTES[tasteOf(W, o)];
  /* How much they believe in somebody's future: about 0 for what their level needs, and it stops mattering at 28. */
  C.future = (W, o, p) => clamp(C.guess(W, o, p) - NEED[o.tier], -14, 18) * clamp((28 - C.age(W, p)) / 8, 0, 1);
  /* How well somebody fits what they look for, from about -30 to 60. */
  C.like = function (W, o, p) {
    const n = p.w + p.l + p.d, age = C.age(W, p);
    switch (tasteOf(W, o)) {
      case 'talent': return clamp(4.5 * C.future(W, o, p), -40, 60);
      case 'winners': return clamp(4 * clamp(p.st, -3, 6) + 220 * ((p.w + 2) / (n + 3) - .68), -40, 60);
      case 'names': return clamp(1.6 * (C.draw(p) - 45), -40, 60);
      case 'finishers': return p.w < 2 ? 0 : clamp(110 * ((p.ko + p.sb) / p.w - .55), -30, 50);
      case 'home': return MMA.NATIONS[p.c].name === o.nation ? 60 : -12;
      default: return !n ? 0 : p.org == null ? 60 : age > 30 ? 30 : p.l >= p.w * .6 ? 15 : -5;
    }
  };
  /* Why an offer came, in their words. Empty when it was nothing special. */
  C.pitch = function (W, o, p) {
    if (C.like(W, o, p) < (tasteOf(W, o) === 'chances' ? 25 : 12)) return '';
    return { talent: 'Their scouts see a future in you.', winners: 'They like your record.', names: 'They know you sell tickets.', finishers: 'They love how you finish fights.', home: `They want somebody from ${o.nation}.`, chances: 'They think you deserve another chance.' }[tasteOf(W, o)];
  };

  /* How many tickets somebody sells, 0 to 100: winning, finishing, titles and a name. */
  C.draw = p => clamp(9 * clamp(p.st, 0, 6) + 30 * (p.ko + p.sb) / Math.max(5, p.w) + 7 * Math.min(p.tt, 3) + 5 * Math.min(p.df, 4) + (p.elo - 1000) / 10 + (p.foty ? 10 : 0) + C.charm(p), 0, 100);

  /* Everything a matchmaker knows about the roster today. */
  C.view = function (W, o) {
    const order = C.ranking(W, o), v = { W, o, b: C.booker(W, o), order, info: new Map() };
    order.forEach((p, at) => {
      const age = C.age(W, p);
      v.info.set(p.id, { at, draw: C.draw(p), wins: p.st > 0, slide: p.st <= -2, finisher: p.w > 2 && (p.ko + p.sb) / p.w > .6,
        prospect: age < 26 && C.guess(W, o, p) >= NEED[o.tier] && p.l <= 1 + p.w / 3 && p.st >= 0 && p.id !== o.champ, veteran: age > 31 && p.w + p.l > 14 });
    });
    const c = o.champ == null ? null : W.people[o.champ], near = o.champ == null || (W.week - o.lastTitle > 6 && c.out < W.week + 12 && !c.bk);
    v.line = C.contenders(v);
    v.save = near ? v.line.slice(0, c ? 1 : 2).map(p => p.id) : [];                       // kept fresh for the title
    return v;
  };
  /* A contender fight: two of the best, both winning, and no belt yet. It is fought by the rules of a title fight. */
  C.isTop = (v, p, x) => [p, x].every(y => { const i = v.info.get(y.id); return i && i.at <= 6 && i.wins && y.id !== v.o.champ; });
  const met = (a, b) => (a.met || []).indexOf(b.id);
  /* Everything two people have been through in this organization: { n, week, won: { id: times } }, or nothing if they never met here. */
  const pair = (a, b) => (a < b ? a * 1e7 + b : b * 1e7 + a);
  const note = (W, f) => { let o = W.pairs.get(f[6]); if (!o) W.pairs.set(f[6], o = new Map()); const k = pair(f[1], f[2]), s = o.get(k) || { n: 0, week: 0, won: {} }; s.n++; s.week = f[0]; if (f[3] !== 2) { const id = f[1 + f[3]]; s.won[id] = (s.won[id] || 0) + 1; } o.set(k, s); };
  C.noteFight = note;
  C.series = (W, o, a, b) => { const m = W.pairs.get(o.id); return (m && m.get(pair(a.id, b.id))) || null; };
  /*
   * May they meet again? Once is usually enough. A second fight needs time and a reason, a third one needs a win each, and there is no fourth.
   * Bad blood makes the wait much shorter. For a title: the old champion gets one try at taking it back, and a beaten challenger has to earn it all over again.
   */
  C.may = function (W, o, a, b, title, at = W.week) {
    const s = C.series(W, o, a, b); if (!s) return true;
    const gone = (at - s.week) * (C.feud(W, a, b) >= 30 ? 2.5 : 1), even = (s.won[a.id] || 0) === (s.won[b.id] || 0), x = b.id === o.champ ? a : b, best = a.st > 0 && b.st > 0;
    if (s.n > 2) return false;
    if (s.n === 2) return even && gone >= 78 && (title ? x.st >= 2 : best && a.of > 5 && b.of > 5);
    if (title && o.champ != null) return again(o, x) || (even ? gone >= 26 : gone >= 156 && x.st >= 4);
    return even ? gone >= 26 : gone >= (title ? 78 : 90) && (best || gone >= 130);
  };
  /* A champion who held the title for a while and has just lost it gets to try again. */
  const again = (o, p) => { const r = o.reigns[o.reigns.length - 1]; return !!r && r[0] === p.id && r[3] >= 3 && p.st >= -1 && met(p, { id: o.champ }) === 0; };
  /* Who should fight for the title next, best first. */
  C.contenders = function (v) {
    const { W, o, b } = v, refused = W.my && W.my.no || 0;
    const score = p => {
      const i = v.info.get(p.id);
      return 60 - 8 * i.at * b.rank + 7 * clamp(p.st, 0, 5) + i.draw * .3 * b.draw + (again(o, p) ? 45 : o.champ != null && C.series(W, o, p, { id: o.champ }) ? -40 : met(p, { id: o.champ }) >= 0 ? -20 : 0) - (p.id === W.me ? 20 * refused : 0);
    };
    const all = v.order.filter(p => p.id !== o.champ), champ = o.champ == null ? null : W.people[o.champ], fit = p => !p.miss && (!champ || C.may(W, o, p, champ, true, o.next));         // make weight first
    const earned = far => all.filter(p => ((p.of >= 2 && p.st > 0 && v.info.get(p.id).at <= far) || again(o, p)) && fit(p)), near = earned(8), ready = near.length ? near : earned(12);      // somebody new before somebody again
    const rest = all.filter(p => !ready.includes(p) && p.of >= 1 && p.st > -2 && v.info.get(p.id).at <= 8 && fit(p));
    const sort = a => a.map(p => [p, score(p)]).sort((x, y) => y[1] - x[1]).map(x => x[0]);
    return sort(ready).concat(sort(rest));
  };

  /* How much the organization wants to see a against b. Around 50 is an ordinary fight. */
  C.value = function (v, a, b) {
    const B = v.b, x = v.info.get(a.id), y = v.info.get(b.id), c = MMA.sigmoid(C.edge(a, b)), gap = Math.abs(x.at - y.at);
    let n = 50 - gap * B.gap - (gap > 8 ? 8 : 0);
    n += 16 * B.even * (1 - Math.abs(2 * c - 1)) - 8;                                    // nobody buys a ticket to a walkover
    if (x.wins && y.wins) n += 9; else if (x.slide && y.slide) n += 12;                 // winners meet winners, and losers fight for their job
    else if ((x.slide && b.st >= 2) || (y.slide && a.st >= 2)) n -= 12;
    const top = Math.max(x.at, y.at) <= 5;
    if (top && x.wins && y.wins) n += 11;                                       // decides who is next
    for (const [p, q, pc] of [[x, y, c], [y, x, 1 - c]]) {
      if (!p.prospect) continue;
      if (q.prospect) { n -= top ? 0 : 9 * B.build; continue; }                         // do not burn one on the other
      n += B.build * (pc > .9 ? 0 : pc > .58 ? 16 : pc > .45 ? 4 : -18);                // a win they can learn from
      if (q.veteran && pc > .5) n += 6 * B.build;                                        // and a name for the record
    }
    n += (x.draw + y.draw - 60) * .12 * B.draw;
    if (x.finisher && y.finisher) n += 9 * B.action;
    if (B.deep) for (const [p, q, who] of [[x, y, a], [y, x, b]]) if (who.st >= 2 && q.at < p.at) n += 9;
    const i = met(a, b);
    if (i >= 0) n -= [60, 40, 25][i];                                                    // seen it, maybe somewhere else
    else if (C.series(v.W, v.o, a, b)) n -= 12;
    if (a.miss || b.miss) n -= 8;
    if (C.feud(v.W, a, b) >= 30) n += 14 * (.5 + .5 * B.draw);                           // and people want to see them settle it
    const s = v.save.includes(a.id) + v.save.includes(b.id);
    if (s === 1) n -= 30;                                                                // why risk the title fight?
    return n;
  };
  /* Somebody who has sat around wants a fight, and has to be paid anyway. */
  const idle = (W, p, at = W.week) => (p.of ? clamp(at - p.last - 14, 0, 40) * 1.2 + (p.deal && p.deal.c.busy && at - p.last > 16 ? 8 : 0) : 20);

  /* The fights for one night, best for the organization first: [a, b] pairs. */
  C.pairs = function (v, ready, n, at) {
    const { W, o } = v, r = W.rng, list = [], used = new Set(), out = [];
    for (let i = 0; i < ready.length; i++) for (let j = i + 1; j < ready.length; j++) if (C.may(W, o, ready[i], ready[j], false, at)) list.push([C.value(v, ready[i], ready[j]) + idle(W, ready[i], at) + idle(W, ready[j], at) + r.range(0, 8), ready[i], ready[j]]);
    list.sort((x, y) => y[0] - x[0]);
    for (const [, a, b] of list) { if (out.length >= n) break; if (used.has(a.id) || used.has(b.id)) continue; used.add(a.id); used.add(b.id); out.push([a, b]); }
    return out;
  };
  /* Your fighter is next in line and able to fight soon, so the title can wait a little. */
  C.holdTitle = function (W, o, list, from, places, most) {
    const my = W.my, p = W.me == null ? null : W.people[W.me];
    if (!p || p.org !== o.id) return false;
    if (my.fight ? my.fight.title : my.offers.some(x => x.title)) return true;           // that belt is spoken for
    return !my.fight && (my.no || 0) < 2 && C.healedBy(W) < W.week + 9 && W.week - from < most && list.slice(0, places).includes(p);
  };

  /* ---------- who has to go ---------- */
  /*
   * Should they let somebody go? Says why, or nothing. at is the place in the ranking, 0 for the best and 1 for the last.
   * Nobody is cut right after a win, and champions are safe. Big names and young talent get one more chance, but not for ever.
   */
  C.review = function (W, o, p, at, x = p) {
    const run = x.run || '';
    if (p.id !== o.champ && (x.miss >= 3 || (x.miss >= 2 && run.endsWith('L')))) return `missing weight ${x.miss === 2 ? 'twice' : `${x.miss} times`} in a row`;
    if (p.id === o.champ || !run.endsWith('L')) return '';
    const B = C.booker(W, o), n = run.length, won = run.split('W').length - 1, lost = run.split('L').length - 1, row = n - run.replace(/L+$/, '').length;
    const liked = (C.draw(x) * B.draw >= 45 || again(o, x) || (B.build >= 1 && C.age(W, p) < 24 && C.guess(W, o, p) >= NEED[o.tier])) ? 1 : 0;
    if (row >= 3 + liked || (row >= 2 && x.st <= -4) || (row >= 2 + liked && at > B.keep)) return `${row} losses in a row`;
    if (n >= 4 && !liked && lost >= 3 && lost >= won * 3) return won ? `winning only ${won} of the last ${n}` : `no wins in ${n} fights`;
    if (n >= 6 && lost >= 4 && at > B.keep - .2) return `${lost} losses in the last ${n}`;
    return '';
  };
  /* Would one more loss do it? Counts on dropping as far down the ranking as a loss can take you. */
  C.onTheLine = function (W, p) {
    const o = C.orgOf(W, p); if (!o || o.champ === p.id) return '';
    const then = Object.assign({}, p, { elo: p.elo - (p.w + p.l < 8 ? 56 : 34) * 1.15, st: Math.min(0, p.st) - 1, of: p.of + 1, met: [], run: ((p.run || '') + 'L').slice(-6) });
    return C.review(W, o, p, C.sunk(W, o, p, then), then);
  };

  /* ---------- your offers ---------- */
  const place = at => (at === 0 ? 'the champion' : `#${at}`);
  /* Why they want this one, in a word and a sentence. */
  function reason(v, p, x, o) {
    const a = v.info.get(p.id), b = v.info.get(x.id), c = MMA.sigmoid(C.edge(p, x)), last = C.last(x.n), rank = i => place(o.champ == null ? i + 1 : i), higher = a.at - b.at;
    if (met(p, x) >= 0 || C.series(v.W, o, p, x)) return ['Rematch', 'You two have unfinished business, and they think people will watch it again.', 1.1];
    if (C.isTop(v, p, x)) return ['Title eliminator', 'The winner should be next in line for the title.', 1.2];
    if (b.prospect && !a.prospect && c < .55) return ['Their prospect', `They have big plans for ${last} and need a good opponent to beat. That is you.`, 1.2];
    if (C.onTheLine(v.W, p) && C.onTheLine(v.W, x)) return ['Loser leaves', 'Neither of you has been good enough lately. Whoever loses may be let go.', .9];
    if (a.prospect && !b.prospect && c > .55) return ['Building you up', `They see a future in you, and ${last} is somebody you should beat.`, 1];
    if (higher >= 4) return ['Step up', p.st > 0 ? `You keep winning, so they want to see you against ${rank(b.at)}.` : `${last} is ranked ${rank(b.at)} and needs an opponent.`, 1.15];
    if (higher <= -4) return p.st < 0 ? ['Way back', 'You lost last time, so they are giving you somebody further down.', .9] : ['Defend your place', `${last} is coming up and wants your spot in the ranking.`, 1];
    if (a.finisher && b.finisher && v.b.action >= .8) return ['Crowd pleaser', 'Two finishers. They do not expect the judges to be needed.', 1.1];
    return ['Ranking fight', p.of && x.of ? `${rank(a.at).replace(/^t/, 'T')} against ${rank(b.at)}. The winner moves up.` : p.of ? `${last} is new there, and they want to see how good.` : 'They want to see what they have signed.', 1];
  }
  /* Your fights are on the organization's own shows, so the date is the next one you can make. */
  C.nextDates = function (W, o) {
    const p = W.people[W.me], from = Math.max(p.out, C.healedBy(W)) + 4;
    return [o.next, o.next + C.gap(o)].filter(w => w >= from && w - W.week >= 4 && w - W.week <= 14);
  };
  /* Somebody lost an opponent, and you are healthy and about as good. */
  C.canStepIn = function (W, o, q, left) {
    const p = W.me == null ? null : W.people[W.me], my = W.my;
    if (!p || p.org !== o.id || !p.of || my.fight || C.overdue(W) || my.offers.length > 1 || my.offers.some(x => x.title) || left < 2 || q.id === o.champ || o.champ === p.id || W.week < p.out || C.healedBy(W) > W.week) return false;
    return Math.abs(C.rank(W, p) - C.rank(W, q)) <= 10 && C.may(W, o, p, q, false, o.next);
  };
  C.stepIn = function (W, q) {
    const v = C.view(W, C.orgOf(W, W.people[W.me])), o = v.o;
    return offer(v, o.next, q, 'Short notice', `${C.last(q.n)} lost an opponent to injury. They pay extra, and nobody will blame you for saying no.`, 1.5, { soft: true });
  };
  /* What a fight pays somebody just for showing up: the contract, and then rank and name. */
  C.purse = (o, pay, at, draw, more = 1) => Math.round(T[o.tier].purse * pay * (1 + Math.max(0, 8 - at) * .08 + draw / 400) * more / 50) * 50;
  function offer(v, week, x, kind, why, more, o2 = {}) {
    const { W, o } = v, p = W.people[W.me], me = v.info.get(p.id), c = MMA.sigmoid(C.edge(p, x));
    return { foe: x.id, kind, why, title: !!o2.title, top: !o2.title && C.isTop(v, p, x), week, until: Math.min(W.week + 5, week - 1), soft: !!o2.soft || (c < .2 && !o2.title),
      pay: C.purse(o, W.my.pay || 1, me.at, me.draw, more * (o2.title ? 2.5 : 1)), parts: [C.show0(o, W.my.pay || 1), C.purse(o, W.my.pay || 1, me.at, me.draw)] };          // parts: what the contract says, and with rank and name. Only for showing
  }
  /* What the matchmaker puts in front of you, if anything. Usually one fight. People who sell tickets get a say. */
  C.offersFor = function (W) {
    const o = C.orgOf(W, W.people[W.me]), v = C.view(W, o);
    for (const date of C.nextDates(W, o)) { const list = offersOn(v, date); if (list.length) return list; }
    return [];
  };
  function offersOn(v, date) {
    const { W, o } = v, p = W.people[W.me], my = W.my, r = W.rng, me = v.info.get(p.id), open = x => x !== p && !x.bk && x.out <= date && C.bound(x), say = me.draw >= 60 && !my.no;
    const make = (x, kind, why, more, o2) => offer(v, date, x, kind, why, more, o2);
    const line = v.line.filter(x => x === p || open(x)), c = o.champ == null ? null : W.people[o.champ], due = date - o.lastTitle >= 12;
    if (c === p && !due) return [];
    if (c === p) return line.slice(0, say ? 2 : 1).map((x, i) => make(x, 'Title defense', i ? `Your other option. ${C.last(x.n)} sells tickets too.` : again(o, x) ? `${C.last(x.n)} held the title before and gets a second chance.` : `${C.last(x.n)} is the challenger they picked.`, 1, { title: true }));
    if (c && due && line[0] === p && open(c)) return [make(c, 'Title shot', again(o, p) ? 'You held it long enough to get a rematch.' : me.at > 2 ? 'Others are ranked higher, but you sell more tickets.' : `${p.st > 1 ? `${p.st} wins in a row` : 'You won your last fight'}, and nobody else has a better claim.`, 1, { title: true })];
    const taken = o.card && o.card.list.some(x => x.title);                                 // the belt already has a date
    if (!c && !taken && line.length > 1 && line.slice(0, 2).includes(p) && p.st > 0 && p.of > 1 && C.may(W, o, line[0], line[1], true, date)) return [make(line.find(x => x !== p), 'For the vacant title', 'The title is free, and you two have the best claim to it.', 1, { title: true })];
    /* everybody they could give you, minus what that person would be worth against somebody else */
    const can = v.order.filter(x => open(x) && x !== c && C.may(W, o, p, x, false, date)), worth = can.map(x => {
      let other = 0; for (const y of can) if (y !== x) other = Math.max(other, C.value(v, x, y));
      return [x, C.value(v, p, x) - .4 * Math.max(0, other - 50) + idle(W, x) * .4 + r.range(0, 8)];
    }).sort((x, y) => y[1] - x[1]);
    if (!worth.length || (worth[0][1] < 28 && date < p.out + 14)) return [];             // nothing that makes sense yet
    return worth.slice(0, say && worth.length > 1 && worth[1][1] > worth[0][1] - 15 ? 2 : 1).map(([x]) => { const [kind, why, more] = reason(v, p, x, o); return make(x, kind, why, more); });
  }
})(globalThis.MMA = globalThis.MMA || {});
