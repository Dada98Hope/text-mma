/*
 * Blood on the mat. Every drop comes from a real cut or broken nose: the engine counts how much each fighter
 * has bled, and this file puts that much on the canvas, under whoever is bleeding.
 * It pools under a fighter who is pinned, goes from bright red to brown as it dries, and stays all fight.
 * While it is wet, feet track it around and bodies smear it. Dry blood stays where it is.
 *
 * Marks: drop { x, y, r, born, load, n } and smear { x, y, x2, y2, w, born, load, n }. `born` is in fight seconds,
 * `load` is how much is left (0-1), and n makes each one a different shape.
 */
(function (MMA) {
  const TAU = Math.PI * 2, clamp = MMA.clamp, MAX = 1200, SIZE = 1200, WET = 38;
  /* seconds since it fell, and its color on a light and on a dark mat */
  const TONES = [[0, [204, 14, 20], [222, 26, 32]], [30, [172, 14, 18], [188, 22, 26]], [100, [124, 17, 17], [140, 20, 22]], [260, [102, 26, 18], [102, 22, 19]], [600, [82, 37, 24], [78, 24, 18]]];
  function tone(age, dark) {
    const k = dark ? 2 : 1;
    let i = 1;
    while (i < TONES.length - 1 && age > TONES[i][0]) i++;
    const a = TONES[i - 1], b = TONES[i], t = clamp((age - a[0]) / (b[0] - a[0]), 0, 1);
    return `rgb(${a[k].map((v, n) => Math.round(v + (b[k][n] - v) * t)).join()})`;
  }

  class Blood {
    constructor(arena) {
      this.a = arena; this.rng = arena.rng; this.marks = []; this.t = arena.fight.T;
      this.seen = [0, 1].map(i => arena.fight.f[i].bled); this.owed = [0, 0]; this.carry = [0, 0]; this.last = [null, null]; this.trail = [0, 0];
      this.half = arena.A + 1; this.painted = -99; this.stale = false; this.at = 0;
      /* painted once onto its own canvas, so a bloody fight costs no more to draw than a clean one */
      this.layer = typeof document !== 'undefined' && document.createElement ? document.createElement('canvas') : null;
      if (this.layer) { this.layer.width = this.layer.height = SIZE; this.g = this.layer.getContext('2d'); }
    }
    inside(x, y, room = .3) { return this.a.walls.every(w => x * w[0] + y * w[1] < this.a.A - room); }
    age(m) { return Math.max(0, this.t - m.born); }

    /* ---------- landing on the mat ---------- */
    add(m) {
      if (!this.inside(m.x, m.y) || (m.w && !this.inside(m.x2, m.y2))) return null;
      m.n = this.rng.range(0, 99); this.marks.push(m);
      if (this.marks.length > MAX) this.thin();
      if (this.layer && !this.stale) { this.ready(this.g); this.paint(this.g, m); }
      return m;
    }
    drop(x, y, r, born = this.t) { return this.add({ x, y, r, born, load: 1 }); }
    smear(x, y, x2, y2, w, load, born) { return this.add({ x, y, x2, y2, w, load, born }); }
    /* Too much to keep track of: let go of the faintest smears first. */
    thin() {
      const faint = this.marks.filter(m => m.w).sort((p, q) => p.load * p.w - q.load * q.w).slice(0, 150), gone = new Set(faint.length ? faint : this.marks.slice(0, 100));
      this.marks = this.marks.filter(m => !gone.has(m)); this.stale = true;
    }
    /* A drip lands on its own, or runs into blood that is still wet and makes a bigger pool. */
    drip(v, amount) {
      const r = this.rng, low = v.low > .5, wide = this.a.R * (low ? .55 : .8), a = r.range(0, TAU), d = wide * Math.sqrt(r.next());
      const x = v.P[0] + Math.cos(a) * d, y = v.P[1] + Math.sin(a) * d;
      const pool = this.marks.find(m => !m.w && m.load > .5 && this.age(m) < 45 && Math.hypot(m.x - x, m.y - y) < m.r + (low ? .5 : .12));
      if (!pool || pool.r > .85) return this.drop(x, y, clamp(Math.sqrt(amount) * r.range(.16, .28), .05, .4));
      pool.r = Math.min(.9, Math.sqrt(pool.r * pool.r + amount * .035)); pool.born += (this.t - pool.born) * .3; pool.load = 1; this.stale = true;
    }
    /* A punch on an open cut sends drops flying the way the punch was going. */
    spray(p, dir, much) {
      const r = this.rng;
      for (let n = Math.round(clamp(much, 0, 1) * 13) + 2; n > 0; n--) {
        const a = Math.atan2(dir[1], dir[0]) + r.gauss(0, .5), far = r.range(.8, 2 + 3 * much), size = r.range(.035, .11);
        const x = p[0] + Math.cos(a) * far, y = p[1] + Math.sin(a) * far;
        if (r.chance(.45)) this.smear(x, y, x + Math.cos(a) * size * 4, y + Math.sin(a) * size * 4, size, .95, this.t); else this.drop(x, y, size);
      }
    }

    /* ---------- time ---------- */
    step(dt) {
      const F = this.a.fight;
      this.t = F.T; this.at += dt;
      for (const v of this.a.v) {
        const i = v.i;
        const bled = this.a.condition(i).bled; this.owed[i] += Math.max(0, bled - this.seen[i]); this.seen[i] = bled;
        /* the engine counts in beats; let it fall evenly in between */
        const now = this.owed[i] * (1 - Math.exp(-dt / 1.2));
        if (now > 0 && this.rng.chance(Math.min(1, now * 3.2))) { const n = Math.min(this.owed[i], .45); this.owed[i] -= n; this.drip(v, n * this.rng.range(.6, 1.4)); }
        this.move(v);
      }
    }
    /* Bodies and feet going through it. */
    move(v) {
      const i = v.i, was = this.last[i], P = v.P;
      if (!was) { this.last[i] = P.slice(); return; }
      const mx = P[0] - was[0], my = P[1] - was[1], n = Math.hypot(mx, my);
      if (n < .22) return;
      this.last[i] = P.slice();
      if (n > 4) return;
      const r = this.rng, low = v.low > .5, reach = this.a.R * (low ? .95 : .5), ux = mx / n, uy = my / n, fresh = [];
      for (const m of this.marks) {
        const age = this.age(m);
        if (age > WET * 3 || m.load < .15 || Math.hypot(m.x - P[0], m.y - P[1]) > reach) continue;
        const take = m.load * Math.exp(-age / WET) * (low ? .5 : .22), big = m.w || m.r;
        if (take < .04 || !r.chance(low ? .8 : .45)) continue;
        m.load -= take * .7; this.stale = true;
        this.carry[i] = Math.min(1, this.carry[i] + take * big * 2.2);
        if (!m.w || r.chance(.25)) fresh.push([m.x, m.y, clamp(big * r.range(.7, 1.1), .04, .5), take, m.born]);
      }
      for (const [x, y, w, take, born] of fresh.slice(0, 6)) { const far = Math.min(1.6, n + r.range(.2, low ? 1 : .5)); this.smear(x, y, x + ux * far, y + uy * far, w, clamp(take * 1.3, .15, .75), born); }
      /* what stuck to them comes off again: a broad wipe from a body, prints from feet */
      if (this.carry[i] > .05) {
        const side = r.range(-.5, .5) * this.a.R, x = P[0] - uy * side, y = P[1] + ux * side, far = low ? n : Math.min(n, .3);
        this.smear(x - ux * far, y - uy * far, x, y, low ? r.range(.15, .4) : r.range(.09, .16), clamp(this.carry[i] * .8, .1, .6), this.t - 12);
        this.carry[i] *= low ? .86 : .78;
      }
    }
    /* Part of the fight was skipped: it still bled, just not on camera. */
    catchUp() {
      const F = this.a.fight, r = this.rng, gap = F.T - this.t;
      this.t = F.T;
      for (const i of [0, 1]) {
        let left = this.owed[i] + Math.max(0, F.f[i].bled - this.seen[i]);
        this.seen[i] = F.f[i].bled; this.owed[i] = 0; this.last[i] = null; this.carry[i] = 0;
        const spots = Array.from({ length: 1 + Math.ceil(left / 12) }, () => [r.gauss(0, 3), r.gauss(0, 3), F.T - r.range(0, gap)]);
        while (left > 0) {
          const n = Math.min(left, r.range(.3, 1.6)), [cx, cy, born] = r.pick(spots), x = cx + r.gauss(0, 1), y = cy + r.gauss(0, 1), size = Math.sqrt(n) * r.range(.14, .26);
          left -= n; this.drop(x, y, size, born);
          if (r.chance(.45)) { const a = r.range(0, TAU), far = r.range(.4, 1.5); this.smear(x, y, x + Math.cos(a) * far, y + Math.sin(a) * far, size, r.range(.2, .6), born); }
        }
      }
      this.stale = true;
    }

    /* ---------- drawing ---------- */
    ready(g) { const k = SIZE / (2 * this.half); g.setTransform(k, 0, 0, k, SIZE / 2, SIZE / 2); g.lineCap = 'round'; }
    draw(g) {
      if (!this.marks.length) return;
      if (!this.layer) { for (const m of this.marks) this.paint(g, m); return; }
      /* everything dries a little; repaint now and then, and soon after something was smeared */
      const dark = this.a.theme === 'dark';
      if (dark !== this.dark || Math.abs(this.t - this.painted) > 5 || (this.stale && this.at > .25)) {
        this.dark = dark; this.painted = this.t; this.stale = false; this.at = 0;
        this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, SIZE, SIZE); this.ready(this.g);
        for (const m of this.marks) this.paint(this.g, m);
      }
      g.drawImage(this.layer, -this.half, -this.half, 2 * this.half, 2 * this.half);
    }
    paint(g, m) {
      const age = this.age(m), dark = this.a.theme === 'dark', wob = n => Math.sin(m.n * (n + 1.7) * 2.3);
      g.fillStyle = g.strokeStyle = tone(age, dark);
      if (m.w) {                                                                // a few uneven streaks, thinning out
        const dx = m.x2 - m.x, dy = m.y2 - m.y, n = Math.hypot(dx, dy) || 1, px = -dy / n, py = dx / n, lanes = m.w > .12 ? 5 : 2;
        for (let k = 0; k < lanes; k++) {
          const o = ((k + .5) / lanes - .5) * m.w * 1.7, end = .55 + .45 * Math.abs(wob(k)), start = .12 * Math.abs(wob(k + 5));
          g.globalAlpha = clamp(m.load * (.55 + .45 * Math.abs(wob(k + 9))), 0, 1); g.lineWidth = m.w * (lanes > 2 ? .3 + .22 * wob(k + 3) : .8);
          g.beginPath(); g.moveTo(m.x + px * o + dx * start, m.y + py * o + dy * start); g.lineTo(m.x + px * o * 1.15 + dx * end, m.y + py * o * 1.15 + dy * end); g.stroke();
        }
      } else {
        g.globalAlpha = clamp(.3 + .62 * m.load, 0, .92);
        if (m.r < .1) { g.beginPath(); g.arc(m.x, m.y, m.r, 0, TAU); g.fill(); }
        else {
          g.beginPath();
          for (let k = 0; k < 18; k++) { const a = k * TAU / 18, r = m.r * (1 + .13 * Math.sin(a * 2 + m.n) + .1 * Math.sin(a * 3 + m.n * 2.1) + .05 * Math.sin(a * 5 + m.n * 3.7)); g.lineTo(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r); }
          g.closePath(); g.fill();
          for (let k = 0; k < 3; k++) { const a = m.n + k * 2.2, r = m.r * (1.35 + .4 * wob(k)); g.beginPath(); g.arc(m.x + Math.cos(a) * r, m.y + Math.sin(a) * r, m.r * (.1 + .07 * Math.abs(wob(k + 4))), 0, TAU); g.fill(); }
          if (m.r > .2) {
            if (age > 25) { g.strokeStyle = tone(age * 2 + 60, dark); g.lineWidth = m.r * .12; g.globalAlpha *= .6; g.beginPath(); g.arc(m.x, m.y, m.r * .9, 0, TAU); g.stroke(); }     // dries from the edge in
            else { g.fillStyle = '#fff'; g.globalAlpha = .3 * (1 - age / 25) * m.load; g.beginPath(); g.arc(m.x - m.r * .3, m.y - m.r * .35, m.r * .16, 0, TAU); g.fill(); }         // still wet
          }
        }
      }
      g.globalAlpha = 1;
    }
  }
  MMA.Blood = Blood;
})(globalThis.MMA = globalThis.MMA || {});
