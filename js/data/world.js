/* What career mode is made of: nations, the six tiers, how organizations are named, gyms and aging. */
(function (MMA) {
  /* Same order as MMA.NAMES, where the names of their people are. */
  const nation = (name, cities) => ({ name, cities: cities.split(',') });
  MMA.NATIONS = [
    nation('United States', 'Tulsa,Omaha,Fresno,Toledo,Boise'),
    nation('United Kingdom', 'Leeds,Cardiff,Glasgow,Hull,Derby'),
    nation('Brazil', 'Recife,Manaus,Curitiba,Salvador,Goiania'),
    nation('Mexico', 'Monterrey,Tijuana,Puebla,Merida,Leon'),
    nation('Japan', 'Osaka,Sendai,Nagoya,Fukuoka,Sapporo'),
    nation('South Korea', 'Busan,Daegu,Incheon,Ulsan,Daejeon'),
    nation('Russia', 'Perm,Samara,Omsk,Kazan,Ufa'),
    nation('Czechia', 'Brno,Ostrava,Plzen,Olomouc,Liberec'),
    nation('Poland', 'Gdansk,Lodz,Poznan,Lublin,Katowice'),
    nation('Sweden', 'Malmo,Uppsala,Orebro,Gothenburg,Lund'),
    nation('France', 'Lyon,Nantes,Lille,Toulouse,Reims'),
    nation('Nigeria', 'Lagos,Ibadan,Kano,Enugu,Abuja'),
    nation('Ghana', 'Accra,Kumasi,Tamale,Tema,Cape Coast'),
    nation('Thailand', 'Phuket,Chiang Mai,Khon Kaen,Hat Yai,Udon'),
    nation('Georgia', 'Tbilisi,Batumi,Kutaisi,Rustavi,Gori')
  ];

  /*
   * size: fighters under contract   orgs: how many such organizations   gap: weeks between shows
   * purse: base pay, paid again for a win
   */
  MMA.TIERS = [null,
    { name: 'Local', size: 24, orgs: [4, 5], gap: 10, purse: 500 },
    { name: 'Regional', size: 24, orgs: [4, 4], gap: 10, purse: 1500 },
    { name: 'National', size: 22, orgs: [3, 4], gap: 10, purse: 5000 },
    { name: 'Continental', size: 22, orgs: [3, 4], gap: 10, purse: 16000 },
    { name: 'International', size: 22, orgs: [3, 3], gap: 10, purse: 50000 },
    { name: 'World', size: 40, orgs: [1, 1], gap: 8, purse: 150000 }
  ];
  /*
   * How long organizations fight, all of it borrowed from real ones. rounds: seconds per round, long: the same for title and contender fights,
   * rest: seconds between rounds if not a minute, extra and scoring: see rules.js, knees: also on the ground in a cage.
   */
  const five = n => Array(n).fill(300);
  MMA.FORMATS = {
    std: { rounds: five(3), long: five(5) },
    short: { rounds: [180, 180, 180], long: [180, 180, 180, 180, 180] },
    four: { rounds: [240, 240, 240], long: [240, 240, 240, 240, 240] },                    // IFL
    two: { rounds: five(2), long: five(3), extra: 300 },                                   // The Ultimate Fighter
    whole: { rounds: five(3), long: five(5), scoring: 'whole', knees: true },              // ONE Championship
    ten: { rounds: [600, 300], long: [600, 300, 300], rest: 120, scoring: 'whole' },       // PRIDE Bushido, DREAM
    pride: { rounds: [600, 300, 300], long: [600, 300, 300], rest: 120, scoring: 'whole' }
  };
  /* Which ones an organization may pick, and how likely. Tier 6 is what everybody else is measured against. */
  MMA.FORMAT_MIX = {
    ring: [['pride', 40], ['ten', 30], ['std', 15], ['four', 15]],
    cage: [null, [['short', 70], ['two', 30]], [['std', 50], ['two', 30], ['four', 20]], [['std', 60], ['whole', 20], ['four', 20]], [['std', 65], ['whole', 35]], [['std', 65], ['whole', 35]], [['std', 1]]]
  };
  /* Where fights are held in a ring more often than elsewhere. */
  MMA.RINGS = { Japan: .6, 'South Korea': .35, Thailand: .35, Russia: .3 };
  /* {c} a city, {n} a nation, {b} a brand that nobody else has */
  MMA.ORG_NAMES = [null,
    ['{c} Cage Night', '{c} Fight Club', '{c} Brawl Series', '{c} Cage Fights', 'Battle of {c}', '{c} Fight Nights'],
    ['{b} Fight Series', '{b} Cage Series', '{c} {b} MMA', '{b} Combat Nights'],
    ['{b} {n}', '{b} Fighting League', '{b} National', '{b} Combat League'],
    ['{b} Fighting', '{b} Combat', '{b} MMA League', '{b} Fighting Alliance'],
    ['{b} International', '{b} Fighting Championship', '{b} MMA', '{b} Grand Prix'],
    ['{b} World Championship', '{b} World Fighting', '{b} World League']
  ];
  MMA.BRANDS = 'Vanguard Colossus Summit Meridian Dominion Paragon Ironclad Sovereign Obsidian Zenith Bastion Crucible Monolith Tempest Anvil Halcyon Vertex Ember Citadel Onslaught Northstar Gauntlet Rampart Sterling Warpath Keystone Cobalt Granite Harbinger Redline Stronghold Torrent Undertow Vendetta Wolfpack Blackout Catalyst Nemesis Phalanx Aftershock Goliath Hammerfall Ironwood Juggernaut Kingmaker Lionheart Overdrive Pinnacle Quarry Riptide Spartan Thunderhead Valor Whiplash Bulwark Cyclone Frontier Landmark'.split(' ');

  /*
   * How matchmakers think. rank: how much the ranking decides   gap: how much they mind a distance in the ranking   even: close fights
   * keep: the part of the ranking where two losses in a row are forgiven
   * build: protecting prospects   draw: ticket sales   action: finishers   deep: whoever wins twice gets somebody better
   */
  MMA.BOOKERS = {
    merit: { name: 'By the rankings', blurb: 'Winners fight winners, and the best record gets the title shot.', rank: 1.7, gap: 3.6, even: 1.1, build: .5, draw: .4, action: .5, keep: .55 },
    build: { name: 'Star builder', blurb: 'Protects young talent and looks for opponents they can beat.', rank: 1.2, gap: 2.4, even: .6, build: 1.6, draw: .8, action: .6, keep: .6 },
    show: { name: 'Showman', blurb: 'Sells tickets first. Finishers and big names jump the line.', rank: .75, gap: 2.2, even: .8, build: .8, draw: 1.6, action: 1.6, keep: .55 },
    deep: { name: 'Sink or swim', blurb: 'Win twice and you get somebody better, ready or not.', rank: 1.3, gap: 2.6, even: 1.4, build: .1, draw: .7, action: .8, deep: true, keep: .4 }
  };

  /* What an organization looks for when it signs people. like() in matchmaker.js says how much they want somebody. */
  MMA.TASTES = {
    talent: { name: 'Young talent', blurb: 'Signs on potential, even when the record is thin.' },
    winners: { name: 'Proven winners', blurb: 'Wants a great record and a long winning streak.' },
    names: { name: 'Big names', blurb: 'Signs whoever sells tickets.' },
    finishers: { name: 'Finishers', blurb: 'Wants knockouts and submissions, not decisions.' },
    home: { name: 'Home crowd', blurb: 'Looks for fighters from its own country first.' },
    chances: { name: 'Second chances', blurb: 'Takes veterans and fighters others have let go.' }
  };

  /* A better gym costs more every week and teaches faster. */
  MMA.GYMS = [
    { name: 'Garage gym', fee: 0, pace: .86 }, { name: 'Local gym', fee: 30, pace: .96 }, { name: 'Fight team', fee: 260, pace: 1.06 },
    { name: 'Elite camp', fee: 1600, pace: 1.16 }, { name: 'World-class camp', fee: 9000, pace: 1.26 }
  ];
  /* How hard to train: how fast it teaches, the chance of an injury each week, and what it takes out of the body each week. */
  MMA.TRAINING = { light: { name: 'Light', pace: .6, risk: .0015, wear: .006 }, normal: { name: 'Normal', pace: 1, risk: .004, wear: .022 }, hard: { name: 'Hard', pace: 1.22, risk: .011, wear: .05 } };

  MMA.AGING = {
    learn: [[21, .2], [24, .18], [27, .155], [30, .11], [34, .06], [99, .02]],            // up to this age, the share of what is left to learn in a year
    drop: [34, 2.4, 28.5, 41],                                                            // when a body starts to go: average, spread, earliest, latest
    fade: { strike: 1.05, clinch: .9, grapple: 1.1, ground: .7, sub: .5, iq: -.15, chin: 1.5, cardio: 1.5 }        // who goes first. Experience keeps growing
  };
  /* The quick fight model, fitted to 9,000 fights of the full engine. Weights per point of stat difference, and how each style wins. */
  MMA.QUICK = {
    size: .1, drain: .47,                                                                // a step of size in the class, and a full drain from the weight cut
    weight: { strike: .0371, clinch: .0269, grapple: .0123, ground: .0285, sub: .0341, iq: .0111, chin: .0165, cardio: .0353 },
    wins: { boxing: [.71, .01], kickboxing: [.64, .02], muaythai: [.53, .01], karate: [.71, .02], wrestling: [.14, .09], judo: [.07, .36], bjj: [.01, .9] },
    /* By round lengths: how fast a format uses up the chance to go the distance, next to three fives, and the round it ends in. 4,000 fights each. */
    pace: {
      '300,300,300': [1, [.42, .32, .26]], '300,300,300,300,300': [1.62, [.31, .25, .2, .14, .1]], '180,180,180': [.57, [.39, .31, .3]], '180,180,180,180,180': [.96, [.26, .21, .2, .18, .15]],
      '240,240,240': [.8, [.39, .33, .28]], '240,240,240,240,240': [1.33, [.28, .23, .19, .18, .12]], '300,300': [.73, [.52, .38, .1]], '600,300': [1, [.75, .25]], '600,300,300': [1.31, [.62, .22, .16]]
    },
    subs: [['armbar', 34], ['rear-naked choke', 31], ['arm-triangle choke', 31], ['kimura', 22], ['D’Arce choke', 14], ['guillotine choke', 10], ['americana', 9], ['triangle choke', 9]]
  };
})(globalThis.MMA = globalThis.MMA || {});
