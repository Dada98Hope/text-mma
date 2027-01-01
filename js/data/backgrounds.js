/*
 * bias    : sub-stat offsets (re-centred to zero per category, see stats.js)
 * tempo   : how often the fighter leads
 * range   : preferred distance, 'pocket' | 'kicking' | 'outside'
 * plan    : instinct toward striking, clinch, takedown, and pulling guard
 * strikes : multipliers by strike id or strike type when choosing combinations
 * tds     : multipliers by takedown family
 * gnp/sub : appetite for ground strikes and submissions
 * shoots  : optional multiplier for shooting from range;  enters : same for closing to a clinch
 * grips   : where the fighter tends to land when entering a clinch
 */
(function (MMA) {
  MMA.BACKGROUNDS = {
    boxing: {
      name: 'Boxing', blurb: 'Hands first. Works the pocket behind a jab, slips and counters, and goes to the body. Rarely kicks and hates being held.',
      typical: { strike: 86, clinch: 68, grapple: 68, ground: 62, sub: 57, iq: 76, chin: 78, cardio: 77 },
      bias: { strike: { power: 6, speed: 7, accuracy: 4, kicks: -26, block: 0, evade: 4, feint: 3, footwork: 1 },
        clinch: { control: -2, pummel: 0, knees: -14, elbows: -6, dirtyBoxing: 22, throws: -12, balance: 2, breaks: 12 },
        grapple: { shot: -12, chain: -10, drive: -4, sprawl: 14, scramble: 4, matReturn: -8, cage: 2 },
        ground: { control: -2, gnp: 14, passing: -8, guard: -4, sweeps: -8, escapes: 5, backTake: -8 },
        sub: { setup: -6, chokes: 2, arms: -4, legs: -8, finish: -2, defense: 10 },
        iq: { read: 6, selection: 2, pace: 0, composure: 2, ringcraft: 4, adapt: 0 },
        chin: { jaw: 4, recovery: 4, body: 4, legs: -14, skin: 0, heart: 2 },
        cardio: { tank: 2, striking: 8, grappling: -14, breathing: 2, corner: 2, late: 0 } },
      tempo: 1.12, range: 'pocket', plan: { strike: 20, clinch: -4, td: -18, pull: 0 },
      strikes: { punch: 1.5, kick: 0.16, knee: 0.4, elbow: 0.5, spin: 0.15, bodyHook: 1.9, bodyJab: 1.5, blitz: 0.3, dirtyHook: 2.2, shortUpper: 2, shovel: 1.8, gazelle: 1.6, casting: .5 },
      tds: { shot: 0.8, trip: 0.6, throw: 0.2, body: 1 }, gnp: 1.3, sub: 0.4, grips: { c_collar: 3, c_overunder: 3, c_bicep: 2 } },

    kickboxing: {
      name: 'Kickboxing', blurb: 'Hands into kicks. Strings long combinations that finish with the low kick or head kick, and wins on volume at mid range.',
      typical: { strike: 85, clinch: 68, grapple: 69, ground: 62, sub: 57, iq: 79, chin: 78, cardio: 76 },
      bias: { strike: { power: 6, speed: 6, accuracy: 9, kicks: 10, block: 3, evade: 6, feint: -9, footwork: 3 },
        clinch: { control: -4, pummel: -4, knees: 16, elbows: -8, dirtyBoxing: 6, throws: -12, balance: 4, breaks: 14 },
        grapple: { shot: -12, chain: -10, drive: -6, sprawl: 22, scramble: 4, matReturn: -8, cage: 0 },
        ground: { control: -2, gnp: 12, passing: -8, guard: -4, sweeps: -8, escapes: 10, backTake: -8 },
        sub: { setup: -6, chokes: 2, arms: -4, legs: -6, finish: -2, defense: 10 },
        iq: { read: 2, selection: 4, pace: 0, composure: 0, ringcraft: 2, adapt: 0 },
        chin: { jaw: 5, recovery: 1, body: 2, legs: 4, skin: -6, heart: -2 },
        cardio: { tank: 0, striking: 8, grappling: -12, breathing: 2, corner: 2, late: 0 } },
      tempo: 1.15, range: 'kicking', plan: { strike: 20, clinch: -4, td: -18, pull: 0 },
      strikes: { punch: 1.1, kick: 1.35, knee: 1, elbow: 0.3, spin: 0.9, lowKick: 1.7, calfKick: 1.4, headKick: 1.3, teep: 0.7, switchKick: 1.4, switchHigh: 1.2, axeKick: 1 },
      tds: { shot: 0.8, trip: 0.8, throw: 0.2, body: 1 }, gnp: 1.2, sub: 0.4, grips: { c_collar: 3, c_overunder: 3, c_bicep: 2 } },

    muaythai: {
      name: 'Muay Thai', blurb: 'Eight limbs. Teeps and heavy round kicks outside, then the plum, knees and elbows once the fight gets close.',
      typical: { strike: 82, clinch: 81, grapple: 66, ground: 62, sub: 56, iq: 74, chin: 80, cardio: 76 },
      bias: { strike: { power: 7, speed: -1, accuracy: 7, kicks: 13, block: 9, evade: -3, feint: -16, footwork: -4 },
        clinch: { control: 8, pummel: 0, knees: 14, elbows: 14, dirtyBoxing: -8, throws: -4, balance: 9, breaks: -6 },
        grapple: { shot: -14, chain: -10, drive: -4, sprawl: 17, scramble: 2, matReturn: -6, cage: 6 },
        ground: { control: -2, gnp: 14, passing: -8, guard: -4, sweeps: -8, escapes: 11, backTake: -8 },
        sub: { setup: -6, chokes: 4, arms: -4, legs: -8, finish: -2, defense: 8 },
        iq: { read: 2, selection: 2, pace: 0, composure: 8, ringcraft: 0, adapt: -4 },
        chin: { jaw: 3, recovery: 0, body: 4, legs: 8, skin: -10, heart: 0 },
        cardio: { tank: 0, striking: 4, grappling: -4, breathing: -2, corner: 2, late: 0 } },
      tempo: 1.05, range: 'kicking', plan: { strike: 14, clinch: 16, td: -18, pull: 0 },
      strikes: { punch: 0.8, kick: 1.5, knee: 1.7, elbow: 2, spin: 0.35, teep: 2.2, lowKick: 1.5, bodyKick: 1.8, blitz: 0.4, switchKick: 1.6, stepKnee: 2, upElbow: 1.6, thighTeep: 1.5, axeKick: .3, hookKick: .2 },
      tds: { shot: 0.5, trip: 1.8, throw: 0.4, body: 0.8 }, gnp: 1.3, sub: 0.4, grips: { c_plum: 3, c_collar: 4, c_bicep: 2.5, c_overunder: 1.5 } },

    wrestling: {
      name: 'Wrestling', blurb: 'Decides where the fight happens. Level changes, chain takedowns against the fence, mat returns and grinding top pressure.',
      typical: { strike: 71, clinch: 72, grapple: 88, ground: 74, sub: 57, iq: 71, chin: 75, cardio: 77 },
      bias: { strike: { power: 3, speed: -1, accuracy: -6, kicks: -8, block: 1, evade: -1, feint: 2, footwork: 1 },
        clinch: { control: 8, pummel: 9, knees: -8, elbows: -8, dirtyBoxing: 4, throws: 2, balance: 4, breaks: -2 },
        grapple: { shot: 2, chain: 1, drive: 1, sprawl: -7, scramble: -2, matReturn: 1, cage: 1 },
        ground: { control: 4, gnp: 3, passing: -1, guard: -5, sweeps: -4, escapes: 3, backTake: 1 },
        sub: { setup: -4, chokes: 6, arms: -4, legs: -12, finish: 4, defense: 8 },
        iq: { read: -2, selection: 0, pace: 4, composure: 2, ringcraft: 4, adapt: 0 },
        chin: { jaw: -4, recovery: 0, body: 0, legs: -4, skin: 0, heart: 6 },
        cardio: { tank: 2, striking: -8, grappling: 8, breathing: -4, corner: 0, late: 2 } },
      tempo: 1.0, range: 'kicking', plan: { strike: -2, clinch: 4, td: 17, pull: 0 },
      strikes: { punch: 1.3, kick: 0.5, knee: 0.8, elbow: 0.7, spin: 0.2, overhand: 2.4, jab: 1.2, casting: 1.8, axeKick: .3, hookKick: .3 },
      tds: { shot: 1.8, trip: 0.8, throw: 0.5, body: 1.3 }, gnp: 1.1, sub: 0.7, grips: { c_underhook: 4, c_dblunder: 1.6, c_overunder: 3, c_russian: 1.4 } },

    bjj: {
      name: 'BJJ', blurb: 'Dangerous from anywhere on the mat, including the bottom. Hunts the back, chains submissions, and will pull guard to get there.',
      typical: { strike: 60, clinch: 62, grapple: 65, ground: 75, sub: 82, iq: 67, chin: 74, cardio: 76 },
      bias: { strike: { power: 0, speed: -2, accuracy: 0, kicks: 4, block: 3, evade: 3, feint: 0, footwork: 0 },
        clinch: { control: 6, pummel: 6, knees: 0, elbows: -6, dirtyBoxing: -6, throws: 2, balance: 0, breaks: -4 },
        grapple: { shot: 7, chain: 6, drive: -9, sprawl: -4, scramble: 10, matReturn: 0, cage: -8 },
        ground: { control: 0, gnp: -18, passing: 5, guard: 5, sweeps: 4, escapes: 2, backTake: 8 },
        sub: { setup: 4, chokes: 4, arms: 2, legs: 2, finish: 0, defense: 2 },
        iq: { read: 0, selection: 2, pace: 0, composure: 4, ringcraft: -6, adapt: 2 },
        chin: { jaw: -2, recovery: 0, body: 2, legs: -2, skin: 0, heart: 4 },
        cardio: { tank: 0, striking: -10, grappling: 8, breathing: 2, corner: 0, late: 0 } },
      tempo: 1.0, range: 'kicking', plan: { strike: -8, clinch: 4, td: 16, pull: 1 },
      strikes: { punch: 1, kick: 1.1, knee: 0.9, elbow: 0.6, spin: 0.4 },
      tds: { shot: 1.4, trip: 1, throw: 0.4, body: 1.4 }, gnp: 0.7, sub: 1.9, grips: { c_overunder: 3, c_underhook: 3, c_collar: 2, c_russian: 1 } },

    judo: {
      name: 'Judo', blurb: 'Wants a grip. Turns over-unders and body locks into hip throws, reaps and trips, then lands in side control or scarf hold.',
      typical: { strike: 69, clinch: 85, grapple: 72, ground: 72, sub: 64, iq: 70, chin: 77, cardio: 74 },
      bias: { strike: { power: 6, speed: -2, accuracy: 0, kicks: -8, block: 2, evade: -2, feint: 0, footwork: 2 },
        clinch: { control: 4, pummel: 4, knees: -6, elbows: -8, dirtyBoxing: 0, throws: 8, balance: 5, breaks: -8 },
        grapple: { shot: -10, chain: 0, drive: 6, sprawl: 2, scramble: 2, matReturn: 4, cage: -2 },
        ground: { control: 7, gnp: 0, passing: 0, guard: -4, sweeps: -4, escapes: 0, backTake: 0 },
        sub: { setup: 0, chokes: 0, arms: 10, legs: -14, finish: 4, defense: 2 },
        iq: { read: 4, selection: 0, pace: -2, composure: 4, ringcraft: -2, adapt: 0 },
        chin: { jaw: 2, recovery: 0, body: 2, legs: -6, skin: 0, heart: 2 },
        cardio: { tank: -2, striking: -4, grappling: 6, breathing: 0, corner: 0, late: 0 } },
      tempo: 0.95, range: 'pocket', plan: { strike: -8, clinch: 24, td: 16, pull: 0 },
      strikes: { punch: 1.2, kick: 0.6, knee: 0.8, elbow: 0.6, spin: 0.3, overhand: 1.6 },
      shoots: 0.15, enters: 2.3, tds: { shot: 0.2, trip: 1.4, throw: 3.4, body: 0.7 }, gnp: 0.9, sub: 1.2, grips: { c_overunder: 5, c_collar: 2, c_bicep: 2, c_underhook: 2, c_headarm: .7 } },

    karate: {
      name: 'Karate', blurb: 'Lives on the edge of range. Bounces, feints and blitzes in on a straight line, with side kicks and spinning attacks as answers.',
      typical: { strike: 86, clinch: 62, grapple: 71, ground: 62, sub: 56, iq: 84, chin: 75, cardio: 78 },
      bias: { strike: { power: 9, speed: 8, accuracy: 13, kicks: 6, block: -4, evade: 16, feint: 0, footwork: 14 },
        clinch: { control: -6, pummel: -4, knees: 6, elbows: -4, dirtyBoxing: -4, throws: 2, balance: 4, breaks: 20 },
        grapple: { shot: -8, chain: -10, drive: -6, sprawl: 23, scramble: 6, matReturn: -8, cage: -4 },
        ground: { control: -2, gnp: 10, passing: -8, guard: -4, sweeps: -6, escapes: 18, backTake: -6 },
        sub: { setup: -6, chokes: 0, arms: -2, legs: -4, finish: -2, defense: 10 },
        iq: { read: 10, selection: 2, pace: 2, composure: 0, ringcraft: 2, adapt: 0 },
        chin: { jaw: 8, recovery: 3, body: 0, legs: 0, skin: 0, heart: 0 },
        cardio: { tank: 2, striking: 4, grappling: -10, breathing: 6, corner: 0, late: -2 } },
      tempo: 1.14, range: 'outside', plan: { strike: 20, clinch: -14, td: -14, pull: 0 },
      strikes: { punch: 0.9, kick: 1.3, knee: 0.7, elbow: 0.2, spin: 2.2, blitz: 4, sideKick: 5, frontKickHead: 2, lowKick: 0.7, hookKick: 2.5, axeKick: 1.5, spinSide: 1.2, gazelle: 1.6 },
      tds: { shot: 0.8, trip: 1.3, throw: 0.5, body: 0.6 }, gnp: 1.1, sub: 0.4, grips: { c_collar: 2, c_overunder: 4 } }
  };
})(globalThis.MMA = globalThis.MMA || {});
