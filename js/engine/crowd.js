/*
 * The people watching. They follow the fight, get loud, get bored, pick a favorite and boo decisions.
 * It only watches: it has its own dice and never touches the fight, so the same fight ends the same way in front of any crowd.
 *
 * Every reaction goes to the live view as a cue, { type: 'crowd', what, power }, and now and then it gets a line too.
 * what: cheer, roar, gasp, groan, boo, clap, chant. power runs from 0 to 1. How many people that is, is up to the sound (js/ui/crowd.js).
 */
(function (MMA) {
  const { clamp } = MMA, USUAL = { sold: 12000, cap: 12000, hype: 70 }, COOL = 20;          // seconds until two thirds of the excitement is gone

  class Crowd {
    constructor(fight, c) {
      c = Object.assign({}, USUAL, c);
      this.F = fight; this.sold = c.sold; this.cap = c.cap; this.fill = clamp(c.sold / Math.max(1, c.cap), 0, 1); this.love = c.love || [.5, .5];
      this.band = c.sold < 900 ? 'small' : c.sold < 6000 ? 'mid' : 'big';
      this.size = clamp(Math.log10(Math.max(c.sold, 60) / 60) / Math.log10(20000 / 60), 0, 1);   // 0 for a handful of people, 1 for a big arena
      this.dice = new MMA.RNG(fight.seed ^ 0x2f6e2b1);
      this.rest = .06 + .16 * clamp(c.hype, 0, 100) / 100; this.heat = this.rest; this.at = 0;
      this.calm = 0; this.last = {}; this.used = []; this.spoke = -99; this.chants = 0; this.round = 0;
    }
    /* How loud it is right now, 0 to 1. Reading it changes nothing. */
    get level() { return this.rest + (this.heat - this.rest) * Math.exp(-Math.max(0, this.F.T - this.at) / COOL); }
    stir(n) { this.heat = clamp(this.level + n, this.rest * .5, 1); this.at = this.F.T; }
    line(k, by = null) {
      const L = MMA.CROWD[k], all = L.any || L[this.band], fresh = all.filter(x => !this.used.includes(x)), x = this.dice.pick(fresh.length ? fresh : all), f = this.F.f;
      this.used.push(x); if (this.used.length > 10) this.used.shift();
      return MMA.fill(x, { n: this.sold.toLocaleString('en-US'), w: by == null ? '' : `{${by}}`, l: by == null ? '' : `{${1 - by}}`, s: by == null ? '' : f[by].short });
    }
    /* A line of its own. Said in passing: nothing else waits for it. */
    say(k, by, gap = 25) {
      const F = this.F; if (F.T - this.spoke < gap) return;
      const at = F.lastLine; this.spoke = F.T; F.say('crowd', this.line(k, by)); F.lastLine = at;
    }
    react(what, power, by = 0) {
      const F = this.F, was = this.last[what], p = clamp(power, 0, 1);
      if (p < .12 || (was && F.T - was[0] < 3.5 && p < was[1] + .2)) return;
      this.last[what] = [F.T, p];
      if (F.onCue) F.onCue({ type: 'crowd', by, what, power: p });
    }
    /* Everything the live view hears about, they see too. */
    hear(q) {
      const by = q.by, pro = this.love[by], con = this.love[1 - by], side = pro - con, act = n => { this.calm = Math.max(0, this.calm - n); };
      if (q.type === 'strike') {
        if (!q.land) { if (q.how === 'miss' && MMA.STRIKES[q.id].type === 'spin') this.react('gasp', .25, by); return; }
        const m = Math.pow(Math.max(0, q.shock) / 16, .75); act(4 + 40 * m); this.stir(.02 + .16 * m);
        if (m > .42) this.react(side > .2 ? 'cheer' : 'gasp', .15 + .75 * m, by);
      } else if (q.type === 'rock') { act(99); this.stir(.35); this.react(side < -.3 ? 'gasp' : 'cheer', .7, by); }
      else if (q.type === 'down') { act(99); this.stir(.8); this.react(side < -.35 ? 'gasp' : 'roar', q.how === 'ko' ? .95 : .8, by); }
      else if (q.type === 'td') { act(20); this.stir(q.slam ? .3 : .1); this.react(q.slam ? 'gasp' : 'cheer', (q.slam ? .6 : .28) + .2 * side, by); }
      else if (q.type === 'stuffed') { act(8); if (side < -.1) this.react('cheer', .25 - side * .3, 1 - by); }
      else if (q.type === 'rev') { act(20); this.stir(.18); this.react('cheer', .4 + .25 * side, by); }
      else if (q.type === 'sub') { act(40); this.stir(.25); this.react(side < -.3 ? 'gasp' : 'cheer', .42, by); }
      else if (q.type === 'squeeze') { act(20); const t = clamp(q.tight / 100, 0, 1); if (this.level < t * .85) this.stir(t * .85 - this.level); if (t > .7) { this.react('cheer', t * .6, by); this.say('sub', by, 45); } }
      else if (q.type === 'free') { this.react('clap', .55 - .2 * side, 1 - by); this.say('free', by, 40); }
      else if (q.type === 'cut') this.react('gasp', .4, by);
      else if (q.type === 'finish') {
        this.hush = side < -.3; this.stir(1);
        if (this.hush) { this.react('groan', .85, by); this.heat = .35; } else { delete this.last.roar; this.react('roar', 1, by); }
      }
    }
    /* Once per beat of fighting: time without anything worth seeing makes them restless. */
    beat(dur) {
      const F = this.F, d = this.dice; this.calm += dur;
      const limit = this.band === 'small' ? 46 : 40;
      if (this.calm > limit && d.chance(.11)) { this.calm = limit * .35; this.stir(.05); this.react('boo', .3 + .35 * d.next(), 0); this.say('bored', null, 50); return; }
      /* a favorite gets a chant when things are not too wild: a few times a night */
      const fav = this.love[0] === this.love[1] ? (d.chance(.5) ? 0 : 1) : this.love[0] > this.love[1] ? 0 : 1, lead = this.love[fav] - this.love[1 - fav];
      if (this.sold >= 400 && this.chants < 1 + F.round && this.level > this.rest + .08 && this.level < .6 && d.chance(.004 + .022 * Math.max(0, lead)) && (lead > .12 || d.chance(.5))) { this.chants++; this.stir(.15); this.react('chant', .45 + .4 * this.love[fav], fav); this.say('chant', fav, 20); }
    }
    enter(i) {
      const n = this.love[i], top = n - this.love[1 - i];
      if (n < .3) { this.react('boo', .8 - n, i); this.say('hated', i, 0); } else { this.stir(.1 + .3 * n); this.react('cheer', .2 + .75 * n, i); if (n > .75 && top > .2) this.say('home', i, 0); }
    }
    bell() { this.calm = 0; this.stir(this.F.round === 1 ? .3 : .15); this.react('cheer', this.F.round === 1 ? .6 : .4); }
    /* Ten seconds left: everybody wants one more exchange. */
    late() { if (this.calm < 25) { this.stir(.15); this.react('cheer', .3); } }
    horn() {
      const F = this.F, n = (F.now(0).impact + F.now(1).impact) / Math.max(.5, F.len / 60), kd = F.now(0).kd + F.now(1).kd;      // how much happened, per minute
      this.stir(.1);
      if (kd || n > 16) { this.react('roar', .55); this.react('clap', .8); if (F.round < F.rules.rounds.length) this.say('good', null, 10); }
      else if (n < 4.5) { this.react('boo', .4); if (F.round < F.rules.rounds.length) this.say('dull', null, 30); }
      else this.react('clap', .3 + n / 40);
    }
    verdict(w) {
      if (w == null) { this.react('boo', .5); return this.say('draw', null, 0); }
      const seen = this.F.rounds.reduce((n, R) => n + (R.margin || 0), 0) * (w ? -1 : 1), side = this.love[w] - this.love[1 - w];
      if (seen < -1.6 || (seen < .4 && side < -.3)) { this.react('boo', .85, w); return this.say('robbed', w, 0); }
      if (side < -.3) { this.react('boo', .6, w); return this.say('boo', w, 0); }
      this.stir(.5); this.react('roar', .55 + .35 * this.love[w], w); this.react('clap', .7, w); this.say('won', w, 0);
    }
  }
  MMA.Crowd = Crowd;
})(globalThis.MMA = globalThis.MMA || {});
