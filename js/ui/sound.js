/*
 * The sounds of a fight. Nothing is recorded: every sound is built from filtered noise and falling tones the moment
 * it is needed, so there is nothing to download and no two punches sound the same.
 *
 * `power` runs from 0 to 1. More of it makes a sound louder, lower and longer, and adds a crack on top and a boom below.
 * The live view (arena.js) plays a sound when a strike reaches the other fighter, not when the engine reports it.
 * The crowd is made in crowd.js. It has its own way to the speakers, so a loud hall never pushes the punches down.
 */
(function (MMA) {
  const KEY = 'text-mma-sound', clamp = (x, a, b) => Math.max(a, Math.min(b, x)), vary = d => 1 + (Math.random() * 2 - 1) * d;
  let on = true, active = false, muted = false, ctx = null, desk = null, sleep = 0, voices = 0, hall = null, stand = null;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* private window */ }

  /* How hard a landed strike sounds. A jab is about .2, a good cross .5, and a shot that drops somebody close to 1. */
  const force = shock => clamp(Math.pow(shock / 16, .75), .07, 1);

  /* ---------- the mixing desk: a dry path, the echo of a big hall, and a limiter so nothing ever distorts ---------- */
  function mixer(c) {
    const noise = c.createBuffer(1, c.sampleRate, c.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const hall = c.createBuffer(2, Math.round(c.sampleRate * .9), c.sampleRate);
    for (let n = 0; n < 2; n++) { const h = hall.getChannelData(n); let low = 0; for (let i = 0; i < h.length; i++) { low += ((Math.random() * 2 - 1) - low) * .35; h[i] = low * Math.pow(1 - i / h.length, 3.5); } }
    const dry = c.createGain(), wet = c.createGain(), echo = c.createConvolver(), limit = c.createDynamicsCompressor(), out = c.createGain();
    echo.buffer = hall; limit.threshold.value = -9; limit.ratio.value = 12; limit.knee.value = 6; limit.attack.value = .002; limit.release.value = .12; out.gain.value = .8;
    /* everything meets here: untouched up to .8, and rounded off above that, so a punch in a roaring stadium does not crackle */
    const all = c.createGain(), top = c.createWaveShaper(), bend = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); bend[i] = Math.sign(x) * (a < .8 ? a : .8 + .19 * Math.tanh((a - .8) / .19)); }
    all.gain.value = .5; top.curve = bend; all.connect(top); top.connect(c.destination);
    dry.connect(limit); wet.connect(echo); echo.connect(limit); limit.connect(out); out.connect(all);
    const curve = new Float32Array(513); for (let i = 0; i < 513; i++) curve[i] = Math.tanh((i / 256 - 1) * 2.6) / Math.tanh(2.6);
    const people = c.createGain(), tame = c.createDynamicsCompressor(); tame.threshold.value = -14; tame.ratio.value = 6; tame.attack.value = .01; tame.release.value = .25; people.connect(tame); tame.connect(all);
    return { c, noise, curve, dry, wet, stand: people };
  }

  /* ---------- building blocks ---------- */
  /* One sound in the making: where it sits from left to right, how much of the hall is in it, and when it starts. */
  function voice(D, t, pan, hall) {
    const c = D.c, bus = c.createGain(), send = c.createGain(); let end = bus;
    if (c.createStereoPanner && pan) { end = c.createStereoPanner(); end.pan.value = pan; bus.connect(end); }
    end.connect(D.dry); send.gain.value = hall; end.connect(send); send.connect(D.wet);
    const fade = (g, at, vol, long, rise) => { g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(Math.max(.0002, vol), at + rise); g.gain.exponentialRampToValueAtTime(Math.max(.0001, vol * .03), at + rise + long); g.gain.linearRampToValueAtTime(0, at + rise + long + .025); };
    return {
      /* a falling tone: the weight of a hit. Driven a little, so small phone speakers still have something to play */
      thump(from, to, long, vol, wait = 0) {
        const o = c.createOscillator(), push = c.createWaveShaper(), g = c.createGain(), at = t + wait;
        push.curve = D.curve; from *= vary(.07);
        o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + long * .6);
        fade(g, at, vol, long, .002); o.connect(push); push.connect(g); g.connect(bus); o.start(at); o.stop(at + long + .03);
        return this;
      },
      /* filtered noise: skin, leather, canvas, air */
      noise(kind, freq, q, long, vol, { wait = 0, rise = .001, to = 0 } = {}) {
        const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), at = t + wait;
        s.buffer = D.noise; s.loop = true; f.type = kind; f.Q.value = q; freq *= vary(.1);
        f.frequency.setValueAtTime(freq, at); if (to) f.frequency.exponentialRampToValueAtTime(to, at + rise + long);
        fade(g, at, vol, long, rise); s.connect(f); f.connect(g); g.connect(bus); s.start(at, Math.random() * .9); s.stop(at + rise + long + .03);
        return this;
      },
      /* steady tones that ring on: the bell, the horn, the fence */
      tone(type, freq, long, vol, { wait = 0, rise = .002, hold = 0 } = {}) {
        const o = c.createOscillator(), g = c.createGain(), at = t + wait; o.type = type; o.frequency.value = freq;
        if (hold) { g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(vol, at + rise); g.gain.setValueAtTime(vol, at + hold); g.gain.exponentialRampToValueAtTime(.0001, at + hold + long); }
        else fade(g, at, vol, long, rise);
        o.connect(g); g.connect(bus); o.start(at); o.stop(at + rise + hold + long + .03);
        return this;
      }
    };
  }

  /* ---------- the sounds: m is the power ---------- */
  const SOUNDS = {
    /* leather on a face: a sharp slap that turns into a heavy thud */
    head(v, m) { v.thump(210 - 50 * m, 62 - 14 * m, .07 + .15 * m, .16 + .62 * m).noise('bandpass', 1900 - 500 * m, .8, .025 + .05 * m, .5 + 1.9 * m).noise('lowpass', 750, .5, .04 + .1 * m, .25 + 1.3 * m); },
    /* to the ribs and the gut: duller, and all weight */
    body(v, m) { v.thump(165 - 40 * m, 52 - 10 * m, .09 + .17 * m, .2 + .66 * m).noise('lowpass', 520 + 260 * m, .6, .06 + .1 * m, .45 + 1.6 * m).noise('bandpass', 1100, .8, .03 + .04 * m, .25 + 1.3 * m); },
    /* shin on thigh: a wet, flat smack */
    kick(v, m) { v.thump(185 - 50 * m, 58 - 12 * m, .08 + .16 * m, .18 + .6 * m).noise('bandpass', 1250 - 250 * m, .6, .04 + .07 * m, .6 + 2.2 * m).noise('highpass', 2600, .5, .018 + .02 * m, .12 + .4 * m); },
    /* knees and elbows: bone, short and dry */
    bone(v, m) { v.thump(290 - 70 * m, 88 - 24 * m, .05 + .12 * m, .18 + .62 * m).noise('bandpass', 980, 2.2, .025 + .04 * m, .9 + 3 * m).noise('lowpass', 650, .5, .03 + .08 * m, .2 + 1.1 * m); },
    /* on top of any strike that lands hard */
    crack(v, m) { v.noise('highpass', 3000, .6, .014 + .02 * m, .55 * m).thump(92, 34, .3 + .2 * m, .55 * m, .004).noise('lowpass', 260, .7, .22, .8 * m, { wait: .006 }); },
    block(v, m) { v.thump(150, 78, .05 + .05 * m, .08 + .16 * m).noise('lowpass', 950, .6, .035 + .04 * m, .35 + .8 * m).noise('bandpass', 1500, 1, .018, .07 + .14 * m); },
    /* shin on shin */
    check(v, m) { v.thump(330, 150, .05, .14 + .2 * m).noise('bandpass', 1700, 3.5, .03, .5 + .7 * m).noise('lowpass', 600, .6, .05, .2 + .3 * m); },
    miss(v, m) { v.noise('bandpass', 520 - 180 * m, 1.1, .1 + .1 * m, .1 + .2 * m, { rise: .05 + .05 * m, to: 1500 - 500 * m }); },
    /* a body hitting the canvas, and the boards under it */
    fall(v, m) { v.thump(112 - 20 * m, 36, .2 + .25 * m, .16 + .74 * m).noise('lowpass', 380 + 240 * m, .6, .13 + .15 * m, .35 + 1.7 * m).noise('bandpass', 900, .7, .05 + .04 * m, .15 + 1.1 * m).thump(150, 70, .09, .12 + .25 * m, .085 + .03 * m).noise('bandpass', 260, 2.5, .2, .25 + .9 * m, { wait: .05 }); },
    /* a shot that goes nowhere: bodies clash, feet slide back */
    stuffed(v, m) { v.thump(140, 66, .1, .22).noise('lowpass', 700, .6, .08, .45).noise('bandpass', 620, .8, .22, .13, { wait: .07, rise: .06, to: 1100 }); },
    /* skin and shorts sliding on the canvas */
    scuffle(v, m) { v.noise('bandpass', 620, .8, .18, .2 + .35 * m, { rise: .06, to: 1100 }).noise('bandpass', 950, .8, .16, .15 + .28 * m, { wait: .17, rise: .05, to: 520 }).thump(120, 62, .1, .06 + .16 * m, .15).noise('lowpass', 520, .6, .07, .15 + .35 * m, { wait: .15 }); },
    /* one step on the ground: hips and knees sliding to the next spot */
    slide(v, m) { v.noise('bandpass', 800, .9, .13 + .1 * m, .1 + .32 * m, { rise: .05, to: 1350 }).thump(135, 72, .07, .04 + .12 * m, .13).noise('lowpass', 600, .6, .05, .12 + .35 * m, { wait: .13 }); },
    /* weight coming down in a strong position: side control, the mount, the back */
    settle(v, m) { v.thump(118, 52, .13 + .06 * m, .12 + .2 * m).noise('lowpass', 480, .6, .1, .3 + .5 * m).noise('bandpass', 1000, .8, .04, .08 + .2 * m); },
    /* back to the feet: a scrape and two steps */
    rise(v, m) { v.noise('bandpass', 700, .8, .16, .2 + .2 * m, { rise: .06, to: 1400 }); for (const [w, k] of [[.16, 1], [.3, .8]]) v.thump(140, 70, .07, .2 * k, w).noise('lowpass', 700, .6, .045, .5 * k, { wait: w }); },
    /* tying up: a glove slaps the back of the neck, chests meet, the other arm wraps */
    tie(v, m) { v.thump(150, 74, .08, .1 + .18 * m).noise('bandpass', 1150, .8, .035, .35 + .5 * m).noise('lowpass', 620, .6, .07, .25 + .35 * m, { wait: .03 }).noise('bandpass', 1350, .9, .03, .25 + .35 * m, { wait: .13 }); },
    /* arms fighting for the inside: skin on skin and short pats */
    pummel(v, m) { v.noise('bandpass', 1500, 1, .09, .1 + .26 * m, { rise: .035, to: 2300 }).noise('bandpass', 1000, .8, .028, .25 + .5 * m, { wait: .09 }).noise('bandpass', 1900, 1, .08, .08 + .2 * m, { wait: .14, rise: .03, to: 1200 }).noise('lowpass', 800, .6, .04, .2 + .35 * m, { wait: .22 }); },
    /* letting go: a shove and a step back */
    release(v, m) { v.noise('bandpass', 900, .8, .035, .3 + .3 * m).thump(140, 80, .05, .1 + .08 * m).noise('bandpass', 700, .9, .14, .12 + .1 * m, { wait: .05, rise: .05, to: 1500 }); },
    /* ---- submissions ---- */
    /* an arm or a leg goes in and comes up empty */
    reach(v, m) { v.noise('bandpass', 1300, .9, .1, .1 + .2 * m, { rise: .05, to: 2000 }).noise('bandpass', 1000, .8, .03, .2 + .35 * m, { wait: .13 }); },
    /* a choke locks: the arm slides around the neck, the hands clasp, and the weight sinks in */
    choke(v, m) { v.noise('bandpass', 1500, .9, .17, .2 + .3 * m, { rise: .08, to: 800 }).noise('bandpass', 1150, .8, .035, .6 + .7 * m, { wait: .22 }).thump(130, 62, .14, .15 + .2 * m, .24).noise('lowpass', 480, .6, .12, .35 + .5 * m, { wait: .24 }); },
    /* a joint lock: both hands grab the limb, the hips swing, and the legs come down */
    joint(v, m) { v.noise('bandpass', 1400, .8, .03, .6 + .6 * m).noise('bandpass', 1100, .8, .03, .4 + .5 * m, { wait: .07 }).noise('bandpass', 700, .9, .12, .15 + .25 * m, { wait: .09, rise: .05, to: 1500 }).thump(125, 56, .15, .18 + .24 * m, .25).noise('lowpass', 520, .6, .12, .4 + .6 * m, { wait: .25 }); },
    /* the squeeze: skin tightening and air being forced out. The tighter it is, the longer and harsher */
    squeeze(v, m) { v.noise('lowpass', 420, .8, .2 + .15 * m, .12 + .3 * m, { rise: .12 }).noise('bandpass', 1250, 1.4, .18 + .2 * m, .05 + .2 * m, { rise: .1, to: 750 }); const n = Math.round(3 + 5 * m); for (let i = 0; i < n; i++) v.noise('bandpass', 620 + 260 * m, 5, .035, (.25 + .95 * m) * vary(.35), { wait: .08 + i * .045 * vary(.2), rise: .008 }); },
    /* a joint under load: slow creaks that come faster as it gives */
    creak(v, m) { v.noise('lowpass', 500, .7, .18, .14 + .25 * m, { rise: .09 }); const n = Math.round(3 + 4 * m); for (let i = 0; i < n; i++) v.noise('bandpass', 950 + 90 * i, 7, .022, (.5 + 1.5 * m) * vary(.3), { wait: .06 + i * (.1 - .05 * m) * vary(.25) }); },
    /* out of it: the grip pops open, a body turns away, and a deep breath */
    slip(v, m) { v.noise('bandpass', 1500, .8, .03, .6 + .6 * m).thump(170, 80, .07, .12 + .18 * m).noise('bandpass', 700, .8, .16, .15 + .25 * m, { wait: .06, rise: .05, to: 1200 }).noise('bandpass', 2100, 1.2, .3, .08 + .16 * m, { wait: .3, rise: .12, to: 1000 }); },
    /* something gives: one dull pop */
    snap(v, m) { v.noise('bandpass', 1500, 1.8, .025, 1 + 1.6 * m).thump(260, 84, .1, .25 + .4 * m).noise('lowpass', 700, .6, .05, .4 + .7 * m, { wait: .012 }).noise('bandpass', 1050, 2.5, .02, .5 + .7 * m, { wait: .04 }); },
    /* asleep: the last air goes out and an arm drops to the mat */
    limp(v, m) { v.noise('bandpass', 1000, 1, .4, .1 + .16 * m, { rise: .1, to: 420 }).thump(120, 60, .12, .18 + .2 * m, .5).noise('lowpass', 520, .6, .08, .35 + .5 * m, { wait: .5 }); },
    /* the hand on the mat that ends it */
    tap(v, m) { v.thump(200, 105, .07, .34 + .1 * m).noise('bandpass', 1200, .8, .035, 1 + .5 * m).noise('lowpass', 560, .6, .06, .5 + .3 * m); },
    /* thrown against the fence, or the ropes of a ring */
    fence(v, m) { v.thump(120, 60, .12, .25).noise('lowpass', 500, .6, .1, .35); for (let n = 0; n < 9; n++) { const w = n * .028 * vary(.5), g = Math.pow(.78, n); v.tone('triangle', (1500 + Math.random() * 2600), .05 + Math.random() * .07, .045 * g, { wait: w }).noise('bandpass', 3400, 3, .035, .16 * g, { wait: w }); } },
    ropes(v, m) { v.thump(120, 54, .2, .3).noise('lowpass', 420, .7, .16, .4).tone('triangle', 74, .3, .12).tone('triangle', 79, .26, .1, { wait: .05 }); },
    bell(v) { [[1, 1.8, .08], [2.01, 1.2, .05], [2.74, .9, .04], [3.76, .6, .03], [5.4, .3, .025]].forEach(([k, long, vol]) => v.tone('sine', 640 * k, long, vol)); v.noise('highpass', 3000, .6, .012, .15); },
    horn(v) { [[196, .045], [247, .04], [294, .035]].forEach(([f, vol]) => v.tone('sawtooth', f, .12, vol, { rise: .03, hold: .95 }).tone('square', f * 1.004, .12, vol * .45, { rise: .03, hold: .95 })); },
    clapper(v) { for (const w of [0, .22, .44]) v.noise('bandpass', 1750, 5, .035, .8, { wait: w }).thump(880, 620, .035, .11, w); }
  };
  const HALL = { miss: .03, scuffle: .05, slide: .04, settle: .08, rise: .06, tie: .07, pummel: .04, release: .05, reach: .04, choke: .08, joint: .08, squeeze: .05, creak: .06, slip: .07, snap: .3, limp: .12, block: .1, tap: .16, bell: .4, horn: .35, clapper: .4, fall: .3, crack: .4 };

  /* Puts one sound on a desk. Also used to check the sounds without playing them. */
  function make(D, name, { power = .5, pan = 0, wait = 0 } = {}) {
    const m = clamp(power, 0, 1);
    SOUNDS[name](voice(D, D.c.currentTime + .003 + wait, clamp(pan, -1, 1) * .5, HALL[name] != null ? HALL[name] : .08 + .22 * m), m);
  }
  /* A strike as the live view sees it: what was thrown, and whether it landed, was blocked or missed. */
  function strikes(s, q) {
    const size = clamp(s.pow / 9, .1, 1);
    if (!q.land) return [[q.how === 'miss' ? 'miss' : q.how === 'check' && s.type === 'kick' ? 'check' : 'block', size]];
    const m = force(q.shock), bone = s.type === 'knee' || s.type === 'elbow', name = bone ? 'bone' : s.type === 'kick' || s.type === 'spin' ? (s.tgt === 'legs' || m < .5 ? 'kick' : s.tgt === 'body' ? 'body' : 'kick') : s.tgt === 'head' ? 'head' : 'body';
    return m > .5 ? [[name, m], ['crack', (m - .5) * 2]] : [[name, m]];
  }

  /* ---------- playing ---------- */
  function wake() {
    clearTimeout(sleep);
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!on || !Ctx) return;
    try {
      if (!ctx) { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; ctx = new Ctx(); desk = mixer(ctx); }      // ambient: music from another app keeps playing
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch (e) { ctx = desk = null; }
    if (!active) rest();
  }
  /* Outside a fight the sound system sleeps, once the last sound has rung out. */
  function rest() { clearTimeout(sleep); sleep = setTimeout(() => { if (ctx && ctx.state === 'running' && (!active || !on || document.hidden)) ctx.suspend().catch(() => {}); }, 1500); }
  function play(name, opts = {}) {
    if (!on || muted || !desk || ctx.state !== 'running' || document.hidden) return;
    if (voices > 16 && !(opts.power > .5)) return;                                     // a flurry at 5×: the light ones give way
    voices++; setTimeout(() => voices--, 350);
    make(desk, name, opts);
  }
  const Sound = MMA.Sound = {
    SOUNDS, mixer, make, force, strikes, play,
    get on() { return on; },
    strike(s, q, pan) { for (const [name, power] of strikes(s, q)) play(name, { power, pan }); },
    /* Runs something without a sound, like skipping a round. */
    quiet(fn) { muted = true; try { return fn(); } finally { muted = false; } },
    fight(yes, F) { active = yes; if (stand) stand.close(); stand = null; hall = yes && F ? { sold: F.house.sold, cap: F.house.cap, names: F.f.map(x => x.short) } : null; if (yes) wake(); else rest(); },
    /* The people in the hall: how loud they are all the time (0 to 1, or nothing when the fight is paused), and what they do when something happens. */
    bed(level) {
      if (!stand && hall && level != null && on && MMA.CrowdSound.on && desk && ctx.state === 'running') stand = new MMA.CrowdSound.Stand(desk, hall);
      if (stand) stand.bed(level);
    },
    crowd(what, power, by) { if (stand && on && !muted && ctx.state === 'running' && !document.hidden) stand.react(what, power, by); },
    toggle() {
      on = !on;
      try { if (on) localStorage.removeItem(KEY); else localStorage.setItem(KEY, 'off'); } catch (e) { /* works until the page closes */ }
      if (on) wake(); else if (ctx) ctx.suspend().catch(() => {});
      label();
      if (on && ctx) ctx.resume().then(() => play('head', { power: .75 })).catch(() => {});
    }
  };
  function label() { for (const b of document.querySelectorAll('.sound-switch span')) b.textContent = on ? 'Turn sound off' : 'Turn sound on'; for (const b of document.querySelectorAll('.crowd-switch')) { b.hidden = !on; b.querySelector('span').textContent = MMA.CrowdSound.on ? 'Turn crowd noise off' : 'Turn crowd noise on'; } }
  /* Browsers stay silent until the first tap, and phones go silent again after a call. Any tap brings the sound back. */
  for (const type of ['click', 'keydown']) document.addEventListener(type, () => { if (on && (!ctx || active && ctx.state !== 'running')) wake(); }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (ctx) ctx.suspend().catch(() => {}); } else if (active) wake(); });
  for (const b of document.querySelectorAll('.sound-switch')) b.addEventListener('click', Sound.toggle);
  for (const b of document.querySelectorAll('.crowd-switch')) b.addEventListener('click', () => { MMA.CrowdSound.toggle(); label(); });
  label();
})(globalThis.MMA = globalThis.MMA || {});
