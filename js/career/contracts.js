/*
 * Career mode: contracts. An offer is { org, until, kind: 'new' | 'renew' | 'early', n fights, pay (times the usual purse of the tier), sign and raise (see MMA.DEALS), c: { clause: 1 } },
 * with base (the terms it started with), room (how many points they would add, which nobody sees), tries (how often they still listen), and say (their last words).
 * Once signed it is my.deal = { org, n, left, sign, raise, c, from, idle (weeks without a fight to offer) }. my.pay is the pay, which goes up with every win.
 * Everybody else has the same kind of contract as p.deal = { n, left, pay, sign, raise, c, from }, drawn up and bargained over by the same rules.
 */
(function (MMA) {
  const C = MMA.Career, clamp = MMA.clamp, T = MMA.TIERS, D = MMA.DEALS, K = MMA.CLAUSES, STYLES = Object.keys(MMA.DEALERS), KEYS = Object.keys(K);
  const dice = (...a) => new MMA.RNG(a.reduce((h, x) => { h = Math.imul(h ^ x, 0x45d9f3b); return h ^ h >>> 15; }, 0x1f35a7bd) >>> 0), cents = x => Math.round(x * 100) / 100;
  C.dealer = (W, o) => MMA.DEALERS[STYLES[(o.id * 3 + Math.floor(W.seed / 3)) % STYLES.length]];
  /* What a fight pays before rank and name come into it. */
  C.show0 = (o, pay) => Math.round(T[o.tier].purse * pay / 50) * 50;
  C.signing = (W, d) => Math.round(C.show0(C.org(W, d.org), d.pay) * d.sign / 50) * 50;
  /* The contract somebody has, and what they are paid, in times the usual purse. */
  C.dealOf = (W, p) => (p.id === W.me ? (W.my && W.my.deal) || null : p.deal || null);
  C.payOf = (W, p) => { const o = C.orgOf(W, p); return p.id === W.me ? W.my.pay || 1 : p.deal ? p.deal.pay : o ? o.pay : 1; };
  const terms = d => ({ n: d.n, pay: d.pay, sign: d.sign, raise: d.raise, c: Object.assign({}, d.c) });

  /* How much they want you, in points, and why: { n, up: [], down: [] }. */
  C.leverage = function (W, o, p) {
    const up = [], down = [], add = (x, text) => { if (Math.abs(x) >= 1) (x > 0 ? up : down).push([Math.abs(x), text]); return x; }, now = C.orgOf(W, p), all = p.w + p.l + p.d, age = C.age(W, p), others = ((p.id === W.me && W.my && W.my.deals) || []).filter(d => d.org !== o.id).length;
    let n = 9;
    if (!all) n += add(-3, 'you have not had a fight yet');
    if (p.st >= 2) n += add(3 * Math.min(p.st, 5), `${p.st} wins in a row`); else if (p.st < 0) n += add(4 * Math.max(p.st, -3), p.st < -1 ? `${-p.st} losses in a row` : 'you lost your last fight');
    if (now && now.champ === p.id) n += add(12, 'you are a champion'); else if (now === o && p.of && C.rank(W, p) <= 5) n += add(6, 'you are near the top of their ranking');
    if (all && others) n += add(Math.min(others, 3) * 3, others > 1 ? 'others want you too' : 'somebody else wants you too');
    if (all) n += add(clamp((C.draw(p) - MMA.USUAL_NAME[o.tier]) * .22, -4, 10), C.draw(p) > MMA.USUAL_NAME[o.tier] ? 'your name sells tickets' : 'few people know your name');
    if (all) n += add(clamp(C.future(W, o, p) * .5, 0, 8), 'their scouts believe in you');      // before the first fight nobody can know
    if (p.miss) n += add(-7, 'you missed weight last time');
    if (!now && all) n += add(-5, W.my && W.my.free ? 'you are without a contract' : 'you were let go');
    if (age > 32) n += add(-1.5 * (age - 32), 'your age');
    const sort = a => a.sort((x, y) => y[0] - x[0]).map(x => x[1]);
    return { n, up: sort(up), down: sort(down) };
  };
  /* What they put on the table for somebody, and how far they would go. was: what that person is paid now. */
  function offer(W, r, o, p, kind, was) {
    const L = C.leverage(W, o, p), t = o.tier, c = {}, hot = L.n > 18, age = C.age(W, p), first = !(p.w + p.l + p.d);
    for (const k of KEYS) { const q = K[k].odds; if (r.chance(typeof q === 'number' ? q : q[t])) c[k] = 1; }
    const fresh = first ? o.pay : o.pay * r.range(.92, 1.22) * (1 + clamp(L.n, -10, 30) / 200), pay = cents(kind === 'new' ? fresh : Math.max(fresh, Math.min(was, o.pay * 2.5) * (p.st >= 0 ? 1.02 : .9)));
    const d = { org: o.id, kind, n: clamp(D.fights[t] + r.pick([-1, 0, 0, 1]) + (!first && C.future(W, o, p) > 5 ? 1 : 0) - (age > 33 ? 1 : 0), 1, D.most), pay, sign: first || t < 2 ? 0 : hot ? r.pick([.5, 1, 1]) : r.pick([0, 0, .5]), raise: r.pick([0, .05, .05, .1]), c };
    d.base = terms(d); d.room = Math.round(clamp(L.n + r.gauss(0, 4), 3, 45) * C.dealer(W, o).room * 10) / 10;
    return d;
  }
  /* A first offer to you. */
  C.draft = function (W, o, kind, until) { const d = offer(W, W.rng, o, C.me(W), kind, W.my.pay || 1); d.until = until; d.tries = D.tries; d.say = W.rng.pick(MMA.TABLE.open); return d; };
  /*
   * The contract somebody else signs: the same kind of offer, and then they ask for more, by the same prices. Some have better people talking for them than others.
   * Whoever takes them out of a running contract has to pay for that, which leaves less for everything else. The dice are their own, so looking never changes anything.
   */
  C.dealFor = function (W, o, p, kind) {
    const r = dice(W.seed, p.id, o.id, W.week, 77), d = offer(W, r, o, p, kind, C.payOf(W, p)), have = kind === 'new' ? buyout(W, o, p) : 0, room = d.room * r.range(.25, 1) - have; let x = terms(d);
    for (let g = 0; g < 9; g++) {
      const k = r.pick(['pay', 'pay', 'pay', 'sign', 'raise', 'n', ...C.clausesFor(W, d, p)]); let y = null;
      if (k in K) { if (k !== 'fee' && !x.c[k] === !!K[k].good) { y = terms(x); if (K[k].good) y.c[k] = 1; else delete y.c[k]; } } else y = C.nudge(W, d, x, k, k === 'n' && r.chance(.5) ? -1 : 1);
      if (y && C.asked(W, d, y, p) <= room) x = y;
    }
    if (o.tier === 6) delete x.c.out;
    return { n: x.n, left: x.n, pay: cents(x.pay), sign: x.sign, raise: x.raise, c: x.c, from: W.week };
  };
  /* What leaving your contract early costs, if this offer makes you do that. */
  C.quitFee = function (W, d, p = C.me(W)) {
    const o = C.orgOf(W, p), now = C.dealOf(W, p); if (!o || !now || now.left <= 0 || d.org === o.id) return 0;
    return now.c.out && C.org(W, d.org).tier > o.tier ? 0 : Math.round(C.show0(o, C.payOf(W, p)) * now.left * D.quit / 50) * 50;
  };
  /* What that means for an organization that pays it, in points. */
  const buyout = C.buyout = (W, o, p) => 100 * C.quitFee(W, { org: o.id }, p) / (C.show0(o, o.pay) * 1.6 * D.fights[o.tier]) * C.dealer(W, o).cash;
  C.owed = (W, d) => (d.c.fee ? 0 : C.quitFee(W, d));
  C.canSign = (W, d) => C.owed(W, d) <= W.my.cash + C.signing(W, d);
  /* Clauses that mean something in this offer: nowhere to step up to from the top, and nothing to buy you out of without a contract. */
  C.clausesFor = (W, d, p) => KEYS.filter(k => (k === 'out' ? C.org(W, d.org).tier < 6 : k === 'fee' ? C.quitFee(W, d, p) > 0 : true));

  /* ---------- at the table ---------- */
  /* What different terms would cost them, in points, piece by piece. Giving something up counts for a little less than getting it. */
  function pieces(W, d, t, p = C.me(W)) {
    const o = C.org(W, d.org), b = d.base, S = C.dealer(W, o), age = C.age(W, p), wins = .6, out = [], put = (k, x) => { if (x) out.push([k, x > 0 ? x : x * .75]); }, dn = t.n - b.n;
    const keep = age > 32 || p.st < 0 ? -1 : p.st > 0 || (p.w && C.future(W, o, p) > 2) ? 1 : 0;       // do they want you for long, or not too long?
    put('pay', 100 * Math.log(t.pay / b.pay) * S.cash * (o.tier === 1 ? .7 : 1));                  // fifty dollars is not the end of the world
    put('sign', 100 * (t.sign - b.sign) / (1.6 * b.n) * S.cash);
    put('raise', 100 * (t.raise - b.raise) * wins * Math.max(1, b.n - 1) / 1.6 * S.cash);
    if (dn) put('n', S.n * (keep > 0 ? (dn < 0 ? -dn * 3.5 : -dn * 1.2) : keep < 0 ? (dn > 0 ? dn * 4 : dn) : Math.abs(dn) * 2));
    for (const k of C.clausesFor(W, d, p)) { const had = b.c[k] ? 1 : 0, now = t.c[k] ? 1 : 0; if (had !== now) { const worth = k === 'fee' ? 100 * C.quitFee(W, d, p) / (C.show0(o, b.pay) * 1.6 * b.n) * S.cash : (K[k].cost[o.tier] || K[k].cost) * S.words; put(k, (now - had) * (K[k].good ? 1 : -1) * worth); } }
    return out;
  }
  C.asked = (W, d, t, p) => pieces(W, d, t, p).reduce((n, x) => n + x[1], 0);
  C.payStep = (W, d) => (C.org(W, d.org).tier === 1 ? .1 : .05);
  /* One click on a + or a −. Gives back the new terms, or nothing when it goes no further. */
  C.nudge = function (W, d, t, k, by) {
    const x = terms(t);
    if (k === 'n') { x.n += by; if (x.n < 1 || x.n > D.most) return null; }
    else if (k === 'pay') { const step = C.payStep(W, d), at = Math.round((t.pay / d.base.pay - 1) / step) + by; if (at * step < -.301 || at * step > 1.001) return null; x.pay = Math.round(d.base.pay * (1 + at * step) * 1e4) / 1e4; }
    else { const i = D[k].indexOf(t[k]) + by; if (i < 0 || i >= D[k].length) return null; x[k] = D[k][i]; }
    return x;
  };
  C.sameTerms = (a, b) => a.n === b.n && Math.abs(a.pay - b.pay) < 1e-6 && a.sign === b.sign && a.raise === b.raise && KEYS.every(k => !a.c[k] === !b.c[k]);
  /* What your coach thinks they will say. Coaches know these people a little, so it can be off. */
  C.hint = function (W, d, t) {
    const g = clamp(dice(W.seed, d.org, W.my.coach || 0, d.until).gauss(0, 1), -1.5, 1.5), x = C.asked(W, d, t) / (d.room * (1 + g * C.coach(W).off * .022));
    return MMA.HINTS.find(h => x <= h[0])[1];
  };
  /*
   * You ask for different terms. They say yes, meet you part of the way, or stay where they are. Every no uses up patience, and asking for far too much uses more.
   * Returns 'yes', 'less', 'no', 'last' or 'walk'. After a yes the talking is over.
   */
  C.bargain = function (W, d, want) {
    if (!W.my.deals.includes(d) || d.tries <= 0 || C.sameTerms(d, want)) return null;
    const r = W.rng, t = terms(want), ask = C.asked(W, d, t), wild = ask > Math.max(d.room * 2.6, d.room + 18), says = k => { d.say = r.pick(MMA.TABLE[k].filter(x => x !== d.say)); return k; };
    if (ask <= d.room) { Object.assign(d, t); d.tries = 0; d.agreed = 1; return says('yes'); }
    d.tries = Math.max(0, d.tries - (wild ? 2 : 1)); d.room = Math.round(d.room * (wild ? .85 : .94) * 10) / 10;
    if (wild && !d.tries && d.kind === 'new' && !d.stay && (C.orgOf(W, C.me(W)) || W.my.deals.length > 1)) { W.my.deals = W.my.deals.filter(x => x !== d); return says('walk'); }
    /* their answer: what you asked for, with the dearest things taken back until it fits */
    const now = terms(d); let x = wild ? now : t;
    for (let g = 0; g < 80 && C.asked(W, d, x) > d.room * .8; g++) {
      const dear = pieces(W, d, x).filter(([k]) => (k in K ? !x.c[k] !== !now.c[k] : x[k] !== now[k])).sort((a, b) => b[1] - a[1])[0];
      if (!dear || dear[1] <= 0) { x = now; break; }
      const k = dear[0]; if (k in K) { if (now.c[k]) x.c[k] = 1; else delete x.c[k]; } else if (k === 'pay') { const y = x.pay > now.pay && C.nudge(W, d, x, k, -1); x.pay = y ? Math.max(now.pay, y.pay) : now.pay; } else x = C.nudge(W, d, x, k, now[k] > x[k] ? 1 : -1) || now;
    }
    /* never worse for you than what was on the table already */
    const moved = C.asked(W, d, x) > C.asked(W, d, now) + .01; if (moved) Object.assign(d, x);
    return d.tries ? says(moved ? 'less' : 'no') : (says('last'), moved ? 'less' : 'last');
  };

  /* ---------- while it lasts ---------- */
  C.newDeal = (W, d) => { const c = Object.assign({}, d.c); delete c.fee; return { org: d.org, n: d.n, left: d.n, sign: d.sign, raise: d.raise, c, from: W.week, idle: 0 }; };
  C.overdue = W => !!(W.my.deal && W.my.deal.left <= 0);                                  // fought out, and nothing signed yet
  /* What a fight brought on top because of the contract, and what it changes. */
  C.extras = (W, b, won, how, extra) => { const c = W.my.deal ? W.my.deal.c : {}; return { fin: c.fin && won && (how === 'KO' || how === 'SUB') ? Math.round(b.pay * .25 / 10) * 10 : 0, gate: c.gate ? Math.round(extra * .6 / 10) * 10 : 0 }; };
  /* ---------- everybody else ---------- */
  /* A fight counts for them as it does for you: one less to go, a raise after a win, and three more for a new champion who signed for that. */
  C.fought = function (W, o, p, won, belt) {
    const d = p.deal; if (!d) return;
    if (won) d.pay = Math.round(Math.min(d.pay * (1 + d.raise), Math.max(d.pay, o.pay * 3)) * 1e4) / 1e4;
    d.left = Math.max(0, d.left - 1);
    if (belt && d.c.champ && d.left < 3) { d.n += 3 - d.left; d.left = 3; }
  };
  /* Still has a fight to give. Whoever is fought out is not booked before there is a new contract. */
  C.bound = p => !(p.deal && p.deal.left <= 0);
  const loud = (W, o) => o.tier === 6 || (W.me != null && W.people[W.me].org === o.id);
  /* Signs somebody who is free, fought out, or worth paying for. Their old organization may pay the same if it has the right to. Returns whether they come. */
  C.hire = function (W, o, p) {
    const old = C.orgOf(W, p), now = p.deal, d = C.dealFor(W, o, p, 'new');
    if (old && now && now.left <= 0 && now.c.match && o.tier <= old.tier && !p.miss && W.rng.chance(clamp(.45 + C.leverage(W, old, p).n * .015, .2, .9))) {
      p.deal = Object.assign(d, { pay: cents(Math.max(T[o.tier].purse * d.pay / T[old.tier].purse, old.pay * .6)) }); if (old.tier === 6) delete d.c.out;
      if (loud(W, old)) C.news(W, `${old.name} matches an offer from ${o.name}, so ${p.n} stays.`, 3, old.id);
      return false;
    }
    const fee = now && old ? C.quitFee(W, { org: o.id }, p) : 0;
    if (old && (loud(W, old) || loud(W, o))) C.news(W, `${p.n} (${C.record(p)}) leaves ${old.name} for ${o.name}${fee ? `, who pay $${fee.toLocaleString('en-US')} to get them out of their contract` : now && now.left <= 0 ? ' after fighting out their contract' : now ? ' on a step-up clause' : ''}.`, 3, o.tier === 6 ? o.id : old.id);
    else if (!old && p.w + p.l + p.d && loud(W, o)) C.news(W, `${p.n} (${C.record(p)}) signs with ${o.name}.`, 3, o.id);
    C.join(W, p, o); p.deal = d;
    return true;
  };
  /* Once a month. early: the best are offered more before their last fight. Later, after everybody else had a look: whoever is fought out signs again, or has to go. */
  C.renew = function (W, early) {
    const r = W.rng;
    for (const o of W.orgs) {
      const open = o.m.map(id => W.people[id]).filter(p => p.id !== W.me && !p.bk && p.deal && (early ? p.deal.left === 1 && p.st > 0 : p.deal.left <= 0)); if (!open.length) continue;
      const order = C.ranking(W, o).filter(p => p.of > 0 || p.id === o.champ), at = p => order.indexOf(p);
      for (const p of open) {
        const held = o.champ === p.id, star = held || (at(p) >= 0 && at(p) <= 5);
        if (early ? !star || !r.chance(.35) : !held && (p.miss || !(p.st > 0 || at(p) / order.length < .75 || r.chance(.4)))) {
          if (early) continue;
          if (loud(W, o)) C.news(W, `${o.name} does not renew the contract of ${p.n} (${C.record(p)}).`, 3, o.id);
          if (o.tier === 1 && r.chance(.6)) C.retire(W, p); else C.release(W, p);
          continue;
        }
        const more = early ? p.deal.left : 0, d = C.dealFor(W, o, p, early ? 'early' : 'renew'); d.n += more; d.left += more; p.deal = d;
        if (star && loud(W, o)) C.news(W, `${held ? 'Champion ' : ''}${p.n} signs a new contract with ${o.name} for ${d.n} fights.`, 3, o.id);
      }
    }
  };
  /* Worlds from before everybody had a contract: they all get one, somewhere in the middle of it. */
  C.dealsFor = function (W) {
    for (const o of W.orgs) for (const id of o.m) { const p = W.people[id]; if (id === W.me || p.deal) continue; p.deal = C.dealFor(W, o, p, 'renew'); p.deal.left = dice(W.seed, id, 5).int(1, p.deal.n); }
  };
  /* Careers from before there were terms: nobody loses anything they had, so they may still leave for a higher tier. Offers they have not answered get plain terms. */
  C.termsFor = function (W) {
    const my = W.my, p = W.me == null ? null : W.people[W.me]; if (!my || !p || p.ret) return;
    if (p.org != null && !my.deal) my.deal = { org: p.org, n: 4, left: 3, sign: 0, raise: 0, c: { out: 1 }, from: W.week, idle: 0 };
    for (const d of my.deals) if (d.n == null) { Object.assign(d, { kind: 'new', n: D.fights[C.org(W, d.org).tier], sign: 0, raise: .05, c: { out: 1, champ: 1 } }); if (C.org(W, d.org).tier === 6) delete d.c.out; d.base = terms(d); d.room = 8; d.tries = D.tries; d.say = MMA.TABLE.open[0]; }
    for (const b of [my.fight]) if (b && b.wt && b.wt.foe.over && !b.wt.over && b.wt.bonus != null) b.wt.call = 'take';      // the old rule had already decided
  };
})(globalThis.MMA = globalThis.MMA || {});
