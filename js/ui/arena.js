/*
 * The live view: the cage (or ring) from above, a dot for each fighter, and effects.
 * It only watches. The engine sends short cues (a strike, a takedown, a tap) through fight.onCue and
 * this file plays them back in order. Nothing here can change a fight.
 *
 * Units: one unit is about a foot. On the feet and apart, each fighter walks on their own (see walk). Tied up, on the
 * mat and between rounds, both dots hang off one shared center and one axis (red to blue).
 * A dot with a dark middle is on the mat. A notch shows where a standing fighter faces.
 */
(function (MMA) {
  const PI = Math.PI, TAU = PI * 2;
  const wrap = a => { a = (a + PI) % TAU; return (a < 0 ? a + TAU : a) - PI; };
  const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ease = (k, dt) => 1 - Math.exp(-k * dt);
  const toward = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], n = Math.hypot(x, y) || 1; return [x / n, y / n, n]; };
  const GAP = { outside: 6.6, kicking: 4.9, pocket: 3.3 }, OVERLAP = 1.15;             // tied up, the dots sit this many radii apart
  const WAIT = { strike: .26, pos: 0, rock: .25, down: .5, td: .3, stuffed: .35, rev: .2, sub: .3, free: .2, tap: .7, finish: .1, cut: 0 };
  const HIT = .42;                                                                   // how far into a strike it lands
  const cap = s => s.replace(/^./, c => c.toUpperCase()), hear = (name, opts) => { if (MMA.Sound) MMA.Sound.play(name, opts); };

  /* How each kind of strike travels: how much it curves, how thick it is, how long it takes, how big it hits. */
  function flight(id, type) {
    const kick = type === 'kick' || (type === 'spin' && /kick|side/i.test(id));
    if (type === 'knee') return { curve: .25, thick: 1.15, dur: .4, big: 1.2 };
    if (kick) return { curve: /teep|front|side|oblique|stomp|heel|upkick/i.test(id) ? .15 : type === 'spin' || /wheel|hook/i.test(id) ? 2.2 : 1.6, thick: 1.25, dur: .52, big: 1.25 };
    if (type === 'elbow') return { curve: .8, thick: 1, dur: .34, big: 1.05 };
    const wide = /hook|over|hammer|casting/i.test(id);
    return { curve: type === 'spin' ? 1.8 : wide ? 1.6 : /upper|shovel|gazelle/i.test(id) ? 1 : .12, thick: .9, dur: type === 'spin' ? .5 : /jab/i.test(id) ? .29 : /over|casting|gazelle|superman/i.test(id) ? .42 : wide ? .36 : .33, big: 1 };
  }
  /* The time from one strike to the next. Hands follow each other quickly, a kick has to wait for the hips, and a spin or a jump needs room. */
  const AIRBORNE = /^(superman|blitz|gazelle|flyingKnee|switchKnee|jumpFront|fenceKick)$/, SPIN = s => s.type === 'spin';
  function link(one, two) {
    const a = MMA.STRIKES[one.id], b = MMA.STRIKES[two.id], kick = s => s.type === 'kick' || s.type === 'knee';
    const t = SPIN(b) || AIRBORNE.test(two.id) ? .46 : kick(b) ? (kick(a) ? .5 : .33) : kick(a) ? .4 : b.type === 'elbow' ? .27 : one.from && one.from === two.from ? .27 : .2;
    return t + (SPIN(a) ? .12 : 0) + (one.q === 'hard' ? .04 : 0);
  }
  /* A fighter's condition at one moment. Everything not copied here is read from the fighter. */
  const frozen = x => Object.assign(Object.create(x), { hurt: x.hurt, stamina: x.stamina, bled: x.bled, poke: x.poke, dmg: { ...x.dmg }, swell: { ...x.swell }, leaks: { ...x.leaks }, told: { ...x.told },
    bruise: { ...x.bruise, ribs: { ...x.bruise.ribs }, arm: { ...x.bruise.arm }, thigh: { ...x.bruise.thigh }, calf: { ...x.bruise.calf } }, cuts: x.cuts.map(c => ({ ...c })), harms: x.harms.map(h => ({ ...h })) });
  /* How close a strike needs the other one to be, measured from edge to edge. */
  const REACH = s => (s.type === 'kick' ? 1.5 : s.type === 'spin' ? 1.2 : s.type === 'punch' ? .75 : .4);

  class Arena {
    constructor(canvas, fight) {
      this.cv = canvas; this.g = canvas.getContext('2d'); this.fight = fight;
      this.rng = new MMA.RNG(fight.seed ^ 0x5bd1e995);                     // its own dice: the fight's are never touched
      this.ring = fight.rules.venue !== 'cage'; this.A = this.ring ? 9.4 : 10.6;
      this.walls = Array.from({ length: this.ring ? 4 : 8 }, (_, i, n = this.ring ? 4 : 8) => [Math.cos(i * TAU / n), Math.sin(i * TAU / n)]);
      this.calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.queue = []; this.wait = 0; this.key = ''; this.s = null; this.fx = []; this.t = 0;
      this.c = [0, 0]; this.phi = this.phiT = 0; this.push = [0, 0]; this.drift = { turn: 0, go: [0, 0], t: 0 };
      this.lead = 0; this.leadFor = 0; this.round = { dir: 1, pace: 0, t: 0 }; this.rush = this.leave = this.cut = null;
      this.zoom = 1; this.shake = 0; this.flash = 0; this.slow = 0; this.caption = null; this.down = null; this.over = null;
      this.tied = 0; this.R = 1; this.k = 16; this.playing = true; this.speed = 1; this.dirty = true; this.still = 0;
      this.v = [0, 1].map(i => ({ i, a: i ? 8 : -8, l: 0, low: 0, P: [i ? 8 : -8, 0], face: i ? PI : 0, knock: [0, 0], spin: 0, act: null, lit: 0, pop: 0, size: 1, hand: 1, B: [i ? 8 : -8, 0], V: [0, 0], seen: null, gait: { on: false, t: 0 }, poke: null, pokeIn: 1 + i, lean: 0, twist: 0, dip: 0 }));
      this.blood = new MMA.Blood(this);
      this.held = this.lastBlow = this.onLand = null; this.shown = 0;
      fight.onCue = q => { this.sample(); if (q.type === 'strike' || q.type === 'td') this.freeze(q); this.queue.push(q); };
      this.sample(); this.snap();
      this.loop = this.loop.bind(this); this.alive = true;
      if (typeof requestAnimationFrame === 'function') { this.last = performance.now(); requestAnimationFrame(this.loop); }
    }
    stop() { this.alive = false; this.fight.onCue = null; }
    run(playing, speed) { if (playing !== this.playing || speed !== this.speed) this.dirty = true; this.playing = playing; this.speed = speed; }

    /* ---------- what to show ---------- */
    /*
     * The engine is done with a strike before it has flown across the cage. So whatever shows how hurt somebody is asks for the
     * condition here: it stays as it was until the strike lands, and moves on one strike at a time. Takedowns work the same way.
     */
    get behind() { return !!this.held; }
    condition(i) { return this.held ? this.held[i] : this.fight.f[i]; }
    freeze(q) {
      const now = this.fight.f.map(frozen);
      if (this.lastBlow && !this.lastBlow.landed) this.lastBlow.after = now;
      if (!this.held) this.held = now;
      q.no = this.blows = (this.blows || 0) + 1; this.lastBlow = q;
    }
    landed(q) { q.landed = true; if (q.no < this.shown) return; this.shown = q.no; this.held = q.after || null; q.after = null; if (this.onLand) this.onLand(); }
    /* Notes where the fight is now. Called before every cue and on every tick, so order is kept. */
    sample() {
      const F = this.fight, look = F.look && F.T < F.look.until ? F.look : null, p = F.pos;
      const s = { type: 'pos', phase: F.phase, round: F.round, id: p.id, top: p.top, fence: p.fence, range: F.range, pause: F.timeout, meet: F.phase === 'intro' && F.T >= 36 && F.T < 39.5, low: look && look.id === 'level' ? look.by : null, angle: look && look.id === 'angle' ? look.by : null };
      const key = JSON.stringify(s);
      if (key !== this.key) { this.key = key; this.queue.push(s); }
    }
    /* Straight to the current state, without playing what was skipped. */
    snap() {
      this.sample();
      for (const q of this.queue) this.apply(q, true);
      for (const q of [...this.queue, ...this.fx.map(f => f.q), this.thud && this.thud.q]) if (q) { q.landed = true; q.after = null; }
      this.held = null;
      this.blood.catchUp();
      this.queue = []; this.wait = 0; this.fx = []; this.shake = this.flash = this.slow = 0; this.caption = this.thud = this.tapping = null;
      if (this.over) this.over.t = 9;
      for (const v of this.v) { v.act = v.poke = v.seen = null; v.knock = [0, 0]; v.V = [0, 0]; v.spin = v.lit = v.pop = v.lean = v.twist = v.dip = 0; }
      this.push = [0, 0]; this.rush = this.leave = this.cut = null;
      /* skipped to the start of a round: settle them in their corners, and let them walk out from there */
      const s = this.s, opening = s.phase === 'round' && this.fight.clock <= 1;
      if (opening) this.s = Object.assign({}, s, { phase: 'rest' });
      this.settling = true; for (let n = 0; n < 90; n++) this.step(.1); this.settling = false; this.blood.last = [null, null];
      this.s = s;
      this.fx = []; this.dirty = true; this.still = 0;
      if (this.onLand) this.onLand();
    }
    apply(q, quiet) {
      if (q.type === 'crowd') { if (!quiet) { this.excited = Math.max(this.excited || 0, q.what === 'boo' || q.what === 'groan' ? 0 : q.power * .9); if (MMA.Sound) MMA.Sound.crowd(q.what, q.power, q.by); } return; }
      const v = this.v, a = q.by != null ? v[q.by] : null, d = a ? v[1 - q.by] : null, pan = this.c[0] / this.A;
      if (q.type === 'pos') {
        if (!quiet) this.move(q, pan);
        return this.place(q);
      }
      if (q.type === 'finish') {
        this.over = { by: q.by, method: q.method, out: q.method === 'KO' || (q.method === 'TKO' && !/stoppage/.test(q.detail)) || this.asleep, stool: this.s.phase === 'rest', t: 0, L: this.layout(), tied: this.close() };
        this.down = null;
        if (quiet) return;
        if (this.over.out && q.method !== 'Submission') { this.boom(d.P, 6.5, 'lamp', 34); this.crack(d.P, 4.5); this.jolt(.7, .6); d.lit = 1; d.pop = .5; this.slow = q.method === 'KO' ? .8 : .35; }
        this.say(q.method === 'KO' ? 'Knockout' : q.method, q.by, 2.6, true);
        return;
      }
      if (q.type === 'down') { this.down = { i: 1 - q.by, ko: q.how === 'ko' }; if (this.down.ko && this.grounded()) this.down = null; }
      if (q.type === 'tap') this.asleep = q.how === 'sleep';
      if (quiet || !a) return;
      if (q.type === 'cut') return this.blood.spray(a.P, toward(d.P, a.P), .5);
      if (q.type === 'blood') return this.blood.spray(a.P, toward(d.P, a.P), .12);
      if (/^(td|stuffed|rev|sub|free)$/.test(q.type)) this.heard = this.t;
      else if (q.type === 'reach') return hear('reach', { power: .5, pan });
      else if (q.type === 'squeeze') return hear(q.kind === 'joint' ? 'creak' : 'squeeze', { power: clamp(q.tight / 100, .1, 1), pan });
      else if (q.type === 'tussle') return hear(this.grounded() ? 'slide' : 'pummel', { power: .25, pan });
      const dir = toward(a.P, d.P), mine = q.by ? 'blue' : 'red', theirs = q.by ? 'red' : 'blue';
      if (q.type === 'strike') this.swing(a, d, q);
      else if (q.type === 'feint') { a.act = { t: 0, dur: .3, step: .75, turn: a.hand * -.25 }; if (q.bit) { d.V[0] += dir[0] * 4.5; d.V[1] += dir[1] * 4.5; d.dip = Math.max(d.dip, .5); } }
      else if (q.type === 'rock') { hear('crack', { power: .6, pan }); this.boom(d.P, 3.2, 'lamp', 14); this.jolt(.32, .12); this.kick(d, dir, .8); d.lit = 1; this.say('Rocked', q.by, 1); }
      else if (q.type === 'down') { if (this.down) hear('fall', { power: q.how === 'ko' ? .95 : .6, pan, wait: .3 }); this.boom(d.P, 5, 'lamp', 26); this.crack(d.P, 3); this.jolt(.55, .35); this.kick(d, dir, 1.2); d.lit = 1; d.pop = .45; this.slow = q.how === 'ko' ? 0 : .3; if (q.how !== 'ko') this.say('Knockdown', q.by, 1.6); }
      else if (q.type === 'td') { this.push = [dir[0] * 7, dir[1] * 7]; this.fx.push({ k: 'rush', a, x: a.P[0], y: a.P[1], t: 0, life: .5 }); if (this.thud) this.landed(this.thud.q); this.thud = { t: .28, slam: q.slam, by: q.by, q }; this.say(q.slam ? 'Slam' : 'Takedown', q.by, 1.4); }
      else if (q.type === 'stuffed') { hear('stuffed', { pan, wait: .1 }); a.act = { t: 0, dur: .5, step: 1.4 }; this.fx.push({ k: 'guard', a, d, t: -.2, life: .4 }); this.kick(d, dir, .35); }
      else if (q.type === 'rev') { hear('scuffle', { power: .9, pan }); this.boom(this.c, 3.4, mine, 0); a.pop = .25; this.say('Reversal', q.by, 1.2); }
      else if (q.type === 'sub') { hear(q.kind === 'joint' ? 'joint' : 'choke', { power: .7, pan }); this.boom(this.c, 3.8, mine, 0); a.pop = .2; this.say(cap(q.name), q.by, 1.5); }
      else if (q.type === 'free') { hear('slip', { power: .7, pan }); this.boom(this.c, 4.6, theirs, 0); d.pop = .25; this.say('Escape', 1 - q.by, 1.1); }
      else if (q.type === 'tap') { if (q.how !== 'tap') hear(q.how === 'snap' ? 'snap' : 'limp', { power: .8, pan }); this.tapping = { i: 1 - q.by, t: 0, how: q.how }; this.say({ tap: 'Tap', sleep: 'Out cold', snap: 'Injury' }[q.how], q.by, 1.2); }
    }
    /* What a change of position sounds like. A takedown or reversal has its own sound, and the position after it adds nothing. */
    move(q, pan) {
      const was = this.s, P = MMA.POS;
      if (!was || was.phase !== 'round' || q.phase !== 'round' || was.pause || q.pause) return;
      if (q.fence != null && was.fence == null) hear(this.ring ? 'ropes' : 'fence', { pan });
      if (q.id === was.id && q.top === was.top) return;
      const fresh = this.t - (this.heard == null ? -9 : this.heard) > 1, from = was.id[0], to = q.id[0];
      this.heard = null;
      if (!fresh) return;
      if (to === 'c') hear(from === 's' ? 'tie' : from === 'c' ? 'pummel' : 'rise', { power: .65, pan });
      else if (to === 's') hear(from === 'c' ? 'release' : 'rise', { power: .5, pan });
      else if (from !== 'g') { if (q.id !== 'g_standover') hear('fall', { power: .2, pan, wait: .1 }); }
      else {
        const gain = q.top === was.top ? P[q.id].v - P[was.id].v : P[q.id].v;
        hear('slide', { power: clamp(.45 + Math.abs(gain) * .08, 0, 1), pan });
        if (gain > 1 && P[q.id].v >= 5.5) hear('settle', { power: clamp(gain / 6, .3, 1), pan, wait: .22 });
      }
    }
    grounded() { return this.s.id[0] === 'g'; }
    /* Holding on to each other, standing or on the mat. */
    close() { const s = this.s; return this.over ? this.over.tied && this.over.t < 1.1 && this.over.method === 'Submission' : s.phase === 'round' && s.id !== 'stand' && !s.pause && !this.down; }

    place(q) {
      const was = this.s, live = q.phase === 'round';
      this.s = q;
      if (!was) return;
      if (live && was.phase !== 'round') { this.down = this.over = null; this.asleep = false; this.round.t = this.leadFor = 0; }
      if (q.angle != null && was.angle !== q.angle) this.cut = { i: q.angle, dir: this.rng.chance(.5) ? 1 : -1, until: this.t + .55 };
      /* whoever gets the better of it covers the ground: the other one is caught where they stand */
      if (live && !this.settling && was.phase === 'round' && was.id === 'stand' && q.id !== 'stand' && q.top != null && q.fence == null) { const a = this.v[q.top], [x, y, n] = toward(a.P, this.v[1 - q.top].P), m = clamp(n - 1.5, 0, 5) * 2; this.push = [x * m, y * m]; }
      if (q.phase === 'rest') this.down = null;
      if (q.id !== was.id) {
        this.down = null;
        /* a new position turns them around each other; a new fighter in control turns them further */
        if (q.id !== 'stand' && was.id !== 'stand') this.phiT += this.rng.range(.45, .9) * (this.rng.chance(.5) ? 1 : -1) * (q.top !== was.top ? 2 : 1);
      }
      if (q.fence == null) this.wall = null;
      else if (this.wall == null) this.wall = this.nearWall();
    }
    nearWall() {
      let best = 0, m = -1e9;
      this.walls.forEach((n, i) => { const x = n[0] * this.c[0] + n[1] * this.c[1] + this.rng.range(0, .01); if (x > m) { m = x; best = i; } });
      return best;
    }

    /* [along, across, on the mat] for red and blue, on the red-to-blue axis. */
    layout() {
      const s = this.s, pair = (gap, low = 0) => [[-gap / 2, 0, low], [gap / 2, 0, low]];
      if (this.over) return this.ending();
      if (s.phase === 'intro') return pair(s.meet ? 3.8 : this.A * 2 - 2.8);                // in for the instructions, then back
      if (s.phase === 'rest') return pair(this.A * 2 - 2.8);
      if (s.phase === 'decision' || s.phase === 'done') return pair(4.4);
      if (s.pause) return pair(6);
      if (this.down) { const L = pair(3.8); L[this.down.i][2] = 1; return L; }
      if (s.id === 'stand') return pair(GAP[s.range]);
      const L = pair(this.R * OVERLAP, this.grounded() ? 1 : 0);
      if (s.id === 'g_standover') L[s.top][2] = 0;
      return L;
    }
    ending() {
      const o = this.over, w = o.by, l = 1 - w, L = o.L.map(x => x.slice());
      if (o.stool) return L;
      if (o.out && (o.method !== 'Submission' || o.t > .4)) L[l][2] = 1;
      if (o.t < (o.method === 'Submission' ? 1.1 : .7)) return L;
      L[l][2] = 1; L[w][2] = 0;
      /* the winner backs away; with a wall right behind them, they walk off along it */
      if (!o.go) {
        const lp = this.at(this.v[l]), wp = this.at(this.v[w]), [x, y] = toward(lp, wp);
        const spots = [0, .7, -.7, 1.4, -1.4].map(a => { const p = [lp[0] + (x * Math.cos(a) - y * Math.sin(a)) * 4.8, lp[1] + (x * Math.sin(a) + y * Math.cos(a)) * 4.8]; this.inside(p, 1.4); return p; }), room = p => toward(lp, p)[2];
        o.go = spots.find(p => room(p) > 4) || spots.reduce((p, q) => (room(q) > room(p) ? q : p));
      }
      const x = o.go[0] - this.c[0], y = o.go[1] - this.c[1], cs = Math.cos(-this.phi), sn = Math.sin(-this.phi);
      L[w] = [x * cs - y * sn, x * sn + y * cs, 0];
      return L;
    }
    /* Bottom first. The one in control, or attacking a submission, is drawn on top. */
    order() {
      const under = this.over ? 1 - this.over.by : this.down ? this.down.i : this.fight.sub ? this.fight.sub.d.idx : this.s.top != null ? 1 - this.s.top : 0;
      return [under, 1 - under];
    }

    /* ---------- effects ---------- */
    say(text, by, life, last) { this.excited = last ? 3 : Math.max(this.excited || 0, .75); if (this.caption && this.caption.last && !last) return; this.caption = { text, by, t: 0, life, last }; }
    jolt(shake, flash) { if (this.calm) return; this.shake = Math.max(this.shake, shake); this.flash = Math.max(this.flash, flash); }
    /* A hit moves the body at once, and the feet have to catch up with it. */
    kick(v, dir, m) { v.knock[0] += dir[0] * m * .7; v.knock[1] += dir[1] * m * .7; v.V[0] += dir[0] * m * 3; v.V[1] += dir[1] * m * 3; }
    boom(p, r, col, sparks) {
      this.fx.push({ k: 'ring', x: p[0], y: p[1], r, col, t: 0, life: .35 + r * .08, w: .24 + r * .09 });
      if (r > 3) this.fx.push({ k: 'ring', x: p[0], y: p[1], r: r * .6, col, t: -.08, life: .35 + r * .06, w: .16 });
      this.sparks(p, r, col, sparks);
    }
    sparks(p, r, col, count, dir) {
      if (this.calm) return;
      for (let n = 0; n < count; n++) {
        const a = dir ? Math.atan2(dir[1], dir[0]) + this.rng.range(-1.1, 1.1) : this.rng.range(0, TAU), v = this.rng.range(3, 6 + r * 2.4);
        this.fx.push({ k: 'spark', x: p[0], y: p[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v, col, t: 0, life: this.rng.range(.3, .65) });
      }
    }
    dust(p, r) {
      this.fx.push({ k: 'ring', x: p[0], y: p[1], r, col: 'haze', t: 0, life: .7, w: .7 });
      if (!this.calm) for (let n = 0; n < 16; n++) { const a = n / 16 * TAU + this.rng.range(-.2, .2); this.fx.push({ k: 'puff', x: p[0] + Math.cos(a), y: p[1] + Math.sin(a), vx: Math.cos(a) * r * 1.2, vy: Math.sin(a) * r * 1.2, col: 'haze', t: 0, life: this.rng.range(.5, .85) }); }
    }
    /* Jagged lines in the canvas under a slam, a knockdown or a knockout. */
    crack(p, r) {
      const lines = Array.from({ length: 7 }, (_, n) => { const a = n / 7 * TAU + this.rng.range(-.3, .3), long = r * this.rng.range(.65, 1); return [.35, .65, 1].map((d, i) => { const b = a + (i ? this.rng.range(-.22, .22) : 0); return [Math.cos(b) * long * d, Math.sin(b) * long * d]; }); });
      this.fx.push({ k: 'crack', x: p[0], y: p[1], lines, t: 0, life: 1.1 });
    }
    /* A strike: a fist, foot, knee or elbow flies from one dot to the other, and lands when it gets there. */
    swing(a, d, q) {
      const s = MMA.STRIKES[q.id], f = flight(q.id, s.type), [, , n] = toward(a.P, d.P), near = this.close();
      a.hand = q.from ? (q.from === 'left' ? -1 : 1) : -a.hand;
      if (s.type === 'spin' && !this.grounded()) a.spin = TAU * a.hand;
      if (!near) { this.charge(q); if (s.tgt === 'body' && s.type === 'punch') a.dip = 1; }
      a.act = { t: 0, dur: f.dur, step: near ? .2 : clamp(n - this.R * 2 - REACH(s), .25, 1.5), turn: s.type === 'spin' ? 0 : -a.hand * (near ? .15 : s.type === 'kick' ? .7 : /jab/i.test(q.id) ? .25 : .5) };
      /* where on the dot it lands: straight on for the head, off to a side for the body and legs */
      const side = { head: .15, body: .75, legs: 1.2 }[s.tgt] || 0;
      this.fx.push({ k: 'limb', a, d, q, ...f, hand: a.hand, curve: Math.max(f.curve, near ? .8 : 0) * a.hand, side: side * a.hand, off: this.rng.chance(.5) ? 1 : -1, t: 0, hitAt: f.dur * HIT, life: f.dur * HIT + .2 });
    }
    /* The path of a strike right now: start, bend, end. */
    path(f) {
      const { a, d, q } = f, R = this.R, [x, y, n] = toward(a.P, d.P), h = f.hand * R * .6, from = [a.P[0] + x * R * .5 - y * h, a.P[1] + y * R * .5 + x * h];          // out of the shoulder or hip it starts from
      let to = f.at;
      if (!to) {
        if (q.how === 'miss' && !q.land) to = [d.P[0] + x * .5 - y * f.off * (R + .55), d.P[1] + y * .5 + x * f.off * (R + .55)];
        else {
          const back = Math.atan2(-y, -x) + f.side, over = n < R * 1.6, r = R * (q.land ? .72 : 1.2);          // overlapping dots: land on the part that shows
          to = over ? [d.P[0] + x * R * .4 + Math.cos(back + PI) * R * .25, d.P[1] + y * R * .4 + Math.sin(back + PI) * R * .25] : [d.P[0] + Math.cos(back) * r, d.P[1] + Math.sin(back) * r];
        }
      }
      return { from, to, bend: [(from[0] + to[0]) / 2 - y * f.curve, (from[1] + to[1]) / 2 + x * f.curve] };
    }
    land(f, p) {
      const { a, d, q } = f, dir = toward(a.P, d.P), mat = this.grounded();
      this.landed(q);
      if (MMA.Sound && !this.settling) MMA.Sound.strike(MMA.STRIKES[q.id], q, p[0] / this.A);
      if (!q.land) {
        if (q.how === 'miss') { this.kick(d, [-dir[1] * -f.off, dir[0] * -f.off], mat ? .12 : .45); return; }
        this.fx.push({ k: 'guard', a, d, t: 0, life: .34 }); this.sparks(p, .5, 'light', 4, [-dir[0], -dir[1]]); this.kick(d, dir, .16); return;
      }
      const m = clamp(q.shock / 15, .1, 1), open = MMA.STRIKES[q.id].tgt === 'head' ? this.condition(d.i).bleeding() : 0;
      if (open > .1) this.blood.spray(p, dir, Math.min(1, open) * m);
      const hard = q.q === 'hard', col = hard ? 'lamp' : 'light', r = (.9 + .85 * m + (hard ? .25 : 0)) * f.big;
      this.fx.push({ k: 'star', x: p[0], y: p[1], r, col, rot: this.rng.range(0, TAU), points: hard ? 11 : 8, t: 0, life: hard ? .42 : .28 });
      this.boom(p, r * 1.7, col, Math.round((5 + 12 * m) * f.big));
      this.sparks(p, r, col, hard ? 8 : 2, dir);
      d.lit = Math.max(d.lit, .55 + .45 * m); d.pop = Math.max(d.pop, .1 + .18 * m);
      this.kick(d, dir, (.22 + .7 * m) * (mat ? .4 : 1));
      if (hard) { this.jolt(.2 + .2 * m, 0); if (!this.calm) this.slow = Math.max(this.slow, .07); }
      else if (m > .35) this.jolt(.1, 0);
    }

    /* ---------- motion ---------- */
    loop(now) {
      if (!this.alive) return;
      const dt = Math.min(.05, (now - this.last) / 1000);
      this.last = now;
      const seen = this.resize();
      const busy = this.queue.reduce((n, q) => n + (WAIT[q.type] || 0), 0);
      if (busy > 4 || (!seen && this.queue.length > 8)) this.snap();                  // the page was in the background: catch up
      if (this.playing && this.still < 9) {
        const rate = Math.sqrt(this.speed) * (1 + busy * .5) * (this.slow > 0 ? .3 : 1);
        this.slow = Math.max(0, this.slow - dt);
        this.tick(dt * rate);
        this.still = this.fight.phase === 'done' && !this.queue.length ? this.still + dt : 0;
        this.dirty = true;
      }
      this.murmur(now);
      const theme = document.documentElement.dataset.theme;
      if (theme !== this.theme) { this.theme = theme; this.colors(); this.dirty = true; }
      if (this.dirty && seen) { this.dirty = false; this.draw(); }
      requestAnimationFrame(this.loop);
    }
    /* The crowd never stops while the fight runs. After it, people talk about it on the way out. */
    murmur(now) {
      if (now - (this.heardAt || 0) < 100 || !MMA.Sound) return;
      this.heardAt = now; const F = this.fight, H = F.house;
      MMA.Sound.bed(!this.playing && F.phase !== 'done' ? null : F.phase === 'done' ? (this.still > 7 ? null : H.rest * .6) : H.level);
    }
    tick(dt) {
      this.wait -= dt;
      while (this.wait <= 0 && this.queue.length) {
        const q = this.queue[0];
        if (this.stepIn(q)) break;
        this.queue.shift(); this.apply(q, false); this.wait = Math.max(0, this.wait) + this.pause(q);
      }
      this.step(dt);
    }
    /* Strikes of one combination run into each other. Everything else gets a moment of its own. */
    pause(q) {
      const next = this.queue[0];
      if (q.type !== 'strike') return WAIT[q.type] || 0;
      if (next && next.type === 'strike' && next.by === q.by) return this.close() ? this.rng.range(.2, .34) : link(q, next);
      /* what the strike did to them waits until it is there */
      return next && next.type !== 'pos' ? Math.max(.16, flight(q.id, MMA.STRIKES[q.id].type).dur * HIT + .02) : .3;
    }
    /* Too far away to throw: the feet go first. */
    stepIn(q) {
      if (q.type !== 'strike' || q.near || !this.loose()) return false;
      q.near = true;
      const far = toward(this.v[0].B, this.v[1].B)[2] - this.R * 2 - REACH(MMA.STRIKES[q.id]);
      if (far < .7) return false;
      this.charge(q); this.wait = clamp(far / 10, .08, 1); this.rush.until += this.wait;
      return true;
    }
    /* One of them goes forward behind strikes. The other one gives ground, or stands there and trades. */
    charge(q) {
      const r = this.rng, on = this.rush && this.rush.by === q.by && this.t < this.rush.until, next = this.queue.find(x => x.type === 'strike' && x !== q);
      if (!on) this.rush = { by: q.by, back: r.chance(.28) ? .2 : r.range(1, 3.6), side: r.range(-1.6, 1.6) };
      this.rush.gap = this.R * 2 + REACH(MMA.STRIKES[q.id]); this.rush.until = this.t + (next && next.by === q.by ? .62 : .34); this.leave = null;
    }
    /* On the feet, apart, and fighting. */
    loose() { const s = this.s; return s.phase === 'round' && !this.over && s.id === 'stand' && !this.down && !s.pause; }
    at(v) { const c = Math.cos(this.phi), s = Math.sin(this.phi); return [this.c[0] + v.a * c - v.l * s, this.c[1] + v.a * s + v.l * c]; }
    /* ---------- footwork ---------- */
    /*
     * Two people with their own feet. One presses and wants the middle, the other one circles away from them. Both watch the
     * distance, a moment late, and correct it in short steps: push off, plant, look, push off again. Now and then one of them
     * shows a step in that never comes. Behind strikes the feet really go, and afterwards they leave at an angle.
     */
    walk(dt) {
      const s = this.s, r = this.rng, F = this.fight, t = this.t, pinned = s.fence, edge = this.A - this.R - .15;
      if (this.rush && t >= this.rush.until) {
        const by = this.rush.by; this.rush = null;
        if (s.range !== 'pocket' && by !== pinned && this.condition(1 - by).hurt < 25) this.leave = { i: by, until: t + r.range(.3, .5), side: r.pick([-3.2, -2, 2, 3.2]), back: r.range(1.5, 4.5) };
      }
      if (this.leave && t >= this.leave.until) this.leave = null;
      if (this.cut && t >= this.cut.until) this.cut = null;
      if ((this.leadFor -= dt) <= 0) {
        const wish = x => ({ pocket: 1, kicking: .4, outside: 0 }[x.wants] || 0) + .6 * ((x.m.fence || 1) - 1) + .5 * ((x.m.tempo || 1) - 1) + (F.lastHit === x.idx ? .25 : 0) + r.gauss(0, .45);
        this.lead = wish(F.f[1]) > wish(F.f[0]) ? 1 : 0; this.leadFor = r.range(2.5, 7);
      }
      const hurt = [0, 1].findIndex(i => this.condition(i).hurt > 25), lead = pinned != null ? 1 - pinned : hurt >= 0 ? 1 - hurt : this.lead, back = this.v[1 - lead], E = this.rush, turn = this.round;
      /* which way the one on the outside goes, and how fast. Near the wall: toward the open side, and quickly */
      const wallAt = p => Math.max(...this.walls.map(n => p[0] * n[0] + p[1] * n[1])), [ux, uy] = toward(back.B, this.v[lead].B), tight = pinned == null && wallAt(back.B) > edge - 2.2;
      if ((turn.t -= dt) <= 0 || (tight && !turn.tight)) {
        const room = d => -wallAt([back.B[0] - uy * d * 3, back.B[1] + ux * d * 3]), open = Math.sign(room(1) - room(-1)) || 1;
        turn.dir = tight && Math.abs(room(1) - room(-1)) > .3 ? open : r.chance(.64) ? turn.dir : -turn.dir;
        turn.pace = tight ? r.range(2.4, 4) : r.chance(.22) ? r.range(0, .4) : r.range(.9, 3) * (hurt >= 0 ? 1.3 : 1); turn.t = tight ? r.range(.8, 1.6) : r.range(.7, 2.8);
      }
      turn.tight = tight;
      if (pinned != null) {
        const along = n => back.B[0] * n[0] + back.B[1] * n[1], best = this.walls.reduce((m, n, i) => (along(n) > along(this.walls[m]) ? i : m), 0);
        if (this.wall == null || along(this.walls[best]) > along(this.walls[this.wall]) + .35) this.wall = best;
      }
      for (const v of this.v) {
        const o = this.v[1 - v.i], f = F.f[v.i], press = v.i === lead;
        if (!v.seen) v.seen = o.B.slice();
        const late = ease(E ? 14 : 8, dt); v.seen[0] += (o.B[0] - v.seen[0]) * late; v.seen[1] += (o.B[1] - v.seen[1]) * late;
        const [x, y, n] = toward(v.B, v.seen), fit = (.72 + .28 * f.stamina / 100) * (1 - .3 * f.dmg.legs / 100) * (.85 + f.s.strike.footwork / 500);
        const off = n - GAP[s.range];
        let fwd, side, quick = false, wx = 0, wy = 0;
        if (E && E.by === v.i) { fwd = clamp((n - E.gap) * 9, -3, 10.5); side = E.side * .3; quick = true; }
        else if (E) { fwd = pinned === v.i ? 0 : -E.back; side = E.side; quick = E.back > 1; }
        else if (this.leave && this.leave.i === v.i) { fwd = -this.leave.back; side = this.leave.side; quick = true; }
        else {
          /* small errors are left alone; the one pressing closes the distance, the other one opens it */
          const err = Math.sign(off) * Math.max(0, Math.abs(off) - .3);
          fwd = clamp(err * 2.6, -5.5, 4.6) * ((err > 0) === press ? 1 : .3); quick = Math.abs(err) > 1.6;
          side = press ? -turn.dir * turn.pace * .45 : turn.dir * turn.pace;
          if (press) { const d = Math.hypot(...v.B); if (d > .5) { const m = Math.min(1.1, d * .2) / d; wx -= v.B[0] * m; wy -= v.B[1] * m; } }
          if ((v.pokeIn -= dt) <= 0) { v.pokeIn = r.range(.9, 3.4); v.poke = { t: 0, dur: r.range(.34, .6), m: r.range(1.4, 3.6) * (r.chance(.75) ? 1 : -1) }; }
        }
        if (this.cut && this.cut.i === v.i) { side += this.cut.dir * 4.5; quick = true; }
        if (v.poke) { if ((v.poke.t += dt) > v.poke.dur) v.poke = null; else if (!E) fwd += v.poke.m * Math.sin(TAU * v.poke.t / v.poke.dur); }
        wx += x * fwd - y * side; wy += y * fwd + x * side;
        if (pinned != null && !(E && E.by === pinned)) {                                 // one has the wall at their back, the other one stays in front of them
          const w = this.walls[this.wall], out = v.B[0] * w[0] + v.B[1] * w[1];
          if (v.i === pinned) { const m = clamp((edge - .2 - out) * 3.5, 0, 7), l = turn.dir * turn.pace * .6; wx = w[0] * m - w[1] * l; wy = w[1] * m + w[0] * l; quick = m > 2; }
          else { const g = E ? E.gap : GAP[s.range] + (v.poke ? -.4 : 0), tx = o.B[0] - w[0] * g - v.B[0], ty = o.B[1] - w[1] * g - v.B[1], far = Math.hypot(tx, ty) || 1, m = Math.min(far * 3, E ? 10 : 6.5) / far; wx = tx * m; wy = ty * m; quick = far > 1.5 || !!E; }
        }
        /* the feet: push off, plant */
        if ((v.gait.t -= dt) <= 0) { v.gait.on = !v.gait.on; v.gait.t = v.gait.on ? r.range(.16, .28) : r.range(.08, .28); }
        const go = (quick ? 1 : v.gait.on ? 1.5 : .3) * fit, k = ease(quick ? 15 : 10, dt);
        v.V[0] += (wx * go - v.V[0]) * k; v.V[1] += (wy * go - v.V[1]) * k;
      }
      for (const v of this.v) { v.B[0] += v.V[0] * dt; v.B[1] += v.V[1] * dt; this.inside(v.B, this.R + .15); this.inside(v.B, this.R + .15); }
      /* nobody walks through anybody */
      const [a, b] = this.v, [x, y, n] = toward(a.B, b.B), over = this.R * 2 + .15 - n;
      if (over > 0) { a.B[0] -= x * over / 2; a.B[1] -= y * over / 2; b.B[0] += x * over / 2; b.B[1] += y * over / 2; for (const v of this.v) this.inside(v.B, this.R + .15); }
      /* the pair follows its two halves, so tying up carries on from where they are */
      const g = toward(a.B, b.B);
      this.c = [(a.B[0] + b.B[0]) / 2, (a.B[1] + b.B[1]) / 2]; this.phi += wrap(Math.atan2(g[1], g[0]) - this.phi); this.phiT = this.phi;
      a.a = -g[2] / 2; b.a = g[2] / 2; a.l = b.l = 0;
    }
    step(dt) {
      this.t += dt;
      const s = this.s, r = this.rng, live = s.phase === 'round' && !this.over, free = this.loose();
      if (this.over) this.over.t += dt;
      const tied = this.close();
      this.tied += ((tied ? 1 : 0) - this.tied) * ease(5, dt);
      this.R = Math.max(1, 10 / this.k) * (1 + .3 * this.tied);                       // never too small to see on a phone
      const L = this.layout();

      if (free) this.walk(dt);
      /* tied up, nobody stands still: they turn, lean and drag each other about, and less so on the mat */
      const work = live && tied ? (this.grounded() ? .35 : 1) * (this.fight.sub ? .5 : 1) : 0, D = this.drift;
      if (work && (D.t -= dt) <= 0) { const a = r.range(0, TAU), m = r.chance(.3) ? .1 : r.range(.3, 1); D.t = r.range(.5, 1.9); D.turn = r.range(-.75, .75) * m; D.go = [Math.cos(a) * m * 1.5, Math.sin(a) * m * 1.5]; }
      /* the shared axis: square up to the wall, or go back to the corners */
      if (!live && !this.over) this.phiT = this.phi + wrap(-this.phi);
      else if (live && !free && s.fence != null && this.wall != null && !this.down) {
        const n = this.walls[this.wall], want = Math.atan2(n[1], n[0]) + (s.fence ? 0 : PI);
        this.phiT = this.phi + wrap(want + D.turn * work * .35 - this.phi);
      } else if (work) this.phiT += D.turn * work * dt;
      this.phi += (this.phiT - this.phi) * ease(3.2, dt);

      /* the shared center */
      let go = this.c, pace = 5;
      if (live && !free && s.fence != null && this.wall != null) { const n = this.walls[this.wall], side = n[0] * this.c[0] + n[1] * this.c[1]; go = [this.c[0] + n[0] * (this.A - side), this.c[1] + n[1] * (this.A - side)]; pace = 6; }
      else if (work) { go = [this.c[0] + D.go[0], this.c[1] + D.go[1]]; pace = Math.hypot(...D.go) * work; }
      else if (!live && !this.over) go = [0, 0];
      const [gx, gy, far] = toward(this.c, go), hop = Math.min(far, pace * dt), fade = Math.exp(-5 * dt);
      if (go !== this.c && far > .01) { this.c[0] += gx * hop; this.c[1] += gy * hop; }
      for (const n of [0, 1]) { this.c[n] += this.push[n] * dt; this.push[n] *= fade; }

      const e = ease(tied || this.down ? 6.5 : 4, dt), sub = live ? this.fight.sub : null;
      for (const v of this.v) {
        const [a, l, low] = L[v.i], walk = 8 * dt, back = Math.exp(-6 * dt);
        if (!free) { v.a += clamp((a - v.a) * e, -walk, walk); v.l += clamp((l - v.l) * e, -walk, walk); v.V[0] *= back; v.V[1] *= back; v.seen = null; }
        v.low += (low - v.low) * ease(7, dt);
        v.knock[0] *= back; v.knock[1] *= back; v.spin *= Math.exp(-7 * dt); v.lit *= Math.exp(-6 * dt); v.pop *= Math.exp(-8 * dt);
        /* ducking for a shot, or being squeezed */
        v.dip *= Math.exp(-5 * dt);
        const want = free && s.low === v.i ? .8 : free && v.dip > .1 ? 1 - .2 * v.dip : sub && sub.d.idx === v.i && !this.calm ? 1 - .16 * clamp(sub.tight / 100, 0, 1) * (.6 + .4 * Math.sin(this.t * 7)) : 1;
        v.size += (want - v.size) * ease(9, dt);
        if (v.act && (v.act.t += dt) > v.act.dur) v.act = null;
        /* the weight goes into a strike and comes back, without a jump when the next one starts early */
        const act = v.act, into = act ? Math.sin(PI * clamp(act.t / act.dur, 0, 1)) : 0, k = ease(act ? 24 : 12, dt);
        v.lean += ((act ? act.step * into : 0) - v.lean) * k; v.twist += ((act ? (act.turn || 0) * into : 0) - v.twist) * k;
      }
      this.locate();
      if (!free) for (const v of this.v) v.B = this.at(v);
      if (!this.settling) this.blood.step(dt);

      if (this.thud && (this.thud.t -= dt) <= 0) { const d = this.v[1 - this.thud.by], slam = this.thud.slam; if (!this.settling) hear('fall', { power: slam ? 1 : .45, pan: d.P[0] / this.A }); this.dust(d.P, slam ? 5 : 3.8); if (slam) this.crack(d.P, 3.4); d.pop = slam ? .4 : .22; d.lit = slam ? .8 : .3; this.jolt(slam ? .55 : .28, slam ? .15 : 0); const q = this.thud.q; this.thud = null; this.landed(q); }
      if (this.tapping) { const t = this.tapping, was = Math.floor(t.t / .22), p = this.v[t.i].P; t.t += dt; if (t.how === 'tap' && Math.floor(t.t / .22) > was && t.t < 1) { hear('tap', { pan: p[0] / this.A }); this.fx.push({ k: 'ring', x: p[0], y: p[1], r: this.R * 2.2, col: 'light', t: 0, life: .35, w: .3 }); this.v[t.i].pop = .16; } if (t.t > 1.2) this.tapping = null; }
      for (const f of [...this.fx]) {
        f.t += dt;
        if (f.vx != null) { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= Math.exp(-4 * dt); f.vy *= Math.exp(-4 * dt); }
        if (f.k === 'limb' && !f.at && f.t >= f.hitAt) { f.at = this.path(f).to; this.land(f, f.at); }
      }
      this.fx = this.fx.filter(f => f.t < f.life);
      this.excited = Math.max(0, (this.excited || 0) - dt * .3);
      this.shake *= Math.exp(-7 * dt); this.flash *= Math.exp(-6 * dt);
      if (this.caption && (this.caption.t += dt) > this.caption.life) this.caption = null;
      this.zoom += ((this.over && s.phase !== 'done' ? 1.12 : 1) - this.zoom) * ease(2.2, dt);
    }
    /* Where each dot is: its place in the pair, plus stepping in, being knocked back and swaying when hurt. */
    locate() {
      const gap = this.R + .15, base = this.v.map(v => this.at(v));
      if (!this.over) for (let pass = 0; pass < 2; pass++) for (const n of this.walls) {
        const o = Math.max(...base.map(p => p[0] * n[0] + p[1] * n[1])) - (this.A - gap);
        if (o > 0) for (const p of [this.c, ...base]) { p[0] -= n[0] * o; p[1] -= n[1] * o; }
      }
      const dir = toward(base[0], base[1]);
      for (const v of this.v) {
        const f = v.i ? -1 : 1, hurt = !this.over && this.condition(v.i).hurt > 25 ? .16 : 0, step = v.lean * f;
        const bob = v.low < .5 && !this.calm ? .06 : 0, sway = this.calm ? 0 : hurt * Math.sin(this.t * 6);
        v.P = [base[v.i][0] + v.knock[0] + dir[0] * step - dir[1] * sway + Math.sin(this.t * 3.1 + v.i * 2) * bob, base[v.i][1] + v.knock[1] + dir[1] * step + dir[0] * sway + Math.cos(this.t * 2.7 + v.i) * bob];
        this.inside(v.P, gap); this.inside(v.P, gap);
        v.face = Math.atan2(dir[1] * f, dir[0] * f) + v.spin + v.twist;
      }
    }
    inside(p, gap) { for (const n of this.walls) { const o = p[0] * n[0] + p[1] * n[1] - (this.A - gap); if (o > 0) { p[0] -= n[0] * o; p[1] -= n[1] * o; } } }

    /* ---------- drawing ---------- */
    colors() {
      const c = getComputedStyle(document.documentElement), get = n => c.getPropertyValue(n).trim(), dark = this.theme === 'dark';
      this.col = { floor: get('--mat'), line: get('--mat-line'), lit: get('--mat-lit'), apron: get('--apron'), red: get('--red'), blue: get('--blue'), redLit: get('--red-lit'), blueLit: get('--blue-lit'), lamp: dark ? '#ffc83d' : '#f0a000', rail: get('--post'), light: dark ? '#ffffff' : '#2a2f33', haze: get('--post') };
      this.kit = dark
        ? [{ main: '#f0695c', deep: '#8c2820', pale: '#ffd3cd' }, { main: '#6aa2f7', deep: '#24498a', pale: '#cfe0ff' }]
        : [{ main: '#c23a31', deep: '#6f1510', pale: '#ff9a8f' }, { main: '#2f69c4', deep: '#12356f', pale: '#8db8ff' }];
      this.edge = dark ? '#101315' : '#f4f6f3';
      this.font = get('--display');
    }
    resize() {
      const w = this.cv.clientWidth, h = this.cv.clientHeight, d = Math.min(3, window.devicePixelRatio || 1);
      if (!w || !h) return false;
      if (w !== this.w || h !== this.h || d !== this.d) { this.w = w; this.h = h; this.d = d; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); this.dirty = true; }
      return true;
    }
    draw() {
      const g = this.g, { w, h, d, A } = this, base = Math.min(w, h) / (2 * A + 1.9), z = this.zoom, jx = this.shake * Math.sin(this.t * 71), jy = this.shake * Math.cos(this.t * 57);
      /* zoom in on the fight without moving it */
      this.k = base; const k = base * z; this.oy = h / 2 + this.c[1] * base * (1 - z) + jy * base;
      const ox = w / 2 + this.c[0] * base * (1 - z) + jx * base;
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
      g.setTransform(d * k, 0, 0, d * k, ox * d, this.oy * d);
      g.lineCap = g.lineJoin = 'round';
      this.crowd(g, w / 2 / base + 1, h / 2 / base + 1);
      this.floor(g);
      const under = f => f.k === 'puff' || f.k === 'crack' || f.k === 'rush' || f.col === 'haze';
      for (const f of this.fx) if (under(f)) this.effect(g, f);
      this.hold(g);
      for (const i of this.order()) this.dot(g, this.v[i]);
      for (const f of this.fx) if (!under(f) && f.k !== 'limb') this.effect(g, f);
      for (const f of this.fx) if (f.k === 'limb') this.effect(g, f);
      g.setTransform(d, 0, 0, d, 0, 0);
      if (this.flash > .02) { g.globalAlpha = Math.min(.45, this.flash); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
      this.words(g);
    }
    outline(g, r) {
      g.beginPath();
      if (this.ring) g.rect(-r, -r, 2 * r, 2 * r);
      else { const R = r / Math.cos(PI / 8); for (let i = 0; i < 8; i++) g.lineTo(R * Math.cos(PI / 8 + i * PI / 4), R * Math.sin(PI / 8 + i * PI / 4)); g.closePath(); }
    }
    /* Seats in the dark around the cage. Empty seats stay dark, a loud crowd bounces, and phones and cameras go off when something big happens. */
    crowd(g, x, y) {
      if (!this.seats) { const r = new MMA.RNG(7); this.seats = Array.from({ length: 900 }, () => [r.range(-1, 1), r.range(-1, 1), r.range(.07, .17), r.range(0, 1), r.range(0, 1)]); }
      const lit = this.calm ? 0 : Math.min(1, this.excited || 0), H = this.fight.house, taken = .12 + .88 * H.fill * (.3 + .7 * H.size), jump = this.calm || !this.playing ? 0 : .22 * clamp((H.level - .45) / .5, 0, 1);
      g.fillStyle = this.col.line;
      for (const [a, b, r, n, here] of this.seats) {
        if (here > taken) continue;
        const px = a * Math.max(x, 13), py = b * Math.max(y, 13) - (jump ? jump * Math.abs(Math.sin(this.t * 7 + n * 40)) : 0);
        if (Math.abs(px) > x || Math.abs(py) > y || Math.max(...this.walls.map(w => px * w[0] + py * w[1])) < this.A + 1.1) continue;
        const flash = lit > .05 && Math.sin(this.t * 9 + n * 60) > 1.35 - lit;
        g.globalAlpha = flash ? .95 : .4 + n * .5; if (flash) g.fillStyle = '#fff';
        g.beginPath(); g.arc(px, py, flash ? r * 1.7 : r, 0, TAU); g.fill();
        if (flash) g.fillStyle = this.col.line;
      }
      g.globalAlpha = 1;
    }
    floor(g) {
      const { col, A } = this;
      /* the platform, then a canvas lit from above */
      this.outline(g, A + .75); g.fillStyle = col.apron; g.fill();
      const light = g.createRadialGradient(0, 0, A * .1, 0, 0, A * 1.1);
      if (light) { light.addColorStop(0, col.lit); light.addColorStop(1, col.floor); }
      this.outline(g, A); g.fillStyle = light || col.floor; g.fill();
      g.strokeStyle = col.line; g.lineWidth = .05;
      this.outline(g, A * .8); g.stroke(); g.lineWidth = .1; this.outline(g, A * .3); g.stroke();
      for (const [i, x] of [[0, -1], [1, 1]]) { g.strokeStyle = i ? col.blue : col.red; g.lineWidth = .3; g.beginPath(); g.moveTo(x * (A - .9), -2.2); g.lineTo(x * (A - .9), 2.2); g.stroke(); }
      this.blood.draw(g);
      g.strokeStyle = col.rail; g.lineWidth = .26; this.outline(g, A); g.stroke();
      const n = this.ring ? 4 : 8, R = A / Math.cos(PI / n);
      for (let i = 0; i < n; i++) { const a = PI / n + i * TAU / n, x = R * Math.cos(a), y = R * Math.sin(a); g.fillStyle = this.ring ? (x < 0 && y > 0 ? col.redLit : x > 0 && y < 0 ? col.blueLit : col.rail) : col.rail; g.beginPath(); g.arc(x, y, .42, 0, TAU); g.fill(); }
    }
    /* A submission: a ring that fills as it tightens, with the squeeze closing in. */
    hold(g) {
      const u = this.fight.sub;
      if (!u || this.over) return;
      const t = clamp(u.tight / 100, 0, 1), c = u.a.idx ? this.col.blue : this.col.red, [x, y] = this.c, R = 4;
      g.strokeStyle = this.col.line; g.lineWidth = .24; g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke();
      g.strokeStyle = c; g.lineWidth = .44; g.beginPath(); g.arc(x, y, R, -PI / 2, -PI / 2 + TAU * t); g.stroke();
      if (this.calm) return;
      g.lineWidth = .14;
      for (const o of [0, .5]) { const p = (this.t * (.5 + t) + o) % 1; g.globalAlpha = p * (.25 + .6 * t); g.beginPath(); g.arc(x, y, mix(R, 1.4, p), 0, TAU); g.stroke(); }
      g.globalAlpha = 1;
    }
    disc(g, x, y, r, color) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = color; g.fill(); }
    dot(g, v) {
      const c = this.kit[v.i], [x, y] = v.P, R = this.R * v.size * (1 + (this.calm ? 0 : v.pop)), stand = 1 - v.low;
      if (stand > .3) { g.globalAlpha = .25 * stand; this.disc(g, x + .12, y + .2, R * 1.1, '#000'); g.globalAlpha = 1; }
      if (stand > .5 && this.tied < .3) {
        const at = (a, r) => [x + Math.cos(v.face + a) * r, y + Math.sin(v.face + a) * r];
        g.fillStyle = c.main; g.beginPath(); g.moveTo(...at(0, R * 1.5)); g.lineTo(...at(.7, R)); g.lineTo(...at(-.7, R)); g.closePath(); g.fill();
      }
      this.disc(g, x, y, R + .08, this.edge); this.disc(g, x, y, R, c.main);
      if (v.low > .05) { g.globalAlpha = Math.min(1, v.low); this.disc(g, x, y, R * .68, c.deep); g.globalAlpha = 1; }
      if (v.lit > .03) { g.globalAlpha = Math.min(.9, v.lit); this.disc(g, x, y, R, '#fff'); g.globalAlpha = 1; }          // lights up when hit
      const hurt = !this.over && this.condition(v.i).hurt > 25;
      if (hurt) {                                                                    // seeing stars
        g.strokeStyle = this.col.lamp; g.lineWidth = .14; g.globalAlpha = .5; g.beginPath(); g.arc(x, y, R + .45, 0, TAU); g.stroke(); g.globalAlpha = 1;
        for (let n = 0; n < 3; n++) { const a = n * TAU / 3 + (this.calm ? 0 : this.t * 3.4); this.star(g, x + Math.cos(a) * (R + .45), y + Math.sin(a) * (R + .45), .42, 5, a, this.col.lamp); }
      }
      const won = this.over ? this.over.by === v.i && this.over.t > 1.6 : this.s.phase === 'done' && this.fight.result && this.fight.result.winner === v.i;
      if (won) { g.strokeStyle = c.main; g.lineWidth = .16; g.globalAlpha = .7; g.beginPath(); g.arc(x, y, R + .8 + (this.calm ? 0 : Math.sin(this.t * 3) * .2), 0, TAU); g.stroke(); g.globalAlpha = 1; }
    }
    star(g, x, y, r, points, rot, color) {
      g.beginPath();
      for (let n = 0; n < points * 2; n++) { const a = rot + n * PI / points, d = n % 2 ? r * .48 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
      g.closePath(); g.strokeStyle = '#101315'; g.lineWidth = .1; g.stroke(); g.fillStyle = color; g.fill();
    }
    effect(g, f) {
      if (f.t < 0) return;
      const p = f.t / f.life, q = 1 - p;
      if (f.k === 'limb') return this.limb(g, f);
      g.strokeStyle = g.fillStyle = this.col[f.col] || this.col.light; g.globalAlpha = q;
      g.beginPath();
      if (f.k === 'ring') { g.lineWidth = f.w * q + .03; g.arc(f.x, f.y, mix(.3, f.r, 1 - q * q), 0, TAU); g.stroke(); }
      else if (f.k === 'star') { const r = f.r * (1 - Math.pow(1 - Math.min(1, p * 2.6), 3)); g.globalAlpha = Math.min(1, q * 2.2); this.star(g, f.x, f.y, r, f.points, f.rot, f.col === 'lamp' ? this.col.lamp : '#fff'); if (f.col === 'lamp') this.disc(g, f.x, f.y, r * .34, '#fff'); }
      else if (f.k === 'guard') { const [x, y] = toward(f.d.P, f.a.P), a = Math.atan2(y, x), r = this.R + .35 + p * .3; g.globalAlpha = Math.min(1, q * 1.8); g.lineWidth = .6 * q + .12; g.arc(f.d.P[0], f.d.P[1], r, a - .95, a + .95); g.stroke(); }
      else if (f.k === 'crack') { g.globalAlpha = q * .8; g.strokeStyle = this.col.haze; g.lineWidth = .14; const grow = Math.min(1, p * 6); for (const line of f.lines) { g.beginPath(); g.moveTo(f.x, f.y); for (const [x, y] of line) g.lineTo(f.x + x * grow, f.y + y * grow); g.stroke(); } }
      else if (f.k === 'rush') { g.globalAlpha = q * .55; g.strokeStyle = this.kit[f.a.i].main; g.lineWidth = this.R * 1.5; g.moveTo(f.x, f.y); g.lineTo(f.a.P[0], f.a.P[1]); g.stroke(); }
      else if (f.k === 'puff') { g.globalAlpha = q * .6; g.arc(f.x, f.y, .4 + p * .9, 0, TAU); g.fill(); }
      else { g.lineWidth = .22; g.moveTo(f.x, f.y); g.lineTo(f.x - f.vx * .08, f.y - f.vy * .08); g.stroke(); }
      g.globalAlpha = 1;
    }
    /* A fist or foot with a streak behind it. It fades quickly once it has landed. */
    limb(g, f) {
      const { from, bend, to } = this.path(f), c = this.kit[f.a.i], fly = clamp(f.t / f.hitAt, 0, 1), after = clamp((f.t - f.hitAt) / (f.life - f.hitAt), 0, 1);
      const head = fly * fly * (3 - 2 * fly), tail = Math.max(0, mix(head - .75, 1, after)), size = .52 * f.thick * this.R, fade = 1 - after * after;
      const on = u => { const v = 1 - u; return [v * v * from[0] + 2 * v * u * bend[0] + u * u * to[0], v * v * from[1] + 2 * v * u * bend[1] + u * u * to[1]]; };
      for (const [extra, color, alpha] of [[.18, this.edge, .7], [0, c.main, 1], [-.5, c.pale, .9]]) {
        g.strokeStyle = color; g.globalAlpha = alpha * fade * (f.q.land || f.q.how !== 'miss' ? 1 : .6);
        for (let n = 0; n < 9; n++) { const a = on(mix(tail, head, n / 9)), b = on(mix(tail, head, (n + 1) / 9)); g.lineWidth = Math.max(.05, size * 1.7 * (n + 1) / 9 * (extra < 0 ? -extra : 1) + Math.max(0, extra)); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
      }
      const [x, y] = on(head);
      g.globalAlpha = fade; this.disc(g, x, y, size + .1, '#101315'); this.disc(g, x, y, size, c.pale); g.globalAlpha = 1;
    }
    words(g) {
      const c = this.caption;
      if (!c) return;
      const pop = this.calm ? 1 : 1 + .5 * Math.max(0, 1 - c.t / .14), size = clamp(Math.min(this.w, this.h) * (c.last ? .15 : .115), 20, 54), low = this.oy + this.c[1] * this.k < this.h / 2;
      g.save(); g.globalAlpha = clamp((c.life - c.t) / .3, 0, 1); g.translate(this.w / 2, this.h * (low ? .83 : .17)); g.scale(pop, pop);
      g.font = `800 ${size}px ${this.font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      const wide = g.measureText(c.text).width; if (wide > this.w - 20) g.scale((this.w - 20) / wide, (this.w - 20) / wide);
      g.lineWidth = 7; g.strokeStyle = this.col.floor; g.strokeText(c.text, 0, 0); g.fillStyle = c.by ? this.col.blue : this.col.red; g.fillText(c.text, 0, 0); g.restore();
    }
  }
  MMA.Arena = Arena;
})(globalThis.MMA = globalThis.MMA || {});
