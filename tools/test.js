/* Stress test: odd rules, extreme stats, and rules that must never break.   node tools/test.js */
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const MMA = require('./load.js'), FIGHTS = 2600, PARTS = Math.max(1, Math.min(+process.env.WORKERS || 6, require('os').cpus().length - 2));
const bgs = Object.keys(MMA.BACKGROUNDS), keys = MMA.STATS.map(s => s.key);
const problems = {}, bad = (k, x) => { (problems[k] = problems[k] || []).push(x); };
const U = MMA.RULESETS.ufc;
const rules = [...Object.values(MMA.RULESETS),
  { ...U, rounds: [30], rest: 5 }, { ...U, rounds: [60, 1200, 90], rest: 10, venue: 'ring' },
  { ...U, rounds: Array(12).fill(120), rest: 300, groundKnees: true, soccerKicks: true }, { ...U, scoring: 'whole', patience: 'long', groundElbows: false }];
const seenPos = new Set(), seenMove = new Set(), seenSub = new Set(), seenTd = new Set();
const P = MMA.Fight.prototype, tr = P.transition, td = P.takedown, sb = P.subEnds;
P.transition = function (a, d, r, t) { seenMove.add(t.name); return tr.call(this, a, d, r, t); };
P.takedown = function (a, d, t, o) { seenTd.add(t.id); return td.call(this, a, d, t, o); };
P.subEnds = function (u, v) { seenSub.add(u.s.id); return sb.call(this, u, v); };
let fights = 0;
const replayKey = x => x.events.map(e => [e.kind, e.side, e.text, e.clock == null ? '' : Math.round(e.clock * 100)].join('|'));
/* The live view, drawn on a pretend canvas: nobody leaves the cage, every number is real, nothing is missed. */
const blank = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 50 }) : k in t ? t[k] : (...a) => { if (a.some(x => typeof x === 'number' && !Number.isFinite(x))) bad('live view drawing', String(k)); }), set: (t, k, v) => { t[k] = v; return true; } });
function stage() {
  globalThis.window = { devicePixelRatio: 2 }; globalThis.document = { documentElement: { dataset: { theme: 'dark' } } }; globalThis.getComputedStyle = () => ({ getPropertyValue: () => '#123' });
  for (const file of ['blood', 'arena']) require('vm').runInThisContext(require('fs').readFileSync(require('path').join(__dirname, `../js/ui/${file}.js`), 'utf8'));
  require('vm').runInThisContext(require('fs').readFileSync(require('path').join(__dirname, '../js/ui/momentum.js'), 'utf8'));
  /* No speakers here: write down what would be heard, and check that every sound asked for exists. */
  const made = new Set([...require('fs').readFileSync(require('path').join(__dirname, '../js/ui/sound.js'), 'utf8').matchAll(/^ {4}(\w+)\(v/gm)].map(m => m[1]));
  const kinds = ['cheer', 'roar', 'gasp', 'groan', 'boo', 'clap', 'chant'], src = require('fs').readFileSync(require('path').join(__dirname, '../js/ui/crowd.js'), 'utf8');
  if (!src.includes(`KINDS: ['${kinds.join("', '")}']`)) bad('crowd sounds changed', 'update this list');
  MMA.Sound = { heard: {}, play(name, o = {}) { if (!made.has(name) || !(o.power == null || o.power >= 0 && o.power <= 1) || !(Math.abs(o.pan || 0) <= 1.01)) bad('odd sound', name + JSON.stringify(o)); this.heard[name] = (this.heard[name] || 0) + 1; }, strike(s, q) { this.hits = (this.hits || 0) + 1; },
    people: {}, crowd(what, power, by) { if (!kinds.includes(what) || !(power >= 0 && power <= 1) || (by !== 0 && by !== 1)) bad('odd crowd sound', `${what} ${power} ${by}`); this.people[what] = (this.people[what] || 0) + 1; }, bed(n) { if (n != null && !(n >= 0 && n <= 1)) bad('odd crowd sound', n); } };
}
function arena(part) {                                   // 24 fights, shared between the cores
  let smears = 0, pools = 0;
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), walk = { n: 0, one: 0, fast: 0, late: 0, quick: 0 };
  for (let i = part; i < 24; i += PARTS) {
    const cfg = { fighters: [0, 1].map(k => ({ name: 'F' + k, background: bgs[(i * (k ? 3 : 1) + k) % bgs.length], stats: MMA.BACKGROUNDS[bgs[(i * (k ? 3 : 1) + k) % bgs.length]].typical })), rules: rules[i % 5], seed: i };
    const f = new MMA.Fight(cfg), plain = new MMA.Fight(cfg), count = {};
    const v = new MMA.Arena({ getContext: () => blank, clientWidth: 360, clientHeight: 300 }, f), mo = new MMA.Momentum(f), on = f.onCue;
    f.onCue = q => { if (q.how === 'ko' && f.pos.id[0] === 'g') return on(q);                // out cold on the mat is not a knockdown
      const k = q.type + (q.type === 'strike' ? q.land : ''); count[k] = (count[k] || 0) + 1; on(q); };
    v.colors(); v.resize();
    while (f.phase !== 'done') {
      f.advance(.2); v.sample(); mo.sample();
      if (!(Math.abs(mo.value) <= 1)) bad('momentum out of range', mo.value);
      for (let n = 0; n < 3; n++) {
        const was = v.v.map(x => x.B.slice()), on = v.loose(); v.tick(.05);
        if (!on || !v.loose()) continue;
        /* on the feet, each of them moves on their own, and nobody jumps across the cage or stands inside the other one */
        const d = v.v.map((x, k) => far(x.B, was[k]) / .05); walk.n++; if (Math.abs(d[0] - d[1]) > .5) walk.one++; if (Math.max(...d) > 16) walk.fast++;
        if (far(v.v[0].B, v.v[1].B) < v.R * 1.9) bad('standing inside each other', i);
      }
      for (const x of v.v) for (const w of v.walls) if (!(x.P[0] * w[0] + x.P[1] * w[1] < v.A - v.R)) bad('outside the cage', f.pos.id);
      v.draw();
      /* tied up, the dots overlap, both still show, and the one in control is on top */
      if (v.close() && !v.over && v.tied > .97) { const n = far(v.at(v.v[0]), v.at(v.v[1])) / v.R; if (n < .9 || n > 1.5) bad('dots do not overlap well', f.pos.id + ' ' + n.toFixed(2)); if (v.order()[1] !== (f.sub ? f.sub.a.idx : v.s.top)) bad('wrong dot on top', f.pos.id); }
    }
    if (!/Decision|Draw/.test(f.result.method) && mo.value !== (f.result.winner ? -1 : 1)) bad('momentum after a stoppage', f.result.method);
    plain.skipToEnd();
    if (replayKey(plain).join() !== replayKey(f).join()) bad('live view changes the fight', i);
    /* as much blood on the mat as was lost, all of it inside, and none of it from the future */
    const B = v.blood, lost = f.f[0].bled + f.f[1].bled, drops = B.marks.filter(m => !m.w), area = drops.reduce((s, m) => s + m.r * m.r, 0);
    if (lost < .01 && B.marks.length) bad('blood from nowhere', i);
    if (lost > 15 && area < lost * .02) bad('blood is missing', `${i}: ${area.toFixed(2)} for ${lost.toFixed(0)}`);                // many drops or a few big pools
    if (B.marks.length > 1200) bad('too much blood to draw', B.marks.length);
    for (const m of B.marks) if (!B.inside(m.x, m.y, 0) || !(m.load >= 0 && m.load <= 1) || !(m.born <= B.t + .01) || !Number.isFinite(m.x + m.y + m.r + 0 || m.w)) bad('odd blood', JSON.stringify(m));
    for (const q of f.events) if (/undefined/.test(q.text)) bad('text', q.text);
    smears += B.marks.length - drops.length; pools += drops.filter(m => m.r > .4).length;
    const sum = k => f.total(0)[k] + f.total(1)[k], same = (a, b, k) => { if ((a || 0) !== b) bad('live view missed something', `${k}: ${a} of ${b}`); };
    same(count.striketrue, sum('totL'), 'strikes'); same(count.td, sum('tdL'), 'takedowns'); same(count.down, sum('kd'), 'knockdowns'); same(count.sub, sum('sub'), 'submissions'); same(count.rev, sum('rev'), 'reversals');
  }
  if (walk.n < 500 || walk.one < walk.n * .4 || walk.fast > walk.n * .01) bad('footwork', JSON.stringify(walk));
  const noise = { ...MMA.Sound.heard, strikes: MMA.Sound.hits || 0 };
  /* every step of a submission has its own sound */
  const f = new MMA.Fight({ fighters: [0, 1].map(k => ({ name: 'F' + k, background: bgs[k], stats: MMA.BACKGROUNDS[bgs[k]].typical })), rules: rules[0], seed: 1 }), v = new MMA.Arena({ getContext: () => blank, clientWidth: 360, clientHeight: 300 }, f);
  for (const [q, name] of [[{ type: 'reach' }, 'reach'], [{ type: 'sub', name: 'x', kind: 'choke' }, 'choke'], [{ type: 'sub', name: 'x', kind: 'crank' }, 'choke'], [{ type: 'sub', name: 'x', kind: 'joint' }, 'joint'], [{ type: 'squeeze', kind: 'choke', tight: 120 }, 'squeeze'],
    [{ type: 'squeeze', kind: 'joint', tight: -5 }, 'creak'], [{ type: 'free' }, 'slip'], [{ type: 'tap', how: 'snap' }, 'snap'], [{ type: 'tap', how: 'sleep' }, 'limp']]) { const was = MMA.Sound.heard[name] || 0; v.apply({ by: 0, ...q }, false); if (MMA.Sound.heard[name] !== was + 1) bad('wrong sound', JSON.stringify(q)); }
  return [smears, pools, noise];
}
/* The crowd only watches: any crowd, or the usual one, and the fight is the same. Favorites get cheered, full arenas are no quieter than small halls, and no line is left with a gap in it. */
function crowds(part) {
  const seen = {}, told = x => JSON.stringify([x.result, x.f.map(y => [y.stamina, y.dmg, y.hurt]), x.events.filter(e => e.kind !== 'crowd').map(e => [e.kind, e.side, e.text, e.clock])], (k, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v));          // the clock adds up in other steps, so not to the last decimal
  for (let i = part; i < 90; i += PARTS) {
    const cfg = { fighters: [0, 1].map(k => ({ name: 'Test F' + k, background: bgs[(i * (k ? 3 : 1) + k) % bgs.length], stats: MMA.BACKGROUNDS[bgs[(i * (k ? 3 : 1) + k) % bgs.length]].typical })), rules: rules[i % 5], seed: i * 13 + 1 }, was = {};
    const fights = [null, { hall: 'X', sold: 90, cap: 400, hype: 5, love: [.1, .9] }, { hall: 'X', sold: 3000, cap: 3000, hype: 60, love: [.9, .2] }, { hall: 'X', sold: 55000, cap: 55000, hype: 100, love: [.5, .5] }].map((crowd, n) => {
      const f = new MMA.Fight({ ...cfg, crowd }); f.onCue = q => { if (q.type === 'crowd') { seen[q.what] = (seen[q.what] || 0) + 1; if (!(q.power >= 0 && q.power <= 1)) bad('crowd power', q.power); } };
      while (f.phase !== 'done') { f.advance(n ? 3 : .5); const a = f.house.level; if (!(a >= 0 && a <= 1) || a !== f.house.level) bad('crowd level', a); }
      for (const e of f.events) if (e.kind === 'crowd' && /undefined|\{[a-z]\}|\{null|NaN/.test(e.text)) bad('crowd line with a gap', e.text);
      if (f.events.filter(e => e.kind === 'crowd').length > 10 + f.T / 60 * 1.2) bad('the crowd talks too much', `${f.events.length} lines in ${Math.round(f.T / 60)} minutes`);
      return f;
    });
    if (new Set(fights.map(told)).size > 1) bad('the crowd changes the fight', i);
  }
  return seen;
}
/* Career bodies: size and a weight cut count, heavy people hit harder, and a body that is average in every way changes nothing. */
function bodies(part) {
  const sum = [0, 0, 0, 0, 0, 0], K = [[{ drain: 1 }, {}], [{ pow: .9, gas: .92 }, { pow: .9, gas: .92 }], [{ pow: 1.14, gas: 1.12 }, { pow: 1.14, gas: 1.12 }]];
  for (let i = part; i < 420; i += PARTS) {
    const bg = bgs[i % bgs.length], make = body => ({ name: 'Test F', background: bg, stats: MMA.BACKGROUNDS[bg].typical, body }), go = (a, b) => { const f = new MMA.Fight({ fighters: [make(a), make(b)], rules: U, seed: i * 7 + 5 }); f.skipToEnd(); return f; };
    const all = K.map(([a, b], n) => { const f = go(a, b); if (!f.result || f.f.some(x => !(x.stamina >= 0 && x.stamina <= 100))) bad('a fight with bodies', i); if (/KO/.test(f.result.method)) sum[n + 1]++; if (!n && f.result.winner === 0) sum[0]++; return f; }); sum[4]++; sum[5] += all[0].f[0].level('chin') === all[0].f[1].level('chin') ? 1 : 0;
    if (i < 40 && replayKey(go(undefined, undefined)).join() !== replayKey(go({}, {})).join()) bad('an average body changes the fight', i);
  }
  return sum;
}
/* Injuries, checked at the end of every fight: real numbers, real sides, and nothing that heals or hurts for no reason. */
function injuries(f, i) {
  const pct = (x, k) => { if (!(x >= 0 && x <= 100)) bad('injury out of range', `${k} ${x}`); };
  for (const x of f.f) {
    for (const s of ['left', 'right']) { pct(x.swell[s], 'swelling'); for (const k of ['ribs', 'arm', 'thigh', 'calf']) pct(x.bruise[k][s], k); if (!(x.blind(s) >= 0 && x.blind(s) <= 1)) bad('injury out of range', 'sight'); }
    pct(x.bruise.jaw, 'jaw'); pct(x.bruise.belly, 'belly');
    for (const c of x.cuts) if (!(c.sev >= 1 && c.sev <= 3 && c.flow >= 0 && c.flow <= 1) || (c.eye && !c.side)) bad('odd cut', JSON.stringify(c));
    for (const h of x.harms) if (!(h.sev >= 1 && h.sev <= 3) || (['hand', 'arm', 'leg', 'ribs'].includes(h.kind) && !h.side)) bad('odd injury', JSON.stringify(h));
    if (new Set(x.cuts.map(c => c.where)).size < x.cuts.length) bad('same cut twice', i);
    for (const k of ['nose', 'mouth']) if (!(x.leaks[k] >= 0 && x.leaks[k] <= 1)) bad('odd bleeding', k);
    if (x.poke && !(x.poke.secs > 0 && x.poke.secs <= 90)) bad('eye poke never clears', x.poke.secs);
    if (!(x.bled >= 0) || (x.bled > 0 && !x.cuts.length && !x.harm('nose') && !x.told.nose && !x.told.mouth)) bad('bleeding without a cut', i);
  }
}
/* Every round opens with red and blue in their own corners, played through or skipped to. */
function corners() {
  for (let i = 0; i < 10; i++) for (const skip of [true, false]) {
    const f = new MMA.Fight({ fighters: [0, 1].map(k => ({ name: 'F' + k, background: bgs[(i + k) % bgs.length], stats: MMA.BACKGROUNDS[bgs[(i + k) % bgs.length]].typical })), rules: rules[i % 5], seed: i });
    const v = new MMA.Arena({ getContext: () => blank, clientWidth: 360, clientHeight: 300 }, f);
    v.colors(); v.resize();
    let round = 0;
    while (f.phase !== 'done') {
      if (skip) { f.skipPhase(); v.snap(); } else { f.advance(.1); v.sample(); v.tick(.1); }
      if (f.phase !== 'round' || f.round === round) continue;
      round = f.round;
      let [a, b] = v.v.map(x => x.P.slice());
      if (!(a[0] < -v.A * .6 && b[0] > v.A * .6 && Math.abs(a[1]) < 1.5 && Math.abs(b[1]) < 1.5)) bad('round does not start from the corners', `${skip ? 'skipped' : 'played'} round ${round}: ${a.map(n => n.toFixed(1))} / ${b.map(n => n.toFixed(1))}`);
      if (skip) { for (let n = 0; n < 15; n++) v.tick(.1); [a, b] = v.v.map(x => x.P); if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 14) bad('fighters do not walk out', round); }
    }
  }
}
/* Moves a body cannot make. The map in data/transitions.js has to respect all of these. */
function anatomy() {
  const P = MMA.POS, on = id => MMA.TRANSITIONS_FROM[id] || [];
  const flatBack = ['g_closed', 'g_high', 'g_half', 'g_side', 'g_kesa', 'g_ns', 'g_kob', 'g_threeq', 'g_mount', 'g_highmount', 'g_flat', 'g_crucifix', 'g_bodytri', 'g_back', 'g_saddle'];
  for (const t of MMA.TRANSITIONS) for (const id of t.from) {
    const to = t.to[0] === '=' ? id : t.to[0], rule = (ok, why) => { if (!ok) bad('impossible move', `${t.name}: ${id} to ${to} (${why})`); };
    if (!P[id] || !P[to]) { bad('unknown position', t.name); continue; }
    if (t.by === 'B' && flatBack.includes(id) && !(id === 'g_back' && to === 'c_pack')) rule(P[to].phase === 'ground', 'stands up from flat on the back');
    if (t.by === 'T' && id === 'g_closed') rule(to === 'g_open', 'passes a guard that is still closed');
    if (to === 'g_back' && t.to[1] === 'T') rule(['g_hook', 'g_mount', 'g_highmount', 'g_bodytri', 'g_flat', 'g_seated', 'c_pack'].includes(id), 'both hooks at once');
    if (to === 'g_mount' && t.by === 'T') rule(['g_side', 'g_kob', 'g_threeq', 'g_highmount', 'g_back'].includes(id), 'mounts past a trapped leg');
    if (to === 'g_bodytri') rule(id === 'g_back', 'body triangle without the back');
    if (id === 'c_single' && t.by === 'B') rule(!/sprawl/i.test(t.name), 'sprawls on one leg');
  }
  for (const id in P) if (id !== 'stand') for (const r of ['T', 'B']) if (!on(id).some(t => (t.by === r || t.by === '*') && !t.need)) bad('no way out', id + ' ' + r);
  for (const id in P) for (const [s] of [...P[id].st, ...P[id].sb]) if (!MMA.STRIKES[s]) bad('unknown strike', id + ' ' + s);
  for (const k in MMA.TAKEDOWNS) for (const x of [...MMA.TAKEDOWNS[k].from, ...MMA.TAKEDOWNS[k].land.map(l => l[0])]) if (!P[x]) bad('unknown position', k + ' ' + x);
  for (const k in MMA.SUBS) for (const x in MMA.SUBS[k].from) if (!P[x]) bad('unknown position', k + ' ' + x);
}
/* Combinations a body can throw: every strike leads somewhere real, nothing follows a leap or a big kick, and a combination that grows or answers stays standing. */
function flows() {
  const S = MMA.STRIKES, spent = id => S[id].big || S[id].type === 'spin';
  for (const id in MMA.FLOW) { if (!S[id] || spent(id)) bad('combination', id); for (const to in MMA.FLOW[id]) if (!S[to] || S[to].rng === 'ground' || S[to].rng === 'clinch' || !(MMA.FLOW[id][to] > 0)) bad('combination', `${id} ${to}`); }
  for (const id in S) for (const [seq] of MMA.answersTo(id)) for (const x of seq) if (!S[x]) bad('answer', `${id} ${x}`);
  const known = new Set(MMA.COMBOS.flatMap(c => c.seq.slice(1).map((x, n) => c.seq[n] + ' ' + x))), seen = {}; let long = 0, all = 0;
  const say = MMA.describeExchange; MMA.describeExchange = function (l, r, res, o) { all++; if (res.length > 2) long++; if (res.length > 5) bad('endless combination', res.length); for (let i = 1; i < res.length; i++) { const k = res[i - 1].id + ' ' + res[i].id; seen[k] = 1; if (!o.swarm && !known.has(k) && !(MMA.FLOW[res[i - 1].id] || {})[res[i].id] && !Object.values(MMA.ANSWERS).flat().some(([q]) => q.join(' ').includes(k))) bad('a combination nobody throws', k); } return say.apply(this, arguments); };
  for (let i = 0; i < 120; i++) new MMA.Fight({ fighters: [bgs[i % 7], bgs[(i * 3 + 1) % 7]].map(k => ({ name: k, background: k, stats: MMA.BACKGROUNDS[k].typical })), rules: U, seed: i }).skipToEnd();
  MMA.describeExchange = say;
  if (Object.keys(seen).length < 60 || long / all < .06 || long / all > .25) bad('combinations out of line', `${Object.keys(seen).length} ${long / all}`);
}
const seenPlan = new Set(), adopt = P.adopt;
P.adopt = function (f, c, by) { seenPlan.add(c.to.id); return adopt.call(this, f, c, by); };
/* Always one offense and one defense plan, each with a fitting sub-plan in every slot. */
function plansOk(f) {
  for (const x of f.f) {
    const g = x.game;
    if (!MMA.OFFENSE[g.off] || !MMA.DEFENSE[g.def]) { bad('plan', JSON.stringify(g)); continue; }
    for (const [slot] of MMA.SLOTS.off) { const s = MMA.OFF_SUBS[g.offSubs[slot]]; if (!s || s.slot !== slot || !s.fam.split(' ').some(k => MMA.OFFENSE[g.off].fam.split(' ').includes(k))) bad('offense sub-plan', `${g.off}: ${g.offSubs[slot]}`); }
    for (const [slot] of MMA.SLOTS.def) { const s = MMA.DEF_SUBS[g.defSubs[slot]]; if (!s || s.slot !== slot) bad('defense sub-plan', `${g.def}: ${g.defSubs[slot]}`); }
    for (const id of [g.off, g.def, ...Object.values(g.offSubs), ...Object.values(g.defSubs)]) seenPlan.add(id);
    for (const k in x.m) if (!Number.isFinite(x.m[k])) bad('plan effect', k);
  }
}
const seenStrike = new Set(), im = P.strike;
P.strike = function (a, d, s, o) { seenStrike.add(s.id); return im.call(this, a, d, s, o); };
function run(i) {                                      // each fight has its own random fighters, so cores can share the work
  const rng = new MMA.RNG(99000 + i);
  const mk = () => { const s = {}; for (const k of keys) s[k] = i % 5 === 0 ? rng.pick([1, 100]) : rng.int(1, 100); return { name: rng.pick(['Ana Cruz', 'Bo', "D'Arcy O'Neil", 'Lee {0}']), background: rng.pick(bgs), stats: s, subs: i % 3 ? undefined : Object.fromEntries(MMA.STATS.map(x => [x.key, Object.fromEntries(Object.keys(x.subs).filter(() => rng.chance(.6)).map(k => [k, rng.pick([1, 50, 100])]))])) }; };
  const R = rules[i % rules.length], cfg = { fighters: [mk(), mk()], rules: R, seed: i };
  const f = new MMA.Fight(cfg); fights++;
  plansOk(f); if (f.f.some(x => /allout|coast|survive|safe/.test(x.game.off + x.game.def))) bad('mid-fight plan chosen before the fight', i);
  let last = 0, lastRound = 0;
  f.onEvent = e => {
    if (/\{(?![01]\})|undefined|NaN|null/.test(e.text)) bad('text', e.text);
    if (/  |\.\.(?!\.)|\. ?,/.test(e.text)) bad('punctuation', e.text);
    if (e.clock != null && (e.clock < -1e-6 || e.clock > f.len + 1e-6)) bad('clock', e.clock);
  };
  while (f.phase !== 'done') {
    f.advance(1.7);
    if (f.round === lastRound && f.phase === 'round' && f.clock < last - 1e-9) bad('clock went back', i);
    last = f.clock; lastRound = f.round;
    seenPos.add(f.pos.id); plansOk(f);
    if (!MMA.POS[f.pos.id] || (f.pos.id !== 'stand' && ![0, 1].includes(f.pos.top))) bad('position', JSON.stringify(f.pos));
    for (const x of f.f) {
      for (const v of [x.stamina, x.hurt, x.dmg.head, x.dmg.body, x.dmg.legs]) if (!(v >= 0 && v <= 100)) bad('condition', v);
    }
    if (f.T > 20000) { bad('endless', i); break; }
  }
  injuries(f, i);
  f.events.forEach((e, n) => { const q = f.events[n - 1]; if (q && e.kind === 'big' && q.text === e.text) bad('same line twice in a row', e.text); });
  const r = f.result;
  if (!r) { bad('no result', i); return; }
  if (r.time > R.rounds[r.round - 1] + 1e-6) bad('time', r.time);
  f.rounds.forEach((q, n) => { if (q[0].ctrl + q[1].ctrl > R.rounds[n] + 1e-6) bad('control', n); for (const s of q) { if (s.sigL > s.sigA || s.tdL > s.tdA || s.head + s.body + s.legs !== s.sigL) bad('stats', JSON.stringify(s)); } });
  if (!R.soccerKicks && f.events.some(e => /soccer kick|stomp to the head|stomps/.test(e.text))) bad('illegal strike', i);
  if (!R.groundKnees && f.events.some(e => /knee to the head on the ground|knees to the head/.test(e.text))) bad('illegal knee', i);
  if (i % 8 === 0) {                                   // same seed, same fight, whatever the playback speed
    const g = new MMA.Fight(cfg); g.skipToEnd();
    const p = replayKey(f), q = replayKey(g), at = p.findIndex((x, n) => x !== q[n]);
    if (at >= 0 || p.length !== q.length) bad('replay differs', `${i}: ${p[at]} <> ${q[at]}`);
  }
}
if (!isMainThread) {
  for (let i = workerData; i < FIGHTS; i += PARTS) run(i);
  stage(); const blood = arena(workerData), people = crowds(workerData), sizes = bodies(workerData);
  parentPort.postMessage({ fights, blood, people, sizes, problems, seen: [seenPos, seenMove, seenTd, seenSub, seenStrike, seenPlan] });
} else {
  const heard = {}, noises = {}, sizes = [0, 0, 0, 0, 0, 0]; let left = PARTS, smears = 0, pools = 0;                                     // the cores start on the fights while this one does the rest
  for (let p = 0; p < PARTS; p++) {
    const w = new Worker(__filename, { workerData: p });
    w.on('error', e => { console.error(e); process.exit(1); });
    w.on('message', m => {
      fights += m.fights;
      for (const k in m.problems) (problems[k] = problems[k] || []).push(...m.problems[k]);
      [seenPos, seenMove, seenTd, seenSub, seenStrike, seenPlan].forEach((s, n) => m.seen[n].forEach(x => s.add(x)));
      for (const k in m.people) heard[k] = (heard[k] || 0) + m.people[k];
      m.sizes.forEach((n, i) => { sizes[i] += n; }); smears += m.blood[0]; pools += m.blood[1]; for (const k in m.blood[2]) noises[k] = (noises[k] || 0) + m.blood[2][k];
      if (--left) return;
      for (const k of ['cheer', 'roar', 'gasp', 'groan', 'boo', 'clap', 'chant']) if (!heard[k]) bad('the crowd never does this', k);
      for (const k of ['tie', 'pummel', 'release', 'slide', 'settle', 'rise', 'fall', 'stuffed', 'strikes']) if (!noises[k]) bad('never heard', k);
      if (!smears || !pools) bad('blood does not pool or smear', `${smears} smears, ${pools} pools`);
      if (sizes[0] / sizes[4] > .47 || sizes[3] < sizes[2] * 1.5 || sizes[5] !== sizes[4]) bad('bodies do not count', sizes.join());
      report();
    });
  }
  stage(); anatomy(); previews(); deciding(); bosses(); flows(); randomFighters(); corners(); bleeding(); versions();
}
/* The newest version comes first, and every one says what changed. */
function versions() {
  const num = x => x.v.split('.').reduce((n, k) => n * 1000 + +k, 0);
  MMA.VERSIONS.forEach((x, i, all) => { if (!/^\d+\.\d+\.\d+$/.test(x.v) || !x.date || !x.title || !x.parts.length || x.parts.some(([a, b]) => !a || !b.length) || (i && num(x) >= num(all[i - 1]))) bad('version list', x.v); });
  const page = require('fs').readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');
  /* the home screen icons are there, and as big as they say */
  const file = f => require('fs').readFileSync(require('path').join(__dirname, '..', f)), app = JSON.parse(file('manifest.webmanifest'));
  for (const [src, size] of [['icons/icon-180.png', '180x180'], ...app.icons.map(i => [i.src, i.sizes])]) { const b = file(src); if (`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}` !== size) bad('icon size', src); }
  if (!page.includes('href="icons/icon-180.png"') || !page.includes('href="manifest.webmanifest"')) bad('icon', 'not linked');
  for (const [all, v] of page.matchAll(/(?:src|href)="(?:js|css)\/[^"?]+(?:\?v=([^"]*))?"/g)) if (v !== MMA.VERSIONS[0].v) bad('file address without the current version', all);
}
/* Most fights draw some blood, few are a mess, and a bloody nose never changes who wins. */
function bleeding() {
  const N = 300, x = { any: 0, both: 0, cut: 0, lots: 0 };
  for (let i = 0; i < N; i++) {
    const make = gore => { const f = new MMA.Fight({ fighters: [bgs[i % 7], bgs[(i * 3 + 1) % 7]].map(k => ({ name: k, background: k, stats: MMA.BACKGROUNDS[k].typical })), rules: U, seed: i + 1 }); if (gore) f.gore = new MMA.RNG(gore); f.skipToEnd(); return f; }, f = make(), b = f.f.map(q => q.bled);
    x.any += b[0] + b[1] > 0; x.both += b[0] > 0 && b[1] > 0; x.cut += f.f.some(q => q.cuts.length); x.lots += b[0] + b[1] > 120;
    if (i % 4 === 0) { const g = make(i + 7), key = q => JSON.stringify([q.result, q.rounds, q.f.map(p => [p.stamina, p.dmg, p.cuts])]); if (key(f) !== key(g)) bad('a bloody nose changed the fight', i); }
  }
  for (const [k, lo, hi] of [['any', .6, .82], ['both', .13, .34], ['cut', .3, .52], ['lots', .05, .22]]) if (!(x[k] / N >= lo && x[k] / N <= hi)) bad('bleeding out of line', `${k} ${x[k] / N}`);
}
/* The setup screen's guess at both plans, for every pair of styles. */
function previews() {
  for (const a of bgs) for (const b of bgs) {
    const g = MMA.likelyPlans([a, b].map(k => ({ name: k, background: k, stats: MMA.BACKGROUNDS[k].typical })), U);
    for (const x of g) if (!MMA.OFFENSE[x.off] || !MMA.DEFENSE[x.def]) bad('plan preview', `${a} ${b}`);
  }
}
/* Two rounds, and a third only if the cards are even. Who asked for the fight keeps their own list of rounds. */
function deciding() {
  const R = { ...U, rounds: [120, 120], extra: 60 }, count = { two: 0, three: 0 };
  for (let i = 0; i < 160; i++) {
    const f = new MMA.Fight({ fighters: [0, 1].map(k => ({ name: 'F' + k, background: bgs[i % 7], stats: MMA.BACKGROUNDS[bgs[i % 7]].typical })), rules: R, seed: i }); f.skipToEnd();
    const q = f.result, even = f.judges.map(j => Math.sign(j.cards.slice(0, 2).reduce((s, c) => s + c[0] - c[1], 0))), ahead = [1, -1].some(s => even.filter(x => x === s).length >= 2);
    if (q.round > 3 || (f.rounds.length === 3 && (ahead || f.rules.rounds[2] !== 60)) || (q.method === 'Draw' && q.round !== 3)) bad('deciding round', i);
    count[q.round === 3 ? 'three' : 'two']++;
  }
  if (R.rounds.length !== 2 || !R.extra || count.three < 10 || count.two < 60) bad('deciding round never comes up', JSON.stringify(count));
}
/* Fights where somebody decides for one of the two: every question gets an answer, only that fighter is asked, and skipping never gets stuck. */
function bosses() {
  const r = new MMA.RNG(4), ways = ['corner', 'own', 'stay', 'auto', 'nonsense', { off: 'x' }]; let breaks = 0, shouts = 0;
  for (let i = 0; i < 160; i++) {
    const F = new MMA.Fight({ fighters: [0, 1].map(() => { const b = r.pick(bgs); return { name: 'A ' + b, background: b, stats: MMA.BACKGROUNDS[b].typical }; }), rules: r.pick(rules), seed: i, boss: i % 2 }); let g = 0;
    while (F.phase !== 'done' && g++ < 9000) {
      const q = F.ask;
      if (!q) { if (r.chance(.002)) F.skipPhase(); else if (r.chance(.0004)) F.skipToEnd(); else F.advance(5); continue; }
      if (q.hold) breaks++; else shouts++;
      if (q.f.idx !== i % 2 || q.hold !== (F.phase === 'rest') || !q.talk || /[{}]|undefined/.test(q.talk)) bad('a question', `${i} ${F.phase} ${q.talk}`);
      if (q.hold) { const T = F.T; F.advance(20); if (F.T !== T) bad('the break does not wait', i); }
      if (r.chance(.15)) { F.skipPhase(); continue; }
      let a = r.pick(ways), G = null;
      if (r.chance(.25)) { const c = F.counsel(q.f); G = q.f.game; for (let k = 0; k < 3; k++) { const all = c.advise(G), key = r.pick(Object.keys(all)); G = c.choose(G, key, r.pick(all[key]).id); } a = G; }
      F.answer(a); if (F.ask || !MMA.fixGame(q.f.game) || (G && JSON.stringify(q.f.game) !== JSON.stringify(G))) bad('an answer', `${i} ${JSON.stringify(a)}`);
    }
    if (F.phase !== 'done') bad('a fight that waits forever', i);
  }
  if (breaks < 60 || shouts < 150) bad('too few questions', `${breaks} ${shouts}`);
}
/* Random fighters: every stat in range, and sub-stats that still average out to their main stat. */
function randomFighters() {
  /* every country has at least 200 of each, no repeats, and any pair fits the name field */
  if (MMA.NAMES.length !== MMA.NATIONS.length) bad('names', 'not one list per country');
  MMA.NAMES.forEach((x, i) => {
    for (const k of ['first', 'last']) { if (new Set(x[k]).size < 200 || new Set(x[k]).size !== x[k].length) bad('names', `${MMA.NATIONS[i].name} ${k} ${x[k].length}`); for (const n of x[k]) if (!/^[A-Z][A-Za-z]+(-[a-z]+)?$/.test(n)) bad('odd name', n); }
    const long = k => Math.max(...x[k].map(n => n.length)); if (long('first') + 1 + long('last') > 24) bad('name too long', MMA.NATIONS[i].name);
  });
  const r = new MMA.RNG(1);
  for (let n = 0; n < 5000; n++) {
    const f = MMA.randomFighter(r, ['Baek']), subs = MMA.deriveSubs(f.stats, f.background);
    if (!/^\S+ \S+$/.test(f.name) || f.name.length > 24 || / Baek$/.test(f.name)) bad('random fighter name', f.name);
    for (const s of MMA.STATS) {
      const v = Object.keys(s.subs).map(k => (f.shape[s.key] ? f.stats[s.key] + f.shape[s.key][k] : subs[s.key][k]));
      if (!(f.stats[s.key] >= 35 && f.stats[s.key] <= 97) || v.some(x => !(x >= 1 && x <= 100)) || (f.shape[s.key] && Math.abs(v.reduce((a, b) => a + b, 0) - Object.values(subs[s.key]).reduce((a, b) => a + b, 0)) > .01)) bad('random fighter stats', s.key);
    }
  }
}
function report() {
  const miss = (all, seen) => all.filter(x => !seen.has(x));
  console.log(`${fights} fights. Positions never reached: ${miss(Object.keys(MMA.POS), seenPos)} | transitions never tried: ${miss(MMA.TRANSITIONS.map(t => t.name), seenMove)} | takedowns: ${miss(Object.keys(MMA.TAKEDOWNS), seenTd)} | subs never finished: ${miss(Object.keys(MMA.SUBS), seenSub)} | strikes never thrown: ${miss(Object.keys(MMA.STRIKES), seenStrike)} | plans never used: ${miss([MMA.OFFENSE, MMA.OFF_SUBS, MMA.DEFENSE, MMA.DEF_SUBS].flatMap(Object.keys), seenPlan)}`);
  for (const k in problems) console.log(`FAIL ${k} ×${problems[k].length}:`, [...new Set(problems[k])].slice(0, 6));
  console.log(Object.keys(problems).length ? 'FAILED' : 'All checks passed.');
  process.exit(Object.keys(problems).length ? 1 : 0);
}
