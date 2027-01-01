/* Referee, doctor, corners and judges. */
(function (MMA) {
  const { clamp } = MMA;
  Object.assign(MMA.Fight.prototype, {
    /* Stalling, stand-ups and clinch breaks. */
    officiate() {
      const P = MMA.POS[this.pos.id], r = this.rng;
      if (P.phase === 'stand' || this.sub || this.pending) return;
      const patience = { quick: .68, normal: 1, long: 2.2 }[this.rules.patience];
      const limit = (P.phase === 'clinch' ? 17 : P.v >= 9 ? 70 : P.v >= 5 ? 48 : 28) * patience;
      if (!this.warned && this.idle > limit * .55) {
        this.warned = true;
        this.say('ref', P.phase === 'clinch' ? '{ref}: “Work! Improve or I split you up.”' : '{ref}: “I need to see some work, gentle warning.”'.replace(', gentle warning', ''));
        if (r.chance(.35)) { this.say('crowd', this.house.line('bored')); this.house.react('boo', .45); this.house.calm = 0; }
      } else if (this.idle > limit) {
        const top = this.f[this.pos.top];
        if (this.rules.soccerKicks && this.rules.scoring === 'whole' && this.rules.patience === 'quick' && r.chance(.3)) {
          const lazy = this.now(0).impact < this.now(1).impact ? this.f[0] : this.f[1];
          lazy.cards++;
          this.say('ref', '{ref} stops the action and shows a yellow card to {a} for stalling.', lazy);
        }
        this.say('ref', P.phase === 'clinch' ? '{ref} breaks the clinch and resets them in the center.' : '{ref} has seen enough and stands them up.', top);
        this.setPos('stand', null, null); this.range = 'outside';
      } else if (this.rules.venue === 'ring' && P.phase === 'ground' && this.pos.fence != null && r.chance(.05)) {
        this.pos.fence = null;
        this.say('ref', '{ref}: “Stop, don’t move!” They are tangled in the ropes, so the position gets reset in the center.');
      }
    },
    groundStop(a, d, s) {
      const r = this.rng, limit = MMA.TUNE.groundStop * this.ref.leniency * Math.pow(d.tough('heart'), 1.5);
      if (d.peril > limit * .62 && d.peril <= limit && !d.warned) {
        d.warned = true;
        this.say('ref', '{ref}: “Fight back! Show me something!”');
      }
      if (d.peril <= limit) { if (d.peril < limit * .3) d.warned = false; return false; }
      this.say('big', '{a} keeps landing and {d} has stopped defending!', a);
      this.say('ref', r.pick(['{ref} dives in and pulls {a} off. It is over!', '{ref} has seen enough and waves it off!']), a);
      const drop = this.dropped && this.dropped.by === a.idx && this.T - this.dropped.at < 25;
      this.finish(a, 'TKO', drop ? this.dropped.how + ' and follow-up shots' : s.type === 'elbow' ? 'elbows' : s.id === 'soccerKick' ? 'soccer kicks' : s.id === 'stomp' ? 'stomps' : s.type === 'knee' ? 'knees' : 'ground and pound');
      return true;
    },
    /* Accidental fouls. The clock stops while the fighter recovers. */
    checkFoul(a, d, res) {
      const r = this.rng;
      let foul = null;
      for (const h of res) {
        const s = MMA.STRIKES[h.id];
        if (s.groin && r.chance(.012)) foul = ['groin', 'low blow'];
        else if (s.type === 'punch' && !h.land && r.chance(.0011)) foul = ['eye', 'eye poke'];
        else if (s.rng === 'clinch' && s.type === 'knee' && r.chance(.0035)) foul = ['groin', 'low knee'];
      }
      if (!foul) return false;
      a.fouls = (a.fouls || 0) + 1;
      this.timeout = true; this.pending = null;
      this.say('big', foul[0] === 'eye' ? '{d} turns away holding an eye. That was a finger.' : '{d} doubles over. That strayed low.', a);
      this.say('ref', `{ref}: “Time! Time!” The clock stops for an accidental ${foul[1]}.`);
      this.after(6, () => {
        if (a.fouls >= 2) { a.deduct++; this.say('ref', '{ref} takes a point from {a} for repeated fouls.', a); }
        else this.say('ref', '{ref} warns {a} and gives {d} time to recover.', a);
      });
      this.after(14, () => this.say('info', '{d} blinks it off, nods, and is ready to go.'.replace('blinks', foul[0] === 'eye' ? 'blinks' : 'walks'), a));
      this.after(17, () => {
        this.say('ref', '{ref}: “Fight!”');
        d.stamina = Math.min(d.cap, d.stamina + 5); a.stamina = Math.min(a.cap, a.stamina + 5); d.hurt *= .3;
        if (foul[0] === 'eye') d.poke = { side: r.chance(.5) ? 'left' : 'right', secs: r.range(40, 90) };       // blurry for a minute or so
        if (MMA.POS[this.pos.id].phase !== 'stand') this.setPos('stand', null, null);
        this.range = 'outside'; this.timeout = false; this.beatAt = this.T + 2;
      });
      return true;
    },
    doctorCheck() {
      if (this.phase !== 'rest') return;
      for (const x of this.f) {
        const w = this.worry(x);
        if (!w || x.checked === w.what) continue;
        x.checked = w.what; x.needsDoctor = null;
        if (this.rng.chance(w.stop)) {
          this.say('ref', `The doctor looks at {a}'s ${w.what} shakes a head, and tells {ref} to stop it.`.replace(/([a-z]) shakes/, '$1, shakes'), x);
          this.finish(this.f[1 - x.idx], 'TKO', 'doctor stoppage'); return;
        }
        this.say('info', `The doctor checks {a}'s ${w.what} and lets the fight continue.`, x);
        return;
      }
    },
    cornerStops(x) {
      if (this.phase !== 'rest') return true;
      if (x.dmg.head > 82 && this.scoreGuess(x.idx) < -1 && this.rng.chance(.3)) {
        this.say('corner', '{a}\'s corner has seen enough. They wave the towel, and it is over.', x);
        this.finish(this.f[1 - x.idx], 'TKO', 'corner stoppage'); return true;
      }
      return false;
    },

    /* ---------- judging ---------- */
    /* Damage first, then effective grappling, then control. */
    roundPoints(i, grapple = 1) {
      const s = this.now(i);
      return s.impact / 9.5 + s.kd * 3.6 + (s.tdL * .45 + s.rev * .5 + s.threat * 2.6 + s.ctrl / 60 * .75) * grapple;
    },
    scoreRound() {
      const R = this.rounds[this.rounds.length - 1];
      R.margin = this.roundPoints(0) - this.roundPoints(1);
      for (const j of this.judges) {
        const m = this.roundPoints(0, j.grapple) - this.roundPoints(1, j.grapple) + this.rng.gauss(0, j.noise);
        const lopsided = Math.abs(m) > MMA.TUNE.lopsided;
        const low = lopsided ? 8 : 9;
        const card = Math.abs(m) < .04 ? [10, 10] : m > 0 ? [10, low] : [low, 10];
        this.f.forEach((x, i) => { card[i] -= x.deduct; });
        j.cards.push(card); (j.raw = j.raw || []).push(m);
      }
      this.f.forEach(x => { x.lost = (x.lost || 0) + x.deduct; x.deduct = 0; });
    },
    /* Who is ahead on at least two of the three scorecards, or null. */
    leader() {
      const up = this.judges.map(j => Math.sign(j.cards.reduce((s, c) => s + c[0] - c[1], 0)));
      return up.filter(x => x > 0).length >= 2 ? 0 : up.filter(x => x < 0).length >= 2 ? 1 : null;
    },
    startDecision() {
      this.phase = 'decision';
      const whole = this.rules.scoring === 'whole', votes = [];
      for (const j of this.judges) {
        if (whole) {
          /* The fight is judged as one piece, with later rounds and near-finishes counting for more. */
          let m = j.raw.reduce((s, x, i) => s + x * (1 + i * .12), 0) - (this.f[0].cards - this.f[1].cards) * 1.5;
          if (m === 0) m = .1;
          j.pick = m > 0 ? 0 : 1; votes.push(j.pick);
        } else {
          j.total = [0, 1].map(i => j.cards.reduce((s, c) => s + c[i], 0));
          votes.push(j.total[0] === j.total[1] ? -1 : j.total[0] > j.total[1] ? 0 : 1);
        }
      }
      const n = [0, 1].map(i => votes.filter(v => v === i).length), ties = votes.filter(v => v === -1).length;
      let winner = n[0] >= 2 ? 0 : n[1] >= 2 ? 1 : null, detail;
      if (winner == null) detail = ties === 3 ? 'unanimous draw' : ties === 2 ? 'majority draw' : 'split draw';
      else detail = n[winner] === 3 ? 'unanimous decision' : n[1 - winner] === 1 ? 'split decision' : 'majority decision';
      const result = { winner, method: winner == null ? 'Draw' : 'Decision', detail, round: this.round, time: this.len, seed: this.seed };
      this.after(3, () => this.say('crowd', 'The final horn. Both corners pour into the ' + this.rules.venue + '.'));
      this.after(8, () => this.say('booth', this.closeFightLine()));
      this.after(14, () => this.say('info', 'Ladies and gentlemen, we go to the judges.'));
      this.judges.forEach((j, i) => this.after(19 + i * 4, () => {
        if (whole) this.say('info', `Judge ${j.name} has it for {a}.`, this.f[j.pick]);
        else {
          const [x, y] = j.total, hi = x >= y ? 0 : 1;
          this.say('info', x === y ? `Judge ${j.name} scores it ${x}–${y}, even.` : `Judge ${j.name} scores it ${Math.max(x, y)}–${Math.min(x, y)}` + (i === 2 || detail !== 'unanimous decision' ? ` for {${hi}}.` : '.'));
        }
      }));
      this.after(32, () => {
        this.result = result;
        this.say('big', winner == null ? `This fight is a ${detail}!` : `Your winner by ${detail}: {a}!`, winner == null ? null : this.f[winner]);
        this.house.verdict(winner);
      });
      this.after(35, () => { this.phase = 'done'; });
    }
  });
})(globalThis.MMA = globalThis.MMA || {});
