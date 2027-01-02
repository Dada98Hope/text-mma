/*
 * pow  : damage at power 75        acc : base landing chance (logit) between equal fighters
 * cost : stamina                   cut : how likely it is to open skin
 * s    : short name used in combinations, n : full noun phrases, pl : plural for flurries
 */
(function (MMA) {
  const D = (type, tgt, rng, pow, acc, cost, cut, skill, s, n, x = {}) =>
    Object.assign({ type, tgt, rng, pow, acc, cost, cut, skill, s, n }, x);

  MMA.STRIKES = {
    /* hands */
    jab:         D('punch', 'head', 'pocket', 1.9, -0.45, .22, .3, 'strike.speed', 'jab', ['a stiff jab', 'the jab', 'a long jab', 'a quick jab']),
    cross:       D('punch', 'head', 'pocket', 5.0, -0.80, .40, .5, 'strike.accuracy', 'cross', ['the cross', 'a straight right down the pipe', 'a hard cross']),
    leadHook:    D('punch', 'head', 'pocket', 5.1, -0.85, .42, .5, 'strike.speed', 'hook', ['the lead hook', 'a tight lead hook', 'a check hook']),
    rearHook:    D('punch', 'head', 'pocket', 5.6, -1.00, .46, .6, 'strike.power', 'rear hook', ['a rear hook', 'a wide rear hook']),
    uppercut:    D('punch', 'head', 'pocket', 5.7, -1.00, .46, .5, 'strike.accuracy', 'uppercut', ['an uppercut', 'a rear uppercut through the middle']),
    overhand:    D('punch', 'head', 'pocket', 7.0, -1.20, .60, .7, 'strike.power', 'overhand', ['an overhand', 'a looping overhand', 'a big overhand']),
    bodyJab:     D('punch', 'body', 'pocket', 1.7, 0.25, .24, 0, 'strike.speed', 'jab to the body', ['a jab to the chest', 'a stabbing jab to the body']),
    bodyCross:   D('punch', 'body', 'pocket', 4.0, 0.10, .42, 0, 'strike.accuracy', 'cross to the body', ['a straight to the solar plexus', 'a cross to the body']),
    bodyHook:    D('punch', 'body', 'pocket', 4.9, 0.00, .46, 0, 'strike.power', 'body hook', ['a digging hook to the body', 'a hook to the liver', 'a left hook under the elbow'], { liver: 1 }),
    backfist:    D('spin', 'head', 'pocket', 6.8, -1.40, .85, .7, 'strike.footwork', 'spinning backfist', ['a spinning backfist']),
    superman:    D('punch', 'head', 'long', 6.0, -1.05, .75, .5, 'strike.speed', 'superman punch', ['a superman punch', 'a leaping superman punch']),
    blitz:       D('punch', 'head', 'long', 5.4, -0.75, .70, .5, 'strike.footwork', 'blitzing straight', ['a blitzing straight left', 'a darting reverse punch', 'a karate blitz down the center']),
    shovel:      D('punch', 'body', 'pocket', 5.1, -0.10, .48, 0, 'strike.power', 'shovel hook', ['a shovel hook under the ribs', 'a short shovel hook to the liver'], { liver: 1 }),
    gazelle:     D('punch', 'head', 'long', 6.6, -1.15, .70, .6, 'strike.footwork', 'leaping hook', ['a leaping left hook', 'a gazelle hook from way out']),
    casting:     D('punch', 'head', 'long', 6.6, -1.15, .62, .7, 'strike.power', 'casting punch', ['a casting overhand', 'a whipping casting punch over the top']),
    longElbow:   D('spin', 'head', 'pocket', 7.6, -1.45, .90, 2, 'clinch.elbows', 'spinning back elbow', ['a spinning back elbow'], { big: 1 }),
    upElbow:     D('elbow', 'head', 'pocket', 5.6, -1.10, .52, 1.4, 'clinch.elbows', 'up elbow', ['an upward elbow through the guard']),
    /* kicks */
    switchKick:  D('kick', 'body', 'kicking', 6.0, -0.15, .78, 0, 'strike.kicks', 'switch kick', ['a switch kick to the body', 'a quick switch kick to the liver'], { liver: 1 }),
    switchHigh:  D('kick', 'head', 'kicking', 8.6, -1.60, .92, .8, 'strike.kicks', 'switch head kick', ['a switch kick to the head'], { big: 1 }),
    axeKick:     D('kick', 'head', 'kicking', 7.4, -1.75, .90, .7, 'strike.kicks', 'axe kick', ['an axe kick', 'an axe kick down over the guard'], { big: 1 }),
    hookKick:    D('kick', 'head', 'kicking', 7.8, -1.75, .85, .7, 'strike.kicks', 'hook kick', ['a hook kick with the heel', 'a lead-leg hook kick'], { big: 1 }),
    thighTeep:   D('kick', 'legs', 'kicking', 2.2, 0.55, .32, 0, 'strike.kicks', 'teep to the thigh', ['a teep to the lead thigh', 'a push kick to the hip']),
    spinSide:    D('spin', 'body', 'kicking', 7.0, -0.85, .95, 0, 'strike.kicks', 'spinning side kick', ['a spinning side kick to the ribs'], { big: 1 }),
    jumpFront:   D('kick', 'head', 'long', 8.4, -1.80, 1.1, .7, 'strike.kicks', 'jumping front kick', ['a jumping front kick'], { big: 1 }),
    stepKnee:    D('knee', 'body', 'pocket', 5.4, -0.20, .60, 0, 'clinch.knees', 'step-in knee', ['a step-in knee to the body', 'an intercepting knee to the ribs'], { liver: 1 }),
    switchKnee:  D('knee', 'head', 'long', 10.0, -1.75, 1.25, .9, 'clinch.knees', 'jumping switch knee', ['a jumping switch knee'], { big: 1 }),
    fenceKick:   D('kick', 'head', 'long', 9.0, -1.90, 1.3, .8, 'strike.footwork', 'kick off the cage', ['a kick springing off the cage'], { big: 1, cage: 1 }),
    lowKick:     D('kick', 'legs', 'kicking', 3.6, 0.70, .50, 0, 'strike.kicks', 'low kick', ['a low kick', 'a chopping low kick', 'a hard kick to the thigh']),
    calfKick:    D('kick', 'legs', 'kicking', 3.9, 0.45, .48, 0, 'strike.kicks', 'calf kick', ['a calf kick', 'a whipping calf kick']),
    insideLeg:   D('kick', 'legs', 'kicking', 2.2, 0.85, .34, 0, 'strike.kicks', 'inside leg kick', ['an inside leg kick', 'a slapping inside leg kick'], { groin: 1 }),
    oblique:     D('kick', 'legs', 'kicking', 2.8, 0.35, .36, 0, 'strike.kicks', 'oblique kick', ['an oblique kick to the knee line', 'a stomp kick to the thigh']),
    bodyKick:    D('kick', 'body', 'kicking', 5.6, 0.00, .72, 0, 'strike.kicks', 'body kick', ['a thudding body kick', 'a round kick to the ribs', 'a body kick'], { liver: 1 }),
    teep:        D('kick', 'body', 'kicking', 2.6, 0.30, .42, 0, 'strike.kicks', 'teep', ['a teep to the midsection', 'a push kick to the belly', 'a long teep']),
    sideKick:    D('kick', 'body', 'kicking', 3.4, 0.05, .50, 0, 'strike.kicks', 'side kick', ['a side kick to the ribs', 'a stabbing side kick']),
    headKick:    D('kick', 'head', 'kicking', 9.0, -1.65, .90, .9, 'strike.kicks', 'head kick', ['a head kick', 'a high kick', 'a rear-leg head kick'], { big: 1 }),
    questionKick:D('kick', 'head', 'kicking', 8.2, -1.60, .95, .8, 'strike.feint', 'question mark kick', ['a question mark kick'], { big: 1 }),
    frontKickHead:D('kick', 'head', 'kicking', 7.2, -1.60, .75, .6, 'strike.kicks', 'front kick', ['a front kick up the middle', 'a snapping front kick to the chin'], { big: 1 }),
    spinBackKick:D('spin', 'body', 'kicking', 7.6, -0.80, 1.0, 0, 'strike.kicks', 'spinning back kick', ['a spinning back kick to the body'], { liver: 1, big: 1 }),
    wheelKick:   D('spin', 'head', 'kicking', 10.5, -2.00, 1.2, .9, 'strike.kicks', 'wheel kick', ['a spinning wheel kick'], { big: 1 }),
    flyingKnee:  D('knee', 'head', 'long', 9.6, -1.70, 1.2, .9, 'clinch.knees', 'flying knee', ['a flying knee'], { big: 1 }),
    stepElbow:   D('elbow', 'head', 'pocket', 5.8, -1.05, .55, 1.6, 'clinch.elbows', 'elbow', ['a slicing elbow over the top', 'a step-in elbow']),

    /* clinch */
    dirtyHook:   D('punch', 'head', 'clinch', 2.8, -0.15, .35, .5, 'clinch.dirtyBoxing', 'short hook', ['a short hook on the inside', 'a clubbing hook out of the tie']),
    shortUpper:  D('punch', 'head', 'clinch', 3.4, -0.35, .38, .4, 'clinch.dirtyBoxing', 'short uppercut', ['a short uppercut', 'an uppercut in tight']),
    clinchBody:  D('punch', 'body', 'clinch', 2.0, 0.60, .28, 0, 'clinch.dirtyBoxing', 'body shot', ['a short shot to the ribs', 'a punch to the hip and ribs']),
    kneeBody:    D('knee', 'body', 'clinch', 4.0, 0.35, .48, 0, 'clinch.knees', 'knee to the body', ['a knee to the body', 'a hard knee to the ribs', 'a knee up the middle'], { liver: 1 }),
    kneeThigh:   D('knee', 'legs', 'clinch', 1.3, 1.10, .24, 0, 'clinch.knees', 'knee to the thigh', ['a knee to the thigh', 'a grinding knee to the leg'], { minor: 1 }),
    kneeHead:    D('knee', 'head', 'clinch', 7.4, -0.95, .65, 1, 'clinch.knees', 'knee to the head', ['a knee up the middle to the face', 'a skipping knee to the head'], { big: 1 }),
    elbow:       D('elbow', 'head', 'clinch', 4.8, -0.65, .42, 2, 'clinch.elbows', 'elbow', ['a short elbow', 'a slashing elbow', 'an elbow over the top']),
    spinElbow:   D('spin', 'head', 'clinch', 7.2, -1.30, .85, 2, 'clinch.elbows', 'spinning elbow', ['a spinning elbow off the break'], { big: 1 }),
    upElbowIn:   D('elbow', 'head', 'clinch', 5.0, -0.75, .44, 1.6, 'clinch.elbows', 'up elbow', ['an upward elbow inside the tie', 'an elbow up the middle']),
    heldPunch:   D('punch', 'head', 'clinch', 5.0, -0.55, .46, .6, 'strike.accuracy', 'straight', ['a straight right with the leg still held', 'a hard straight over the caught kick']),
    heldSweep:   D('kick', 'legs', 'clinch', 3.2, 0.40, .44, 0, 'strike.kicks', 'kick to the standing leg', ['a kick to the standing leg']),
    hopPunch:    D('punch', 'head', 'clinch', 2.4, -0.55, .36, .4, 'strike.speed', 'punch on one leg', ['a punch while hopping on one leg']),
    footStomp:   D('kick', 'legs', 'clinch', 0.5, 1.30, .14, 0, 'clinch.control', 'foot stomp', ['a foot stomp', 'a heel stomp to the toes'], { minor: 1 }),
    shoulder:    D('punch', 'head', 'clinch', 0.9, 0.60, .16, .3, 'clinch.control', 'shoulder strike', ['a shoulder to the jaw', 'a shoulder strike'], { minor: 1 }),

    /* ground, from the top */
    gPunch:      D('punch', 'head', 'ground', 2.3, 0.10, .26, .5, 'ground.gnp', 'punch', ['a short punch', 'a right hand'], { pl: 'punches', minor: 1 }),
    gPower:      D('punch', 'head', 'ground', 4.6, -0.55, .52, .8, 'ground.gnp', 'postured punch', ['a big right hand from posture', 'a heavy left from the top'], { pl: 'heavy shots from posture' }),
    gElbow:      D('elbow', 'head', 'ground', 4.2, -0.25, .40, 2, 'ground.gnp', 'elbow', ['a short elbow', 'a slicing elbow from the top'], { pl: 'elbows', rule: 'groundElbows' }),
    gHammer:     D('punch', 'head', 'ground', 2.2, 0.20, .24, .6, 'ground.gnp', 'hammerfist', ['a hammerfist'], { pl: 'hammerfists' }),
    gBody:       D('punch', 'body', 'ground', 1.9, 0.90, .24, 0, 'ground.gnp', 'body shot', ['a thudding punch to the ribs'], { pl: 'punches to the ribs', minor: 1 }),
    gKneeBody:   D('knee', 'body', 'ground', 3.2, 0.60, .38, 0, 'ground.gnp', 'knee to the ribs', ['a knee to the ribs'], { pl: 'knees to the ribs' }),
    gKneeHead:   D('knee', 'head', 'ground', 6.4, -0.55, .55, 1.4, 'ground.gnp', 'knee to the head', ['a knee to the head on the ground'], { pl: 'knees to the head', rule: 'groundKnees', big: 1 }),
    gThigh:      D('kick', 'legs', 'ground', 2.4, 0.90, .34, 0, 'strike.kicks', 'leg kick', ['a kick to the back of the thigh'], { pl: 'kicks to the downed legs' }),
    gDive:       D('punch', 'head', 'ground', 5.6, -0.70, .60, .8, 'ground.gnp', 'diving punch', ['a diving right hand through the guard'], { pl: 'diving shots' }),
    gLeap:       D('punch', 'head', 'ground', 6.6, -0.95, .85, .9, 'ground.gnp', 'leaping punch', ['a leaping right hand over the feet'], { big: 1 }),
    gStack:      D('punch', 'head', 'ground', 5.0, -0.50, .56, .8, 'ground.gnp', 'stacked punch', ['a straight left over the folded legs'], { pl: 'straight punches' }),
    gForearm:    D('elbow', 'head', 'ground', 1.4, 0.55, .20, .8, 'ground.control', 'forearm', ['a grinding forearm across the face'], { pl: 'grinding forearms', minor: 1, rule: 'groundElbows' }),
    gReverse:    D('elbow', 'head', 'ground', 4.4, 0.10, .38, 2, 'ground.gnp', 'elbow', ['a clean elbow with no hands in the way'], { pl: 'elbows', rule: 'groundElbows' }),
    gKneeThigh:  D('knee', 'legs', 'ground', 1.3, 1.10, .22, 0, 'ground.gnp', 'knee to the thigh', ['a knee to the back of the thigh'], { pl: 'knees to the thigh', minor: 1 }),
    soccerKick:  D('kick', 'head', 'ground', 8.6, -1.15, .75, 1.2, 'strike.kicks', 'soccer kick', ['a soccer kick to the head'], { pl: 'soccer kicks', rule: 'soccerKicks', big: 1 }),
    stomp:       D('kick', 'head', 'ground', 7.6, -1.20, .75, 1, 'strike.power', 'stomp', ['a stomp to the head'], { pl: 'stomps', rule: 'soccerKicks', big: 1 }),
    /* ground, from the bottom */
    bPunch:      D('punch', 'head', 'ground', 1.0, 0.10, .20, .3, 'ground.guard', 'punch from the bottom', ['a short punch', 'a slapping hook'], { pl: 'punches off the back', minor: 1 }),
    bElbow:      D('elbow', 'head', 'ground', 2.2, -0.40, .28, 1.6, 'clinch.elbows', 'elbow from the bottom', ['a sharp elbow'], { pl: 'elbows off the back', rule: 'groundElbows' }),
    bUpElbow:    D('elbow', 'head', 'ground', 2.8, -0.70, .32, 2, 'clinch.elbows', 'upward elbow', ['an upward elbow'], { pl: 'elbows off the back', rule: 'groundElbows' }),
    bRibs:       D('punch', 'body', 'ground', 1.2, 0.70, .18, 0, 'ground.guard', 'punch to the ribs', ['a short punch to the ribs'], { minor: 1 }),
    bHeel:       D('kick', 'body', 'ground', 0.7, 1.10, .14, 0, 'ground.guard', 'heel strike', ['a heel to the kidney'], { pl: 'heels to the kidneys', minor: 1 }),
    upkick:      D('kick', 'head', 'ground', 6.0, -1.55, .45, .6, 'ground.guard', 'upkick', ['an upkick'], { pl: 'upkicks', big: 1 })
  };
  for (const id in MMA.STRIKES) MMA.STRIKES[id].id = id;

  /* Real combinations, weighted by how often they turn up. A background scales
     each one by the average liking for the strikes inside it. */
  MMA.COMBOS = [
    [['jab'], 15], [['jab', 'jab'], 4], [['jab', 'cross'], 11], [['cross'], 5], [['leadHook'], 4], [['overhand'], 4],
    [['jab', 'cross', 'leadHook'], 6], [['jab', 'jab', 'cross'], 4], [['cross', 'leadHook'], 5], [['jab', 'overhand'], 3],
    [['cross', 'leadHook', 'cross'], 3], [['jab', 'uppercut'], 2], [['uppercut', 'leadHook'], 2.5], [['leadHook', 'rearHook'], 2],
    [['bodyJab'], 3], [['bodyJab', 'overhand'], 1.5], [['bodyHook'], 2.5], [['bodyHook', 'leadHook'], 3], [['jab', 'bodyCross'], 2.5],
    [['jab', 'cross', 'bodyHook'], 3], [['cross', 'bodyHook', 'leadHook'], 1.5], [['uppercut', 'bodyHook'], 1.2],
    [['stepElbow'], 1], [['jab', 'stepElbow'], .7], [['backfist'], .8],
    [['lowKick'], 9], [['calfKick'], 7], [['insideLeg'], 6], [['oblique'], 1.6], [['bodyKick'], 5], [['teep'], 4], [['headKick'], 2.6],
    [['sideKick'], .9], [['frontKickHead'], .8], [['questionKick'], .8], [['spinBackKick'], 1], [['wheelKick'], .45],
    [['jab', 'lowKick'], 4], [['jab', 'cross', 'lowKick'], 5], [['cross', 'leadHook', 'lowKick'], 2.5], [['leadHook', 'lowKick'], 2],
    [['jab', 'cross', 'headKick'], 1.3], [['jab', 'bodyKick'], 2], [['cross', 'leadHook', 'bodyKick'], 1], [['insideLeg', 'cross'], 2],
    [['bodyKick', 'cross'], 1], [['jab', 'cross', 'leadHook', 'lowKick'], 1.5],
    [['superman'], .8], [['superman', 'lowKick'], .5], [['blitz'], 1.2], [['blitz', 'leadHook'], .8], [['flyingKnee'], .5],
    [['shovel'], 1.2], [['jab', 'cross', 'shovel'], 1.2], [['shovel', 'leadHook'], 1.2], [['jab', 'jab', 'overhand'], 1.6], [['leadHook', 'cross', 'leadHook'], 1.4],
    [['gazelle'], .7], [['casting'], .9], [['casting', 'leadHook'], .6], [['longElbow'], .4], [['cross', 'longElbow'], .25], [['upElbow'], .4], [['jab', 'cross', 'stepElbow'], .5],
    [['switchKick'], 1.7], [['jab', 'switchKick'], .9], [['cross', 'switchKick'], .9], [['switchHigh'], .5], [['cross', 'switchHigh'], .35], [['axeKick'], .25], [['hookKick'], .3], [['sideKick', 'hookKick'], .2],
    [['thighTeep'], 1.6], [['teep', 'cross'], 1], [['calfKick', 'cross'], 1.2], [['jab', 'calfKick'], 2.4], [['spinSide'], .35], [['jumpFront'], .2], [['stepKnee'], .9], [['jab', 'stepKnee'], .7], [['switchKnee'], .25], [['fenceKick'], .5]
  ].map(([seq, w]) => ({ seq, w, rng: seq.some(id => MMA.STRIKES[id].rng === 'pocket') ? 'pocket' : MMA.STRIKES[seq[0]].rng }));

  /* What a body can throw next. The weight that went into one strike loads the other side, or the same hand drops from
     head to body and back. After a big kick or a spin there is nothing: the feet have to come home first. */
  MMA.FLOW = {
    jab: { cross: 9, jab: 3, leadHook: 1.6, overhand: 2, uppercut: 1.4, bodyCross: 2, lowKick: 1.6, calfKick: 1.4, stepKnee: .4, headKick: .3 },
    cross: { leadHook: 9, bodyHook: 3, shovel: 1, jab: 1.6, switchKick: .8, insideLeg: 1, lowKick: 1, switchHigh: .25 },
    leadHook: { cross: 6, lowKick: 3, uppercut: 1.8, rearHook: 1.8, overhand: 1, bodyCross: 1.4, calfKick: 1.2, bodyKick: 1, headKick: .4, bodyHook: 1 },
    rearHook: { leadHook: 6, bodyHook: 3, shovel: 1, switchKick: .5 },
    uppercut: { leadHook: 8, bodyHook: 2.5 },
    overhand: { leadHook: 5, bodyHook: 1.6 },
    bodyJab: { cross: 4, overhand: 3, leadHook: 1.2 },
    bodyCross: { leadHook: 6, shovel: .8 },
    bodyHook: { leadHook: 6, cross: 3, uppercut: 2, rearHook: 1 },
    shovel: { leadHook: 4, cross: 4, overhand: 1 },
    superman: { leadHook: 2, lowKick: 4 },
    blitz: { leadHook: 4, lowKick: 1 },
    gazelle: { cross: 5, uppercut: 2, lowKick: 1 },
    casting: { leadHook: 5, bodyHook: 1 },
    insideLeg: { cross: 5, overhand: 1 }, oblique: { cross: 3, jab: 1 }, thighTeep: { cross: 3 }, teep: { cross: 4, jab: 2 },
    lowKick: { jab: 2, leadHook: 1 }, calfKick: { cross: 2, jab: 2 }, bodyKick: { cross: 3, leadHook: 1 }, switchKick: { cross: 3 }, sideKick: { cross: 1.5, backfist: .4 },
    stepElbow: { leadHook: 2, stepKnee: 1.5 }, upElbow: { leadHook: 2 }, stepKnee: { leadHook: 2, stepElbow: 1.2, cross: 1 }
  };
  /* What comes back at a strike that did not land: straight over a slow hook, a hook around a cross, the hand over a returning leg. */
  MMA.ANSWERS = {
    jab: [[['cross'], 5], [['jab', 'cross'], 3], [['overhand'], 2], [['leadHook'], 1.5], [['cross', 'leadHook'], 2], [['calfKick'], .8]],
    cross: [[['leadHook'], 5], [['leadHook', 'cross'], 2], [['cross'], 2.5], [['uppercut'], 1], [['cross', 'leadHook'], 1.5], [['bodyHook'], 1]],
    hook: [[['cross'], 5], [['cross', 'leadHook'], 2.5], [['uppercut'], 2], [['jab', 'cross'], 2], [['bodyHook', 'leadHook'], 1]],
    legs: [[['cross'], 6], [['jab', 'cross'], 3], [['cross', 'leadHook'], 2], [['lowKick'], 1]],
    kick: [[['cross'], 4], [['cross', 'leadHook'], 2], [['lowKick'], 1.6], [['insideLeg', 'cross'], 1.2], [['overhand'], 1]],
    other: [[['cross'], 4], [['leadHook'], 4], [['jab', 'cross'], 2], [['cross', 'leadHook'], 2], [['uppercut'], 1.5], [['cross', 'lowKick'], 1], [['overhand'], 1.2]]
  };
  MMA.answersTo = id => { const s = MMA.STRIKES[id]; return MMA.ANSWERS[/jab/i.test(id) ? 'jab' : /cross|blitz|superman/i.test(id) ? 'cross' : /hook$|overhand|casting|gazelle|shovel/i.test(id) ? 'hook' : s.type === 'kick' ? (s.tgt === 'legs' ? 'legs' : 'kick') : 'other']; };
})(globalThis.MMA = globalThis.MMA || {});
