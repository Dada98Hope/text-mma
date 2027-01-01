/*
 * from : positions it can start in ('stand' means from range)
 * fam  : 'shot' | 'trip' | 'throw' | 'body' (style preference bucket)
 * land : where it ends up  [position, weight]
 * no   : what happens when stopped  [outcome, weight]; 'stay', 'stand', a position id,
 *        '-id' = defender on top there, 'rev' = countered, defender lands on top
 * slam : impact when it lands
 */
(function (MMA) {
  const T = (fam, name, from, base, w, cost, att, def, land, no, go, ok, bad, x = {}) =>
    Object.assign({ fam, name, from, base, w, cost, att, def, land, no, go, ok, bad, slam: 0 }, x);
  const guardLand = [['g_closed', 5], ['g_half', 4], ['g_open', 1.5], ['g_side', 1.5], ['g_butterfly', .8]];
  const shotFail = [['c_single', 2.6], ['c_hips', 2], ['stand', 4], ['-g_fronthead', 1.8], ['c_overunder', 1.8]];

  MMA.TAKEDOWNS = {
    double: T('shot', 'double leg', ['stand'], -1.0, 5, 2.6, 'grapple.shot', 'grapple.sprawl', guardLand, shotFail,
      ['{a} changes levels and shoots a double leg.', '{a} ducks under and drives for the double.', '{a} drops in on a power double.'],
      ['{a} runs right through the double leg and puts {d} down.', '{a} gets both legs, cuts the corner and finishes the double.', 'Clean penetration step from {a}. {d} is planted on the canvas.'],
      ['{d} sprawls hard on the double leg.', '{d} gets the hips back in time and stuffs it.', '{d} pushes the head down and circles out of the shot.'], { slam: 1 }),
    single: T('shot', 'single leg', ['stand'], -1.1, 4.4, 2.3, 'grapple.shot', 'grapple.sprawl', guardLand,
      [['c_single', 5], ['stand', 4], ['-g_fronthead', 1.3], ['c_overunder', 1.4]],
      ['{a} reaches in for a single leg.', '{a} shoots for the lead leg.', '{a} snatches at the single.'],
      ['{a} picks up the single and dumps {d} to the mat.', '{a} gets the leg up, kicks out the other one, and {d} goes down.'],
      ['{d} limp-legs out of the single.', '{d} pulls the leg free and backs off.', '{d} posts on the head and shakes {a} off the leg.']),
    highCrotch: T('shot', 'high crotch', ['stand'], -1.15, 2, 2.5, 'grapple.shot', 'grapple.sprawl', [['g_half', 4], ['g_side', 3], ['g_closed', 3]], shotFail,
      ['{a} shoots a high crotch with the head outside.'],
      ['{a} lifts on the high crotch, turns the corner and dumps {d}.'],
      ['{d} squares the hips and the high crotch goes nowhere.'], { slam: 2 }),
    ankle: T('shot', 'ankle pick', ['stand', 'c_collar', 'c_russian'], -1.35, 1, 1.4, 'grapple.scramble', 'grapple.sprawl', [['g_open', 5], ['g_closed', 3], ['g_half', 1]],
      [['stand', 6], ['stay', 3]],
      ['{a} snaps the head and drops for the ankle.'], ['Slick ankle pick from {a}, and {d} sits straight down.'], ['{d} steps the foot out of reach.']),
    kneeTap: T('shot', 'knee tap', ['stand', 'c_overunder', 'c_underhook'], -1.15, 1.4, 1.6, 'grapple.chain', 'clinch.balance', guardLand,
      [['stand', 3], ['stay', 4], ['c_overunder', 2]],
      ['{a} punches in to a knee tap.'], ['{a} blocks the far knee, drives across, and {d} topples over.'], ['{d} steps back and the knee tap slides off.']),

    blast: T('shot', 'blast double', ['stand'], -1.25, 1.2, 3.1, 'grapple.drive', 'grapple.sprawl', [['g_closed', 4], ['g_half', 4], ['g_side', 1.5], ['g_open', 1]], shotFail,
      ['{a} explodes forward for a blast double.'], ['Blast double! {a} drives straight through the chest and {d} lands flat.'], ['{d} angles off and the blast double runs past.'], { slam: 3 }),
    lowSingle: T('shot', 'low single', ['stand'], -1.35, .8, 2, 'grapple.shot', 'grapple.sprawl', [['g_open', 4], ['g_turtle', 3], ['g_half', 1.4]],
      [['stand', 5], ['-g_fronthead', 2.4], ['c_single', 1]],
      ['{a} dives for the ankle with a low single.'], ['{a} gets the shoulder behind the shin, and the low single tips {d} over.'], ['{d} pulls the foot back and the low single grabs air.']),
    fireman: T('throw', "fireman's carry", ['c_russian', 'c_collar', 'c_bicep'], -1.3, .7, 2.2, 'grapple.chain', 'clinch.balance', [['g_side', 6], ['g_kesa', 1]],
      [['stay', 4], ['-g_fronthead', 2.4], ['stand', 1]],
      ["{a} drops under the arm for a fireman's carry."], ["Fireman's carry! {a} rolls {d} across the shoulders and lands in control."], ['{d} sprawls the hips and pulls the arm out.'], { slam: 2 }),

    /* off a caught kick */
    catchSweep: T('trip', 'caught-kick sweep', ['c_caught'], -.15, 4, 1.2, 'clinch.throws', 'clinch.balance', [['g_standover', 5], ['g_open', 3], ['g_side', 1.4]], [['stay', 4], ['stand', 4]],
      ['{a} holds the kick and swipes at the other foot.'], ['{a} kicks the standing leg out, and {d} drops to the canvas.', '{a} lifts the caught leg and sweeps the other one away.'], ['{d} hops over the sweep.']),
    catchDrive: T('shot', 'caught-kick takedown', ['c_caught'], -.3, 2.4, 1.6, 'grapple.drive', 'clinch.balance', [['g_open', 4], ['g_half', 3], ['g_side', 2]], [['stay', 4], ['stand', 3], ['c_overunder', 2]],
      ['{a} runs forward with the kick in hand.'], ['{a} runs {d} over with the leg still trapped.'], ['{d} hops backward and stays up.']),

    /* clinch: trips and reaps */
    kouchi: T('trip', 'small inside reap', ['c_overunder', 'c_bicep', 'c_collar'], -.95, 1.4, 1.2, 'clinch.throws', 'clinch.balance', [['g_open', 4], ['g_closed', 3], ['g_half', 3]], [['stay', 8], ['stand', 1]],
      ['{a} reaps at the heel from the inside.'], ['{a} clips the heel just as the weight comes down, and {d} sits back on the mat.'], ['{d} lifts the foot over the reap.']),
    kosoto: T('trip', 'outside hook', ['c_bodylock', 'c_dblunder', 'c_wrist'], -.6, 2, 1.6, 'clinch.throws', 'clinch.balance', [['g_half', 4], ['g_side', 4], ['g_threeq', .8]], [['stay', 8], ['rev', .4]],
      ['{a} hooks behind the heel and squeezes.'], ['{a} hooks the heel, folds {d} over it, and comes down on top.'], ['{d} steps the foot free and keeps standing.']),
    rearTrip: T('trip', 'rear trip', ['c_back'], -.35, 2.4, 1.4, 'clinch.throws', 'clinch.balance', [['g_turtle', 5], ['g_hook', 2.4], ['g_wrist', 1.4]], [['stay', 8]],
      ['{a} steps behind the knee from the waistlock.'], ['{a} blocks the ankle from behind and sits {d} down.'], ['{d} steps over the trip and keeps the feet moving.']),
    singleTrip: T('trip', 'single leg to a trip', ['c_single'], -.5, 2, 1.6, 'grapple.chain', 'clinch.balance', [['g_half', 4], ['g_side', 3], ['g_open', 2]], [['stay', 8], ['stand', 1]],
      ['{a} holds the leg high and goes for the back foot.'], ['{a} trips the standing leg, and the single leg is finished.'], ['{d} hops clear of the trip with the leg still up.'], { finish: 1 }),
    outsideTrip: T('trip', 'outside trip', ['c_overunder', 'c_underhook', 'c_dblunder', 'c_bodylock', 'c_collar', 'c_russian'], -.75, 3, 1.8, 'clinch.throws', 'clinch.balance',
      [['g_half', 4], ['g_closed', 3], ['g_side', 3], ['g_mount', .6]], [['stay', 8], ['rev', .6], ['stand', 1]],
      ['{a} hooks a leg from the outside and leans.', '{a} steps behind the leg, looking for the outside trip.'],
      ['The outside trip is there, and {a} rides {d} down to the mat.', '{a} chops the leg out and they crash down.'],
      ['{d} hops over the trip and keeps balance.', '{d} feels the trip coming and squares up.']),
    insideTrip: T('trip', 'inside trip', ['c_overunder', 'c_dblunder', 'c_bodylock', 'c_underhook'], -.8, 2.6, 1.8, 'clinch.throws', 'clinch.balance',
      [['g_closed', 5], ['g_half', 4], ['g_butterfly', 1]], [['stay', 8], ['rev', .6]],
      ['{a} laces a leg inside, looking for the trip.', '{a} attacks with the inside reap.'],
      ['{a} hooks the inside leg, drives chest to chest, and {d} falls backward.', 'Inside trip, beautifully timed, and {a} lands on top.'],
      ['{d} pulls the leg out of the trip.', '{d} sits the hips back and kills the inside trip.']),
    footSweep: T('trip', 'foot sweep', ['c_collar', 'c_overunder', 'c_plum', 'c_bicep'], -1.0, 1.6, 1.0, 'clinch.throws', 'clinch.balance',
      [['g_side', 4], ['g_open', 3], ['g_standover', 2]], [['stay', 8], ['stand', 1]],
      ['{a} swipes at the feet with a sweep.'], ['{a} times the foot sweep perfectly and {d} hits the floor.', '{a} takes both feet out from under {d} with a sweep.'], ['{d} steps over the foot sweep.']),

    /* clinch: throws */
    harai: T('throw', 'harai goshi', ['c_overunder', 'c_collar', 'c_underhook', 'c_bicep'], -.75, 1.8, 2.4, 'clinch.throws', 'clinch.balance',
      [['g_kesa', 5], ['g_side', 4], ['g_mount', .4]], [['stay', 6], ['rev', 1.6], ['c_back', 0], ['-c_back', 1]],
      ['{a} turns the hips in for harai goshi.', '{a} loads up a sweeping hip throw.'],
      ['Harai goshi! {a} sweeps the legs away and {d} goes over.', '{a} launches {d} with a sweeping hip throw.'],
      ['{d} drops the weight and blocks the hip throw.'], { slam: 5 }),
    osoto: T('throw', 'osoto gari', ['c_overunder', 'c_collar', 'c_underhook', 'c_dblunder', 'c_bicep'], -.65, 1.8, 2.1, 'clinch.throws', 'clinch.balance',
      [['g_side', 5], ['g_half', 3], ['g_kesa', 2]], [['stay', 7], ['rev', 1.2]],
      ['{a} steps deep and reaps for osoto gari.'],
      ['Osoto gari! {a} reaps the leg and slams {d} flat.', '{a} breaks the posture, reaps, and {d} lands hard.'],
      ['{d} steps back out of the big outer reap.'], { slam: 4 }),
    uchimata: T('throw', 'uchi mata', ['c_overunder', 'c_underhook'], -.85, 1.2, 2.5, 'clinch.throws', 'clinch.balance',
      [['g_side', 5], ['g_kesa', 3]], [['stay', 6], ['rev', 1.8]],
      ['{a} spins under for uchi mata.'], ['Uchi mata! {a} lifts {d} off the inner thigh and over the top.'], ['{d} hops around the uchi mata and stays upright.'], { slam: 5 }),
    headArm: T('throw', 'head-and-arm throw', ['c_collar', 'c_overunder', 'c_headarm'], -.9, 1, 2.2, 'clinch.throws', 'clinch.balance',
      [['g_kesa', 7], ['g_side', 2]], [['stay', 5], ['rev', 1.6], ['-c_back', 1.8]],
      ['{a} wraps the head and arm and tries to throw.'], ['{a} hits the head-and-arm throw and lands across {d}.'], ['{d} blocks the hip and the head-and-arm throw stalls.'], { slam: 3 }),
    koshi: T('throw', 'hip toss', ['c_overunder', 'c_headarm', 'c_underhook'], -.8, 1.4, 2.2, 'clinch.throws', 'clinch.balance',
      [['g_side', 5], ['g_kesa', 4]], [['stay', 6], ['rev', 1.4], ['-c_back', 1]],
      ['{a} steps across and loads {d} onto the hip.'], ['Hip toss! {a} puts {d} right over the hip.'], ['{d} sinks the hips below {a} and the hip toss stops cold.'], { slam: 4 }),
    seoi: T('throw', 'shoulder throw', ['c_collar', 'c_bicep', 'c_russian'], -1.0, 1, 2.3, 'clinch.throws', 'clinch.balance',
      [['g_side', 6], ['g_kesa', 2], ['g_turtle', 1]], [['stay', 5], ['-c_back', 3], ['rev', .8]],
      ['{a} turns in under the arm for a shoulder throw.'], ['Shoulder throw! {a} pulls the arm through and {d} goes over the top.'], ['{d} blocks the hip with a hand, and the shoulder throw goes nowhere.'], { slam: 5 }),
    taniOtoshi: T('throw', 'valley drop', ['c_back', 'c_underhook', 'c_headarm'], -.95, .9, 1.9, 'clinch.throws', 'clinch.balance',
      [['g_side', 5], ['g_half', 3], ['g_hook', 1]], [['stay', 6], ['rev', 1.6]],
      ['{a} drops a leg behind both feet and sits.'], ['{a} sits {d} backward over the leg with a valley drop.'], ['{d} steps over the leg and stays on top of the feet.'], { slam: 2 }),
    lateral: T('throw', 'lateral drop', ['c_overunder', 'c_dblunder'], -1.25, .8, 2.4, 'clinch.throws', 'clinch.balance',
      [['g_side', 6], ['g_mount', 1]], [['stay', 5], ['rev', 2.4]],
      ['{a} falls into a lateral drop.'], ['Lateral drop! {a} arches and turns {d} in midair.'], ['{d} stays heavy and does not bite on the lateral drop.'], { slam: 4 }),

    /* clinch: body locks, back, caught legs */
    bodylockTd: T('body', 'body lock takedown', ['c_bodylock', 'c_dblunder'], -.45, 3.2, 2.2, 'grapple.drive', 'clinch.balance',
      [['g_half', 4], ['g_side', 3], ['g_closed', 3], ['g_mount', 1.2]], [['stay', 8], ['rev', .4]],
      ['{a} squeezes the body lock and steps outside.', '{a} drives a shoulder into the chest off the body lock.'],
      ['{a} bends {d} backward over the body lock and lands on top.', '{a} muscles {d} down out of the body lock.'],
      ['{d} fights the hands and stays upright.', '{d} widens the stance and rides out the body lock.'], { slam: 1.5 }),
    suplex: T('body', 'suplex', ['c_bodylock', 'c_back'], -1.35, .8, 3.4, 'grapple.drive', 'clinch.balance',
      [['g_side', 4], ['g_turtle', 5]], [['stay', 7], ['rev', 1]],
      ['{a} locks the hands and tries to lift.'], ['Suplex! {a} heaves {d} up and over.', '{a} arches and dumps {d} with a huge suplex.'], ['{d} hooks a leg to stop the lift.'], { slam: 7 }),
    matReturn: T('body', 'mat return', ['c_back'], .05, 4.5, 2.2, 'grapple.matReturn', 'clinch.balance',
      [['g_turtle', 6], ['g_hook', 1.6], ['g_wrist', 1.4], ['g_side', 1.2]], [['stay', 8]],
      ['{a} lifts from behind.', '{a} blocks the far knee from the rear waistlock.'],
      ['{a} returns {d} to the mat.', 'Mat return from {a}. {d} is right back on the canvas.', '{a} picks {d} up from behind and plants {d} back down.'],
      ['{d} builds a base and refuses to go down.', '{d} grabs a wrist, leans on the hips and stays standing.'], { slam: 2 }),
    runPipe: T('shot', 'single leg', ['c_single'], -.35, 4, 1.8, 'grapple.chain', 'clinch.balance',
      [['g_half', 4], ['g_open', 3], ['g_side', 2.4], ['g_closed', 2]], [['stay', 8], ['stand', 1.6]],
      ['{a} steps back and runs the pipe on the single.', '{a} lifts the leg high and looks to finish.'],
      ['{a} runs the pipe and {d} drops to the canvas.', '{a} treetops the leg and tips {d} over.'],
      ['{d} hops along on one leg and stays up.', '{d} keeps the whizzer tight and balances.'], { finish: 1 }),
    dumpSingle: T('shot', 'single leg', ['c_single'], -.55, 2, 2.2, 'grapple.drive', 'clinch.balance',
      [['g_side', 4], ['g_half', 4]], [['stay', 8], ['rev', .5]],
      ['{a} lifts the single and looks for the slam.'], ['{a} hoists {d} up on the single and dumps {d} on the mat.'], ['{d} drops the hips and gets the foot back to the floor.'], { slam: 3.5, finish: 1 }),
    finishDouble: T('shot', 'double leg', ['c_hips'], -.4, 4.5, 2.2, 'grapple.cage', 'grapple.sprawl',
      [['g_half', 4], ['g_closed', 3], ['g_seated', 4], ['g_side', 1.6]], [['stay', 8], ['c_overunder', 1.5]],
      ['{a} locks the hands behind the knees and pulls.', '{a} drives the head up and turns the corner.'],
      ['{a} pulls the legs out and drags {d} down.', '{a} finishes the second effort on the double leg.'],
      ['{d} spreads the legs wide and stays up.', '{d} stays heavy on the shoulders and stops the finish.'], { finish: 1 }),
    slamDouble: T('shot', 'double leg slam', ['c_hips'], -1.2, 1.2, 3.2, 'grapple.drive', 'grapple.sprawl',
      [['g_side', 5], ['g_half', 3], ['g_closed', 2]], [['stay', 8]],
      ['{a} squats under the hips and lifts.'], ['{a} hoists {d} into the air and slams {d} down!', 'Huge slam! {a} carries {d} two steps and drops the hammer.'], ['{d} hangs heavy and {a} cannot get the lift.'], { slam: 7, finish: 1 })
  };
  for (const id in MMA.TAKEDOWNS) MMA.TAKEDOWNS[id].id = id;
})(globalThis.MMA = globalThis.MMA || {});
