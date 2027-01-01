/* Color commentary and corner advice. Every line reacts to something that really happened. */
(function (MMA) {
  Object.assign(MMA.Fight.prototype, {
    matchupLine() {
      const [a, b] = this.f, gap = k => a.level(k) - b.level(k), r = this.rng;
      const up = v => v > 0 ? '{0}' : '{1}', dn = v => v > 0 ? '{1}' : '{0}';
      const s = gap('strike'), g = (gap('grapple') + gap('ground')) / 2;
      if (Math.abs(s) > 9 && Math.abs(g) > 9 && Math.sign(s) !== Math.sign(g)) return `“Classic matchup. ${up(s)} wants to keep it standing, and ${up(g)} wants it on the mat. Whoever picks the location probably wins.”`;
      if (Math.abs(g) > 14) return `“${up(g)} has a big edge once they grab hold of each other. ${dn(g)} has to stay off the ${this.words.fence}.”`;
      if (Math.abs(s) > 14) return `“On the feet this belongs to ${up(s)}. ${dn(s)} has to change the terms.”`;
      const c = gap('cardio'), j = gap('chin');
      if (Math.abs(c) > 14 && this.rules.rounds.length > 1) return `“Watch the clock in this one. The longer it goes, the more it favors ${up(c)}.”`;
      if (Math.abs(j) > 14) return `“${dn(j)} has been hurt before. If ${up(j)} lands clean, we could have an early night.”`;
      if (a.bgKey === b.bgKey) return `“Two ${a.bg.name} specialists. They have both seen everything the other one does.”`;
      return r.pick(['“On paper this is as close as it gets. Small things will decide it.”', `“${a.bg.name} against ${b.bg.name}. Watch who wins the first real exchange.”`]);
    },
    maybeBooth() {
      if (this.T < this.nextBooth || this.sub || this.pending) return;
      this.nextBooth = this.T + this.rng.range(17, 34);
      const line = this.boothLine();
      if (line) this.say('booth', line[0], line[1]);
    },
    boothLine() {
      const c = [], P = MMA.POS[this.pos.id], left = this.len - this.clock;
      const add = (key, w, text, f, every = 150) => {
        const k = key + (f ? f.idx : '');
        if (this.boothSeen[k] == null || this.T - this.boothSeen[k] > every) c.push([{ k, text, f }, w]);
      };
      for (const x of this.f) {
        const o = this.f[1 - x.idx], n = this.now(x.idx), m = this.now(o.idx);
        const leg = x.bruise.thigh.left + x.bruise.calf.left > x.bruise.thigh.right + x.bruise.calf.right ? 'left' : 'right', eye = x.swell.left > x.swell.right ? 'left' : 'right';
        if (x.dmg.legs > 32) add('legs', 3, '“Look at that ' + leg + ' leg on {a}. Every kick from here on is going to hurt twice as much.”', x);
        if (x.dmg.legs > 60) add('legs2', 5, '“{a} has nothing left on that leg. No push, no shot, no movement.”', x);
        if (x.dmg.body > 32) add('body', 3, '“Those body shots add up. {a} is breathing through the mouth already.”', x);
        if (x.dmg.head > 48) add('head', 3, '“{a} has taken a lot of clean ones upstairs. You only get so many of those.”', x);
        if (x.stamina < 42) add('tired', 4, '“{a} is tired. Hands are low, and the feet have stopped moving.”', x, 200);
        if (x.stamina < 45 && o.stamina > 62) add('tank', 4, '“Huge difference in the gas tanks now. {d} is fresh, and {a} is not.”', x, 260);
        if (x.swell[eye] > 45) add('eye', 4, `“That ${eye} eye on {a} is closing. Punches from that side are going to be invisible soon.”`, x, 240);
        if (x.harm('hand')) add('hand', 4, `“{a} is not throwing the ${x.harms.find(h => h.kind === 'hand').side} hand the same way anymore. Something is wrong with it.”`, x, 300);
        if (x.harm('ribs')) add('rib', 4, '“{a} is protecting those ribs. {d} has to go right back there.”', x, 300);
        if (x.harm('arm')) add('arm', 4, `“That ${x.harms.find(h => h.kind === 'arm').part} is bothering {a}. You can see it every time they tie up.”`, x, 300);
        if (x.bled - x.drips > 70 && x.bleeding() > .3) add('blood', 3, '“There is a lot of blood on that canvas, and it is getting slippery in there.”', x, 400);
        if (x.cuts.some(k => k.sev >= 2 && k.flow > .2)) add('cut', 3, '“That cut on {a} is a problem. Blood in the eye changes everything about distance.”', x, 260);
        if (n.sigL > m.sigL * 1.8 + 8) add('volume', 3, `“{a} is up ${n.sigL} to ${m.sigL} in significant strikes this round. That is a clear gap.”`, x, 170);
        if (n.tdA >= 3 && n.tdL === 0) add('stuffed', 4, `“${MMA.numWord(n.tdA)[0].toUpperCase() + MMA.numWord(n.tdA).slice(1)} takedown attempts this round, and none of them landed. {a} is burning energy for nothing.”`, x);
        if (n.tdL >= 2) add('tds', 3, '“{d} cannot stop the takedown right now, and it is taking over the round.”', x);
        if (n.ctrl > 100) add('ctrl', 3, `“${n.ctrl < 120 ? 'Nearly two' : 'More than ' + MMA.numWord(Math.floor(n.ctrl / 60))} minutes of control for {a} this round. The judges are seeing that.”`, x, 170);
        if (x.plan.urgency > 1.3) add('need', 3, '“{a} has to know this is slipping away. It is time to take risks.”', x, 400);
        const ch = x.changes[x.changes.length - 1];
        if (ch && ch.round === this.round && !ch.slot && ch.clock != null && ch.clock - (this.len - this.clock) < 60) add('switch', 5, '“{a} has changed the approach. Now it is all about this: ' + MMA.planName(ch).toLowerCase() + '.”', x, 200);
        if (x.game.offSubs.attack === 'legs' && (x.log.legs || { ok: 0 }).ok > 4) add('planLegs', 3, '“You can see the plan. {a} wants that lead leg, and keeps going back to it.”', x, 500);
        if (x.game.offSubs.attack === 'body' && (x.log.body || { ok: 0 }).ok > 4) add('planBody', 3, '“{a} came in with a plan to go to the body, and the body shots are landing.”', x, 500);
        if (x.game.def === 'standing' && m.tdA >= 2 && m.tdL === 0) add('planStuff', 3, '“{a} trained for this. The hips are ready every time {d} shoots.”', x, 500);
        if (n.head === 0 && n.sigL > 6) add('low', 2, '“{a} is investing low and downstairs. The head shot opens up later.”', x, 400);
      }
      if (P.phase === 'ground' && !P.neutral) {
        const t = this.f[this.pos.top], u = this.f[1 - t.idx];
        if (P.v >= 9) add('dom', 4, '“This is the worst place to be in this sport. {d} has to move now.”', t, 90);
        if (P.guard && u.level('sub') > 78) add('guard', 3, '“Be careful in there. {d} finishes people from the bottom.”', t);
        if (this.pos.fence != null && P.v < 5 && this.words.fence === 'fence') add('wall', 2, '“{d} wants that fence. Back against it, hips under, and stand.”', t);
        if (P.v >= 5 && P.v < 9 && t.stamina > 50) add('ride', 2, '“Heavy hips from {a}. Every second under there costs {d} energy.”', t);
      }
      if (P.phase === 'clinch' && this.pos.fence != null) add('grind', 2, '“These clinch battles drain you. Whoever has the better head position rests, and the other one works.”', null);
      if (P.phase === 'stand') {
        if (this.now(0).sigL + this.now(1).sigL < this.clock / 14 && this.clock > 60) add('slow', 2, '“A lot of respect out there. Neither one wants to lead.”', null, 220);
        if (this.now(0).sigL + this.now(1).sigL > this.clock / 4.5 && this.clock > 60) add('pace', 3, '“This pace is wild. Somebody has to slow down.”', null, 260);
      }
      const gap = this.roundPoints(0) - this.roundPoints(1);
      if (left < 80 && Math.abs(gap) < .9) add('close', 4, '“This round is up for grabs. The last minute decides it.”', null, 200);
      if (!c.length) return null;
      const hit = this.rng.weighted(c);
      this.boothSeen[hit.k] = this.T;
      return [hit.text, hit.f];
    },
    roundVerdict() {
      const m = this.rounds[this.rounds.length - 1].margin, w = m > 0 ? '{0}' : '{1}', a = Math.abs(m);
      if (a < .8) return '“That is a coin flip of a round. I would not want to be a judge.”';
      if (a < 2.4) return `“Close, but I lean ${w}. Slightly cleaner work.”`;
      if (a < MMA.TUNE.lopsided) return `“Clear round for ${w} on my card.”`;
      return `“That was one-way traffic. You could make a case for a 10–8 for ${w}.”`;
    },
    cornerAdvice(x) {
      const o = this.f[1 - x.idx], n = this.now(x.idx), m = this.now(o.idx), c = [];
      const lead = this.scoreGuess(x.idx), last = this.round + 1 === this.rules.rounds.length;
      const add = (w, t) => c.push([t, w]);
      if (last && lead < -.8) add(8, '“You are down. You need a finish. Leave it all in there.”');
      if (last && lead > .8) add(6, '“You are ahead. Be smart, stay off the fence, no gifts.”'.replace('fence', this.words.fence));
      if (m.tdL >= 2) add(5, '“Stop backing straight up. Circle, get the underhook, and make the shot cost something.”');
      if (n.tdA >= 3 && n.tdL <= 1) add(4, '“You are shooting from too far out. Hands first, then change levels.”');
      if (x.dmg.legs > 30) add(5, '“Check the kick or step in on it. Do not stand there and take it.”');
      if (x.dmg.body > 30) add(3, '“Elbows in. Protect the body.”');
      if (x.stamina < 45) add(5, '“Deep breath. In through the nose. Hands on the belly. Good.”');
      if (o.stamina < 45) add(4, '“Look across. That is a tired fighter. Turn it up.”');
      for (const side of ['left', 'right']) {
        if (x.swell[side] > 40) add(5, `“Keep the ${side === 'left' ? 'left' : 'right'} hand glued to your face. That eye is closing.”`);
        if (o.swell[side] > 45) add(5, `“That ${side} eye is shutting. Everything comes from that side now. They cannot see it.”`);
        if (o.harm('ribs', side)) add(5, `“Those ${side} ribs are hurt. Dig there every time you get close.”`);
        if (x.harm('hand', side)) add(4, `“I know the ${side} hand hurts. Jab with it, and do your work with the other one.”`);
      }
      if (n.kd) add(6, '“You hurt your opponent. It is there again. Do not rush it.”');
      if (m.kd) add(6, '“Hands up after you punch. You got caught being lazy on the way out.”');
      if (m.ctrl > 90) add(4, '“You are accepting bottom. Frame, get to your hip, and build up.”');
      if (n.threat > .6) add(4, '“You nearly had that sub. Set it up with punches next time.”');
      if (n.sigL < m.sigL - 8) add(4, '“You are waiting too long. Touch first. Be busier.”');
      if (n.sigL > m.sigL + 8) add(3, '“The hands are working. Keep that same rhythm.”');
      add(1, '“Good. Keep doing that. ' + MMA.OFFENSE[x.game.off].cue + '”');
      add(1, '“It is working. ' + MMA.OFF_SUBS[x.game.offSubs.attack].cue + '”');
      return '{a}\'s corner: ' + this.rng.weighted(c);
    },
    conditionLine(x) {
      const p = this.cornerWork(x), leg = x.bruise.thigh.left + x.bruise.calf.left > x.bruise.thigh.right + x.bruise.calf.right ? 'left' : 'right';
      if (x.dmg.legs > 45) p.push(`there is ice on the ${leg} leg`);
      if (x.stamina < 45) p.push('the chest is heaving on the stool');
      if (x.dmg.head > 45) p.push('they are wiping the face down and asking if everything is clear');
      return p.length ? 'In {a}\'s corner, ' + p.slice(0, 2).join(' and ') + '.' : null;
    },
    finishLine(w, method) {
      const t = this.total(w.idx), o = this.total(1 - w.idx);
      if (method === 'Submission') return o.impact > t.impact * 1.4 ? '“{d} was winning the fight and lost it in seconds. That is what a submission threat does.”'.replace('{d}', `{${1 - w.idx}}`) : `“That was built one step at a time. Beautiful grappling from {${w.idx}}.”`;
      if (this.round === 1 && this.result.time < 60) return `“Do not blink! {${w.idx}} came out and ended it.”`;
      if (o.impact > t.impact * 1.3) return `“What a comeback! {${w.idx}} was losing that fight.”`;
      return this.rng.pick([`“{${w.idx}} saw the opening and did not let it go.”`, '“That is a statement. Replay that one all night.”']);
    },
    closeFightLine() {
      const s = this.scoreGuess(0);
      if (Math.abs(s) < .9) return '“I honestly do not know which way they will go.”';
      return `“I think {${s > 0 ? 0 : 1}} did enough. Now we wait on the cards.”`;
    }
  });
})(globalThis.MMA = globalThis.MMA || {});
