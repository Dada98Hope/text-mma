/*
 * What sells a fight: who people are at a microphone, what you can do to get attention, and the halls it all happens in.
 * {me} is the one talking, {you} the opponent, {org} the organization. The rules are in js/career/hype.js.
 */
(function (MMA) {
  /* mic: how often they talk and how many people listen (0-1). heat: how easily it turns into bad blood. share: how many fighters are like this. */
  MMA.VOICES = {
    talk: { name: 'Trash talker', blurb: 'Says it loud, and says it about you.', mic: 1, heat: .9, share: 12,
      lines: ['“{you} should bring a pillow. It will be a short night.”', '“I watched the tape of {you}. Then I watched something good.”', '“{you} is not on my level and never will be.”', '“I want {you} to remember my name, so I will be there when the lights come back on.”', '“Nobody asked for {you}. I am doing everybody a favor.”', '“I will retire {you}. You are welcome.”'] },
    show: { name: 'Showman', blurb: 'Loves the cameras, and the cameras love them back.', mic: .9, heat: .3, share: 12,
      lines: ['“Buy two seats. You will only need the edge of one.”', '“I do not do boring. Ask anybody who was there.”', '“They should charge extra for what I am going to do.”', '“Tell your friends. Tell their friends. Main event or not, this one is the show.”', '“I have already picked the music for when I win.”'] },
    cold: { name: 'Cold stare', blurb: 'Few words, and none of them friendly.', mic: .55, heat: .6, share: 16,
      lines: ['“{you} knows what is coming.”', '“I am not here to make friends.”', '“One of us will walk out. I know which one.”', '“Talk is for people who are scared.”', '“It will hurt. That is all.”'] },
    plain: { name: 'Straight talker', blurb: 'Says what they think and means it.', mic: .45, heat: .25, share: 20,
      lines: ['“{you} is good. I am better. We will find out.”', '“I think I win this everywhere, and I have trained for everything.”', '“It is a hard fight. Those are the ones you remember.”', '“I need this win, and I am coming to get it.”'] },
    kind: { name: 'Respectful', blurb: 'Nothing but good words, even for an opponent.', mic: .3, heat: .05, share: 22,
      lines: ['“{you} is a great fighter. It is an honor.”', '“I only have respect for {you}. Inside, we work.”', '“I am thankful to be on this card.”', '“May we both go home healthy.”'] },
    quiet: { name: 'Quiet one', blurb: 'Lets the fighting do the talking.', mic: .1, heat: .05, share: 18,
      lines: ['“No comment.”', '“I am ready.”', '“We will see on the night.”'] }
  };
  /* What they say back to you. Nothing fitting: one of their own lines. */
  MMA.REPLIES = {
    trash: { talk: ['“Cute. I have heard better from children.”', '“Finally, somebody who can talk. Pity about the fighting.”'], show: ['“Keep going, you are selling my tickets.”', '“I love it. Say it again, closer to the camera.”'], cold: ['“Say it to me on the night.”', 'No answer. Just a look that went on too long.'],
      plain: ['“That is a lot of words for somebody who has not hit me yet.”', '“Fine. Now it is personal.”'], kind: ['“I am sorry they feel that way.”', '“I will not answer that. I will still shake hands.”'], quiet: ['“Okay.”', 'They read the quote, shrugged, and went back to training.'] },
    respect: { talk: ['“Being nice will not save you.”', '“They are scared. You can hear it.”'], show: ['“What a gentle soul. I almost feel bad.”'], cold: ['“I do not need respect from {me}.”'], plain: ['“Same to them. It will be a good fight.”'], kind: ['“Thank you. The feeling is mutual.”'], quiet: ['A nod, and nothing else.'] },
    stare: { talk: ['They talked through the whole face-off.'], show: ['They winked and blew a kiss at the cameras.'], cold: ['Nobody blinked. Security counted to twenty and stepped in.'], plain: ['They held your look and nodded once.'], kind: ['They smiled and put out a hand.'], quiet: ['They looked right through you.'] },
    shove: { talk: ['They threw a bottle back. It took six people to end it.'], show: ['They took a bow while security held you.'], cold: ['They did not move an inch. That was worse.'], plain: ['They shoved you back, harder.'], kind: ['They raised both hands and stepped away. Some of the crowd booed you.'], quiet: ['They fixed their shirt and walked off without a word.'] },
    hit: { talk: ['“There it is. I knew you could hear me.”', '“Good. Stay angry. Angry people get tired.”'], cold: ['They read it twice and folded the paper.', '“Good. Now you are awake.”'], show: ['“Ladies and gentlemen, it speaks!”'], plain: ['“Fair enough. I said mine, they said theirs.”'] },
    laugh: { talk: ['“Laugh now. I mean it, enjoy it while you can.”', '“They laugh because they have no answer.”'], cold: ['They did not find it funny.'], show: ['“Okay, that one was good.”'], plain: ['“At least they have a sense of humor.”'] },
    hands: { talk: ['They looked at your hand and laughed.', 'They shook it, and kept talking the whole time.'], show: ['They turned the handshake into a hug for the cameras.'], cold: ['They let your hand hang there for a long time. Then they took it.'], plain: ['A firm handshake. “See you in there.”'], kind: ['They took it with both hands and bowed.'], quiet: ['They shook your hand and almost smiled.'] }
  };
  /*
   * What you can do for your own fight. gain: points of hype, from and to. cost: weeks of training lost. heat: bad blood with the opponent.
   * win, finish and lose: what it does to your name afterwards. late: only in fight week. fine: share of the purse. answer: only after they went after you, and on top of the three.
   * tone: bad or good words about the opponent. You cannot have both, unless they start it. group: where it stands on the screen.
   */
  MMA.SELL = {
    trash: { name: 'Talk trash', blurb: 'The loudest way. Lose, and nobody forgets what you said.', group: 'say', tone: 'bad', gain: [7, 12], heat: 35, win: 1.2, lose: -2.5,
      did: ['You went after {you} in front of every microphone you could find.', 'You read the record of {you} out loud and laughed at every line.', 'You said {you} does not belong in there with you. Then you said it again, slower.', 'You called {you} a warm-up, and every paper printed it.'] },
    respect: { name: 'Show respect', blurb: 'A little attention, no hard feelings, and people like you for it.', group: 'say', tone: 'good', gain: [2, 5], heat: -25, win: .6, lose: .4,
      did: ['You had only good words for {you}.', 'You said {you} earned this fight, and that you would not miss it for anything.', 'They asked for an insult. You told them what {you} does well instead.'] },
    finish: { name: 'Promise a finish', blurb: 'People come to see if you keep your word. A decision is a broken promise.', group: 'say', gain: [5, 10], heat: 5, win: -.8, finish: 2.2, lose: -1.5,
      did: ['You told everybody that the judges can stay at home.', 'You held up two fingers and said that is the round.', 'You promised it will not see the last bell. They wrote that down.'] },
    workout: { name: 'Open workout', blurb: 'Fans and cameras in the gym. Costs half a week of training.', group: 'show', gain: [4, 8], cost: .5, heat: 0, win: .5, lose: .1,
      did: ['The gym was full, and everybody left with a photo.', 'You hit the pads until the windows steamed up. The kids in the front row counted.', 'Two hundred people watched you skip rope, and nobody went home early.'] },
    media: { name: 'Do every interview', blurb: 'A week of cameras instead of a week of training.', group: 'show', gain: [6, 10], cost: 1, heat: 0, win: .8, lose: 0,
      did: ['You told your story eleven times, and it got better every time.', 'Radio at six, television at noon, and a podcast until midnight. For a week.', 'You said yes to everybody who owns a microphone.'] },
    hit: { name: 'Hit back', blurb: 'They started it. Nobody will blame you, and everybody will listen.', answer: true, group: 'answer', tone: 'bad', gain: [5, 9], heat: 25, win: 1, lose: -1.2,
      did: ['You answered {you} within the hour, and not politely.', 'You said {you} talks like that because the fighting does not speak for itself.', 'You told {you} to bring that mouth on the night.'] },
    laugh: { name: 'Laugh it off', blurb: 'Keeps you out of the mud, and people like it.', answer: true, group: 'answer', gain: [2, 5], heat: -5, win: .6, lose: .2,
      did: ['You read it out, laughed, and wished {you} a good camp.', 'You said you had heard worse from your grandmother.', 'You asked if {you} needed a hug. The room loved it.'] },
    stare: { name: 'Stare them down', blurb: 'Nose to nose for the cameras.', late: true, group: 'late', gain: [2, 6], heat: 5, win: .2, lose: 0,
      did: ['You stood nose to nose until somebody pulled you apart.', 'You did not blink. The photographers ran out of film first.', 'Ten seconds, no words, and the whole room went quiet.'] },
    hands: { name: 'Shake hands', blurb: 'One good picture, and no bad blood on the night.', late: true, group: 'late', tone: 'good', gain: [1, 4], heat: -20, win: .5, lose: .5,
      did: ['You put out your hand and looked {you} in the eye.', 'A handshake, a nod, and a few words nobody else could hear.'] },
    shove: { name: 'Start a scuffle', blurb: 'Every screen in the country will show it. It costs you a tenth of your purse.', late: true, group: 'late', tone: 'bad', gain: [7, 14], fine: .1, heat: 45, win: .8, lose: -2,
      did: ['You shoved {you}, and the stage was full of people in a second.', 'You knocked the cap off {you}. It took a dozen people to clear the stage.', 'You went through the promoter to get to {you}.'] }
  };
  /* Two things that make each other bigger, and why. */
  MMA.FITS = [['trash', 'media', 'There is a feud to talk about.'], ['hit', 'media', 'There is a feud to talk about.'], ['trash', 'shove', 'After all that talking, they are waiting for it.'], ['hit', 'shove', 'After all that talking, they are waiting for it.'],
    ['respect', 'workout', 'People want to meet the one with the good words.'], ['laugh', 'workout', 'People like you right now.'], ['respect', 'hands', 'It fits everything you said.'], ['finish', 'stare', 'You made a promise, and they want to see your eyes.'], ['finish', 'media', 'Everybody wants to hear which round.']];
  /* How each personality takes it, for you to know before you open your mouth. */
  MMA.REACT = { talk: 'Will answer everything, and that sells.', show: 'Plays along with anything for the cameras.', cold: 'Does not forget an insult.', plain: 'Gives back what they get.', kind: 'Will not bite. Trash talk sells less, and the crowd will take their side.', quiet: 'Hardly answers, so the talking is up to you.' };
  /* Who had the last word. {you} is the opponent. */
  MMA.LASTWORD = {
    kept: ['You promised a finish, and you delivered.', 'You called it, and everybody saw it.'], broke: ['You promised a finish, and it went to the judges. They noticed.', 'A win, but not the one you promised.'], empty: ['You promised a finish. There was one thing missing: a win.'],
    talked: ['You said it, and then you did it.', 'After that, {you} has nothing left to say.'], ate: ['After all that talking, {you} had the last word.', 'They are playing your interviews again, and not to be nice.'],
    grace: ['You shook hands and meant it. People liked that.'], lostwell: ['You lost, but you did not lose anybody’s respect.'], cool: ['{you} did the talking, and you did the fighting.']
  };
  MMA.SELL_MOST = 3;                                                 // before fight week. The face-off comes on top

  /* Headlines about other people's fights, by who is talking. */
  MMA.HEADLINES = {
    talk: ['{me} on {you}: {line}', '{me} will not stop talking about {you}: {line}'], show: ['{me} steals the press conference: {line}'], cold: ['{me}, asked about {you}: {line}'], plain: ['{me} before {org}: {line}'], kind: ['{me} before {org}: {line}'], quiet: ['{me} before {org}: {line}']
  };
  /* How well known somebody is, from the points that say how many tickets they sell. */
  MMA.NAMES_SELL = [[12, 'Nobody knows the name yet'], [28, 'Known to the regulars'], [45, 'A familiar name'], [62, 'People come to see them'], [80, 'A star'], [999, 'Sells out on the name alone']];

  /* Halls by tier: small, usual and big. What they are called, and how many they hold. */
  const V = (names, lo, hi) => ({ names, lo, hi });
  MMA.HALLS = [null,
    [V(['Social Club', 'Community Hall', 'Old Gymnasium'], 220, 400), V(['Sports Hall', 'Union Hall', 'Ballroom'], 550, 900), V(['College Gym', 'Fairgrounds', 'Exhibition Hall'], 1300, 2000)],
    [V(['Ballroom', 'Theater', 'Sports Hall'], 700, 1100), V(['Exhibition Hall', 'College Arena', 'Fairgrounds'], 1600, 2600), V(['Ice Rink', 'Civic Hall', 'Expo Center'], 3500, 5000)],
    [V(['College Arena', 'Expo Center', 'Theater'], 1600, 2600), V(['Civic Hall', 'Ice Rink', 'Sports Center'], 3600, 5500), V(['Coliseum', 'Civic Arena'], 7500, 10000)],
    [V(['Civic Hall', 'Sports Center', 'Ice Rink'], 3200, 4800), V(['Civic Arena', 'Sports Palace', 'Coliseum'], 6500, 9000), V(['Arena', 'Dome'], 12000, 15500)],
    [V(['Sports Palace', 'Civic Arena'], 5000, 7500), V(['Coliseum', 'Indoor Arena', 'Dome'], 10000, 13500), V(['Arena', 'Grand Arena'], 16000, 19500)],
    [V(['Indoor Arena', 'Dome'], 11000, 14500), V(['Arena', 'Grand Arena', 'Coliseum'], 16500, 20500), V(['Stadium', 'National Stadium', 'Football Stadium'], 42000, 68000)]
  ];
  /* What an ordinary name is worth in each tier, so that a local hero fills a local hall. */
  MMA.USUAL_NAME = [0, 8, 21, 30, 36, 46, 56];
  /* The Event Hype that just about fills the usual hall. The best in the world are expected to deliver. */
  MMA.USUAL_HYPE = [0, 64, 71, 73, 72, 74, 84];
})(globalThis.MMA = globalThis.MMA || {});
