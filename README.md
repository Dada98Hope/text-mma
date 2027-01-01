# Text MMA

A realistic, text-based MMA fight simulator with a career mode, in plain HTML, CSS and JavaScript. Set up any two fighters and watch the fight live, or start at 18 and work your way up through a world with its own history.

## Play

Download the project (Code, then Download ZIP) and open `index.html` in a browser. No install or server needed.

To play on a phone, run this in the project folder, then open `http://<your computer's IP address>:8000` on a phone on the same Wi-Fi:

    python3 -m http.server 8000

If the page comes up empty, reload it: that small server sometimes drops a file when it is asked for many at once.

Phones only let the page keep the screen awake when it is served over `https`, so on a home network raise the phone's auto-lock time for long fights.

Share, then Add to Home Screen gives it an icon and the whole screen. On an iPhone that copy keeps its own saves, apart from Safari: download your career in one and import it in the other.

The light or dark theme follows the device. The switch is at the top of every screen and in the fight menu.

On the matchup screen, tap a fighter to change their name, style and stats, or to roll a random one. Tap the rules above the Fight button to change them. The number in each octagon is the average of the fighter's eight main stats.

Keys during a fight: `Space` pauses (when no button is focused), `1`–`5` set the speed, `M` turns the sound on or off. `F` is full screen, anywhere in the game.

## Where things live

| Folder | What it holds |
| --- | --- |
| `js/data` | Techniques, positions, rules, commentary and balance numbers. Most changes happen here. |
| `js/engine` | The simulation. It never touches the page. |
| `js/ui` | The screens: matchup, fighter editor and rules (`setup.js`), fight and result (`fightview.js`), the live view from above (`arena.js`), blood on the mat (`blood.js`), the damage view (`damage.js`), the momentum bar (`momentum.js`) and shared pieces (`dom.js`). |
| `js/career` | Career mode: people and aging (`people.js`), organizations and history (`world.js`), and your own fighter (`player.js`). Its screens are in `js/ui/career.js`. |
| `css` | `style.css`, phone first, and `career.css` for career mode. Colors for both themes are at the top. |
| `icons` | The home screen icon. `manifest.webmanifest` lists it for Android. |
| `tools` | Node scripts for checking the engine. |

- **Add a transition, takedown or submission:** add an entry in `js/data/transitions.js`, `takedowns.js` or `submissions.js`. The engine picks it up by position. Moves go one realistic step at a time, and the stress test fails if one skips a step (for example, standing straight up from full guard).
- **Add a strike:** add it in `js/data/strikes.js`, then use it in a combination there or in a position's strike list in `positions.js`.
- **Standing situations:** dominant angle, hand fighting, low stance and high guard are in `MMA.LOOKS`, at the bottom of `positions.js`.
- **Release a version:** add an entry at the top of `js/data/versions.js` (the title screen and the What's new page both read it), and put the same number after every `?v=` in `index.html`, so browsers never mix old and new files. `tools/test.js` checks that they match.
- **Change balance:** edit `js/data/tuning.js`, then run `node tools/simulate.js`.
- **Stats and sub-stats:** there are 8 stats and 54 sub-stats, listed in `js/data/stats.js`. A sub-stat starts as its main stat plus a background offset from `backgrounds.js`. The fighter editor can change any of them. In code, pass `subs: { strike: { power: 88 } }` on a fighter.

## Game plans

Each fighter walks in with one offense plan and one defense plan. Each plan has four sub-plans: setup, attack, finish and pace on offense, and strikes, space, tie-ups and the mat on defense. The fighter's sub-stats, the opponent's sub-stats and the background decide them. During the fight, the fighter or the corner can change them based on what is working, damage, stamina, the score and the time left. A fighter can also ignore the corner.

- **Add or change a plan:** edit `js/data/gameplans.js`. `fit` says who it suits, `live` says when the fight calls for it, and `m` says what it changes.
- **How plans are picked and changed:** `js/engine/gameplan.js`.

## Career mode

A new career first makes a world: 35 to 55 years of fights, champions, signings and retirements. Then your fighter starts at 18 in a tier 1 organization. There are six tiers. Tiers 1 to 5 have at least three organizations each, and tier 6 is the single best one.

- **The climb:** about half of all careers reach tier 6, and about one in five wins its title. A better tier only signs you when you have proven yourself where you are and are already as good as a fair part of its roster (`PROVE` and `ABLE` in `js/career/player.js`).
- **Events:** every organization holds a show every 7 to 11 weeks and announces the card five weeks before (`js/career/events.js`), from the main event down to the undercard. You can go to any show and watch all of it or single fights with the full engine, and the result you see is the one that counts. Fights nobody watches are decided by the quick model. Your own fight is on your organization's card.
- **Signings:** organizations look at results, form, skill, age and potential, and at what they are looking for themselves (`MMA.TASTES`, `C.like`). Nobody knows the real potential: the scouts of each organization have their own estimate (`C.guess`).
- **Matchmaking:** every organization books the fights that are good for the organization (`js/career/matchmaker.js`). It looks at the ranking, form, ticket sales, prospects it wants to protect, recent rematches, and who it is saving for the title. Each has one of four styles, set in `MMA.BOOKERS`. Your offers come from the same matchmaker. Turn down too many and you lose your title or your contract. Poor results get people released: a losing streak, or too few wins in the last six fights. Champions are safe, big names and young talent get one more chance, and your fighter is judged by the same rules.
- **Other devices:** the Fighter tab downloads a career as a file and imports one. `js/career/transfer.js` checks a file before anything is replaced.
- **Opponents:** you never see another fighter's numbers. Your coach guesses them from tape and comments on every offer and fight (`C.read` and `C.coachOn` in `js/career/coach.js`, lines in `js/data/coaches.js`). How far off they are depends on the coach and on how many fights there are to watch.
- **Potential** is the overall a fighter can reach. They learn toward it, quickly when young. Your own is hidden at the start: a coach says what they think (`js/data/coaches.js`, `js/career/coach.js`), you get three rerolls, and after your first fight a range that narrows with fights and age until you are 27 (`C.known` in `js/career/people.js`).
- **Age** catches up with everybody at their own time, between 28 and 41, about 34 on average. Chin and cardio go first, and IQ keeps growing.
- **Career longevity** goes from 100 to 0 and never comes back. Damage, knockouts, hard training and years past 30 use it up. At 0 the career is over.
- **Weight:** the whole world fights in one class, picked at the start. How big everybody is for it follows from who they are, and your own body changes with what you eat (`js/career/weight.js`). Classes, size, food and weight cuts are set in `js/data/weights.js`. In the engine it is the optional `body` of a fighter; without it nothing changes.
- **Hype** comes from names, titles, streaks, personalities and bad blood. It decides which hall a show gets and how many seats are sold. The personalities, lines and halls are in `js/data/hype.js`.
- **Your fights** use the full engine. Everybody else's use a quick model fitted to 9,000 full fights (`MMA.QUICK`).
- **Injuries** from your fights and from training take weeks to heal. Fight before they have healed and you start the fight with them.
- **Names:** every country has at least 200 first and 200 last names in `js/data/names.js`.
- **Change the numbers:** tiers, pay, gyms, training and aging are all in `js/data/world.js`.

The career is saved in the browser's database (`js/ui/store.js`) after every step, and a fight is saved the moment it ends. Close the page during a fight and the same fight starts again.

## Live view

`js/engine/injuries.js` tracks where each fighter is hurt: swelling around each eye, bruises on the jaw, stomach, ribs, forearms, thighs and calves, cuts that bleed, and hurt hands, arms, legs, ribs and noses. Left and right are the fighter's own. A swollen or bloody eye makes punches from that side harder to see, a hurt hand or leg hits softer and gets used less, and smart fighters go after the damaged side. Between rounds the cutman slows the bleeding and presses the swelling down, or fails to. A closed eye or a very bad cut brings in the doctor. Bloody noses and mouths are for show: they bleed, the corner plugs them, and they never decide a fight, so they use their own dice. The knobs are under `injury` in `js/data/tuning.js`.

`js/ui/blood.js` puts on the mat what the engine says a fighter has bled. It pools, dries from bright red to brown, and smears while it is wet.

`js/ui/sound.js` makes the sounds of a fight out of noise and falling tones, so there are no audio files. The force of a strike in the engine sets how loud, low and long it sounds, and the live view plays it when the strike arrives.

The crowd has two parts. `js/engine/crowd.js` decides how excited, bored or angry people are, with its own dice, so it never changes a fight. `js/ui/crowd.js` builds the noise out of many made-up voices before the fight starts, sized to the hall. Its lines are in `js/data/crowd.js`.

`js/ui/arena.js` draws the cage or ring from above. The engine sends it short cues (`strike`, `rock`, `down`, `td`, `stuffed`, `rev`, `sub`, `free`, `tussle`, `reach`, `squeeze`, `tap`, `cut`, `finish`) through `fight.onCue`, and it plays them back in order. It only watches: the same seed gives the same fight with or without it. If the device asks for reduced motion, shaking, flashes and sparks are off.

Each fighter is a dot. A notch shows where a standing fighter faces, and a dark middle means they are on the mat. Dots grow and overlap in the clinch and on the ground, with the fighter in control (or attacking a submission) on top.

- **Change how strikes look:** `flight()` sets how each kind of strike curves, how thick it is, how long it takes and how big it hits. `land()` is what happens on impact.

## Checks

    node tools/test.js                              # stress test
    node tools/test-career.js                       # worlds and whole careers
    node tools/simulate.js 1200                     # finish rates and win rates
    node tools/simulate.js styles 300               # what each background does at equal stats
    node tools/simulate.js substats 784             # what each sub-stat is worth, 95 against 45
    node tools/simulate.js plans 300                # what each game plan is worth
    node tools/simulate.js watch judo bjj pride 5   # one fight as text (red, blue, rules, seed)
