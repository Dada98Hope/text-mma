/*
 * The fight itself: clock, phases, event log, and what happens each beat.
 * Call advance(seconds) with simulated time. Nothing here touches the page.
 *
 * phase: 'intro' -> 'round' <-> 'rest' -> 'over' | 'decision' -> 'done'
 */
(function (MMA) {
  const REFS = ['Marcus Hale', 'Joanna Reyes', 'Ken Ishida', 'Dale Whitcomb', 'Paulo Teles', 'Greta Lund'];
  const JUDGES = ['R. Castellano', 'M. Okafor', 'S. Dahl', 'T. Brannigan', 'L. Moreau', 'H. Sato', 'C. Whitfield', 'A. Petrov'];
  const blankRound = () => ({ sigL: 0, sigA: 0, totL: 0, totA: 0, head: 0, body: 0, legs: 0, kd: 0, tdL: 0, tdA: 0, sub: 0, rev: 0, ctrl: 0, impact: 0, threat: 0, stopped: 0 });
  const ORD = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

  class Fight {
    constructor({ fighters, rules, seed, boss = null, corner = '', career = false, billing = '', ranks = [], tape = null, word = null, crowd = null }) {
      this.boss = boss; this.cornerName = corner; this.ask = null; this.auto = false;                       // who the player decides for, what they are being asked (see gameplan.js), and whether the fighter decides alone for now
      this.career = career; this.billing = billing; this.ranks = ranks; this.tape = tape; this.word = word; this.crowd = crowd;       // only for the screens
      this.seed = (seed != null ? seed : Math.floor(Math.random() * 4294967296)) >>> 0;
      const rng = this.rng = new MMA.RNG(this.seed);
      this.gore = new MMA.RNG(this.seed ^ 0x5bd1e995);      // bloody noses and mouths: they look bad and change nothing, so they get their own dice
      this.rules = Object.assign({}, MMA.RULESETS.ufc, rules);
      this.f = fighters.map((c, i) => new MMA.Fighter(c, i, rng));
      if (this.f[0].short === this.f[1].short) this.f.forEach(x => { x.short = x.name.trim(); });
      if (this.f[0].short === this.f[1].short) this.f.forEach((x, i) => { x.short += i ? ' (blue)' : ' (red)'; });
      this.words = { fence: this.rules.venue === 'cage' ? 'fence' : 'ropes', cage: this.rules.venue };
      const refName = rng.pick(REFS);
      this.ref = { name: refName, short: refName.split(' ')[1], leniency: rng.range(.88, 1.14) };
      const pool = JUDGES.slice();
      this.judges = [0, 1, 2].map(() => ({
        name: pool.splice(rng.int(0, pool.length - 1), 1)[0],
        grapple: rng.range(.75, 1.25), noise: rng.range(.7, 1.15), cards: []
      }));
      this.T = 0; this.owed = 0; this.clock = 0; this.len = 0; this.round = 0;
      this.phase = 'intro'; this.queue = []; this.beatAt = Infinity; this.timeout = false;
      this.pos = { id: 'stand', top: null, fence: null, since: 0 };
      this.range = 'outside'; this.look = null; this.trail = [];
      this.sub = null; this.pending = null; this.tdLive = null; this.idle = 0; this.warned = false;
      this.rounds = []; this.events = []; this.result = null; this.onEvent = null; this.onCue = null;
      this.recent = []; this.stale = false; this.boothSeen = {}; this.nextBooth = 25; this.lastLine = 0;
      this.house = new MMA.Crowd(this, crowd);
      this.openGame();
      this.startIntro();
    }

    /* ---------- log ---------- */
    text(tpl, a, vars = {}) {
      const d = a ? this.f[1 - a.idx] : null;
      const names = a ? { a: `{${a.idx}}`, d: `{${d.idx}}` } : {};
      const base = Object.assign({ ref: this.ref.short, fence: this.words.fence, cage: this.words.cage }, names);
      return MMA.fill(MMA.fill(tpl, Object.assign({}, vars)), base);
    }
    /* kinds: action, move, big, booth, ref, corner, plan, crowd, bell, info */
    say(kind, tpl, a, vars) {
      const e = { id: this.events.length, kind, side: a ? a.idx : null, text: this.text(tpl, a, vars), round: this.round, clock: this.phase === 'round' ? this.len - this.clock : null };
      this.events.push(e);
      this.lastLine = this.T;
      if (this.onEvent) this.onEvent(e);
      return e;
    }
    /* Tells the live view what just happened. For drawing only: it must never change the fight. */
    cue(type, a, x) { const q = Object.assign({ type, by: a.idx }, x); if (this.onCue) this.onCue(q); this.house.hear(q); }
    /* Picks a line, steering clear of wording used moments ago. */
    line(pool) {
      const fresh = pool.filter(x => !this.recent.includes(x));
      /* everything used lately: take the one heard longest ago */
      const hit = fresh.length ? this.rng.pick(fresh) : pool.reduce((x, y) => (this.recent.lastIndexOf(y) < this.recent.lastIndexOf(x) ? y : x));
      this.stale = !fresh.length;
      this.recent.push(hit);
      if (this.recent.length > 14) this.recent.shift();
      return hit;
    }
    after(delay, fn) {
      this.queue.push({ t: this.T + delay, fn });
      this.queue.sort((x, y) => x.t - y.t);
    }
    now(i) { return this.rounds[this.rounds.length - 1][i]; }
    total(i) {
      const t = blankRound();
      for (const r of this.rounds) for (const k in t) t[k] += r[i][k];
      return t;
    }

    /* ---------- time ---------- */
    advance(dt) {
      let guard = 0;
      while (dt > 1e-9 && this.phase !== 'done' && !this.held) {
        if (++guard > 400000) throw new Error('Fight clock is stuck');
        const live = this.phase === 'round' && !this.timeout;
        let step = dt;
        if (this.queue.length) step = Math.min(step, this.queue[0].t - this.T);
        if (live) {
          const left = this.len - this.clock;
          step = Math.min(step, this.beatAt - this.T, left);
          for (const mark of [60, 10]) if (left > mark + 1e-6) step = Math.min(step, left - mark);   // land exactly on clock calls
        }
        step = Math.max(0, step);
        this.T += step; dt -= step;
        if (live && step > 0) this.passive(step);
        while (this.queue.length && this.queue[0].t <= this.T + 1e-9) this.queue.shift().fn();
        if (this.phase !== 'round' || this.timeout) continue;
        if (this.clock >= this.len - 1e-6) this.endRound();
        else if (this.T >= this.beatAt - 1e-9) this.beat();
      }
    }
    /* The break waits for an answer to the corner. */
    get held() { return !!(this.ask && this.ask.hold); }
    /* Skipping leaves the decisions to the fighter. A break still stops for the corner once, and skipping that question answers it too. */
    skipPhase() {
      const key = this.phase + this.round;
      if (this.ask) this.answer('auto');
      this.auto = this.phase !== 'rest';
      while (this.phase + this.round === key && this.phase !== 'done' && !this.held) this.advance(1);
      this.auto = false;
    }
    skipToEnd() { if (this.ask) this.answer('auto'); this.auto = true; while (this.phase !== 'done') this.advance(30); this.auto = false; }

    passive(dt) {
      const before = this.len - this.clock;
      this.clock += dt;
      const left = this.len - this.clock;
      if (before > 10 + 1e-6 && left <= 10 + 1e-6 && this.len > 30) { this.say('bell', 'Ten-second clapper.'); this.house.late(); }
      if (before > 60 + 1e-6 && left <= 60 + 1e-6 && this.len >= 180) this.say('info', 'One minute left in the round.');
      const P = MMA.POS[this.pos.id];
      this.pos.since += dt;
      const ctrl = this.controller();
      if (ctrl != null) this.now(ctrl).ctrl += dt;
      this.owed += dt;
    }
    /* Stamina and recovery catch up here, only at beats and at the horn. Those moments are the
       same however fast the fight is played back, so a seed always gives the same fight. */
    settle() {
      const dt = this.owed, P = MMA.POS[this.pos.id], G = MMA.TUNE.gas;
      this.owed = 0;
      if (dt <= 0) return;
      this.notePlace(dt);
      for (const x of this.f) {
        const under = P.phase !== 'stand' && this.pos.top != null && x.idx !== this.pos.top && !P.neutral;
        const regen = G[P.phase] * (1 - x.dmg.body / 190) * x.wind() * x.lungs('breathing');
        const held = under ? ((P.phase === 'clinch' ? G.heldClinch : G.heldGround) + P.v * G.worse) * x.crawl() / x.lungs('grappling') : 0;   // carrying somebody is work, even lying still
        x.stamina = MMA.clamp(x.stamina + (regen - held) * dt, 3, x.cap);
        x.cap = Math.max(30, x.cap - .009 * dt * (1 + x.dmg.body / 70) / x.lungs('tank'));
        if (x.hurt > 0) x.hurt = Math.max(0, x.hurt - dt * (1 + x.s.iq.composure / 60 + x.s.chin.recovery / 32));
        x.peril = Math.max(0, x.peril - dt * .55);
        this.bodyClock(x, dt);
      }
    }
    controller() {
      const P = MMA.POS[this.pos.id];
      if (P.phase === 'stand') return null;
      if (!P.neutral) return this.pos.top;
      return P.phase === 'clinch' && this.pos.fence != null ? 1 - this.pos.fence : null;
    }

    /* ---------- one beat of fighting ---------- */
    beat() {
      this.settle();
      let d;
      const P = MMA.POS[this.pos.id];
      if (this.pending) { const p = this.pending; this.pending = null; d = p(); }
      else if (this.sub) d = this.subBeat();
      else if (P.phase === 'stand') d = this.standBeat();
      else d = this.gripBeat();
      if (this.phase !== 'round' || this.timeout) return;
      const dur = Math.max(.6, d || 2);
      this.beatAt = this.T + dur;
      this.officiate(dur);
      this.house.beat(dur);
      this.think();
      this.maybeBooth();
    }

    /* Moves the fight to a position. `top` is the index of the fighter with the advantage. */
    setPos(id, top, fence, by) {
      const same = this.pos.id === id && this.pos.top === top;
      this.look = null;
      if (id === 'stand') {
        this.pos = { id, top: null, fence: fence == null ? null : fence, since: 0 };
        this.range = 'kicking'; this.tdLive = null;
      } else {
        this.pos = { id, top, fence: fence == null ? null : fence, since: same ? this.pos.since : 0 };
        if (id !== 'c_single' && id !== 'c_hips') this.tdLive = null;
      }
      if (!same) {
        this.idle = 0; this.warned = false;
        this.trail.push({ id, top: id === 'stand' ? null : top, by: by == null ? top : by });
        if (this.trail.length > 6) this.trail.shift();
      }
    }

    /* ---------- phases ---------- */
    startIntro() {
      const [a, b] = this.f, R = this.rules;
      const total = R.rounds.length, mins = s => s % 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s / 60}`;
      const even = R.rounds.every(r => r === R.rounds[0]);
      const C = this.crowd, many = C && C.sold.toLocaleString('en-US');
      this.say('crowd', !C ? 'The house lights drop. The noise rolls down from the cheap seats.' : C.sold >= C.cap ? `${C.hall} is sold out. The house lights drop, and ${many} people get to their feet.` : C.sold < C.cap * .45 ? `The house lights drop in ${C.hall}. ${many} people are here, and a lot of empty seats.` : `The house lights drop in ${C.hall}. ${many} people make themselves heard.`);
      this.after(4, () => this.say('info', `Ladies and gentlemen, this bout is scheduled for ${total === 1 ? 'one round' : (ORD[total] || total) + ' rounds'}${even ? `, ${mins(R.rounds[0])} minutes ${total === 1 ? 'long' : 'each'}` : `: ${R.rounds.map(mins).join(', ').replace(/, ([^,]*)$/, ' and $1')} minutes`}${R.extra ? ', with one more if the judges have it even' : ''}. Your referee is ${this.ref.name}.`));
      this.after(10, () => { this.say('info', `In the blue corner, representing ${b.bg.name}: {a}!`.replace('{a}', '{1}'), null); this.house.enter(1); });
      this.after(15, () => { this.say('info', `And in the red corner, representing ${a.bg.name}: {0}!`, null); this.house.enter(0); });
      this.after(20, () => this.say('booth', this.matchupLine()));
      this.after(24, () => this.say('corner', this.planLine(a), a));
      this.after(30, () => this.say('corner', this.planLine(b), b));
      this.after(36, () => this.say('ref', '{ref} calls them in. “Protect yourselves at all times. Obey my commands. Touch gloves if you want to.”'));
      this.after(42, () => this.startRound());
    }
    startRound() {
      this.ask = null;
      this.phase = 'round'; this.round++;
      this.len = this.rules.rounds[this.round - 1]; this.clock = 0;
      this.rounds.push([blankRound(), blankRound()]);
      this.pos = { id: 'stand', top: null, fence: null, since: 0 }; this.trail = [];
      this.range = 'outside'; this.look = null; this.lastTry = [null, null]; this.sub = null; this.pending = null; this.tdLive = null; this.idle = 0; this.queue = [];
      this.f.forEach((x, i) => { x.peril = 0; this.makePlan(x, this.f[1 - i]); x.nextThink = this.T + this.rng.range(45, 90); });
      const last = this.round === this.rules.rounds.length;
      this.say('bell', `Round ${ORD[this.round] || this.round}. ${last && this.round > 1 && !this.rules.extra ? 'The last one. ' : ''}{ref}: “Fight!”`);
      this.house.bell();
      this.beatAt = this.T + this.rng.range(1.5, 4);
      this.nextBooth = this.T + this.rng.range(18, 32);
    }
    endRound() {
      this.settle();
      this.queue = []; this.beatAt = Infinity; this.pending = null; this.ask = null;
      const hurt = this.f.find(x => x.hurt > 38), sub = this.sub;
      this.say('bell', 'The horn sounds. End of the round.');
      if (sub && sub.tight > 55) this.say('big', '{d} is saved by the horn! ' + '{a} had {grip} locked in.', sub.a, { grip: sub.s.grip });
      else if (hurt) this.say('big', '{a} makes it to the horn, still on shaky legs.', hurt);
      this.sub = null;
      this.house.horn();
      this.scoreRound();
      if (this.round >= this.rules.rounds.length) {
        if (!this.rules.extra || this.leader() != null) return this.startDecision();
        this.rules = Object.assign({}, this.rules, { rounds: this.rules.rounds.concat(this.rules.extra), extra: 0 });
        this.say('big', 'The judges have it even! One more round will decide it.');
      }
      this.startRest();
    }
    startRest() {
      this.phase = 'rest';
      const rest = this.rules.rest;
      this.restEnds = this.T + rest;
      this.after(Math.min(3, rest * .1), () => this.say('booth', this.roundVerdict()));
      this.f.forEach((x, i) => {
        this.after(rest * (.2 + i * .22), () => { if (!this.cornerStops(x)) this.stoolTalk(x); });
        this.after(rest * (.3 + i * .22), () => { const c = this.conditionLine(x); if (c) this.say('info', c, x); });
      });
      this.after(rest * .68, () => this.doctorCheck());
      if (rest >= 20) this.after(rest - 8, () => this.say('bell', 'Seconds out.'));
      this.after(rest, () => {
        this.fadeLogs();
        const k = Math.min(1.25, Math.sqrt(rest / 60));
        for (const x of this.f) {
          const g = k * x.lungs('corner');
          x.stamina = Math.min(x.cap, x.stamina + (x.cap - x.stamina) * Math.min(1, MMA.TUNE.gas.stool * g) + 5 * g);
          x.hurt = Math.max(0, x.hurt * .15); x.dmg.head *= .95; x.dmg.body *= .93;
        }
        this.startRound();
      });
    }

    /* Ends the fight early. */
    finish(winner, method, detail) {
      if (this.result) return;
      this.cue('finish', winner, { method, detail });
      this.result = { winner: winner.idx, method, detail, round: this.round, time: this.clock, seed: this.seed };
      this.sub = null; this.pending = null; this.queue = []; this.beatAt = Infinity; this.timeout = false; this.ask = null;
      const clock = this.len - this.clock;
      this.phase = 'over';
      this.stopClock = clock;
      const r = this.rng, w = winner;
      this.after(3, () => { r.next(); this.say('crowd', this.house.line(this.house.hush ? 'hush' : 'finish', w.idx)); });
      this.after(7, () => { this.say('booth', this.finishLine(w, method)); this.house.react('clap', .75, w.idx); });
      this.after(12, () => this.say('info', `The official time is ${MMA.fmt(this.result.time)} of round ${ORD[this.round] || this.round}. Your winner by ${method === 'Submission' ? 'submission' : method}, ${detail}: {a}!`, w));
      this.after(14, () => { this.phase = 'done'; });
    }
  }

  MMA.fmt = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  MMA.Fight = Fight;
})(globalThis.MMA = globalThis.MMA || {});
