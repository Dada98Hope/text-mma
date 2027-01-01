/* Makes up a believable fighter: a name, a style, stats around what that style usually has, and two quirks. */
(function (MMA) {
  /* `avoid` holds last names that are already taken. Returns the same shape the matchup screen saves. */
  MMA.randomFighter = function (rng, avoid = []) {
    const from = rng.pick(MMA.NAMES), background = rng.pick(Object.keys(MMA.BACKGROUNDS)), typical = MMA.BACKGROUNDS[background].typical;
    const last = rng.pick(from.last.filter(n => !avoid.includes(n)));
    const level = MMA.clamp(rng.gauss(-2, 5), -14, 9), stats = {}, shape = {};         // how good they are overall, then ups and downs per stat
    for (const s of MMA.STATS) stats[s.key] = Math.round(MMA.clamp(typical[s.key] + level + rng.gauss(0, 5), 35, 97));
    /* Quirks: in two stats, one sub-stat is better than the style suggests and another is worse. */
    const subs = MMA.deriveSubs(stats, background), pool = MMA.STATS.slice();
    for (let n = 0; n < 2; n++) {
      const s = pool.splice(rng.int(0, pool.length - 1), 1)[0], v = subs[s.key], keys = Object.keys(v), up = rng.pick(keys), down = rng.pick(keys.filter(k => k !== up));
      const by = Math.min(rng.int(6, 12), 100 - v[up], v[down] - 1);
      if (by < 1) continue;
      v[up] += by; v[down] -= by;
      shape[s.key] = Object.fromEntries(keys.map(k => [k, v[k] - stats[s.key]]));
    }
    return { name: `${rng.pick(from.first)} ${last}`, background, stats, shape };
  };
})(globalThis.MMA = globalThis.MMA || {});
