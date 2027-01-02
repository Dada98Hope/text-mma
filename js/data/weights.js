/*
 * Weight classes, bodies, food and weight cuts. Weights are in pounds, and the screens show kilos (C.kg in js/career/weight.js).
 * Size runs from about -1 (small for the class) to 1 (big for the class). Drain runs from 0 to about 1: what a weight cut takes out of somebody.
 */
(function (MMA) {
  /* walk: how heavy people in the class are between fights, next to the limit. span: how much one step of size adds to that.
     pow and gas: big people hit harder, and carrying all of that costs more breath. */
  MMA.CLASSES = [
    { id: 'fly', name: 'Flyweight', limit: 125, walk: 1.1, span: .05, pow: .9, gas: .92 },
    { id: 'bantam', name: 'Bantamweight', limit: 135, walk: 1.1, span: .05, pow: .93, gas: .94 },
    { id: 'feather', name: 'Featherweight', limit: 145, walk: 1.1, span: .05, pow: .96, gas: .96 },
    { id: 'light', name: 'Lightweight', limit: 155, walk: 1.1, span: .05, pow: .98, gas: .98 },
    { id: 'welter', name: 'Welterweight', limit: 170, walk: 1.1, span: .05, pow: 1, gas: 1 },
    { id: 'middle', name: 'Middleweight', limit: 185, walk: 1.1, span: .05, pow: 1.04, gas: 1.03 },
    { id: 'lheavy', name: 'Light heavyweight', limit: 205, walk: 1.09, span: .05, pow: 1.08, gas: 1.06 },
    { id: 'heavy', name: 'Heavyweight', limit: 265, walk: .94, span: .1, pow: 1.14, gas: 1.12 }
  ];
  /* What one step of size does to the sub-stats. */
  MMA.SIZE = {
    strike: { power: 9, speed: -3, footwork: -4, evade: -3 }, clinch: { control: 5, throws: 3 }, grapple: { drive: 7, sprawl: 3, shot: -3 }, ground: { control: 5, gnp: 4, escapes: -2 },
    chin: { jaw: 8, body: 6 }, cardio: { tank: -5, late: -5, breathing: -4 }
  };
  /* What a full drain does: less in the tank, a softer chin, and lungs that give up sooner. */
  MMA.DRAIN = { tank: 7, chin: .03, lungs: .028 };
  /* How a fighter is built. The player picks one, and size is where it puts them in the class. */
  MMA.BUILDS = [
    { id: 'small', name: 'Small for the class', size: -1, blurb: 'Fast, and hardly any weight to cut. Gives up strength and takes punches worse.' },
    { id: 'mid', name: 'Average', size: 0, blurb: 'A normal weight cut and no big weakness.' },
    { id: 'big', name: 'Big for the class', size: 1, blurb: 'Stronger, with a better chin. Slower, tires sooner, and every weight cut is hard.' }
  ];
  /* burn: share of body weight gained or lost in a week. pace: what it does to training. lean: how much of the change is muscle. */
  MMA.EATING = {
    auto: { name: 'Coach decides', blurb: 'Normal food between fights, and a diet that starts in time when one is coming.' },
    big: { name: 'Eat big', burn: .006, pace: 1.02, lean: .3, blurb: 'Puts on weight, and some of it is muscle. Harder to cut later.' },
    keep: { name: 'Hold weight', burn: 0, pace: 1, lean: 0, blurb: 'Stays where you are.' },
    lean: { name: 'Diet', burn: -.006, pace: .97, lean: .06, blurb: 'Loses weight slowly and keeps the muscle.' },
    strict: { name: 'Strict diet', burn: -.012, pace: .84, lean: .24, blurb: 'Loses weight fast. Training suffers, and so does the muscle.' }
  };
  /* fee a week. keep: how well it protects muscle on a diet. cut: what it takes off the drain of a weight cut. */
  MMA.FOOD = [
    { name: 'Whatever is there', fee: 0, pace: .99, keep: 1.25, cut: 1.1, blurb: 'Free, and it shows on the scale.' },
    { name: 'Clean food', fee: 20, pace: 1, keep: 1, cut: 1, blurb: 'Meals cooked for the week.' },
    { name: 'Nutritionist', fee: 250, pace: 1.02, keep: .6, cut: .8, blurb: 'Every meal planned, and help with the weight cut.' }
  ];
  /* The last days before the scale. most: the share of the body weight that is a coin flip with this. cost: how much harder it is on the body than it has to be.
     least: what it takes out of you even when there is not much to lose. */
  MMA.CUTS = {
    easy: { name: 'Easy cut', most: .045, cost: .85, least: 0, blurb: 'Less salt and hot baths.' },
    hard: { name: 'Hard cut', most: .085, cost: 1, least: .15, blurb: 'Sauna, and no water for a day.' },
    all: { name: 'Whatever it takes', most: .12, cost: 1.3, least: .36, blurb: 'Two days of sauna, no food and no water. Costs career longevity.' }
  };
  MMA.SIZE_WORDS = [[-.75, 'Small for the class'], [-.25, 'A bit small for the class'], [.25, 'Average for the class'], [.75, 'A bit big for the class'], [99, 'Big for the class']];
  MMA.LBS = 2.20462;
})(globalThis.MMA = globalThis.MMA || {});
