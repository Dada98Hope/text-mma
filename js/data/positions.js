/*
 * Every place a fight can be. "Top" (T) is whoever holds the advantage.
 * v     : how good the position is for T, 0 (even) to 10
 * at    : how the position reads inside a sentence
 * tl/bl : what each fighter is doing, shown on screen
 * st/sb : strikes available to T and B  [id, weight]
 * gnp   : how strike-friendly the position is for T;  pw : power multiplier for those strikes
 */
(function (MMA) {
  const P = (phase, name, at, v, tl, bl, st, sb, x = {}) =>
    Object.assign({ phase, name, at, v, tl, bl, st, sb, gnp: 1, pw: 1 }, x);
  const inside = [['clinchBody', 3], ['kneeThigh', 3], ['shoulder', 1.2], ['footStomp', 1], ['kneeBody', 2], ['dirtyHook', 1], ['elbow', .8]];
  const lite = [['kneeThigh', 2], ['footStomp', 1.5], ['clinchBody', 2], ['shoulder', 1]];

  MMA.POS = {
    stand: P('stand', 'Standing', 'space', 0, 'at range', 'at range', [], []),

    /* ---- clinch ---- */
    c_collar: P('clinch', 'Single collar tie', 'a collar tie', 1, 'collar tie', 'fighting the grip',
      [['dirtyHook', 4], ['shortUpper', 4], ['elbow', 3], ['kneeBody', 2], ['kneeHead', .7], ['clinchBody', 1]],
      [['dirtyHook', 2], ['clinchBody', 2], ['elbow', 1.5], ['kneeBody', 1]], { neutral: 1, gnp: 1.3 }),
    c_overunder: P('clinch', 'Over-under clinch', 'the over-under', 0, 'over-under', 'over-under', inside, inside, { neutral: 1, gnp: .8 }),
    c_underhook: P('clinch', 'Underhook, head inside', 'an underhook', 2, 'underhook, head inside', 'whizzer', inside, lite, { gnp: .8 }),
    c_dblunder: P('clinch', 'Double underhooks', 'double underhooks', 3.5, 'double underhooks', 'double overhooks', inside, lite, { gnp: .6 }),
    c_bodylock: P('clinch', 'Body lock', 'the body lock', 4.5, 'hands locked', 'hips back, defending', [['kneeThigh', 3], ['shoulder', 1], ['kneeBody', 1]], lite, { gnp: .4 }),
    c_plum: P('clinch', 'Double collar tie (Thai plum)', 'the Thai plum', 4, 'double collar tie', 'posture broken',
      [['kneeBody', 5], ['kneeHead', 3], ['elbow', 2.5], ['upElbowIn', 1.2]], [['clinchBody', 3], ['dirtyHook', 1]], { gnp: 1.9 }),
    c_fronthead: P('clinch', 'Standing front headlock', 'a standing front headlock', 3.5, 'front headlock', 'head trapped',
      [['kneeBody', 3], ['kneeHead', 2], ['shortUpper', 2]], [['clinchBody', 2]], { gnp: .9 }),
    c_back: P('clinch', 'Rear waistlock', 'the rear waistlock', 6, 'behind, hands locked', 'fighting the hands',
      [['kneeThigh', 4], ['dirtyHook', 2]], [['elbow', .6]], { gnp: .5 }),
    c_single: P('clinch', 'Standing single leg', 'the single leg', 3, 'has the leg', 'on one leg, whizzer in',
      [['clinchBody', 1]], [['dirtyHook', 3], ['elbow', 2.5], ['clinchBody', 1]], { gnp: .2 }),
    c_hips: P('clinch', 'In on the hips', 'deep on the hips', 3.2, 'driving the double', 'wide base, hips back',
      [['clinchBody', 1]], [['elbow', 2.5], ['dirtyHook', 2]], { gnp: .2 }),
    c_bicep: P('clinch', 'Collar and elbow', 'the collar-and-elbow tie', .8, 'collar and biceps', 'hand fighting',
      [['dirtyHook', 3], ['upElbowIn', 1.4], ['elbow', 2], ['kneeBody', 2.4], ['shortUpper', 2]],
      [['dirtyHook', 2], ['kneeBody', 1.4], ['elbow', 1], ['clinchBody', 1.4]], { neutral: 1, gnp: 1.1 }),
    c_russian: P('clinch', 'Two-on-one (Russian tie)', 'the two-on-one', 2.4, 'two-on-one, arm trapped', 'arm tied up',
      [['shoulder', 2.4], ['kneeThigh', 3], ['kneeBody', 1.2], ['footStomp', 1]], [['dirtyHook', 2], ['kneeThigh', 1.5]], { gnp: .5 }),
    c_wrist: P('clinch', 'Head and wrist control', 'head position, wrist pinned', 2.8, 'wrist pinned, head under the chin', 'one hand trapped',
      [['clinchBody', 3], ['kneeThigh', 4], ['shoulder', 2], ['footStomp', 1.6], ['dirtyHook', 1.6]], [['kneeThigh', 2], ['clinchBody', 1.4], ['footStomp', 1]], { gnp: .9 }),
    c_headarm: P('clinch', 'Standing head and arm', 'the standing head and arm', 2.8, 'head and arm locked', 'arm across the neck',
      [['kneeBody', 2.4], ['kneeThigh', 2]], [['clinchBody', 2], ['kneeThigh', 1.4]], { gnp: .5 }),
    c_caught: P('clinch', 'Caught kick', 'the caught kick', 2.5, 'holding the leg', 'hopping on one leg',
      [['heldPunch', 4], ['heldSweep', 1.6]], [['dirtyHook', 1.6], ['hopPunch', 2]], { gnp: 1.5 }),
    c_pack: P('clinch', 'On the back, standing', 'the back, both hooks in', 7.6, 'on the back, hooks in', 'standing, carrying the weight',
      [['dirtyHook', 3]], [['elbow', .4]], { gnp: .5 }),

    /* ---- ground ---- */
    g_standover: P('ground', 'Standing over', 'open space, standing over', 3, 'standing over', 'on the back, feet up',
      [['gThigh', 4], ['gDive', 2.4], ['gLeap', 1.2], ['soccerKick', 1.6], ['stomp', 1.6]], [['upkick', 3]], { gnp: .9 }),
    g_closed: P('ground', 'Closed guard', 'full guard', 2, 'inside the guard', 'closed guard',
      [['gPunch', 4], ['gBody', 4], ['gElbow', 2.4], ['gPower', 1], ['gHammer', 1], ['gKneeThigh', 1]], [['bPunch', 2], ['bElbow', 2], ['bHeel', 2], ['bUpElbow', .8]], { gnp: .85, pw: .72, guard: 1 }),
    g_open: P('ground', 'Open guard', 'open guard', 2.2, 'postured in the guard', 'open guard, hips active',
      [['gPower', 3], ['gStack', 1.4], ['gDive', 1.5], ['gPunch', 2], ['gBody', 2], ['gElbow', 1]], [['upkick', 1.4], ['bPunch', 2], ['bHeel', 1.5]], { gnp: .9, pw: .85, guard: 1 }),
    g_butterfly: P('ground', 'Butterfly guard', 'butterfly guard', 1.8, 'pressuring the hooks', 'butterfly hooks in',
      [['gPunch', 3], ['gElbow', 1.5], ['gBody', 2]], [['bPunch', 3], ['bElbow', 1.5]], { gnp: .7, pw: .8, guard: 1 }),
    g_high: P('ground', 'High guard', 'the high guard', .8, 'posture broken', 'legs up high, arm trapped',
      [['gBody', 3], ['gForearm', 1]], [['bElbow', 4], ['bPunch', 2]], { gnp: .35, pw: .7, guard: 1 }),
    g_hq: P('ground', 'Headquarters, mid-pass', 'headquarters, halfway through the pass', 3.2, 'one shin pinned, knee in the middle', 'one leg pinned, hands on the knees',
      [['gPower', 4], ['gStack', 2], ['gThigh', 1], ['gBody', 1]], [['upkick', .6], ['bPunch', 1]], { gnp: .9, pw: .9, guard: 1 }),
    g_shield: P('ground', 'Half guard, knee shield', 'the knee shield', 3, 'leaning on the shin', 'knee shield, framing',
      [['gPunch', 4], ['gPower', 2], ['gElbow', 1.6], ['gBody', 2]], [['bPunch', 2.4], ['bElbow', 1.4]], { gnp: .85, pw: .8, guard: 1 }),
    g_dogfight: P('ground', 'Dogfight', 'the dogfight', 2, 'whizzer, hips heavy', 'underhook, up on the knees',
      [['gPunch', 3], ['gHammer', 1.4]], [['bRibs', 2]], { gnp: .5, pw: .8 }),
    g_knees: P('ground', 'Both on the knees', 'a tie-up on the knees', .4, 'on the knees, tied up', 'on the knees, tied up',
      [['gPunch', 2], ['gBody', 2]], [['gPunch', 2], ['gBody', 2]], { neutral: 1, gnp: .5, pw: .8 }),
    g_half: P('ground', 'Half guard', 'half guard', 4, 'heavy on top', 'half guard',
      [['gPunch', 4], ['gElbow', 3.5], ['gBody', 2], ['gHammer', 2], ['gPower', 1.4], ['gForearm', 1.6]], [['bPunch', 2], ['bElbow', 1], ['bRibs', 1]], { gnp: 1, pw: .85, guard: 1 }),
    g_seated: P('ground', 'Seated on the fence', 'a tight ride on the {fence}', 3.5, 'on the hips, legs trapped', 'sitting, back on the {fence}',
      [['gPunch', 4], ['gHammer', 2], ['gElbow', 2], ['gBody', 2]], [['bElbow', 2], ['bPunch', 2]], { gnp: .9, pw: .8 }),
    g_side: P('ground', 'Side control', 'side control', 6, 'side control', 'pinned, framing',
      [['gElbow', 4], ['gPunch', 3], ['gKneeBody', 3], ['gKneeHead', 3], ['gBody', 1.5], ['gForearm', 1.4]], [['bPunch', 1]], { gnp: .9, pw: .9 }),
    g_kesa: P('ground', 'Scarf hold (kesa gatame)', 'the scarf hold', 5.5, 'head and arm wrapped', 'head trapped',
      [['gPunch', 5], ['gHammer', 1]], [['bPunch', 1], ['bHeel', .6]], { gnp: .9, pw: .8 }),
    g_ns: P('ground', 'North-south', 'north-south', 5.5, 'chest to chest, reversed', 'smothered',
      [['gBody', 3], ['gKneeHead', 6], ['gPunch', 2]], [['bHeel', 1]], { gnp: .6, pw: .85 }),
    g_kob: P('ground', 'Knee on belly', 'knee on belly', 6.6, 'knee across the belly', 'pushing the knee',
      [['gPower', 5], ['gHammer', 2], ['gElbow', 2]], [['bPunch', 1]], { gnp: 1.5, pw: 1 }),
    g_threeq: P('ground', 'Three-quarter mount', 'three-quarter mount', 7.2, 'nearly mounted, one foot caught', 'holding on to the last foot',
      [['gPunch', 3], ['gElbow', 4], ['gForearm', 2], ['gHammer', 1.4]], [['bPunch', 1]], { gnp: 1.05, pw: .95 }),
    g_highmount: P('ground', 'High mount', 'the high mount', 9.4, 'knees under the armpits', 'elbows pinned up high',
      [['gPower', 5], ['gElbow', 5], ['gHammer', 2]], [], { gnp: 1.7, pw: 1.12 }),
    g_mount: P('ground', 'Full mount', 'full mount', 9, 'mounted', 'flat on the back',
      [['gPower', 4], ['gElbow', 5], ['gPunch', 3], ['gHammer', 2]], [['bPunch', 1]], { gnp: 1.5, pw: 1.12 }),
    g_back: P('ground', 'Back control, hooks in', 'back control', 9.3, 'on the back, both hooks', 'two-on-one, hand fighting',
      [['gPunch', 5], ['gHammer', 2]], [['bElbow', .5]], { gnp: .65, pw: .75 }),
    g_bodytri: P('ground', 'Back control, body triangle', 'the body triangle', 9.8, 'body triangle locked', 'squeezed, hand fighting',
      [['gPunch', 5], ['gHammer', 2]], [['bElbow', .5]], { gnp: .6, pw: .75 }),
    g_hook: P('ground', 'Back control, one hook', 'the seat belt with one hook in', 7.4, 'seat belt, one hook', 'fighting the second hook',
      [['gPunch', 5], ['gHammer', 2.4], ['gKneeThigh', 1.4]], [['bElbow', .4]], { gnp: .9, pw: .82 }),
    g_flat: P('ground', 'Back control, flat out', 'back control, flattened out', 9.9, 'hips driving down, hooks in', 'belly down, no base',
      [['gPower', 4], ['gPunch', 4], ['gHammer', 3], ['gElbow', 2]], [], { gnp: 2, pw: 1.02 }),
    g_wrist: P('ground', 'Wrist ride', 'the wrist ride', 6.4, 'riding the hips, wrist trapped', 'one hand to post with',
      [['gPunch', 6], ['gHammer', 3], ['gKneeThigh', 1]], [], { gnp: 1.5, pw: .92 }),
    g_crucifix: P('ground', 'Crucifix', 'the crucifix', 9.2, 'both arms trapped', 'no hands to defend',
      [['gReverse', 5], ['gElbow', 3], ['gPunch', 4], ['gHammer', 2]], [], { gnp: 2, pw: 1 }),
    g_turtle: P('ground', 'Turtle', 'top position on the turtle', 5.5, 'riding on top', 'turtled up',
      [['gPunch', 4], ['gHammer', 2.5], ['gBody', 2], ['gKneeBody', 2], ['gKneeHead', 3], ['gPower', 1]], [], { gnp: 1.1, pw: .9 }),
    g_fronthead: P('ground', 'Front headlock', 'the front headlock', 4.6, 'sprawled on the head', 'on the knees, head trapped',
      [['gKneeHead', 6], ['gPunch', 2], ['gBody', 2], ['gKneeBody', 1.5]], [], { gnp: .7, pw: .9 }),
    g_legs: P('ground', 'Leg entanglement (ashi garami)', 'a leg entanglement', .5, 'attacking the legs', 'hiding the heel',
      [['gPunch', 1], ['gThigh', 1]], [['gPunch', 3], ['gHammer', 2]], { neutral: 1, gnp: .5, pw: .8 }),
    g_saddle: P('ground', 'Saddle (inside sankaku)', 'the saddle', 5, 'knee line trapped', 'leg trapped, heel exposed',
      [['gPunch', .5]], [['gPunch', 3], ['gHammer', 2]], { gnp: .2, pw: .8 })
  };
  for (const id in MMA.POS) MMA.POS[id].id = id;
  /* The fighter underneath faces away or has no hands free, so punches are covered, not tied up. */
  for (const id of ['g_turtle', 'g_fronthead', 'g_hook', 'g_back', 'g_bodytri', 'g_flat', 'g_wrist', 'g_crucifix', 'g_highmount']) MMA.POS[id].covered = 1;

  /*
   * What is going on while both are standing apart. It lasts a few seconds and belongs to one fighter.
   * name : shown after "Standing, ";  a/d : what each fighter is doing
   * hit/take : landing bonus for the owner, and for the other fighter;  grab : tie-ups and shots come easier
   */
  MMA.LOOKS = {
    angle:  { name: 'dominant angle', a: 'lead foot outside', d: 'turning to square up', hit: .26, take: -.2, grab: 1.1 },
    hands:  { name: 'hand fighting', a: 'controlling the lead hand', d: 'fighting for the lead hand', hit: .08, take: -.04, grab: 1.7 },
    level:  { name: 'low stance', a: 'threatening the shot', d: 'hands low, hips back', hit: .12, take: 0, grab: 1.45 },
    shell:  { name: 'high guard', a: 'working around the guard', d: 'shelled up behind the gloves', hit: 0, take: -.3, grab: 1.3, head: -.32, body: .38 }
  };
})(globalThis.MMA = globalThis.MMA || {});
