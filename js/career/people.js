/*
 * Career mode: the people. Making fighters, learning, aging and retiring.
 *
 * W is the whole world and is plain data, so it can be saved as it is. Time is counted in weeks since the world began.
 * A fighter: { id, n name, c nation, bg style, b birth week, s eight stats, t how each stat differs from their overall,
 *   pot potential, drop age the body starts to go, lon career longevity 100-0, work how fast they learn, elo, w l d, ko, sb,
 *   st streak, last, out week they can fight again, org, of fights there, pk best stats, top highest tier, tt titles won, df defenses, leg legacy, ret }
 */
(function (MMA) {
  const C = MMA.Career = MMA.Career || {}, KEYS = MMA.STATS.map(s => s.key), clamp = MMA.clamp, A = MMA.AGING, AVG = a => a.reduce((x, y) => x + y, 0) / a.length;
  C.KEYS = KEYS;
  C.ovr = p => AVG(p.s || p.pk);
  C.age = (W, p, week = W.week) => (week - p.b) / 52;
  C.year = (W, week = W.week) => W.start + Math.floor(week / 52);
  C.date = (W, week = W.week) => `${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[Math.min(11, Math.floor((week - Math.floor(week / 52) * 52) / 52 * 12))]} ${C.year(W, week)}`;
  /* 'week 9/52', with the year when it is not this one. */
  C.weekOf = (W, week = W.week) => `week ${Math.floor(week) % 52 + 1}/52${C.year(W, week) === C.year(W) ? '' : ` of ${C.year(W, week)}`}`;
  C.day = (W, week) => `${1 + Math.floor((week % 52) / 52 * 12 % 1 * 30)} ${C.date(W, week)}`;
  C.stats = p => Object.fromEntries(KEYS.map((k, i) => [k, Math.round(clamp((p.s || p.pk)[i], 1, 100))]));
  C.ceiling = (p, i) => clamp(p.pot + p.t[i], 5, 99);
  C.last = n => n.trim().split(/\s+/).pop();
  C.record = p => `${p.w}–${p.l}${p.d ? '–' + p.d : ''}`;

  C.nameFor = function (W, c) {
    const r = W.rng, { first, last } = MMA.NAMES[c];
    for (let n = 0; n < 40; n++) { const name = `${r.pick(first)} ${r.pick(last)}`; if (!W.used.has(name)) { W.used.add(name); return name; } }
    return `${r.pick(first)} ${r.pick(last)}`;
  };
  /* How a style spreads its overall level over the eight stats, with a personal touch. */
  C.shape = function (r, bg) {
    const typical = MMA.BACKGROUNDS[bg].typical, mid = AVG(KEYS.map(k => typical[k])), t = KEYS.map(k => (typical[k] - mid) * .8 + r.gauss(0, 3.5)), m = AVG(t);
    return t.map(x => x - m);
  };
  C.birth = function (W, o = {}) {
    const r = W.rng, c = o.c != null ? o.c : r.int(0, MMA.NATIONS.length - 1), bg = o.bg || r.pick(Object.keys(MMA.BACKGROUNDS)), age = o.age || 18;
    const pot = o.pot || clamp(r.gauss(63, 10.5), 42, 97), t = o.t || C.shape(r, bg), start = o.level || clamp(36 + (pot - 60) * .14 + r.gauss(0, 3), 26, 52);
    const p = { id: W.next++, n: o.n || C.nameFor(W, c), c, bg, b: W.week - Math.round(age * 52), t: t.map(x => Math.round(x * 10) / 10), pot: Math.round(pot * 10) / 10, drop: Math.round(clamp(r.gauss(A.drop[0], A.drop[1]), A.drop[2], A.drop[3]) * 10) / 10, lon: 100, work: Math.round(clamp(r.gauss(1, .17), .6, 1.45) * 100) / 100,
      s: t.map(x => clamp(start + x * .8, 5, 95)), elo: 1000, w: 0, l: 0, d: 0, ko: 0, sb: 0, st: 0, last: -99, out: W.week, org: null, of: 0, top: 0, tt: 0, df: 0, leg: 0, ret: 0, from: W.week };
    p.pk = p.s.slice();
    W.people[p.id] = p;
    return p;
  };
  /* Years of learning, then of losing it. `pace` is how well they are taught; `focus` leans it toward some stats. */
  C.develop = function (W, p, years, pace = 1, focus = null) {
    const age = C.age(W, p), rate = A.learn.find(x => age < x[0])[1] * p.work * pace, over = age - p.drop, gone = over > 0 || p.lon < 15;
    KEYS.forEach((k, i) => {
      const left = C.ceiling(p, i) - p.s[i];
      if (left > 0 && (!gone || k === 'iq')) p.s[i] += left * Math.min(.9, rate * (focus ? focus[i] : 1) * years);
      if (gone) p.s[i] = clamp(p.s[i] - (1.1 + .5 * Math.max(0, over)) * (1 + (100 - p.lon) / 125) * A.fade[k] * years, 5, 99);
    });
    p.s = p.s.map(x => Math.round(x * 1000) / 1000);
    if (age > 30) p.lon = Math.max(0, p.lon - (1.6 + .5 * (age - 30)) * years); p.lon = Math.round(p.lon * 100) / 100;
    if (C.ovr(p) > AVG(p.pk)) p.pk = p.s.map(x => Math.round(x));
  };
  /* What you can read about someone else's potential. Less sure the younger a fighter is. */
  C.scout = function (W, p) {
    const pot = Math.round(p.pot);
    if (p.id === W.me || p.ret || !p.s || C.age(W, p) > 27) return [pot, pot];
    const off = Math.round((27 - C.age(W, p)) * .7) + 1, lean = (p.id * 7919 % 100) / 100;
    return [Math.max(Math.round(C.ovr(p)), Math.round(pot - off * 2 * lean)), Math.min(99, Math.round(pot + off * 2 * (1 - lean)))];
  };
  /*
   * What the scouts of one organization believe somebody's potential is. Nobody knows the real number: every organization has its own opinion, sticks
   * to it, and can be far off about the young. Bigger organizations have better scouts, and the older a fighter gets, the closer everybody is.
   */
  C.guess = function (W, o, p) {
    const h = n => { let x = Math.imul(p.id * 73856093 ^ o.id * 19349663 ^ W.seed ^ n, 0x45d9f3b); x = Math.imul(x ^ x >>> 15, 0x2c1b3c6d); return ((x ^ x >>> 13) >>> 0) / 4294967296; };
    const miss = clamp(h(1) + h(2) + h(3) + h(4) - 2, -1.4, 1.4) * 1.73, sure = clamp((C.age(W, p) - 18) / 10, 0, 1);
    return Math.round(clamp(p.pot + miss * (8 - 6.5 * sure) * (1.3 - .09 * o.tier), C.ovr(p), 99));
  };
  /* Your own talent is a secret when you start, even to you. Every fight and every year tells you more, and at 27 you know. */
  C.known = function (W, p) {
    if (p.id !== W.me || p.ret || C.age(W, p) >= 27) return p.id === W.me ? [Math.round(p.pot), Math.round(p.pot)] : C.scout(W, p);
    const pot = Math.round(p.pot), n = p.w + p.l + p.d, off = clamp(Math.round(10.5 - n * .25 - (C.age(W, p) - 18) * .5), 1, 10), lean = (p.id * 7919 % 100) / 100;
    return n ? [Math.max(Math.round(C.ovr(p)), Math.round(pot - off * 2 * lean)), Math.min(99, Math.round(pot + off * 2 * (1 - lean)))] : null;
  };
  C.scoutText = (W, p) => { const k = C.known(W, p); return !k ? 'Unknown' : k[0] >= k[1] ? String(k[1]) : `${k[0]}–${k[1]}`; };
  C.pastPrime = (W, p) => C.age(W, p) > p.drop || p.lon < 15;

  C.retire = function (W, p, why) {
    C.leaveOrg(W, p);
    p.ret = W.week; p.why = why || ''; p.pk = p.pk.map(Math.round); delete p.bk; delete p.met; delete p.foe; delete p.run;
    W.free = W.free.filter(id => id !== p.id);
    if (p.leg >= C.HALL) { W.hall.push(p.id); C.news(W, `${p.n} (${C.record(p)}) retires at ${Math.floor(C.age(W, p))} and goes into the Hall of Fame.`, 6); }
    else if (p.top >= 6 && p.tt) C.news(W, `Former champion ${p.n} retires at ${Math.floor(C.age(W, p))}.`, 5);
    if (p.id !== W.me) { delete p.s; delete p.t; }
  };
})(globalThis.MMA = globalThis.MMA || {});
