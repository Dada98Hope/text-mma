/* Seeded random numbers, so any fight can be replayed exactly from its seed. */
(function (MMA) {
  class RNG {
    constructor(seed) { this.s = seed >>> 0; }
    next() {
      this.s = (this.s + 0x6D2B79F5) >>> 0;
      let t = this.s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    range(a, b) { return a + (b - a) * this.next(); }
    int(a, b) { return Math.floor(this.range(a, b + 1)); }
    chance(p) { return this.next() < p; }
    pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
    gauss(mean = 0, sd = 1) {
      const u = 1 - this.next(), v = this.next();
      return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }
    /* entries: [[item, weight], ...] */
    weighted(entries) {
      let total = 0;
      for (const e of entries) total += Math.max(0, e[1]);
      if (total <= 0) return entries[0][0];
      let r = this.next() * total;
      for (const e of entries) { r -= Math.max(0, e[1]); if (r <= 0) return e[0]; }
      return entries[entries.length - 1][0];
    }
  }
  MMA.RNG = RNG;
  MMA.clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  MMA.sigmoid = x => 1 / (1 + Math.exp(-x));
})(globalThis.MMA = globalThis.MMA || {});
