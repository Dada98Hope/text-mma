/*
 * Career mode: the sport. Organizations in six tiers, their shows, champions, signings and cuts, one week at a time.
 * An organization: { id, name, tier, city, venue rules, m members, champ, since, df, next show, ev show number, card and past (see events.js), seen the ranking before the last show, reigns [[id, from, to, defenses]], vac }
 * A fight on record: [week, a, b, 0 a won | 1 b won | 2 draw, how, round, org id, title 0|1, seconds].  a is the red corner
 */
(function (MMA) {
  const C = MMA.Career, clamp = MMA.clamp, T = MMA.TIERS, Q = MMA.QUICK;
  C.HALL = 800;
  C.KOS = [['punches', 30], ['ground and pound', 20], ['head kick', 8], ['right hand', 14], ['left hook', 12], ['knee', 6], ['elbows', 7], ['body shot', 5]];
  C.news = (W, text, big = 1, org = null) => { W.news.unshift({ w: W.week, text, big, org }); if (W.news.length > 90) W.news.length = 90; };
  C.orgOf = (W, p) => (p.org == null ? null : W.orgs.find(o => o.id === p.org));
  C.org = (W, id) => W.orgs.find(o => o.id === id) || W.gone.find(o => o.id === id);

  /* ---------- organizations ---------- */
  C.found = function (W, tier) {
    const r = W.rng, n = MMA.NATIONS[r.int(0, MMA.NATIONS.length - 1)], taken = W.orgs.concat(W.gone).map(o => o.name);
    const brands = MMA.BRANDS.filter(b => !taken.some(x => x.includes(b))), pool = brands.length ? brands : MMA.BRANDS;
    let name, city;
    for (let k = 0; k < 20; k++) { city = r.pick(n.cities); name = MMA.fill(r.pick(MMA.ORG_NAMES[tier]), { c: city, n: n.name, b: r.pick(pool) }); if (!taken.includes(name)) break; }
    const ring = tier > 1 && tier < 6 && r.chance(MMA.RINGS[n.name] || .15), form = r.weighted(C.formats(tier, ring)), o = { id: W.next++, name, tier, city, nation: n.name, form, from: W.week, m: [], champ: null, since: 0, df: 0, vac: W.week, lastTitle: W.week, next: W.week + r.int(1, T[tier].gap), ev: 1, card: null, past: [], reigns: [], pay: Math.round(r.range(.85, 1.25) * 100) / 100 };
    o.rules = { venue: ring ? 'ring' : 'cage', patience: tier === 1 || ring ? 'quick' : 'normal', groundElbows: tier > 1 && !ring, groundKnees: ring || !!MMA.FORMATS[form].knees, soccerKicks: ring && r.chance(.6) };
    W.orgs.push(o);
    return o;
  };
  C.formats = (tier, ring) => (ring ? MMA.FORMAT_MIX.ring : MMA.FORMAT_MIX.cage[tier]);
  /* Saves from before organizations had formats: everybody picks one now, except the one you are signed with. Its dice are its own, so nothing else changes. */
  C.refit = function (W) {
    const mine = W.me == null ? null : W.people[W.me].org;
    for (const o of W.orgs) if (!MMA.FORMATS[o.form]) {
      o.form = o.id === mine ? (o.tier === 1 ? 'short' : 'std') : new MMA.RNG(o.id * 7919 + 17).weighted(C.formats(o.tier, o.rules.venue === 'ring'));
      if (MMA.FORMATS[o.form].knees) o.rules.groundKnees = true;
    }
  };
  /* Saves from before the ranking was a list that people move in: every organization gets one, by what its people have done. */
  C.relist = function (W) {
    if (W.places === 2) return; W.places = 2;
    const worth = p => merit(W, p) - (p.of === 1 ? 50 : 0);                                // one night is not much to go by
    for (const o of W.orgs) {
      for (const id of o.m) { delete W.people[id].lim; delete W.people[id].low; }
      o.m.sort((a, b) => worth(W.people[b]) - worth(W.people[a]));
      const list = o.m.filter(id => W.people[id].of > 1 || id === o.champ).slice(0, 5); o.m = list.concat(o.m.filter(id => !list.includes(id)));      // and nobody is in the top five after it
      if (o.seen) { const no = o.seen.no; C.remember(W, o); o.seen.no = no; }
    }
    const p = W.me == null ? null : W.people[W.me], L = W.my && W.my.last;
    if (L && L.to != null && p && p.org === L.org) { L.to = C.rank(W, p); delete L.why; }
  };
  C.leaveOrg = function (W, p) {
    const o = C.orgOf(W, p);
    if (!o) return;
    o.m = o.m.filter(id => id !== p.id);
    if (o.champ === p.id) C.vacate(W, o);
    p.org = null; p.of = 0; p.run = ''; delete p.miss; delete p.deal;
  };
  C.vacate = (W, o) => { if (o.champ == null) return; o.reigns.push([o.champ, o.since, W.week, o.df]); o.champ = null; o.vac = W.week; o.df = 0; };
  C.join = function (W, p, o) { C.leaveOrg(W, p); W.free = W.free.filter(id => id !== p.id); p.org = o.id; p.of = 0; p.run = ''; p.moved = W.week; p.top = Math.max(p.top, o.tier); o.m.push(p.id); };
  C.release = function (W, p) { p.was = C.orgOf(W, p).tier; C.leaveOrg(W, p); p.freed = W.week; W.free.push(p.id); };
  /* What somebody's results here are worth: who they beat, how they have been doing, how much people have seen of them, and how long ago that was. */
  const merit = (W, p) => p.elo + 15 * clamp(p.st, 0, 5) - 25 * clamp(-p.st, 0, 3) - ([140, 110, 60, 25][p.of] || 0) - (p.of ? clamp(W.week - p.last - 40, 0, 60) : 0);
  /*
   * The ranking is a list, kept in o.m, and people move in it when they fight. The champion is on top. Whoever has not fought here yet is not ranked, and comes last.
   */
  const ranked = (o, p) => p.of > 0 || p.id === o.champ;
  /*
   * How far a win takes somebody. It starts at the place of the better one of the two, and many things decide how much further it goes: how they won, their run,
   * who the other one is, their whole record, what the ratings say, their name, and how long they were away. A huge upset does not count in full yet,
   * least of all for somebody new. Beating somebody from further down counts for less, and every place near the top is harder to get than the one before.
   * Returns { at: the place in the list, up and down: what helped and what held them back, in words }.
   */
  const climb = function (W, o, p, foe, res, { order, was }) {
    const spot = q => { const i = order.indexOf(q); return i < 0 ? order.length : i; }, mine = spot(p), theirs = spot(foe), gap = mine - theirs, top = Math.min(mine, theirs), old = was.get(foe.id), up = [], down = [], off = o.champ == null ? 1 : 0;
    let n = 1; const add = (x, text) => { n += x; (x > 0 ? up : down).push(text); };
    if (res.how !== 'DEC') add(res.round === 1 ? 2 : 1, res.round === 1 ? 'a first-round finish' : 'the finish');
    if (p.st >= 3) add(p.st >= 5 ? 2 : 1, `${p.st} wins in a row`);
    if (old.st >= 3) add(1, `you ended a run of ${old.st} wins`); else if (old.st <= -2) add(-1, 'they were on a losing run');
    if (o.reigns.some(x => x[0] === foe.id)) add(1, 'you beat a former champion');
    if (p.w >= 8 && p.w >= 4 * p.l) add(1, 'your record');
    if (p.of >= 3 && order[top]) { const more = merit(W, p) - merit(W, order[top]); if (more > 60) add(more > 130 ? 2 : 1, 'your results so far'); }
    if (C.draw(p) >= 65) add(1, 'your name');
    if (W.week - was.get(p.id).last > 52 && p.w + p.l + p.d > 1) add(-1, 'you were away for a long time');
    if (gap <= -3) { n *= gap <= -8 ? .2 : .5; down.push(old.of ? 'they were ranked well below you' : 'they were not ranked yet'); }
    const early = p.of <= 2 ? Math.round(Math.max(0, gap - 4) * .35) : Math.round(Math.max(0, gap - 7) * .25); if (early) down.push(p.of === 1 ? 'it was your first fight there' : 'one big upset is not enough yet');
    let at = Math.min(mine, top + early); n = clamp(n, 0, 7);
    for (;;) { const rank = at + off, cost = rank > 10 ? 1 : rank > 5 ? 1.5 : 2.2; if (at <= 0 || n < cost - .01) break; n -= cost; at--; }
    let more = 0; while (more < 8 && at > 0 && order[at - 1].id !== o.champ && order[at - 1] !== foe && order[at - 1].st <= 0 && merit(W, order[at - 1]) < merit(W, p) - 15) { at--; more++; }
    if (more) up.push('others above you have been losing');
    if (p.of === 1) at = Math.max(at, Math.min(mine, 6 - off));                          // nobody is in the top five after one night
    if (at === mine && at + off > 0 && at + off <= 10 && !down.length) down.push('every place near the top is hard to get');
    if (gap > 0) up.unshift(theirs + off ? `you beat ${old.of ? '#' + (theirs + off) : 'somebody above you'}` : 'you beat the champion');
    return { at, up, down };
  };
  /* Where a loss takes somebody: at least a place down, and past the people with better results, but not all the way at once. */
  const fall = function (W, list, at, worth) {
    const most = Math.max(4, Math.ceil(list.length * .35)); let to = at;
    while (to + 1 < list.length && to - at < most && merit(W, list[to + 1]) > worth - (to === at ? 150 : 0)) to++;
    return to;
  };
  /* Would be here after one more loss, 0 for the best and 1 for the last. then: the same person after it. */
  C.sunk = function (W, o, p, then) {
    const list = C.ranking(W, o).filter(q => q === p || ranked(o, q)), at = list.indexOf(p);
    return (Math.max(fall(W, list, at, merit(W, then)), at + 1) + 2) / list.length;
  };
  /* 0 for the best and 1 for the last, of those who are ranked. */
  C.depth = (W, o, p) => { const list = C.ranking(W, o).filter(q => ranked(o, q)); return Math.max(0, list.indexOf(p)) / list.length; };
  /* Moves two people after their fight. before: { order, was }, the ranked people and the two of them as they were. */
  function place(W, o, a, b, res, { order, was }) {
    const list = order.slice(), lost = res.win === 2 ? null : res.win ? a : b, won = res.win === 2 ? null : res.win ? b : a; let out = null;
    for (const p of [a, b]) if (!list.includes(p)) list.push(p);                         // a first fight here starts from the bottom
    if (won) { out = climb(W, o, won, lost, res, { order, was }); list.splice(list.indexOf(won), 1); list.splice(Math.min(out.at, list.length), 0, won); }
    if (lost) { const at = list.indexOf(lost), to = fall(W, list, at, merit(W, lost)); list.splice(at, 1); list.splice(to, 0, lost); }
    o.m = list.map(p => p.id).concat(o.m.filter(id => !list.includes(W.people[id])));
    return out;
  }
  /*
   * After every show the rest of the ranking settles a little: whoever has clearly better results than the one right above them moves up a place,
   * and nobody is in the top five after a single night. It happens before the next card is made, so that corners and ranks on a card stay true.
   */
  C.tidy = function (W, o) {
    const list = C.ranking(W, o).filter(p => ranked(o, p));
    for (let i = list.length - 1; i > 0; i--) if (list[i - 1].id !== o.champ && merit(W, list[i]) > merit(W, list[i - 1]) + (list[i].st > 0 && list[i - 1].st < 0 ? 5 : 30)) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; i--; }
    for (let i = 0, top = 0; top < 5 && i < list.length; i++) {
      if (list[i].id === o.champ) continue; top++; if (list[i].of !== 1) continue;
      const j = list.findIndex((q, k) => k > i && q.of > 1 && merit(W, q) > merit(W, list[i]) - 80); if (j > 0) list.splice(i, 0, list.splice(j, 1)[0]);
    }
    o.m = list.map(p => p.id).concat(o.m.filter(id => !list.includes(W.people[id])));
  };
  C.ranking = function (W, o) {
    const all = o.m.map(id => W.people[id]), rest = all.filter(p => !ranked(o, p)).sort((a, b) => merit(W, b) - merit(W, a));
    return all.filter(p => p.id === o.champ).concat(all.filter(p => p.of > 0 && p.id !== o.champ), rest);
  };
  /* 0 for the champion, 1 for the top contender, and so on. */
  C.rank = (W, p) => { const o = C.orgOf(W, p); if (!o) return null; const at = C.ranking(W, o).indexOf(p); return o.champ == null ? at + 1 : at; };
  /* The same, as it stands next to a name: 'C', '#3', or nothing for people who have not fought there yet. */
  C.rankTag = (W, p) => { const at = p && !p.x && !p.ret ? C.rank(W, p) : null; return at === 0 ? 'C' : at && p.of ? `#${at}` : ''; };
  /* The ranking as it was before the first fight of a show. The place in the list is the rank, 0 for the champion, and nobody at 0 means that the title was vacant. */
  C.remember = function (W, o) { o.seen = { no: o.ev, list: (o.champ == null ? [0] : []).concat(C.ranking(W, o).filter(p => ranked(o, p)).map(p => p.id)) }; };
  /*
   * What changed in a ranking since then, by fighter: { by } places up, or down below zero. Whoever has not fought there yet is new, and that
   * says where they came from: { from: 'up' | 'down' | 'same' | 'back' | 'first' | '', tier }. 'first' never fought for anybody else.
   */
  C.moves = function (W, o) {
    const out = {}, fresh = new Map(), order = C.ranking(W, o), off = o.champ == null ? 1 : 0;
    order.forEach((p, i) => {
      const was = o.seen && p.of ? o.seen.list.indexOf(p.id) : -1;
      if (was >= 0) out[p.id] = { by: was - i - off };
      else if (!p.of || o.seen) { out[p.id] = { from: p.w + p.l + p.d > p.of ? '' : 'first' }; if (!out[p.id].from) fresh.set(p.id, p); }
    });
    for (let i = W.fights.length - 1; i >= 0 && fresh.size; i--) for (const n of [1, 2]) {
      const f = W.fights[i], p = fresh.get(f[n]);
      if (!p || f[0] > p.moved) continue;
      const old = C.org(W, f[6]); fresh.delete(p.id);
      if (old) out[p.id] = { from: old === o ? 'back' : old.tier < o.tier ? 'up' : old.tier > o.tier ? 'down' : 'same', tier: old.tier };
    }
    return out;
  };
  /* Every title somebody has held, newest first. to is missing while they still hold it. */
  C.titles = (W, p) => W.orgs.concat(W.gone).flatMap(o => o.reigns.filter(x => x[0] === p.id).map(([, from, to, df]) => ({ org: o, from, to, df })).concat(o.champ != null && o.champ === p.id ? [{ org: o, from: o.since, to: null, df: o.df }] : [])).sort((a, b) => b.from - a.from);
  /* Title fights and contender fights go longer than the rest in most places. */
  C.rules = function (o, long) {
    const f = MMA.FORMATS[o.form] || MMA.FORMATS[o.tier === 1 ? 'short' : 'std'];
    return Object.assign({ name: o.name, rounds: (long ? f.long : f.rounds).slice(), rest: f.rest || 60, scoring: f.scoring || 'must', extra: (!long && f.extra) || 0 }, o.rules);
  };

  /* ---------- fights ---------- */
  /* Chance that a beats b, by the fitted model. */
  C.edge = (a, b) => MMA.STATS.reduce((x, s, i) => x + (a.s[i] - b.s[i]) * Q.weight[s.key], 0);
  C.quick = function (W, a, b, rules) {
    const R = rules.rounds, [haste, when] = Q.pace[R.join()], r = W.rng, x = C.edge(a, b) + C.shape1(W, a, W.week) - C.shape1(W, b, W.week), draw = r.chance(rules.scoring === 'whole' ? 0 : rules.extra ? .002 : .011), first = r.chance(MMA.sigmoid(x)), win = first ? a : b, by = first ? x : -x;
    const [k, s] = Q.wins[win.bg], level = (C.ovr(a) + C.ovr(b)) / 2, finish = clamp(1 + .1 * by + (60 - level) * .004, .6, 1.25);
    let ko = k * .78 * finish * (C.cls(W) ? Math.pow(C.cls(W).pow, 3.8) : 1), sub = s * .68 * finish; if (ko + sub > .93) { const k2 = .93 / (ko + sub); ko *= k2; sub *= k2; }
    const more = (1 - Math.pow(1 - ko - sub, haste)) / (ko + sub); ko *= more; sub *= more;
    const d = r.next(), how = draw ? 'Draw' : d < ko ? 'KO' : d < ko + sub ? 'SUB' : 'DEC';
    const over = how === 'DEC' || how === 'Draw', secs = n => R[n - 1] || rules.extra;
    const round = over ? R.length + (rules.extra && (draw || r.chance(.33)) ? 1 : 0) : r.weighted(when.map((v, i) => [i + 1, v]));
    return { win: draw ? 2 : first ? 0 : 1, how, detail: how === 'KO' ? r.weighted(C.KOS) : how === 'SUB' ? r.weighted(Q.subs) : '', round, sec: over ? secs(round) : r.int(8, secs(round) - 1) };
  };
  /* Writes a finished fight into the world: records, ratings, belts, wear and time off. Returns how far the winner climbs and why, see climb. */
  C.apply = function (W, o, a, b, res, title, no) {
    if (title && no != null && (res.win === 2 || (res.win ? b : a).id === no)) title = false;      // missed weight: whoever did cannot win it
    if (!o.seen || o.seen.no !== o.ev) C.remember(W, o);
    const r = W.rng, sc = res.win === 2 ? .5 : 1 - res.win, ex = 1 / (1 + Math.pow(10, (b.elo - a.elo) / 400)), k = p => (p.w + p.l < 8 ? 56 : 34), bonus = res.how === 'KO' || res.how === 'SUB' ? 1.15 : 1;
    const champ = o.champ, da = (sc - ex) * bonus, before = { order: C.ranking(W, o).filter(p => ranked(o, p)), was: new Map([a, b].map(p => [p.id, { st: p.st, last: p.last, of: p.of }])) };
    a.elo = Math.round((a.elo + da * k(a)) * 10) / 10; b.elo = Math.round((b.elo - da * k(b)) * 10) / 10;
    const rank = p => { const at = p.of ? o.seen.list.indexOf(p.id) : -1; return at < 0 ? null : at; };   // going into the show: 0 for the champion, null for somebody new
    W.fights.push([W.week, a.id, b.id, res.win, C.code(W, res), res.round, o.id, title ? 1 : 0, res.sec, rank(a), rank(b)]); C.noteFight(W, W.fights[W.fights.length - 1]);
    for (const [p, won] of [[a, res.win === 0], [b, res.win === 1]]) {
      p.met = [p === a ? b.id : a.id, ...(p.met || [])].slice(0, 3);                    // so nobody books it again too soon
      const lost = res.win !== 2 && !won;
      if (won) { p.w++; p.st = Math.max(0, p.st) + 1; if (res.how === 'KO') p.ko++; if (res.how === 'SUB') p.sb++; p.leg += Math.pow(o.tier, 3) * .06; }
      else if (lost) { p.l++; p.st = Math.min(0, p.st) - 1; } else { p.d++; p.st = 0; }
      if (p.id !== W.me) C.fought(W, o, p, won, !!title && won && champ !== p.id);
      p.last = W.week; p.of++; p.bk = 0; p.run = ((p.run || '') + (won ? 'W' : lost ? 'L' : 'D')).slice(-6);      // what this organization has seen of them
      if (p.id !== W.me) {
        p.lon = Math.max(0, p.lon - r.range(.3, 1.3) - (lost && res.how === 'KO' ? r.range(1.5, 5) : lost ? .7 : 0));
        p.out = W.week + r.int(7, 13) + (lost ? 2 : 0) + (lost && res.how === 'KO' ? 6 : 0) + (r.chance(.1) ? r.int(8, 30) : 0);
      }
    }
    const moved = place(W, o, a, b, res, before);
    if (title) {
      o.lastTitle = W.week;
      const win = res.win === 2 ? null : res.win === 0 ? a : b;
      if (champ != null && (win == null || win.id === champ)) { o.df++; if (win) { win.df++; win.leg += Math.pow(o.tier, 3) * .7; } if (o.tier >= 5 && win) C.news(W, `${win.n} defends the ${o.name} title against ${(win === a ? b : a).n}${C.how(res)}.`, o.tier, o.id); }
      else if (win) {
        C.vacate(W, o);
        o.champ = win.id; o.since = W.week; o.df = 0; o.vac = null; win.tt++; win.leg += Math.pow(o.tier, 3) * .7; win.tp = Math.max(win.tp || 0, o.tier);
        C.news(W, `${win.n} beats ${(win === a ? b : a).n}${C.how(res)} to become ${o.name} champion.`, o.tier + 1, o.id);
      }
    }
    return moved;
  };
  /* Endings repeat, so each is written down once and fights only carry its number: 'K3', 'S0', 'D' or 'X' for a draw. */
  C.code = function (W, res) {
    if (res.how === 'DEC') return 'D'; if (res.how === 'Draw') return 'X';
    let i = W.ends.indexOf(res.detail); if (i < 0) i = W.ends.push(res.detail) - 1;
    return res.how[0] + i;
  };
  C.how = res => (res.how === 'KO' ? ` by knockout in round ${res.round}` : res.how === 'SUB' ? ` by ${res.detail} in round ${res.round}` : res.how === 'DEC' ? ' on the scorecards' : ' in a draw');
  C.bout = (W, o, a, b, title, top, no) => C.apply(W, o, a, b, C.quick(W, a, b, C.rules(o, title || top)), title, no);

  /* ---------- every four weeks: learn, age, cut, retire, sign ---------- */
  C.month = function (W) {
    const r = W.rng; C.renew(W, true);
    for (const o of W.orgs) {
      const order = C.ranking(W, o), n = order.filter(p => ranked(o, p)).length;
      order.forEach((p, i) => {
        if (p.id === W.me) return;
        C.develop(W, p, 4 / 52, .9 + .05 * o.tier);
        if (p.bk) return;
        if (C.quits(W, p)) return C.retire(W, p);
        const why = C.review(W, o, p, i / n);
        if (!why) return;
        if (o.tier === 6) C.news(W, `${o.name} lets ${p.n} (${C.record(p)}) go after ${why}.`, 3, o.id);
        if (o.tier === 1 && r.chance(.6)) C.retire(W, p); else C.release(W, p);
      });
    }
    for (const id of W.free.slice()) { const p = W.people[id]; if (id === W.me) continue; C.develop(W, p, 4 / 52, .85); if (C.quits(W, p) || (W.week - p.freed > 20 && r.chance(.15 + Math.max(0, C.age(W, p) - 27) * .03))) C.retire(W, p); }
    for (let tier = 6; tier >= 1; tier--) for (const o of W.orgs) if (o.tier === tier) C.sign(W, o);
    C.renew(W, false);
  };
  C.quits = function (W, p) {
    const age = C.age(W, p), n = p.w + p.l;
    let c = age > 33 ? (age - 33) * .0035 : 0;
    if (p.lon < 25) c += .05; if (p.lon <= 0 || age > 45) return true;
    if (p.st <= -2) c += .01 + Math.max(0, age - 30) * .012;
    if (n >= 6 && p.w < p.l && p.top < 3) c += .04;
    if (age > 26 && p.top < 2) c += .02;
    return W.rng.chance(c);
  };
  C.sign = function (W, o) {
    const r = W.rng, t = T[o.tier];
    let open = Math.min(W.week - o.from < 5 ? 99 : 10, t.size - o.m.length);
    if (open <= 0) return;
    if (o.tier === 1) {
      const back = W.free.map(id => W.people[id]).filter(p => p.id !== W.me && p.was <= 2 && p.st > -4 && C.age(W, p) < 31);
      const taste = C.taste(W, o), again = taste === MMA.TASTES.chances ? .5 : .3, home = taste === MMA.TASTES.home ? MMA.NATIONS.findIndex(n => n.name === o.nation) : -1;
      while (open-- > 0) C.hire(W, o, back.length && r.chance(again) ? back.pop() : C.birth(W, { c: home >= 0 && r.chance(.7) ? home : null, age: r.weighted([[18, 4], [19, 3], [20, 2.5], [21, 2], [22, 1.2], [24, .6]]) + r.next() }));
      return;
    }
    /* results, form, skill, age, what their scouts believe, and what this organization is looking for */
    const need = o.m.length < t.size * .7 ? 2 : 0;                                       // short of people: less picky
    const pool = [], eye = (p, x) => pool.push([p, p.elo + 22 * clamp(p.st, 0, 7) + (28 - C.age(W, p)) * 4 - Math.max(0, C.age(W, p) - 31) * 18 + C.ovr(p) * 4 + 4 * C.future(W, o, p) + 4 * C.like(W, o, p) + x + r.gauss(0, 35)]);
    for (const q of W.orgs) {
      const step = o.tier - q.tier;
      if (step < 0 || step > 2 || q === o) continue;
      /* whoever is under contract costs money to get out, unless they may step up for free. With one fight left it is cheaper to wait. At the same level only whoever is fought out may move */
      for (const id of q.m) {
        const p = W.people[id], d = p.deal, held = q.champ === id; if (id === W.me || !d) continue;
        if (!step) { if (d.left <= 0 && !p.bk && !held && !p.miss && p.st > 0) eye(p, -20); continue; }
        if (d.left === 1 && !d.c.out && r.chance(.5)) continue;
        if (held && q.df < 2 && W.week - q.since < 60) continue; if (id !== W.me && !p.bk && p.st >= (step === 2 ? 5 : o.tier === 6 ? 2 : 1) - need && p.of >= (need ? 1 : 2) && W.week - (p.moved || 0) > 20) eye(p, (held ? 90 : 0) - 1.5 * C.buyout(W, o, p));
      }
    }
    for (const id of W.free) { const p = W.people[id]; if (id !== W.me && p.was >= o.tier && p.st > -5 && (p.was > o.tier || p.st >= 0 || r.chance(need ? .6 : .1))) eye(p, -40); }
    pool.sort((a, b) => b[1] - a[1]);
    for (const [p] of pool) { if (open <= 0) break; if (C.hire(W, o, p)) open--; }
  };

  /* ---------- once a year: organizations come and go, and the year's best is named ---------- */
  C.newYear = function (W) {
    const r = W.rng, y = C.year(W) - 1, from = W.week - 52, big = W.orgs.find(o => o.tier === 6), score = new Map();
    for (let i = W.fights.length - 1; i >= 0 && W.fights[i][0] >= from; i--) {
      const [, a, b, win, how, , org, title] = W.fights[i], o = C.org(W, org);
      if (win !== 2) { const id = win ? b : a; score.set(id, (score.get(id) || 0) + Math.pow(o.tier, 2) * (title ? 2.2 : 1) * (how === 'D' ? 1 : 1.25)); }
    }
    const best = [...score].sort((a, b) => b[1] - a[1])[0];
    W.years.push({ y, champ: big.champ, best: best ? best[0] : null });
    if (best) { W.people[best[0]].foty = (W.people[best[0]].foty || 0) + 1; W.people[best[0]].leg += 40; C.news(W, `${W.people[best[0]].n} is the ${y} Fighter of the Year.`, 7); }
    const mine = W.me != null ? W.people[W.me].org : null;
    for (const o of W.orgs.slice()) {
      if (o.tier === 6 || o.id === mine || W.week - o.from < 156 || !r.chance([0, .05, .045, .035, .025, .015][o.tier])) continue;
      C.vacate(W, o);
      for (const id of o.m.slice()) { const p = W.people[id]; if (p.bk) p.bk = 0; C.release(W, p); p.was++; } o.card = null; o.past = []; delete o.seen;                       // not their fault: same level again
      W.orgs = W.orgs.filter(x => x !== o); delete o.m; o.to = W.week; W.gone.push(o);
      const fresh = C.found(W, o.tier);
      C.news(W, `${o.name} closes its doors. ${fresh.name} opens in ${fresh.city}.`, o.tier);
    }
    C.prune(W);
  };
  /* Forget the people nobody would look up, so a saved world stays small. */
  C.prune = function (W) {
    const old = W.week - 2600, keep = p => !p.ret || p.you || W.week - p.ret < 52 || (p.ret > old ? p.mine || p.leg > 160 || p.tp >= 5 : p.leg > C.HALL);
    /* after fifty years only world title fights and your own are remembered one by one */
    W.fights = W.fights.filter(f => f[0] > old || (f[7] && C.org(W, f[6]).tier === 6) || W.people[f[1]].you || W.people[f[2]].you);
    for (const id in W.people) { const p = W.people[id]; if (!p.x && !keep(p)) W.people[id] = { id: p.id, n: p.n, x: 1 }; }
    W.fights = W.fights.filter(f => !W.people[f[1]].x || !W.people[f[2]].x);
    const seen = new Set(W.fights.flatMap(f => [f[1], f[2]])); for (const o of W.orgs.concat(W.gone)) for (const x of o.reigns) seen.add(x[0]); for (const y of W.years) { seen.add(y.champ); seen.add(y.best); } for (const id of W.hall) seen.add(id);
    for (const id in W.people) if (W.people[id].x && !seen.has(+id)) { W.used.delete(W.people[id].n); delete W.people[id]; }
  };

  C.tick = function (W) {
    C.closeNight(W);                                                                     // whatever nobody stayed to watch
    W.week++;
    if (W.week % 52 === 0) C.newYear(W);
    if (W.week % 4 === 0) C.month(W);
    C.shows(W);
  };

  /* ---------- making a world ---------- */
  /* Returns an iterator: every step simulates one more year, so the screen can show it happening. */
  C.create = function* (seed, now, cls = null) {
    const r = new MMA.RNG(seed), years = r.int(35, 55), W = { v: 2, places: 2, seed, start: now - years, years: [], week: 0, next: 1, people: {}, orgs: [], gone: [], free: [], fights: [], ends: [], news: [], hall: [], me: null, my: null }; if (cls != null) W.cls = cls;
    C.live(W, r);
    for (let tier = 6; tier >= 1; tier--) for (let n = r.int(...T[tier].orgs); n > 0; n--) C.found(W, tier);
    /* the first generation: already grown, sorted into tiers by how good they are */
    const spots = W.orgs.reduce((n, o) => n + T[o.tier].size, 0), first = [];
    for (let n = 0; n < spots; n++) {
      const age = clamp(18 + Math.abs(r.gauss(0, 8)), 18, 37), p = C.birth(W, { age });
      const at = W.week; for (let y = 18; y < age; y++) { W.week = Math.round(p.b + y * 52); C.develop(W, p, 1, 1); } W.week = at;
      p.elo = 1000 + (C.ovr(p) - 42) * 20 + r.gauss(0, 60); first.push(p);
    }
    first.sort((a, b) => b.elo - a.elo);
    const order = W.orgs.slice().sort((a, b) => b.tier - a.tier);
    for (let tier = 6; tier >= 1; tier--) { const list = order.filter(o => o.tier === tier); for (let n = 0; n < T[tier].size * list.length; n++) { const o = list[n % list.length], p = first.shift(); C.join(W, p, o); p.deal = C.dealFor(W, o, p, 'renew'); p.deal.left = r.int(1, p.deal.n); p.of = 1; p.w = Math.round(Math.max(0, (C.age(W, p) - 18) * r.range(.9, 2))); p.l = Math.round(p.w * r.range(.1, .6)); } }
    for (let y = 0; y < years; y++) { for (let n = 0; n < 52; n++) C.tick(W); yield { W, year: C.year(W) - 1, done: y + 1, of: years }; }
    return W;
  };
  /* The parts that are not saved as they are: the dice, and the names in use. */
  C.live = (W, rng) => { Object.defineProperty(W, 'rng', { value: rng || new MMA.RNG(W.dice), enumerable: false, configurable: true }); Object.defineProperty(W, 'used', { value: new Set(Object.values(W.people).map(p => p.n)), enumerable: false, configurable: true }); Object.defineProperty(W, 'pairs', { value: new Map(), enumerable: false, configurable: true }); for (const f of W.fights) C.noteFight(W, f); return W; };
  /* A fighter's fights, newest first. belt says what a title fight meant for them: won, kept, lost, or nothing. */
  C.log = function (W, id) {
    const held = C.titles(W, { id }), HOW = { K: 'KO', S: 'SUB', D: 'DEC', X: 'Draw' };
    return W.fights.filter(f => f[1] === id || f[2] === id).reverse().map(f => {
      const red = f[1] === id, at = f[red ? 10 : 9], res = f[3] === 2 ? 'D' : (f[3] === 0) === red ? 'W' : 'L', here = f[7] ? held.filter(t => t.org.id === f[6]) : [];
      const belt = res === 'W' && here.some(t => t.from === f[0]) ? 'won' : res === 'L' ? (here.some(t => t.to === f[0]) ? 'lost' : '') : here.some(t => t.from < f[0] && (t.to == null || f[0] <= t.to)) ? 'kept' : '';
      return { week: f[0], foe: W.people[red ? f[2] : f[1]], res, how: HOW[f[4][0]], detail: f[4].length > 1 ? W.ends[+f[4].slice(1)] : '', round: f[5], org: C.org(W, f[6]), title: !!f[7], belt, sec: f[8], tag: at == null ? '' : at ? `#${at}` : 'C' };
    });
  };
  /* The last few results of everybody in a list, oldest first: { id: ['W', 'L', 'D'] }. One pass over the record books for the whole list. */
  C.form = function (W, list, most = 5) {
    const out = {}; let open = list.length; for (const p of list) out[p.id] = [];
    for (let i = W.fights.length - 1; i >= 0 && open; i--) { const f = W.fights[i]; for (const n of [0, 1]) { const a = out[f[1 + n]]; if (a && a.length < most) { a.unshift(f[3] === 2 ? 'D' : f[3] === n ? 'W' : 'L'); if (a.length === most) open--; } } }
    return out;
  };
  C.greats = W => Object.values(W.people).filter(p => p.leg > 0).sort((a, b) => b.leg - a.leg);
  C.world = W => W.orgs.flatMap(o => o.m.map(id => W.people[id])).filter(p => p.of || p.w > 4).sort((a, b) => b.elo - a.elo);
})(globalThis.MMA = globalThis.MMA || {});
