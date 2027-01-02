/* Career mode: taking a career to another device as a file. Nothing is replaced here: the screens decide what to do with what comes back. */
(function (MMA) {
  const C = MMA.Career, GAME = 'text-mma';
  const plain = s => s.normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();

  /* The file for a career: its name and what is in it. */
  C.toFile = function (W) {
    const p = C.me(W);
    return { name: `${GAME}-${plain(p.n.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) || 'career'}-${p.w}-${p.l}${p.d ? '-' + p.d : ''}.json`, text: `{"game":"${GAME}","version":"${MMA.VERSIONS[0].v}","career":${C.pack(W)}}` };
  };
  /* Reads such a file. Gives { W } or { error } with a sentence for the player. */
  C.fromFile = function (text) {
    const wrong = { error: 'This is not a Text MMA career file.' }, broken = { error: 'This career file is damaged. Download it again on the other device.' };
    let file;
    try { file = JSON.parse(text); } catch (e) { return /^\s*\{"game":"text-mma"/.test(text) ? broken : wrong; }
    if (!file || typeof file !== 'object' || file.game !== GAME || !file.career || typeof file.career !== 'object') return wrong;
    if (file.career.v > 2) return { error: 'This career comes from a newer version of the game. Reload this page to update it, then try again.' };
    try {
      const raw = JSON.stringify(file.career), W = C.unpack(raw);
      if (!W || !sound(W)) return broken;
      /* live a few weeks in a copy: if something is missing it shows here, and not in the middle of a career */
      const copy = C.unpack(raw);
      if (copy.my.fight) new MMA.Fight(C.fightConfig(copy)).advance(5);
      if (!C.me(copy).ret) C.advance(copy, 5); else for (let n = 0; n < 5; n++) C.tick(copy);
      return { W };
    } catch (e) { return broken; }
  };
  const num = Number.isFinite, str = x => typeof x === 'string', list = Array.isArray;
  function sound(W) {
    const p = W.me == null ? null : W.people[W.me], my = W.my;
    if (!p || !my || !num(W.week) || !num(W.start) || !num(W.dice) || ![W.orgs, W.gone, W.free, W.fights, W.ends, W.news, W.hall, W.years].every(list) || !W.orgs.length) return false;
    if (![my.cash, my.earned, my.gym].every(num) || ![my.offers, my.deals, my.hurt].every(list) || !my.wear || !MMA.GYMS[my.gym]) return false;
    if ((my.said && !(list(my.said) && my.said.every(str))) || [...my.offers, my.fight].some(x => x && x.says != null && !str(x.says))) return false;
    if (my.trail && !list(my.trail) || [my.from, ...(my.trail || [])].some(x => x && !(num(x.week) && list(x.s) && x.s.length === 8 && x.s.every(num)))) return false;
    for (const id in W.people) { const x = W.people[id]; if (x.id !== +id || !str(x.n) || (!x.x && (!MMA.BACKGROUNDS[x.bg] || ![x.w, x.l, x.d, x.elo, x.lon, x.b].every(num) || (!x.ret && !(list(x.s) && x.s.length === 8 && x.s.every(num) && list(x.t) && x.t.length === 8))))) return false; }
    if (!W.orgs.every(o => str(o.name) && MMA.TIERS[o.tier] && list(o.m) && o.m.every(id => W.people[id] && W.people[id].org === o.id) && (o.champ == null || o.m.includes(o.champ)) && num(o.next) && list(o.past) && (!o.seen || list(o.seen.list)) && (!o.card || (num(o.card.week) && list(o.card.list) && o.card.list.every(x => W.people[x.a] && W.people[x.b]) && (!o.card.ven || (list(o.card.ven) && MMA.NATIONS[o.card.ven[1]] && str(o.card.ven[2]) && num(o.card.ven[3]) && num(o.card.luck))) && (!o.card.gate || (list(o.card.gate) && o.card.gate.every(num))))))) return false;
    if (my.fight && my.fight.sell && !(list(my.fight.sell) && my.fight.sell.every(x => list(x) && MMA.SELL[x[0]] && num(x[1]) && str(x[2]) && (x[3] == null || str(x[3])))) || (my.foes && !Object.values(my.foes).every(num)) || (my.mic && !Object.keys(my.mic).every(k => MMA.SELL[k] && num(my.mic[k]))) || (p.buzz != null && !num(p.buzz))) return false;
    if (W.cls != null && !MMA.CLASSES[W.cls]) return false;
    if (my.body && !([my.body.lean, my.body.fat, my.build].every(num) && my.body.lean > 50 && my.body.fat > 0 && MMA.EATING[my.eat] && MMA.FOOD[my.food] && W.cls != null)) return false;
    if (W.cls != null && !p.ret && !my.body) return false;
    const terms = d => d && Number.isInteger(d.n) && d.n > 0 && [d.sign, d.raise].every(num) && d.c && typeof d.c === 'object' && Object.keys(d.c).every(k => MMA.CLAUSES[k]);
    for (const o of W.orgs) for (const id of o.m) { const d = W.people[id].deal; if (d && !(terms(d) && num(d.left) && num(d.pay) && d.pay > 0)) return false; }
    if (!my.deals.every(d => terms(d) && terms(d.base) && [d.pay, d.base.pay, d.until, d.room, d.tries].every(num) && d.pay > 0 && d.base.pay > 0 && str(d.say) && W.orgs.some(o => o.id === d.org))) return false;
    if ((p.org != null) !== !!my.deal || (my.deal && !(terms(my.deal) && my.deal.org === p.org && num(my.deal.left) && num(my.deal.from)))) return false;
    if (my.off && !(W.people[my.off.foe] && C.org(W, my.off.org) && [my.off.week, my.off.miss, my.off.pay].every(num) && str(my.off.say))) return false;
    if (my.fight && my.fight.wt && my.fight.wt.ask && !num(my.fight.wt.half)) return false;
    for (const q of [my.fight && my.fight.wt, my.last && my.last.wt]) if (q && ![q.lb, q.in, q.over, q.drain, q.night, q.foe && q.foe.in, q.foe && q.foe.over, q.foe && q.foe.night].every(num)) return false;
    if (p.org != null && !C.orgOf(W, p)) return false;
    return W.fights.every(f => list(f) && W.people[f[1]] && W.people[f[2]] && C.org(W, f[6])) && [...my.offers, ...(my.fight ? [my.fight] : [])].every(x => W.people[x.foe] && num(x.week) && num(x.pay));
  }
})(globalThis.MMA = globalThis.MMA || {});
