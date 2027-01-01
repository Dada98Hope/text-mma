/*
 * Who has had the better of about the last minute. Feeds the bar under the names.
 *
 * It only watches, like the live view: moments arrive as cues, and control and submissions are
 * read off the fight as it runs. Everything fades, so a quiet spell brings it back to even.
 * PUSH holds how much each thing is worth.
 */
(function (MMA) {
  const FADE = 38;                                                                      // seconds for a moment to lose about two thirds of its pull
  const PUSH = { shock: .5, kick: .8, down: 15, rock: 9, td: 4.5, slam: 2, stuffed: 1.5, rev: 5, sub: 3.5, free: 3, cut: 2,
    control: .13, squeeze: .55 };                                                       // these two are per second
  const FULL = 14;                                                                      // how much pull makes the bar lopsided

  class Momentum {
    constructor(fight) {
      this.fight = fight; this.pull = 0; this.at = fight.T; this.held = [0, 0]; this.round = 0;
      this.bigs = 0;                                                                    // goes up on every moment worth a flash
      const next = fight.onCue;
      fight.onCue = q => { this.hear(q); if (next) next(q); };
    }
    /* 1 is all red, -1 is all blue, 0 is even. */
    get value() { return this.done != null ? this.done : Math.tanh(this.pull / FULL); }
    /* Brings the pull up to the present: fades it, and adds the control and squeezing since last time. */
    sample() {
      const F = this.fight, dt = F.T - this.at;
      if (dt <= 0) return;
      this.at = F.T;
      let push = 0;
      if (F.round) {
        if (F.round !== this.round) { this.round = F.round; this.held = [0, 0]; }
        const held = [F.now(0).ctrl, F.now(1).ctrl];
        push = PUSH.control * ((held[0] - this.held[0]) - (held[1] - this.held[1])) / dt;
        this.held = held;
        if (F.sub && F.phase === 'round') push += (F.sub.a.idx ? -1 : 1) * PUSH.squeeze * Math.max(0, Math.min(100, F.sub.tight)) / 100;
      }
      const left = Math.exp(-dt / FADE);
      this.pull = this.pull * left + push * FADE * (1 - left);
    }
    hear(q) {
      this.sample();
      let n = 0, big = false;
      if (q.type === 'strike') n = q.land ? PUSH.shock * q.shock : 0;
      else if (q.type === 'td') n = PUSH.td + (q.slam ? PUSH.slam : 0);
      else if (q.type === 'cut') n = -PUSH.cut;                                         // this cue names the one who got cut
      else if (q.type === 'free') n = -PUSH.free;                                       // and this one the one who lost the hold
      else if (q.type === 'stuffed') n = -PUSH.stuffed;
      else if (q.type === 'finish') { this.done = q.by ? -1 : 1; big = true; }           // only sent for stoppages
      else if (PUSH[q.type]) { n = PUSH[q.type]; big = q.type === 'down' || q.type === 'rock'; }
      this.pull += q.by ? -n : n;
      if (big) this.bigs++;
    }
  }
  MMA.Momentum = Momentum;
})(globalThis.MMA = globalThis.MMA || {});
