/* Contracts: what can be in one, what every part is worth to an organization, and what they say at the table. Points are about one percent of the money in a contract. */
(function (MMA) {
  MMA.DEALS = {
    fights: [0, 3, 3, 4, 4, 4, 5], most: 8,                                              // the usual number of fights, by tier
    raise: [0, .05, .1, .15, .2], sign: [0, .5, 1, 1.5, 2, 3],                           // more show money after every win, and money for signing, in times the show money
    tries: 3, quit: .5                                                                   // quit: leaving early costs this part of the show money for every fight left
  };
  /* good: 1 is for the fighter, 0 is for the organization. cost: points by tier. odds: how often it is in a first offer, by tier. */
  MMA.CLAUSES = {
    out: { name: 'Step-up clause', good: 1, blurb: 'Leave for a higher tier whenever one wants you, for free.', cost: [0, 4, 6, 8, 11, 14, 0], odds: [0, .45, .4, .35, .25, .15, 0] },
    fee: { name: 'They buy you out', good: 1, blurb: 'They pay what it costs to leave your contract now.', cost: 0, odds: 0 },
    busy: { name: 'Activity clause', good: 1, blurb: 'If you are fit and they have no fight for you for 12 weeks, they pay your show money anyway.', cost: 4, odds: .25 },
    fin: { name: 'Finish bonus', good: 1, blurb: 'A quarter of your show money on top for every knockout or submission.', cost: 7, odds: .2 },
    gate: { name: 'Ticket share', good: 1, blurb: 'You get 60% more from the ticket sales than others do.', cost: 6, odds: .1 },
    champ: { name: 'Champion’s clause', good: 0, blurb: 'Win their title and you owe them at least three more fights.', cost: 6, odds: .75 },
    match: { name: 'Right to match', good: 0, blurb: 'When your contract is over and somebody at the same level or below wants you, they may pay the same. Then you stay.', cost: 5, odds: .5 }
  };
  /* How an organization bargains. room: how far they go, cash and words: how much they mind money and clauses, n: how much they mind the number of fights */
  MMA.DEALERS = {
    hard: { name: 'Hard bargainer', blurb: 'Fights over every dollar.', room: .8, cash: 1.1, words: 1, n: 1 },
    open: { name: 'Open-handed', blurb: 'Would rather pay a little more than lose somebody.', room: 1.3, cash: 1, words: 1, n: 1 },
    thrifty: { name: 'Short of money', blurb: 'Careful with cash, easy about clauses.', room: 1, cash: 1.35, words: .6, n: 1 },
    strict: { name: 'By the book', blurb: 'The money can be talked about. The clauses, hardly.', room: 1, cash: .85, words: 1.6, n: 1 },
    long: { name: 'Plans ahead', blurb: 'Cares most about how long they have you.', room: 1.1, cash: .95, words: .95, n: 1.8 }
  };
  /* What they say. open: the first offer, yes, less: meeting you halfway, no: nothing moves, last: it ends here, walk: they leave the table */
  MMA.TABLE = {
    open: ['This is what we had in mind. Have a look.', 'Here is our offer. Tell us what you think.', 'We think this is fair. Your turn.'],
    yes: ['Fine. You have a deal. Sign here.', 'We can live with that.', 'All right. That works for us.', 'Done. Let us put it on paper.'],
    less: ['Not all of it. But we can come this far.', 'You are asking a lot. How about this?', 'Let us meet in the middle.', 'We moved. Now it is your turn to move.'],
    no: ['That is not going to happen. Our offer stands.', 'We cannot do that. Try something smaller.', 'You are not there yet. The offer stays as it is.'],
    last: ['This is as far as we go. Take it or leave it.', 'That was the last round. This is the offer.', 'We are done talking. Sign it or do not.'],
    walk: ['We are wasting our time here. Good luck elsewhere.', 'Nobody asks us for that. We are out.']
  };
  /* What your coach thinks they will say, by how much of their room you are asking for. */
  MMA.HINTS = [[.55, 'They should say yes to that.'], [1, 'That could work.'], [1.45, 'That is pushing it.'], [2.6, 'They will not like that.'], [99, 'Ask for that and they may walk out.']];
  /* What somebody says who will not fight an opponent who came in too heavy. */
  /* What the other one says when you are hurt and the fight is off. */
  MMA.GETWELL = {
    kind: ['It happens to all of us. Heal up, and we will do it another time.', 'I trained for that one, but health comes first. Get well.', 'No hard feelings. I want the best version of you anyway.', 'I had the same thing two years ago. Do not come back too early.', 'That is this sport. See you down the road.'],
    sour: ['Funny how people get hurt right before they have to fight me.', 'Get your doctor to sign that you are scared, too.', 'Heal up. You are only late for your beating.', 'I will be here when you run out of excuses.']
  };
  MMA.REFUSALS = { far: ['That is not the same weight class anymore. No fight.', 'Too heavy is too heavy. I am going home.'], close: ['I did my job and made weight. I will not fight somebody who did not.', 'A contract is a contract. No weight, no fight.'] };
  MMA.DEALINGS = ['I came here to fight. I will take the money too.', 'Half your purse and I still get to hit you? Fine.', 'I trained for weeks. We fight.', 'Keep your excuses. I will take half, and then I will take the rest in there.'];
})(globalThis.MMA = globalThis.MMA || {});
