/*
 * Balance knobs, kept in one place. Run `node tools/simulate.js` after changing any of them.
 * Reference points: UFC fights average roughly 45-50% decisions, 30-35% KO/TKO, 18-20% subs,
 * ~45% strike accuracy, ~35-38% takedown accuracy, 1-1.5 takedowns and ~0.3 knockdowns per fighter per 15:00.
 */
(function (MMA) {
  MMA.TUNE = {
    skillGap: 30,      // bigger = more upsets. Skill difference is divided by this in every contest
    subGap: 7.5,       // same idea, inside a locked submission
    subDrift: -4,     // how fast a locked submission slips away on its own
    ko: 22.5, kd: 15.8, rock: 11.8,   // head-shot thresholds for an average fresh chin
    body: 18.5,        // body-shot knockdown threshold
    groundPow: .82,     // scales ground strike damage
    groundStop: 27,    // unanswered damage before the referee stops ground and pound
    standStop: 29,
    combo: { more: .17, bail: .2 },     // how readily a landed combination grows, and how often a missed one is cut short
    shoot: .28, clinch: .24,           // how often fighters try to change the fight
    standup: 2.3,      // bonus to getting back to the feet
    lopsided: 13,     // round margin that earns a 10-8
    /* Breath per second. What comes back standing, tied up and on the mat, then what it costs to be held: a base for
       each place, and more the worse the position is. `fade` is the stamina below which skills start to slip,
       and below `crawl` a fighter does everything slower, so what is left lasts longer. `stuff` is the defender's share of a takedown,
       `top` what it takes to hold somebody down, and `stool` the share of the gap that a minute of rest gives back. */
    gas: { stand: .095, clinch: .02, ground: .024, heldClinch: .05, heldGround: .082, worse: .0085, fade: 72, crawl: 40, stuff: .3, top: .38, stool: .45 },
    /* How quickly bodies show damage. The last five are chances per point of force. */
    injury: { swell: 1.12, bruise: 1.5, cut: .0045, tear: .02, hand: .0022, nose: .006, bloody: .0026, mouth: .0017, ribs: .014, leg: .009, shin: .0022 }
  };
})(globalThis.MMA = globalThis.MMA || {});
