/*
 * What a crowd does, in words. Small halls, full arenas and everything between sound different.
 * small: up to about 900 people. mid: up to about 6,000. big: more than that. any: fits everywhere.
 * {n} is how many people are there, {w} the winner or the one who did it, {l} the other one, {s} a name cut up for chanting.
 */
(function (MMA) {
  MMA.CROWD = {
    down: {
      small: ['Chairs scrape as the whole room stands up.', 'You can hear single voices screaming.', 'People in the front row are banging on the apron.', 'The whole room jumps up at once.'],
      mid: ['The crowd leaps up.', 'Everybody is on their feet.', 'The stands are shaking.', 'A wall of noise comes down from the stands.'],
      big: ['The noise is deafening.', '{n} people jump up at the same time.', 'The roof is about to come off.', 'You feel that roar in your chest.']
    },
    finish: {
      small: ['The little hall goes crazy.', 'Strangers are hugging each other in the front row.', 'It is a small room, and every person in it is screaming.'],
      mid: ['The place erupts.', 'Everyone in the building is standing.', 'The stands are bouncing.'],
      big: ['The place erupts.', 'You cannot hear anything over the crowd.', '{n} people, and every one of them is on their feet.', 'The roar rolls around the arena and comes back.']
    },
    hush: { any: ['The hall goes quiet. This is not what they came to see.', 'Hands on heads all around the building. Their fighter lost.', 'A groan goes through the crowd, and then silence.'] },
    sub: { any: ['The crowd is rising with every second of this.', 'People are standing on their chairs to see if this is it.', 'Everybody is holding their breath.'] },
    free: { any: ['Loud applause for getting out of that.', 'The crowd loves the escape.'] },
    bored: {
      small: ['“Do something!” somebody yells, and the whole room laughs.', 'You can hear people talking about other things.', 'A few whistles from the back.'],
      mid: ['Whistles from the stands. They want more than this.', 'The first boos come down from the stands.', 'The crowd is getting restless.'],
      big: ['Boos roll around the arena.', 'Thousands of people are whistling at this.', 'The crowd has lost its patience.']
    },
    chant: { any: ['“{s}! {s}!” The crowd has picked its side.', 'The chant starts in one corner and spreads: “{s}! {s}!”', 'Feet are stomping to the rhythm: “{s}! {s}!”'] },
    good: { any: ['A standing ovation for that round.', 'The applause does not stop until they are back on their stools.', 'The crowd gives both of them a big hand.'] },
    dull: { any: ['A few boos on the way back to the corners.', 'Hardly any applause for that one.'] },
    robbed: { any: ['Loud boos! The crowd saw a different fight.', 'The crowd cannot believe that decision, and lets everybody know.'] },
    boo: { any: ['{w} gets booed, and smiles about it.', 'Most of the building wanted the other one. {w} hears all about it.'] },
    won: { any: ['The crowd cheers for {w}.', 'A big hand for {w}, and for both of them.', 'They are chanting for {w}.'] },
    draw: { any: ['Nobody knows whether to clap or to boo.', 'Boos. Nobody pays to see a draw.'] },
    home: { any: ['The loudest cheer of the night. {w} is at home here.', 'The building shakes for {w}.'] },
    hated: { any: ['{w} can hardly be heard over the boos.', 'Boos from every side for {w}.'] }
  };
})(globalThis.MMA = globalThis.MMA || {});
