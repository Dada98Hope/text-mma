/*
 * The noise of the people. Nothing is recorded: every voice is a buzzing tone shaped by the vowels of a mouth, and a crowd is many of them
 * in one hall. A few dozen people stay single voices in a small room. Thousands melt into one roar with a long echo.
 *
 * Before a fight the whole crowd is made once, off to the side, as short pieces: two loops (talking and roaring) and the reactions.
 * After that it only plays them back, so it costs a phone next to nothing. What they react to is decided in js/engine/crowd.js.
 */
(function (MMA) {
  const KEY = 'text-mma-crowd', RATE = 32000, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), rnd = (a, b) => a + (b - a) * Math.random(), pick = l => l[Math.floor(Math.random() * l.length)];
  /* Where a mouth resonates for each vowel: three peaks. */
  const MOUTH = { a: [740, 1180, 2600], e: [520, 1800, 2550], i: [310, 2150, 2900], o: [470, 850, 2450], u: [330, 760, 2300], y: [310, 1900, 2600] };
  const LOOPS = { talk: 7, roar: 6, claps: 5 }, LOUD = { talk: .05, roar: .1, claps: .07, cheer: .11, gasp: .1, groan: .09, boo: .09, chant: .1 };
  let on = true; try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* private window */ }

  /* 0 for a handful of people, 1 for a big arena. Every ten times more people add about 7 dB. */
  const sizeOf = sold => clamp(Math.log10(Math.max(sold, 60) / 60) / Math.log10(20000 / 60), 0, 1.1);
  const gainOf = sold => Math.pow(10, ((sizeOf(sold) - 1) * 17 - 1.5) / 20);

  /* ---------- making it ---------- */
  function Room(sec, size, hall) {
    const Off = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext, c = new Off(2, Math.ceil(sec * RATE), RATE), dry = c.createGain(), wet = c.createGain(), echo = c.createConvolver(), far = c.createBiquadFilter();
    const long = .5 + 2 * hall, ir = c.createBuffer(2, Math.round(c.sampleRate * long), c.sampleRate);
    for (let n = 0; n < 2; n++) { const h = ir.getChannelData(n); let low = 0; for (let i = 0; i < h.length; i++) { low += (Math.random() * 2 - 1 - low) * (.5 - .2 * hall); h[i] = low * Math.pow(1 - i / h.length, 3); } }
    echo.buffer = ir; far.type = 'lowpass'; far.frequency.value = 6500 - 2600 * size; far.Q.value = .4; dry.gain.value = 1 - .2 * hall; wet.gain.value = .22 + .2 * hall;
    dry.connect(far); wet.connect(echo); echo.connect(far); far.connect(c.destination);
    const noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return { c, noise, to(pan) { const g = c.createGain(); let end = g; if (c.createStereoPanner) { end = c.createStereoPanner(); end.pan.value = pan; g.connect(end); } end.connect(dry); end.connect(wet); return g; } };
  }
  /* One person. `notes` are [start, length, pitch from, pitch to, vowel from, vowel to, loudness]. */
  function person(R, pan, notes, { rough = .25, soft = .05 } = {}) {
    const c = R.c, o = c.createOscillator(), air = c.createBufferSource(), ag = c.createGain(), amp = c.createGain(), out = R.to(pan), tone = c.createGain();
    o.type = 'sawtooth'; air.buffer = R.noise; air.loop = true; ag.gain.value = rough; amp.gain.value = 0; o.connect(tone); air.connect(ag); ag.connect(tone); tone.connect(amp);
    const wob = c.createOscillator(), wg = c.createGain(); wob.frequency.value = rnd(4, 7); wg.gain.value = notes[0][2] * rnd(.008, .025); wob.connect(wg); wg.connect(o.frequency); wob.start();
    const F = [0, 1, 2].map(k => { const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.Q.value = [5, 8, 9][k]; g.gain.value = [1, .55, .22][k]; amp.connect(f); f.connect(g); g.connect(out); return f.frequency; }), body = rnd(.9, 1.15);
    for (const [at, long, p0, p1, v0, v1, loud] of notes) {
      const t = Math.max(0, at), end = t + long;
      o.frequency.setValueAtTime(p0, t); o.frequency.linearRampToValueAtTime(p1, end);
      F.forEach((f, k) => { f.setValueAtTime(MOUTH[v0][k] * body, t); f.linearRampToValueAtTime(MOUTH[v1][k] * body, t + long * .6); });
      amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(loud, t + Math.min(soft, long * .4)); amp.gain.setValueAtTime(loud, t + long * .55); amp.gain.linearRampToValueAtTime(0, end);
    }
    o.start(); air.start(0, Math.random());
  }
  /* The people too far away to tell apart: breath through a thousand mouths. */
  function mass(R, sec, vowel, loud, shape, slow = 1) {
    const c = R.c;
    for (const [pan, k] of [[-.7, 0], [.7, 0], [-.35, 1], [.35, 1], [0, 2]]) {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = R.noise; s.loop = true; s.playbackRate.value = rnd(.85, 1.1); f.type = 'bandpass'; f.frequency.value = MOUTH[vowel][k] * rnd(.9, 1.1); f.Q.value = [1, 1.3, 1.6][k];
      const v = loud * [1, .5, .16][k]; if (shape) shape(g.gain, v); else { g.gain.setValueAtTime(v, 0); for (let t = 0; t < sec; t += .5 * slow) g.gain.linearRampToValueAtTime(v * rnd(.75, 1.2), Math.min(sec, t + .5 * slow)); }
      s.connect(f); f.connect(g); g.connect(R.to(pan)); s.start(0, Math.random() * 1.5);
    }
  }
  const swell = (up, hold, down) => (g, v) => { g.setValueAtTime(.0001, 0); g.linearRampToValueAtTime(v, up); g.linearRampToValueAtTime(v * .8, up + hold); g.linearRampToValueAtTime(.0001, up + hold + down); };
  const man = () => Math.random() < .68, low = m => (m ? rnd(95, 150) : rnd(170, 240)), high = m => (m ? rnd(190, 310) : rnd(330, 520));
  const each = (n, fn) => { for (let i = 0; i < n; i++) fn(rnd(-.9, .9), man(), i); };

  /* How many single voices are worth drawing, and how much of the rest is one big wash. */
  const MAKE = {
    /* everybody talks at once, with pauses, and nobody can be understood */
    talk(R, sec, n, wash) {
      each(n, (pan, m) => { const p = low(m), notes = []; let t = rnd(0, 1.2); while (t < sec) { const words = Math.round(rnd(3, 11)); let q = p * rnd(.95, 1.2); for (let k = 0; k < words && t < sec; k++) { const long = rnd(.1, .24); notes.push([t, long, q, q * rnd(.9, 1.06), pick('aeiouaeo'), pick('aeiou'), rnd(.3, 1)]); q *= rnd(.94, 1.04); t += long + rnd(.01, .07); } t += rnd(.3, 1.8); } if (notes.length) person(R, pan, notes, { rough: .12, soft: .03 }); });
      mass(R, sec, 'o', .5 * wash, null, 2);
    },
    /* shouting that never stops */
    roar(R, sec, n, wash) {
      each(n, (pan, m) => { const notes = []; let t = rnd(-.2, 1); while (t < sec) { const long = rnd(.5, 1.7), p = high(m); notes.push([t, long, p, p * rnd(.8, 1.08), pick('aaeo'), pick('aaeo'), rnd(.4, 1)]); t = Math.max(0, t) + long + rnd(.05, .8); } person(R, pan, notes, { rough: .5, soft: .12 }); });
      mass(R, sec, 'a', 2.2 * wash); mass(R, sec, 'o', 1.2 * wash);
    },
    cheer(R, sec, n, wash) {
      each(n, (pan, m) => { const p = high(m), at = rnd(0, .28), long = rnd(.7, 1.9), yeah = Math.random() < .5; person(R, pan, [[at, long, p * (yeah ? .9 : 1.05), p * rnd(.72, .95), yeah ? 'i' : 'a', 'a', rnd(.5, 1)]], { rough: .45, soft: .07 }); });
      mass(R, sec, 'a', 2.2 * wash, swell(.25, .7, 1.5));
      each(Math.round(n / 9), pan => { const c = R.c, o = c.createOscillator(), g = c.createGain(), t = rnd(.2, .9), f = rnd(1900, 2700); o.frequency.setValueAtTime(f * .7, t); o.frequency.linearRampToValueAtTime(f, t + .12); o.frequency.linearRampToValueAtTime(f * .8, t + .5); g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + .06); g.gain.linearRampToValueAtTime(0, t + .55); o.connect(g); g.connect(R.to(pan)); o.start(t); o.stop(t + .6); });
    },
    /* "ooooh": everybody at once, and it falls */
    gasp(R, sec, n, wash) { each(n, (pan, m) => { const p = high(m) * .82, long = rnd(.55, 1.15); person(R, pan, [[rnd(0, .14), long, p * 1.12, p * rnd(.66, .78), 'o', pick('ou'), rnd(.5, 1)]], { rough: .35, soft: .05 }); }); mass(R, sec, 'o', 2 * wash, swell(.1, .3, 1.1)); },
    groan(R, sec, n, wash) { each(n, (pan, m) => { const p = low(m) * 1.45, long = rnd(1.1, 2); person(R, pan, [[rnd(0, .35), long, p, p * rnd(.55, .68), pick('ao'), 'o', rnd(.4, 1)]], { rough: .3, soft: .15 }); }); mass(R, sec, 'o', 1.6 * wash, swell(.3, .7, 1.6)); },
    boo(R, sec, n, wash) { each(n, (pan, m) => { const p = low(m) * rnd(1.1, 1.4), a = rnd(0, .8), long = rnd(1.1, 1.9); person(R, pan, [[a, long, p, p * rnd(.84, .95), 'u', 'u', rnd(.5, 1)], [a + long + rnd(.1, .3), rnd(.7, 1), p * 1.03, p * .85, 'u', 'u', rnd(.4, .9)]], { rough: .18, soft: .1 }); }); mass(R, sec, 'u', 1.5 * wash, swell(.7, 1.4, 1.5)); },
    /* the name, one beat for every vowel in it, all together and never quite on time */
    chant(R, sec, n, wash, beats) {
      const step = .3; each(n, (pan, m) => { const p = low(m) * 1.55, late = rnd(-.03, .07); person(R, pan, beats.map((v, i) => [late + .04 + i * step, i === beats.length - 1 ? .42 : .25, p * (i ? .95 : 1.06), p * (i === beats.length - 1 ? .82 : .95), v, v, rnd(.5, 1)]), { rough: .3, soft: .03 }); });
      beats.forEach((v, i) => mass(R, sec, v, 1.5 * wash, (g, x) => { g.setValueAtTime(.0001, 0); g.setValueAtTime(.0001, i * step + .03); g.linearRampToValueAtTime(x, i * step + .09); g.linearRampToValueAtTime(.0001, i * step + (i === beats.length - 1 ? .5 : .3)); }));
    },
    /* hands: short dry pops, each person at their own pace */
    claps(R, sec, n, wash, beats, people) {
      const c = R.c, hands = Math.min(220, Math.max(8, Math.round(people * .5))), sides = [-.6, 0, .6].map(p => [p, c.createBuffer(1, Math.ceil(sec * c.sampleRate), c.sampleRate)]), sr = c.sampleRate;
      for (let h = 0; h < hands; h++) {
        const d = sides[h % 3][1].getChannelData(0), pace = rnd(.19, .32), w = 2 * Math.PI * rnd(850, 2300) / sr, damp = Math.exp(-1 / (sr * rnd(.0022, .005))), loud = rnd(.25, 1);
        for (let t = rnd(0, pace); t < sec; t += pace * rnd(.9, 1.12)) { let a = loud * rnd(.7, 1), at = Math.floor(t * sr), e = Math.random() * 6; for (let i = 0; a > .004 && at + i < d.length; i++) { d[at + i] += a * (Math.sin(w * i + e) * .6 + (Math.random() * 2 - 1) * .7); a *= damp; } }
      }
      for (const [pan, b] of sides) { const s = c.createBufferSource(); s.buffer = b; s.connect(R.to(pan)); s.start(); }
    }
  };
  const LENGTH = { cheer: 3, gasp: 2, groan: 3.2, boo: 4.2 };
  /* A loop has no seam: the end of it fades into its own beginning. Everything comes out at the same loudness. */
  function trim(b, k, seam) {
    const n = b.length - seam, chans = [0, 1].map(i => b.getChannelData(i)); let best = 0;
    if (seam) for (const d of chans) for (let i = 0; i < seam; i++) { const x = i / seam * Math.PI / 2; d[i] = d[i] * Math.sin(x) + d[n + i] * Math.cos(x); }
    const win = Math.round(b.sampleRate * .3); for (let at = 0; at < n; at += win) { let s = 0, m = Math.min(win, n - at); for (const d of chans) for (let i = at; i < at + m; i++) s += d[i] * d[i]; if (m > win / 2) best = seam ? best + s / (2 * n) : Math.max(best, s / (2 * m)); }
    let peak = 0; for (const d of chans) for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
    const g = Math.min(LOUD[k] / Math.sqrt(best || 1), .75 / (peak || 1)); for (const d of chans) for (let i = 0; i < d.length; i++) d[i] *= g;
    return b;
  }
  async function bake(k, sold, cap, beats) {
    const size = Math.min(1, sizeOf(sold)), hall = Math.min(1, sizeOf(cap)), seam = LOOPS[k] ? .7 : 0, sec = (LOOPS[k] || LENGTH[k] || beats.length * .3 + .2 + .5 * hall) + seam;
    const R = Room(sec, size, hall), n = Math.round(Math.min(sold * .3, 9 + 27 * size)), wash = Math.pow(size, 1.6) * (k === 'chant' ? .5 : 1.3);
    MAKE[k](R, sec, n, wash, beats, sold);
    const b = await new Promise((yes, no) => { R.c.oncomplete = e => yes(e.renderedBuffer); const p = R.c.startRendering(); if (p && p.catch) p.catch(no); });
    return trim(b, k, Math.round(seam * b.sampleRate));
  }
  /* Petrov -> e, o. Three beats at most. */
  const beatsOf = name => { const all = (name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[aeiouy]+/g) || ['o']).map(x => x[0]); return all.length > 3 ? all.slice(-3) : all; };

  /* ---------- playing it ---------- */
  class Stand {
    constructor(D, { sold, cap, names }) {
      const c = D.c; this.c = c; this.sold = sold; this.cap = cap; this.names = names; this.b = {}; this.loop = {}; this.busy = 0; this.open = true; this.now = -1;
      this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(D.stand); this.vol = gainOf(sold);
      this.ready = this.make();
    }
    /* One piece at a time, the ones needed first. Whatever is not finished yet stays silent. */
    async make() {
      for (const k of ['talk', 'roar', 'cheer', 'gasp', 'boo', 'claps', 'groan', 0, 1]) {
        if (!this.open) return;
        try { if (typeof k === 'string') this.b[k] = await bake(k, this.sold, this.cap); else if (this.sold >= 400) this.b['chant' + k] = await bake('chant', this.sold, this.cap, beatsOf(this.names[k])); } catch (e) { /* no crowd is better than no fight */ }
        if (k === 'talk' || k === 'roar') this.start(k);
      }
    }
    start(k) {
      if (!this.b[k] || !this.open) return;
      const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.b[k]; s.loop = true; s.loopEnd = LOOPS[k]; g.gain.value = 0; s.connect(g); g.connect(this.out); s.start(0, Math.random() * LOOPS[k]); this.loop[k] = g.gain;
    }
    /* level 0 to 1, or null for silence */
    bed(level) {
      const quiet = level == null || !on, x = quiet ? 0 : Math.round(level * 50) / 50, key = quiet ? -2 : x; if (key === this.now) return;
      const t = this.c.currentTime, set = (g, v, slow) => { if (g) g.setTargetAtTime(v, t, slow); }; if (this.loop.roar) this.now = key;
      set(this.out.gain, quiet ? 0 : this.vol, quiet ? .15 : .3);
      set(this.loop.talk, .45 + .9 * x - .9 * x * x, .5); set(this.loop.roar, 1.5 * Math.pow(x, 1.7), x > .6 ? .18 : .7);
    }
    react(what, power, by) {
      const c = this.c, p = clamp(power, 0, 1), list = what === 'roar' ? [['cheer', 1, 0], ['roar', 1.1, .05]] : [[what === 'clap' ? 'claps' : what === 'chant' ? 'chant' + by : what, 1, 0]];
      if (!on || this.busy > 5) return;
      for (const [k, k2, wait] of list) {
        const b = this.b[k]; if (!b) continue;
        const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + .05 + wait, loop = LOOPS[k], long = k === 'claps' ? 2.2 + 3.5 * p : k === 'roar' ? 1.6 + 3 * p : /chant/.test(k) ? b.duration * 5 : b.duration, v = (.2 + 1.3 * p) * k2;
        s.buffer = b; s.playbackRate.value = /chant/.test(k) ? 1 : rnd(.95, 1.05); if (loop) { s.loop = true; s.loopEnd = loop; } else if (/chant/.test(k)) s.loop = true;
        const up = loop ? .35 : /chant/.test(k) ? 1.2 : .01; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + up); g.gain.setValueAtTime(v, t + long * .55); g.gain.linearRampToValueAtTime(.0001, t + long);
        s.connect(g); g.connect(this.out); s.start(t, loop ? Math.random() * loop : 0); s.stop(t + long + .05); this.busy++; s.onended = () => { this.busy--; g.disconnect(); };
      }
    }
    close() { this.open = false; this.out.gain.setTargetAtTime(0, this.c.currentTime, .25); setTimeout(() => this.out.disconnect(), 1400); }
  }
  MMA.CrowdSound = { Stand, bake, beatsOf, gainOf, sizeOf, KINDS: ['cheer', 'roar', 'gasp', 'groan', 'boo', 'clap', 'chant'], get on() { return on; },
    toggle() { on = !on; try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off'); } catch (e) { /* works until the page closes */ } } };
})(globalThis.MMA = globalThis.MMA || {});
