/*
 * Game plans. Every fighter has one offense plan and one defense plan, and each plan is filled in
 * with four sub-plans, one per slot (MMA.SLOTS). js/engine/gameplan.js picks and changes them.
 *
 * name  : shown on screen          cue : what the corner says        v : "{a} <v>." in the play-by-play
 * fit   : (a, d) => points from the fighter's sub-stats `a` against the opponent's `d`. Main plans also
 *         get r, the edge in strike, clinch and td
 * live  : (x) => points from what has happened in the fight (see `view` in gameplan.js)
 * drop  : why a corner would give it up      why : why a corner would ask for it
 * likes : points by background               fam : which main plans an offense sub-plan belongs to
 * m     : what it changes. Plain keys multiply (1 = no change). Keys in MMA.PLAN_ADD are added:
 *         acc, d* = chance to land / to be hit, taken down, tied up or submitted.  stand = wants the feet
 * seek  : extra value for a position, 'g_back|T' (on top) or '|B' (underneath)
 * Every sub-plan gives something up for what it gains.
 */
(function (MMA) {
  MMA.SLOTS = {
    off: [['setup', 'Setup'], ['attack', 'Attack'], ['finish', 'Finish'], ['pace', 'Pace']],
    def: [['strikes', 'Strikes'], ['space', 'Space'], ['ties', 'Tie-ups'], ['mat', 'On the mat']]
  };
  MMA.PLAN_ADD = ['acc', 'dHead', 'dBody', 'dLegs', 'dBig', 'dPower', 'dGround', 'dTd', 'dTdC', 'dTie', 'dSub', 'stand', 'offFence', 'tie'];

  /* How a technique has gone so far, about -14 to 14 points. `base` is its usual success rate. */
  const going = (log, tag, base) => { const t = log[tag]; return !t || t.n < 3 ? 0 : MMA.clamp((t.ok / t.n - base) * 38 * Math.min(1, t.n / 9), -14, 14); };
  /* How much the other fighter has done with it. */
  const pain = (log, tag, k = .3) => (log[tag] ? Math.min(18, log[tag].v * k) : 0);
  const tries = (log, tag) => (log[tag] ? log[tag].n : 0);
  const av = (...x) => x.reduce((s, y) => s + y, 0) / x.length;

  /* ================= OFFENSE ================= */
  MMA.OFFENSE = {
    outbox: { name: 'Stick and move', fam: 'strike', range: 'kicking', cue: 'Stick and move. Hit and do not be there.', v: 'goes back to sticking and moving', likes: { karate: 5, boxing: 2, kickboxing: 1 },
      fit: (a, d, r) => r.strike + .4 * (a.strike.footwork - d.strike.footwork) + .2 * (a.strike.speed - d.strike.speed) + .15 * (d.strike.power - a.chin.jaw),
      live: x => going(x.me, 'head', .38) * .5 + pain(x.them, 'head', .12), drop: 'Moving around is not winning you anything.', why: 'You do not need to stand there and trade.',
      m: { strike: 1.05, td: .6, clinch: .5, move: 1.25, single: 1.25, kick: 1.1, dHead: .08, long: .8 } },
    pressure: { name: 'Walk them down', fam: 'strike', range: 'pocket', cue: 'Walk them down. Make them fight every second.', v: 'starts walking {d} down', likes: { boxing: 3, muaythai: 4, kickboxing: 2 },
      fit: (a, d, r) => r.strike + .25 * (a.strike.power - d.strike.power) + .25 * (a.cardio.striking - d.cardio.striking) + .2 * (a.chin.jaw - d.strike.accuracy) + .15 * (a.iq.ringcraft - d.strike.footwork),
      live: x => (55 - x.o.stamina) * .25 + going(x.me, 'combo', .58) * .6 - pain(x.them, 'counter', .5), drop: 'You are walking onto shots.', why: 'They do not like it when you come forward.',
      m: { strike: 1.2, move: .9, td: .7, fence: 1.8, long: 1.35, dHead: -.07, body: 1.15 } },
    counter: { name: 'Draw and counter', fam: 'strike', range: 'kicking', cue: 'Let them lead. Make them miss and make them pay.', v: 'sits back and waits to counter', likes: { karate: 3, boxing: 2 },
      fit: (a, d, r) => r.strike + .4 * (a.iq.read - d.strike.feint) + .2 * (a.strike.accuracy - d.strike.evade) - 1,
      live: x => going(x.me, 'counter', .45) + (tries(x.them, 'combo') - tries(x.me, 'combo')) * .3 - (x.lead < -.6 ? 8 : 0), drop: 'You are waiting too long.', why: 'They are open every time they throw.',
      m: { strike: .8, counter: 2.1, feint: 1.5, acc: .04, td: .7, clinch: .6, tempo: .9 } },
    power: { name: 'Hunt the knockout', fam: 'strike', range: 'pocket', cue: 'Sit down on your punches. One clean shot ends this.', v: 'starts loading up on power shots', likes: { boxing: 1, wrestling: 2, kickboxing: 1 },
      fit: (a, d, r) => r.strike + .45 * (a.strike.power - d.chin.jaw) + .1 * (a.strike.power - a.cardio.tank) + 1,
      live: x => x.o.dmg.head * .22 + x.kd * 9 + going(x.me, 'power', .31), drop: 'You are swinging at air.', why: 'You hurt them when you land clean.',
      m: { strike: 1, power: 1.7, jab: .7, single: 1.2, long: .75, pow: 1.05, acc: -.05, td: .7, legs: .7 } },
    kicks: { name: 'Kick from range', fam: 'strike', range: 'kicking', cue: 'Stay at kicking range and chop away.', v: 'settles at kicking range and starts chopping', likes: { muaythai: 5, kickboxing: 5, karate: 4 },
      fit: (a, d, r) => r.strike + .4 * (a.strike.kicks - d.strike.footwork) + .2 * (a.strike.kicks - d.chin.legs) - .15 * (d.grapple.shot - a.grapple.sprawl),
      live: x => going(x.me, 'kick', .58) - tries(x.them, 'td') * .8 + x.o.dmg.legs * .1, drop: 'The kicks are giving them too much.', why: 'They have no answer for the kicks.',
      m: { strike: 1.05, kick: 1.55, punch: .92, move: 1.1, td: .6, clinch: .6, dHead: .08, acc: .07 } },
    clinch: { name: 'Tie up and maul', fam: 'clinch', cue: 'Get your hands on them and rough them up inside.', v: 'looks to tie up and rough {d} up inside', likes: { muaythai: 5, judo: 1, wrestling: 1 },
      fit: (a, d, r) => r.clinch + .25 * (av(a.clinch.knees, a.clinch.elbows, a.clinch.dirtyBoxing) - d.clinch.control) + .15 * (a.cardio.grappling - d.cardio.grappling),
      live: x => going(x.me, 'inside', .57) + going(x.me, 'tie', .57) * .6 - pain(x.them, 'inside', .25), drop: 'You are losing the clinch.', why: 'They want no part of you inside.',
      m: { clinch: 1.5, strike: .9, td: .75, brk: .55, inside: 1.35 } },
    throws: { name: 'Grip and throw', fam: 'clinch', cue: 'Get your grip and put them on the floor.', v: 'goes looking for the grip and the throw', likes: { judo: 8 },
      fit: (a, d, r) => av(r.clinch, r.td) + .4 * (a.clinch.throws - d.clinch.balance),
      live: x => going(x.me, 'throw', .36) + going(x.me, 'tie', .57) * .5, drop: 'They are ready for the throws.', why: 'Their balance is there to be broken.',
      m: { clinch: 1.25, td: 1, strike: .85, 'td:throw': 1.35, 'td:trip': 1.4, 'td:shot': .5, brk: .7, inside: .85 } },
    wrestle: { name: 'Take down and control', fam: 'mat', cue: 'Take them down and stay on top.', v: 'goes to work on the takedown', likes: { wrestling: 5 },
      fit: (a, d, r) => r.td + .3 * (a.grapple.shot - d.grapple.sprawl) + .2 * (a.ground.control - d.ground.escapes),
      live: x => going(x.me, 'td', .33) * 1.3 + (x.me.top || 0) * .04 - (x.f.stamina < 40 ? 8 : 0) + pain(x.them, 'head', .12), drop: 'The shots are not there.', why: 'They cannot stop your takedown.',
      m: { td: 1.2, strike: .93, clinch: 1.05, holdT: 1.25, sub: .8, pull: .2, up: 1 } },
    subs: { name: 'Get it down, hunt the sub', fam: 'mat', cue: 'Get it to the mat and hunt the finish.', v: 'wants this on the mat to hunt a submission', likes: { bjj: 8, judo: 1 },
      fit: (a, d, r) => r.td + .35 * (av(a.sub.setup, a.sub.finish, a.sub.chokes) - d.sub.defense) + .1 * (a.ground.backTake - d.ground.escapes),
      live: x => going(x.me, 'sub', .13) + going(x.me, 'td', .33) * .8 + x.threat * 6, drop: 'They are defending the subs well.', why: 'They were scared of your grappling.',
      m: { td: 1.12, strike: .93, sub: 1.25, holdT: .8, gnp: .85, pull: 1.6, pass: 1.1 } },
    mix: { name: 'Mix strikes and shots', fam: 'strike mat', cue: 'Mix it up. Punch, shoot, punch again. Keep them guessing.', v: 'starts mixing punches and takedowns', likes: { wrestling: 2, bjj: 1, judo: 1 },
      fit: (a, d, r) => av(r.strike, r.td) + 19 - Math.abs(r.strike - r.td) * .12 + .2 * (a.iq.selection - d.iq.read) + .15 * (a.strike.feint - d.iq.read),
      live: x => (going(x.me, 'td', .33) + going(x.me, 'head', .38)) * .4 + 2, drop: 'You are caught between two plans.', why: 'You have become easy to read.',
      m: { td: 1.15, strike: 1.05, feint: 1.3, reactive: 1.3, acc: .02 } },
    /* only chosen while a fight is going on */
    allout: { name: 'All-out for the finish', fam: 'strike clinch mat', only: 'live', cue: 'You need a finish. Leave it all in there.', v: 'throws caution away and goes for the finish', likes: {},
      fit: (a, d, r) => Math.max(r.strike, r.clinch, r.td), live: x => (x.lead < -.5 && x.left === 1 ? 14 + 16 * x.t : x.lead < -1.4 && x.left === 2 ? 6 : -30), why: 'You are down on the cards.',
      m: { strike: 1.3, td: 1.1, power: 1.3, sub: 1.35, gnp: 1.35, holdT: .5, holdC: .6, dHead: -.1, pow: 1.04, tempo: 1.12, move: .75 } },
    coast: { name: 'Protect the lead', fam: 'strike clinch mat', only: 'live', cue: 'You are ahead. Be smart, no gifts.', v: 'plays it safe to protect the lead', likes: {},
      fit: (a, d, r) => Math.max(r.strike, r.clinch, r.td), live: x => (x.lead > .8 && x.left === 1 ? 8 + 8 * x.t : -30), why: 'You are winning this.',
      m: { strike: .82, move: 1.25, power: .6, single: 1.3, holdT: 1.35, holdC: 1.3, sub: .7, dHead: .09, tempo: .9 } }
  };

  /* ================= OFFENSE: SUB-PLANS ================= */
  MMA.OFF_SUBS = {
    /* setup */
    jab: { slot: 'setup', fam: 'strike', name: 'Work behind the jab', cue: 'Jab first. Everything comes off the jab.', v: 'goes back behind the jab', likes: { boxing: 8 },
      fit: (a, d) => .6 * a.strike.speed + .4 * a.strike.accuracy - .6 * d.strike.evade - .4 * d.strike.block, live: x => going(x.me, 'jab', .43), drop: 'The jab is not landing.', why: 'The jab is there all night.', m: { jab: 2.3, long: 1.15, big: .7, acc: .03 } },
    feints: { slot: 'setup', fam: 'strike mat', name: 'Feint before you go', cue: 'Show it first. Feint, then go.', v: 'starts selling feints', likes: { karate: 5 },
      fit: (a, d) => a.strike.feint - d.iq.read, live: x => going(x.me, 'feint', .46) * .8, drop: 'They are not buying the feints.', why: 'They are reading every attack.', m: { feint: 2.6, strike: .95, angle: 1.2 } },
    teeps: { slot: 'setup', fam: 'strike', name: 'Long kicks to find range', cue: 'Use the teep. Keep them on the end of it.', v: 'pushes {d} off with long kicks', likes: { muaythai: 9, karate: 7, kickboxing: 1 },
      fit: (a, d) => .7 * a.strike.kicks + .3 * a.strike.footwork - .5 * d.strike.footwork - .5 * d.grapple.scramble, live: x => going(x.me, 'long', .61), drop: 'They are catching up to the long kicks.', why: 'You let them get too close.', m: { 'x:teep': 2.6, 'x:sideKick': 2.2, 'x:thighTeep': 2.2, 'x:oblique': 1.6, dTie: .08, punch: .95 } },
    cutoff: { slot: 'setup', fam: 'strike clinch mat', name: 'Cut off the {cage}', cue: 'Do not follow. Cut them off and get them on the {fence}.', v: 'cuts off the {cage} and takes away the space', likes: { wrestling: 4, boxing: 2, muaythai: 2 },
      fit: (a, d) => .6 * a.iq.ringcraft + .4 * a.strike.footwork - .6 * d.strike.footwork - .4 * d.iq.ringcraft + 3, live: x => MMA.clamp((x.them.fenced || 0) * .1, 0, 9) - 2, drop: 'You are only following them around.', why: 'They have too much room.', m: { fence: 2.4, move: 1.12, feint: .8 } },
    punchIn: { slot: 'setup', fam: 'clinch mat', name: 'Punch your way in', cue: 'Hands first, then grab. Do not reach.', v: 'starts hiding the entries behind punches', likes: { wrestling: 4, muaythai: 3 },
      fit: (a, d) => .5 * a.strike.speed + .5 * a.strike.power - .5 * d.strike.footwork - .5 * d.iq.read + 7, live: x => going(x.me, 'head', .38) * .6 + (tries(x.me, 'td') > 3 ? -going(x.me, 'td', .33) * .3 : 0), drop: 'You are getting stuck in exchanges.', why: 'You are grabbing from too far out.', m: { strike: 1.12, 'x:overhand': 1.5, jab: 1.3, tie: .12, entry: 1.35 } },
    levels: { slot: 'setup', fam: 'mat', name: 'Fake the level change', cue: 'Touch the knee, come up top. Make them guess.', v: 'starts faking the level change', likes: { wrestling: 5, bjj: 2 },
      fit: (a, d) => .5 * a.strike.feint + .5 * a.grapple.shot - .5 * d.iq.read - .5 * d.grapple.sprawl + 1, live: x => going(x.me, 'feint', .46) * .6 + going(x.me, 'td', .33) * .3, drop: 'They stopped reacting to the level change.', why: 'They sprawl before you even shoot.', m: { feint: 1.9, level: 2.2, 'x:overhand': 1.4, td: 1.05 } },
    timing: { slot: 'setup', fam: 'mat', name: 'Shoot under their punches', cue: 'Wait for the punch and go under it.', v: 'waits to duck under the punches', likes: { wrestling: 3 },
      fit: (a, d) => .5 * a.iq.read + .5 * a.grapple.shot - .5 * d.strike.feint - .5 * d.strike.speed + 2, live: x => tries(x.them, 'combo') * .35 - 3, drop: 'They are not throwing enough to time.', why: 'They are open underneath every time they punch.', m: { reactive: 3, td: .9, move: 1.1 } },
    handfight: { slot: 'setup', fam: 'clinch mat', name: 'Win the hand fight', cue: 'Take the lead hand away, then grab.', v: 'starts fighting for the lead hand', likes: { judo: 8, muaythai: 3 },
      fit: (a, d) => .6 * a.clinch.control + .4 * a.clinch.pummel - .5 * d.clinch.breaks - .5 * d.strike.footwork, live: x => going(x.me, 'tie', .57), drop: 'They keep slipping out of the grips.', why: 'They are winning the grips.', m: { hands: 2.6, tie: .1, clinch: 1.15, strike: .95 } },
    /* attack */
    legs: { slot: 'attack', fam: 'strike', name: 'Attack the lead leg', cue: 'Take that lead leg away.', v: 'starts to chop at the lead leg', likes: { muaythai: 5, kickboxing: 7, karate: 1 },
      fit: (a, d) => .8 * a.strike.kicks + .2 * a.strike.speed - .5 * d.chin.legs - .5 * d.strike.footwork + 2, live: x => going(x.me, 'legs', .66) + x.o.dmg.legs * .3, drop: 'They are checking the low kicks.', why: 'That lead leg is going.', m: { legs: 2.5, 'x:calfKick': 1.3, head: .9 } },
    body: { slot: 'attack', fam: 'strike clinch', name: 'Dig to the body', cue: 'Go downstairs. Take the air out of them.', v: 'starts digging to the body', likes: { boxing: 4, muaythai: 4 },
      fit: (a, d) => .5 * a.strike.power + .5 * a.strike.accuracy - .6 * d.chin.body - .4 * d.cardio.breathing, live: x => going(x.me, 'body', .57) + x.o.dmg.body * .3 + (x.left > 2 ? 2 : 0), drop: 'The body work is getting blocked.', why: 'They do not like it to the body.', m: { body: 2.4, head: .92 } },
    combos: { slot: 'attack', fam: 'strike', name: 'Put combinations together', cue: 'Three and four at a time. Do not stop at one.', v: 'starts putting longer combinations together', likes: { kickboxing: 6, boxing: 5 },
      fit: (a, d) => .5 * a.strike.speed + .5 * a.cardio.striking - .5 * d.strike.block - .5 * d.iq.read + 3, live: x => going(x.me, 'combo', .58) + (x.f.stamina < 45 ? -9 : 0), drop: 'You are too tired for long combinations.', why: 'One at a time is not enough.', m: { long: 2.2, single: .6, punch: 1.1, dHead: -.03 } },
    upstairs: { slot: 'attack', fam: 'strike', name: 'Straight shots to the head', cue: 'Straight down the middle. Head shots.', v: 'goes headhunting with straight shots', likes: { boxing: 2, karate: 3 },
      fit: (a, d) => .7 * a.strike.accuracy + .3 * a.strike.power - .6 * d.strike.block - .4 * d.strike.evade + 1, live: x => going(x.me, 'head', .38) + x.o.dmg.head * .12, drop: 'They are seeing every head shot.', why: 'The hands are too low over there.', m: { head: 1.5, 'x:cross': 1.8, 'x:blitz': 1.2, legs: .75, body: .8 } },
    knees: { slot: 'attack', fam: 'clinch', name: 'Knees up the middle', cue: 'Pull the head down and knee.', v: 'goes to the knees inside', likes: { muaythai: 9 },
      fit: (a, d) => a.clinch.knees - .5 * d.clinch.control - .5 * d.chin.body, live: x => going(x.me, 'knee', .64), drop: 'They are smothering the knees.', why: 'The knees are hurting them.', m: { knee: 2, elbow: .8 }, seek: { 'c_plum|T': 2.2, 'c_collar|T': .8 } },
    elbows: { slot: 'attack', fam: 'clinch', name: 'Elbows on the break', cue: 'Elbow inside, elbow on the way out.', v: 'starts slicing with elbows', likes: { muaythai: 5 },
      fit: (a, d) => a.clinch.elbows - .5 * d.strike.block - .5 * d.chin.skin + 5, live: x => going(x.me, 'elbow', .42) + x.o.cuts.length * 4, drop: 'The elbows are not there.', why: 'One more elbow opens that cut.', m: { elbow: 2.4, spin: 1.2, knee: .8, breakHit: 2 } },
    dirty: { slot: 'attack', fam: 'clinch', name: 'Dirty boxing on the {fence}', cue: 'Head in the chest and work short punches.', v: 'leans in and works short punches', likes: { boxing: 8, wrestling: 4 },
      fit: (a, d) => .7 * a.clinch.dirtyBoxing + .3 * a.grapple.cage - .5 * d.clinch.control - .5 * d.clinch.breaks + 5, live: x => going(x.me, 'inside', .57), drop: 'You are only leaning in there.', why: 'You can pin them and work.', m: { 'x:dirtyHook': 2, 'x:clinchBody': 1.8, 'x:shortUpper': 1.8, inside: 1.15, press: 1.6 } },
    openShots: { slot: 'attack', fam: 'mat', name: 'Shoot in the open', cue: 'Good shots in open space. Get to the hips.', v: 'looks for the shot in open space', likes: { wrestling: 4, bjj: 1 },
      fit: (a, d) => .6 * a.grapple.shot + .4 * a.grapple.drive - d.grapple.sprawl + 2, live: x => going(x.me, 'shot', .27) * 1.2, drop: 'They are sprawling on everything.', why: 'They are flat footed. The shot is there.', m: { 'td:shot': 1.7, td: 1.08, clinch: .8 } },
    chain: { slot: 'attack', fam: 'mat clinch', name: 'Chain takedowns on the {fence}', cue: 'Put them on the {fence} and chain it. First, second, third attempt.', v: 'takes the wrestling to the {fence}', likes: { wrestling: 4, bjj: 1 },
      fit: (a, d) => .5 * a.grapple.chain + .5 * a.grapple.cage - .5 * d.grapple.cage - .5 * d.clinch.balance, live: x => -going(x.me, 'shot', .27) * .5 + going(x.me, 'td', .33) * .5, drop: 'You are burning energy on the {fence}.', why: 'One shot is not enough. Chain them.', m: { tdc: 1.5, press: 1.9, clinch: 1.2, 'td:body': 1.3 } },
    trips: { slot: 'attack', fam: 'mat clinch', name: 'Trips from the body lock', cue: 'Lock your hands and trip them.', v: 'looks for the body lock and the trip', likes: { judo: 4, bjj: 2, muaythai: 2 },
      fit: (a, d) => .6 * a.clinch.throws + .4 * a.clinch.pummel - .7 * d.clinch.balance - .3 * d.clinch.pummel, live: x => going(x.me, 'trip', .41), drop: 'The trips are not working.', why: 'They stand tall in the clinch.', m: { 'td:trip': 2.2, clinch: 1.25, 'td:shot': .7 }, seek: { 'c_bodylock|T': 1.6, 'c_dblunder|T': 1 } },
    hipThrows: { slot: 'attack', fam: 'clinch', name: 'Hip throws from the over-under', cue: 'Turn your hips in and throw.', v: 'starts turning in for hip throws', likes: { judo: 10 },
      fit: (a, d) => a.clinch.throws - .6 * d.clinch.balance - .4 * d.grapple.scramble - 2, live: x => going(x.me, 'throw', .36), drop: 'They sit on every throw.', why: 'They are leaning on you. Throw them.', m: { 'td:throw': 2, tdc: 1.2, 'td:shot': .6 } },
    /* finish */
    swarm: { slot: 'finish', fam: 'strike clinch', name: 'Swarm when they are hurt', cue: 'If you hurt them, do not let them breathe.', v: 'is ready to pour it on', likes: { boxing: 2, kickboxing: 3 },
      fit: (a, d) => .5 * a.strike.speed + .5 * a.cardio.striking - .5 * d.chin.recovery - .5 * d.iq.composure, live: x => x.kd * 5 + x.o.dmg.head * .1, why: 'You had them hurt and let them go.', m: { swarm: 1.7, strike: 1.03 } },
    bigRight: { slot: 'finish', fam: 'strike', name: 'Set up the big punch', cue: 'Hide the big one behind the small ones.', v: 'is lining up the big punch', likes: { boxing: 3, wrestling: 3, judo: 3 },
      fit: (a, d) => .8 * a.strike.power + .2 * a.strike.feint - .7 * d.chin.jaw - .3 * d.strike.evade + 1, live: x => going(x.me, 'power', .31) + x.o.dmg.head * .15, drop: 'You are loading up and they see it.', why: 'The chin is in the air.', m: { power: 1.6, pow: 1.02, acc: -.02 } },
    headKick: { slot: 'finish', fam: 'strike', name: 'Hide the head kick', cue: 'They drop that hand. Go over the top with the kick.', v: 'starts looking for the head kick', likes: { kickboxing: 5, karate: 7, muaythai: 2 },
      fit: (a, d) => .7 * a.strike.kicks + .3 * a.strike.feint - .5 * d.strike.block - .5 * d.iq.read, live: x => tries(x.me, 'legs') * .4 + tries(x.me, 'body') * .3 - 3, drop: 'They are waiting for the head kick.', why: 'They are dropping the hands to the body.', m: { 'x:headKick': 2.2, 'x:questionKick': 2, 'x:switchHigh': 2, 'x:frontKickHead': 1.6, 'x:hookKick': 1.5 } },
    steal: { slot: 'finish', fam: 'strike clinch', name: 'Steal rounds with a takedown', cue: 'Last minute, take them down and bank it.', v: 'looks for a late takedown to bank the round', likes: { karate: 1 },
      fit: (a, d) => .5 * a.grapple.shot + .5 * a.iq.selection - .8 * d.grapple.sprawl - .2 * d.iq.read + 3, live: x => (Math.abs(x.lead) < .6 ? 3 : 0) + going(x.me, 'td', .33) * .6, drop: 'Forget the takedown.', why: 'These rounds are close.', m: { lateTd: 2.6, reactive: 1.4 } },
    dragDown: { slot: 'finish', fam: 'clinch', name: 'Drag it down when they tire', cue: 'When they get heavy, put them down.', v: 'looks to drag it to the mat', likes: { judo: 4, muaythai: 1 },
      fit: (a, d) => .5 * a.grapple.chain + .5 * a.ground.control - .5 * d.cardio.grappling - .5 * d.grapple.scramble, live: x => (60 - x.o.stamina) * .3, why: 'They are fading. Put them on the mat.', m: { tdc: 1.5, lateTd: 1.3, inside: .9 } },
    pound: { slot: 'finish', fam: 'mat', name: 'Ground and pound', cue: 'Posture up and drop leather.', v: 'starts posturing up and dropping punches', likes: { wrestling: 6, boxing: 5, muaythai: 5, kickboxing: 5, karate: 3 },
      fit: (a, d) => .7 * a.ground.gnp + .3 * a.strike.power - .5 * d.ground.guard - .5 * d.chin.jaw, live: x => going(x.me, 'gnp', .55) + x.o.dmg.head * .1, drop: 'You are losing position to punch.', why: 'They are covering up down there. Hit them.', m: { gnp: 1.6, sub: .6, holdT: .85, dSub: -.06 } },
    backHunt: { slot: 'finish', fam: 'mat', name: 'Take the back and the neck', cue: 'Make them turn, take the back, finish the choke.', v: 'goes hunting for the back', likes: { bjj: 7, wrestling: 2 },
      fit: (a, d) => .5 * a.ground.backTake + .5 * a.sub.chokes - .5 * d.sub.defense - .5 * d.ground.escapes, live: x => tries(x.them, 'up') * .8 + going(x.me, 'sub', .13) * .5, drop: 'They are protecting the back well.', why: 'They give up the back every time they stand.', m: { 'sub:chokes': 1.7, sub: 1.15, gnp: .85, pass: 1.15 }, seek: { 'g_hook|T': 1.8, 'g_back|T': 1.8, 'g_turtle|T': .8 } },
    armHunt: { slot: 'finish', fam: 'mat', name: 'Isolate an arm', cue: 'Settle on top and isolate an arm.', v: 'starts working for an arm', likes: { judo: 7, bjj: 2 },
      fit: (a, d) => .7 * a.sub.arms + .3 * a.ground.control - .6 * d.sub.defense - .4 * d.ground.escapes + 2, live: x => going(x.me, 'sub', .13), drop: 'They are hiding the arms.', why: 'They are pushing with straight arms.', m: { 'sub:arms': 2, sub: 1.15, gnp: .85 }, seek: { 'g_side|T': .7, 'g_mount|T': .8, 'g_kesa|T': .7 } },
    legHunt: { slot: 'finish', fam: 'mat', name: 'Go after the legs', cue: 'If the top is not there, dive on a leg.', v: 'starts attacking the legs', likes: { bjj: 1 },
      fit: (a, d) => a.sub.legs - d.sub.defense - 2, live: x => going(x.me, 'sub', .13) * .6, drop: 'The leg locks are costing you position.', why: 'They have no idea about leg locks.', m: { 'sub:legs': 2.4, sub: 1.1, pull: 1.4 }, seek: { 'g_legs|T': 2.6, 'g_saddle|T': 1.5 } },
    ride: { slot: 'finish', fam: 'mat', name: 'Ride and drain them', cue: 'Heavy hips. Make them carry you.', v: 'settles in to ride and drain {d}', likes: { wrestling: 5, judo: 4 },
      fit: (a, d) => .6 * a.ground.control + .4 * a.cardio.grappling - .5 * d.ground.escapes - .5 * d.cardio.grappling, live: x => (x.me.top || 0) * .03 + (x.lead > .5 ? 4 : 0) - (x.lead < -.5 ? 5 : 0), drop: 'Holding is not enough. Do some damage.', why: 'Every minute on top is a round.', m: { holdT: 1.7, sub: .7, pass: .9, drain: 1.25 } },
    /* pace: at() multiplies how often the fighter leads. r and R = round and rounds, t = part of the round gone, s = seconds left */
    fast: { slot: 'pace', fam: 'strike clinch mat', name: 'Start fast', cue: 'Get on them early.', v: 'picks up the pace', likes: { boxing: 1 },
      fit: (a, d) => .5 * a.strike.power + .5 * d.cardio.tank - .5 * a.cardio.tank - .5 * d.chin.jaw + 1, live: x => (x.round > 1 ? -8 : 0), drop: 'The fast start is over. Settle down.', at: p => (p.r === 1 ? 1.22 : .95), m: {} },
    push: { slot: 'pace', fam: 'strike clinch mat', name: 'Push a hard pace', cue: 'Turn it up. They cannot keep up with you.', v: 'turns the pace up', likes: { kickboxing: 2, wrestling: 2 },
      fit: (a, d) => av(a.cardio.tank, a.cardio.striking, a.cardio.late) - av(d.cardio.tank, d.cardio.striking, d.cardio.late), live: x => (x.f.stamina - x.o.stamina) * .35 + (x.lead < -.5 ? 4 : 0), drop: 'You are running out of gas.', why: 'Look across. That is a tired fighter.', at: () => 1.14, m: {} },
    steady: { slot: 'pace', fam: 'strike clinch mat', name: 'Steady pace', cue: 'Steady. Your pace, not theirs.', v: 'settles into a steady pace', likes: {},
      fit: a => 2 + .08 * (a.iq.pace - 70), live: x => (x.f.stamina < 60 ? 2 : 0), at: () => 1, m: { thrift: .97 } },
    late: { slot: 'pace', fam: 'strike clinch mat', name: 'Save it for late', cue: 'Bank the energy. We win this late.', v: 'eases off to save energy for later', likes: {},
      fit: (a, d) => .5 * a.cardio.late + .5 * a.iq.pace - .5 * d.cardio.late - .5 * d.cardio.tank, live: x => (x.R === 1 ? -20 : 0) + (x.left === 1 ? 6 : 0) - (x.lead < -.5 ? 6 : 0), drop: 'No more saving it. Go.', at: p => (p.r > p.R * .6 ? 1.16 : .92), m: { thrift: .98 } },
    lastMinute: { slot: 'pace', fam: 'strike clinch mat', name: 'Win the last minute', cue: 'Last minute of every round, empty the tank.', v: 'saves a burst for the end of the round', likes: {},
      fit: a => 1 + .12 * (a.iq.ringcraft - 70) + .08 * (a.iq.selection - 70), live: x => (Math.abs(x.lead) < .5 ? 2 : 0), why: 'These rounds are too close.', at: p => (p.s < 60 ? 1.4 : .97), m: {} },
    slow: { slot: 'pace', fam: 'strike clinch mat', name: 'Slow it down', cue: 'Breathe. Make it a slow fight.', v: 'slows it down to breathe', likes: { judo: 2, bjj: 2 },
      fit: (a, d) => .8 * (av(d.cardio.tank, d.strike.speed) - av(a.cardio.tank, a.strike.speed)) - 1, live: x => (52 - x.f.stamina) * .5 + (x.lead > .8 ? 3 : 0) - (x.lead < -.5 ? 6 : 0), drop: 'You cannot win at this pace.', why: 'You are breathing hard.', at: () => .86, m: { holdC: 1.15, holdT: 1.1, thrift: .95 } }
  };

  /* ================= DEFENSE ================= */
  MMA.DEFENSE = {
    guard: { name: 'High guard', cue: 'Hands high. Catch everything on the gloves.', v: 'tightens up behind a high guard', likes: { muaythai: 4, kickboxing: 2, boxing: 1 },
      fit: (a, d) => .7 * a.strike.block + .3 * a.chin.jaw - .5 * d.strike.power - .5 * d.strike.accuracy + 3, live: x => pain(x.them, 'head', .15) - pain(x.them, 'body', .25), drop: 'They are going around the gloves.', why: 'You are getting hit clean upstairs.',
      m: { dHead: .13, dBody: -.14, move: .92, counter: 1.1 } },
    slip: { name: 'Head movement', cue: 'Move the head. Do not be there when it lands.', v: 'starts slipping and rolling', likes: { boxing: 4, karate: 1 },
      fit: (a, d) => .7 * a.strike.evade + .3 * a.iq.read - .5 * d.strike.speed - .3 * d.strike.accuracy - .2 * d.strike.kicks + 4, live: x => pain(x.them, 'head', .12) - pain(x.them, 'legs', .2) - pain(x.them, 'knee', .2), drop: 'You are slipping into the kicks.', why: 'Your head has not moved all night.',
      m: { dHead: .11, dLegs: -.18, dBig: .05, counter: 1.25 } },
    distance: { name: 'Distance and footwork', cue: 'Stay long. In and out.', v: 'goes back to controlling the distance', likes: { karate: 5, kickboxing: 1 },
      fit: (a, d) => .7 * a.strike.footwork + .3 * a.iq.ringcraft - .5 * d.strike.footwork - .5 * d.iq.ringcraft + 2, live: x => pain(x.them, 'head', .1) - x.f.dmg.legs * .2 + (x.o.dmg.legs) * .1, drop: 'The legs are gone. You cannot run on them.', why: 'You are standing right in front of them.',
      m: { dHead: .08, dLegs: .06, dTie: .12, move: 1.25, strike: .92, tempo: .97 } },
    standing: { name: 'Keep it standing', cue: 'Hips back, hands ready for the shot. This stays on the feet.', v: 'drops the hands a little and gets ready for the shot', likes: { boxing: 3, kickboxing: 3, muaythai: 2, karate: 2 },
      fit: (a, d, r) => (r ? r.strike * .35 - r.td * .35 : 0) + .4 * (d.grapple.shot - 65) + .3 * (a.grapple.sprawl - 65) + .2 * (d.sub.finish - a.sub.defense) - 9, live: x => pain(x.them, 'td', 2.2) + (x.me.bottom || 0) * .06 + tries(x.them, 'td') * .5 - 4, drop: 'They are not shooting. Hands up.', why: 'You keep ending up on your back.',
      m: { dTd: .2, dTdC: .14, stand: 1.4, up: 1.3, dHead: -.05, brk: 1.25 } },
    smother: { name: 'Tie up and smother', cue: 'When they open up, close the gap and hold on.', v: 'starts tying {d} up at every chance', likes: { judo: 5, wrestling: 2, bjj: 2 },
      fit: (a, d) => .6 * a.clinch.control + .4 * a.clinch.pummel - .5 * d.clinch.breaks - .5 * d.clinch.control + .2 * (d.strike.speed - a.strike.evade), live: x => pain(x.them, 'head', .16) - pain(x.them, 'inside', .35), drop: 'You are getting beaten up in the ties.', why: 'You are eating too much at range.',
      m: { clinch: 1.4, collide: 1.5, dHead: .04, strike: .97, tie: .06, holdC: 1.2 } },
    topside: { name: 'Stay on top', cue: 'Safest place is on top. Keep the hips heavy.', v: 'puts top position first', likes: { wrestling: 4, bjj: 2, judo: 2 },
      fit: (a, d, r) => (r ? r.td * .4 - r.strike * .15 : 0) + .5 * (a.ground.control - d.ground.sweeps) + .2 * (d.sub.setup - a.sub.defense) - 2, live: x => (x.me.top || 0) * .05 + pain(x.them, 'sub', 3) - (x.round > 1 && !(x.me.top > 20) ? 6 : 0), drop: 'You are not getting on top, so forget it.', why: 'They are dangerous from the bottom.',
      m: { dSub: .16, holdT: 1.2, pass: .96, td: 1.06, dGround: .05 } },
    /* only chosen while a fight is going on */
    survive: { name: 'Weather the storm', only: 'live', cue: 'Clear your head. Move, hold, breathe.', v: 'goes into survival mode', likes: {},
      fit: () => 0, live: x => x.f.hurt * .6 + (x.f.stamina < 24 ? 12 : 0) + (x.f.dmg.head > 60 ? 8 : 0) - 14, drop: 'You are fine now. Go and fight.', why: 'You are hurt. Buy some time.',
      m: { dHead: .12, dGround: .08, move: 1.35, clinch: 1.6, strike: .62, holdC: 1.4, tempo: .8 } },
    safe: { name: 'No risks', only: 'live', cue: 'Nothing silly. Hands up and off the {fence}.', v: 'closes the door and takes no risks', likes: {},
      fit: () => 0, live: x => (x.lead > .8 && x.left === 1 ? 10 + 8 * x.t : -30), why: 'You only have to stay out of trouble.',
      m: { dHead: .09, dSub: .12, dTd: .06, strike: .86, sub: .7, counter: 1.1 } }
  };

  /* ================= DEFENSE: SUB-PLANS ================= */
  MMA.DEF_SUBS = {
    check: { slot: 'strikes', name: 'Check the low kicks', cue: 'Check the kicks. Turn the shin out.', v: 'starts checking the low kicks', likes: { muaythai: 4 },
      fit: (a, d) => .6 * (d.strike.kicks - 70) + .3 * (60 - a.chin.legs), live: x => x.f.dmg.legs * .45 + tries(x.them, 'legs') * .3 - 2, drop: 'Forget the leg. They stopped kicking it.', why: 'That lead leg is taking too much.', m: { dLegs: .45, dHead: -.05 } },
    elbowsIn: { slot: 'strikes', name: 'Elbows tight to the ribs', cue: 'Elbows in. Protect the body.', v: 'tucks the elbows in to cover the body', likes: {},
      fit: (a, d) => .4 * (d.strike.power - a.chin.body) + 2 + .1 * (d.strike.kicks - 70), live: x => x.f.dmg.body * .5 - 2, drop: 'They went back upstairs. Hands up.', why: 'Those body shots are adding up.', m: { dBody: .38, dHead: -.05 } },
    chinDown: { slot: 'strikes', name: 'Chin down, hands high', cue: 'Chin down and hands back to the face after every punch.', v: 'brings the hands back up and tucks the chin', likes: { boxing: 1 },
      fit: (a, d) => .5 * (d.strike.power - a.chin.jaw) + 2, live: x => x.f.dmg.head * .22 + x.kdBy * 7, why: 'You got caught being lazy on the way out.', m: { dHead: .09, dBody: -.14, acc: -.02 } },
    pay: { slot: 'strikes', name: 'Answer every miss', cue: 'When they miss, you hit. Every time.', v: 'starts answering every miss', likes: { boxing: 4, karate: 4 },
      fit: (a, d) => .6 * a.iq.read + .4 * a.strike.speed - .5 * d.strike.feint - .5 * d.strike.footwork + 1, live: x => going(x.me, 'counter', .45) + tries(x.them, 'combo') * .12, drop: 'You are trading when you should be defending.', why: 'They fall in every time they miss.', m: { counter: 1.7, dHead: -.03 } },
    catchKicks: { slot: 'strikes', name: 'Catch the kicks', cue: 'Catch that kick and make them hop.', v: 'starts reaching for the kicks', likes: { wrestling: 5, muaythai: 3, judo: 3, bjj: 2 },
      fit: (a, d) => .4 * (d.strike.kicks - 72) + .3 * (a.grapple.scramble - 68), live: x => tries(x.them, 'kick') * .35 - 3, drop: 'They stopped kicking. Hands up.', why: 'They keep throwing the same kick.', m: { catch: 2.6, dBody: .08, dHead: -.04 } },

    offFence: { slot: 'space', name: 'Stay off the {fence}', cue: 'Get off the {fence}. Circle out.', v: 'works to stay off the {fence}', likes: { karate: 2, boxing: 2 },
      fit: (a, d) => .5 * (d.grapple.cage + d.iq.ringcraft) - .5 * (a.grapple.cage + a.iq.ringcraft) + 2, live: x => (x.me.fenced || 0) * .16 - 2, drop: 'The {fence} is not the problem.', why: 'You are spending too long on that {fence}.', m: { offFence: .55, dPress: .5, move: 1.06, tempo: .98 } },
    center: { slot: 'space', name: 'Hold the center', cue: 'Take the middle and make them go around you.', v: 'plants the feet in the center', likes: { wrestling: 3, muaythai: 3, judo: 2 },
      fit: (a, d) => .5 * a.iq.ringcraft + .5 * a.strike.power - .5 * d.iq.ringcraft - .5 * d.strike.power, live: x => (x.lead > .3 ? 2 : -1), drop: 'You are too easy to find in there.', why: 'You are giving up the middle for free.', m: { offFence: .25, fence: 1.25, move: .9, dHead: -.02, dPress: .7 } },
    awayPower: { slot: 'space', name: 'Circle away from the power', cue: 'Circle away from the big hand.', v: 'circles away from the power side', likes: { karate: 1 },
      fit: (a, d) => .6 * (d.strike.power - a.chin.jaw) + .1 * (a.strike.footwork - 70), live: x => pain(x.them, 'power', .5) + x.kdBy * 5 - 1, drop: 'You are running from nothing.', why: 'That big shot is getting closer.', m: { dBig: .24, dPower: .14, move: 1.1, strike: .96 } },
    angles: { slot: 'space', name: 'Punch and angle out', cue: 'Do not admire your work. Hit and turn.', v: 'starts turning off at an angle after punching', likes: { boxing: 3, karate: 3, kickboxing: 2 },
      fit: (a, d) => .7 * a.strike.footwork + .3 * a.strike.feint - .6 * d.strike.footwork - .4 * d.iq.read, live: x => pain(x.them, 'counter', .4) - x.f.dmg.legs * .15, drop: 'You are too slow to turn now.', why: 'You stand still after you punch.', m: { angle: 2, move: 1.1, single: 1.05, long: .9 } },

    hipsBack: { slot: 'ties', name: 'Sprawl hard on the first shot', cue: 'Heavy hips on the first shot.', v: 'gets the hips ready to sprawl', likes: { boxing: 3, kickboxing: 3, karate: 3 },
      fit: (a, d) => .6 * (d.grapple.shot - 66) + .3 * (a.grapple.sprawl - 66), live: x => pain(x.them, 'shot', 2.2) + tries(x.them, 'shot') * .5 - 1, drop: 'They are not shooting any more.', why: 'You are giving up the first shot.', m: { dTd: .24, dHead: -.04 } },
    underhooks: { slot: 'ties', name: 'Win the underhooks', cue: 'Underhooks. Win the underhook every time.', v: 'digs for underhooks in the ties', likes: { wrestling: 5, judo: 3, bjj: 2 },
      fit: (a, d) => .5 * a.clinch.pummel + .5 * a.clinch.balance - .5 * d.clinch.throws - .5 * d.clinch.pummel, live: x => pain(x.them, 'tdc', 2.5) + pain(x.them, 'inside', .15) - 1, drop: 'You are hanging around in the clinch.', why: 'They are winning the inside position.', m: { dTdC: .24, inside: .9 }, seek: { 'c_underhook|T': 1.3 } },
    punish: { slot: 'ties', name: 'Make the shot cost', cue: 'Knee or uppercut when that head comes down.', v: 'waits with a knee for the next shot', likes: { muaythai: 7, kickboxing: 3 },
      fit: (a, d) => .4 * (d.grapple.shot - 66) + .4 * (a.clinch.knees - 66) + .2 * (a.iq.read - 70), live: x => tries(x.them, 'shot') * .9 - 2, drop: 'They are not coming in low.', why: 'They keep shooting with the head down.', m: { intercept: 2.8, dTd: .05, dHead: -.02 } },
    breakTies: { slot: 'ties', name: 'Break the clinch early', cue: 'No holding. Frame, turn, get out.', v: 'looks to break every clinch early', likes: { boxing: 5, karate: 6, kickboxing: 4 },
      fit: (a, d) => .5 * a.clinch.breaks + .5 * (d.clinch.control + d.clinch.knees) / 2 - .5 * a.clinch.control - .5 * 66 - 1, live: x => pain(x.them, 'inside', .35) + pain(x.them, 'tdc', 1.5) - 1, drop: 'You are fine in the clinch. Stay there.', why: 'Nothing good is happening for you in the clinch.', m: { brk: 2, dTie: .14, holdC: .7, inside: .85 } },
    leanOn: { slot: 'ties', name: 'Lean on them and rest', cue: 'If they tie up, lean on them. Let them carry you.', v: 'starts leaning in the ties to slow it down', likes: { judo: 2, wrestling: 2, muaythai: 2 },
      fit: (a, d) => .5 * a.clinch.control + .5 * d.cardio.tank - .5 * d.clinch.control - .5 * a.cardio.tank + 3, live: x => (50 - x.f.stamina) * .35, drop: 'No more resting on them.', why: 'Use the clinch to get your wind back.', m: { holdC: 1.7, drain: 1.1, dTdC: .06, inside: .85 } },

    wall: { slot: 'mat', name: 'Get to the {fence} and stand', cue: 'If you go down, scoot to the {fence} and stand up.', v: 'heads for the {fence} to stand up', likes: { wrestling: 3, boxing: 2, kickboxing: 2, muaythai: 2 },
      fit: (a, d) => .5 * a.grapple.cage + .5 * a.grapple.scramble - .5 * d.grapple.matReturn - .5 * d.grapple.cage, live: x => (x.me.bottom || 0) * .05 + going(x.me, 'up', .61) * .3, drop: 'They keep dragging you off the {fence}.', why: 'You are accepting bottom.', m: { up: 1.35, subB: .7 }, seek: { 'g_seated|B': 3 }, ring: -12 },
    popUp: { slot: 'mat', name: 'Stand up right away', cue: 'Do not lie there. Up, right away.', v: 'fights to get straight back up', likes: { karate: 4, boxing: 3, kickboxing: 3, muaythai: 2 },
      fit: (a, d) => .6 * a.grapple.scramble + .4 * a.ground.escapes - .5 * d.ground.control - .5 * d.grapple.matReturn, live: x => going(x.me, 'up', .61) + (x.me.bottom || 0) * .03, drop: 'You give up the back every time you stand.', why: 'You are losing rounds on your back.', m: { up: 1.8, subB: .4, dSub: -.05 }, seek: { 'g_dogfight|B': 1.2, 'g_open|B': .7, 'g_shield|B': .7 } },
    kneesIn: { slot: 'mat', name: 'Knees inside, keep the guard', cue: 'Knees in. Do not let them pass.', v: 'works to keep the guard closed', likes: { bjj: 4, judo: 2 },
      fit: (a, d) => a.ground.guard - .5 * d.ground.passing - .5 * d.ground.gnp + 3, live: x => pain(x.them, 'pass', 2) + pain(x.them, 'gnp', .2), drop: 'Lying in guard is losing you the round.', why: 'They are passing too easily.', m: { dGround: .13, up: .85 }, seek: { 'g_closed|B': 1.6, 'g_half|B': .8, 'g_shield|B': 1.2 } },
    offBack: { slot: 'mat', name: 'Attack off the back', cue: 'If you end up on your back, attack from there.', v: 'starts throwing up attacks from the bottom', likes: { bjj: 9 },
      fit: (a, d) => .5 * a.sub.setup + .5 * a.ground.sweeps - .5 * d.sub.defense - .5 * d.ground.control - 1, live: x => going(x.me, 'subB', .12) + x.threat * 4, drop: 'The guard is not getting it done.', why: 'They are careless in your guard.', m: { subB: 1.8, sweep: 1.6, up: .6, dGround: -.04 } },
    hideNeck: { slot: 'mat', name: 'Posture up, hide the neck', cue: 'Posture. Protect the neck and arms.', v: 'keeps a tight posture and hides the neck', likes: { wrestling: 1 },
      fit: (a, d) => .7 * (d.sub.finish + d.sub.setup) / 2 - .7 * a.sub.defense + 1, live: x => pain(x.them, 'sub', 5), drop: 'They are not a threat with subs. Work.', why: 'You were nearly caught down there.', m: { dSub: .34, gnp: .92, pass: .95, subB: .7 } },
    stayUp: { slot: 'mat', name: 'Do not follow to the mat', cue: 'If they go down, make them get up.', v: 'refuses to follow {d} to the mat', likes: { boxing: 2, kickboxing: 2, karate: 3 },
      fit: (a, d, r) => .5 * (av(d.sub.setup, d.ground.sweeps) - av(a.ground.control, a.sub.defense)) + (r ? .2 * (r.strike - r.td) : 0) - 4, live: x => (x.me.top || 0) * -.04 + pain(x.them, 'subB', 4), drop: 'Go with them. You are winning on top.', why: 'There is nothing for you in that guard.', m: { stand: 1.3, wary: 2.2, dSub: .08, up: 1.15 } }
  };

  for (const [k, list] of [['off', MMA.OFFENSE], ['off', MMA.OFF_SUBS], ['def', MMA.DEFENSE], ['def', MMA.DEF_SUBS]]) {
    for (const id in list) { list[id].id = id; list[id].side = k; }
  }
})(globalThis.MMA = globalThis.MMA || {});
