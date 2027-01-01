/*
 * The eight main stats and the sub-stats the engine actually reads.
 *
 * A sub-stat starts as main stat + a background offset. Offsets in a category
 * always sum to zero, so the main stat is the average of its sub-stats.
 * Values set by hand on the setup screen arrive as `subs: { strike: { power: 88 } }`
 * in a fighter's config and replace the derived ones.
 *
 * `node tools/simulate.js substats` measures what each one is worth.
 */
(function (MMA) {
  MMA.STATS = [
    { key: 'strike', label: 'Strike', hint: 'Punches and kicks at range', subs: {
      power: 'Power', speed: 'Hand speed', accuracy: 'Accuracy', kicks: 'Kicks',
      block: 'Block', evade: 'Evade', feint: 'Feint', footwork: 'Footwork' } },
    { key: 'clinch', label: 'Clinch', hint: 'Ties, knees, elbows, throws', subs: {
      control: 'Tie-up control', pummel: 'Pummeling', knees: 'Knees', elbows: 'Elbows',
      dirtyBoxing: 'Dirty boxing', throws: 'Throws and trips', balance: 'Balance', breaks: 'Breaking away' } },
    { key: 'grapple', label: 'Grapple', hint: 'Shots, sprawls, scrambles', subs: {
      shot: 'Shot', chain: 'Chain wrestling', drive: 'Drive and lift', sprawl: 'Sprawl',
      scramble: 'Scramble', matReturn: 'Mat return', cage: 'Cage wrestling' } },
    { key: 'ground', label: 'Ground', hint: 'Passing, guard, ground and pound', subs: {
      control: 'Top control', gnp: 'Ground and pound', passing: 'Guard passing', guard: 'Guard retention',
      sweeps: 'Sweeps', escapes: 'Escapes', backTake: 'Back takes' } },
    { key: 'sub', label: 'Sub', hint: 'Finishing and defending submissions', subs: {
      setup: 'Setups', chokes: 'Chokes', arms: 'Arm locks', legs: 'Leg locks',
      finish: 'Finishing squeeze', defense: 'Submission defense' } },
    { key: 'iq', label: 'IQ', hint: 'Reads, pacing, game plan', subs: {
      read: 'Reading attacks', selection: 'Shot selection', pace: 'Pacing',
      composure: 'Composure', ringcraft: 'Ringcraft', adapt: 'Adjustments' } },
    { key: 'chin', label: 'Chin', hint: 'Taking damage and staying in the fight', subs: {
      jaw: 'Punch resistance', recovery: 'Shaking it off', body: 'Body toughness',
      legs: 'Leg toughness', skin: 'Cut resistance', heart: 'Heart' } },
    { key: 'cardio', label: 'Cardio', hint: 'Stamina and how long it lasts', subs: {
      tank: 'Gas tank', striking: 'Striking endurance', grappling: 'Grappling endurance',
      breathing: 'Breathing between exchanges', corner: 'Recovery between rounds', late: 'Performing tired' } }
  ];

  MMA.deriveSubs = function (main, background, overrides = {}) {
    const bias = MMA.BACKGROUNDS[background].bias, out = {};
    for (const stat of MMA.STATS) {
      const level = main[stat.key] != null ? main[stat.key] : 75;
      const keys = Object.keys(stat.subs), b = bias[stat.key] || {};
      const mean = keys.reduce((s, k) => s + (b[k] || 0), 0) / keys.length;
      out[stat.key] = {};
      for (const k of keys) {
        const given = overrides[stat.key] && overrides[stat.key][k];
        out[stat.key][k] = given != null ? given
          : MMA.clamp(Math.round(level + (b[k] || 0) - mean), 1, 100);
      }
    }
    return out;
  };
})(globalThis.MMA = globalThis.MMA || {});
