/* Fighting at range, and the damage model used everywhere. */
(function (MMA) {
  const { clamp, sigmoid } = MMA, T = MMA.TEXT;
  /* Style, then the game plan: by strike, by type, by target, and for jabs and power shots. */
  const planOf = (m, s) => (m['x:' + s.id] || 1) * (m[s.type] || 1) * (m[s.tgt] || 1) * (s.id === 'jab' || s.id === 'bodyJab' ? m.jab || 1 : 1) * (MMA.isPower(s) ? m.power || 1 : 1);
  const styleOf = (f, s) => (f.bg.strikes[s.id] || 1) * (f.bg.strikes[s.type] != null ? f.bg.strikes[s.type] : 1) * planOf(f.m, s);

  Object.assign(MMA.Fight.prototype, {
    /* A short-lived standing situation from MMA.LOOKS, owned by one fighter. */
    setLook(id, a, secs, pool) {
      const fresh = !this.look || this.look.id !== id || this.look.by !== a.idx;
      this.look = { id, by: a.idx, until: this.T + secs };
      if (fresh && pool && this.T - this.lastLine > 1.5) { this.say('move', this.line(pool), a); return true; }
      return false;
    },
    lookFor(a) {
      const k = this.look;
      if (!k || this.T >= k.until) { this.look = null; return { hit: 0, grab: 1, head: 0, body: 0 }; }
      const L = MMA.LOOKS[k.id], mine = k.by === a.idx;
      return { hit: mine ? L.hit : L.take, grab: mine ? L.grab : 1, head: mine ? L.head || 0 : 0, body: mine ? L.body || 0 : 0 };
    },
    standBeat() {
      const [x, y] = this.f, r = this.rng, dx = this.drive(x, y), dy = this.drive(y, x);
      const a = r.chance(dx / (dx + dy)) ? x : y, d = a === x ? y : x, p = a.plan, m = a.m;
      const near = this.range === 'pocket' ? 1.4 : this.range === 'kicking' ? 1 : .55, grab = this.lookFor(a).grab;
      let o;
      if (a.hurt > 30) {
        const calm = a.s.iq.composure / 100;
        o = [['escape', 3 + 2 * calm], ['clinchIn', 2.6 * calm * near], ['shoot', 1.6 * p.td * near], ['exchange', 2.4 * (1.2 - calm)]];
      } else if (d.hurt > 25) {
        o = [['swarm', 8 * (m.swarm || 1) * (.5 + a.s.iq.composure / 130)], ['exchange', 2], ['shoot', .7 * p.td], ['move', .6]];
      } else {
        const tank = .5 + .5 * a.stamina / 100, off = (this.lastHit === a.idx && m.entry) || 1, late = this.len - this.clock < 75 ? m.lateTd || 1 : 1;
        o = [['exchange', 4.5 * Math.pow(p.strike, .45) * tank * p.urgency], ['move', 3.1 * (m.move || 1)], ['feint', .9 * (m.feint || 1)],
          ['shoot', MMA.TUNE.shoot * (a.bg.shoots || 1) * Math.pow(p.td, 1.35) * tank * near * grab * off * late * (this.lastHit === a.idx ? 1.35 : 1)],
          ['clinchIn', MMA.TUNE.clinch * (a.bg.enters || 1) * Math.pow(p.clinch, 1.3) * near * grab * off * (this.pos.fence === d.idx ? 1.7 : 1)],
          ['pullGuard', a.bg.plan.pull * .07 * (m.pull || 1) * p.td * (p.standVal < 0 ? 1 : .1)]];
      }
      return this[r.weighted(o)](a, d);
    },

    /* ---------- movement ---------- */
    move(a, d) {
      const r = this.rng, order = ['outside', 'kicking', 'pocket'], m = a.m;
      const cur = order.indexOf(this.range), want = order.indexOf(a.wants);
      const wins = r.chance(sigmoid((a.mean('strike.footwork', 'iq.ringcraft') - d.mean('strike.footwork', 'iq.ringcraft')) / MMA.TUNE.skillGap + .5 + (this.pos.fence === a.idx ? m.offFence || 0 : 0)));
      a.spend(.12, 'striking');
      let said = false;
      if (this.pos.fence === a.idx && wins) {
        this.pos.fence = null; said = true;
        this.say('move', this.line(T.offFence), a);
      } else if (this.pos.fence == null && wins && r.chance(.16 * (a.s.iq.ringcraft / 70) * (a.plan.strike + a.plan.td) / 2 * (m.fence || 1) * (d.m.dPress || 1))) {
        this.pos.fence = d.idx; said = true;
        this.say('move', this.line(T.cutoff), a);
      } else if (wins && cur !== want) {
        this.range = order[cur + Math.sign(want - cur)];
      } else if (wins && this.range !== 'outside' && r.chance(.3 * (m.angle || 1) * a.eff('strike.footwork') / 70)) {
        said = this.setLook('angle', a, r.range(4, 8), T.angleOn);
      } else if (this.range !== 'pocket' && r.chance(.2 * Math.max(m.level || 1, m.hands || 1))) {
        said = r.chance(clamp((.35 + .2 * a.plan.td) * (m.level || 1) / (m.hands || 1), .1, .9)) ? this.setLook('level', a, r.range(4, 8), T.levelOn) : this.setLook('hands', a, r.range(5, 10), T.handsOn);
      } else if (r.chance(.4)) this.range = order[clamp(cur + (r.chance(.5) ? 1 : -1), 0, 2)];
      if (!said && this.T - this.lastLine > r.range(4, 9)) {
        const next = order.indexOf(this.range);
        this.say('move', this.line(next > cur ? T.moveIn : next < cur ? T.moveOut : T.still), a);
      }
      return r.range(1.2, 3);
    },
    escape(a) {
      const r = this.rng;
      a.spend(.5, 'striking'); a.hurt = Math.max(0, a.hurt - 6); a.peril *= .75; this.range = 'outside';
      if (r.chance(.55)) this.say('move', r.pick(['{a} gets on the bicycle and tries to clear the head.', '{a} covers up and backs away.', '{a} is in survival mode, circling out.']), a);
      return r.range(1, 2.2);
    },
    feint(a, d) {
      const r = this.rng;
      a.spend(.15, 'striking');
      const bit = r.chance(sigmoid((a.eff('strike.feint') - d.eff('iq.read')) / MMA.TUNE.skillGap - .1));
      this.note(a, 'feint', bit); this.cue('feint', a, { bit });
      if (bit) this.opening = { by: a.idx, until: this.T + 6, bonus: .5 };
      if (r.chance(bit ? .5 : .15)) this.say('move', bit ? this.line(T.feint) : '{d} is not biting on the feints.', a);
      return r.range(1, 2.2);
    },

    /* ---------- striking at range ---------- */
    pickCombo(a, d) {
      const at = this.range, fit = {
        outside: { long: 2.4, kicking: .9, pocket: .55 },
        kicking: { long: .7, kicking: 1.1, pocket: .9 },
        pocket: { long: 0, kicking: .35, pocket: 1.35 }
      }[at];
      const sel = a.s.iq.selection / 100;
      return this.rng.weighted(MMA.COMBOS.map(c => {
        let w = 1;
        if (MMA.STRIKES[c.seq[0]].cage && !(this.rules.venue === 'cage' && this.pos.fence === a.idx)) return [c, 0];
        for (const id of c.seq) {
          const s = MMA.STRIKES[id];
          w *= styleOf(a, s);
          w *= s.type === 'kick' ? a.eff('strike.kicks') / 65 : s.type === 'punch' ? (a.eff('strike.speed') + a.eff('strike.accuracy') + a.eff('strike.power')) / 215 : a.eff(s.skill) / 70;
          w *= this.worth(a, d, s);
          if (s.tgt === 'legs' && d.dmg.legs > 30) w *= 1 + sel * .8;
          if (s.tgt === 'body' && d.dmg.body > 30) w *= 1 + sel * .5;
          if (s.big && a.stamina < 45) w *= 1.1 - sel;
        }
        w = Math.pow(w, 1 / c.seq.length);
        if (a.stamina < 45 && c.seq.length > 2) w *= .5;
        w *= c.seq.length > 2 ? a.m.long || 1 : c.seq.length < 2 ? a.m.single || 1 : 1;
        if (MMA.STRIKES[c.seq[c.seq.length - 1]].big) w *= a.m.big || 1;
        return [c, c.w * w * fit[c.rng]];
      }));
    },
    /* The strike that follows on from another one, for this fighter and against this opponent. Nothing if the body has nowhere to go. */
    flowOn(a, d, id) {
      const next = Object.entries(MMA.FLOW[id] || {}).map(([to, w]) => { const s = MMA.STRIKES[to]; return [to, w * styleOf(a, s) * this.worth(a, d, s) * (s.type === 'kick' ? a.eff('strike.kicks') / 75 : 1) * (s.big && a.stamina < 45 ? .4 : 1)]; });
      return next.some(x => x[1] > 0) ? this.rng.weighted(next) : null;
    },
    /* A combination is a plan, and it bends: a whiff can end it early, and a clean shot invites another one. */
    carryOn(a, d, hit, n, left) {
      const T = MMA.TUNE.combo, r = this.rng, craft = (a.eff('strike.speed') + a.s.iq.selection) / 150, wind = .4 + .6 * a.stamina / 100;
      if (left) return hit.land || !r.chance(T.bail * (hit.how === 'miss' ? 1.4 : .6) * craft) ? undefined : false;
      const p = T.more * craft * wind * (hit.land ? 1.35 : .45) * (a.m.long || 1) / (a.m.single || 1) * (MMA.STRIKES[hit.id].type === 'kick' ? .5 : 1);
      return n < 5 && r.chance(Math.min(.5, p)) ? this.flowOn(a, d, hit.id) : null;
    },
    exchange(a, d, o = {}) {
      const r = this.rng, combo = o.seq ? { seq: o.seq, rng: 'pocket' } : this.pickCombo(a, d), seq = combo.seq.slice();
      let bonus = o.bonus || 0;
      if (this.opening && this.opening.by === a.idx && this.T < this.opening.until) { bonus += this.opening.bonus; this.opening = null; }
      if (this.range === 'outside' && combo.rng !== 'long' && a.wants !== 'outside') bonus -= .3;
      bonus += (a.eff('strike.feint') - d.eff('iq.read')) * .003 + (a.s.iq.selection - 75) * .003;    // disguise and timing
      if (this.pos.fence === d.idx) bonus += .15;                                                       // nowhere to go
      const look = this.lookFor(a);
      bonus += look.hit;
      const res = [];
      let event = null;
      for (let i = 0; i < seq.length; i++) {
        const id = seq[i], tgt = MMA.STRIKES[id].tgt;
        const hit = this.strike(a, d, MMA.STRIKES[id], { bonus: bonus + (tgt === 'head' ? look.head : tgt === 'body' ? look.body : 0), counter: o.counter });
        res.push(hit);
        bonus += hit.land ? .12 : -.04;
        event = this.impact(a, d, hit);
        if (event) break;
        const then = this.carryOn(a, d, hit, res.length, seq.length - 1 - i);
        if (then === false) break;
        if (then) seq.push(then);
      }
      this.say(event ? 'big' : 'action', MMA.describeExchange(x => this.line(x), r, res, { counter: o.counter, swarm: o.swarm, legs: d.dmg.legs, quiet: !!event }), a);
      const landed = res.some(h => h.land);
      this.note(a, o.counter ? 'counter' : 'combo', landed, res.reduce((s, h) => s + h.shock, 0));
      if (landed) { this.lastHit = a.idx; d.peril += d.hurt > 25 ? res.reduce((s, h) => s + h.shock, 0) * .7 : 0; }
      if (combo.rng !== 'kicking') this.range = 'pocket'; else if (this.range === 'outside') this.range = 'kicking';
      if (event) return this.aftermath(a, d, event, res[res.length - 1]);
      if (this.checkFoul(a, d, res)) return 1;
      if (this.callDoctor(d) || this.callDoctor(a)) return 1;
      if (d.hurt > 25 && this.standingStop(a, d)) return 1;
      if (this.catchKick(a, d, res[res.length - 1])) return r.range(1.2, 2.2);
      if (res.length >= 3 && landed && d.hurt < 25 && r.chance(.22)) this.setLook('shell', a, r.range(3, 6), T.shellOn);

      /* answers */
      const gaps = res.filter(h => !h.land).length;
      if (!o.counter && d.hurt < 30) {
        const p = .05 + gaps * (.05 + d.eff('iq.read') / 100 * .13) + (this.range === 'pocket' ? .08 : 0);
        if (r.chance(Math.min(.6, p * (d.m.counter || 1)))) {
          if (r.chance(Math.min(.6, .16 * d.plan.td * (d.m.reactive || 1)))) { this.pending = () => this.shoot(d, a, { reactive: true }); return r.range(.6, 1); }
          this.pending = () => this.exchange(d, a, { counter: true, bonus: .22, seq: r.weighted(MMA.answersTo((res.slice().reverse().find(h => !h.land) || res[res.length - 1]).id)) });
          return r.range(.6, 1.1);
        }
      }
      if (this.range === 'pocket') {
        if (r.chance((.02 + .025 * a.plan.clinch + .02 * d.plan.clinch) * (d.m.collide || 1))) {
          this.say('move', this.line(T.collide), a);
          this.setPos(r.chance(.6) ? 'c_overunder' : 'c_collar', r.chance(.5) ? a.idx : d.idx, this.pos.fence);
          return r.range(1.2, 2.4);
        }
        if (r.chance(a.wants === 'pocket' ? .35 : .62)) this.range = r.chance(.75) ? 'kicking' : 'outside';
      }
      return .9 + res.length * .4 + r.range(.5, 2.7) / a.plan.urgency;
    },
    /* A body kick can be trapped against the ribs. */
    catchKick(a, d, hit) {
      const s = MMA.STRIKES[hit.id];
      if (s.type !== 'kick' || s.tgt !== 'body' || hit.q === 'hard' || hit.how === 'miss' || d.hurt > 25) return false;
      if (!this.rng.chance(.09 * (d.m.catch || 1) * (d.mean('grapple.scramble', 'clinch.control') + 20) / Math.max(40, a.eff('strike.kicks') + 5))) return false;
      this.setPos('c_caught', d.idx, null);
      this.say('action', this.line(T.kickCaught), d);
      return true;
    },
    swarm(a, d) {
      const r = this.rng, seq = [];
      const pool = [['cross', 4], ['leadHook', 4], ['rearHook', 3], ['uppercut', 3], ['overhand', 2], ['bodyHook', 1.4], ['stepElbow', 1 * (a.bg.strikes.elbow || 1)], ['headKick', .8 * a.eff('strike.kicks') / 70], ['flyingKnee', .5]];
      for (let i = r.int(2, 4); i > 0; i--) { const last = seq[seq.length - 1]; seq.push((last && this.flowOn(a, d, last)) || r.weighted(pool)); }
      this.exchange(a, d, { seq, swarm: true, bonus: .15 });
      return r.range(1.4, 2.4);
    },

    /* Resolves one strike. Returns what happened and how hard it was. */
    strike(a, d, s, o = {}) {
      const r = this.rng, st = this.now(a.idx), ground = s.rng === 'ground', clinch = s.rng === 'clinch';
      let att, def, block;
      if (ground) {
        att = .75 * a.eff(s.skill) + .25 * a.eff('ground.control');
        def = .5 * d.eff('ground.guard') + .3 * d.eff('ground.escapes') + .2 * d.eff('iq.composure'); block = .75;
      } else if (clinch) {
        att = .7 * a.eff(s.skill) + .3 * a.eff('clinch.control');
        def = .45 * d.eff('clinch.control') + .25 * d.eff('clinch.pummel') + .3 * d.eff('strike.block'); block = .7;
      } else {
        att = .5 * a.eff(s.skill) + .3 * a.eff('strike.accuracy') + .2 * a.eff('strike.speed');
        const bl = d.eff('strike.block'), ev = d.eff('strike.evade');
        def = .33 * bl + .37 * ev + .3 * d.eff('strike.footwork'); block = bl / (bl + ev);
      }
      a.spend(s.cost, 'striking');
      const seen = Math.min(.45 * d.s.iq.adapt / 75, (d.reads[s.id] || 0) * .045 * d.s.iq.adapt / 75);
      const g = d.m, cover = ground ? (a.idx === this.pos.top ? g.dGround || 0 : 0) : (s.tgt === 'head' ? g.dHead || 0 : s.tgt === 'body' ? g.dBody || 0 : g.dLegs || 0) + (s.big ? g.dBig || 0 : 0) + (MMA.isPower(s) ? g.dPower || 0 : 0);
      const { from, side } = this.aim(a, d, s);
      const land = r.chance(sigmoid(s.acc + (s.tgt === 'head' ? .5 * d.blind(side) : 0) + (att - def) / MMA.TUNE.skillGap + (o.bonus || 0) - seen + d.hurt * .009 + (ground ? 0 : a.m.acc || 0) - cover));
      if (!o.nostat) { st.totA++; if (!s.minor) st.sigA++; }
      if (!land) {
        const how = s.tgt === 'legs' ? (r.chance(.4) ? 'check' : 'miss') : r.chance(block) ? 'block' : 'miss';
        if (how === 'check' && s.type === 'kick') a.dmg.legs = Math.min(100, a.dmg.legs + .8);
        if (how === 'block' && s.pow > 4) d.spend(.25, 'striking');
        this.spoil(a, d, s, how, from, side);
        this.noteStrike(a, s, { land: false });
        this.cue('strike', a, { id: s.id, land: false, how, shock: 0, side, from });
        return { id: s.id, land: false, how, shock: 0 };
      }
      d.reads[s.id] = (d.reads[s.id] || 0) + 1;
      const pwr = ground ? .55 * a.eff('ground.gnp') + .45 * a.eff('strike.power')
        : s.type === 'kick' ? .55 * a.eff('strike.kicks') + .45 * a.eff('strike.power')
          : s.type === 'knee' || s.type === 'elbow' ? .55 * a.eff(s.skill) + .45 * a.eff('strike.power') : a.eff('strike.power');
      let shock = s.pow * (.62 + pwr * .0051) * (ground ? MMA.TUNE.groundPow : a.m.pow || 1) * a.pow * a.snap() * Math.exp(r.gauss(0, .42));
      if (o.counter) shock *= 1.14;
      if (o.pw) shock *= o.pw;
      shock *= a.limb(s, from);
      const rel = shock / s.pow, q = rel > 1.28 && s.pow > 2.4 ? 'hard' : rel < .66 ? 'light' : 'clean';
      if (!o.nostat) { st.totL++; if (!s.minor) { st.sigL++; st[s.tgt]++; } }
      st.impact += shock * (s.tgt === 'head' ? 1 : s.tgt === 'body' ? .85 : .7);
      this.noteStrike(a, s, { land: true, shock });
      this.cue('strike', a, { id: s.id, land: true, q, shock, side, from });
      this.knuckles(a, s, shock, from);
      return { id: s.id, land: true, q, shock, side };
    },

    /* Applies damage. Returns null or 'rock' | 'kd' | 'ko' | 'bodykd' | 'legkd'. */
    impact(a, d, hit) {
      if (!hit.land) return null;
      const s = MMA.STRIKES[hit.id], r = this.rng, x = hit.shock;
      this.mark(a, d, s, x, hit.side);
      if (s.tgt === 'head') {
        d.dmg.head = Math.min(100, d.dmg.head + x * .33);
        const load = x / d.chinNow();
        if (load > MMA.TUNE.ko) return 'ko';
        if (load > MMA.TUNE.kd) return 'kd';
        if (load > MMA.TUNE.rock) return 'rock';
      } else if (s.tgt === 'body') {
        d.dmg.body = Math.min(100, d.dmg.body + x * .5 / d.tough('body'));
        d.stamina = Math.max(3, d.stamina - x * .28 / d.tough('body'));
        const load = x * (s.liver ? 1.12 : 1) / (1 - .45 * d.dmg.body / 100) * (1 + .07 * d.harm('ribs', hit.side)) / (.8 + .2 * d.stamina / 100) / d.tough('body');
        if (load > MMA.TUNE.body) return 'bodykd';
      } else {
        d.dmg.legs = Math.min(100, d.dmg.legs + x * .56 / Math.pow(d.tough('legs'), 1.6));
        if (d.dmg.legs > 72 && r.chance((d.dmg.legs - 66) * .0035 * x / 3)) return 'legkd';
      }
      return null;
    },
    /* Rocked, dropped or finished on the feet or in the clinch. */
    aftermath(a, d, ev, hit) {
      const r = this.rng, s = MMA.STRIKES[hit.id], v = { s: s.s };
      const down = MMA.POS[this.pos.id].phase === 'ground';
      if (ev === 'rock') {
        this.cue('rock', a);
        d.daze(r.range(42, 66));
        this.say('big', this.line(down ? T.rockGround : T.rock), a, v);
        return r.range(.9, 1.6);
      }
      if (ev === 'ko') {
        this.cue('down', a, { how: 'ko' });
        this.say('big', this.line(T.koOut), a, v);
        if (!down) this.now(a.idx).kd++;
        this.finish(a, 'KO', s.s); return 1;
      }
      if (down) {                                           // a fight-changing shot on the mat
        this.cue('rock', a);
        d.daze(r.range(58, 82)); d.peril += hit.shock;
        this.say('big', this.line(T.rockGround), a, v);
        return r.range(.8, 1.4);
      }
      this.now(a.idx).kd++; d.kdTaken++; d.peril += 11;
      this.cue('down', a, { how: ev });
      if (ev === 'bodykd') {
        d.daze(74); d.stamina = Math.max(3, d.stamina - 14);
        this.say('big', this.line(T.kdBody), a, v);
        if (r.chance(.5)) { this.say('ref', '{ref} waves it off. {d} cannot get up from that.', a); this.finish(a, 'TKO', s.s + ' to the body'.replace(/ to the body$/, s.s.includes('body') ? '' : ' to the body')); return 1; }
      } else if (ev === 'legkd') {
        d.hurt = Math.max(d.hurt, 30);
        this.say('big', this.line(T.kdLeg), a, v);
        if (r.chance(.4)) { this.say('ref', '{d} cannot stand on it. {ref} stops the fight.', a); this.finish(a, 'TKO', 'leg kicks'); return 1; }
      } else {
        d.daze(r.range(62, 92));
        this.say('big', this.line(T.kd), a, v);
      }
      r.next(); this.say('crowd', this.house.line('down', a.idx));
      this.dropped = { by: a.idx, at: this.T, how: s.s };
      this.pending = () => this.afterKnockdown(a, d);
      return r.range(.8, 1.4);
    },
    afterKnockdown(a, d) {
      const r = this.rng, wary = a.plan.standVal > 2 && d.level('sub') > a.level('sub') + 15 && d.hurt < 60;
      if ((wary && r.chance(a.s.iq.selection / 110)) || (a.m.wary && d.hurt < 60 && r.chance(.3 * a.m.wary))) {
        this.setPos('g_standover', a.idx, this.pos.fence);
        this.say('action', '{a} stands over {d} and does not want to dive into that guard.', a);
        return 2;
      }
      const land = r.weighted([['g_standover', 2.2], ['g_closed', 1.6], ['g_half', 2.8], ['g_side', 1.6], ['g_turtle', 2], ['g_mount', .7]]);
      this.setPos(land, a.idx, this.pos.fence);
      this.say('big', land === 'g_standover' ? '{a} is standing over {d}, looking to finish!' : '{a} jumps on {d}, landing in {at}!', a, { at: MMA.POS[land].at });
      return r.range(.7, 1.2);
    },
    standingStop(a, d) {
      if (d.peril < MMA.TUNE.standStop * this.ref.leniency * Math.pow(d.tough('heart'), 1.5) || !this.rng.chance(.5)) return false;
      this.say('ref', '{d} is not answering back. {ref} steps in and stops it!', a);
      this.finish(a, 'TKO', 'punches');
      return true;
    }
  });
  MMA.styleOf = styleOf;
})(globalThis.MMA = globalThis.MMA || {});
