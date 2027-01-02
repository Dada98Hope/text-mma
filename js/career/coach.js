/* Career mode: a coach watches the new fighter and says what they think. It is the only clue to a hidden talent, and not always a good one. */
(function (MMA) {
  const C = MMA.Career, KEYS = C.KEYS, AVG = a => a.reduce((x, y) => x + y, 0) / a.length;
  const usual = bg => { const t = MMA.BACKGROUNDS[bg].typical, mid = AVG(KEYS.map(k => t[k])); return KEYS.map(k => (t[k] - mid) * .8); };

  /* The same person with another style: what makes them different from others stays. */
  C.restyle = function (from, bg) {
    const a = usual(from.bg), b = usual(bg), t = from.t.map((x, i) => x - a[i] + b[i]);
    return Object.assign({}, from, { bg, t, s: t.map(x => MMA.clamp(from.level + x * .8, 5, 95)) });
  };
  /* 0 no hope to 4 once in a lifetime, as this coach sees it. */
  C.verdictOn = function (r, from, coach) {
    const { mid, wide } = C.TALENT, seen = (from.pot - mid + r.gauss(0, coach.off)) * wide / Math.hypot(wide, coach.off) * (coach.flat || 1) + coach.lean * .7, z = seen / wide;
    return z < -1.05 ? 0 : z < -.35 ? 1 : z < .45 ? 2 : z < 1.25 ? 3 : 4;
  };
  /* What they say. `said` holds the lines you already heard, so nobody repeats themselves. */
  C.coachSays = function (r, from, coach, said = []) {
    const fresh = list => { const left = list.filter(x => !said.includes(x)); return r.pick(left.length ? left : list); }, out = [fresh(MMA.VERDICTS[C.verdictOn(r, from, coach)])];
    /* most of the time something about the fighting too: what really stands out, unless they looked at the wrong thing */
    if (r.chance(.75)) {
      const u = usual(from.bg), own = from.t.map((x, i) => x - u[i]), i = r.chance(.8) ? own.map((x, n) => [Math.abs(x), n]).sort((a, b) => b[0] - a[0])[0][1] : r.int(0, 7);
      const list = MMA.TRAITS[KEYS[i]][own[i] > 0 ? 0 : 1];
      if (list.some(x => !said.includes(x))) out.push(fresh(list));                        // nothing new to add: leave it
    }
    return out;
  };

  /* ---------- opponents ---------- */
  /*
   * You never see another fighter's numbers. Your coach watches the tape and makes a guess, and the guess is off by as much as the coach is.
   * The more fights there are to watch, the closer it gets, and closer still if you have been in there with them. These dice never touch the world's own.
   */
  const dice = (...a) => new MMA.RNG(a.reduce((h, x) => { h = Math.imul(h ^ x, 0x45d9f3b); return h ^ h >>> 15; }, 0x2c1b3c6d) >>> 0);
  const between = (v, lo, hi) => MMA.clamp(v, lo, hi);
  /* Something new, or else one of the lines you have not heard for the longest time. */
  const pick = (r, list, said) => { const left = list.filter(x => !said.includes(x)); return r.pick(left.length ? left : list.slice().sort((a, b) => said.lastIndexOf(a) - said.lastIndexOf(b)).slice(0, Math.ceil(list.length / 3))); };
  /* The coach who saw you on the first day stays with you. */
  const which = W => (W.my && MMA.COACHES[W.my.coach] ? W.my.coach : (W.seed + (W.me || 0) * 3) % MMA.COACHES.length);
  C.coach = W => MMA.COACHES[which(W)];
  /* How your last fight against somebody went: 'W', 'L', 'D' or nothing. */
  C.history = function (W, p) {
    for (let i = W.fights.length - 1; i >= 0 && W.me != null; i--) { const f = W.fights[i]; if (f[1] === W.me && f[2] === p.id || f[2] === W.me && f[1] === p.id) return f[3] === 2 ? 'D' : f[1 + f[3]] === W.me ? 'W' : 'L'; }
    return '';
  };
  /*
   * The guess: { all: [from, to] overall, pot: [from, to] or nothing for people past 27, best and weak: numbers of stats, chance: 0 a long shot to 4 easy,
   * or nothing without a fighter of your own, tape: fights there are to watch }.
   */
  C.read = function (W, p) {
    const coach = C.coach(W), me = C.me(W), r = dice(W.seed, p.id, which(W)), tape = p.w + p.l + p.d, g = () => between(r.gauss(0, 1), -2, 2);
    const off = coach.off * .34 * between(1.3 - tape * .05, .6, 1.3) * (C.history(W, p) ? .6 : 1), all = g() * off, s = (p.s || p.pk).map(x => x + all + g() * off * 1.1), mid = AVG(s), half = between(Math.round(off * 1.3) + 1, 2, 7);
    const top = p.pot + g() * off * 1.4, wide = half + 2, out = { all: [Math.round(mid) - half, Math.round(mid) + half].map(x => between(x, 1, 99)), pot: null, best: s.indexOf(Math.max(...s)), weak: s.indexOf(Math.min(...s)), chance: null, tape };
    if (!p.ret && C.age(W, p) < 28) { const lo = Math.min(92, Math.max(out.all[0] + 2, Math.round(top) - wide)); out.pot = [lo, between(Math.round(top) + wide, lo + 4, 99)]; }
    if (me && me.s && !me.ret && !p.ret && p !== me) { const c = MMA.sigmoid(C.edge(me, { s }) * (coach.flat || 1) + coach.lean * .05); out.chance = c < .22 ? 0 : c < .42 ? 1 : c <= .58 ? 2 : c <= .78 ? 3 : 4; }
    return out;
  };
  /* What the coach says about an offer or a booked fight. Said once and remembered, and nobody repeats themselves for a long time. */
  C.coachOn = function (W, x) {
    if (x.says) return x.says;
    const my = W.my, p = W.people[x.foe], q = C.read(W, p), met = C.history(W, p), r = dice(W.seed, p.id, x.week, C.me(W).w + C.me(W).l), said = my.said || [], out = [pick(r, MMA.ODDS[q.chance], said)];
    const danger = MMA.WATCH[KEYS[q.best]], hole = MMA.HOLES[KEYS[q.weak]];
    out.push(pick(r, x.title && r.chance(.4) ? MMA.BELT : met && r.chance(.6) ? MMA.AGAIN[met] : q.tape < 3 && r.chance(.6) ? MMA.NOTAPE : r.chance([.8, .65, .5, .35, .2][q.chance]) ? danger : hole, said));
    my.said = said.concat(out).slice(-40);
    return (x.says = out.join(' '));
  };
  /*
   * The plan for the fight you have signed: { game, mine: it is your own, counsel: the coach to talk it over with (see MMA.counsel) }.
   * The coach's own plan follows how the two of you develop. Yours stays until you change it, in fight.plan.
   */
  C.plan = function (W) {
    const b = W.my.fight, o = C.org(W, b.org), make = x => ({ name: x.n, background: x.bg, stats: C.stats(x), subs: C.stanceSubs(W, x) });
    const counsel = MMA.counsel([C.me(W), W.people[b.foe]].map(make), C.rules(o, b.title || b.top), 0, dice(W.seed, b.foe, b.week, which(W), 7), C.coach(W).off * .5), mine = MMA.fixGame(b.plan);
    return { game: mine || counsel.draft(), mine: !!mine, counsel };
  };
  /* What the coach thinks of an organization for you. n keeps several offers at once from sounding the same. */
  C.fit = function (W, o, n = 0) {
    const coach = C.coach(W), r = dice(W.seed, o.id, which(W)), gap = C.ovr(C.me(W)) - AVG(o.m.map(id => C.ovr(W.people[id]))) + between(r.gauss(0, 1), -2, 2) * coach.off * .15 + coach.lean * .2;
    const list = MMA.FIT[gap < -9 ? 0 : gap < -3.5 ? 1 : gap <= 2.5 ? 2 : gap <= 8 ? 3 : 4];
    return list[(W.week + n) % list.length];
  };
  /* What everybody may know about somebody before a fight. The emblem shows the style, and your own shows you. */
  C.card = (W, p, wt) => ({ wt: wt ? [wt.in, wt.night, wt.over] : null, rec: C.record(p), fin: p.ko + p.sb, age: Math.floor(C.age(W, p)), style: MMA.BACKGROUNDS[p.bg].name, from: MMA.NATIONS[p.c].name, mine: p.id === W.me });
})(globalThis.MMA = globalThis.MMA || {});
