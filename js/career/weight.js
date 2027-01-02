/*
 * Career mode: weight. The whole world fights in one class, W.cls (a place in MMA.CLASSES). Saves from before there were classes have none until the player picks one.
 * Everybody else's body follows from who they are: the same person and week always give the same weight cut, so nothing has to be saved.
 * Yours is my.body = { lean, fat } in pounds, my.build (-1 small, 0 average, 1 big for the class), my.eat (MMA.EATING) and my.food (MMA.FOOD).
 * After the weigh-in fight.wt = { lb, in, over, odds, drain, night, how, foe: { in, over, drain, night } }. over is how much somebody missed by.
 * When only one of the two missed, the other one decides: fight for half of the purse of whoever missed, or call it off. wt.call is 'take' once that is settled.
 * half is what you could take, and until you say so wt.ask is 1. fine and bonus are what has been taken. A fight that is called off becomes my.off = { week, org, foe, by: who said no, miss, pay, say }.
 * Out hurt also ends up in my.off: by is 'hurt' or 'doc' (not cleared), with what, until, sub (who took your place), early (before the card was out) and belt (you were the champion).
 * p.miss counts weigh-ins missed in a row. On a card x.scale = 1 once they have weighed in, x.miss = [a, b] in pounds over, x.no is somebody who cannot win the title tonight.
 */
(function (MMA) {
  const C = MMA.Career, clamp = MMA.clamp, half = x => Math.round(x * 2) / 2, one = x => Math.round(x * 10) / 10;
  C.cls = W => MMA.CLASSES[W.cls] || null;
  const dice = (W, p, n) => { let h = 2166136261; for (const x of [W.seed, p.id, n]) { h = Math.imul(h ^ (x | 0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; } return new MMA.RNG(h); };
  const LEANEST = .07, usual = c => (c.id === 'heavy' ? .2 : .14);                        // body fat between fights
  /* The most the scale may say. One pound of grace, but not when a title is on the line. */
  C.limit = (W, title) => C.cls(W).limit + (title || C.cls(W).id === 'heavy' ? 0 : 1);

  /* ---------- bodies ---------- */
  const mine = (W, p) => p.id === W.me && W.my && W.my.body;
  /* -1 small for the class, 1 big for it. */
  C.size = function (W, p) {
    const c = C.cls(W); if (!c) return 0;
    if (mine(W, p)) return clamp((W.my.body.lean / (1 - usual(c)) / c.limit - c.walk) / c.span, -1.6, 1.6);
    if (p.size != null) return p.size;                                                    // somebody you used to be
    const r = dice(W, p, 11); return clamp((r.next() + r.next() + r.next() + r.next() - 2) * .9, -1.2, 1.2);
  };
  C.sizeText = (W, p) => { const s = C.size(W, p); return MMA.SIZE_WORDS.find(x => s < x[0])[1]; };
  /* What somebody weighs between fights. */
  C.walk = (W, p) => (mine(W, p) ? W.my.body.lean + W.my.body.fat : Math.round(C.cls(W).limit * (C.cls(W).walk + C.cls(W).span * C.size(W, p))));
  /* What losing this share of the body weight in a few days takes out of you, 0 to 1.3. */
  C.drain = pct => clamp(Math.pow(Math.max(0, pct - .02) / .08, 1.35), 0, 1.3);
  /* Somebody else's weight cut for a fight that week. They all aim for the limit itself, without the extra pound, so it is good for a title too. */
  C.cutOf = function (W, p, week) {
    const c = C.cls(W), r = dice(W, p, week + 101), pro = dice(W, p, 23).next(), s = C.size(W, p), limit = C.limit(W), o = C.orgOf(W, p), tier = o ? o.tier : 3;
    const lb = c.id === 'heavy' ? C.walk(W, p) * r.range(.97, 1.01) : limit * (1.056 + .024 * s - .012 * pro + r.gauss(0, .012)), need = Math.max(0, 1 - limit / lb), can = .1 + .012 * pro + .002 * tier + r.gauss(0, .012), bad = need > 0 && r.chance(clamp(.05 - .006 * tier + .018 * s - .02 * pro, .004, .08)), pct = Math.max(0, Math.min(need, Math.max(.03, can)) - (bad ? r.range(.003, .03) : 0));      // some camps go wrong
    const over = need > pct + 1e-9 ? Math.max(.5, half(lb * (1 - pct) - limit)) : 0, scale = over ? limit + over : Math.min(c.limit - half(r.next()), half(lb));
    return { in: scale, over, drain: C.drain(pct) * (1.1 - .05 * tier), night: Math.round(Math.max(scale, Math.min(lb, scale + lb * pct * .8 + 2))) };
  };
  /* By how much they missed. In a title fight the extra pound counts too. */
  const missed = (W, t, title) => (t.over ? t.over + C.limit(W) - C.limit(W, title) : 0);
  /* What the fight engine has to know about a body. */
  C.body = function (W, p, week) {
    const c = C.cls(W); if (!c) return undefined;
    const b = W.my && W.my.fight, d = mine(W, p) ? (b && b.wt ? b.wt.drain : 0) : C.cutOf(W, p, week).drain;
    return { size: C.size(W, p), drain: d, pow: c.pow, gas: c.gas };
  };
  /* The same for fights nobody watches, as points for the quick model. */
  C.shape1 = (W, p, week) => (C.cls(W) ? MMA.QUICK.size * C.size(W, p) - MMA.QUICK.drain * C.cutOf(W, p, week).drain : 0);

  /* ---------- your body ---------- */
  const frame = W => { const c = C.cls(W); return c.limit * (c.walk + c.span * W.my.build) * (1 - usual(c)); };
  C.pickClass = function (W, k, build) {
    const my = W.my, c = MMA.CLASSES[k]; W.cls = k; my.build = build; my.eat = 'auto'; my.food = 0;
    const young = C.age(W, C.me(W)) < 20 ? .98 : 1, lean = frame(W) * young; let fat = lean * usual(c) / (1 - usual(c));
    /* already signed for a fight when weight classes came: the camp has gone well so far */
    if (my.fight) fat = clamp(c.limit * (1.05 + .006 * Math.max(0, my.fight.week - W.week)) - lean, lean * .09, fat);
    my.body = { lean: one(lean), fat: one(fat) };
  };
  C.fatness = bd => bd.fat / (bd.lean + bd.fat);
  /* The coach's plan: normal food between fights, and a diet that starts in time. */
  C.eating = function (W, bd, eat, left, title) {
    if (eat !== 'auto') return eat;
    const c = C.cls(W), lb = bd.lean + bd.fat, f = C.fatness(bd);
    if (left == null) return f > usual(c) + .015 ? 'lean' : f < usual(c) - .01 ? 'big' : 'keep';
    const goal = C.limit(W, title) * (1.045 + .015 * W.my.build), need = lb - goal;
    if (need <= 0) return lb < goal * .96 && left > 4 && f < usual(c) ? 'big' : 'keep';
    const time = need / (lb * .006);
    return f < LEANEST + .005 ? 'keep' : time > left * 1.15 ? 'strict' : time > left - 1.5 ? 'lean' : 'keep';
  };
  /* One week of eating. Gives back the body after it. Only eating big on purpose builds more muscle than you are made for, and it goes away again. */
  C.eat = function (W, bd, how, food, age, own = W.my.eat === 'big') {
    const E = MMA.EATING[how], lb = bd.lean + bd.fat, f = C.fatness(bd), made = frame(W) * (age < 20 ? .98 : 1), top = made * (own ? 1.05 : 1), most = usual(C.cls(W)) + .1; let { lean, fat } = bd, d = lb * E.burn;
    if (d > 0) { d *= clamp((most - f) / .05, 0, 1); const up = d * E.lean * clamp((top - lean) / (top * .05), 0, 1); lean += up; fat += d - up; }
    else if (d < 0) {
      d *= clamp((f - LEANEST + .01) / .03, 0, 1);                                        // there is a point where nothing more comes off
      const m = Math.min(.8, E.lean * MMA.FOOD[food].keep * (1 + 22 * Math.max(0, .11 - f))); lean += d * m; fat += d * (1 - m);
    }
    /* training brings back the muscle you are built for */
    const back = (made - lean) * .03; if (back > 0 ? how !== 'strict' : !own) { lean += back; if (back > 0) fat = Math.max(Math.min(fat, lean * .075), fat - back * .5); }
    return { lean: Math.round(lean * 100) / 100, fat: Math.round(fat * 100) / 100 };
  };
  /* A week of your life at the table. Gives back how much it helps or hurts training. */
  C.table = function (W) {
    const my = W.my; if (!C.cls(W) || !my.body) return 1;
    const b = my.fight, how = C.eating(W, my.body, my.eat, b ? b.week - W.week + 1 : null, b && b.title), F = MMA.FOOD[my.food];
    my.cash -= F.fee; if (my.cash < 0) { my.cash += F.fee; my.food = 0; C.news(W, 'Good food costs money you do not have. You eat whatever is there.', 9); }
    my.body = C.eat(W, my.body, how, my.food, C.age(W, C.me(W))); my.ate = how;
    return MMA.EATING[how].pace * MMA.FOOD[my.food].pace * (C.fatness(my.body) > usual(C.cls(W)) + .07 ? .96 : 1);
  };
  /* What the scale will say in fight week if you go on like this: { lb, over, pct }. */
  C.forecast = function (W, week, title, eat = W.my.eat) {
    let bd = W.my.body; const age = C.age(W, C.me(W)); for (let n = week - W.week; n > 0; n--) bd = C.eat(W, bd, C.eating(W, bd, eat, n, title), W.my.food, age, eat === 'big');
    return need(W, bd, title);
  };
  const need = (W, bd, title) => { const lb = bd.lean + bd.fat, over = Math.max(0, lb - C.limit(W, title)); return { lb: one(lb), over: one(over), pct: over / lb }; };
  const WORDS = [[.0005, 'no weight cut at all'], [.03, 'an easy weight cut'], [.055, 'a normal weight cut'], [.08, 'a hard weight cut'], [.108, 'a dangerous weight cut'], [99, 'more than anybody can cut']];
  C.cutText = pct => WORDS.find(x => pct <= x[0])[1];

  /* ---------- the weigh-in ---------- */
  /* Your fight is this week and nobody has seen you on the scale yet. */
  C.mustWeigh = W => !!(C.cls(W) && W.my && W.my.fight && W.my.body && W.my.fight.week <= W.week && !W.my.fight.wt);
  /* The chance that a cut is enough, in whole percent: what has to go, next to what it can take off. Good food helps. A little is safe, and far too much is hopeless. */
  C.chance = function (pct, k, food = 1) {
    const q = pct / MMA.CUTS[k].most * (.7 + .3 * MMA.FOOD[food].cut); if (q < .3) return 1; if (q > 1.55) return 0;
    return clamp(Math.round(100 / (1 + Math.exp((q - 1) * 9))), 1, 99) / 100;
  };
  const toll = (pct, k, food) => { const c = MMA.CUTS[k]; return Math.max(c.least, C.drain(pct) * c.cost) * MMA.FOOD[food].cut; };
  /* What you can try, with the chance that it is enough and what it takes out of you. */
  C.cuts = function (W) {
    const b = W.my.fight, n = need(W, W.my.body, b.title), food = W.my.food;
    return { ...n, limit: C.limit(W, b.title), list: n.over ? Object.keys(MMA.CUTS).map(k => ({ k, odds: C.chance(n.pct, k, food), drain: toll(Math.min(n.pct, MMA.CUTS[k].most * 1.2), k, food) })) : [] };
  };
  C.weighIn = function (W, how = 'hard', sure) {                                          // sure: the fight goes ahead, whatever the scale says
    if (!C.mustWeigh(W)) return null;
    const my = W.my, r = W.rng, b = my.fight, p = C.me(W), o = C.org(W, b.org), foe = W.people[b.foe], lim = C.limit(W, b.title), n = need(W, my.body, b.title), c = MMA.CUTS[how];
    /* the percentage on the button is the real one */
    const odds = !n.over ? 1 : c ? C.chance(n.pct, how, my.food) : 0, made = r.next() < odds, pct = made ? n.pct : c ? Math.min(n.pct * r.range(.72, .95), c.most * 1.1) : 0;
    const over = made ? 0 : Math.max(.5, half(n.lb * (1 - pct) - lim)), scale = over ? lim + over : n.over ? lim : half(n.lb), they = C.cutOf(W, foe, b.week); they.over = missed(W, they, b.title);
    b.wt = { lb: n.lb, in: scale, over, odds, drain: n.over && c ? Math.round(toll(pct, how, my.food) * 100) / 100 : 0, night: Math.round(Math.max(scale, Math.min(n.lb, scale + n.lb * pct * .8 + 2))), how, foe: they };
    if (how === 'all' && n.over) { b.wt.cost = one(.3 + Math.max(0, pct - .05) * 25); p.lon = Math.max(Math.min(.1, p.lon), one(p.lon - b.wt.cost)); }
    const x = C.myBout(W) || { a: b.red ? p.id : foe.id, b: b.red ? foe.id : p.id, title: b.title ? 1 : 0, top: b.top ? 1 : 0 }, red = x.a === p.id, was = b.title;
    judge(W, o, x, red ? [over, they.over] : [they.over, over]);
    b.title = !!x.title; b.top = !!x.top; if (x.no != null) b.no = x.no; if (was && !b.title) b.wt.off = 1; if (x.took != null) b.wt.took = x.took;
    /* and now it is up to the one who made weight */
    if (they.over && !over) { b.wt.ask = 1; b.wt.half = halfOf(theirs(W, o, foe, was)); }
    else if (over && !they.over) {
      const no = !sure && refuses(W, o, x, foe, p, over, b.week), far = over > 4, words = dice(W, foe, b.week + 505);
      b.wt.said = words.pick(no ? MMA.REFUSALS[far ? 'far' : 'close'] : MMA.DEALINGS);
      if (no) { b.wt.gone = 1; callOff(W, 'foe', over, 0, b.wt.said); C.news(W, `${foe.n} will not fight ${p.n}, who missed weight by ${C.kg(over)}.`, 9, o.id); } else { b.wt.call = 'take'; b.wt.fine = halfOf(b.pay); }
    }
    return b.wt;
  };
  const halfOf = n => Math.round(n / 20) * 10;
  /* What your opponent gets for showing up. */
  const theirs = (W, o, q, title) => C.purse(o, C.payOf(W, q), Math.max(0, C.ranking(W, o).indexOf(q)), C.draw(q), title ? 2.5 : 1);
  /* Does somebody who made weight refuse to fight somebody who did not? The further off and the worse the chances, the more likely. Bad blood and a title to win make them fight anyway. */
  const refuses = (W, o, x, me, them, over, week) => dice(W, me, week + 303).chance(clamp((.03 + .032 * Math.max(0, over - .5) + .3 * Math.max(0, .45 - MMA.sigmoid(C.edge(me, them)))) * (C.feud(W, me, them) >= 30 ? .5 : 1) * (x.title && x.no === them.id ? .35 : 1), .01, .65));
  /* Nobody fights tonight, and it is too late for anybody else to step in. */
  function callOff(W, by, miss, pay, say) {
    const my = W.my, b = my.fight, p = C.me(W), o = C.org(W, b.org), foe = W.people[b.foe];
    if (o.card) C.scratch(W, o, p); foe.bk = p.bk = 0; my.fight = null; my.offers = []; my.cash += pay; my.earned += pay; my.wait = by === 'foe' ? W.week + 10 : 0;
    my.off = { week: W.week, org: o.id, foe: foe.id, by, miss, pay, say: say || '' };
  }
  /* They missed weight and you did not: fight for half of their purse, or go home. */
  C.mustDecide = W => !!(W.my && W.my.fight && W.my.fight.wt && W.my.fight.wt.ask);
  C.takeHalf = function (W) { if (!C.mustDecide(W)) return 0; const w = W.my.fight.wt; delete w.ask; w.call = 'take'; w.bonus = w.half; return w.bonus; };
  /* What missing weight does to a fight, for anybody: no title for whoever missed, and champions lose theirs on the scale. */
  function judge(W, o, x, miss) {
    const two = [W.people[x.a], W.people[x.b]], out = miss.map(n => n > 0); x.scale = 1;
    two.forEach((p, i) => { if (out[i]) p.miss = (p.miss || 0) + 1; else delete p.miss; });
    if (!out[0] && !out[1]) return;
    x.miss = miss;
    const champ = two.findIndex(p => p.id === o.champ), say = p => `${p.n} misses weight`, loud = Math.max(o.tier, 3), me = two.some(p => p.id === W.me);
    if (x.title) {
      if (champ >= 0 && out[champ]) { x.took = two[champ].id; C.vacate(W, o); C.news(W, `${say(two[champ])} and loses the ${o.name} title on the scale.`, me ? 9 : o.tier + 1, o.id); }
      if (out[0] && out[1]) { x.title = 0; x.top = 1; if (champ < 0) C.news(W, `Nobody makes weight for the ${o.name} title, so it stays vacant.`, me ? 9 : loud, o.id); }
      else if (champ >= 0 && !out[champ]) { x.title = 0; x.top = 1; C.news(W, `${say(two[1 - champ])}, so the ${o.name} title is not on the line against ${two[champ].n}.`, me ? 9 : loud, o.id); }
      else { x.no = two[out[0] ? 0 : 1].id; if (x.took == null) C.news(W, `${say(two[out[0] ? 0 : 1])} and cannot win the vacant ${o.name} title.`, me ? 9 : loud, o.id); }
    } else if (o.tier >= 5 || me) two.forEach((p, i) => { if (out[i]) C.news(W, `${say(p)} by ${C.kg(miss[i])} for ${o.name} ${x.ev || o.ev}.`, p.id === W.me ? 9 : 3, o.id); });
  }
  /* The morning before a show: everybody on the scale. You take your own time. */
  C.scales = function (W, o) {
    if (!C.cls(W) || !o.card) return;
    for (const x of o.card.list.slice()) if (!x.done && !x.scale && !C.isMine(W, x)) {
      const miss = [x.a, x.b].map(id => missed(W, C.cutOf(W, W.people[id], o.card.week), x.title)); judge(W, o, x, miss);
      if (!miss[0] === !miss[1]) continue;                                               // the same choice for them: half the purse, or no fight
      const i = miss[0] ? 1 : 0, two = [W.people[x.a], W.people[x.b]];
      if (!refuses(W, o, x, two[i], two[1 - i], miss[1 - i], o.card.week)) continue;
      C.scratch(W, o, two[0]); (o.card.off = o.card.off || []).push([two[i].id, two[1 - i].id, miss[1 - i]]);
      if (o.tier >= 5 || (W.me != null && W.people[W.me].org === o.id)) C.news(W, `${two[i].n} will not fight ${two[1 - i].n}, who missed weight by ${C.kg(miss[1 - i])}.`, 4, o.id);
    }
  };
  /* Saying no. Nobody holds it against you, and for making weight the organization pays you half of your own show money. */
  C.goHome = W => halfOf(W.my.fight.pay);
  C.sendHome = function (W) {
    if (!C.mustDecide(W)) return 0;
    const b = W.my.fight, foe = W.people[b.foe], pay = C.goHome(W), n = b.wt.foe.over; callOff(W, 'me', n, pay);
    C.news(W, `${C.me(W).n} will not fight ${foe.n}, who missed weight by ${C.kg(n)}.`, 9, b.org); return pay;
  };
  /* The screens speak kilos. C.less is how much two weights differ, the way they look on the screen. */
  const kilos = n => Math.round(n / MMA.LBS * 10) / 10;
  C.kg = n => `${kilos(n)} kg`;
  C.about = n => `${Math.round(n / MMA.LBS)} kg`;
  C.less = (a, b) => `${one(kilos(a) - kilos(b))} kg`;
})(globalThis.MMA = globalThis.MMA || {});
