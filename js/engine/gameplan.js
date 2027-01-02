/*
 * Picks each fighter's offense and defense plan, and changes them during the fight.
 * The plans themselves are in js/data/gameplans.js.
 *
 * fighter.game = { off, def, offSubs: {setup, attack, finish, pace}, defSubs: {strikes, space, ties, mat} } (ids)
 * fighter.m    = everything those choices change, added up. The rest of the engine reads only this.
 * Two minds judge a plan: the fighter and the corner. Each has its own hunches, and they can disagree.
 */
(function (MMA) {
  const { clamp } = MMA, ADD = new Set(MMA.PLAN_ADD);
  const MAIN = { off: MMA.OFFENSE, def: MMA.DEFENSE }, SUBS = { off: MMA.OFF_SUBS, def: MMA.DEF_SUBS };
  const slotsOf = side => MMA.SLOTS[side].map(s => s[0]);
  const allowed = (o, side, slot, main) => o.slot === slot && (side === 'def' || o.fam.split(' ').some(f => MMA.OFFENSE[main].fam.split(' ').includes(f)));

  /* Real edges between two fighters, before instinct and misjudgment. */
  MMA.edges = function (f, o) {
    const S = f.level('strike') - o.level('strike'), C = f.level('clinch') - o.level('clinch');
    const W = f.mean('grapple.shot', 'grapple.chain', 'clinch.throws') - o.mean('grapple.sprawl', 'clinch.balance');
    const G = .6 * f.level('ground') + .4 * f.level('sub') - .6 * o.level('ground') - .4 * o.level('sub');
    const glass = (f.level('chin') - o.level('chin')) * .22;         // happier to trade against a weaker chin
    const iq = f.level('iq') / 100, trust = .35 + .75 * iq, habit = 1.25 - .65 * iq, k = f.bg.plan;
    return { G, trust, strike: (S + glass) * trust + k.strike * habit, clinch: C * trust * .8 + k.clinch * habit, td: (W * .5 + G * .65) * trust + k.td * habit };
  };

  /* What a mind can see of the fight right now. `live` parts of the plans read this. */
  const fresh = (f, o, venue, rounds) => ({ f, o, me: {}, them: {}, raw: MMA.edges(f, o), lead: 0, left: rounds.length, round: 1, R: rounds.length, t: 0, threat: 0, kd: 0, kdBy: 0, venue, trust: 1, started: false });

  function score(p, side, x, mind) {
    let s = p.fit(x.f.s, x.o.s, x.raw) * x.trust + (p.likes[x.f.bgKey] || 0) + (mind.hunch[p.id] || 0) * mind.blur * x.trust;
    if (p.ring && x.venue !== 'cage') s += p.ring;
    if (x.started) s += clamp(p.live(x) * (p.slot ? 1.15 : 1.35), -30, 34) * mind.learn;
    return s;
  }
  const options = (side, x, slot, main) => Object.values(slot ? SUBS[side] : MAIN[side]).filter(p => (slot ? allowed(p, side, slot, main) : x.started || p.only !== 'live'));
  function best(side, x, mind, slot, main) {
    return options(side, x, slot, main).map(p => ({ p, s: score(p, side, x, mind) })).reduce((a, b) => (b.s > a.s ? b : a));
  }
  function draft(x, mind, force = {}) {
    const g = {};
    for (const side of ['off', 'def']) {
      g[side] = force[side] || best(side, x, mind).p.id;
      const subs = g[side + 'Subs'] = {};
      for (const slot of slotsOf(side)) subs[slot] = force[slot] || best(side, x, mind, slot, g[side]).p.id;
    }
    return g;
  }
  /* The plans in a fighter's head, as rows for the screen. `words` fills in fence or ropes. */
  MMA.planRows = (g, words) => ['off', 'def'].map(side => ({
    side, label: side === 'off' ? 'Offense' : 'Defense', id: g[side], name: MMA.fill(MAIN[side][g[side]].name, words),
    subs: MMA.SLOTS[side].map(([slot, label]) => ({ slot, label, id: g[side + 'Subs'][slot], name: MMA.fill(SUBS[side][g[side + 'Subs'][slot]].name, words) }))
  }));
  MMA.venueWords = venue => ({ fence: venue === 'cage' ? 'fence' : 'ropes', cage: venue });

  /* Setup screen: what two fighters would most likely plan, with nobody misreading anything. */
  MMA.likelyPlans = function (cfgs, rules) {
    const calm = { gauss: () => 0, range: (a, b) => (a + b) / 2, chance: () => false }, mind = { hunch: {}, blur: 0, learn: 1 };
    const f = cfgs.map((c, i) => new MMA.Fighter(c, i, calm));
    return f.map((x, i) => draft(fresh(x, f[1 - i], rules.venue, rules.rounds), mind));
  };

  /* A whole plan, checked and copied. Nothing if any part of it does not exist or does not fit together. */
  MMA.fixGame = function (g) {
    const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), out = {};
    for (const side of ['off', 'def']) {
      const subs = g && g[side + 'Subs'];
      if (!subs || !has(MAIN[side], g[side])) return null;
      out[side] = g[side]; out[side + 'Subs'] = {};
      for (const slot of slotsOf(side)) { if (!has(SUBS[side], subs[slot]) || !allowed(SUBS[side][subs[slot]], side, slot, g[side])) return null; out[side + 'Subs'][slot] = subs[slot]; }
    }
    return out;
  };
  /*
   * Somebody to plan with. draft() is the plan they would make. advise(game) lists every choice for the two main plans and the eight slots, with how far each
   * one is behind their favorite (gap, in points). choose(game, key, id) changes one thing, and swaps what no longer fits a new main plan.
   */
  const counsel = (x, mind) => ({
    draft: () => draft(x, mind),
    advise: g => Object.fromEntries(['off', 'def'].flatMap(side => [null, ...slotsOf(side)].map(slot => {
      const list = options(side, x, slot, g[side]).map(p => ({ p, s: score(p, side, x, mind) })), top = Math.max(...list.map(q => q.s));
      return [slot || side, list.map(({ p, s }) => ({ id: p.id, name: p.name, cue: p.cue, gap: top - s }))];
    }))),
    choose(g, key, id) {
      const out = JSON.parse(JSON.stringify(g)), side = MAIN[key] ? key : MMA.SLOTS.off.some(s => s[0] === key) ? 'off' : 'def', subs = out[side + 'Subs'];
      if (key !== side) { subs[key] = id; return out; }
      out[side] = id;
      for (const slot of slotsOf(side)) if (!allowed(SUBS[side][subs[slot]], side, slot, id)) subs[slot] = best(side, x, mind, slot, id).p.id;
      return out;
    }
  });
  /* The same before a fight, for fighter i. The dice only decide what the coach gets wrong, and blur how much. */
  MMA.counsel = function (cfgs, rules, i, dice, blur) {
    const calm = { gauss: () => 0, range: (a, b) => (a + b) / 2, chance: () => false }, f = cfgs.map((c, n) => new MMA.Fighter(c, n, calm)), hunch = {};
    for (const id of [MMA.OFFENSE, MMA.OFF_SUBS, MMA.DEFENSE, MMA.DEF_SUBS].flatMap(Object.keys)) hunch[id] = dice.gauss();
    return counsel(fresh(f[i], f[1 - i], rules.venue, rules.rounds), { hunch, blur, learn: 1 });
  };

  Object.assign(MMA.Fight.prototype, {
    counsel(f) { return counsel(this.view(f), f.corner); },
    openGame() {
      const r = this.rng, ids = [MMA.OFFENSE, MMA.OFF_SUBS, MMA.DEFENSE, MMA.DEF_SUBS].flatMap(Object.keys);
      const hunches = () => Object.fromEntries(ids.map(id => [id, r.gauss()]));
      this.f.forEach(x => {
        x.log = {}; x.changes = []; x.changedAt = {}; x.nextThink = Infinity;
        x.mind = { hunch: hunches(), blur: 2 + (1 - x.level('iq') / 100) * 13, learn: clamp(.35 + x.s.iq.adapt / 130, .3, 1.1) };
        const q = r.range(.75, 1.1);                                 // how good the corner is
        x.corner = { hunch: hunches(), blur: 7 - 4 * q, learn: q };
      });
      this.f.forEach((x, i) => {                                      // the camp plans it together
        const camp = { hunch: {}, blur: (x.mind.blur + x.corner.blur) / 2, learn: 1 };
        for (const id of ids) camp.hunch[id] = (x.mind.hunch[id] + x.corner.hunch[id]) / 1.6;
        x.game = x.given || draft(fresh(x, this.f[1 - i], this.rules.venue, this.rules.rounds), camp, x.forced || {});
        x.openers = JSON.parse(JSON.stringify(x.game));                // what the fighter walked in with
        this.settlePlan(x);
      });
    },
    view(f) {
      const o = this.f[1 - f.idx], x = fresh(f, o, this.rules.venue, this.rules.rounds), n = this.rounds.length;
      const live = this.phase === 'round', now = n ? this.now(f.idx) : null;
      /* what was expected before the fight matters less with every minute fought */
      x.trust = Math.max(.4, 1 - .075 * (this.rules.rounds.slice(0, Math.max(0, n - 1)).reduce((a, b) => a + b, 0) + this.clock) / 60);
      x.started = true; x.me = f.log; x.them = o.log; x.round = Math.max(1, n + (live ? 0 : 1));
      x.left = this.rules.rounds.length - x.round + 1; x.t = live ? this.clock / this.len : 0;
      x.lead = this.scoreGuess(f.idx) + (live ? clamp((this.roundPoints(f.idx) - this.roundPoints(o.idx)) / 1.6, -1.6, 1.6) * x.t : 0);
      if (n) { x.kd = this.total(f.idx).kd; x.kdBy = this.total(o.idx).kd; x.threat = now.threat; }
      return x;
    },
    /* Adds up everything the chosen plans change. Smart, composed fighters stick to a plan more closely. */
    settlePlan(f) {
      const g = f.game, k = .55 + .3 * f.s.iq.selection / 100 + .2 * f.s.iq.composure / 100, m = {}, seek = {};
      const all = ['off', 'def'].flatMap(side => [MAIN[side][g[side]], ...slotsOf(side).map(s => SUBS[side][g[side + 'Subs'][s]])]);
      for (const p of all) {
        for (const key in p.m) if (ADD.has(key)) m[key] = (m[key] || 0) + p.m[key] * k; else m[key] = (m[key] || 1) * Math.pow(p.m[key], k);
        for (const id in p.seek || {}) seek[id] = (seek[id] || 0) + p.seek[id] * k;
      }
      for (const key in m) if (!ADD.has(key)) m[key] = clamp(m[key], .2, 4.5);
      f.m = m; f.seek = seek; f.pace = MMA.OFF_SUBS[g.offSubs.pace]; f.grip = k;
      f.wants = MMA.OFFENSE[g.off].range || f.bg.range;
      if (f.plan) this.weigh(f);
    },
    paceNow(f) { return Math.pow(f.pace.at({ r: this.round, R: this.rules.rounds.length, t: this.clock / this.len, s: this.len - this.clock }), f.grip); },

    /* ---------- the running record a plan is judged on ---------- */
    note(f, tag, ok, v = 1) {
      const t = f.log[tag] || (f.log[tag] = { n: 0, ok: 0, v: 0 });
      t.n++; if (ok) { t.ok++; t.v += v; }
    },
    noteStrike(a, s, hit) {
      const v = hit.shock || 0, on = t => this.note(a, t, hit.land, v);
      if (s.rng === 'ground') { if (a.idx === this.pos.top) on('gnp'); return; }
      on(s.tgt);
      if (s.id === 'jab' || s.id === 'bodyJab') on('jab');
      if (s.type === 'kick') on('kick');
      if (['teep', 'sideKick', 'thighTeep', 'oblique'].includes(s.id)) on('long');
      if (s.type === 'knee' || s.type === 'elbow') on(s.type);
      if (isPower(s)) on('power');
      if (s.rng === 'clinch') on('inside');
    },
    notePlace(dt) {
      const P = MMA.POS[this.pos.id];
      this.f.forEach(x => {
        if (this.pos.fence === x.idx && P.phase !== 'ground') x.log.fenced = (x.log.fenced || 0) + dt;
        if (P.phase === 'ground' && !P.neutral) { const k = this.pos.top === x.idx ? 'top' : 'bottom'; x.log[k] = (x.log[k] || 0) + dt; }
      });
    },
    /* Old rounds count for less than what just happened. */
    fadeLogs() {
      for (const x of this.f) for (const k in x.log) if (typeof x.log[k] === 'number') x.log[k] *= .45; else for (const j in x.log[k]) x.log[k][j] *= .55;
    },

    /* ---------- changing a plan ---------- */
    /* The most useful single change a mind can see, or null. */
    propose(f, mind, margin, skip = []) {
      if (f.forced) return null;
      const x = this.view(f), g = f.game, out = [];
      for (const side of ['off', 'def']) {
        if (skip.includes(side)) continue;
        const cur = MAIN[side][g[side]], was = score(cur, side, x, mind), top = best(side, x, mind);
        if (top.p !== cur && !this.justChanged(f, side)) out.push({ side, slot: null, from: cur, to: top.p, over: top.s - was - margin * 1.15 });
        for (const slot of slotsOf(side)) {
          const now = SUBS[side][g[side + 'Subs'][slot]], b = best(side, x, mind, slot, g[side]);
          if (b.p !== now && !this.justChanged(f, slot)) out.push({ side, slot, from: now, to: b.p, over: b.s - score(now, side, x, mind) - margin * (slot === 'pace' ? 1.5 : 1) });
        }
      }
      const hit = out.filter(c => c.over > 0).sort((a, b) => b.over - a.over)[0];
      if (!hit) return null;
      const bad = hit.from.live(x) < -3 && hit.from.drop, good = hit.to.live(x) > 3 && hit.to.why;
      hit.reason = good || bad || '';
      return hit;
    },
    justChanged(f, key) { return f.changedAt[key] != null && this.T - f.changedAt[key] < 75; },
    /* Takes on a change. A new main plan also swaps the sub-plans that no longer fit it. */
    adopt(f, c, by) {
      const g = f.game;
      if (c.slot) g[c.side + 'Subs'][c.slot] = c.to.id;
      else {
        g[c.side] = c.to.id;
        const x = this.view(f), subs = g[c.side + 'Subs'];
        for (const slot of slotsOf(c.side)) {
          const now = SUBS[c.side][subs[slot]], b = best(c.side, x, by === 'corner' ? f.corner : f.mind, slot, c.to.id);
          if (!allowed(now, c.side, slot, c.to.id) || b.s - score(now, c.side, x, f.mind) > 8) subs[slot] = b.p.id;
        }
      }
      f.changedAt[c.slot || c.side] = this.T;
      f.changes.push({ at: this.T, round: this.round, clock: this.phase === 'round' ? this.len - this.clock : null, side: c.side, slot: c.slot, from: c.from.id, to: c.to.id, by });
      this.settlePlan(f);
    },
    /* Does the fighter go along with the corner? Easier when losing, or when the fighter sees it too. */
    listens(f, c) {
      const x = this.view(f), list = c.slot ? SUBS : MAIN, own = score(list[c.side][c.to.id], c.side, x, f.mind) - score(list[c.side][c.from.id], c.side, x, f.mind);
      return own > 4 || this.rng.chance(clamp(.3 + .3 * f.s.iq.composure / 100 + .2 * (f.corner.learn - .75) + (x.lead < -.5 ? .15 : 0) + own * .015, .1, .95));
    },

    /* Every so often in a round, a fighter or the corner notices something. */
    think() {
      if (this.phase !== 'round' || this.timeout || this.sub || this.pending) return;
      if (this.ask && this.T > this.ask.until) this.ignore();
      for (const f of this.f) {
        if (this.asks(f) && this.calmDown(f)) return;
        if (f.hurt > 45 && f.game.def !== 'survive') f.nextThink = Math.min(f.nextThink, this.T);
        if (this.T < f.nextThink) continue;
        f.nextThink = this.T + this.rng.range(38, 80) * (1.45 - f.s.iq.adapt / 160);
        const shaken = f.hurt > 45, corner = !shaken && this.rng.chance(.4);
        const c = this.propose(f, corner ? f.corner : f.mind, shaken ? 4 : 9, shaken ? ['off'] : []);
        if (shaken) f.nextThink = Math.min(f.nextThink, this.T + 15);
        if (!c || (shaken && c.to.id !== 'survive')) continue;       // badly hurt: survive now, think later
        if (this.asks(f)) {
          if (shaken) f.before = JSON.parse(JSON.stringify(f.game));     // instinct. The plan comes back with a clear head
          else {
            const talk = (c.reason ? c.reason + ' ' : '') + c.to.cue;
            if (corner) this.say('corner', '{a}\'s corner yells: “' + talk + '”', f);
            this.ask = { f, hold: false, first: corner ? c : null, second: null, own: corner ? null : c, talk: this.text(talk, f), until: this.T + 50 };
            return;
          }
        }
        if (!corner) {
          this.adopt(f, c, 'fighter');
          this.say('plan', this.line(MMA.TEXT.planSelf).replace('{v}', c.to.v), f);
        } else {
          const yes = this.listens(f, c);
          this.say('corner', '{a}\'s corner yells: “' + (c.reason ? c.reason + ' ' : '') + c.to.cue + '”', f);
          if (yes) { this.adopt(f, c, 'corner'); this.say('plan', this.line(MMA.TEXT.planHeard).replace('{v}', c.to.v), f); }
          else { f.changedAt[c.slot || c.side] = this.T - 35; this.say('plan', this.line(MMA.TEXT.planDeaf), f); }
        }
        return;                                                      // one voice at a time
      }
    },

    /* On the stool: the corner speaks first, then the fighter agrees, refuses, or has an idea of their own. */
    stoolTalk(f) {
      const first = this.propose(f, f.corner, 3);
      if (this.asks(f)) return this.stoolAsk(f, first);
      if (!first) {
        const own = this.propose(f, f.mind, 7);
        this.say('corner', this.cornerAdvice(f), f);
        if (own) { this.adopt(f, own, 'fighter'); this.say('plan', this.line(MMA.TEXT.planAsk), f, { plan: this.text(own.to.name) }); }
        else this.say('plan', this.line(MMA.TEXT.planSame), f, { plan: this.text(MMA.OFFENSE[f.game.off].name) });
        return;
      }
      const yes = this.listens(f, first), second = yes && this.propose(f, f.corner, 6, [first.side]);
      const talk = c => (c.reason ? c.reason + ' ' : '') + c.to.cue;
      this.say('corner', '{a}\'s corner: “' + talk(first) + (second ? ' ' + talk(second) : '') + '”', f);
      if (yes) {
        this.adopt(f, first, 'corner'); if (second) this.adopt(f, second, 'corner');
        this.say('plan', this.line(MMA.TEXT.planYes), f, { plan: this.text(first.to.name) + (second ? '” and “' + this.text(second.to.name) : '') });
      } else this.say('plan', this.line(MMA.TEXT.planNo), f, { plan: this.text(first.from.name) });
    },
    /* ---------- the player's fighter ---------- */
    /*
     * With a boss, the player decides instead: ask = { f, hold: the break waits, first and second: what the corner wants, own: what the fighter thinks,
     * talk: what the corner says, until: when a shout during a round is too old }. answer() takes 'corner', 'own', 'stay', 'auto' (the fighter decides)
     * or a whole new plan.
     */
    asks(f) { return f.idx === this.boss && !this.auto && !f.forced; },
    stoolAsk(f, first) {
      const second = first && this.propose(f, f.corner, 6, [first.side]), mine = this.propose(f, f.mind, first ? 5 : 7), own = mine && !(first && mine.to === first.to) && !(second && mine.to === second.to) ? mine : null;
      const say = c => (c.reason ? c.reason + ' ' : '') + c.to.cue, talk = first ? say(first) + (second ? ' ' + say(second) : '') : this.cornerAdvice(f).replace(/^[^“]*“|”[^”]*$/g, '');
      this.say('corner', '{a}\'s corner: “' + talk + '”', f);
      this.ask = { f, hold: true, first, second, own, talk: this.text(talk, f), until: Infinity };
    },
    answer(what) {
      const q = this.ask; if (!q) return;
      const { f, first, second, own, hold } = q, quote = c => this.text(c.to.name), X = MMA.TEXT, was = f.changes.length; this.ask = null;
      if (what === 'auto') what = first && this.listens(f, first) ? 'corner' : own && !first ? 'own' : 'stay';
      if (what === 'corner' && first) {
        this.adopt(f, first, 'corner'); if (second) this.adopt(f, second, 'corner');
        if (hold) this.say('plan', this.line(X.planYes), f, { plan: quote(first) + (second ? '” and “' + quote(second) : '') }); else this.say('plan', this.line(X.planHeard).replace('{v}', first.to.v), f);
      } else if (what === 'own' && own) {
        this.adopt(f, own, 'fighter');
        if (hold) this.say('plan', this.line(X.planAsk), f, { plan: quote(own) }); else this.say('plan', this.line(X.planSelf).replace('{v}', own.to.v), f);
      } else if (what && typeof what === 'object' && this.rewrite(f, what)) this.say('plan', this.line(X.planOwn), f, { plan: this.text(MMA.planName(f.changes[was])) });
      else {
        const c = first || own; if (c && !hold) f.changedAt[c.slot || c.side] = this.T - 35;
        if (hold) this.say('plan', this.line(first ? X.planNo : X.planSame), f, { plan: this.text(first ? first.from.name : MMA.OFFENSE[f.game.off].name) }); else if (first) this.say('plan', this.line(X.planDeaf), f);
      }
    },
    /* Nobody answered in time. */
    ignore() { const { f, first, own } = this.ask, c = first || own; this.ask = null; if (c) f.changedAt[c.slot || c.side] = this.T - 35; },
    /* A whole new plan at once. False when it is not a plan, or nothing is different. */
    rewrite(f, game) {
      const g = MMA.fixGame(game), was = f.game; if (!g) return false;
      let n = 0;
      for (const side of ['off', 'def']) for (const slot of [null, ...slotsOf(side)]) {
        const at = x => (slot ? x[side + 'Subs'][slot] : x[side]); if (at(g) === at(was)) continue;
        n++; f.changedAt[slot || side] = this.T;
        f.changes.push({ at: this.T, round: this.round, clock: this.phase === 'round' ? this.len - this.clock : null, side, slot, from: at(was), to: at(g), by: 'fighter' });
      }
      f.game = g; f.before = null; this.settlePlan(f);
      return n > 0;
    },
    /* Back to the plan from before, once the head is clear again. */
    calmDown(f) {
      if (!f.before || f.hurt > 18) return false;
      const was = f.before; f.before = null;
      if (f.game.def !== 'survive') return false;
      const g = JSON.parse(JSON.stringify(f.game)); g.def = was.def; g.defSubs = was.defSubs;
      if (!this.rewrite(f, g)) return false;
      this.say('plan', this.line(MMA.TEXT.planSelf).replace('{v}', MMA.DEFENSE[g.def].v), f);
      return true;
    },
    /* Last words before the walk to the middle. */
    planLine(f) {
      const g = f.game;
      return `{a}'s corner goes over the plan. “${MMA.OFFENSE[g.off].cue} ${MMA.OFF_SUBS[g.offSubs.setup].cue} And on defense: ${MMA.DEFENSE[g.def].cue}”`;
    }
  });

  const isPower = s => !!s.big || (s.type === 'punch' && s.pow >= 5.5);
  MMA.isPower = isPower;
  MMA.planName = c => (c.slot ? SUBS : MAIN)[c.side][c.to].name;
})(globalThis.MMA = globalThis.MMA || {});
