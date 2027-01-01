/* Submissions play out as a struggle: locked in, tightening or slipping, then a tap or an escape. */
(function (MMA) {
  const { clamp, sigmoid } = MMA, T = MMA.TEXT;
  Object.assign(MMA.Fight.prototype, {
    subsFor(a, d, role) {
      const out = [], id = this.pos.id;
      for (const k in MMA.SUBS) {
        const s = MMA.SUBS[k], need = s.from[id];
        if (!need || (need !== '*' && need !== role)) continue;
        out.push({ t: s, w: s.w * (a.m['sub:' + s.skill.split('.')[1]] || 1) * Math.pow((a.eff(s.skill) + 10) / 75, 1.4), p: this.subOdds(a, d, s) });
      }
      return out;
    },
    subOdds(a, d, s) {
      const sweat = this.rounds.length * .05 + this.clock / this.len * .1;
      return sigmoid(s.lock - sweat + (.5 * a.eff(s.skill) + .5 * a.eff('sub.setup') - .75 * d.eff('sub.defense') - .25 * d.eff('ground.escapes')) / MMA.TUNE.skillGap + (d.hurt > 25 ? .9 : 0) + (a.stamina - d.stamina) / 150 - (d.m.dSub || 0));
    },
    trySub(a, d, role, s) {
      const r = this.rng;
      a.spend(1); d.spend(.6);
      this.idle = Math.max(0, this.idle - 10);
      const caught = r.chance(this.subOdds(a, d, s));
      this.note(a, 'sub', caught); if (role === 'B') this.note(a, 'subB', caught);
      if (!caught) {
        this.cue('reach', a);
        if (r.chance(.8)) this.say('action', this.line(s.go) + ' ' + this.line(s.no), a);
        this.subSlip(a, d, s, .5);
        return r.range(2.4, 4.2);
      }
      this.say('big', this.line(s.go) + ' ' + this.line(s.locked), a);
      this.now(a.idx).sub++; this.cue('sub', a, { name: s.name, kind: s.kind });
      if (s.pull && (MMA.POS[this.pos.id].phase === 'clinch' || this.pos.id === 'g_fronthead') && r.chance(.7)) {
        this.setPos(s.pull, d.idx, null, a.idx);
        this.say('action', '{a} falls back and closes the guard around it.', a);
      }
      if (s.into && this.pos.id !== s.into) this.setPos(s.into, a.idx, null, a.idx);
      this.sub = { s, a, d, tight: r.range(34, 52), peak: 0, beats: 0, top: this.pos.top };
      return r.range(1.8, 3);
    },
    subBeat() {
      const r = this.rng, u = this.sub, { s, a, d } = u, joint = s.kind === 'joint';
      const att = .45 * a.eff('sub.finish') + .55 * a.eff(s.skill), def = .72 * d.eff('sub.defense') + .08 * d.eff('iq.composure') + .08 * d.eff('chin.heart') + .12 * d.eff('ground.escapes');
      const shift = r.gauss(s.bite * .7 + MMA.TUNE.subDrift + (att - def) / MMA.TUNE.subGap + (d.hurt > 25 ? 7 : 0) + (a.stamina - d.stamina) / 16, 15);
      u.tight += shift; u.beats++; u.peak = Math.max(u.peak, Math.min(100, u.tight));
      a.spend(1.1); d.spend(1);
      const st = this.now(a.idx);
      st.threat = Math.max(st.threat, u.peak / 100);
      const v = { grip: s.grip, sub: s.name, part: s.part };
      if (u.tight >= 100) return this.subEnds(u, v);
      if (u.tight <= 0 || (u.beats > 9 && u.tight < 45)) {
        this.sub = null; this.cue('free', a);
        this.say('big', this.line(T.subOut), a, v);
        if (joint && u.peak > 85 && r.chance(.5)) {
          const side = r.chance(.5) ? 'left' : 'right', leg = s.skill === 'sub.legs';
          if (leg) d.dmg.legs = Math.min(100, d.dmg.legs + 8);
          this.injure(d, leg ? 'leg' : 'arm', side, s.part, u.peak > 95 ? 2 : 1, `{a} is out, but the ${side} ${s.part} is hurt.`);
        }
        if (s.id === 'guillotine' && this.pos.top === d.idx && d.level('sub') > 60 && r.chance(.09) && ['g_closed', 'g_half'].includes(this.pos.id)) {
          const vf = MMA.SUBS.vonFlue;
          this.setPos('g_side', d.idx, this.pos.fence, d.idx);
          this.now(d.idx).sub++; this.cue('sub', d, { name: vf.name, kind: vf.kind });
          this.say('big', vf.locked[0].replace('{d}', '{a}').replace('and {a} drives', 'and {d} drives'), a);
          this.sub = { s: vf, a: d, d: a, tight: 50, peak: 50, beats: 0 };
          return 2.4;
        }
        this.subSlip(a, d, s, 1, u.top === a.idx && s.fall);
        return r.range(2, 3.4);
      }
      this.cue('squeeze', a, { kind: s.kind, tight: u.tight });
      const pool = u.tight > 70 ? (joint ? T.subHighJoint : T.subHigh) : u.tight < 26 ? (joint ? T.subLowJoint : T.subLow) : joint ? T.subMidJoint : T.subMid;
      this.say(u.tight > 70 ? 'big' : 'action', this.line(pool), a, v);
      return r.range(2.2, 4);
    },
    /* A failed attempt can cost the position. */
    subSlip(a, d, s, k, fall) {
      for (const [pos, role, c] of fall || s.lose || []) {
        const now = this.pos.top === a.idx ? 'T' : 'B';
        if (this.pos.id === pos && now === role) continue;
        if (!this.rng.chance(c * k)) continue;
        this.go(a, [pos, role]);
        this.say('action', role === 'B' ? '{a} loses the position in the process. {d} is on top in {at}.' : '{a} uses the threat to come up on top in {at}.', a, { at: this.atText(pos) });
        return;
      }
    },
    subEnds(u, v) {
      const r = this.rng, { s, a, d } = u, pride = d.s.iq.composure / 100;
      let line = T.tap;
      if (s.kind === 'choke' && r.chance(.08 + pride * .1)) line = T.sleep;
      if (s.kind === 'joint' && r.chance(.05 + pride * .06)) line = T.snap;
      this.cue('tap', a, { how: line === T.sleep ? 'sleep' : line === T.snap ? 'snap' : 'tap' });
      this.say('big', r.pick(line), a, v);
      this.finish(a, 'Submission', s.name);
      return 1;
    }
  });
})(globalThis.MMA = globalThis.MMA || {});
