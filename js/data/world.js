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
   * purse: base pay, paid again for a win   title: rounds in a title or contender fight   round: seconds per round
   */
  MMA.TIERS = [null,
    { name: 'Local', size: 24, orgs: [4, 5], gap: 10, purse: 500, title: 5, round: 180 },
    { name: 'Regional', size: 24, orgs: [4, 4], gap: 10, purse: 1500, title: 5, round: 300 },
    { name: 'National', size: 22, orgs: [3, 4], gap: 10, purse: 5000, title: 5, round: 300 },
    { name: 'Continental', size: 22, orgs: [3, 4], gap: 10, purse: 16000, title: 5, round: 300 },
    { name: 'International', size: 22, orgs: [3, 3], gap: 10, purse: 50000, title: 5, round: 300 },
    { name: 'World', size: 40, orgs: [1, 1], gap: 8, purse: 150000, title: 5, round: 300 }
  ];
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
    weight: { strike: .0372, clinch: .022, grapple: .0136, ground: .0291, sub: .037, iq: .018, chin: .0114, cardio: .0315 },
    wins: { boxing: [.77, .01], kickboxing: [.67, .02], muaythai: [.58, .01], karate: [.72, .01], wrestling: [.2, .08], judo: [.07, .36], bjj: [.01, .93] },
    subs: [['arm-triangle choke', 31], ['armbar', 31], ['rear-naked choke', 29], ['kimura', 24], ['D’Arce choke', 15], ['guillotine choke', 11], ['americana', 9], ['triangle choke', 9]]
  };
})(globalThis.MMA = globalThis.MMA || {});
