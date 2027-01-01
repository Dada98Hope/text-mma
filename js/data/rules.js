/*
 * Rule sets. `rounds` is a list of round lengths in seconds, so any shape works.
 * scoring  : 'must' (10-9 per round) | 'whole' (fight judged as one piece, no draws)
 * extra    : seconds of one more round if the scorecards are even after the last one, left out for none
 * patience : how long the referee tolerates inactivity, 'quick' | 'normal' | 'long'
 */
(function (MMA) {
  MMA.RULESETS = {
    ufc: { name: 'UFC', sub: '3 × 5:00', rounds: [300, 300, 300], rest: 60, venue: 'cage', scoring: 'must',
      patience: 'normal', groundElbows: true, groundKnees: false, soccerKicks: false },
    ufcTitle: { name: 'UFC title fight', sub: '5 × 5:00', rounds: [300, 300, 300, 300, 300], rest: 60, venue: 'cage', scoring: 'must',
      patience: 'normal', groundElbows: true, groundKnees: false, soccerKicks: false },
    pride: { name: 'PRIDE', sub: '10:00, 5:00, 5:00', rounds: [600, 300, 300], rest: 120, venue: 'ring', scoring: 'whole',
      patience: 'quick', groundElbows: false, groundKnees: true, soccerKicks: true },
    amateur: { name: 'Amateur', sub: '3 × 3:00', rounds: [180, 180, 180], rest: 60, venue: 'cage', scoring: 'must',
      patience: 'quick', groundElbows: false, groundKnees: false, soccerKicks: false },
    vale: { name: 'Vale tudo', sub: '1 × 30:00', rounds: [1800], rest: 60, venue: 'ring', scoring: 'whole',
      patience: 'long', groundElbows: true, groundKnees: true, soccerKicks: true }
  };
})(globalThis.MMA = globalThis.MMA || {});
