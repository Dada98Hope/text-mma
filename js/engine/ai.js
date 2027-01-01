/* Decision-making: game plans, and how good each fighter thinks a spot is. */
(function (MMA) {
  const { clamp } = MMA;
  Object.assign(MMA.Fight.prototype, {
    /* Weighs real edges against instinct. High IQ sees the edges clearly and
       trusts them; low IQ misjudges and falls back on background habits. */
    makePlan(f, o) {
      const iq = f.level('iq') / 100, seen = this.rounds.length - 1;
      const blur = (1 - iq) * 30 * Math.pow(.75, seen * f.s.iq.adapt / 75);
      const e = MMA.edges(f, o), raw = { strike: e.strike, clinch: e.clinch, td: e.td };
      for (const k in raw) raw[k] += blur * f.misjudge[k] * e.trust * (k === 'clinch' ? .8 : 1);
      if (seen > 0) {
        const me = this.total(f.idx), them = this.total(o.idx), learn = f.s.iq.adapt / 75;
        raw.strike += clamp((me.impact - me.ctrl * .01 - them.impact) / 7, -12, 12) * learn;
        raw.td += (me.tdL * 5 - (me.tdA - me.tdL) * 2.5) * learn;
        if (them.ctrl > me.ctrl + 60) raw.strike += 4 * learn;
      }
      if (o.dmg.head > 45 || o.dmg.legs > 45) raw.strike += 8;
      if (f.dmg.head > 50) raw.td += 7;
      const plan = f.plan = { raw, G: e.G };

      /* scoreboard: a rough read of how the fight is going */
      plan.lead = clamp(this.scoreGuess(f.idx) + this.rng.gauss(0, (1 - iq) * 1.2), -3, 3);
      const left = this.rules.rounds.length - seen;
      plan.urgency = 1;
      if (plan.lead < -.5 && left <= 2) plan.urgency = left === 1 ? 1.3 : 1.12;
      if (plan.lead > .8 && left === 1 && iq > .55) plan.urgency = .88;
      this.weigh(f);
    },
    /* How often to strike, tie up and wrestle: instinct and edges, pushed by the game plan (gameplan.js). */
    weigh(f) {
      const p = f.plan, e = {};
      for (const x of ['strike', 'clinch', 'td']) e[x] = Math.exp(p.raw[x] / 25);
      const m = (e.strike + e.clinch + e.td) / 3;
      for (const x in e) p[x] = clamp(e[x] / m, .12, 2.6) * (f.m[x] || 1);
      p.standVal = clamp((p.raw.strike - p.raw.td) / 9 - p.G / 18, -4.5, 5) + (f.m.stand || 0);   // > 0: would rather be standing
    },
    /* Rounds up or down, seen from one fighter's side. */
    scoreGuess(i) {
      let s = 0;
      for (const r of this.rounds) if (r.margin != null) { const m = i === 0 ? r.margin : -r.margin; s += clamp(m / 1.6, -1.6, 1.6); }
      return s;
    },
    /* Who leads the dance this beat. */
    drive(f, o) {
      let v = f.tempo * f.plan.urgency * (f.m.tempo || 1) * this.paceNow(f) * (.55 + .45 * f.stamina / 100) * (.75 + (f.eff('strike.footwork') + f.eff('strike.speed')) / 300);
      if (f.hurt > 25) v *= .45;
      if (o.hurt > 25) v *= 2.6;
      return v;
    },
    /* How much a fighter likes being in a position with a given role. */
    posValue(id, role, f) {
      if (id === 'stand') return f.plan.standVal;
      const P = MMA.POS[id], want = f.seek[id + '|' + role] || 0;
      if (P.neutral) return (role === 'T' ? P.v : -P.v) + want;
      let v = (role === 'T' ? P.v : -P.v) + want;
      if (role === 'B' && P.guard) v += clamp((f.level('sub') - 62) / 14, -1, 2.4);
      if (id === 'c_plum') v += (role === 'T' ? 1 : -1) * (f.eff('clinch.knees') - 60) / 20;
      return v;
    }
  });
})(globalThis.MMA = globalThis.MMA || {});
