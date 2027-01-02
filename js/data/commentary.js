/*
 * Play-by-play wording for strikes. Tokens: {a} actor, {d} other fighter,
 * {n} strike phrase, {s} short strike name, {list} combination, {fence} fence or ropes.
 */
(function (MMA) {
  const T = {
    landHard: ['{a} lands {n}, and it is a hard one.', '{a} cracks {d} with {n}.', '{n!} from {a} lands flush.', '{a} finds the target with {n}. {d} felt that.', 'Big connection. {n!} from {a}.'],
    landClean: ['{a} lands {n}.', '{a} connects with {n}.', '{a} gets home with {n}.', '{n!} lands for {a}.', '{a} times {n} nicely.'],
    landLight: ['{a} touches {d} with {n}.', '{a} scores with {n}, not much on it.', '{a} reaches {d} with {n}.', '{n!} grazes {d}.'],
    legLand: ['{a} lands {n}.', '{a} slams home {n}.', '{n!} from {a} smacks into the leg.', '{a} chops at the leg with {n}.', '{n!} lands, and {d} has to reset the stance.'],
    bodyLand: ['{a} lands {n}.', '{a} goes downstairs with {n}.', '{n!} from {a} thuds in.', '{a} sinks in {n}.'],
    block: ['{a} throws {n} into the guard.', '{d} blocks {n}.', '{d} gets the forearms up in front of {n}.', '{n!} from {a} is caught on the gloves.'],
    miss: ['{a} misses with {n}.', '{d} slips {n}.', '{d} leans away from {n}.', '{n!} from {a} hits nothing but air.', '{a} comes up short with {n}.', '{d} steps out of range of {n}.'],
    check: ['{d} checks {n}, shin on shin.', '{d} lifts the leg and checks {n}.'],
    comboAll: ['{a} goes {list}, and everything lands.', '{a} lets the hands go: {list}. All of it lands.', 'Beautiful work from {a}. {list!}, all on target.'],
    comboSome: ['{a} throws {list}. The {s} lands.', '{a} goes {list}, and the {s} gets through.', '{list!} from {a}. {d} eats the {s}.', '{a} works behind the {f0} and lands the {s}.'],
    comboNone: ['{a} throws {list}, but {d} covers up.', '{a} goes {list}. Nothing gets through.', '{d} slides out of the way as {a} unloads {list}.', '{list!} from {a}, all on the arms.'],
    comboCounter: ['{a} counters with {list}. The {s} lands.', '{a} fires right back, {list}, and the {s} finds a home.', '{a} waits for the opening and answers: {list}. {d} eats the {s}.'],
    counterLand: ['{a} makes {d} miss and answers with {n}.', '{a} counters with {n}!', '{d} overextends and {a} punishes it with {n}.', 'Sharp counter from {a}. {n!} lands.'],
    counterMiss: ['{a} looks to counter with {n}, just short.', '{a} fires {n} back and misses.'],
    swarmLand: ['{a} is swarming! {n!} lands!', '{a} pours it on. The {s} gets through!', '{a} smells the finish and lands {n}!'],
    swarmMiss: ['{a} unloads, and {d} is covering up!', '{a} throws everything at {d}, who shells up and moves!'],
    headTail: ["{d}'s head snaps back.", '{d} takes a step back.', 'The crowd heard that one.', '{d} nods as if to say it was nothing.', ''],
    bodyTail: ['{d} winces.', 'You could hear the air leave {d}.', "{d}'s elbows drop to cover the ribs.", ''],
    legTail: ["{d}'s lead leg buckles.", '{d} shakes the leg out.', '{d} is standing lighter on that leg now.', 'That thigh is already red.'],
    legBad: ["{d}'s leg gives for a moment. That is badly damaged.", '{d} can barely put weight on it.', '{d} switches stance to hide the leg.'],

    /* clinch and ground */
    closeLand: ['{a} lands {n}.', '{a} sneaks in {n}.', '{a} scores with {n}.', '{n!} from {a} gets through.'],
    closeHard: ['{a} lands {n}, and it hurts.', '{n!} from {a}. {d} felt that one.', '{a} rips {n} in tight!'],
    closeMiss: ['{a} throws {n}. {d} smothers it.', '{d} blocks {n}.', '{a} looks for {n}, no room for it.'],
    flurryMany: ['{a} drops {pl}, {num} of them clean.', '{pl!} from {a}. {num!} get through.', '{a} opens up with {pl} from {at}. {num!} land.'],
    flurryOne: ['{a} works {pl} from {at}. One gets in.', '{a} throws {pl}, and one sneaks through.', '{a} mixes in {pl}. {d} blocks most of it.'],
    flurryNone: ['{a} throws {pl}, and {d} ties up the arms.', '{d} holds the head tight and smothers {pl}.', '{a} chips away with {pl}, nothing clean.'],
    bottomLand: ['From the bottom, {a} lands {n}.', '{a} stays busy off the back with {n}.'],
    bottomMiss: ['{a} throws {n} and misses.', '{a} swings off the back without much on it.'],

    rock: ['{d} is hurt! The legs do a little dance!', '{d} is rocked and stumbling!', 'That wobbled {d} badly!', '{d} is on unsteady legs and looking for somewhere to hold!'],
    rockGround: ['{d} is dazed underneath!', '{d} is hurt on the bottom and covering up!'],
    kd: ['Down goes {d}! {a} dropped {d} with the {s}!', '{d} hits the canvas! What a {s}!', 'Knockdown! The {s} from {a} puts {d} on the seat of the shorts!'],
    kdBody: ['{d} folds and drops! That {s} to the body has shut everything down!', 'Body shot! {d} crumples after the {s}!'],
    kdLeg: ['{d} goes down holding the leg! The {s} took it away!'],
    koOut: ['{d} is out cold! {a} ends it with one {s}!', 'The {s} lands on the button and {d} is out before hitting the mat!', 'It is over! {d} falls stiff from the {s}!'],
    swing: ['Neither one is hiding now. They trade in the pocket!', 'Both land and both nod. The crowd is up!'],

    moveIn: ['{a} edges forward behind the lead hand.', '{a} steps in and takes the center.', '{a} walks {d} down.', '{a} cuts off an exit.'],
    moveOut: ['{a} circles away from the power side.', '{a} resets at range.', '{a} bounces out and takes a breath.', '{a} gives a little ground.'],
    cutoff: ['{a} cuts the angle and has {d} backed up to the {fence}.', '{d} is running out of room by the {fence}.'],
    offFence: ['{a} slides along the {fence} and gets back to open space.', '{a} angles off the {fence}.'],
    feint: ['{a} feints the shot and {d} bites.', '{a} shows the jab, pulls it back, and watches the reaction.', '{a} twitches the shoulder. {d} flinches.', '{a} stutter-steps and draws a reaction.'],
    angleOn: ['{a} steps the lead foot outside and has the angle.', '{a} pivots off the line. {d} has to turn.', '{a} slides to the open side of {d}.'],
    handsOn: ['Lead hands are locked up. {a} is winning the grip on the wrist.', '{a} traps the lead hand and looks for a way in.', 'Hand fighting at long range. {a} keeps slapping the jab hand down.'],
    levelOn: ['{a} drops the stance low and shows the shot.', '{a} bends the knees and touches the lead leg. {d} lowers the hands.'],
    shellOn: ['{d} shells up behind the gloves.', '{d} covers with a tight high guard and gives ground.'],
    kickCaught: ['{a} catches the kick!', '{a} traps the kick against the ribs!', '{a} takes the kick to grab hold of it.'],
    offBreak: ['{a} throws on the way out of the clinch.', '{a} lets one go off the break.'],
    still: ['Both fighters reading each other.', 'A quiet moment. Feints from both.', 'They circle in the center.', 'Lead hands pawing. Nobody wants to give the first mistake.'],
    clinchIn: ['{a} closes the distance and ties up. {at!}.', '{a} crashes in and grabs hold: {at}.', '{a} walks through the punches and gets to {at}.'],
    clinchFail: ['{a} reaches to tie up, and {d} circles out.', '{a} tries to clinch. {d} pushes off.'],
    clinchHurt: ['{a} grabs on, buying time to recover.', '{a} ties {d} up to stop the bleeding.'],
    collide: ['They crash together and tie up.', 'The exchange ends chest to chest.'],
    pullGuard: ['{a} jumps guard and pulls {d} to the mat.', '{a} sits down and pulls guard. That is where {a} wants to be.'],
    pullFail: ['{a} drops to pull guard. {d} backs out and waves {a} up.'],
    imanari: ['{a} rolls under for the legs. Imanari roll!'],
    kneeShot: ['{a} catches the level change with a knee!'],

    landAt: ['{a} settles into {at}.', '{a} lands in {at}.', 'They hit the mat with {a} in {at}.'],
    landBack: ['{a} comes down with {at}.'],
    fenceLand: ['They are right up against the {fence}.'],

    holdT: ['{a} keeps heavy pressure in {at}.', '{a} takes a moment to settle the position.', '{a} rides out the movement and stays on top.', '{a} pins the hips and thinks about the next step.', 'Slow, grinding work from {a}.'],
    holdB: ['{a} holds on tight and slows it down.', '{a} controls the wrists from the bottom.', '{a} ties up the posture.', '{a} hugs the head and waits for an opening.'],
    /* game plans: {v} is what the plan says the fighter does, {plan} its name */
    planSelf: ['{a} {v}.', 'New look from {a}, who {v}.', '{a} makes a change and {v}.'],
    planHeard: ['{a} hears it and {v}.', '{a} nods and {v}.'],
    planDeaf: ['{a} does not react to the corner.', '{a} hears it but keeps doing the same thing.'],
    planYes: ['{a} nods. New plan: “{plan}.”', '{a} agrees. The plan is now “{plan}.”'],
    planNo: ['{a} shakes it off. The answer is still “{plan}.”', '{a} disagrees with the corner and sticks with “{plan}.”'],
    planAsk: ['{a} has an idea on the stool: “{plan}.” The corner likes it.', '{a} tells the corner it is time to change: “{plan}.”'],
    planOwn: ['{a} lays out a new plan on the stool: “{plan}.” The corner nods.', '{a} does the talking this time. From now on it is “{plan}.”'],
    planSame: ['No changes for {a}. The plan is still “{plan}.”', '{a} nods. Same plan: “{plan}.”'],
    holdCB: ['{a} fights the grip and keeps a wide base.', '{a} hangs on and looks for space.', '{a} stays patient and hand-fights.', '{a} leans back into {d} to slow things down.'],
    holdK: ['{a} stays tight and protects the neck.', '{a} keeps the elbows in and waits for a gap.', '{a} takes a breath and fights the hands.'],
    coverMiss: ['{a} throws {n}. {d} turns the head away from it.', '{a} looks for {n}, and it glances off the shoulder.'],
    coverNone: ['{a} throws {pl}, mostly off the shoulders and arms.', '{a} works {pl}. {d} moves the head and nothing lands clean.'],
    holdC: ['{a} leans on {d} against the {fence}.', 'Head position battle in the clinch.', '{a} grinds away, forehead under the chin.', 'They fight for grips.', '{a} makes {d} carry the weight.'],

    subMid: ['{a} adjusts the grip. {d} is still in trouble.', '{d} fights the hands and tries to stay calm.', '{a} keeps squeezing.', 'No panic from {d}, but {a} has a good grip on {grip}.', '{d} looks for a way out of {grip}.'],
    subMidJoint: ['{a} keeps control of the limb and adjusts the angle.', '{d} grips the hands together and tries to stay calm.', '{a} has {grip}, but {d} is still defending.', '{d} looks for a way out of {grip}.', '{a} shifts the hips to get more leverage.'],
    subHigh: ["{grip!} is deep! {d}'s face is changing color!", '{a} re-grips and squeezes with everything!', '{d} is grimacing! This is very tight!', '{ref} moves in for a close look!'],
    subHighJoint: ['The joint is bending the wrong way!', '{a} arches harder on {grip}! {d} is grimacing!', '{ref} drops down for a close look!', '{d} is in serious danger here!'],
    subLow: ['{d} is finding space. {grip!} is slipping.', '{d} gets a hand inside and can breathe again.', '{a} is losing the angle.'],
    subLowJoint: ['{d} is working free. {grip!} is slipping.', '{d} turns with the pressure and eases it.', '{a} is losing the angle.'],
    subOut: ['{d} is out of {grip}! Great defense.', '{d} escapes! {a} had it close.', '{d} survives {grip} and the crowd shows its respect.'],
    tap: ['{d} taps! {a} wins with the {sub}!', 'There is the tap! The {sub} gets it done for {a}!', '{d} has no choice and taps to the {sub}!'],
    sleep: ['{d} will not tap, and {d} is out! {ref} jumps in. {a} put {d} to sleep with the {sub}!'],
    snap: ['Something popped! {ref} stops it at once. The {part} is gone, and {a} wins by {sub}!']
  };
  MMA.TEXT = T;

  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  /* {key!} capitalises the inserted value. Unknown tokens are left for the engine. */
  MMA.fill = (tpl, vars) => tpl.replace(/\{(\w+)(!?)\}/g, (m, k, c) =>
    vars[k] == null ? m : c ? cap(String(vars[k])) : String(vars[k]));

  const NUM = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
  MMA.numWord = n => NUM[n] || String(n);

  /* Turns the results of an exchange at range into one line of play-by-play. */
  MMA.describeExchange = function (line, rng, res, o) {
    const S = MMA.STRIKES, landed = res.filter(r => r.land);
    const best = landed.slice().sort((x, y) => y.shock - x.shock)[0];
    const first = S[res[0].id];
    let text;
    const vars = { list: res.map(r => S[r.id].s).join(', '), f0: first.s };
    if (o.swarm) {
      text = line(best ? T.swarmLand : T.swarmMiss);
    } else if (res.length === 1) {
      const r = res[0], s = first;
      if (o.counter) text = line(r.land ? T.counterLand : T.counterMiss);
      else if (r.land) text = line(s.tgt === 'legs' ? T.legLand : r.q === 'hard' ? T.landHard : s.tgt === 'body' ? T.bodyLand : r.q === 'light' ? T.landLight : T.landClean);
      else text = line(r.how === 'check' ? T.check : r.how === 'block' ? T.block : T.miss);
    } else {
      let pool = landed.length === res.length ? T.comboAll : landed.length ? T.comboSome : T.comboNone;
      if (o.counter && landed.length) pool = T.comboCounter;
      if (best && S[best.id].s === first.s) pool = pool.filter(x => !x.includes('{f0}'));
      text = line(pool);
    }
    const main = S[(best || res[0]).id];
    vars.n = rng.pick(main.n); vars.s = main.s;
    text = MMA.fill(text, vars);
    if (best && best.q === 'hard' && !o.quiet) {
      const tail = rng.pick(main.tgt === 'head' ? T.headTail : main.tgt === 'body' ? T.bodyTail : o.legs > 55 ? T.legBad : T.legTail);
      if (tail) text += ' ' + tail;
    }
    return text;
  };
})(globalThis.MMA = globalThis.MMA || {});
