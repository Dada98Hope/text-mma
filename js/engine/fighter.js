/* A fighter during a fight: stats, condition and momentary state. */
(function (MMA) {
  const LEGGY = { 'strike.footwork': .34, 'strike.kicks': .28, 'strike.evade': .16, 'strike.power': .14, 'grapple.shot': .24, 'grapple.sprawl': .16, 'clinch.balance': .2 };

  const ARMS = /^(clinch\.(control|pummel|throws)|sub\.(chokes|arms|legs|finish)|grapple\.(shot|chain|drive|matReturn)|strike\.block)$/;      // anything that needs two good arms

  class Fighter {
    constructor(cfg, idx, rng) {
      this.idx = idx;
      this.name = cfg.name;
      this.short = cfg.name.trim().split(/\s+/).pop();
      this.forced = cfg.plan || null;                   // tools only: fixed plan ids, never changed
      this.given = MMA.fixGame(cfg.game);              // a plan made before the fight. It can change like any other
      this.bgKey = cfg.background;
      this.bg = MMA.BACKGROUNDS[cfg.background];
      this.s = MMA.deriveSubs(cfg.stats, cfg.background, cfg.subs);
      this.base = this.s; this.pow = this.gas = 1; this.drain = 0; if (cfg.body) this.build(cfg.body);
      this.form = rng.gauss(0, 4);                    // good night or bad night
      this.chinForm = rng.gauss(0, 5);                  // nobody takes a punch, or paces a camp, the same way twice
      this.cardioForm = rng.gauss(0, 5);
      this.tempo = this.bg.tempo * rng.range(.92, 1.08);
      this.cap = this.stamina = 100 - MMA.DRAIN.tank * this.drain;                                   // how full the tank can still get
      this.dmg = { head: 0, body: 0, legs: 0 };
      this.hurt = 0;                                    // 0-100, short-term daze
      this.peril = 0;                                   // unanswered damage the referee is counting
      this.carried = cfg.carry || [];                   // career mode: injuries brought into the fight
      this.bodyInit(rng);                               // cuts, swelling, bruises and injuries, see injuries.js
      this.reads = {};                                  // what this fighter has started to see coming
      this.kdTaken = 0;
      this.deduct = 0;
      this.cards = 0;
      this.misjudge = { strike: rng.gauss(), clinch: rng.gauss(), td: rng.gauss() };
    }
    /* Career mode: how big somebody is for the class, what the weight cut took out of them, and how hard the class hits. */
    build({ size = 0, drain = 0, pow = 1, gas = 1 }) {
      this.pow = pow; this.gas = gas; this.drain = drain; this.s = {};
      for (const k in this.base) { this.s[k] = Object.assign({}, this.base[k]); for (const x in MMA.SIZE[k]) this.s[k][x] = MMA.clamp(this.s[k][x] + MMA.SIZE[k][x] * size, 1, 104); }
    }
    /* Chin and cardio as multipliers, 1.0 at 75. Punch resistance rises about as fast as punching
       power does, so two weak fighters knock each other out no more often than two strong ones. */
    tough(k) { return Math.max(.4, 1 + (this.s.chin[k] + this.chinForm - 75) * (k === 'jaw' ? .0045 : .0073)) * (1 - MMA.DRAIN.chin * this.drain); }
    lungs(k) { return Math.max(.4, 1 + (this.s.cardio[k] + this.cardioForm - 75) * .007) * (1 - MMA.DRAIN.lungs * this.drain); }
    fatigue() { const from = MMA.TUNE.gas.fade; return this.stamina >= from ? 1 : Math.max(.3, 1 - (from - this.stamina) / from * .34 / Math.pow(this.lungs('late'), 2)); }
    /* Nobody works at full speed on an empty tank. */
    crawl() { return Math.min(1, .35 + .65 * this.stamina / MMA.TUNE.gas.crawl); }
    /* Power fades with the gas tank. */
    snap() { return Math.max(.4, 1 - .22 * (1 - this.stamina / 100) / this.lungs('late')); }
    /* Skill as it stands right now, after fatigue, damage and daze. */
    eff(path) {
      const dot = path.indexOf('.'), v0 = this.s[path.slice(0, dot)][path.slice(dot + 1)] + this.form;
      let v = v0 * this.fatigue();
      if (this.hurt > 0) v -= this.hurt * .36 * (1.35 - this.s.iq.composure / 340 - this.s.chin.heart / 340);
      if (LEGGY[path]) v -= (this.dmg.legs + 11 * this.harm('leg')) * LEGGY[path];
      if (path.startsWith('strike.')) v -= this.blindness() * 10;
      if (path === 'strike.block') v -= .08 * (this.bruise.arm.left + this.bruise.arm.right);
      if (this.harms.length && ARMS.test(path)) v -= 5 * (this.harm('arm', 'left') + this.harm('arm', 'right')) + 2 * (this.harm('hand', 'left') + this.harm('hand', 'right'));
      return Math.max(1, v);
    }
    mean(...paths) { return paths.reduce((s, p) => s + this.eff(p), 0) / paths.length; }
    level(cat) { const o = this.base[cat], k = Object.keys(o); return k.reduce((s, x) => s + o[x], 0) / k.length; }
    /* A hard shot leaves this much daze behind. */
    daze(x) { this.hurt = Math.max(this.hurt, Math.min(100, x / this.tough('recovery'))); }
    /* on: 'grappling' | 'striking' */
    spend(x, on = 'grappling') {
      const pace = (1.3 - .6 * this.s.iq.pace / 100) * (this.m && this.m.thrift || 1) * this.gas;
      this.stamina = Math.max(3, this.stamina - x * pace * this.crawl() / this.lungs(on));
      this.cap = Math.max(30, this.cap - x * .075 * pace / this.lungs('tank'));
    }
    /* 1.0 is a fresh, average chin. */
    chinNow() {
      return this.tough('jaw') * (1 - .42 * Math.min(100, this.dmg.head) / 100) * (.86 + .14 * this.stamina / 100)
        * (this.hurt > 25 ? .84 : 1) * Math.pow(.95, this.kdTaken);
    }
  }
  MMA.Fighter = Fighter;
})(globalThis.MMA = globalThis.MMA || {});
