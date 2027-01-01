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

  /* ---------- what your coach says about an opponent ---------- */
  MMA.CHANCES = ['A long shot', 'A hard fight', 'Could go either way', 'You should win', 'You should win easily'];
  /* About the fight, from a long shot to an easy one. */
  MMA.ODDS = [
    [
      'I will be honest. I do not love this one.',
      'On paper we lose. Good thing nobody fights on paper.',
      'If you want it, I am there. But it is a mountain.',
      'We would need a perfect night, and a little luck.',
      'This one is a level above us right now.',
      'I would rather see you take this in a year.',
      'You have a puncher’s chance. That is the chance you have.',
      'I watched the tape twice. The second time was worse.',
      'There is a way to win this. It is a narrow way.',
      'They are not calling because they think you will win.',
      'Nobody will blame you for saying no. Not even me.',
      'Win this and everybody knows your name. It is a big if.'
    ], [
      'This is a hard one. Not impossible. Hard.',
      'We are the underdog here, and we have to fight like it.',
      'You can win this, but not on a bad day.',
      'A little better than you, I think. A little.',
      'We have to drag this one into our kind of fight.',
      'I would want a full camp for this one. No shortcuts.',
      'If it turns into a brawl, I get nervous.',
      'They will be the favorite, and I cannot argue.',
      'It is a risk. The good fights usually are.',
      'You will have to be smarter. I know you can be.',
      'Three hard rounds. We need two of them.',
      'I have seen you beat better in the gym. In the gym.'
    ], [
      'Flip a coin. Then train like it landed wrong.',
      'This is about as even as it gets.',
      'Whoever has the better night wins. Simple as that.',
      'I can see you winning. I can see the other thing too.',
      'Good fight for both of you. That is what worries me.',
      'Ask me ten times and I will say yes five times.',
      'Nobody knows who wins this. Me included.',
      'The one who makes the first mistake loses.',
      'I like it. I will not sleep, but I like it.',
      'Fifty-fifty. The camp decides this one.',
      'I would pay to watch this. I would not bet on it.',
      'You two could fight five times and never agree.'
    ], [
      'We win this if we do our job.',
      'I like this fight for you.',
      'You are better. Now go and show it.',
      'Stay serious and this one is yours.',
      'I see more ways for you to win than to lose.',
      'Take it. This is a good one for us.',
      'You have the tools for this. Use all of them.',
      'I would be disappointed if we lost this one.',
      'Good matchup. Do not get cute in there.',
      'They are tough, but you have a bit more of everything.',
      'We are the favorite. That only matters until the bell.',
      'Fight your fight and I can already see your hand go up.'
    ], [
      'If we lose this, I am selling the gym.',
      'You should win this one. Please do not make me sweat.',
      'The hardest part will be staying awake at the weigh-in.',
      'I do not see how we lose. That is when I get careful.',
      'You are on another level. Be kind, be quick.',
      'Easy money. I never said that out loud.',
      'You would have to beat yourself in this one.',
      'I would use this fight to try something new.',
      'My mother would pick you, and she hates this sport.',
      'A win for the record. Get in, get out, no damage.',
      'I checked the tape for a trap. There is no trap.',
      'This should be over before my coffee is cold.'
    ]
  ];
  /* What to be afraid of. */
  MMA.WATCH = {
    strike: ['Do not stand in front of those hands.', 'The striking is the real thing. Keep moving.', 'Trading punches is exactly what they want.', 'One clean shot from this one changes everything.'],
    clinch: ['Do not get tied up. That is where it gets ugly.', 'Dangerous up close. Break and circle out.', 'Those knees in the clinch are no joke.', 'If they grab you, I want you gone in two seconds.'],
    grapple: ['The takedowns are coming. Every round.', 'You will be defending shots all night.', 'Keep your hips back. This one shoots from anywhere.', 'Do not get backed up, or you will be on the floor.'],
    ground: ['If you go down, get up. Do not wait there.', 'On the mat this one is a different animal.', 'Heavy on top. I do not want you under there.', 'The floor is their house. Stay out of it.'],
    sub: ['Hide your neck. I mean it.', 'Nothing lazy on the mat, or you go home with a sore arm.', 'This one needs one second to finish a choke.', 'Even when you are winning on the ground, be careful.'],
    iq: ['This one is clever. Do not do the same thing twice.', 'They will have a plan. So will we.', 'Watch the feints. They want you to bite.', 'Reads people well. Show different looks.'],
    chin: ['Do not count on a knockout. That head is made of wood.', 'You can hit this one all night. Win the rounds instead.', 'They walk through punches. Do not fall in love with one shot.', 'I have not seen anything really hurt them.'],
    cardio: ['They do not get tired. So we do not get tired.', 'The last round is their best round. Be ready.', 'They will push the pace until you break. Do not break.', 'Bank the early rounds. It only gets harder.']
  };
  /* Where to look for the win. */
  MMA.HOLES = {
    strike: ['Keep it standing. The hands are not good.', 'On the feet you will look like a genius.', 'They do not want to box you. So box.', 'Every exchange on the feet is ours.'],
    clinch: ['Get hold of them. They hate it in the clinch.', 'Lean on them at the fence. Nothing comes back.', 'Up close there is nothing to be afraid of.', 'Tie them up and watch the face change.'],
    grapple: ['Shoot. The takedown defense is not there.', 'You can put this one down whenever you like.', 'The wrestling is thin. Make it a wrestling match.', 'One good shot and they are on their back.'],
    ground: ['Get it to the floor. They are lost down there.', 'On the bottom they just hold on. Make them pay.', 'The ground game is beginner stuff.', 'Top position, and it is our fight.'],
    sub: ['Look for the choke. They give it away.', 'The submission defense is a rumor.', 'If you see the neck, take the neck.', 'Nothing on the mat is a threat to you. Play there.'],
    iq: ['They fall for everything. Feint first.', 'There is no plan B over there. Break plan A.', 'They make the same mistake in every fight I watched.', 'Be patient. They will do something silly.'],
    chin: ['Touch that chin and we go home early.', 'They do not take a punch well. Just saying.', 'Hit them clean once and see what happens.', 'I have seen that one wobble from a jab.'],
    cardio: ['They fade. Make it long and make it hard.', 'After one round they breathe through their ears.', 'Push the pace. The tank is small.', 'Survive the start, and the end belongs to us.']
  };
  /* Nobody has seen much of this one. */
  MMA.NOTAPE = ['I could not find much tape, so take that with salt.', 'Hardly any fights to watch. I am half guessing.', 'I asked around. Nobody knows much.', 'New face. I do not like new faces.', 'Two minutes of video, filmed on a phone. That is all I have.', 'Ask me again after the first round.'];
  /* You have met before. */
  MMA.AGAIN = { W: ['We beat them once. They will remember.', 'You know how to win this. You already did.', 'They will have changed something since last time.', 'Same plan as last time, only cleaner.'], L: ['We owe them one.', 'You are not the same fighter who lost to them.', 'We know what went wrong last time. We fix it.', 'I watched our loss again. We gave it away.'], D: ['Last time nobody won. Somebody should.', 'We have unfinished business here.'] };
  /* With a belt on the line. */
  MMA.BELT = ['And there is a belt. I will iron a shirt.', 'This is what the early mornings were for.', 'Title fights are different. Breathe.', 'Five minutes at a time. Do not look at the belt.', 'Championship night. Fight the person, not the occasion.', 'I have waited a long time to walk out for one of these.'];
  /* How you would fit in at an organization, from in over your head to the best one there. */
  MMA.FIT = [
    ['They are all better than you right now. All of them.', 'Too early, if you ask me. You would be the smallest fish.', 'You would learn a lot. Mostly by losing.', 'I would wait. They will still be there next year.', 'Good money. Bad idea.'],
    ['You would have to grow fast there.', 'Most of them are a bit ahead of you.', 'A hard room. You start near the bottom.', 'We can do it, but not with the camp we had last time.', 'You would be the underdog for a while.'],
    ['You would fit right in.', 'About your level. Every fight would be a fight.', 'You belong there. Nothing more, nothing less.', 'No easy nights there, and no impossible ones.', 'I have no complaints about this one.'],
    ['You would beat most of them.', 'Good place for you. You would win more than you lose.', 'You are better than the average there.', 'You could be fighting for the belt before long.', 'I like our chances there.'],
    ['You would be the best one in the building.', 'You are too good for them, honestly.', 'Nobody there should worry you much.', 'You would win there. I am not sure you would learn.', 'The belt there has your name on it already.']
  ];
})(globalThis.MMA = globalThis.MMA || {});
