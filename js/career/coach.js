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
})(globalThis.MMA = globalThis.MMA || {});
