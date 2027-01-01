/*
 * The coaches who watch a new fighter train, and everything they can say about it.
 * lean: how much better (or worse) they make everybody sound. off: how far they can miss. flat: says everything closer to the middle.
 */
(function (MMA) {
  MMA.COACHES = [
    { name: 'Coach Brandt', about: 'Hard to impress.', lean: -6, off: 8 },
    { name: 'Coach Okafor', about: 'Has trained champions, and usually knows.', lean: 0, off: 6 },
    { name: 'Coach Lima', about: 'Loves everybody.', lean: 7, off: 9 },
    { name: 'Coach Petrov', about: 'Was on the phone for half of it.', lean: 0, off: 13 },
    { name: 'Coach Doyle', about: 'Gets excited quickly.', lean: 4, off: 10 },
    { name: 'Coach Tanaka', about: 'Careful. Does not like to be wrong.', lean: 0, off: 7, flat: .55 },
    { name: 'Coach Varga', about: 'Goes by feeling, and swears it works.', lean: 0, off: 11 },
    { name: 'Coach Moreau', about: 'Tells you the worst so you work harder.', lean: -4, off: 9 }
  ];

  /* What they think of the talent, from no hope to once in a lifetime. */
  MMA.VERDICTS = [
    [
      'I would keep the day job.',
      'Nice kid. Shows up on time. That is about all I have.',
      'I have seen enough. I saw enough an hour ago.',
      'Some people are born for this. We also need people to hold the pads.',
      'Has anybody talked to this kid about college?',
      'I showed one thing forty times. Ask me again tomorrow.',
      'There is a lot of heart there. I wish I could teach the rest.',
      'My nephew hits harder, and he plays the flute.',
      'I have been wrong before. I hope I am wrong now.',
      'We will find a level for this one. A low one, maybe.',
      'Good attitude. I always say that when I have nothing else to say.',
      'If this was my kid, I would buy a guitar.',
      'The bag won that round.',
      'Every gym needs somebody like this. Somebody has to lose the sparring.',
      'I kept looking for the special thing. Then we ran out of time.',
      'Two left feet, and neither of them kicks well.',
      'I do not want to be cruel, so I will say the shoes were nice.',
      'Hard work beats talent. This one is going to need a lot of hard work.',
      'I have nothing bad to say. I have nothing good to say either.',
      'A fight or two, for the stories. That is what I see.'
    ], [
      'Tries hard. I am not sure it is enough.',
      'Slow to pick things up. Maybe it was only nerves.',
      'There is something there. Not much, but something.',
      'Ask me in two years. I may not remember the name.',
      'Could go either way, and I know which way I would bet.',
      'Average on a good day. I do not know if this was a good day.',
      'A few local wins, sure. After that it gets crowded.',
      'I have had worse in here. I have had a lot better too.',
      'The effort is real. The rest I am still looking for.',
      'Not hopeless. You can write that down.',
      'I would not pay for a ticket yet.',
      'Looks good hitting air. The air does not hit back.',
      'Needs time. Maybe more time than a career has.',
      'I have seen this before. It usually ends as a hobby.',
      'Does what you say, about three seconds after you say it.',
      'There is a ceiling, and I think I can touch it from here.',
      'I want to like this one more than I do.',
      'Decent. That is a polite word, decent.',
      'If it works out, I will be happy and surprised.',
      'Some days yes, some days no. Today was mostly no.'
    ], [
      'Listens well. I have seen plenty like this.',
      'Solid. Could make a living at this.',
      'Nothing missing. Nothing that scares me either.',
      'A real fighter, I think. How good, I cannot tell you.',
      'I would put this one on a card and not worry.',
      'Does the boring things right. I like that.',
      'You can build something on this. A house, not a castle.',
      'Good enough to beat most. It is the others I worry about.',
      'Learned it, did it, did not complain. I can work with that.',
      'There is a career in there, if nobody gets greedy.',
      'Better than last week’s group. That was not a great group, though.',
      'I would not call my friends about it, but I would mention it.',
      'Right in the middle. Most good fighters started in the middle.',
      'Somebody is going to have a hard night against this kid. Not everybody.',
      'Fine. Good, even. Let us say good and see.',
      'I did not look at my watch once. That means something.',
      'Could surprise people. Could also be exactly what it looks like.',
      'Steady. I have won a lot of fights with steady.',
      'I would train this one for the normal price.',
      'The basics are there. Now we find out about the rest.'
    ], [
      'Come back tomorrow. I want to see that again.',
      'I only had to show it once.',
      'This one is going to take jobs from people I know.',
      'I have a good feeling, and I do not get many.',
      'Who else has seen this kid? Keep it quiet for now.',
      'There were three moments today that I cannot teach.',
      'I cancelled my lunch for this.',
      'National level, easily. Past that, I do not like to guess.',
      'The others stopped to watch. They never stop.',
      'I had to tell my best student to take it seriously.',
      'You do not see that often at eighteen.',
      'More in there than the kid knows. I am not going to say so yet.',
      'I would train this one for half price.',
      'Makes hard things look lazy. That is a good sign.',
      'If the head stays straight, this goes far.',
      'I wrote the name down. I do not write names down.',
      'Something clicked in there today, and it was loud.',
      'Give me three years and a quiet phone.',
      'I have sent worse than this to the big shows.',
      'A bit raw. Raw like a good steak.'
    ], [
      'Where has this kid been hiding?',
      'I have trained two champions. This is how they moved.',
      'I told them about it at home. They asked if I was crying.',
      'I showed it once and got it back better.',
      'Do not let anybody else see this. I mean it.',
      'I have waited thirty years to say this, and I am still afraid to.',
      'I feel sorry for the whole weight class.',
      'I had to sit down for a minute.',
      'I learned something today, and I was the one teaching.',
      'That cannot be taught. I should know, I have tried.',
      'One day I will say I was there, and nobody will believe me.',
      'I do not care what it costs. This one trains here.',
      'I called an old friend who knows about these things. He is driving over.',
      'Ten years from now, you will know this name.',
      'My hands are still shaking, and I only held the pads.',
      'I have no notes. I always have notes.',
      'That was not normal. I watched the video twice to be sure.',
      'If I get this one wrong, I should retire.',
      'Some people learn to fight. This one remembered.',
      'World champion. There, I said it. Now forget I said it.'
    ]
  ];

  /* What stands out, by stat: better than usual for the style, and worse. */
  MMA.TRAITS = {
    strike: [['Heavy hands for that age.', 'The punches land before you see them start.', 'I felt that one through the pads.', 'Hits the mitt dead center, every time.'],
      ['The hands are more of a suggestion.', 'Punches like somebody closing a door.', 'Swings with both eyes shut.']],
    clinch: [['Strong up close. You get grabbed, and you stay grabbed.', 'Nasty knees from close range.', 'Nobody enjoyed being tied up with this one.', 'Moves people around in the clinch like furniture.'],
      ['Gets lost up close.', 'In the clinch it looks like a slow dance.', 'Once somebody grabs hold, it all stops.']],
    grapple: [['Takes people down who do not want to go.', 'Great timing on the takedowns.', 'Low, fast, and already on your legs.', 'Hard to take down. I tried.'],
      ['Goes down if you ask nicely.', 'The takedowns need work. All of them.', 'Shoots from so far away that I had time to think.']],
    ground: [['Heavy on top. Like a wet mattress.', 'Comfortable on the mat, top or bottom.', 'Once it hits the floor, good luck getting up.', 'Always finds the better position down there.'],
      ['On the mat it is mostly surviving.', 'On the bottom, I saw panic.', 'Gives up position like it is free.']],
    sub: [['Watch your neck around this one.', 'Found an arm I did not know I had left there.', 'The choke is on before you know it is a choke.', 'Always hunting for something to bend.'],
      ['Would not catch a submission with a net.', 'Has the choke, then lets it go. Every time.', 'Knows two submissions and mixes them up.']],
    iq: [['Thinks two steps ahead in there.', 'Fixed a mistake before I could point it out.', 'Sets traps. At that age!', 'Asks the right questions.'],
      ['Fights first, thinks on the way home.', 'Fell for the same feint five times. I counted.', 'There was a plan. It lasted ten seconds.']],
    chin: [['Took a clean shot and smiled at me.', 'You cannot buy a chin like that.', 'You can hit this kid all day. Do not, but you can.', 'Walks through things that should hurt.'],
      ['I worry about the chin.', 'One good shot and the legs were gone.', 'Does not like being hit. Fair enough, but still.']],
    cardio: [['Still bouncing after everybody else sat down.', 'The lungs are excellent.', 'The last round looked like the first.', 'I got tired just watching.'],
      ['Tired after the warm-up.', 'Good for two minutes. Rounds are longer than that.', 'Breathing like an old bus by the end.']]
  };
})(globalThis.MMA = globalThis.MMA || {});
