/*
 * What damage does to a body: swollen eyes, bruises, cuts that bleed, and hurt hands, arms, legs, ribs and noses.
 *
 * dmg.head, dmg.body and dmg.legs (fighter.js, striking.js) still decide knockouts and tired legs.
 * This file decides where on the body it shows and what it takes away. Left and right are always the
 * fighter's own. A left hand lands on the other fighter's right side, because they face each other.
 */
(function (MMA) {
  const clamp = MMA.clamp, T = MMA.TUNE.injury, other = side => (side === 'left' ? 'right' : 'left'), cap = s => s.replace(/^./, c => c.toUpperCase());
  const LEAD = new Set(['jab', 'bodyJab', 'leadHook', 'bodyHook', 'shovel', 'gazelle', 'switchKick', 'switchHigh', 'insideLeg', 'hookKick', 'sideKick', 'thighTeep', 'oblique', 'axeKick', 'frontKickHead']);
  const REAR = new Set(['cross', 'rearHook', 'overhand', 'uppercut', 'casting', 'superman', 'blitz', 'bodyCross', 'headKick', 'bodyKick', 'lowKick', 'calfKick', 'questionKick', 'wheelKick', 'spinBackKick', 'spinSide', 'heldPunch']);
  const LIVER = new Set(['bodyHook', 'shovel', 'switchKick']);                          // always dug in on the right side, where the liver is
  const STRAIGHT = /^jab|cross|overhand|uppercut|shortUpper|superman|blitz|teep|frontKick|kneeHead|stepKnee|^gPunch|^gPower|^gHammer|^gStack|soccer|stomp$|upkick/i;     // right on the nose
  const MIDDLE = /teep|frontKick|jumpFront|uppercut|shortUpper|upElbow|kneeHead|bodyJab|bodyCross|stepKnee/i;

  /* ---------- how a fighter is holding up ---------- */
  Object.assign(MMA.Fighter.prototype, {
    bodyInit(rng) {
      this.lead = rng.chance(.2) ? 'right' : 'left';                                    // southpaws stand with the right side forward
      this.swell = { left: 0, right: 0 }; this.rising = { left: 0, right: 0 };           // swelling keeps coming up after the punch
      this.bruise = { jaw: 0, belly: 0, ribs: { left: 0, right: 0 }, arm: { left: 0, right: 0 }, thigh: { left: 0, right: 0 }, calf: { left: 0, right: 0 } };
      this.cuts = [];                                                                   // { spot, side, where, eye, sev 1-3, flow 0-1 }
      this.harms = [];                                                                  // { kind, side, part, sev 1-3 }
      for (const h of this.carried) this.harms.push(Object.assign({}, h));
      this.poke = null; this.bled = 0;
      this.leaks = { nose: 0, mouth: 0 }; this.drips = 0;                                // a bloody nose or mouth, 0-1, and how much of the blood was only for show
      this.told = {}; this.cutman = rng.range(.5, .95);
    },
    harm(kind, side) { return this.harms.reduce((m, h) => (h.kind === kind && (!side || h.side === side) ? Math.max(m, h.sev) : m), 0); },
    /* How much one eye is missing, 0 to 1. */
    blind(side) {
      const blood = this.cuts.reduce((s, c) => s + (c.eye && c.side === side ? c.flow * (.12 + .13 * c.sev) : c.spot === 'forehead' ? c.flow * .05 * c.sev : 0), 0);
      const poke = this.poke && this.poke.side === side ? Math.min(.8, this.poke.secs / 70) : 0;
      return clamp(Math.max(0, (this.swell[side] - 30) / 58) + blood + poke, 0, 1);
    },
    blindness() { return this.blind('left') + this.blind('right'); },
    bleeding() { return this.cuts.reduce((s, c) => s + c.flow * c.sev / 3, 0) + this.harms.reduce((s, h) => s + (h.flow || 0), 0); },
    /* Blood that looks worse than it is: noses, mouths, and foreheads, which pour. */
    dripping() { return this.leaks.nose * .28 + this.leaks.mouth * .16 + this.cuts.reduce((s, c) => s + (c.spot === 'forehead' ? 1 : c.eye ? .3 : 0) * c.flow * c.sev / 3, 0); },
    /* What is left of a fist, elbow, knee or foot. */
    limb(s, side) {
      if (!side) return 1;
      if (s.type === 'kick' || s.type === 'knee' || (s.type === 'spin' && /kick|side/i.test(s.id || s.s))) return (1 - .17 * this.harm('leg', side)) * (1 - .18 * (this.bruise.thigh[side] + this.bruise.calf[side]) / 200);
      return (1 - .13 * this.harm('arm', side)) * (s.type === 'elbow' ? 1 : 1 - .15 * this.harm('hand', side));
    },
    /* Breathing through a broken nose, or around a cracked rib. */
    wind() { return 1 - .06 * this.harm('nose') - .07 * this.harm('ribs'); }
  });

  /* Which of the attacker's sides throws a strike when it is always the same one. */
  const thrower = (a, id) => (LIVER.has(id) ? 'left' : LEAD.has(id) ? a.lead : REAR.has(id) ? other(a.lead) : null);

  Object.assign(MMA.Fight.prototype, {
    /* How much a smart fighter wants to throw this one: away from a bad hand, toward a bad eye, rib or leg. */
    worth(a, d, s) {
      const from = thrower(a, s.id), sel = a.s.iq.selection / 100;
      let w = 1;
      if (from) {
        w *= Math.pow(a.limb(s, from), 2);
        const side = other(from);
        if (s.tgt === 'head') w *= 1 + sel * .7 * d.blind(side);
        else if (s.tgt === 'body') w *= 1 + sel * .5 * (d.bruise.ribs[side] / 100 + d.harm('ribs', side) * .3);
      }
      if (s.tgt === 'legs') w *= 1 + sel * .4 * d.harm('leg');
      return w;
    },
    /* Which side a strike comes from and which side it hits. */
    aim(a, d, s) {
      const r = this.rng, sel = a.s.iq.selection / 100, lean = f => r.weighted([['left', 1 + 2 * sel * f('left')], ['right', 1 + 2 * sel * f('right')]]);
      let from = thrower(a, s.id), side;
      if (s.tgt === 'legs') {
        side = r.chance(.8) ? d.lead : lean(x => (d.bruise.thigh[x] + d.bruise.calf[x]) / 200);
        if (s.rng !== 'kicking') side = lean(x => d.harm('leg', x) / 3 + d.bruise.thigh[x] / 200);
      } else side = from ? other(from) : lean(s.tgt === 'body' ? x => d.bruise.ribs[x] / 100 : x => d.blind(x));
      if (!from) from = s.tgt === 'legs' ? (r.chance(.5) ? 'left' : 'right') : other(side);
      if (from && !thrower(a, s.id) && a.limb(s, from) < a.limb(s, other(from)) - .1) from = other(from);          // use the good hand
      return { from, side };
    },

    /* Everything a landed strike does to the outside of a body. */
    mark(a, d, s, x, side) {
      const r = this.rng;
      if (s.tgt === 'head') return this.markHead(a, d, s, x, side);
      if (s.tgt === 'body') {
        const mid = MIDDLE.test(s.id) && r.chance(.6), add = x * T.bruise / d.tough('body');
        if (mid) { d.bruise.belly = Math.min(100, d.bruise.belly + add); return; }
        d.bruise.ribs[side] = Math.min(100, d.bruise.ribs[side] + add);
        this.tell(d, 'ribs' + side, d.bruise.ribs[side] > 45, `Red welts are coming up on {a}'s ${side} ribs.`);
        if (x > 5 && d.bruise.ribs[side] > 40 && r.chance((x - 4) * T.ribs / d.tough('body'))) this.injure(d, 'ribs', side, 'ribs', 1, `{a} winces and pulls the elbow in tight. Those ${side} ribs are hurt.`);
        return;
      }
      const at = s.id === 'calfKick' || s.id === 'footStomp' ? 'calf' : 'thigh';
      d.bruise[at][side] = Math.min(100, d.bruise[at][side] + x * T.bruise * (at === 'calf' ? 1.25 : 1) / d.tough('legs'));
      this.tell(d, at + side, d.bruise[at][side] > 48, at === 'calf' ? `There is a lump the size of an egg on {a}'s ${side} calf.` : `{a}'s ${side} thigh is turning purple.`);
      if (d.bruise[at][side] > 70 && x > 3 && r.chance(T.leg * x)) this.injure(d, 'leg', side, at === 'calf' ? 'shin' : 'knee', 1, `{a} is limping. That ${side} leg will not take weight.`);
    },
    markHead(a, d, s, x, side) {
      const r = this.rng, soft = d.tough('skin'), mid = MIDDLE.test(s.id);
      this.bloody(d, s, x, soft);
      /* a cut that is already there gets hit again */
      for (const c of d.cuts) {
        if ((c.side && c.side !== side) || !r.chance(Math.min(.6, x * .035))) continue;
        const was = c.flow;
        c.flow = Math.min(1, c.flow + .1 + x * .04);
        if (c.sev < 3 && r.chance(x * T.tear * (s.cut || .3) / soft)) { c.sev++; this.cue('cut', d); this.after(.8, () => this.say('info', `The cut ${c.where} is getting worse for {a}.`, d)); }
        else if (was < .15 && c.flow > .25) { this.cue('cut', d); this.after(.8, () => this.say('info', `The cut ${c.where} opens up again on {a}.`, d)); }
      }
      if (s.cut && r.chance(s.cut * x * T.cut * (1 + d.swell[side] / 130) / (soft * soft))) this.openCut(d, s, side);
      const spot = r.next();
      if (spot < (mid ? .2 : .52)) d.rising[side] = Math.min(100, d.rising[side] + x * T.swell / soft);
      else if (spot < (mid ? .75 : .8)) d.bruise.jaw = Math.min(100, d.bruise.jaw + x * T.bruise * .6 / soft);
      else if (x > 4 && !d.harm('nose') && r.chance((x - 3) * T.nose)) { this.injure(d, 'nose', null, 'nose', x > 9 ? 2 : 1, '{a}\'s nose is broken, and it is bleeding.'); d.harms[d.harms.length - 1].flow = .22; d.leaks.nose = 1; d.told.nose = true; this.cue('cut', d); }
    },
    /* Noses and mouths bleed easily, start again when they are hit, and worry nobody but the cleaners. */
    bloody(d, s, x, soft) {
      const g = this.gore, L = d.leaks, front = STRAIGHT.test(s.id);
      for (const k of ['nose', 'mouth']) {
        const again = d.told[k] ? 3 : 1, odds = x * (k === 'nose' ? T.bloody * (front ? 1.5 : .7) : T.mouth) * again / soft;
        if (x < 1 || !g.chance(Math.min(.5, odds))) continue;
        const fresh = L[k] < .1;
        L[k] = Math.min(1, L[k] + g.range(.25, .5) + x * .02);
        if (fresh || x > 4) { d.bled += .6; d.drips += .6; this.cue('blood', d); }
        if (d.told[k]) continue;
        d.told[k] = true;
        const text = k === 'nose' ? g.pick(['{a} is bleeding from the nose.', 'There is blood running from {a}\'s nose.', '{a}\'s nose is bloody.']) : g.pick(['{a} is bleeding from the mouth.', 'There is blood on {a}\'s mouthpiece.', '{a} has a split lip and spits out some blood.']);
        this.after(1.1, () => { const at = this.lastLine; this.say('info', text, d); this.lastLine = at; });          // said in passing, so nothing else waits for it
      }
    },
    openCut(d, s, side) {
      const r = this.rng, spot = r.weighted([['eye', 3], ['forehead', 1], ['cheek', 1.1], ['nose', .9], ['lip', .8]]), sided = spot === 'eye' || spot === 'cheek';
      if (d.cuts.some(c => c.spot === spot && (!sided || c.side === side))) return;
      const where = spot === 'eye' ? `over the ${side} eye` : spot === 'cheek' ? `on the ${side} cheek` : { forehead: 'on the forehead', nose: 'on the bridge of the nose', lip: 'on the lip' }[spot];
      const sev = (s.type === 'elbow' || s.type === 'spin') && r.chance(.38) ? 2 : 1;
      d.cuts.push({ spot, side: sided ? side : null, where, eye: spot === 'eye', sev, flow: sev === 2 ? r.range(.5, .8) : r.range(.25, .55) });
      this.cue('cut', d);
      this.after(.8, () => this.say('info', sev === 2 ? `{a} is cut ${where}, and it is a deep one.` : `{a} is cut ${where}.`, d));
    },
    /* Blocking with the arms, checking with the shin and punching a skull all cost something. */
    spoil(a, d, s, how, from, side) {
      const r = this.rng;
      if (how === 'block' && s.tgt !== 'legs' && s.pow > 4) d.bruise.arm[side] = Math.min(100, d.bruise.arm[side] + s.pow * T.bruise * (s.type === 'kick' || s.type === 'spin' ? .55 : .2) / d.tough('body'));
      this.tell(d, 'arm' + side, d.bruise.arm[side] > 48, `{a}'s ${side} forearm is swelling up from blocking.`);
      if (how === 'check' && s.type === 'kick' && r.chance(T.shin * s.pow)) this.injure(a, 'leg', from, 'shin', 1, `{a} kicked right into the bone, and the ${from} shin is hurt.`);
    },
    knuckles(a, s, x, from) {
      if (s.type === 'punch' && s.tgt === 'head' && x > 5 && this.rng.chance((x - 4) * T.hand)) this.injure(a, 'hand', from, 'hand', this.rng.chance(.25) ? 2 : 1, `{a} shakes out the ${from} hand after that one. It might be broken.`);
    },
    injure(x, kind, side, part, sev, text) {
      const old = x.harms.find(h => h.kind === kind && h.side === side);
      if (old) { if (old.sev >= 3) return; old.sev = Math.min(3, old.sev + sev); }
      else x.harms.push({ kind, side, part, sev });
      this.after(1, () => this.say('action', old ? `{a}'s ${side ? side + ' ' : ''}${old.part} is in worse shape now.` : text, x));
    },
    /* Says something about a fighter's body once. */
    tell(x, key, when, text) { if (when && !x.told[key]) { x.told[key] = true; this.after(1.1, () => this.say('info', text, x)); } },

    /* Time passing: swelling comes up, cuts drip and slowly close, a poked eye clears. */
    bodyClock(x, dt) {
      for (const side of ['left', 'right']) {
        x.swell[side] += (x.rising[side] - x.swell[side]) * (1 - Math.exp(-dt / 45));
        const n = x.swell[side], eye = `${side} eye`;
        this.tell(x, 'eye1' + side, n > 30, `{a}'s ${eye} is starting to swell.`);
        this.tell(x, 'eye2' + side, n > 56, `{a}'s ${eye} is badly swollen now.`);
        if (n > 80 && !x.told['shut' + side]) { x.told['shut' + side] = true; x.needsDoctor = `${eye} that has closed`; this.after(1.1, () => this.say('big', `{a}'s ${eye} is completely closed!`, x)); }
      }
      const show = x.dripping() * dt;
      x.bled += x.bleeding() * dt + show; x.drips += show;
      x.leaks.nose *= Math.exp(-dt / 190); x.leaks.mouth *= Math.exp(-dt / 140);
      for (const c of x.cuts) c.flow *= Math.exp(-dt / (170 + 130 * c.sev));
      for (const h of x.harms) if (h.flow) h.flow *= Math.exp(-dt / 260);
      const bad = x.cuts.find(c => c.eye && c.sev === 3 && c.flow > .6 && !c.seen);
      if (bad) { bad.seen = true; x.needsDoctor = `cut ${bad.where}`; }
      if (x.poke && (x.poke.secs -= dt) <= 0) x.poke = null;
    },

    /* ---------- the corner ---------- */
    /* One minute, one cutman: slow the bleeding and press the swelling down. It does not always work. */
    cornerWork(x) {
      const r = this.rng, time = Math.min(1.15, Math.sqrt(this.rules.rest / 60)), said = [];
      x.poke = null;
      for (const side of ['left', 'right']) x.swell[side] += (x.rising[side] - x.swell[side]) * .6;
      const open = x.cuts.filter(c => c.flow > .1).sort((p, q) => q.sev * q.flow - p.sev * p.flow);
      open.forEach((c, n) => {
        const good = r.chance(x.cutman * time * (1.12 - .17 * c.sev) * (n ? .8 : 1));
        c.flow *= good ? .12 : .75;
        if (!n) said.push(good ? `the cutman gets the cut ${c.where} to stop bleeding` : `the cutman cannot get the cut ${c.where} to close`);
      });
      const nose = x.harms.find(h => h.flow > .05);
      if (nose) { nose.flow *= .3; if (!said.length) said.push('the cutman packs the broken nose'); }
      else if (x.leaks.nose > .15 && !said.length) said.push('the cutman plugs a bloody nose');
      x.leaks.nose *= .35; x.leaks.mouth *= .5;
      const eye = x.swell.left > x.swell.right ? 'left' : 'right';
      if (x.swell[eye] > 30) {
        const down = x.cutman * time * r.range(4, 13);
        x.swell[eye] = Math.max(0, x.swell[eye] - down); x.rising[eye] = Math.max(0, x.rising[eye] - down);
        if (x.swell[eye] <= 74) x.told['shut' + eye] = false;
        said.push(down > 6 ? `cold iron on the ${eye} eye brings the swelling down a little` : `cold iron on the ${eye} eye is not doing much`);
      }
      return said;
    },

    /* ---------- the doctor ---------- */
    /* The most worrying thing on a fighter, and how likely the doctor is to stop the fight for it. */
    worry(x) {
      const shut = ['left', 'right'].filter(s => x.swell[s] > 80), cut = x.cuts.slice().sort((p, q) => q.sev * (q.eye ? 1.4 : 1) - p.sev * (p.eye ? 1.4 : 1))[0];
      if (shut.length === 2) return { what: 'eyes, both of them closed,', stop: .9 };
      if (shut.length) return { what: `${shut[0]} eye, which is closed,`, stop: .22 };
      if (cut && (cut.sev === 3 || (cut.sev === 2 && cut.eye))) return { what: `cut ${cut.where}`, stop: cut.sev === 3 ? (cut.eye ? .3 : .14) * (.6 + cut.flow) : .04 };
      return null;
    },
    /* During a round the referee can stop the clock and bring the doctor in. */
    callDoctor(x) {
      const w = x.needsDoctor && this.worry(x);
      if (!w || x.seenIn === this.round || MMA.POS[this.pos.id].phase !== 'stand') return false;
      x.needsDoctor = null; x.seenIn = this.round;
      this.timeout = true; this.pending = null;
      this.say('ref', '{ref}: “Time!” The referee wants the doctor to look at {a}.', x);
      const stop = this.rng.chance(w.stop);
      this.after(6, () => this.say('info', `The doctor checks {a}'s ${w.what} and asks a few questions.`, x));
      this.after(13, () => {
        if (stop) { this.say('ref', 'The doctor shakes a head. {ref} waves it off!', x); return this.finish(this.f[1 - x.idx], 'TKO', 'doctor stoppage'); }
        this.say('ref', 'The doctor lets it go on. {ref}: “Fight!”');
        this.pos.fence = null; this.range = 'outside'; this.timeout = false; this.beatAt = this.T + 2;
      });
      return true;
    }
  });
  MMA.cap = cap;
  MMA.otherSide = other;
})(globalThis.MMA = globalThis.MMA || {});
