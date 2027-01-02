/* What changed, newest first. The first entry is the version shown on the title screen. To release: add one at the top. */
(function (MMA) {
  MMA.VERSIONS = [
    { v: '1.20.1', date: 'January 2027', title: 'Where the money comes from', parts: [
      ['Career', [
        'After a fight, fold out “How your pay adds up” to see every step from your contract to what you were paid.',
        'The latest fights on a profile say what was at stake: title defense, won the title or lost it. Your own offers and fights say title defense too.']],
      ['Fights', [
        'The damage view is only the head and the body now, without the list of injuries.']]] },
    { v: '1.20.0', date: 'January 2027', title: 'Less text everywhere', parts: [
      ['Career', [
        'Rankings, Events, World and your fighter show the important part first, and the rest is one tap away. Long lists start short.',
        'Fighter pages fit on one screen: the numbers, the last three fights, and everything else to fold out.',
        'Look up a fighter from an organization, and Back takes you to where you were.']],
      ['Fights', [
        'The weigh-in, the breaks, the plans and the result are shorter. After a stoppage you see the damage first, after a decision the scorecards.',
        'Damage, the stars around a hurt fighter and the message about it now come when the strike lands, not just before.',
        'The round markers under the clock are back in one centered row.']]] },
    { v: '1.19.0', date: 'January 2027', title: 'One thing at a time', parts: [
      ['Career', [
        'The Career screen is new and far shorter. What matters now is on one big card, and everything else is a tile: plan, hype, training, weight, contract and body. A yellow dot means it needs you.',
        'Fight and contract offers have a page each, with the numbers that count and the buttons at the bottom. The reasons and the small print are one tap away.',
        'The coach keeps it to one line. Your potential and longevity are in the Fighter tab.']]] },
    { v: '1.18.0', date: 'January 2027', title: 'Real footwork', parts: [
      ['Fights', ['In the live view each fighter moves on their own feet now. One presses, the other one circles and looks for the open side, and both push off, plant and show steps that never come.',
        'They step in behind their strikes and leave at an angle. Somebody stuck on the fence slides along it, with the other one in front of them. Tied up, they turn and drag each other around.',
        'Combinations flow. Strikes of one combination run into each other, a clean shot can lead to another one, and a miss can end it early. Counters depend on what was thrown.']],
      ['Career', ['Hurt while training for a fight? You can pull out without a penalty until the weigh-in, or stay in and fight hurt. The matchmaker does not blame you, champions keep their title, and somebody else may take your place.',
        'Old injuries do not count, and pulling out healthy still costs you.',
        'Everybody in the world fights under a contract now, with the same terms, clauses and bargaining as yours. Organizations have to wait for somebody, buy them out, or use a step-up clause, and old ones may match the offer.',
        'Fighter profiles show the contract: fights left, show money and clauses. If they miss weight, half of their purse is half of what they really earn.']]
    ] },
    { v: '1.17.0', date: 'January 2027', title: 'Contracts and hard talks', parts: [
      ['Career', ['Contracts are real now: a number of fights, show money, a raise after every win, money for signing, and up to six clauses, some for you and some for them.',
        'You can negotiate. Change what you like, hear what your coach thinks, and ask. Organizations bargain in different ways, and they do not listen for ever.',
        'When a contract runs out you can sign again, or see who else wants you. Leaving early costs money, unless you have a step-up clause or the new organization pays.',
        'If one of you misses weight, the other one decides: fight for half of that purse, or call the fight off. It is the same for everybody in the world.',
        'Careers you already started get a contract with three fights left and a step-up clause.']]
    ] },
    { v: '1.16.2', date: 'January 2027', title: 'Rankings that make sense', parts: [
      ['Career', ['Rankings are rebuilt. Each organization keeps a real list, and people move in it when they fight. Fighters with only losses no longer sit above winners.',
        'Whoever has not fought in an organization yet is not ranked (NR) and comes after everybody else.',
        'Careers you already started are sorted out when you open them.',
        'Retiring with an offer still open no longer causes trouble.']]
    ] },
    { v: '1.16.1', date: 'January 2027', title: 'Many reasons to climb', parts: [
      ['Career', ['How far a win moves you in the rankings now depends on many things: who you beat, how you won, your streak, your record, your name and how long you were away. A big win can take you several places past the one you beat.',
        'Every place near the top is harder to get, and a first win from the bottom is not enough for the top five.',
        'After a win you can read what moved you up, and what held you back.']]
    ] },
    { v: '1.16.0', date: 'January 2027', title: 'Your call', parts: [
      ['Career', ['Make your own plan for every fight, or leave it to your coach. Your coach says what they think of every choice, and coaches can be wrong.',
        'In the breaks you decide: listen to your corner, go with your own idea, change nothing, or make a whole new plan. The break waits for you.',
        'When your corner yells something during a round, you can take it or leave it. Skip a round, and your fighter decides alone.',
        'Rankings are about who you beat. A win takes you to about the place of the one you beat, not half way up the list. In careers you already have, people who climbed too fast after one or two wins go back to where they belong.']]
    ] },
    { v: '1.15.0', date: 'January 2027', title: 'On the scale', parts: [
      ['Career', ['Every weight cut shows your chance to make weight, worked out from what you weigh and what has to go. The number is real: 80% fails one time in five.',
        'A harder cut is safer, and it always takes more out of you. An easy one keeps you fresh, if it is enough.',
        'You find out on the scale, in front of everybody. Your opponent goes first, then you, and the number takes its time. Tap to skip it.']]
    ] },
    { v: '1.14.0', date: 'January 2027', title: 'One story at a time', parts: [
      ['Career', ['Selling a fight has to make sense now. You cannot praise somebody and insult them before the same fight. Pick a tone, and it decides what you can still say and how the face-off goes.',
        'Opponents can go after you. Hit back or laugh it off, on top of the three things you can do. If they start it, even a good sport may answer.',
        'Things that fit together sell better, and the buttons tell you: a feud gives the interviews something to talk about, and a promise makes the stare-down bigger.',
        'Your reputation counts. A trash talker who suddenly shows respect is hardly believed, and a good sport who starts insulting people makes headlines and loses fans. People remember your last few fights best.',
        'You see how your opponent talks before you open your mouth. Insulting somebody everybody likes turns the crowd against you.',
        'If there is bad blood you can make peace, and in fight week you can shake hands.',
        'After the fight, the result shows who had the last word.']]
    ] },
    { v: '1.13.2', date: 'January 2027', title: 'Money in the bank', parts: [
      ['Career', ['Your money is in the red header of the Career and Fighter tabs, so you always see what you have.']]
    ] },
    { v: '1.13.1', date: 'January 2027', title: 'Kilograms', parts: [
      ['Career', ['All weights are in kilograms instead of pounds: classes, your body, the scale, the tale of the tape and the news.']]
    ] },
    { v: '1.13.0', date: 'January 2027', title: 'Make weight', parts: [
      ['Career', ['Pick a weight class when you start, from flyweight to heavyweight. The whole world fights in it. A career you already have asks you once.',
        'Choose how big you are for the class. Big fighters are stronger and take punches better, but they are slower, tire sooner and have more weight to cut. Small ones are the opposite.',
        'Weight and food, under Training: eat big, hold your weight, diet, or let the coach decide. You see what you will weigh in fight week. Better food costs money, protects your muscle and makes the weight cut easier.',
        'Every fight has a weigh-in. Choose how hard you cut: the more you take off in the last days, the emptier you are on fight night, and doing whatever it takes costs career longevity.',
        'Miss weight and you lose part of your purse and cannot win the title. A champion who misses loses the belt on the scale. Do it again and again, and they let you go.',
        'Everybody else cuts weight too, and some of them miss. If your opponent does, you get part of their purse, or you can refuse to fight.']],
      ['Fights', ['Heavy classes hit harder and tire sooner, so heavyweights get knocked out far more often than flyweights.', 'The tale of the tape shows the weigh-in and the weight on fight night.']]
    ] },
    { v: '1.12.0', date: 'January 2027', title: 'Make some noise', parts: [
      ['Fights', ['Every fight has a crowd you can hear. It talks when things are slow, gets louder as the fight heats up, gasps at hard shots and roars when somebody goes down.',
        'More people make more noise. In a small hall you hear single voices, and a full arena is one wall of sound with a long echo.',
        'The crowd gets bored and boos, applauds a good round, chants names, and lets the judges know what it thinks of a decision.',
        'In the live view empty seats stay empty, and a loud crowd jumps up and down.',
        'The pause menu can turn the crowd noise off and leave the other sounds on.']],
      ['Career', ['The crowd picks a side. It loves fighters from its own country and big names, and trash talkers get booed.']]
    ] },
    { v: '1.11.0', date: 'January 2027', title: 'Sold out', parts: [
      ['Career', ['Every fight has hype, and you can see where it comes from: big names, titles, streaks, bad blood, the home crowd. All the fights on a card together make the Event Hype.',
        'Organizations book real halls, from a social club with 250 seats to a football stadium. Event Hype decides which one they choose and how many seats they sell.',
        'Every fighter has a personality. Trash talkers and showmen sell their own fights, and the quiet ones say nothing.',
        'You can sell your fights too: talk trash, show respect, promise a finish, open your gym or do every interview. In fight week there is the face-off. A full house pays you extra, and people remember what you said if you lose.',
        'People who have fought each other before rarely meet again in the same organization. It takes a good reason, like bad blood, and there is never a fourth fight.']]
    ] },
    { v: '1.10.0', date: 'January 2027', title: 'Deep water', parts: [
      ['Fights', ['The clinch and the ground cost real stamina now. Being held or pinned is the most tiring place to be, and the worse the position, the faster it goes.',
        'A minute on the stool gives back less than before, and skills start to fade earlier.',
        'Being tired no longer gives a submission or a takedown away by itself, and it is easier to get back to your feet. Strikers and grapplers stay even.']],
      ['Career', ['Cardio is worth more. Fights you do not watch are decided by the same new balance.']]
    ] },
    { v: '1.9.1', date: 'January 2027', title: 'Room at the top', parts: [
      ['Game', ['On the home screen of an iPhone, the game starts below the clock and the battery now, so nothing at the top is blurred or out of reach, and the empty stripe at the bottom is gone.',
        'An icon you already have keeps the blur until you add it again. Download your career first, because deleting the icon deletes the careers in it.',
        'With the phone on its side, the camera cutout no longer covers names and buttons.']]
    ] },
    { v: '1.9.0', date: 'January 2027', title: 'Full screen', parts: [
      ['Game', ['There is a full screen button next to the light and dark switch and in the fight menu, and the F key does the same.',
        'Safari on an iPhone does not allow full screen. There the button shows how to put the game on your home screen, where it fills the screen.']]
    ] },
    { v: '1.8.2', date: 'January 2027', title: 'On your home screen', parts: [
      ['Game', ['Added to the home screen of a phone, the game has its own icon now, the same octagon as in the browser tab.']]
    ] },
    { v: '1.8.1', date: 'January 2027', title: 'Save the date', parts: [
      ['Career', ['Fight offers and your next fight show the date of the fight instead of the week of the year.']]
    ] },
    { v: '1.8.0', date: 'January 2027', title: 'House rules', parts: [
      ['Career', ['Organizations have their own fight formats now: three-minute, four-minute and five-minute rounds, ten-minute first rounds in the ring, and two rounds with a deciding third if the judges have it even.',
        'Some of them have two-minute breaks, or judges who score the whole fight at once instead of round by round.',
        'You see the format before you sign, in every fight offer, and on the page of an organization. In a running career the others pick their format right away, and only the organization you are signed with keeps its own.',
        'The date is always at the top of the screen, next to the light and dark switch.']]
    ] },
    { v: '1.7.3', date: 'January 2027', title: 'Ranked back then', parts: [
      ['Career', ['Past fights show how the opponent was ranked going into the fight. Only fights from now on have it, because older ones were not written down with a rank.']]
    ] },
    { v: '1.7.2', date: 'January 2027', title: 'Record first', parts: [
      ['Career', ['The page of a fighter shows their record right under the name.']]
    ] },
    { v: '1.7.1', date: 'January 2027', title: 'Who came from where', parts: [
      ['Fights', ['The report after a fight shows the discipline of both fighters under their names.']]
    ] },
    { v: '1.7.0', date: 'January 2027', title: 'Hear it land', parts: [
      ['Fights', [
        'Fights have sound: punches, kicks, knees, elbows, blocks, checked kicks, misses, takedowns, slams, the fence, taps, and the bell and horn.',
        'You can hear the clinch and the ground too: tying up, fighting for the inside, letting go, sliding to a better position, weight coming down, and getting back up.',
        'Submissions build: you hear the grip lock, every squeeze get tighter, and then the escape or the tap.',
        'The harder a shot lands, the heavier it sounds. A jab is a tap, and a shot that drops somebody is a boom.',
        'Turn the sound off or on in the fight menu, or with the M key.'
      ]],
      ['Career', [
        'Contender fights, between two of the best who are both winning, now go five rounds like a title fight. Offers and cards say so, and how long a fight is.',
        'Title fights in local and regional organizations are five rounds too, up from three.'
      ]]
    ] },
    { v: '1.6.0', date: 'January 2027', title: 'In your corner', parts: [
      ['Career', [
        'You no longer see the exact abilities of other fighters. Your coach watches the tape and gives you a rough overall, what somebody is best and weakest at, and how they see your chances.',
        'The coach from your first day stays with you and has something to say about every offer, every fight and every contract. They can be wrong, and some are wrong more often than others.',
        'The more fights somebody has had, the better the guess. It gets better again once you have fought them yourself.',
        'Your own numbers are still exact.',
        'You can now train one week at a time.'
      ]]
    ] },
    { v: '1.5.2', date: 'January 2027', title: 'Week by week', parts: [
      ['Career', [
        'The top of your career shows which week of the year it is, out of 52. Fight offers and your next fight say how many weeks away they are and in which week.',
        'Training shows what every ability gained or lost since you last let time run, in green and red.'
      ]]
    ] },
    { v: '1.5.1', date: 'January 2027', title: 'On the move', parts: [
      ['Career', [
        'The ranking of an organization shows who went up or down since before its last show, and by how many places.',
        'New fighters are marked until their first fight there, with where they came from: promoted, demoted, or on their first contract.'
      ]]
    ] },
    { v: '1.5.0', date: 'January 2027', title: 'Scouts and tastes', parts: [
      ['Organizations', [
        'Every organization now has its own taste in signings: young talent, proven winners, big names, finishers, fighters from home, or second chances. You see it on every contract offer and on the page of each organization.',
        'Potential now counts when they sign somebody, but their scouts only have an estimate. They can be far off about the young, and the bigger organizations are right more often.',
        'Matchmakers no longer know your real potential either. They go by what their own scouts think.'
      ]]
    ] },
    { v: '1.4.3', date: 'January 2027', title: 'In form', parts: [
      ['Career', ['Rankings show the last five fights next to every record. Green is a win, red is a loss, grey is a draw, and the newest is on the right.']]
    ] },
    { v: '1.4.2', date: 'January 2027', title: 'More room to save', parts: [
      ['Career', ['Careers are now kept where the browser has much more room. Safari could refuse to save when other games on the same address had filled the space. Your current career moves over by itself.']]
    ] },
    { v: '1.4.1', date: 'January 2027', title: 'Saved', parts: [
      ['Career', [
        'Your career saves itself after everything you do, and the top of the screen now says so.',
        'A fight counts as soon as it is over. Closing the game on the result screen no longer means fighting it again.'
      ]]
    ] },
    { v: '1.4.0', date: 'January 2027', title: 'Ranks and titles', parts: [
      ['Career', [
        'Ranks now stand next to the names: on your next fight, in offers, on fight cards, on profiles and during the fights. C is the champion.',
        'Profiles list every title a fighter has won: where, when, and how many times they defended it.',
        'In the list of fights you can see which ones won, defended or lost a title.'
      ]],
      ['Look', ['The bodies in the damage view are darker in light mode, and the mat is a little lighter in dark mode.']]
    ] },
    { v: '1.3.0', date: 'January 2027', title: 'Hidden talent', parts: [
      ['New fighter', [
        'You no longer see how talented a new fighter is. A coach watches you train and tells you what they think.',
        'There are eight coaches. Some love everybody, some are never impressed, and every one of them can be wrong.',
        'You get three rerolls, and there is no way back to an earlier one. New name and a different style keep your talent.'
      ]],
      ['Career', [
        'Your potential starts unknown, then shows as a range that gets narrower with every fight and every year. At 27 you know, and your limits show too.'
      ]]
    ] },
    { v: '1.2.1', date: 'January 2027', title: 'The damage report', parts: [
      ['Fights', ['The result screen now shows what the fight did to both fighters: face, body, injuries, and the damage to head, body and legs.']]
    ] },
    { v: '1.2.0', date: 'January 2027', title: 'Fight nights', parts: [
      ['Events', [
        'Every organization now puts on full shows, with a main event, a co-main event, a main card and an undercard.',
        'Cards come out about a month before. The new Events tab shows what is coming up and the latest results.',
        'Go to any show in the world and watch all of it, or only the fights you like. What you see is what goes in the record books.',
        'Your own fight has its place on the card too. Win, and you climb from the undercard to the main event.'
      ]],
      ['Career', [
        'Fighters can get hurt after the card is out. Somebody else steps in, and sometimes that is you.',
        'The better ranked fighter now gets the red corner in fights for a vacant title too.'
      ]]
    ] },
    { v: '1.1.0', date: 'January 2027', title: 'Take your career with you', parts: [
      ['Career', [
        'Download your career as a file and import it on another phone or computer. Both are on the Fighter tab.',
        'You can also import a career from the New fighter screen.',
        'Nothing is replaced without asking, and you are warned when the file is older than what you have.'
      ]]
    ] },
    { v: '1.0.0', date: 'January 2027', title: 'First public release', parts: [
      ['New since the last test build', [
        'Much more blood. Noses and mouths bleed without being broken or cut, and forehead cuts pour.',
        'Every organization has its own matchmaker with its own style. It books the fights that are good for the organization, and it tells you why it wants you.',
        'You can turn a fight down. Say no too often and you lose your title or your contract.',
        'Organizations let fighters go for poor results, and you are judged by the same rules. You are warned when your job is on the line.',
        'The climb to the top tier is harder. About half of all careers get there.'
      ]],
      ['Career', [
        'Start at 18 in the lowest tier of a world with 35 to 55 years of its own history.',
        'Six tiers of organizations, with champions, rankings, contracts, news and a Hall of Fame.',
        'Train, age, get hurt and recover. Potential and career longevity decide how far you go.'
      ]],
      ['The fight', [
        'Boxing, kickboxing, Muay Thai, wrestling, BJJ, judo and karate, each with its own way of fighting.',
        '8 stats and 54 sub-stats, and game plans that change as the fight does.',
        'Real clinch and ground positions, takedowns, submissions and the steps between them.',
        'Cuts, swelling, bruises and injuries that change how a fighter fights.',
        'A live view from above at up to 5× speed, with the blood left on the mat.'
      ]]
    ] }
  ];
})(globalThis.MMA = globalThis.MMA || {});
