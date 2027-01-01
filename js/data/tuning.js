/*
 * Balance knobs, kept in one place. Run `node tools/simulate.js` after changing any of them.
 * Reference points: UFC fights average roughly 45-50% decisions, 30-35% KO/TKO, 18-20% subs,
 * ~45% strike accuracy, ~35-38% takedown accuracy, 1-1.5 takedowns and ~0.3 knockdowns per fighter per 15:00.
 */
(function (MMA) {
  MMA.TUNE = {
    skillGap: 30,      // bigger = more upsets. Skill difference is divided by this in every contest
    subGap: 7.5,       // same idea, inside a locked submission
    subDrift: -3.6,    // how fast a locked submission slips away on its own
    ko: 22.5, kd: 15.8, rock: 11.8,   // head-shot thresholds for an average fresh chin
    body: 18.5,        // body-shot knockdown threshold
    groundPow: .88,     // scales ground strike damage
    groundStop: 27,    // unanswered damage before the referee stops ground and pound
    standStop: 29,
    shoot: .34, clinch: .27,          // how often fighters try to change the fight
    standup: 1.2,      // bonus to getting back to the feet
    lopsided: 13,     // round margin that earns a 10-8
    /* How quickly bodies show damage. The last five are chances per point of force. */
    injury: { swell: 1.12, bruise: 1.5, cut: .0045, tear: .02, hand: .0022, nose: .006, bloody: .0026, mouth: .0017, ribs: .014, leg: .009, shin: .0022 }
  };
})(globalThis.MMA = globalThis.MMA || {});
