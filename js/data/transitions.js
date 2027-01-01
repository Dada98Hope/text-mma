/*
 * The movement graph. Each entry is one technique that changes position.
 * Moves go one step at a time: a closed guard has to open before it can be passed, a trapped foot
 * has to come free before it is a mount, one hook goes in before two, and nobody pops from flat on
 * the back to standing. `node tools/test.js` checks those rules.
 * by    : 'T' | 'B' | '*' (either, in neutral ties)
 * to    : [position, role the actor ends in]   'stand' has no role
 * need  : 'pressed' (own back on the fence) | 'pressing' | 'fence' | 'free' | 'wall' (own back on a cage, not ropes)
 * shot  : counts as a takedown attempt;  up : getting back to the feet;  rev : a reversal
 * fx    : 'press' (put opponent on the fence) | 'off' (move away from it)
 * slip  : where it can go wrong  [position, actor role, chance on failure]
 */
(function (MMA) {
  const list = [];
  const X = (name, by, from, to, base, w, cost, att, def, ok, no, x = {}) =>
    list.push(Object.assign({ name, by, from: from.split(' '), to, base, w, cost, att, def, ok, no }, x));

  /* ================= CLINCH ================= */
  X('Pummel for the underhook', '*', 'c_overunder c_collar c_bicep', ['c_underhook', 'T'], -.35, 3, .7, 'clinch.pummel', 'clinch.pummel',
    ['{a} swims an arm through and wins the underhook.', '{a} pummels inside and gets the underhook with the head under the chin.'],
    ['{a} digs for an underhook, but {d} pummels right back.', 'Hand fighting in the tie. Neither one gives up inside position.']);
  X('Second underhook', 'T', 'c_underhook', ['c_dblunder', 'T'], -.6, 2.6, .8, 'clinch.pummel', 'clinch.pummel',
    ['{a} digs the other arm in. Double underhooks now.'], ['{a} wants the second underhook. {d} clamps down on the whizzer.']);
  X('Lock the hands', 'T', 'c_dblunder', ['c_bodylock', 'T'], .1, 3, .7, 'clinch.control', 'clinch.pummel',
    ['{a} locks the hands around the waist. Body lock secured.', '{a} connects the grip behind the back.'], ['{a} reaches to lock the hands and {d} splits the grip.']);
  X('Collar tie', '*', 'c_overunder c_bicep', ['c_collar', 'T'], .1, 1.4, .5, 'clinch.control', 'clinch.pummel',
    ['{a} slides a hand up behind the neck for the collar tie.'], ['{a} reaches for the neck and gets it swatted away.']);
  X('Lock the plum', 'T', 'c_collar c_bicep', ['c_plum', 'T'], -.75, 2, .7, 'clinch.control', 'clinch.pummel',
    ['{a} brings the second hand up and locks the Thai plum.', 'Both hands behind the head now. {a} has the plum and starts to pull the posture down.'],
    ['{a} looks for the double collar tie, but {d} posts on the hips.'], { style: 'muaythai' });
  X('Duck under', '*', 'c_collar c_bicep', ['c_back', 'T'], -1.6, 1.3, 1.1, 'grapple.chain', 'clinch.balance',
    ['{a} ducks under the arm and pops out behind {d}.'], ['{a} tries to duck under and {d} squares up.']);
  X('Slide to the back', 'T', 'c_underhook c_dblunder c_bodylock c_single c_hips', ['c_back', 'T'], -1.05, 2, 1.1, 'grapple.chain', 'clinch.balance',
    ['{a} slides around the corner and locks up the rear waistlock.', '{a} takes an angle and gets behind {d}.'],
    ['{a} inches toward the back. {d} keeps the hips square.']);
  X('Snap down', 'T', 'c_collar c_plum c_fronthead c_bicep c_russian', ['g_fronthead', 'T'], -.95, 1.4, 1, 'grapple.chain', 'clinch.balance',
    ['{a} snaps the head down and {d} drops to the knees in a front headlock.'], ['{a} snaps the head down, but {d} pops right back up.']);
  X('Standing front headlock', 'T', 'c_collar', ['c_fronthead', 'T'], -.8, 1.4, .8, 'clinch.control', 'clinch.balance',
    ['{a} pulls the head down and wraps up a standing front headlock.'], ['{d} keeps posture and will not let the head get pulled down.']);
  X('Drive to the fence', 'T', 'c_overunder c_underhook c_dblunder c_bodylock c_single c_hips c_collar c_bicep c_caught c_headarm', ['=', 'T'], .1, 2.2, .9, 'grapple.cage', 'iq.ringcraft',
    ['{a} drives forward and pins {d} against the {fence}.', '{a} walks {d} back to the {fence}.'], ['{a} pushes for the {fence}. {d} circles and stays in open space.'], { need: 'free', fx: 'press' });
  X('Reverse on the fence', '*', 'c_overunder c_collar c_bicep', ['c_overunder', 'T'], -.25, 3, .9, 'clinch.pummel', 'grapple.cage',
    ['{a} turns the corner. Now it is {d} with the back on the {fence}.', '{a} gets an underhook, pivots, and reverses position on the {fence}.'], ['{a} looks to turn off the {fence}, but {d} leans in and holds the spot.'], { need: 'pressed', fx: 'press' });
  X('Turn off the fence', 'B', 'c_underhook c_dblunder', ['c_overunder', 'T'], -.7, 2.4, .9, 'clinch.pummel', 'grapple.cage',
    ['{a} pummels back inside and spins {d} onto the {fence}.'], ['{a} tries to turn {d}. The head pressure keeps {a} stuck on the {fence}.'], { need: 'pressed', fx: 'press' });
  X('Recover the over-under', 'B', 'c_underhook c_dblunder', ['c_overunder', 'T'], -.35, 3, .7, 'clinch.pummel', 'clinch.pummel',
    ['{a} pummels back to an over-under.'], ['{a} fights to get an arm back inside.']);
  X('Break the body lock', 'B', 'c_bodylock', ['c_overunder', 'T'], -.7, 3, 1, 'clinch.breaks', 'clinch.control',
    ['{a} pries the hands apart and gets back to even in the tie.'], ['{a} pushes on the hips, but the body lock stays tight.']);
  X('Swim out of the plum', 'B', 'c_plum', ['c_overunder', 'T'], -.2, 3, .7, 'clinch.pummel', 'clinch.control',
    ['{a} swims inside the plum and ties {d} up chest to chest.'], ['{a} tries to swim inside. {d} keeps the elbows pinched.']);
  X('Posture out of the front headlock', 'B', 'c_fronthead', ['c_overunder', 'T'], -.1, 3, .7, 'clinch.balance', 'clinch.control',
    ['{a} straightens up out of the front headlock.'], ['{a} tries to stand tall, but {d} hangs heavy on the head.']);
  X('Peel the hands and turn in', 'B', 'c_back', ['c_overunder', 'T'], -.65, 3, .9, 'clinch.breaks', 'grapple.matReturn',
    ['{a} peels the grip, turns in and faces {d} again.', '{a} breaks the waistlock with two-on-one wrist control and squares up.'], ['{a} works on the wrists. {d} keeps the waistlock.']);
  X('Whizzer and square up', 'B', 'c_single', ['c_overunder', 'T'], -.45, 2.4, .9, 'clinch.balance', 'grapple.chain',
    ['{a} cranks the whizzer, gets the foot down and squares up.'], ['{a} hops in place with the whizzer, leg still trapped.']);
  X('Limp leg', 'B', 'c_single', ['stand'], -.8, 2, .9, 'grapple.scramble', 'grapple.chain',
    ['{a} limp-legs out and is free.'], ['{a} kicks to free the leg. {d} hangs on.'], { fx: 'off' });
  X('Sprawl out', 'B', 'c_hips', ['g_fronthead', 'T'], -.9, 2.2, 1.2, 'grapple.sprawl', 'grapple.chain',
    ['{a} kicks the legs back, flattens {d} out and lands on the front headlock.'], ['{a} tries to kick the hips back, but {d} stays tight on the legs.'], { fx: 'off' });
  X('Underhook up from the double', 'B', 'c_hips', ['c_overunder', 'T'], -.35, 2.6, 1, 'clinch.balance', 'grapple.cage',
    ['{a} digs an underhook and pulls {d} up off the hips.'], ['{a} looks for an underhook with {d} still glued to the hips.']);
  X('Switch to the double', 'T', 'c_single', ['c_hips', 'T'], -.1, 1.8, .9, 'grapple.chain', 'grapple.sprawl',
    ['{a} switches off from the single to the double.'], ['{a} reaches for the second leg and cannot find it.']);
  X('Climb to the body lock', 'T', 'c_hips c_single', ['c_bodylock', 'T'], -.35, 1.5, .9, 'grapple.chain', 'clinch.pummel',
    ['{a} climbs up from the legs to a body lock.'], ['{a} tries to climb the body, but {d} fights the hands.']);
  X('Break away', '*', 'c_overunder c_collar c_bicep', ['stand'], .5, 2.6, .5, 'clinch.breaks', 'clinch.control',
    ['{a} shoves off and breaks the clinch.', '{a} frames on the face and exits.', 'They separate, back to open space.'], ['{a} wants out, but {d} holds on.'], { fx: 'off', brk: 1 });
  X('Frame and exit', 'B', 'c_underhook c_plum c_fronthead c_dblunder c_bicep c_russian c_wrist c_headarm', ['stand'], -.6, 2.2, .8, 'clinch.breaks', 'clinch.control',
    ['{a} frames, pushes off and gets back to range.'], ['{a} frames to make space. {d} stays attached.'], { fx: 'off', brk: 1 });
  X('Disengage', 'T', 'c_underhook c_plum c_fronthead c_dblunder c_bodylock c_back c_single c_hips c_russian c_wrist c_headarm', ['stand'], 1, .5, .4, 'clinch.breaks', 'clinch.control',
    ['{a} lets go of the tie and steps back to range.'], ['{a} tries to step out and {d} holds on.'], { fx: 'off', brk: 1 });

  /* hand fighting inside the clinch */
  X('Collar and elbow', '*', 'c_overunder c_collar', ['c_bicep', 'T'], .1, 1.2, .5, 'clinch.control', 'clinch.pummel',
    ['{a} takes the collar with one hand and the biceps with the other.', '{a} posts on the biceps and controls the collar.'], ['{a} feels for the inside of the elbow. {d} pulls the arm back.']);
  X('Two-on-one', '*', 'c_collar c_bicep c_overunder', ['c_russian', 'T'], -.75, 1.4, .7, 'clinch.control', 'clinch.pummel',
    ['{a} gets both hands on one arm. Russian tie.', '{a} clamps the wrist and the triceps, two-on-one.'], ['{a} grabs for the two-on-one and {d} rips the arm free.']);
  X('Arm drag behind', 'T', 'c_russian', ['c_back', 'T'], -1.1, 2, .9, 'grapple.chain', 'clinch.balance',
    ['{a} drags the arm across and steps around behind {d}.'], ['{a} pulls on the arm drag. {d} squares the hips up.']);
  X('Two-on-one to the single', 'T', 'c_russian', ['c_single', 'T'], -.5, 2, .9, 'grapple.chain', 'grapple.sprawl',
    ['{a} pulls the arm down and drops onto the near leg.'], ['{a} drops for the leg off the Russian tie, and {d} steps it back.'], { shot: 1 });
  X('Pull the wrist free', 'B', 'c_russian', ['c_bicep', 'T'], -.1, 3, .6, 'clinch.pummel', 'clinch.control',
    ['{a} rips the wrist free and squares up.'], ['{a} yanks at the trapped wrist. {d} stays attached.']);
  X('Pin the wrist', 'T', 'c_overunder c_underhook', ['c_wrist', 'T'], -.2, 2, .6, 'clinch.control', 'clinch.pummel',
    ['{a} buries the head under the chin and pins a wrist to the {fence}.', '{a} staples the wrist to the {fence} and leans in.'], ['{a} reaches to pin the wrist. {d} keeps the elbow tight.'], { need: 'pressing' });
  X('Drop to the legs on the fence', 'T', 'c_overunder c_underhook c_wrist', ['c_hips', 'T'], -.5, 1.9, 1.1, 'grapple.cage', 'grapple.sprawl',
    ['{a} changes levels against the {fence} and gets in on the hips.', '{a} slides down the body and locks up both legs on the {fence}.'], ['{a} drops for the legs, but {d} gets the hips back and pulls {a} up.'], { need: 'pressing', shot: 1 });
  X('Pick up the single on the fence', 'T', 'c_underhook c_wrist', ['c_single', 'T'], -.4, 1.5, .9, 'grapple.cage', 'grapple.sprawl',
    ['{a} reaches down and hooks the near leg against the {fence}.'], ['{a} feels for the knee. {d} kicks the leg back.'], { need: 'pressing', shot: 1 });
  X('Back to the underhook', 'T', 'c_wrist', ['c_underhook', 'T'], .3, .8, .5, 'clinch.pummel', 'clinch.pummel',
    ['{a} lets the wrist go and digs the underhook.'], ['{a} tries to switch to the underhook and meets an elbow.']);
  X('Strip the wrist', 'B', 'c_wrist', ['c_overunder', 'T'], -.2, 3, .6, 'clinch.pummel', 'clinch.control',
    ['{a} frees the wrist and pummels an arm back inside.'], ['{a} fights to free the pinned wrist.']);
  X('Lock the head and arm', '*', 'c_collar c_overunder', ['c_headarm', 'T'], -1.0, .7, .7, 'clinch.control', 'clinch.pummel',
    ['{a} wraps the head and one arm together and squeezes.'], ['{a} reaches around the head, but {d} keeps posture.'], { style: 'judo' });
  X('Slip the head out', 'B', 'c_headarm', ['c_overunder', 'T'], -.2, 3, .7, 'clinch.balance', 'clinch.control',
    ['{a} pops the head out of the head-and-arm.'], ['{a} pushes on the hip, head still stuck.']);
  X('Step behind the head-and-arm', 'B', 'c_headarm', ['c_back', 'T'], -1.4, 1.4, .9, 'grapple.chain', 'clinch.balance',
    ['{a} ducks the shoulder, steps through and is behind {d}.'], ['{a} tries to step behind. {d} turns with it.']);
  /* a caught kick */
  X('Pull the leg free', 'B', 'c_caught', ['stand'], .1, 4, .6, 'clinch.balance', 'clinch.control',
    ['{a} yanks the leg free and resets.', '{a} pushes off the shoulder and gets the foot back down.'], ['{a} hops on one leg, trying to pull the foot back.'], { fx: 'off' });
  X('Hop in and tie up', 'B', 'c_caught', ['c_collar', 'T'], -.4, 2, .6, 'clinch.control', 'clinch.control',
    ['{a} grabs the back of the head and pulls in close to save the balance.'], ['{a} reaches for the neck, still on one leg.']);
  X('Step in on the caught kick', 'T', 'c_caught', ['c_single', 'T'], .1, 1.6, .7, 'grapple.chain', 'clinch.balance',
    ['{a} tucks the leg to the chest and steps in for the single.'], ['{a} tries to step in on the held leg.'], { shot: 1 });
  X('Dump the leg', 'T', 'c_caught', ['stand'], 1.6, 1.6, .2, 'clinch.control', 'clinch.balance',
    ['{a} throws the leg aside and looks to punch.'], ['{a} holds on to the kick.'], { brk: 1 });
  /* back taken on the feet */
  X('Jump the hooks in', 'T', 'c_back', ['c_pack', 'T'], -1.1, .7, 1.1, 'ground.backTake', 'clinch.balance',
    ['{a} climbs up and gets both hooks in with {d} still standing.'], ['{a} tries to climb the back. {d} keeps the hips low.'], { style: 'bjj' });
  X('Drag down from the back', 'T', 'c_pack', ['g_back', 'T'], -.2, 2.6, 1, 'ground.backTake', 'clinch.balance',
    ['{a} shifts the weight to one side and drags {d} to the mat, hooks still in.'], ['{a} pulls backward. {d} leans on the {fence} and stays up.', '{a} hangs off one side, trying to tip {d}.']);
  X('Slide off the back', 'T', 'c_pack', ['c_back', 'T'], 1, .7, .4, 'clinch.control', 'clinch.breaks',
    ['{a} drops the feet to the floor and keeps the waistlock.'], ['{a} stays high on the back.']);
  X('Strip the hooks standing', 'B', 'c_pack', ['c_back', 'B'], -.4, 3, 1, 'clinch.breaks', 'ground.control',
    ['{a} pushes a hook off and {d} slides down to the waist.'], ['{a} peels at the ankles with {d} on the back.']);
  X('Shake the backpack', 'B', 'c_pack', ['stand'], -1.6, 1.4, 1.3, 'clinch.balance', 'ground.control',
    ['{a} leans forward, clears the seat belt, and {d} slides off to the floor and backs out.'], ['{a} bends over and shakes. {d} is still on there.'], { fx: 'off' });
  X('Fall back on the backpack', 'B', 'c_pack', ['g_back', 'B'], .8, 1, 1, 'clinch.balance', 'ground.control',
    ['{a} sits back hard and lands on top of {d}, who keeps the hooks in.'], ['{a} thinks about falling back.']);

  /* ================= GUARD: TOP ================= */
  X('Break the closed guard', 'T', 'g_closed', ['g_open', 'T'], .0, 3, .7, 'ground.passing', 'ground.guard',
    ['{a} stacks up, presses down on the thigh, and pops the guard open.', '{a} stands in the guard and shakes the ankles loose.'], ['{a} postures to open the guard and gets pulled back down.']);
  X('Force half guard', 'T', 'g_open g_butterfly g_hq', ['g_half', 'T'], -.6, 2.4, 1, 'ground.passing', 'ground.guard',
    ['{a} gets a knee through the middle and settles in half guard.', '{a} pins a leg down and steps over it into half guard.'], ['{a} tries to split the guard. {d} recovers the hips.', '{a} digs a knee into the tailbone, but {d} stays tight.']);
  X('Knee slice', 'T', 'g_hq g_half', ['g_side', 'T'], -.95, 3, 1.1, 'ground.passing', 'ground.guard',
    ['{a} slices the knee through and slides into side control.', 'Crisp knee-cut pass from {a}. That is side control.'], ['{a} drives the knee slice, but {d} catches the shin.', '{d} knee-shields and stops the knee cut.']);
  X('Toreando pass', 'T', 'g_open g_standover g_hq', ['g_side', 'T'], -1.35, 1.8, 1.1, 'ground.passing', 'ground.guard',
    ['{a} throws the legs aside and passes toreando style to side control.'], ['{a} tries to throw the legs by. {d} squares the hips back up.']);
  X('Leg drag', 'T', 'g_open g_hq', ['g_side', 'T'], -1.35, 1.2, 1, 'ground.passing', 'ground.guard',
    ['{a} drags the leg across and pins the hips. Side control.'], ['{a} goes for the leg drag, but {d} pulls the knee back inside.']);
  X('Body lock pass', 'T', 'g_butterfly g_half', ['g_side', 'T'], -1.1, 2, 1.2, 'ground.passing', 'ground.guard',
    ['{a} locks the hands around the hips, flattens {d} and slides past the legs.'], ['{a} squeezes the body lock and works to clear the hooks.']);
  X('Crossface to three-quarter mount', 'T', 'g_half', ['g_threeq', 'T'], -1.1, 2, 1.1, 'ground.passing', 'ground.guard',
    ['{a} grinds the crossface, slides the knee across. Only the foot is still caught.'], ['{a} leans on the crossface and tries to free the trapped foot.', '{d} clamps the leg and holds on to half guard.']);
  X('Hip out to seated ride', 'T', 'g_seated', ['g_half', 'T'], -.2, 3, 1, 'grapple.cage', 'ground.escapes',
    ['{a} pulls {d} off the {fence} by the hips and lands in half guard.', '{a} drags the hips out and flattens {d}.'], ['{a} pulls at the hips. {d} stays propped on the {fence}.']);
  X('Climb to the back from the fence', 'T', 'g_seated', ['g_back', 'T'], -1.6, 1.4, 1, 'ground.backTake', 'ground.escapes',
    ['{a} slips in behind on the {fence} and sinks a hook. {a} has the back.'], ['{a} looks to slide behind {d}, but there is no room on the {fence}.']);
  X('Stand out of the guard', 'T', 'g_open g_butterfly g_shield g_hq', ['g_standover', 'T'], .5, .9, .6, 'grapple.scramble', 'ground.guard',
    ['{a} stands up out of the guard and looks down at {d}.'], ['{a} tries to stand, but {d} holds the ankles.']);
  X('Wave them up', 'T', 'g_standover', ['stand'], 3, 1, .1, 'iq.selection', 'ground.guard',
    ['{a} steps back and waves {d} to the feet.', '{a} wants no part of that guard. {ref} stands {d} up.'], ['{a} hovers over the legs.'], { brk: 1, letUp: 1 });
  X('Dive back into guard', 'T', 'g_standover', ['g_half', 'T'], -.4, 3, 1, 'ground.passing', 'ground.guard',
    ['{a} kicks a leg aside and dives into half guard.'], ['{a} looks for a way past the feet.'], { slip: [['g_closed', 'T', .45]] });

  X('Step to headquarters', 'T', 'g_open g_standover', ['g_hq', 'T'], .1, 3, .6, 'ground.passing', 'ground.guard',
    ['{a} pins one shin to the mat and plants a knee in the middle.', '{a} steps between the legs and controls both knees. The pass starts here.'], ['{a} steps in to pass. {d} gets a foot on the hip and pushes off.']);
  X('Stack pass', 'T', 'g_open g_high', ['g_side', 'T'], -1.7, 1, 1.4, 'ground.passing', 'ground.guard',
    ['{a} folds {d} in half, walks around the legs and lands in side control.'], ['{a} stacks {d} up on the shoulders, but the legs stay in the way.']);
  X('Smash the knee shield', 'T', 'g_shield', ['g_half', 'T'], -.25, 3.2, 1, 'ground.passing', 'ground.guard',
    ['{a} drops the hips and flattens the knee shield. Regular half guard now.', '{a} pushes the knee down and gets chest to chest.'], ['{a} leans into the knee shield. The shin holds {a} off.']);
  X('Backstep the knee shield', 'T', 'g_shield', ['g_side', 'T'], -1.6, 1.3, 1, 'ground.passing', 'ground.guard',
    ['{a} backsteps around the shin and settles in side control.'], ['{a} tries to backstep the knee shield, and {d} turns to follow.']);
  X('Free the foot to mount', 'T', 'g_threeq', ['g_mount', 'T'], -.45, 3.4, .8, 'ground.passing', 'ground.guard',
    ['{a} kicks the trapped foot loose. Full mount.', 'The foot comes free, and {a} is mounted.'], ['{a} tries to pull the foot out. {d} squeezes the ankles together.']);
  X('Slide off to side control', 'T', 'g_threeq', ['g_side', 'T'], -.1, 1, .7, 'ground.passing', 'ground.guard',
    ['{a} windshield-wipers the foot out and takes side control.'], ['{a} works on the trapped foot.']);
  X('Posture out of the high guard', 'T', 'g_high', ['g_open', 'T'], -.35, 4, .9, 'ground.passing', 'sub.setup',
    ['{a} gets the head up and backs out of the high guard.'], ['{a} tries to posture, but {d} has the shoulders wrapped up.']);
  X('Trap the wrist on the fence', 'T', 'g_seated', ['g_wrist', 'T'], -.7, 1.6, .8, 'grapple.matReturn', 'ground.escapes',
    ['{a} reaches around, traps the far wrist and drags {d} off the {fence} to the hip.'], ['{a} hunts for the far wrist. {d} hides the hand.'], { fx: 'off' });

  /* ================= PINS: TOP ================= */
  X('Step over to mount', 'T', 'g_side g_kob', ['g_mount', 'T'], -1.15, 3, .9, 'ground.passing', 'ground.escapes',
    ['{a} slides the knee across the belly and takes full mount.', '{a} steps over. Full mount.'], ['{a} looks to step over to mount. {d} blocks with the knee.', '{d} gets a leg in the way and stops the mount.'], { slip: [['g_half', 'T', .14]] });
  X('Knee on belly', 'T', 'g_side g_ns', ['g_kob', 'T'], .1, 1.5, .6, 'ground.control', 'ground.escapes',
    ['{a} pops up to knee on belly.'], ['{a} tries to post up, but {d} holds tight.']);
  X('North-south', 'T', 'g_side', ['g_ns', 'T'], .5, .9, .5, 'ground.control', 'ground.escapes',
    ['{a} rotates around to north-south.'], ['{a} starts to rotate and has to settle back into side control.']);
  X('Scarf hold', 'T', 'g_side', ['g_kesa', 'T'], .3, .6, .5, 'ground.control', 'ground.escapes',
    ['{a} sits through to the scarf hold with the head and arm wrapped.'], ['{a} hunts for the head and arm.'], { style: 'judo' });
  X('Back to side control', 'T', 'g_kob g_ns g_kesa', ['g_side', 'T'], 1, .9, .4, 'ground.control', 'ground.escapes',
    ['{a} settles back into side control.'], ['{d} makes {a} work to hold position.']);
  X('Trap the crucifix', 'T', 'g_side g_turtle', ['g_crucifix', 'T'], -1.85, 1.2, 1, 'ground.control', 'ground.escapes',
    ['{a} traps one arm with the legs and the other with the hands. That is a crucifix!', '{a} steps over the arm and locks up the crucifix.'], ['{a} tries to trap the arm for a crucifix.']);
  X('Take the back from mount', 'T', 'g_mount g_highmount', ['g_back', 'T'], -.9, 1.8, .8, 'ground.backTake', 'ground.escapes',
    ['{d} turns to escape the pressure and {a} takes the back.', '{a} follows the roll and slides both hooks in.'], ['{a} baits the turn. {d} stays flat.']);
  X('Lock the body triangle', 'T', 'g_back', ['g_bodytri', 'T'], .0, 3, .6, 'ground.backTake', 'ground.escapes',
    ['{a} locks up the body triangle.', '{a} figure-fours the legs around the waist. That is a body triangle.'], ['{a} tries to close the body triangle, but {d} fights the foot.']);
  X('Back to mount', 'T', 'g_back', ['g_mount', 'T'], -.7, .7, .6, 'ground.control', 'ground.escapes',
    ['{d} turns flat to the mat and {a} steps over into mount.'], ['{a} rides the turn and stays on the back.']);
  X('First hook', 'T', 'g_turtle', ['g_hook', 'T'], -.35, 3.6, .9, 'ground.backTake', 'ground.escapes',
    ['{a} gets a seat belt grip and threads the first hook.', '{a} tips {d} to a hip and slides one hook in.'], ['{a} looks for a hook. {d} keeps the elbows glued to the knees.', '{d} pinches the elbow down and blocks the first hook.'], { slip: [['g_closed', 'B', .05]] });
  X('Break down the turtle', 'T', 'g_turtle', ['g_side', 'T'], -.4, 2, .9, 'grapple.matReturn', 'grapple.scramble',
    ['{a} breaks {d} down to a hip and secures side control.'], ['{a} drives into the turtle, and {d} holds a strong base.'], { slip: [['g_half', 'T', .2]] });
  X('Spin behind', 'T', 'g_fronthead', ['g_turtle', 'T'], .2, 3, .8, 'grapple.scramble', 'grapple.scramble',
    ['{a} spins behind from the front headlock.', '{a} circles to the back side and starts to ride.'], ['{a} tries to spin behind, and {d} follows the hips around.']);
  X('Let the front headlock go', 'T', 'g_fronthead g_turtle', ['stand'], .8, .7, .3, 'grapple.scramble', 'grapple.chain',
    ['{a} pushes off the head and both are back on their feet.'], ['{a} tries to disengage, but {d} follows.'], { brk: 1, letUp: 1 });

  X('Second hook', 'T', 'g_hook', ['g_back', 'T'], -.35, 3.6, .8, 'ground.backTake', 'ground.escapes',
    ['The second hook slides in. {a} has full back control.', '{a} rolls {d} to the choking-arm side and sinks the second hook.'], ['{a} digs for the second hook. {d} pinches the knees shut.', '{d} catches the heel and keeps the second hook out.']);
  X('Lose the hook over the top', 'T', 'g_hook', ['g_side', 'T'], -.6, .7, .7, 'ground.control', 'ground.escapes',
    ['{a} gives up on the back and pins {d} in side control instead.'], ['{a} thinks about letting the back go.']);
  X('Flatten out', 'T', 'g_back g_hook', ['g_flat', 'T'], -1.1, 1.8, 1, 'ground.control', 'ground.escapes',
    ['{a} drives the hips down and flattens {d} belly-down on the mat!', '{a} kicks the legs back and {d} is flat on the stomach.'], ['{a} tries to flatten {d}, who stays up on an elbow.']);
  X('Roll to the seat belt', 'T', 'g_flat', ['g_back', 'T'], .5, .7, .5, 'ground.backTake', 'ground.escapes',
    ['{a} rolls to a side with the seat belt and keeps both hooks.'], ['{a} stays heavy on the back.']);
  X('Climb to high mount', 'T', 'g_mount', ['g_highmount', 'T'], -.35, 1.9, .6, 'ground.control', 'ground.escapes',
    ['{a} walks the knees up under the armpits. High mount.', '{a} climbs higher, and {d} cannot bring the elbows down.'], ['{a} tries to climb higher. {d} keeps the elbows in tight.']);
  X('Sit back to low mount', 'T', 'g_highmount', ['g_mount', 'T'], 1.2, .5, .3, 'ground.control', 'ground.escapes',
    ['{a} slides back down to a lower mount for balance.'], ['{a} rides high on the chest.']);
  X('Wrist ride', 'T', 'g_turtle', ['g_wrist', 'T'], -.35, 2, .8, 'grapple.matReturn', 'grapple.scramble',
    ['{a} reaches under, traps the far wrist and drives {d} onto a shoulder.', '{a} handcuffs the wrist behind the leg and rides the hips.'], ['{a} reaches for the far wrist, and {d} keeps both hands posted.']);
  X('Wrist ride to the hook', 'T', 'g_wrist', ['g_hook', 'T'], -.4, 2.4, .8, 'ground.backTake', 'ground.escapes',
    ['{a} keeps the wrist and slips a hook in.'], ['{a} feels for a hook. {d} keeps the knee pinned to the elbow.']);
  X('Wrist ride to side control', 'T', 'g_wrist', ['g_side', 'T'], -.2, 1.6, .7, 'ground.control', 'grapple.scramble',
    ['{a} tips {d} over the trapped arm and settles in side control.'], ['{a} drives across. {d} posts the free hand.']);
  X('Spin on the whizzer', 'T', 'g_dogfight', ['g_turtle', 'T'], -.8, 1.4, .9, 'grapple.scramble', 'grapple.scramble',
    ['{a} limps the whizzer arm out, circles behind and rides the hips.'], ['{a} tries to circle behind. {d} keeps the underhook deep.']);
  X('Flatten the dogfight', 'T', 'g_dogfight', ['g_half', 'T'], .0, 3.4, 1, 'grapple.drive', 'grapple.scramble',
    ['{a} cranks the whizzer and drives {d} back down to half guard.', '{a} wins the dogfight and puts {d} on the back again.'], ['{a} leans on the whizzer. {d} stays up on the knees.']);

  /* ================= GUARD: BOTTOM ================= */
  X('Technical stand-up', 'B', 'g_open g_standover g_butterfly g_hq', ['stand'], -.35, 3.2, 1, 'ground.escapes', 'ground.control',
    ['{a} posts a hand, slides the hips out, and stands up.', 'Technical stand-up from {a}, back on the feet.'], ['{a} tries to post and stand. {d} pushes {a} back down.'], { up: 1 });
  X('Create space and stand', 'B', 'g_shield', ['stand'], -1.25, 1.8, 1.2, 'ground.escapes', 'ground.control',
    ['{a} pushes off the knee shield, gets a hand to the mat and stands.', '{a} frames behind the shin, backs the hips out and gets up.'], ['{a} frames and pushes, but {d} stays heavy on the shin.', '{a} works to an elbow and gets flattened again.'], { up: 1, slip: [['g_half', 'B', .2]] });
  X('Scoot to the fence', 'B', 'g_open g_half g_butterfly g_shield', ['g_seated', 'B'], .1, 3.4, .8, 'ground.escapes', 'grapple.cage',
    ['{a} scoots back and sits up against the {fence}.', '{a} hip-escapes to the {fence} and gets the shoulders off the mat.'], ['{a} inches toward the {fence}, but {d} keeps the hips pinned.'], { need: 'wall' });
  X('Wall walk', 'B', 'g_seated', ['c_overunder', 'B'], -.45, 4, 1.2, 'ground.escapes', 'grapple.cage',
    ['{a} walks the back up the {fence} and stands. {d} stays chest to chest.', 'Good wall walk from {a}, up to the feet.'], ['{a} gets halfway up the {fence} and {d} drags the hips back down.', '{a} posts on the mat and tries to wall-walk.'], { up: 1, need: 'pressed', slip: [['c_back', 'B', .06], ['g_half', 'B', .1]] });
  X('Sit back to guard', 'B', 'g_seated', ['g_closed', 'B'], .6, .5, .5, 'ground.guard', 'ground.passing',
    ['{a} pulls {d} back into closed guard.'], ['{a} looks to re-guard off the {fence}.'], { fx: 'off' });
  X('Open up to butterfly', 'B', 'g_open g_shield', ['g_butterfly', 'B'], -.4, 1.1, .7, 'ground.guard', 'ground.passing',
    ['{a} sits up and gets the butterfly hooks in.'], ['{a} tries to sit up into butterfly guard, and {d} pushes the head back down.']);
  X('Close the guard', 'B', 'g_open g_butterfly g_shield', ['g_closed', 'B'], .2, 1.8, .5, 'ground.guard', 'ground.passing',
    ['{a} pulls {d} down and locks the ankles.', '{a} closes the guard back up.'], ['{a} tries to close the guard, but {d} keeps a knee in the middle.']);
  X('Recover full guard', 'B', 'g_half', ['g_closed', 'B'], -1.0, 1.4, .8, 'ground.guard', 'ground.passing',
    ['{a} shrimps, frees the knee and recovers full guard.'], ['{a} shrimps for space, but {d} follows with the hips.']);
  X('Hip bump sweep', 'B', 'g_closed', ['g_mount', 'T'], -2.2, 1.1, 1.2, 'ground.sweeps', 'ground.control',
    ['{a} sits up into the hip bump and rolls {d} right over. {a} is in mount!'], ['{a} sits up for the hip bump, but {d} posts a hand.'], { rev: 1 });
  X('Scissor sweep', 'B', 'g_shield', ['g_mount', 'T'], -2.1, .9, 1.1, 'ground.sweeps', 'ground.control',
    ['Scissor sweep! {a} chops the legs and comes up in mount.'], ['{a} loads up the scissor sweep, but {d} bases out.'], { rev: 1 });
  X('Pendulum sweep', 'B', 'g_closed', ['g_mount', 'T'], -2.4, .7, 1.2, 'ground.sweeps', 'ground.control',
    ['{a} swings the leg like a pendulum and tips {d} over into mount.'], ['{a} swings for the pendulum sweep. {d} stays based.'], { rev: 1 });
  X('Butterfly sweep', 'B', 'g_butterfly', ['g_half', 'T'], -1.35, 3, 1.2, 'ground.sweeps', 'ground.control',
    ['{a} elevates with the butterfly hook and sweeps {d} over.', 'Butterfly sweep! {a} comes up on top.'], ['{a} lifts with the hook. {d} posts and survives the sweep.'], { rev: 1 });
  X('Tripod sweep', 'B', 'g_standover g_open', ['g_open', 'T'], -1.9, 1.3, 1, 'ground.sweeps', 'ground.control',
    ['{a} grabs the ankle, pushes the hip, and {d} falls backward. {a} comes up on top.'], ['{a} hooks behind the heel for the tripod sweep, and {d} steps out.'], { rev: 1 });
  X('Arm drag to the back', 'B', 'g_butterfly g_closed', ['g_hook', 'T'], -2.0, .9, 1, 'ground.backTake', 'ground.control',
    ['{a} drags the arm across and climbs up the side with a hook in!'], ['{a} tugs at the arm drag. {d} pulls the elbow free.'], { rev: 1 });
  X('Underhook half guard sweep', 'B', 'g_half', ['g_half', 'T'], -1.9, 1, 1.2, 'ground.sweeps', 'ground.control',
    ['{a} gets the underhook, grabs the far foot and rolls {d} over with the old-school sweep.', '{a} locks the far leg from half guard and tips {d} over the hips.'], ['{a} fights for the underhook in half guard. {d} answers with the whizzer.'], { rev: 1 });
  X('Deep half sweep', 'B', 'g_half', ['g_open', 'T'], -2.1, .45, 1.2, 'ground.sweeps', 'ground.control',
    ['{a} dives under to deep half and waiter-sweeps to the top.'], ['{a} ducks under to deep half guard, and {d} widens the base.'], { rev: 1 });
  X('Enter the legs', 'B', 'g_open g_butterfly g_standover g_shield', ['g_legs', 'T'], -.9, 2, .9, 'sub.legs', 'ground.control',
    ['{a} slides underneath and entangles a leg.', '{a} drops in on the legs and locks up ashi garami.'], ['{a} reaches for the legs, but {d} backs the hips away.'], { style: 'bjj' });

  X('Open the guard and frame', 'B', 'g_closed', ['g_open', 'B'], .5, 2.2, .5, 'ground.guard', 'ground.passing',
    ['{a} opens the guard and puts the feet on the hips.', '{a} unlocks the ankles and frames to make space.'], ['{a} tries to get a foot on the hip, and {d} stays tight.']);
  X('Climb to high guard', 'B', 'g_closed', ['g_high', 'B'], -.9, 1.3, .7, 'sub.setup', 'ground.passing',
    ['{a} climbs the legs up to the shoulders and breaks the posture down.', '{a} overhooks an arm and walks the guard up high.'], ['{a} tries to climb the guard. {d} keeps the back straight.'], { style: 'bjj' });
  X('Settle back to closed guard', 'B', 'g_high', ['g_closed', 'B'], 1.2, .5, .3, 'ground.guard', 'ground.passing',
    ['{a} drops the legs back to a regular closed guard.'], ['{a} keeps the guard high.']);
  X('Wedge the knee shield', 'B', 'g_half g_hq', ['g_shield', 'B'], -.45, 3, .7, 'ground.guard', 'ground.passing',
    ['{a} wedges a shin across the chest. Knee shield.', '{a} gets the knee inside and frames off the shoulder.'], ['{a} tries to bring the knee inside. {d} stays chest to chest.']);
  X('Feet back on the hips', 'B', 'g_hq', ['g_open', 'B'], -.3, 2.4, .6, 'ground.guard', 'ground.passing',
    ['{a} pulls the leg out and gets both feet back on the hips.'], ['{a} tries to square up, with one shin still pinned.']);
  X('Up to the dogfight', 'B', 'g_half g_shield', ['g_dogfight', 'B'], -.9, 2.4, 1, 'grapple.scramble', 'ground.control',
    ['{a} digs the underhook and comes up to the knees.', '{a} gets the underhook and builds up. It is a dogfight.'], ['{a} fights for the underhook. {d} answers with a crossface.', '{a} gets to an elbow and gets driven back down.']);
  X('Drive through the dogfight', 'B', 'g_dogfight', ['g_half', 'T'], -1.0, 2, 1.1, 'ground.sweeps', 'grapple.sprawl',
    ['{a} grabs the far knee and drives {d} over. {a} is on top in half guard.'], ['{a} drives off the underhook. {d} sits on the whizzer.'], { rev: 1 });
  X('Dogfight to the back', 'B', 'g_dogfight', ['g_hook', 'T'], -1.8, 1, 1, 'ground.backTake', 'grapple.scramble',
    ['{a} ducks out behind the whizzer and gets a hook in!'], ['{a} looks to slip out behind. {d} keeps the whizzer tight.'], { rev: 1 });
  X('Dogfight to a single', 'B', 'g_dogfight', ['c_single', 'T'], -.75, 2, 1.2, 'grapple.chain', 'grapple.sprawl',
    ['{a} runs the feet under and stands up with a single leg.'], ['{a} reaches for the leg from the knees. {d} pushes the head away.'], { up: 1, shot: 1 });
  X('Stand on the underhook', 'B', 'g_dogfight', ['c_overunder', 'T'], -.6, 2.4, 1.1, 'grapple.scramble', 'ground.control',
    ['{a} keeps the underhook and works all the way up. They are standing chest to chest.'], ['{a} tries to stand on the underhook, and {d} drags the hips back.'], { up: 1 });

  /* ================= BOTH ON THE KNEES ================= */
  X('Drive over from the knees', '*', 'g_knees', ['g_half', 'T'], -.6, 2, 1, 'grapple.drive', 'grapple.sprawl',
    ['{a} drives off the toes and puts {d} on the back.'], ['{a} pushes forward on the knees. {d} pushes back.']);
  X('Front headlock from the knees', '*', 'g_knees', ['g_fronthead', 'T'], -.6, 1.6, .8, 'grapple.chain', 'grapple.scramble',
    ['{a} snaps the head down and sprawls on it.'], ['{a} pulls on the head, and {d} keeps posture.']);
  X('Go behind on the knees', '*', 'g_knees', ['g_turtle', 'T'], -.9, 1.3, .8, 'grapple.scramble', 'grapple.scramble',
    ['{a} drags the arm and spins behind.'], ['{a} tries to get the angle. {d} squares up.']);
  X('Stand up together', '*', 'g_knees', ['c_overunder', 'T'], .1, 2.6, .8, 'grapple.scramble', 'grapple.matReturn',
    ['They climb back to their feet, still tied up.', '{a} gets a foot under, and both come up together in the clinch.'], ['{a} tries to get a foot under and stand.'], { up: 1 });

  /* ================= PINS: BOTTOM ================= */
  X('Shrimp to half guard', 'B', 'g_side g_kob g_ns g_kesa', ['g_half', 'B'], -.7, 3.4, 1, 'ground.escapes', 'ground.control',
    ['{a} frames, shrimps and gets a knee back inside. Half guard.', '{a} catches a leg and recovers half guard.'], ['{a} shrimps for space, and {d} crushes it back out.', '{a} frames on the neck. {d} stays chest to chest.']);
  X('Knees back inside', 'B', 'g_side g_kob', ['g_shield', 'B'], -1.25, 1.6, 1, 'ground.guard', 'ground.control',
    ['{a} hip-escapes far enough to wedge a knee shield back in.'], ['{a} frames and tries to bring a knee back in.']);
  X('Turn to the knees', 'B', 'g_side g_ns g_half', ['g_turtle', 'B'], -.35, 1.5, 1, 'grapple.scramble', 'ground.control',
    ['{a} turns to the knees.', '{a} gives up the turtle to try to stand.'], ['{a} tries to turn out, but {d} blocks the hip.'], { slip: [['g_hook', 'B', .1]] });
  X('Side control to the fence', 'B', 'g_side', ['g_seated', 'B'], -.9, 2, 1, 'ground.escapes', 'grapple.cage',
    ['{a} walks the shoulders to the {fence} and sits up.'], ['{a} edges toward the {fence} under heavy pressure.'], { need: 'wall' });
  X('Bridge out of the scarf hold', 'B', 'g_kesa', ['g_side', 'T'], -1.6, 1.4, 1.3, 'ground.escapes', 'ground.control',
    ['{a} bridges and rolls {d} over the shoulder and comes up on top.'], ['{a} bridges. {d} posts out and holds the headlock.'], { rev: 1 });
  X('Slip out to the back', 'B', 'g_kesa', ['g_hook', 'T'], -1.6, 1.2, 1, 'ground.backTake', 'ground.control',
    ['{a} slips the head out of the scarf hold and climbs up behind with a hook in!'], ['{a} pulls the elbow down, trying to slip out behind.'], { rev: 1 });
  X('Bridge and roll', 'B', 'g_mount', ['g_closed', 'T'], -1.45, 2.4, 1.5, 'ground.escapes', 'ground.control',
    ['{a} traps the arm, bridges, and rolls {d} over! {a} is on top.', 'Upa escape from {a}, and it goes from mounted to on top.'], ['{a} bucks, and {d} rides it out.', '{a} bridges hard, but {d} grapevines the legs.'], { rev: 1, slip: [['g_hook', 'B', .08]] });
  X('Elbow-knee escape', 'B', 'g_mount', ['g_threeq', 'B'], -.75, 3.2, 1.1, 'ground.escapes', 'ground.control',
    ['{a} connects elbow to knee and catches the foot. It is not a full mount any more.'], ['{a} pushes on the knee and cannot slide out.', '{a} tries to shrimp out from under the mount.'], { slip: [['g_hook', 'B', .06]] });
  X('Turn into the guard', 'B', 'g_back', ['g_closed', 'T'], -1.25, 2.4, 1.2, 'ground.escapes', 'ground.control',
    ['{a} gets the shoulders to the mat, turns in and ends up on top in the guard!'], ['{a} tries to turn into {d}, but the hooks hold.'], { rev: 1, slip: [['g_mount', 'B', .09]] });
  X('Scrape off the hooks', 'B', 'g_back', ['g_half', 'B'], -.9, 2.6, 1, 'ground.escapes', 'ground.control',
    ['{a} kicks off the bottom hook and slides out to half guard.'], ['{a} pushes at the bottom foot. {d} hooks it right back in.']);
  X('Stand with the backpack', 'B', 'g_back', ['c_pack', 'B'], -1.9, 1, 1.8, 'grapple.scramble', 'ground.control',
    ['{a} gets both feet under and stands up with {d} still on the back.'], ['{a} tries to stand with {d} hanging on like a backpack.'], { up: 1 });
  X('Break the body triangle', 'B', 'g_bodytri', ['g_back', 'B'], -.7, 2.6, 1, 'ground.escapes', 'ground.control',
    ['{a} steps on the locking foot and pries the body triangle open.'], ['{a} works on the foot. The body triangle holds.']);
  X('Turn inside the body triangle', 'B', 'g_bodytri', ['g_closed', 'T'], -1.95, 1.8, 1.3, 'ground.escapes', 'ground.control',
    ['{a} turns inside the body triangle and ends up on top!'], ['{a} tries to turn toward the lock side. {d} rolls to stay with it.'], { rev: 1 });
  X('Free the arms', 'B', 'g_crucifix', ['g_side', 'B'], -.6, 4, 1.2, 'ground.escapes', 'ground.control',
    ['{a} yanks an arm free and escapes the crucifix to side control.'], ['{a} has nothing to block with and struggles to free an arm.']);
  X('Stand from turtle', 'B', 'g_turtle', ['stand'], -1.5, 1.6, 1.1, 'grapple.scramble', 'grapple.matReturn',
    ['{a} builds a base, breaks the grip and steps away to the feet.'], ['{a} tries to build up, and {d} drags {a} back to the mat.'], { up: 1 });
  X('Tripod up', 'B', 'g_turtle', ['c_back', 'B'], -.25, 2.8, 1, 'grapple.scramble', 'grapple.matReturn',
    ['{a} tripods up to the feet with {d} still locked on behind.'], ['{a} gets to hands and feet, but {d} chops the ankle.'], { up: 1 });
  X('Granby roll', 'B', 'g_turtle', ['g_open', 'B'], -1.3, .4, .9, 'grapple.scramble', 'ground.backTake',
    ['{a} rolls over the shoulder and faces up in open guard.'], ['{a} tries to roll through, but {d} rides the hips.']);
  X('Sit-out', 'B', 'g_turtle g_fronthead', ['g_knees', 'T'], -.85, 1.8, 1.1, 'grapple.scramble', 'grapple.matReturn',
    ['{a} hits a sit-out, turns the corner, and both are on their knees face to face.'], ['{a} tries the sit-out. {d} follows the hips.']);
  X('Pull the head out', 'B', 'g_fronthead', ['stand'], -.55, 3, .9, 'grapple.scramble', 'grapple.sprawl',
    ['{a} pops the head free and backs out to the feet.'], ['{a} tries to pull the head out from under the sprawl.'], { up: 1 });
  X('Re-shot from the knees', 'B', 'g_fronthead', ['c_single', 'T'], -.9, 1.9, 1.2, 'grapple.chain', 'grapple.sprawl',
    ['{a} keeps driving off the knees and comes up on a single.'], ['{a} drives again from the knees, and {d} sprawls it out.'], { shot: 1 });
  X('Sit to guard', 'B', 'g_fronthead g_turtle g_knees', ['g_half', 'B'], -.3, 1.2, .7, 'ground.guard', 'ground.passing',
    ['{a} sits through and pulls half guard.'], ['{a} tries to sit back to guard, but {d} stays on the head.']);

  X('Pull half guard back', 'B', 'g_threeq', ['g_half', 'B'], -.55, 3.4, .9, 'ground.escapes', 'ground.control',
    ['{a} bumps the hips, pulls the knee back in and has half guard again.'], ['{a} holds the foot with both ankles and tries to bump {d} back.']);
  X('Push out of the high mount', 'B', 'g_highmount', ['g_mount', 'B'], -.4, 3, 1, 'ground.escapes', 'ground.control',
    ['{a} pushes the hips and scoots up until {d} slides back to a low mount.'], ['{a} has both elbows pinned up by the ears.']);
  X('Bridge the high mount forward', 'B', 'g_highmount', ['g_closed', 'T'], -2.0, 1.2, 1.4, 'ground.escapes', 'ground.control',
    ['{a} bridges just as {d} leans too far forward, and rolls out on top!'], ['{a} bridges. {d} posts both hands and stays on.'], { rev: 1 });
  X('Strip the hook', 'B', 'g_hook', ['g_turtle', 'B'], -.4, 3, .9, 'ground.escapes', 'ground.control',
    ['{a} kicks the hook out and gets back to the knees.'], ['{a} straightens the leg to clear the hook. {d} follows.']);
  X('Slide out the back door', 'B', 'g_hook', ['g_half', 'B'], -.8, 2, .9, 'ground.escapes', 'ground.control',
    ['{a} puts the back on the mat, turns in and catches half guard.'], ['{a} tries to get the shoulders to the mat.']);
  X('Shuck the rider over the top', 'B', 'g_hook', ['g_side', 'T'], -2.0, .9, 1.1, 'grapple.scramble', 'ground.control',
    ['{d} rides too high, and {a} drops the shoulder and dumps {d} over the front!'], ['{a} drops a shoulder to shake {d} off the top.'], { rev: 1 });
  X('Stand with one hook in', 'B', 'g_hook', ['c_back', 'B'], -.9, 2, 1.2, 'grapple.scramble', 'grapple.matReturn',
    ['{a} fights up to the feet, and the hook falls out. {d} still has the waist.'], ['{a} posts to stand, and {d} pulls the hips back down.'], { up: 1 });
  X('Up to the elbows', 'B', 'g_flat', ['g_back', 'B'], -.75, 3, 1.2, 'ground.escapes', 'ground.control',
    ['{a} gets an elbow under and turns to a hip. The hooks are still there.'], ['{a} is flat on the mat and cannot get a knee under.', '{a} tries to build up from the stomach, and the hips will not move.']);
  X('Turn over underneath', 'B', 'g_flat', ['g_mount', 'B'], -.6, 1.6, 1, 'ground.escapes', 'ground.control',
    ['{a} rolls over to face {d}, and that means full mount.'], ['{a} tries to turn over. {d} rides it.']);
  X('Free the wrist', 'B', 'g_wrist', ['g_turtle', 'B'], -.25, 3.2, .8, 'grapple.scramble', 'grapple.matReturn',
    ['{a} rips the wrist loose and gets both hands back on the mat.'], ['{a} has one arm to post with and nowhere to go.']);
  X('Stand with the wrist trapped', 'B', 'g_wrist', ['c_back', 'B'], -1.2, 1.6, 1.2, 'grapple.scramble', 'grapple.matReturn',
    ['{a} muscles up to the feet with {d} attached behind.'], ['{a} drives up off one hand, and {d} pulls that hand away.'], { up: 1 });
  X('Fight back to the fence', 'B', 'g_wrist', ['g_seated', 'B'], -.7, 1.8, 1, 'ground.escapes', 'grapple.cage',
    ['{a} turns the hips and sits back up against the {fence}.'], ['{a} crawls toward the {fence} on one arm.'], { need: 'wall' });

  X('Open the body triangle', 'T', 'g_bodytri', ['g_back', 'T'], 1.4, .5, .3, 'ground.backTake', 'ground.escapes',
    ['{a} unlocks the body triangle and goes back to two hooks.'], ['{a} keeps the triangle locked.']);
  X('Settle from the crucifix', 'T', 'g_crucifix', ['g_side', 'T'], 1, .5, .4, 'ground.control', 'ground.escapes',
    ['{a} lets the arm go and settles into side control.'], ['{a} keeps both arms trapped.']);
  X('Snap down from the head-and-arm', 'T', 'c_headarm', ['g_fronthead', 'T'], -.8, 1.6, 1, 'grapple.chain', 'clinch.balance',
    ['{a} pulls {d} down by the head and arm to a front headlock.'], ['{a} pulls down on the head. {d} stays upright.']);

  /* ================= LEGS ================= */
  X('Back out of the saddle', 'T', 'g_saddle', ['g_legs', 'T'], .8, .4, .4, 'sub.legs', 'sub.defense',
    ['{a} loses the knee line but keeps hold of the leg.'], ['{a} pinches the knees together.']);
  X('Climb to the saddle', 'T', 'g_legs', ['g_saddle', 'T'], -.7, 2.4, .9, 'sub.legs', 'sub.defense',
    ['{a} threads the leg across into the saddle. The heel is exposed.'], ['{a} tries to reach the saddle. {d} hides the knee line.']);
  X('Slip the leg free', 'B', 'g_legs', ['g_standover', 'T'], -.2, 3, .8, 'sub.defense', 'sub.legs',
    ['{a} clears the knee line, pulls the leg out and stands over {d}.'], ['{a} pushes on the foot to clear the knee.']);
  X('Come up on top', '*', 'g_legs', ['g_open', 'T'], -1.0, 1.6, 1, 'grapple.scramble', 'ground.guard',
    ['{a} wins the scramble and comes up on top.'], ['Both hands on both legs. A stalemate in the entanglement.']);
  X('Clear the knee line', 'B', 'g_saddle', ['g_legs', 'B'], -.55, 3.4, .9, 'sub.defense', 'sub.legs',
    ['{a} gets the knee clear of the saddle.'], ['{a} grips the ankle and tries to clear the knee.']);

  MMA.TRANSITIONS = list;
  /* The same list, looked up by starting position. */
  MMA.TRANSITIONS_FROM = {};
  for (const t of list) for (const p of t.from) (MMA.TRANSITIONS_FROM[p] = MMA.TRANSITIONS_FROM[p] || []).push(t);
})(globalThis.MMA = globalThis.MMA || {});
