/*
 * Career mode: your fighter. Training, offers, contracts, injuries and money.
 * Contracts are in contracts.js: my.deal is the one you have, and my.deals are the offers. my.off is a fight that was called off on the scale (see weight.js).
 * W.my = { focus, level, gym, coach (number in MMA.COACHES), said (their latest lines), cash, earned, offers, deals, fight (the one booked), hurt (injuries healing), wear (sub-stats lost for good), last (how the latest fight went), from (the week and your stats when time last moved on), trail (the same for each of the last four weeks), log }
 * The fight itself is the full engine. fightConfig() sets it up and settle() writes down what it did to you.
 */
(function (MMA) {
  const C = MMA.Career, clamp = MMA.clamp, T = MMA.TIERS, KEYS = C.KEYS;
  C.me = W => (W.me == null ? null : W.people[W.me]);

  /* Somebody at 18, before the first fight. What they could become is rolled here, and so is everything else. */
  C.TALENT = { mid: 69, wide: 9 };                                                       // you get rerolls, so one roll is not worth more than this
  C.prospect = function (r, bg) {
    const t = C.shape(r, bg), pot = clamp(r.gauss(C.TALENT.mid, C.TALENT.wide), 52, 97), level = clamp(r.gauss(42, 2.4), 36, 48);
    return { bg, t, pot, level, s: t.map(x => clamp(level + x * .8, 5, 95)) };
  };
  C.begin = function (W, { n, c, from, coach, build = 0, cls = null }) {
    if (W.cls == null && cls != null) W.cls = cls;
    const p = C.birth(W, { n, c, bg: from.bg, age: 18, t: from.t, pot: from.pot, level: from.level });
    p.you = 1; p.work = 1.05; p.lon = 100; W.me = p.id; W.used.add(n);
    W.my = { focus: -1, level: 'normal', gym: 0, cash: 1000, earned: 0, offers: [], deals: [], fight: null, hurt: [], wear: {}, last: null, since: W.week, line: [] }; if (coach != null) W.my.coach = coach; if (C.cls(W)) C.pickClass(W, W.cls, build);
    for (const o of W.orgs) if (o.tier === 1) W.my.deals.push(Object.assign(C.draft(W, o, 'new', W.week + 999), { stay: 1 }));      // somebody has to take you
    C.news(W, `${n} turns professional at 18.`, 9);
    return p;
  };

  /* ---------- a week of your life ---------- */
  C.focusWeights = f => KEYS.map((_, i) => (f < 0 ? 1 : i === f ? 2.9 : .73));
  C.hurtNow = W => W.my.hurt.filter(h => h.until > W.week);
  C.healedBy = W => Math.max(W.week, ...W.my.hurt.map(h => h.until));
  function week(W) {
    const p = C.me(W), my = W.my, r = W.rng, L = MMA.TRAINING[my.level], gym = MMA.GYMS[my.gym], out = C.hurtNow(W).length > 0;
    if (p.ret) return null;
    const lost = Math.min(1, my.busy || 0); if (lost) my.busy = Math.round((my.busy - lost) * 10) / 10; C.forget(p);      // cameras instead of training
    const fed = C.table(W);
    C.develop(W, p, 1 / 52, fed * L.pace * gym.pace * (out ? .45 : 1) * (1 - lost), C.focusWeights(my.focus));
    /* what you work on, you can also take further than you were born for */
    if (my.focus >= 0 && !out && !lost && p.t[my.focus] < 22) { const up = .045 * L.pace; p.t = p.t.map((x, i) => Math.round((i === my.focus ? x + up : x - up / 7) * 1000) / 1000); }
    my.cash -= gym.fee;
    while (my.cash < 0 && my.gym > 0) { my.gym--; if (my.gym === 0) { my.cash = Math.max(0, my.cash); note(W, `You cannot pay for the gym anymore. Back to the garage.`); } else if (my.cash > -MMA.GYMS[my.gym + 1].fee) { my.cash = 0; note(W, `Money is short. You move down to the ${MMA.GYMS[my.gym].name.toLowerCase()}.`); } }
    p.lon = Math.max(0, Math.round((p.lon - (out ? .004 : L.wear)) * 1000) / 1000);
    my.hurt = my.hurt.filter(h => h.until > W.week);
    if (W.week % 13 === 0) my.line.push([W.week, Math.round(C.ovr(p) * 10) / 10]);
    if (!out && r.chance(L.risk * (1.5 - p.lon / 200))) {
      const [kind, part, name, lo, hi] = r.pick([['hand', 'hand', 'Sprained {s} hand', 3, 9], ['leg', 'knee', 'Twisted {s} knee', 5, 18], ['arm', 'shoulder', 'Strained {s} shoulder', 4, 14], ['ribs', 'ribs', 'Cracked {s} rib', 4, 8], ['leg', 'ankle', 'Rolled {s} ankle', 3, 8]]);
      const side = r.chance(.5) ? 'left' : 'right', h = { kind, side, part, name: MMA.fill(name, { s: side }), until: W.week + r.int(lo, hi), at: W.week };
      my.hurt.push(h); note(W, `Hurt in training. ${h.name}, out for about ${h.until - W.week} weeks.`);
      if (my.fight && !my.fight.wt && h.until > my.fight.week + 2) hurtOut(W, h, 'doc');
      return 'hurt';
    }
    return null;
  }
  const note = (W, text) => C.news(W, text, 9);
  C.pullOut = function (W) {
    const b = W.my.fight; if (!b) return;
    const foe = W.people[b.foe], o = C.org(W, b.org); if (foe) foe.bk = 0; W.my.fight = null; C.me(W).bk = 0; W.my.offers = [];
    return o && o.card && C.scratch(W, o, C.me(W)) && foe && !foe.ret ? C.replace(W, o, foe, b.title) : null;       // the show goes on
  };
  /* Hurt in the camp for this fight, and not healed yet: the injury a doctor signs for. What was there when you signed does not count,
     and after the weigh-in it is too late. Fights booked before this was written down get the benefit of the doubt. */
  C.excuse = function (W) {
    const b = W.my.fight; if (!b || b.wt) return null;
    return C.hurtNow(W).filter(h => b.at == null || h.at >= b.at).sort((x, y) => y.until - x.until)[0] || null;
  };
  /* Out of the fight with a doctor's note. Nobody gets paid and nobody is to blame: the matchmaker calls again once you are healed. */
  C.withdraw = function (W) { const h = C.excuse(W); if (!h) return false; hurtOut(W, h, 'hurt'); return true; };
  function hurtOut(W, h, by) {
    const my = W.my, b = my.fight, p = C.me(W), foe = W.people[b.foe], o = C.org(W, b.org), what = h.name.replace(/^./, c => c.toLowerCase()), early = !(o.card && o.card.week === b.week), sub = C.pullOut(W);          // early: the card is not even out yet
    my.off = { week: W.week, org: o.id, foe: foe.id, by, miss: 0, pay: 0, say: W.rng.pick(MMA.GETWELL[C.feud(W, p, foe) >= 30 ? 'sour' : 'kind']), what, until: h.until, sub: sub ? sub.id : null, early: early ? 1 : 0, belt: o.champ === p.id ? 1 : 0 };
    C.news(W, `${by === 'doc' ? `The doctors will not clear ${p.n}` : `${p.n} pulls out`} with a ${what}. ${sub ? `${sub.n} steps in against ${foe.n}.` : early ? `${foe.n} gets somebody else.` : `The fight with ${foe.n} is off.`}`, 9, o.id);
  }

  /* Runs the world until something needs you: fight week, a show you want to see, an injury, new offers, or `most` weeks. Returns why it stopped. */
  C.advance = function (W, most = 4) {
    const my = W.my, p = C.me(W);
    if (p.ret) { for (let n = 0; n < most; n++) { C.tick(W); if (C.tonight(W).length) return 'event'; } return 'time'; }
    if (most > 0 && !(my.fight && my.fight.week <= W.week)) { const now = { week: W.week, s: p.s.slice() }; my.from = most === 1 ? [...(my.trail || []), now].slice(-4)[0] : now; }   // a week at a time, look back a month
    for (let n = 0; n < most; n++) {
      if (my.fight && my.fight.week <= W.week) return 'fight';
      my.trail = [...(my.trail || []), { week: W.week, s: p.s.slice() }].slice(-4);
      C.tick(W);
      if (p.lon <= 0 || C.age(W, p) >= 46) { C.end(W, p.lon <= 0 ? 'Your body has nothing left to give.' : 'Nobody will license you to fight at 46.'); return 'end'; }
      const had = my.offers.length + my.deals.length, why = week(W);
      if (my.fight && (!W.people[my.fight.foe] || W.people[my.fight.foe].ret || W.people[my.fight.foe].org !== my.fight.org)) { C.pullOut(W); note(W, 'Your opponent is out and the fight is off.'); return 'off'; }
      refresh(W);
      if (why) return why;
      if (my.fight && my.fight.week <= W.week) return 'fight';
      if (C.tonight(W).length) return 'event';
      if (!had && my.offers.length + my.deals.length) return 'offers';
    }
    return 'time';
  };

  /* What the last stretch of training did, and the fight after it: { weeks, by: one number for each stat }. Nothing if no time has passed yet. */
  C.gains = function (W) {
    const p = C.me(W), f = W.my.from;
    return f && p.s && W.week > f.week ? { weeks: W.week - f.week, by: p.s.map((x, i) => Math.round((x - f.s[i]) * 10) / 10 || 0) } : null;
  };

  /* ---------- offers ---------- */
  /* The matchmaker calls when there is a fight they want you for (see matchmaker.js). */
  function refresh(W) {
    const my = W.my, p = C.me(W), o = C.orgOf(W, p), hole = my.hole != null ? W.people[my.hole] : null;
    my.hole = null;
    my.deals = my.deals.filter(d => d.until > W.week && W.orgs.some(x => x.id === d.org));
    const real = my.offers.filter(x => !W.people[x.foe].bk && !W.people[x.foe].ret && W.people[x.foe].org === p.org && (o.champ == null || x.title === (o.champ === p.id || o.champ === x.foe))), open = real.filter(x => x.until > W.week);
    if (real.length && !open.length) { note(W, `You never answered about ${W.people[real[0].foe].n}.`); my.offers = real.slice(0, 1); C.refuse(W, real[0]); return; }
    my.offers = open;
    if (!o) { if (!my.deals.length) scout(W, true); return; }
    if (C.overdue(W)) { if (!my.fight && !my.deals.length) { note(W, `Your time with ${o.name} is over. You are a free agent.`); letGo(W, true); } return; }
    if (hole && !my.fight && !hole.bk && hole.org === p.org && !my.offers.some(x => x.foe === hole.id)) { my.offers.push(C.stepIn(W, hole)); return; }
    if (my.fight || my.offers.length || W.week < p.out - 5 || W.week < (my.wait || 0) || C.healedBy(W) > W.week + 6) return;
    if (W.rng.chance(.6)) my.offers = C.offersFor(W);
    /* fit, willing, and nobody calls */
    const d = my.deal; if (!d) return; d.idle = my.offers.length || W.week < p.out ? 0 : (d.idle || 0) + 1;
    if (d.c.busy && d.idle >= 12) { const pay = C.show0(o, my.pay || 1); d.idle = 0; my.cash += pay; my.earned += pay; note(W, `${o.name} had no fight for you for 12 weeks, so they pay you $${pay.toLocaleString('en-US')} anyway.`); }
  }
  /* Saying no is your right, and they remember it. Nobody minds if it was short notice or a hopeless mismatch. */
  C.refuse = function (W, x) {
    const my = W.my;
    my.offers = my.offers.filter(y => y !== x);
    if (my.offers.length) return;                                                        // you still have the other one to think about
    if (x.soft || !x.why) { my.wait = W.week + 2; return; }
    upset(W, 1);
  };
  /* Walking away from a fight you signed for is worse. */
  C.walkOut = function (W) { C.pullOut(W); upset(W, 2); };
  function upset(W, n) {
    const my = W.my, p = C.me(W), o = C.orgOf(W, p);
    my.no = (my.no || 0) + n; my.wait = W.week + 3 + 2 * my.no;
    if (my.no >= 2 && o.champ === p.id) { C.vacate(W, o); my.no = 1; C.news(W, `${o.name} strips ${p.n} of the title for not defending it.`, 9, o.id); }
    else if (my.no >= 3) { note(W, `${o.name} is done waiting for you and ends your contract.`); letGo(W); }
  }
  function letGo(W, free) { const p = C.me(W); my0(W); W.my.deal = null; W.my.free = free ? 1 : 0; C.release(W, p); W.free = W.free.filter(id => id !== p.id); scout(W, true); }
  const my0 = W => { W.my.no = 0; W.my.wait = 0; W.my.offers = []; W.my.left = C.me(W).org; };
  /* How the matchmaker feels about you. */
  C.mood = function (W) {
    const no = W.my.no || 0, o = C.orgOf(W, C.me(W));
    if (o && C.me(W).miss) return C.me(W).miss > 1 ? 'You missed weight more than once. Do it again and they will let you go.' : 'You missed weight last time. No title shot until you make it again.';
    if (!no || !o) return '';
    if (o.champ === W.me) return 'You owe them a title defense. Say no again and they take the title away.';
    return no > 1 ? 'The matchmaker has had enough. Say no once more and your contract is over.' : 'You said no last time. They will take longer to call, and you are further from a title shot.';
  };
  C.accept = function (W, x) {
    const p = C.me(W), foe = W.people[x.foe], o = C.orgOf(W, p);
    W.my.fight = { at: W.week, foe: foe.id, org: o.id, week: x.week, title: x.title, top: !!x.top, pay: x.pay, parts: x.parts, kind: x.kind, ev: o.ev + (x.week > o.next ? 1 : 0), seed: W.rng.int(1, 2 ** 31), says: C.coachOn(W, x), red: o.champ === p.id || (o.champ !== foe.id && C.rank(W, p) < C.rank(W, foe)) };
    foe.bk = 1; p.bk = 1; W.my.offers = []; W.my.off = null;
    C.addMine(W);
    if (o.tier >= 3 || x.title) C.news(W, `${p.n} will fight ${foe.n}${x.title ? ` for the ${o.name} title` : ''} in ${C.date(W, x.week)}.`, 8);
  };

  /* ---------- contracts ---------- */
  /* Fights you need where you are before the next tier looks at you. Nobody skips the last two steps. */
  const PROVE = [0, 0, 3, 3, 4, 5, 6], ABLE = [0, 0, .35, .4, .45, .45, .47];            // and how much of their roster you must be better than
  /* Who wants you. Better organizations look at who you beat and how hot you are. */
  function scout(W, loose) {
    const p = C.me(W), o = C.orgOf(W, p), my = W.my, r = W.rng, now = o ? o.tier : 0, was = p.was || 1, over = !!o && C.overdue(W);      // over: your contract is fought out, so your own level may ask too
    for (const x of W.orgs) {
      if (x === o || (loose && x.id === my.left) || my.deals.some(d => d.org === x.id)) continue;
      const same = o ? over && x.tier === now : !!my.free && x.tier === was, up = same || (o ? x.tier > now && x.tier <= now + 2 : x.tier < Math.max(2, was) && x.tier >= was - 2);              // let go: start again a level down
      if (!up || (o && !same && (p.of < PROVE[x.tier] || x.tier === now + 2 && (p.st < 5 || x.tier > 4)))) continue;
      const elos = x.m.map(id => W.people[id].elo).sort((a, b) => a - b), bar = elos[Math.floor(elos.length * [0, 0, .6, .65, .7, .75, .85][x.tier])] || 1000;
      /* a streak gets you watched, but you also have to be good enough to belong there */
      const able = x.m.map(id => C.ovr(W.people[id])).sort((a, b) => a - b), level = able[Math.floor(able.length * ABLE[x.tier])] || 0;
      const future = C.future(W, x, p), like = C.like(W, x, p);
      if (C.ovr(p) < level - 1 - clamp(future / 6, 0, 2)) continue;                     // a little early is fine for somebody they believe in
      const want = (p.elo - bar) + 8 * (C.ovr(p) - level) + 16 * clamp(p.st, -3, 5) + (o && o.champ === p.id ? 60 : 0) + 1.5 * future + .8 * like + (same ? 50 : 0) - (o && x.tier === now + 2 ? 40 : 0);
      if (want > -15 && r.chance(MMA.sigmoid(want / 45) * (loose ? .9 : .45))) my.deals.push(C.draft(W, x, 'new', W.week + 10));
    }
    /* somebody local always has a spot */
    if (loose && !my.deals.length) { const x = r.pick(W.orgs.filter(x => x.tier === Math.max(1, was - 1) && x.id !== my.left)) || W.orgs.find(x => x.tier === 1); my.deals.push(Object.assign(C.draft(W, x, 'new', W.week + 10), { stay: 1 })); }
    my.deals.sort((a, b) => (b.org === p.org) - (a.org === p.org) || C.org(W, b.org).tier - C.org(W, a.org).tier); my.deals.splice(4);
  }
  /* Would they want you for longer? Nobody offers a new contract to somebody they are about to let go. */
  const wanted = (W, o, p, lost) => o.champ === p.id || (!(lost && C.onTheLine(W, p)) && !p.miss && (p.st > 0 || C.depth(W, o, p) < .75 || W.rng.chance(.4)));
  /* After a fight: one less to go. With one left they may want to talk early, and after the last one everybody may. */
  function count(W, o, p, L) {
    const my = W.my, d = my.deal; if (!d) return;
    if (L.won) my.pay = Math.round(Math.min((my.pay || 1) * (1 + d.raise), Math.max(my.pay || 1, o.pay * 3)) * 1e4) / 1e4;
    d.left--; d.idle = 0;
    if (L.newChamp && d.c.champ && d.left < 3) { L.held = 1; d.n += 3 - d.left; d.left = 3; note(W, `You are the champion, so your contract with ${o.name} runs for three more fights.`); }
    my.deals = my.deals.filter(x => x.org !== o.id);
    if (d.left > 1 || (d.left === 1 && !W.rng.chance(.6)) || !wanted(W, o, p, L.lost)) return;
    my.deals.push(C.draft(W, o, d.left ? 'early' : 'renew', W.week + (d.left ? 8 : 7)));
  }
  /* Signs an offer. Returns 'signed', 'matched' when your old organization pays the same and keeps you, or nothing when you cannot pay your way out. */
  C.signWith = function (W, d) {
    const p = C.me(W), my = W.my, o = C.org(W, d.org), old = C.orgOf(W, p), t = T[o.tier], bonus = C.signing(W, d), owed = C.owed(W, d);
    if (!C.canSign(W, d)) return '';
    const cash = () => { my.cash += bonus - owed; my.earned += bonus; };
    if (old === o) {
      cash(); const more = d.kind === 'early' ? my.deal.left : 0; my.deal = C.newDeal(W, d); my.deal.left += more; my.deal.n += more; my.pay = d.pay; my.deals = []; my.no = 0;
      C.news(W, `${p.n} signs a new contract with ${o.name}.`, 8, o.id); refresh(W); return 'signed';
    }
    if (old && C.overdue(W) && my.deal.c.match && o.tier <= old.tier && !p.miss && W.rng.chance(clamp(.45 + C.leverage(W, old, p).n * .015, .2, .9))) {
      const pay = T[o.tier].purse * d.pay / T[old.tier].purse, same = Object.assign({}, d, { org: old.id, kind: 'renew', pay: Math.max(pay, old.pay * .6) }); delete same.c.fee; if (old.tier === 6) delete same.c.out;
      C.news(W, `${old.name} matches the offer from ${o.name}, so you stay.`, 9, old.id); C.signWith(W, same); return 'matched';
    }
    /* a full roster makes room at the bottom */
    if (o.m.length >= t.size) { const low = C.ranking(W, o).reverse().find(x => x.of && x.id !== o.champ && !x.bk); if (low) C.release(W, low); }
    if (old && old.champ === p.id) note(W, `You give up the ${old.name} title.`);
    if (owed) note(W, `You pay ${old.name} $${owed.toLocaleString('en-US')} to get out of your contract.`);
    C.join(W, p, o); my0(W); cash(); my.deal = C.newDeal(W, d); my.free = 0; W.my.pay = d.pay; W.my.deals = []; W.my.offers = []; p.out = Math.min(p.out, W.week + 4);
    C.news(W, `${p.n} signs with ${o.name}.`, 8, o.id);
    refresh(W);
    return 'signed';
  };

  /* ---------- fight night ---------- */
  C.stanceSubs = function (W, p) {
    const subs = MMA.deriveSubs(C.stats(p), p.bg);
    if (p.id === W.me) for (const k in W.my.wear) { const [a, b] = k.split('.'); subs[a][b] = clamp(subs[a][b] - Math.round(W.my.wear[k]), 1, 100); }
    return subs;
  };
  C.fightConfig = function (W) {
    C.weighIn(W, 'hard', true); if (C.mustDecide(W)) C.takeHalf(W);                       // nobody fights without standing on the scale
    const b = W.my.fight, p = C.me(W), foe = W.people[b.foe], o = C.org(W, b.org), make = x => ({ game: x === p ? C.plan(W).game : null, name: x.n, background: x.bg, stats: C.stats(x), subs: C.stanceSubs(W, x), body: C.body(W, x, b.week), carry: x === p ? C.hurtNow(W).filter(h => h.kind !== 'rest').map(h => ({ kind: h.kind, side: h.side, part: h.part, sev: 1 })) : [] });
    return { fighters: b.red ? [make(p), make(foe)] : [make(foe), make(p)], rules: C.rules(o, b.title || b.top), seed: b.seed, career: true, billing: C.billing(o, C.myBout(W), b), crowd: C.crowd(W, o, b.red ? [p, foe] : [foe, p]), ranks: (b.red ? [p, foe] : [foe, p]).map(x => C.rankTag(W, x)), tape: (b.red ? [p, foe] : [foe, p]).map(x => C.card(W, x, b.wt && (x === p ? b.wt : b.wt.foe))), word: { by: C.coach(W).name, says: C.coachOn(W, b) } };
  };
  /* Your place on the card, once it is announced. */
  C.myBout = W => { const b = W.my.fight, o = b && C.org(W, b.org); return o && o.card && o.card.week === b.week ? o.card.list.find(x => x.a === W.me || x.b === W.me) || null : null; };
  const WEEKS = { hand: [6, 14, 26], arm: [8, 16, 30], leg: [8, 20, 38], ribs: [5, 9, 14], nose: [3, 5, 9] }, CUT = [2, 4, 9];
  C.settle = function (W, F) {
    const my = W.my, b = my.fight, p = C.me(W), foe = W.people[b.foe], o = C.org(W, b.org), r = W.rng, q = F.result, i = b.red ? 0 : 1, wt = b.wt || C.weighIn(W, 'hard', true), x = F.f[i], y = F.f[1 - i];
    const before = { rank: p.of || o.champ === p.id ? C.rank(W, p) : null, elo: p.elo, lon: p.lon, champ: o.champ === p.id, tag: C.rankTag(W, foe) }, how = /KO/.test(q.method) ? 'KO' : q.method === 'Submission' ? 'SUB' : q.method === 'Draw' ? 'Draw' : 'DEC';
    const [a, c] = b.red ? [p, foe] : [foe, p];
    W.week = Math.max(W.week, b.week);
    const won = q.winner === i, lost = q.winner === 1 - i, sold = C.payoff(W, { won, lost, how });
    const bout = C.myBout(W); if (bout) bout.done = 1;
    const moved = C.apply(W, o, a, c, C.outcome(F), b.title, b.no);
    foe.mine = 1; my.fight = null; my.offers = []; my.no = 0; my.wait = wt && wt.over ? W.week + 10 : 0;
    const more = C.extras(W, b, won, how, sold.extra); sold.extra += more.gate;
    const pay = b.pay * (won ? 2 : 1) + sold.extra + more.fin + (wt ? (wt.bonus || 0) - (wt.fine || 0) : 0), hurt = [];
    my.cash += pay; my.earned += pay;
    /* what it did to your body */
    const add = (kind, name, weeks, side, part) => { const h = { kind, name, side, part, until: W.week + weeks }; hurt.push(h); my.hurt.push(h); }, wear = (k, v) => { my.wear[k] = Math.round(((my.wear[k] || 0) + v) * 10) / 10; };
    for (const h of x.harms) {
      if (h.kind === 'nose') add('rest', 'Broken nose', WEEKS.nose[h.sev - 1]);
      else { add(h.kind, h.kind === 'ribs' ? `Hurt ${h.side} ribs` : `${h.sev > 1 ? (h.kind === 'hand' ? 'Broken' : 'Badly injured') : 'Injured'} ${h.side} ${h.part}`, Math.round(WEEKS[h.kind][h.sev - 1] * r.range(.8, 1.2)), h.side, h.part); if (h.sev > 1) wear(h.kind === 'leg' ? 'chin.legs' : h.kind === 'hand' ? 'strike.power' : 'grapple.drive', h.sev); }
    }
    const cut = x.cuts.slice().sort((m, n) => n.sev - m.sev)[0];
    if (cut) { add('rest', `Cut ${cut.where}`, CUT[cut.sev - 1]); if (cut.sev > 1) wear('chin.skin', cut.sev - .5); }
    const out = lost && how === 'KO' && !/stoppage|leg/.test(q.detail);
    if (out) { add('rest', 'Medical suspension after a knockout', r.int(8, 13)); wear('chin.jaw', r.range(1, 2.5)); }
    const cost = .2 + x.dmg.head / 75 + x.dmg.body / 180 + x.dmg.legs / 180 + x.kdTaken * .4 + (out ? 2.5 : 0) + x.harms.length * .35;
    p.lon = Math.max(0, Math.round((p.lon - cost) * 100) / 100);
    p.out = Math.max(W.week + 6, ...my.hurt.map(h => h.until));
    foe.out = W.week + 8 + Math.round(y.dmg.head / 8) + y.harms.length * 6 + (won && how === 'KO' ? 6 : 0);
    foe.lon = Math.max(0, foe.lon - .5 - y.dmg.head / 40);
    /* nothing teaches like a real fight */
    p.s = p.s.map((v, k) => Math.round((v + Math.max(0, C.ceiling(p, k) - v) * (KEYS[k] === 'iq' ? .03 : .008)) * 1000) / 1000);
    const champ = o.champ === p.id;
    my.last = { week: W.week, foe: foe.id, won, lost, how, detail: q.detail, round: q.round, title: b.title, newChamp: champ && !before.champ, lostBelt: before.champ && !champ, pay, hurt, cost: Math.round(cost * 10) / 10, from: before.rank, to: null, tag: before.tag, org: o.id, extra: sold.extra, fin: more.fin, parts: b.parts, kind: b.kind, gate: sold.gate, hype: sold.hype, buzz: sold.buzz, word: sold.word, wt: wt || null, elo: Math.round(p.elo - before.elo) };
    if (!b.title || !(champ || before.champ)) C.news(W, `${p.n} ${won ? 'beats' : lost ? 'loses to' : 'draws with'} ${foe.n}${how === 'Draw' ? '' : C.how({ how, round: q.round, detail: q.detail })}.`, 8);
    /* and what people make of it */
    if (p.lon <= 0) { C.end(W, 'The doctors will never clear you again.'); return my.last; }
    const why = C.review(W, o, p, C.depth(W, o, p));             // the same rules as for everybody else
    if (!why) count(W, o, p, my.last);
    if (why) { my.last.cut = why; note(W, `${o.name} lets you go after ${why}.`); letGo(W); }
    else { my.last.to = C.rank(W, p); if (won && moved && my.last.to) my.last.why = { up: before.rank == null || my.last.to < before.rank ? moved.up : [], down: moved.down }; if ((won && (p.st >= 3 || champ || (my.last.to <= 4 && p.st >= 2))) || C.overdue(W)) scout(W);
      if (C.overdue(W) && !my.deals.length) { my.last.over = 1; note(W, `That was the last fight of your contract, and ${o.name} does not offer you a new one.`); letGo(W, true); } }
    return my.last;
  };
  C.end = function (W, why) { const p = C.me(W); C.pullOut(W); W.my.offers = []; W.my.deals = []; W.my.deal = null; if (W.my.body) p.size = Math.round(C.size(W, p) * 100) / 100; C.retire(W, p, why); p.mine = 1; W.my.done = { why, week: W.week }; C.news(W, `${p.n} retires at ${Math.floor(C.age(W, p))} with a record of ${C.record(p)}.`, 9); };
  /* One sentence on what a career amounted to. */
  C.verdict = function (W, p) {
    if (p.leg >= C.HALL * 3) return 'One of the greatest there has ever been.';
    if (p.leg >= C.HALL) return 'A Hall of Famer.';
    if (p.tp >= 6) return 'A champion of the world.';
    if (p.top >= 6) return 'Good enough to fight the best in the world.';
    if (p.tt) return `${p.tt > 1 ? 'A champion ' + p.tt + ' times over' : 'A champion'}, and that can never be taken away.`;
    return p.top >= 4 ? 'A true professional who fought all over the world.' : 'A hard-working fighter who gave it everything.';
  };
  C.bodyText = lon => (lon > 80 ? 'Fresh' : lon > 60 ? 'Well kept' : lon > 40 ? 'Some miles on it' : lon > 22 ? 'Worn' : lon > 8 ? 'Breaking down' : lon > 0 ? 'Nearly done' : 'Used up');

  /* ---------- keeping it ---------- */
  C.pack = W => JSON.stringify(Object.assign({}, W, { dice: W.rng.s }));
  C.unpack = text => { const W = JSON.parse(text); if (!W || !(W.v === 1 || W.v === 2) || !W.orgs || !W.people) return null; if (W.me != null) W.people[W.me].you = 1;
    /* saves from before organizations kept an eye on recent results */
    const old = new Map(W.orgs.flatMap(o => o.m).map(id => W.people[id]).filter(p => p.run == null).map(p => [p.id, p]));
    if (old.size) { for (const p of old.values()) p.run = ''; for (const f of W.fights) for (const i of [0, 1]) { const p = old.get(f[1 + i]); if (p && f[6] === p.org && f[0] >= (p.moved || 0)) p.run = (p.run + (f[3] === 2 ? 'D' : f[3] === i ? 'W' : 'L')).slice(-6); } }
    for (const x of W.news) if (/ weight by .*(pound| lb\b)/.test(x.text)) x.text = x.text.replace('half a pound', '0.5 lb').replace('a pound', '1 lb').replace(/([\d.]+) (?:pounds?|lb)\b/, (m, n) => C.kg(+n));      // 1.13.0 wrote pounds
    C.live(W); C.refit(W); C.relist(W); C.termsFor(W); C.dealsFor(W);
    if (W.v === 1) C.calendar(W);
    for (const o of W.orgs) if (o.card && !o.card.ven) C.findHall(W, o);                 // cards from before there were halls
    return W;
  };
})(globalThis.MMA = globalThis.MMA || {});
