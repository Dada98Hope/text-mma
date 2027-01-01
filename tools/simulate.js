/*
 * Balance check, spread over several CPU cores.   node tools/simulate.js [fights]
 * What each background does, all stats equal:   node tools/simulate.js styles [fights per pairing]
 * What every sub-stat is worth, 95 against 45:   node tools/simulate.js substats [fights each]
 * Game plans at equal stats: does choosing well beat choosing at random, and what is each plan worth?
 *                                             node tools/simulate.js plans [fights each]
 * One full play-by-play:   node tools/simulate.js watch [red] [blue] [ruleset] [seed]
 */
const { Worker, isMainThread, parentPort } = require('worker_threads');
const os = require('os');
const MMA = require('./load.js');
const bgs = Object.keys(MMA.BACKGROUNDS);
const typical = bg => ({ name: bg, background: bg, stats: { ...MMA.BACKGROUNDS[bg].typical } });
const flat = (bg, v) => ({ name: bg, background: bg, stats: Object.fromEntries(MMA.STATS.map(s => [s.key, v])) });
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : '0') + '%';

/* Counts what each background chooses to do, keyed 'background|thing'. */
let tech = {};
const count = (bg, what, n = 1) => { const k = bg + '|' + what; tech[k] = (tech[k] || 0) + n; };
const P = MMA.Fight.prototype, wrap = (name, note) => { const old = P[name]; P[name] = function (...a) { note.apply(this, a); return old.apply(this, a); }; };
wrap('strike', (a, d, s) => { if (s.rng !== 'ground') { count(a.bgKey, s.type); count(a.bgKey, 'strikes'); } });
wrap('takedown', function (a, d, t) { count(a.bgKey, this.pos.id === 'stand' ? 'shots' : t.fam === 'throw' ? 'throws' : t.fam === 'trip' ? 'trips' : 'other td'); });
wrap('clinchIn', a => count(a.bgKey, 'clinch in'));
wrap('pullGuard', a => count(a.bgKey, 'pull guard'));

/* job: { group, from, to, rules, kind: 'typical' | 'flat', levels, pair } */
function runJob(job) {
  const t = { n: 0, ko: 0, sub: 0, dec: 0, draw: 0, split: 0, r1: 0, time: 0, win0: 0, win1: 0, sigL: 0, sigA: 0, tdL: 0, tdA: 0, kd: 0, subs: 0, ctrl: 0, rev: 0, lines: 0, clinchT: 0, groundT: 0, ten8: 0, cards: 0, swaps: 0, midSwaps: 0, how: {}, tech: {} };
  tech = t.tech;
  for (let i = job.from; i < job.to; i++) {
    const pair = job.pair || [bgs[i % 7], bgs[Math.floor(i / 7) % 7]];
    const fighters = pair.map((b, k) => job.kind === 'flat' ? flat(b, job.levels[k]) : typical(b));
    if (job.plan === 'random') fighters[1].plan = anyPlan(i);
    else if (job.plan) fighters[0].plan = job.plan;
    if (job.raise) { const [c, k] = job.raise.split('.'); fighters.forEach((x, n) => { x.subs = { [c]: { [k]: n ? 45 : 95 } }; }); }
    const f = new MMA.Fight({ fighters, rules: MMA.RULESETS[job.rules], seed: i * 7919 + 13 });
    const pass = f.passive;
    f.passive = dt => { const p = MMA.POS[f.pos.id].phase; if (p !== 'stand') t[p + 'T'] += dt; pass.call(f, dt); };
    f.skipToEnd();
    const r = f.result; t.n++;
    for (const x of f.f) { t.swaps += x.changes.length; t.midSwaps += x.changes.filter(c => c.clock != null).length; for (const s of ['off', 'def']) { count('plan', x.openers[s]); for (const k in x.openers[s + 'Subs']) count('plan', x.openers[s + 'Subs'][k]); } }
    if (/KO/.test(r.method)) t.ko++; else if (r.method === 'Submission') t.sub++; else if (r.method === 'Draw') t.draw++; else t.dec++;
    if (/split|majority/.test(r.detail)) t.split++;
    if (r.winner === 0) t.win0++; if (r.winner === 1) t.win1++;
    t.how[r.detail] = (t.how[r.detail] || 0) + 1;
    t.time += f.rules.rounds.slice(0, r.round - 1).reduce((s, x) => s + x, 0) + r.time;
    if (r.round === 1 && r.time < f.rules.rounds[0]) t.r1++;
    for (const k of [0, 1]) { const s = f.total(k), b = pair[k]; count(b, 'time', f.rules.rounds.slice(0, r.round - 1).reduce((x, y) => x + y, 0) + r.time); count(b, 'subs', s.sub); if (r.winner === k) { count(b, 'wins'); if (/KO/.test(r.method)) count(b, 'ko'); if (r.method === 'Submission') count(b, 'tap'); } t.sigL += s.sigL; t.sigA += s.sigA; t.tdL += s.tdL; t.tdA += s.tdA; t.kd += s.kd; t.subs += s.sub; t.ctrl += s.ctrl; t.rev += s.rev; }
    for (const j of f.judges) for (const c of j.cards) { t.cards++; if (Math.min(...c) <= 8) t.ten8++; }
    t.lines += f.events.length;
  }
  return t;
}
function merge(a, b) {
  if (!a) return b;
  for (const k in b) if (typeof b[k] === 'object') for (const h in b[k]) a[k][h] = (a[k][h] || 0) + b[k][h]; else a[k] += b[k];
  return a;
}
function report(label, t) {
  const per15 = x => (x / t.time * 900 / 2).toFixed(2);
  console.log(`${label.padEnd(20)} KO ${pct(t.ko, t.n)}  SUB ${pct(t.sub, t.n)}  DEC ${pct(t.dec + t.draw, t.n)} (split ${pct(t.split, t.dec + t.draw)}, draw ${pct(t.draw, t.n)})  R1 ${pct(t.r1, t.n)}  red ${pct(t.win0, t.n)}  avg ${(t.time / t.n / 60).toFixed(1)}m`);
  console.log(`${''.padEnd(20)} per 15m: sig ${per15(t.sigL)}/${per15(t.sigA)} (${pct(t.sigL, t.sigA)})  td ${per15(t.tdL)}/${per15(t.tdA)} (${pct(t.tdL, t.tdA)})  kd ${per15(t.kd)}  sub ${per15(t.subs)}  rev ${per15(t.rev)}  clinch ${pct(t.clinchT, t.time)}  ground ${pct(t.groundT, t.time)}  10-8 ${pct(t.ten8, t.cards)}  plan changes ${(t.swaps / t.n / 2).toFixed(1)} each (${(t.midSwaps / t.n / 2).toFixed(1)} mid-round)  lines/min ${(t.lines / t.time * 60).toFixed(1)}`);
}
function watch([red = 'boxing', blue = 'wrestling', rules = 'ufc', seed]) {
  const f = new MMA.Fight({ fighters: [typical(red), typical(blue)], rules: MMA.RULESETS[rules], seed: seed != null ? +seed : undefined });
  f.onEvent = e => console.log((e.clock == null ? '     ' : MMA.fmt(e.clock).padStart(5)) + ` [${e.kind}] ` + e.text.replace(/\{([01])\}/g, (m, i) => f.f[i].short));
  f.skipToEnd();
  console.log(f.result, f.total(0), f.total(1));
}
const pairs = (count, x) => bgs.flatMap((a, i) => bgs.slice(i + 1).map((b, j) => [`${i}-${i + 1 + j}`, count, { rules: 'ufc', pair: [a, b], ...x }]));
function balance(n) {
  const groups = [
    ['Typical, UFC', n, { rules: 'ufc', kind: 'typical' }], ['Typical, title', n / 2, { rules: 'ufcTitle', kind: 'typical' }],
    ['Typical, PRIDE', n / 2, { rules: 'pride', kind: 'typical' }], ['All 50', n / 2, { rules: 'ufc', kind: 'flat', levels: [50, 50] }],
    ['All 75', n / 2, { rules: 'ufc', kind: 'flat', levels: [75, 75] }], ['All 90', n / 2, { rules: 'ufc', kind: 'flat', levels: [90, 90] }],
    ['80 vs 70', n / 2, { rules: 'ufc', kind: 'flat', levels: [80, 70] }], ['85 vs 55', n / 2, { rules: 'ufc', kind: 'flat', levels: [85, 55] }]
  ];
  launch([...groups, ...pairs(Math.max(200, n / 4), { kind: 'typical' })], print);
}
function launch(groups, done) {
  const jobs = [], out = {}, size = 60;
  for (const [group, count, x] of groups) for (let at = 0; at < count; at += size) jobs.push({ group, from: at, to: Math.min(count, at + size), ...x });
  const workers = Math.max(1, Math.min(+process.env.WORKERS || 8, os.cpus().length - 2));
  let left = jobs.length;
  for (let w = 0; w < workers; w++) {
    const k = new Worker(__filename);
    const feed = () => { const j = jobs.shift(); if (j) k.postMessage(j); else k.terminate(); };
    k.on('message', ([g, t]) => { out[g] = merge(out[g], t); if (--left === 0) done(out); feed(); });
    k.on('error', e => { console.error(e); process.exit(1); });
    feed();
  }
}
function print(out) {
  for (const g in out) if (!/^\d-\d$/.test(g)) report(g, out[g]);
  console.log('\nFinishes, typical UFC:', Object.entries(out['Typical, UFC'].how).sort((a, b) => b[1] - a[1]).slice(0, 34).map(([k, v]) => `${k} ${v}`).join(', '));
  matrix(out, 'typical stats');
}
function matrix(out, label) {
  console.log(`\nWin % by background, ${label} (row beats column, draws excluded):\n` + ''.padEnd(12) + bgs.map(b => b.slice(0, 6).padStart(8)).join('') + '     avg');
  bgs.forEach((a, i) => {
    const row = bgs.map((b, j) => { if (i === j) return null; const t = out[i < j ? `${i}-${j}` : `${j}-${i}`]; return 100 * (i < j ? t.win0 : t.win1) / (t.win0 + t.win1); });
    const v = row.filter(x => x != null);
    console.log(a.padEnd(12) + row.map(x => (x == null ? '-' : String(Math.round(x))).padStart(8)).join('') + String(Math.round(v.reduce((s, x) => s + x, 0) / v.length)).padStart(8));
  });
}
/* Red has one sub-stat at 95, blue has it at 45, everything else is 75. 50% would mean it does nothing. */
function worth(out) {
  console.log('Win rate with one sub-stat at 95 against 45, everything else equal:\n');
  for (const s of MMA.STATS) console.log(s.label.padEnd(9) + Object.entries(s.subs).map(([k, label]) => { const t = out[`${s.key}.${k}`]; return `${label} ${(100 * t.win0 / (t.win0 + t.win1)).toFixed(0)}`; }).join(' | '));
}
const everySub = n => MMA.STATS.flatMap(s => Object.keys(s.subs).map(k => [`${s.key}.${k}`, n, { rules: 'ufc', kind: 'flat', levels: [75, 75], raise: `${s.key}.${k}` }]));
/* A plan picked blind, for comparison. Same shape the engine uses, always legal. */
function anyPlan(seed) {
  const r = new MMA.RNG(seed * 31 + 5), off = r.pick(Object.values(MMA.OFFENSE).filter(p => !p.only)), g = { off: off.id, def: r.pick(Object.values(MMA.DEFENSE).filter(p => !p.only)).id };
  for (const [s] of MMA.SLOTS.off) g[s] = r.pick(Object.values(MMA.OFF_SUBS).filter(p => p.slot === s && p.fam.split(' ').some(f => off.fam.split(' ').includes(f)))).id;
  for (const [s] of MMA.SLOTS.def) g[s] = r.pick(Object.values(MMA.DEF_SUBS).filter(p => p.slot === s)).id;
  return g;
}
const planJobs = n => [['chosen', n * 4, { rules: 'ufc', kind: 'typical', plan: 'random' }],
  ...[MMA.OFFENSE, MMA.OFF_SUBS, MMA.DEFENSE, MMA.DEF_SUBS].flatMap((list, i) => Object.keys(list).filter(id => !list[id].only)
    .map(id => { const p = list[id], plan = i % 2 ? { [p.slot]: id } : { [i ? 'def' : 'off']: id }; if (i === 1 && p.slot !== 'pace') plan.off = Object.keys(MMA.OFFENSE).find(o => MMA.OFFENSE[o].fam.split(' ').includes(p.fam.split(' ')[0])); return [id, n, { rules: 'ufc', kind: 'flat', levels: [75, 75], plan }]; }))];
function plans(out) {
  const w = t => (100 * t.win0 / (t.win0 + t.win1)).toFixed(0);
  console.log(`Plans picked by the fighter and camp beat random plans ${w(out.chosen)}% of the time.`);
  const all = Object.keys(out.chosen.tech).filter(k => k.startsWith('plan|')).reduce((s, k) => { s[k.slice(5)] = out.chosen.tech[k]; return s; }, {});
  for (const [name, list] of [['Offense', MMA.OFFENSE], ['Offense sub-plans', MMA.OFF_SUBS], ['Defense', MMA.DEFENSE], ['Defense sub-plans', MMA.DEF_SUBS]]) console.log(`\n${name}, win % when forced on a random background:\n` + Object.keys(list).filter(id => out[id]).map(id => `${id} ${w(out[id])}`).join(' | '));
}
function styles(out) {
  const t = Object.values(out).reduce((a, b) => { for (const k in b.tech) a[k] = (a[k] || 0) + b.tech[k]; return a; }, {});
  const cols = [...['punch', 'kick', 'knee', 'elbow', 'spin'].map(k => [k, 'strikes', 100, '%']), ...['shots', 'clinch in', 'throws', 'trips', 'other td', 'pull guard', 'subs'].map(k => [k, 'time', 900, '']), ['ko', 'wins', 100, '%'], ['tap', 'wins', 100, '%']];
  console.log('All stats 75. Strikes as a share of those thrown standing, grappling per 15 minutes, finishes as a share of wins.\n' + ''.padEnd(12) + cols.map(c => c[0].padStart(11)).join(''));
  for (const b of bgs) console.log(b.padEnd(12) + cols.map(([k, per, x, u]) => { const v = x * (t[`${b}|${k}`] || 0) / t[`${b}|${per}`]; return (v.toFixed(u ? 0 : 1) + u).padStart(11); }).join(''));
  matrix(out, 'all stats 75');
}
if (!isMainThread) parentPort.on('message', j => parentPort.postMessage([j.group, runJob(j)]));
else { const arg = process.argv.slice(2); if (arg[0] === 'watch') watch(arg.slice(1)); else if (arg[0] === 'styles') launch(pairs(+arg[1] || 300, { kind: 'flat', levels: [75, 75] }), styles); else if (arg[0] === 'plans') launch(planJobs(+arg[1] || 420), plans); else if (arg[0] === 'substats') launch(everySub(+arg[1] || 784), worth); else balance(+arg[0] || 1200); }
