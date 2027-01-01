/* Clinch, takedowns and ground. All of it walks the graph in data/transitions.js. */
(function (MMA) {
  const { clamp, sigmoid } = MMA, T = MMA.TEXT;

  Object.assign(MMA.Fight.prototype, {
    /* ---------- one beat in the clinch or on the mat ---------- */
    gripBeat() {
      const r = this.rng, P = MMA.POS[this.pos.id], top = this.f[this.pos.top], bot = this.f[1 - this.pos.top];
      let pT = P.neutral ? .52 : .56 + P.v * .012;
      if (bot.hurt > 30) pT = .85; if (top.hurt > 30) pT *= .6;
      pT = clamp(pT + (top.stamina - bot.stamina) / 900, .3, .9);
      const role = r.chance(pT) ? 'T' : 'B', a = role === 'T' ? top : bot, d = role === 'T' ? bot : top;
      const ground = P.phase === 'ground', p = a.plan, m = a.m, hunt = d.hurt > 25 ? 1 : 0;

      const strikes = (role === 'T' ? P.st : P.sb).filter(([id]) => this.legal(MMA.STRIKES[id]));
      const moves = this.movesFor(a, d, role), tds = this.takedownsFor(a, d, role), subs = this.subsFor(a, d, role);
      const tank = .55 + .45 * a.stamina / 100, sel = a.s.iq.selection / 100;
      let w;
      if (ground && role === 'T') {
        w = { strike: 3.4 * (m.gnp || 1) * P.gnp * a.bg.gnp * (a.eff('ground.gnp') + 25) / 95 * tank * (1 + 2.4 * hunt), advance: 1.7 * (m.pass || 1) * (1.25 - P.v / 11) * tank, sub: .68 * (m.sub || 1) * a.bg.sub * Math.pow(a.level('sub') / 68, 1.2) * (P.v >= 9 ? 1.6 : 1), hold: 2 * (m.holdT || 1) * (1.25 - .3 * p.urgency) };
        if (P.v >= 5 && a.plan.lead > .5) w.hold *= 1.4;
      } else if (ground) {
        w = { strike: .55, advance: 3.1 * tank, sub: .5 * (m.subB || 1) * a.bg.sub * Math.pow(a.level('sub') / 68, 1.3) * (d.hurt > 25 ? .5 : 1), hold: 1.9 + a.hurt / 18 };
      } else {
        w = { strike: 2.5 * (m.inside || 1) * P.gnp * (role === 'T' ? 1 : .7) * (a.level('clinch') + 20) / 88 * tank * (1 + hunt), advance: 1.9, takedown: 1.05 * (m.tdc || 1) * (this.len - this.clock < 75 ? m.lateTd || 1 : 1) * Math.pow(p.td, .8) * (role === 'T' ? 1 : .4) * tank, sub: .12 * (m.sub || 1) * a.bg.sub, hold: 1.5 * (m.holdC || 1) };
        if (this.tdLive === a.idx) w.takedown *= 2.6;
        if (a.hurt > 25) w.hold += 3;
        if (this.pos.id === 'c_caught') { w.hold *= .15; w.takedown *= 2; }      // nobody stands around on one leg
      }
      const o = [['hold', w.hold]];
      if (strikes.length) o.push(['strike', w.strike]);
      if (moves.length) o.push(['advance', w.advance]);
      if (tds.length) o.push(['takedown', w.takedown || 0]);
      if (subs.length) o.push(['sub', w.sub]);
      const act = r.weighted(o);
      if (act !== 'hold' || role === 'B') a.peril *= act === 'hold' ? .92 : .6;     // still defending intelligently
      if (act === 'strike') return this.closeStrikes(a, d, role, strikes);
      if (act === 'advance') return this.transition(a, d, role, this.choose(moves, sel));
      if (act === 'takedown') return this.takedown(a, d, this.choose(tds, sel));
      if (act === 'sub') return this.trySub(a, d, role, this.choose(subs, sel));
      return this.hold(a, d, role, P);
    },
    /* Smarter fighters lean toward techniques that are likely to work. */
    choose(list, sel) {
      return this.rng.weighted(list.map(x => [x.t, x.w * Math.pow(x.p, .35 + sel * .7)]));
    },
    legal(s) { return !s.rule || this.rules[s.rule]; },

    /* ---------- options ---------- */
    movesFor(a, d, role) {
      const id = this.pos.id, fence = this.pos.fence, out = [];
      const mine = fence === a.idx, theirs = fence === d.idx, here = this.posValue(id, role, a);
      for (const t of MMA.TRANSITIONS_FROM[id] || []) {
        if (t.by !== role && t.by !== '*') continue;
        if (t.need === 'free' && fence != null) continue;
        if (t.need === 'pressed' && !mine) continue;
        if (t.need === 'pressing' && !theirs) continue;
        if (t.need === 'fence' && fence == null) continue;
        if (t.need === 'wall' && !(this.rules.venue === 'cage' && mine)) continue;
        const gain = t.to[0] === '=' ? 1 + a.plan.td * .5 : this.posValue(t.to[0], t.to[1] || 'T', a) - here;
        let w = t.w * Math.exp(clamp(gain, -9, 9) * .13);
        if (t.style && t.style !== a.bgKey) w *= .35;
        if (t.up) w *= a.m.up || 1;
        if (t.brk) w *= a.m.brk || 1;
        if (t.rev) w *= a.m.sweep || 1;
        if (t.fx === 'press') w *= a.m.press || 1;
        if (!t.up) w *= .4 + .6 * this.settled();                       // hold it first, then move on
        if (this.lastTry[a.idx] === t.name) w *= .35;                    // that did not work a moment ago
        if (t.letUp || (t.brk && role === 'T' && !MMA.POS[id].neutral)) w *= a.plan.standVal > .8 ? a.plan.standVal : .05;
        out.push({ t, w, p: this.moveOdds(a, d, t) });
      }
      return out;
    },
    /* 0 right after a position changes, 1 once both have had time to settle into it. */
    settled() { return this.pos.id === 'c_caught' ? 1 : clamp(this.pos.since / (MMA.POS[this.pos.id].phase === 'ground' ? 9 : 5), 0, 1); },
    moveOdds(a, d, t) {
      let att = a.eff(t.att), def = d.eff(t.def);
      if (t.up) { att = .75 * att + .25 * a.eff('grapple.scramble'); def = .7 * def + .3 * d.eff('grapple.matReturn'); }
      if (this.pos.fence != null) { att = .8 * att + .2 * a.eff('grapple.cage'); def = .8 * def + .2 * d.eff('grapple.cage'); }
      let x = t.base + (att - def) / MMA.TUNE.skillGap + (t.up ? MMA.TUNE.standup : 0);
      if (d.hurt > 25) x += 1; if (a.hurt > 25) x -= .3;
      x += (a.stamina - d.stamina) / 420;
      if (this.lastHit === a.idx) x += .12;
      x -= .45 * (1 - this.settled());
      return sigmoid(x);
    },
    takedownsFor(a, d, role) {
      const out = [], id = this.pos.id;
      if (id !== 'stand' && MMA.POS[id].phase !== 'clinch') return out;
      for (const k in MMA.TAKEDOWNS) {
        const t = MMA.TAKEDOWNS[k];
        if (!t.from.includes(id)) continue;
        if (role === 'B' && t.fam !== 'throw') continue;
        const w = t.w * (a.bg.tds[t.fam] || 1) * (a.m['td:' + t.fam] || 1) * Math.pow((a.eff(t.att) + 10) / 75, 1.5);
        out.push({ t, w, p: this.tdOdds(a, d, t) });
      }
      return out;
    },
    tdOdds(a, d, t) {
      let att = .8 * a.eff(t.att) + .2 * a.eff('grapple.drive'), def = d.eff(t.def);
      if (this.pos.fence === d.idx && this.pos.id !== 'stand') { att = .8 * att + .2 * a.eff('grapple.cage'); def = .8 * def + .2 * d.eff('grapple.cage'); }
      let x = t.base + .2 + (att - def) / MMA.TUNE.skillGap + (a.stamina - d.stamina) / 420;
      if (d.hurt > 25) x += .8; if (a.hurt > 25) x -= .5;
      x -= (this.pos.id === 'stand' ? d.m.dTd : d.m.dTdC) || 0;
      if (this.pos.fence === d.idx && this.pos.id !== 'stand') x += t.fam === 'throw' ? -.2 : .1;
      return sigmoid(x);
    },

    /* ---------- actions ---------- */
    transition(a, d, role, t) {
      const r = this.rng;
      a.spend(t.cost); d.spend(t.cost * .6);
      const done = r.chance(this.moveOdds(a, d, t)), kind = t.up ? 'up' : MMA.POS[this.pos.id].phase === 'ground' && role === 'T' ? 'pass' : null;
      if (kind) this.note(a, kind, done);
      if (done) {
        const st = this.now(a.idx), wasGround = MMA.POS[this.pos.id].phase === 'ground';
        this.say('action', this.line(t.ok), a);
        if (t.rev) { st.rev++; this.cue('rev', a); }
        this.lastTry = [null, null];
        this.go(a, t.to, t.fx);
        if (t.shot) { if (this.tdLive !== a.idx) st.tdA++; this.tdLive = a.idx; }
        if (wasGround && this.pos.id === 'stand' && role === 'B') this.range = 'outside';
        a.peril = 0; this.idle = 0;
        if (t.brk && !t.letUp && a.hurt < 25 && r.chance(.2 * (a.m.breakHit || 1))) {           // punch, elbow or spin on the way out
          this.range = 'pocket';
          this.pending = () => this.exchange(a, d, { bonus: .1, seq: [r.weighted([['cross', 3], ['leadHook', 3], ['elbow', 2.4 * (a.bg.strikes.elbow || 1) * (a.m.elbow || 1)], ['spinElbow', .7 * (a.bg.strikes.elbow || 1)], ['headKick', .7 * (a.bg.strikes.kick || 1)]])] });
          return r.range(.6, 1);
        }
        return r.range(2.2, 4.6);
      }
      for (const [pos, rl, c] of t.slip || []) {
        if (!r.chance(c)) continue;
        this.say('action', this.line(t.no), a);
        this.go(a, [pos, rl]);
        this.say('action', '{a} pays for it. {d} is in {at}.', a, { at: this.atText(pos) });
        return r.range(2, 3.4);
      }
      this.lastTry[a.idx] = t.name; this.cue('tussle', a);
      const miss = this.line(t.no);
      if (!this.stale && r.chance(.8)) this.say('action', miss, a);
      this.idle += 1;
      return r.range(2.2, 4.4);
    },
    /* Applies a [position, actor role] pair. */
    go(a, to, fx) {
      const cur = this.pos, id = to[0] === '=' ? cur.id : to[0];
      let top = to[1] === 'B' ? 1 - a.idx : a.idx, fence = cur.fence;
      if (fx === 'press') fence = 1 - a.idx;
      if (fx === 'off' || id === 'stand') fence = null;
      if (to[0] === '=') { this.pos.fence = fence; this.idle = Math.max(0, this.idle - 5); if (MMA.POS[id].neutral) this.pos.top = top; return; }
      if (MMA.POS[id].phase === 'ground' && MMA.POS[cur.id].phase === 'ground') {
        if (fence != null || this.rng.chance(.12)) fence = 1 - top;                 // the pair drifts toward the wall
        if (id === 'g_seated') fence = 1 - top;
      } else if (fence != null && MMA.POS[id].phase === 'ground') fence = 1 - top;
      this.setPos(id, top, fence, a.idx);
    },
    atText(id) { return this.text(MMA.POS[id].at); },

    shoot(a, d, o = {}) {
      const list = this.takedownsFor(a, d, 'T');
      return this.takedown(a, d, this.choose(list, a.s.iq.selection / 100), o);
    },
    takedown(a, d, t, o = {}) {
      const r = this.rng, st = this.now(a.idx), from = this.pos.id, range = from === 'stand';
      if (!(t.finish && this.tdLive === a.idx)) st.tdA++;
      this.idle = Math.max(0, this.idle - 8);
      a.spend(t.cost); d.spend(t.cost * MMA.TUNE.gas.stuff);
      let x = Math.log(1 / (1 / this.tdOdds(a, d, t) - 1));
      if (range) {
        if (this.lastHit === a.idx) x += .2;
        if (this.range === 'outside') x -= .55;
        if (this.range === 'pocket') x += .15;
        if (o.reactive) x += .45;
        if (this.pos.fence === d.idx) x -= .1;
        x -= Math.min(.5, (d.reads.td || 0) * .07 * d.s.iq.adapt / 75);
        d.reads.td = (d.reads.td || 0) + 1;
      }
      const lead = o.reactive ? '{a} ducks under the strikes. ' : '', got = r.chance(sigmoid(x));
      for (const tag of ['td', t.fam, ...(range ? [] : ['tdc'])]) this.note(a, tag, got);
      if (got) {
        this.say('big', lead + this.line(t.ok), a);
        st.tdL++;
        this.cue('td', a, { slam: t.slam >= 5 });
        const land = r.weighted(t.land), fence = this.pos.fence != null || r.chance(.25) ? d.idx : null;
        this.setPos(land, a.idx, fence, a.idx);
        if (t.slam) {
          const x2 = t.slam * r.range(.5, 1.5) * (a.eff('grapple.drive') + 30) / 100;
          d.dmg.body = Math.min(100, d.dmg.body + x2 * .4); st.impact += x2 * .6;
          if (t.slam >= 5 && x2 * Math.exp(r.gauss(0, .35)) / d.chinNow() > 14) { d.daze(60); this.say('big', '{d} hit hard and looks dazed!', a); }
        }
        this.say('action', this.line(MMA.POS[land].v > 9 ? T.landBack : T.landAt) + (fence != null && r.chance(.5) ? ' ' + T.fenceLand[0] : ''), a, { at: this.atText(land) });
        return r.range(2.4, 4.4);
      }
      /* stopped */
      if (range && r.chance(.055 * (d.m.intercept || 1) * d.eff('iq.read') / 65)) {
        const hit = this.strike(d, a, MMA.STRIKES.kneeHead, { bonus: 1.2, counter: true });
        if (hit.land) {
          this.say('big', T.kneeShot[0], d);
          const ev = this.impact(d, a, hit);
          if (ev) return this.aftermath(d, a, ev, hit);
          return r.range(1.2, 2);
        }
      }
      this.now(d.idx).stopped++;
      if (range) this.cue('stuffed', a);
      let go = lead + this.line(t.go), out = r.weighted(t.no);
      if (out === 'c_hips' && this.pos.fence !== d.idx && range) { this.pos.fence = r.chance(.65) ? d.idx : null; }
      if (out === 'c_single' || out === 'c_hips') {
        this.setPos(out, a.idx, this.pos.fence, a.idx); this.tdLive = a.idx;
        this.say('action', go + (out === 'c_single' ? ' {a} has a leg and will not let it go.' : this.pos.fence != null ? ' {a} drives {d} into the {fence}, in deep on the hips.' : ' {a} is in deep on the hips.'), a);
        return r.range(1.8, 3.2);
      }
      this.say('action', go + ' ' + this.line(t.bad), a);
      if (out === 'rev') {
        this.now(d.idx).rev++; this.cue('rev', d);
        const spot = r.weighted([['g_half', 4], ['g_side', 3], ['g_closed', 3]]);
        this.setPos(spot, d.idx, this.pos.fence, d.idx);
        this.say('big', '{a} reads it, counters, and lands on top in {at}!', d, { at: this.atText(spot) });
      } else if (out === 'stand') this.setPos('stand', null, null);
      else if (out[0] === '-') {
        this.setPos(out.slice(1), d.idx, out === '-c_back' ? this.pos.fence : null, d.idx);
        this.say('action', out === '-g_fronthead' ? '{a} ends up on top of the shot with a front headlock.' : '{a} slips behind on the failed throw and takes {at}.', d, { at: this.atText(out.slice(1)) });
      } else if (out !== 'stay') {
        this.setPos(out, r.chance(.55) ? d.idx : a.idx, this.pos.fence, a.idx);
        this.say('move', 'They come up in the clinch.', a);
      }
      return r.range(1.8, 3.4);
    },

    clinchIn(a, d) {
      const r = this.rng, hurt = a.hurt > 25;
      a.spend(.6);
      const x = .15 + (a.eff('clinch.control') - .5 * d.eff('strike.footwork') - .5 * d.eff('clinch.breaks')) / MMA.TUNE.skillGap + (a.m.tie || 0) - (d.m.dTie || 0) + (this.pos.fence === d.idx ? .5 : 0) + (this.range === 'pocket' ? .3 : 0);
      const held = r.chance(sigmoid(x));
      this.note(a, 'tie', held);
      if (!held) {
        this.say('action', this.line(T.clinchFail), a);
        if (r.chance(.22)) { this.pending = () => this.exchange(d, a, { counter: true, bonus: .2, seq: [r.pick(['cross', 'uppercut', 'leadHook'])] }); return r.range(.6, 1); }
        return r.range(1.4, 2.6);
      }
      const id = hurt ? 'c_overunder' : r.weighted(Object.entries(a.bg.grips).map(([g, w]) => [g, w * Math.exp((a.seek[g + '|T'] || 0) * .35)]));
      this.setPos(id, a.idx, this.pos.fence != null ? this.pos.fence : null);
      this.say('action', this.line(hurt ? T.clinchHurt : T.clinchIn), a, { at: this.atText(id) });
      return r.range(1.6, 3);
    },
    pullGuard(a, d) {
      const r = this.rng;
      a.spend(1);
      if (r.chance(.04)) {
        this.say('action', T.imanari[0], a);
        if (r.chance(sigmoid(-.4 + (a.eff('sub.legs') - d.eff('strike.footwork')) / MMA.TUNE.skillGap))) this.setPos('g_legs', a.idx, null);
        else { this.say('action', '{d} jumps out of the way and stands over {a}.', a); this.setPos('g_standover', d.idx, null); }
        return r.range(2, 3);
      }
      if (r.chance(.75)) {
        this.setPos(r.chance(.7) ? 'g_closed' : 'g_open', d.idx, null, a.idx);
        this.say('action', this.line(T.pullGuard), a);
      } else this.say('action', T.pullFail[0], a);
      return r.range(2, 3.4);
    },

    /* Strikes in the clinch or on the mat, thrown in short bursts. */
    closeStrikes(a, d, role, options) {
      const r = this.rng, P = MMA.POS[this.pos.id], ground = P.phase === 'ground';
      const s = MMA.STRIKES[r.weighted(options.map(([id, w]) => [id, w * MMA.styleOf(a, MMA.STRIKES[id]) * a.eff(MMA.STRIKES[id].skill) / 70]))];
      const hunting = d.hurt > 25, burst = role === 'B' ? 1 : ground ? (s.big ? r.int(1, 2) : r.int(1, hunting ? 5 : P.v >= 8.5 ? 4 : 3)) : s.big ? 1 : r.int(1, 2);
      const res = [];
      let ev = null;
      for (let i = 0; i < burst && !ev; i++) {
        const hit = this.strike(a, d, s, { pw: role === 'T' ? P.pw : 1, bonus: ground && role === 'T' ? (P.v - 4.5) * .05 : 0 });
        res.push(hit); ev = this.impact(a, d, hit);
      }
      const landed = res.filter(h => h.land), n = landed.length, best = landed.sort((x, y) => y.shock - x.shock)[0];
      const v = { n: r.pick(s.n), s: s.s, pl: s.pl, num: MMA.numWord(n), at: this.atText(this.pos.id) };
      let tpl;
      if (role === 'B' && ground) tpl = n ? T.bottomLand : T.bottomMiss;
      else if (burst > 1 && s.pl) tpl = n > 1 ? T.flurryMany : n ? T.flurryOne : P.covered ? T.coverNone : T.flurryNone;
      else tpl = !n ? (P.covered ? T.coverMiss : T.closeMiss) : best.q === 'hard' ? T.closeHard : T.closeLand;
      if (n || ev || this.T - this.lastLine > 2.5) this.say(ev ? 'big' : 'action', this.line(tpl), a, v);
      this.idle = Math.max(0, this.idle - (s.minor ? 1.5 : 4) * n);
      if (n) this.lastHit = a.idx;
      if (ev) return this.aftermath(a, d, ev, best);
      if (n && (hunting || (ground && P.v >= 5.5))) d.peril += landed.reduce((z, h) => z + h.shock, 0) * (hunting ? 1.15 : 1);
      if (!ground && hunting && this.standingStop(a, d)) return 1;
      if (ground && role === 'T' && this.groundStop(a, d, s)) return 1;
      if (!ground && this.checkFoul(a, d, res)) return 1;
      return r.range(1.3, 2.4) + burst * .5;
    },
    hold(a, d, role, P) {
      const r = this.rng;
      a.spend(role === 'T' && P.phase === 'ground' ? MMA.TUNE.gas.top : .2); d.spend((role === 'T' ? .28 : .15) * (a.m.drain || 1));
      a.hurt = Math.max(0, a.hurt - 3);
      const dt = r.range(2.2, 4.6);
      this.idle += dt * (P.v >= 6 ? .8 : 1.1);
      if (this.T - this.lastLine > 5) {
        const ground = P.phase === 'ground';
        let pool = ground ? (P.neutral ? T.holdK : role === 'T' ? T.holdT : P.covered || this.pos.id === 'g_dogfight' ? T.holdK : T.holdB) : role === 'B' && !P.neutral ? T.holdCB : T.holdC;
        if (pool === T.holdC && this.pos.fence !== d.idx) pool = pool.slice(1);
        this.say('move', this.line(pool), a, { at: this.atText(this.pos.id) });
      }
      return dt;
    }
  });
})(globalThis.MMA = globalThis.MMA || {});
