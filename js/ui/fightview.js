/* Fight screen: draws whatever the engine says. Holds no fight logic. */
(function (MMA) {
  const { el, $, icon } = MMA;
  const WHO = { booth: 'Booth', corner: 'Corner', ref: 'Referee', plan: 'Plan' };
  /* label, how it reads, and the number behind it for the bar */
  const STATS = [['Significant strikes', s => `${s.sigL} of ${s.sigA}`, s => s.sigL], ['Total strikes', s => `${s.totL} of ${s.totA}`, s => s.totL], ['Head', s => s.head, s => s.head], ['Body', s => s.body, s => s.body], ['Legs', s => s.legs, s => s.legs],
    ['Knockdowns', s => s.kd, s => s.kd], ['Takedowns', s => `${s.tdL} of ${s.tdA}`, s => s.tdL], ['Submission attempts', s => s.sub, s => s.sub], ['Reversals', s => s.rev, s => s.rev], ['Control time', s => MMA.fmt(s.ctrl), s => s.ctrl]];
  const SHORT = STATS.filter(([l]) => /Sig|Knock|Take|Sub|Control/.test(l));
  const EXTRA = STATS.filter(x => !SHORT.includes(x)), happened = (rows, a, b) => rows.filter(([, , n], i) => !i || n(a) || n(b));       // what nobody has done yet is not worth a line
  const RANK = { big: 3, action: 2, ref: 2, bell: 2, corner: 2, plan: 2 };             // everything else is color, and gives way
  const wide = matchMedia('(min-width: 760px), (orientation: landscape) and (max-height: 520px)');      // same as in style.css: the message and the numbers fit side by side

  class FightView {
    constructor(fight, onAction) {
      this.fight = fight; this.fresh = []; this.lastStamp = ''; this.trailKey = ''; this.cardKey = ''; this.next = this.up = null; this.onAction = onAction;
      this.feed = $('feed'); this.feed.replaceChildren(); $('latest').replaceChildren();
      $('result').hidden = true; $('position').hidden = false;
      fight.onEvent = e => { this.fresh.push(e); this.offer(e, fight.T); if (e.kind === 'bell') this.ring(e.text); };
      for (const e of fight.events) fight.onEvent(e);
      this.panels = [0, 1].map(i => this.panel(i));
      $('pips').replaceChildren(...fight.rules.rounds.map(() => el('i')));
      this.arena = new MMA.Arena($('arena'), fight);
      this.momentum = new MMA.Momentum(fight); this.bigs = 0;
      this.position = this.buildPosition();
      this.compare = MMA.versus(SHORT); this.extra = MMA.versus(EXTRA); this.hurt = [0, 1].map(i => new MMA.DamageView(fight.f[i])); this.notes = [0, 1].map(() => el('p')); this.trail = el('p', { class: 'trail' });
      $('compare').replaceChildren(el('div', { class: 'hurts' }, ...this.hurt.map(h => h.node)), this.compare.node, el('div', { class: 'conditions' }, ...this.notes), MMA.more('More numbers', this.extra.node, this.trail));
      this.planKey = []; this.asked = null; $('ask').hidden = true; $('fight').classList.remove('asking');
      this.setView($('fight').dataset.view);
      wide.onchange = () => this.setView($('fight').dataset.view);
      this.arena.onLand = () => this.sync();
      this.render();
    }
    /* Everything that shows damage follows the strikes in the live view, and changes as they land. */
    sync() {
      const F = this.fight;
      this.updatePanel(0); this.updatePanel(1); this.updateNow();
      if (this.arena.behind) return;
      this.updateMomentum(); this.compare.update(F.total(0), F.total(1)); this.extra.update(F.total(0), F.total(1));
    }
    /* The bell starts a round, the horn ends it, and the clapper warns ten seconds before that. */
    ring(text) { const name = /^Round/.test(text) ? 'bell' : /^The horn/.test(text) ? 'horn' : /clapper/.test(text) ? 'clapper' : null; if (name) MMA.Sound.play(name); }
    /* One view at a time. On wide screens the latest message is always up, so during the fight only stats and plans take turns. */
    setView(v) {
      if (wide.matches && v === 'feed' && this.fight.phase !== 'done') v = 'stats';
      $('fight').dataset.view = v;
      for (const b of $('views').children) b.setAttribute('aria-pressed', String(b.dataset.view === v));
      if (v === 'plans') this.updatePlans(true);
    }

    /* ---------- the latest message ---------- */
    /* Lines often come in pairs, like a punch and the booth's take on it a moment later. Each one stays up long
       enough to read. If several arrive meanwhile, the one that matters most is next. The rest are only in the full log. */
    offer(e, at) {
      const n = this.next, rank = RANK[e.kind] || 1;
      if (!n || rank >= n.rank || at - n.at > 4) this.next = { e, at, rank, blow: rank === 3 && this.arena ? this.arena.lastBlow : null };
    }
    updateNow() {
      const n = this.next, up = this.up, T = this.fight.T;
      if (!n || (n.blow && !n.blow.landed)) return;                                                   // a big one is not given away before it lands
      const stay = up ? (up.rank === 3 ? 2.4 : 1.7) * (1 + this.arena.speed) / 2 : 0;                 // fight seconds: at 5× they pass faster
      if (up && T - up.since < stay && !(n.rank === 3 && up.rank < 3) && this.fight.phase !== 'done') return;
      this.up = { rank: n.rank, since: T }; this.next = null;
      /* big moments are set larger, so they have to shrink sooner */
      const e = n.e, chars = e.text.length * (n.rank === 3 ? 1.25 : 1), size = chars > 118 ? ' long' : chars > 72 ? ' mid' : '';
      $('latest').replaceChildren(el('p', { class: e.kind + size }, e.clock == null ? null : el('time', {}, MMA.fmt(e.clock) + ' – '),
        WHO[e.kind] ? el('span', { class: 'who' }, WHO[e.kind]) : null, ...this.rich(e.text)));
    }

    /* "{0} lands a jab" -> text with the name in corner color */
    rich(text) {
      return text.split(/(\{[01]\})/).map(p => p === '{0}' || p === '{1}'
        ? el('b', { class: p === '{0}' ? 'red' : 'blue' }, this.fight.f[+p[1]].short) : p);
    }
    line(e) {
      const stamp = e.clock == null ? '' : MMA.fmt(e.clock), show = stamp !== this.lastStamp ? stamp : '';
      this.lastStamp = stamp;
      return el('li', { class: `ln ${e.kind}` }, el('time', {}, show),
        el('p', {}, WHO[e.kind] ? el('span', { class: 'who' }, WHO[e.kind]) : null, ...this.rich(e.text)));
    }

    /* ---------- the score bug: name, style, condition ---------- */
    panel(i) {
      const x = this.fight.f[i], rank = this.fight.ranks[i], bar = (key, label) => {
        const fill = el('i'), lag = el('i', { class: 'lag' }), val = el('span', { class: 'val' });
        return { key, fill, lag, val, node: el('div', { class: `bar ${key}` }, el('span', {}, label), el('div', { class: 'track' }, lag, fill), val) };
      };
      const bars = [bar('stamina', 'Stamina'), bar('head', 'Head'), bar('body', 'Body'), bar('legs', 'Legs')], tag = el('p', { class: 'tag' });
      $('panel' + i).replaceChildren(
        el('h2', { class: 'plate-name' }, ...['name', 'short'].map(k => el('span', { class: k === 'name' ? 'full' : 'short', style: `--wide:${MMA.wide((rank ? rank + 'n' : '') + x[k].toUpperCase())}` }, MMA.rank(rank), x[k]))),
        el('p', { class: 'bg' }, x.bg.name), tag, el('div', { class: 'bars' }, ...bars.map(b => b.node)));
      return { bars, tag };
    }
    updatePanel(i) {
      const x = this.arena.condition(i), p = this.panels[i], level = { stamina: x.stamina, head: 100 - x.dmg.head, body: 100 - x.dmg.body, legs: 100 - x.dmg.legs };
      for (const b of p.bars) {
        const v = Math.round(level[b.key]);
        b.fill.style.width = b.lag.style.width = v + '%'; b.fill.className = v < 35 ? 'low' : v < 62 ? 'mid' : '';
        b.val.textContent = v;
      }
      const lost = !this.arena.behind && this.fight.result && this.fight.phase !== 'decision' && this.fight.result.winner === 1 - i && !/Decision/.test(this.fight.result.method);
      const state = lost ? 'Finished' : x.hurt > 55 ? 'Badly hurt' : x.hurt > 22 ? 'Hurt' : x.stamina < 32 ? 'Exhausted' : x.stamina < 55 ? 'Tired' : x.dmg.head > 45 ? 'Battered' : x.stamina < 78 ? 'Working' : 'Fresh';
      p.tag.textContent = state;
      p.tag.className = 'tag' + (x.hurt > 22 || lost ? ' alarm' : '');
      this.hurt[i].x = x; this.hurt[i].update();
      this.notes[i].textContent = x.cards ? `${x.cards} yellow card${x.cards > 1 ? 's' : ''}` : '';
    }

    /* ---------- the momentum bar ---------- */
    updateMomentum() {
      const m = this.momentum, box = $('momentum');
      m.sample();
      const v = m.value, who = Math.abs(v) < .15 ? 'even' : `${Math.abs(v) > .6 ? 'strongly ' : ''}with ${this.fight.f[v > 0 ? 0 : 1].short}`, label = `Momentum: ${who}`;
      box.style.setProperty('--at', (50 + v * (m.done != null ? 54 : 44)).toFixed(1) + '%');       // a stoppage fills it, nothing else does
      if (box.getAttribute('aria-label') !== label) box.setAttribute('aria-label', label);
      if (m.bigs !== this.bigs && !this.arena.calm) box.lastElementChild.animate([{ opacity: 1 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' });
      this.bigs = m.bigs;
    }

    /* ---------- game plans ---------- */
    /* Both plans side by side, and what changed. Something just changed is marked for a while. */
    updatePlans(force) {
      if ($('fight').dataset.view !== 'plans') return;
      const F = this.fight, isNew = (x, key) => F.phase !== 'done' && x.changedAt[key] != null && F.T - x.changedAt[key] < 40;
      const rows = F.f.map(x => MMA.planRows(x.game, F.words)), keys = F.f.map((x, i) => JSON.stringify([rows[i], x.changes.length, Object.keys(x.changedAt).map(k => isNew(x, k))]));
      if (!force && keys.join() === this.planKey.join()) return;
      this.planKey = keys;
      const mark = (x, key) => (isNew(x, key) ? el('em', { class: 'new' }, 'New') : null);
      const cell = (i, p, s) => el('td', {}, s ? s.name : p.name, mark(F.f[i], s ? s.slot : p.side));
      const line = (label, p, s) => el('tr', { class: s == null ? 'main' : '' }, cell(0, rows[0][p], s == null ? null : rows[0][p].subs[s]), el('th', { scope: 'row' }, label), cell(1, rows[1][p], s == null ? null : rows[1][p].subs[s]));
      const log = F.f.flatMap((x, i) => x.changes.map(c => ({ i, c }))).sort((a, b) => b.c.at - a.c.at);
      const open = [...$('plans').querySelectorAll('details[open] > summary')].map(s => s.dataset.k), fold = (title, ...kids) => { const d = MMA.more(title, ...kids); d.open = open.includes(d.firstChild.dataset.k); return d; };
      $('plans').replaceChildren(
        el('table', { class: 'plan-table' }, el('tbody', {}, ...[0, 1].map(p => line(rows[0][p].label, p)))),
        ...[0, 1].map(p => fold(`${rows[0][p].label} in detail`, el('table', { class: 'plan-table' }, el('tbody', {}, ...rows[0][p].subs.map((s, n) => line(s.label, p, n)))))),
        log.length ? fold('Changes', el('ol', { class: 'plan-log' }, ...log.map(({ i, c }) => el('li', {}, el('span', {}, c.clock == null ? `Before round ${c.round + 1}` : `Round ${c.round}, ${MMA.fmt(c.clock)}`), ' ',
          el('b', { class: i ? 'blue' : 'red' }, F.f[i].short), `: ${F.text(MMA.planName(c))} (${c.by === 'corner' ? 'corner' : 'own idea'})`)))) : '');
    }

    /* ---------- your corner wants an answer ---------- */
    /* In a break the clock waits. A shout during a round can be taken or left, and goes away by itself. */
    updateAsk() {
      const F = this.fight, q = F.ask, box = $('ask'); if (q === this.asked) return;
      this.asked = q; box.hidden = !q; $('fight').classList.toggle('asking', !!q && q.hold); if (!q) return;
      const name = c => F.text(c.to.name), by = F.cornerName || 'Your corner', say = what => { F.answer(what); this.render(); };
      const pick = (k, title, text, fn) => el('button', { type: 'button', class: 'line-btn', 'data-k': 'ask' + k, onclick: fn }, el('span', {}, el('b', {}, title), text ? el('small', {}, text) : null), icon('next'));
      box.className = 'ask' + (q.hold ? ' hold' : '');
      if (!q.hold) {
        const c = q.first || q.own;
        box.replaceChildren(el('p', {}, el('b', {}, q.first ? `${by} yells: ` : 'You see something: '), q.first ? `“${q.talk}”` : q.talk),
          el('div', {}, el('button', { type: 'button', class: 'plain', 'data-k': 'askstay', onclick: () => say('stay') }, 'Stay with it'), el('button', { type: 'button', class: 'plain strong', 'data-k': 'askyes', onclick: () => say(q.first ? 'corner' : 'own') }, name(c))));
        return;
      }
      const now = F.text(MMA.OFFENSE[q.f.game.off].name);
      const plan = () => MMA.planner({ title: 'New plan', by, says: q.talk, game: q.f.game, counsel: F.counsel(q.f), words: F.words, use: g => say(g) });
      box.replaceChildren(el('div', { class: 'coach' }, el('q', {}, q.talk), el('p', {}, el('b', {}, by))),
        ...(q.first ? [pick('yes', name(q.first) + (q.second ? ` and ${name(q.second).replace(/^./, c => c.toLowerCase())}` : ''), 'Your corner’s idea', () => say('corner'))] : []),
        ...(q.own ? [pick('own', name(q.own), 'Your own idea', () => say('own'))] : []),
        pick('stay', 'Change nothing', now, () => say('stay')), pick('plan', 'Make a new plan', '', plan));
      box.scrollTop = 0; this.setView('feed');
    }

    /* ---------- where the fight is ---------- */
    buildPosition() {
      const o = { name: el('h2'), since: el('span', { class: 'since' }), a: el('p'), b: el('p'), roles: el('div', { class: 'roles' }), meter: el('div', { class: 'meter', hidden: true }), fill: el('i'), sub: el('p') };
      o.roles.append(o.a, o.b); o.meter.append(o.sub, el('div', { class: 'track' }, o.fill));
      $('position').replaceChildren(el('div', { class: 'call-top' }, o.name, o.since), o.roles, o.meter);
      return o;
    }
    updatePosition() {
      const F = this.fight, o = this.position, live = F.phase === 'round' || F.phase === 'over';
      o.meter.hidden = !live || !F.sub; o.roles.hidden = !!F.sub;
      if (!live) {
        o.name.textContent = F.phase === 'intro' ? 'Introductions' : F.phase === 'rest' ? 'Between rounds' : F.phase === 'done' ? 'Fight over' : 'To the judges';
        o.since.textContent = F.phase === 'rest' ? `Round ${F.round + 1} next` : '';
        o.a.textContent = F.f[0].name; o.b.textContent = F.f[1].name;
        return;
      }
      const P = MMA.POS[F.pos.id], venue = F.words.fence, stand = P.phase === 'stand';
      const look = stand && F.look && F.T < F.look.until ? MMA.LOOKS[F.look.id] : null;
      const spot = F.pos.fence == null || stand ? '' : P.phase === 'ground' ? `by the ${venue}` : `on the ${venue}`;
      const text = stand ? (look ? look.name : { outside: 'long range', kicking: 'kicking range', pocket: 'in the pocket' }[F.range]).replace(/^./, c => c.toUpperCase()) : P.name.replace(/ \(.*\)/, '');
      if (o.name.textContent !== text) o.name.textContent = text;
      o.since.textContent = [spot, F.timeout ? 'Time out' : F.pos.since >= 1 ? MMA.fmt(F.pos.since) : ''].filter(Boolean).join('  ');
      const role = i => {
        if (look) return i === F.look.by ? look.a : look.d;
        if (stand) return F.pos.fence === i ? `back to the ${venue}` : F.pos.fence === 1 - i ? 'cutting off the exits' : '';
        return F.text(i === F.pos.top ? P.tl : P.bl);
      };
      o.a.textContent = role(0); o.b.textContent = role(1);
      if (F.sub) {
        const t = Math.max(0, Math.min(100, F.sub.tight));
        o.sub.replaceChildren(el('b', { class: F.sub.a.idx ? 'blue' : 'red' }, `${F.sub.a.short} ${F.sub.s.name}`), el('span', {}, t > 75 ? 'Nearly there' : t > 45 ? 'Locked in' : 'Slipping'));
        o.fill.style.width = t + '%'; o.fill.className = F.sub.a.idx ? 'blue' : 'red';
      }
      const key = F.trail.map(x => x.id + x.by).join();
      if (key !== this.trailKey) {
        this.trailKey = key;
        const kids = F.trail.flatMap((x, n) => [n ? ' → ' : '', el('span', { class: x.id === 'stand' ? '' : x.by === 0 ? 'red' : 'blue' }, MMA.POS[x.id].name.replace(/ \(.*\)/, ''))]);
        this.trail.replaceChildren(...(kids.length ? ['How they got here: ', ...kids] : []));
      }
    }

    /* ---------- cards over the cage: tale of the tape, the round just gone, waiting for the judges ---------- */
    updateCard() {
      const F = this.fight, key = F.phase === 'intro' ? (F.T < 36 ? 'tape' : '') : F.phase === 'rest' ? 'rest' + F.round : F.phase === 'decision' ? 'judges' : '';
      if (key === this.cardKey) return;
      this.cardKey = key;
      const box = $('card'), names = () => el('div', { class: 'card-names' }, el('b', { class: 'red' }, F.f[0].short), el('b', { class: 'blue' }, F.f[1].short));
      box.hidden = !key;
      if (key === 'tape' && F.tape) {                                    // a career: only what everybody knows, and what your coach told you
        const rows = MMA.versus([['Record', 'rec'], ['Style', 'style'], ['Age', 'age'], ...(F.tape[0].wt ? [['Weight', 'night']] : [])].map(([label, k]) => [label, x => x[k], () => 0]));
        rows.update(...F.tape.map(x => (x.wt ? { ...x, night: MMA.Career.about(x.wt[1]) } : x)));
        box.replaceChildren(...(F.billing ? [el('p', { class: 'billing' }, F.billing)] : []), el('h2', {}, 'Tale of the tape'), rows.node, ...(F.word ? [el('div', { class: 'coach' }, el('q', {}, F.word.says), el('p', {}, el('b', {}, F.word.by)))] : []));
      } else if (key === 'tape') {
        const main = F.f.map(x => Object.fromEntries(MMA.STATS.map(s => [s.key, Math.round(x.level(s.key))])));
        const rows = MMA.versus(MMA.STATS.map(s => [s.label, m => m[s.key], m => m[s.key]]));
        rows.update(...main);
        box.replaceChildren(...(F.billing ? [el('p', { class: 'billing' }, F.billing)] : []), el('h2', {}, 'Tale of the tape'), el('div', { class: 'tape' }, MMA.crest(main[0], { also: main[1] }), rows.node));
      } else if (key === 'judges') box.replaceChildren(el('h2', {}, 'It goes to the judges'));
      else if (key) {
        const rows = MMA.versus(happened(SHORT, F.now(0), F.now(1)));
        rows.update(F.now(0), F.now(1));
        box.replaceChildren(el('h2', {}, `Round ${F.round}`), names(), rows.node);
      }
    }

    render() {
      const F = this.fight;
      this.arena.sample();
      if (this.fresh.length) {
        const frag = document.createDocumentFragment();
        for (const e of this.fresh) frag.append(this.line(e));
        this.fresh = [];
        this.feed.append(frag);
      }
      $('round-label').textContent = F.phase === 'rest' ? 'Rest' : F.round ? `Round ${F.round}` : 'Intro';
      while ($('pips').children.length < F.rules.rounds.length) $('pips').append(el('i'));          // a deciding round was added
      [...$('pips').children].forEach((p, n) => { p.className = n + 1 < F.round || (n + 1 === F.round && F.phase === 'rest') ? 'gone' : n + 1 === F.round ? 'now' : ''; });
      const left = F.phase === 'round' || F.phase === 'over' ? (F.phase === 'over' ? F.stopClock : F.len - F.clock) : F.phase === 'intro' ? F.rules.rounds[0] : F.phase === 'rest' ? F.rules.rounds[F.round] : 0;
      if (F.phase !== 'done') $('clock').textContent = F.phase === 'rest' ? MMA.fmt(F.restEnds - F.T) : `${Math.floor(Math.ceil(left) / 60)}:${String(Math.ceil(left) % 60).padStart(2, '0')}`;
      else $('clock').textContent = F.stopClock != null ? MMA.fmt(F.stopClock) : '0:00';
      $('clock').classList.toggle('late', F.phase === 'round' && left <= 10);
      this.sync(); this.updatePlans(); this.updateCard(); this.updateAsk(); this.updatePosition();
      if (F.phase === 'done' && !this.shown) this.showResult();
    }

    /* ---------- the result ---------- */
    showResult() {
      this.shown = true;
      const F = this.fight, r = F.result, w = r.winner == null ? null : F.f[r.winner], judged = r.method === 'Decision' || r.method === 'Draw', whole = F.rules.scoring === 'whole';
      const up = s => s.replace(/^./, c => c.toUpperCase()), known = w && (!F.tape || F.tape[w.idx].mine), main = w && (known ? Object.fromEntries(MMA.STATS.map(s => [s.key, Math.round(w.level(s.key))])) : w.bg.typical);
      const kids = [], folds = [], played = F.judges[0].cards.length;
      if (played && !whole) {
        kids.push(el('div', { class: 'table-wrap' }, el('table', { class: 'cards' },
          el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Judge'), ...F.judges[0].cards.map((_, i) => el('th', { scope: 'col' }, 'R' + (i + 1))), el('th', { scope: 'col' }, 'Total'))),
          el('tbody', {}, ...F.judges.map(j => {
            const t = [0, 1].map(i => j.cards.reduce((s, c) => s + c[i], 0)), side = (a, b) => (a > b ? 'red' : b > a ? 'blue' : '');
            return el('tr', {}, el('th', { scope: 'row' }, j.name), ...j.cards.map(c => el('td', { class: side(c[0], c[1]) }, `${c[0]}–${c[1]}`)), el('td', { class: 'sum ' + side(t[0], t[1]) }, `${t[0]}–${t[1]}`));
          })))));
      } else if (judged) kids.push(el('ul', { class: 'votes' }, ...F.judges.map(j => el('li', {}, el('span', {}, j.name), el('b', { class: j.pick ? 'blue' : 'red' }, F.f[j.pick].short)))));
      const names = () => el('div', { class: 'card-names' }, ...F.f.map((x, i) => el('div', {}, el('b', { class: ['red', 'blue'][i] }, x.short), el('small', {}, x.bg.name))));
      /* what it did to them: first after a stoppage, and below the scorecards when it went to the judges */
      const taken = MMA.versus([['head', 'Head damage'], ['body', 'Body damage'], ['legs', 'Leg damage']].map(([k, label]) => [label, x => Math.round(x.dmg[k]) + '%', x => x.dmg[k]]));
      taken.update(F.f[0], F.f[1]);
      /* One thing up front: the damage after a stoppage, the scorecards after a decision. The other one and all the numbers fold out. */
      const damage = [el('div', { class: 'hurts' }, ...F.f.map(x => new MMA.DamageView(x).node)), taken.node], a = F.total(0), b = F.total(1), rows = MMA.versus(happened(STATS, a, b));
      rows.update(a, b);
      const cards = kids.splice(0);
      if (judged) { kids.push(names(), ...cards); folds.push(MMA.more('Damage', ...damage)); } else { kids.push(names(), ...damage); if (cards.length) folds.push(MMA.more('Scorecards', ...cards)); }
      kids.push(el('div', { class: 'rows' }, ...folds, MMA.more('Fight stats', rows.node)));
      $('result').className = 'result ' + (w ? ['red', 'blue'][w.idx] : 'even');
      $('result').replaceChildren(
        el('header', { class: 'winner' }, el('div', {}, el('p', { class: 'won' }, w ? 'Winner' : 'No winner'), MMA.bigName('h2', w ? w.name : r.method === 'Draw' ? 'Draw' : 'No contest', w ? F.ranks[w.idx] : ''),
          el('p', { class: 'how' }, judged ? up(r.detail) : r.method === 'Submission' ? up(r.detail) : `${r.method}, ${r.detail}`), el('p', { class: 'when' }, judged ? `After ${F.rounds.length} round${F.rounds.length > 1 ? 's' : ''}` : `Round ${r.round}, ${MMA.fmt(r.time)}`)), w ? MMA.crest(main, { number: known }) : null),
        el('div', { class: 'report' }, ...kids),
        el('footer', { class: 'result-bar' }, el('button', { type: 'button', class: 'cta', onclick: () => this.onAction('rematch') }, F.career ? 'Continue' : 'Rematch'),
          el('button', { type: 'button', class: 'plain', onclick: () => this.showFight() }, 'Look back'), F.career ? null : el('button', { type: 'button', class: 'plain', onclick: () => this.onAction('leave') }, 'New matchup')));
      this.reveal();
    }
    reveal() { $('result').hidden = false; $('fight').inert = true; $('result').scrollTop = 0; $('result').focus({ preventScroll: true }); }
    /* Back to the cage after the fight. Now the whole play-by-play is there to read. */
    showFight() { $('result').hidden = true; $('fight').inert = false; this.setView('feed'); this.feed.scrollTop = this.feed.scrollHeight; $('to-result').focus({ preventScroll: true }); }
  }
  MMA.FightView = FightView;
})(globalThis.MMA = globalThis.MMA || {});
