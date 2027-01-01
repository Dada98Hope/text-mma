/* The damage view: a face and a body for each fighter that show where they are hurt. They face you, so their left is on your right. */
(function (MMA) {
  const { el, svg } = MMA, SIDES = ['right', 'left'];                             // left to right on the screen
  const flip = p => p.map(([x, y]) => [96 - x, y]), pts = p => p.map(q => q.join()).join(' ');
  const PART = { arm: [[18, 6], [28, 5], [23, 34], [16, 57], [8, 55], [13, 32]], ribs: [[27, 24], [40, 24], [40, 54], [31, 54]], thigh: [[29, 70], [47, 70], [45, 103], [33, 103]], calf: [[33, 106], [45, 106], [43, 142], [36, 142]] };
  const level = v => (v > 72 ? 4 : v > 50 ? 3 : v > 30 ? 2 : v > 12 ? 1 : 0);
  const HURT = { hand: ['', 'hand is hurt', 'hand is badly hurt', 'hand is broken'], arm: ['', 'is hurt', 'is badly hurt', 'is wrecked'], leg: ['', 'is hurt', 'is badly hurt', 'is wrecked'], ribs: ['', 'ribs are hurt', 'ribs are badly hurt', 'ribs are broken'], nose: ['', 'Broken nose', 'Badly broken nose', 'Shattered nose'] };

  /* Everything wrong with a fighter in words, worst first. */
  MMA.ailments = function (x) {
    const out = [], add = (w, t) => out.push([w, t.replace(/^./, c => c.toUpperCase())]);
    for (const c of x.cuts) add(c.sev * 24 + c.flow * 20, `${['', 'small cut', 'cut', 'deep cut'][c.sev]} ${c.where}${c.flow > .15 ? ', bleeding' : ''}`);
    if (x.told.nose && !x.harm('nose')) add(22 + x.leaks.nose * 20, `bloody nose${x.leaks.nose > .12 ? ', bleeding' : ''}`);
    if (x.told.mouth && !x.cuts.some(c => c.spot === 'lip')) add(20 + x.leaks.mouth * 18, `bloody mouth${x.leaks.mouth > .12 ? ', bleeding' : ''}`);
    if (x.poke) add(70, `poked in the ${x.poke.side} eye`);
    for (const h of x.harms) add(40 + h.sev * 18, h.kind === 'nose' ? HURT.nose[h.sev] : `${h.side} ${h.kind === 'arm' || h.kind === 'leg' ? h.part + ' ' : ''}${HURT[h.kind][h.sev]}`);
    for (const s of SIDES) {
      const n = x.swell[s];
      if (n > 80) add(99, `${s} eye is closed`); else if (n > 30) add(n, `${s} eye is ${n > 56 ? 'badly swollen' : 'swelling'}`);
      for (const [k, name] of [['ribs', 'ribs'], ['thigh', 'thigh'], ['calf', 'calf'], ['arm', 'forearm']]) { const b = x.bruise[k][s]; if (b > 30 && !(k === 'ribs' && x.harm('ribs', s))) add(b * .8, `${s} ${name} ${b > 62 ? 'badly bruised' : 'bruised'}`); }
    }
    if (x.bruise.belly > 45) add(x.bruise.belly * .6, 'bruised stomach');
    return out.sort((a, b) => b[0] - a[0]).map(a => a[1]);
  };

  class DamageView {
    constructor(x) {
      this.x = x; this.key = '';
      this.list = el('ul'); this.parts = {}; this.eyes = {};
      const face = svg('g', { transform: 'translate(-6 18) scale(1.26)' }), body = svg('g', { transform: 'translate(92 2)' });
      const shape = (home, key, tag, props) => { const n = svg(tag, props); home.append(n); if (key) this.parts[key] = n; return n; };
      /* face */
      shape(face, null, 'path', { d: 'M8 40C8 14 20 4 36 4s28 10 28 36c0 22-10 44-28 44S8 62 8 40z', class: 'l0' });
      shape(face, 'jaw', 'path', { d: 'M11.5 55C14.5 67 21 77 29 82L30 73C24 69 20 62 18.5 54zM60.5 55C57.5 67 51 77 43 82L42 73C48 69 52 62 53.5 54z', class: 'l0' });
      SIDES.forEach((s, i) => {
        const cx = i ? 49 : 23;
        shape(face, 'lump' + s, 'ellipse', { cx, cy: 38, rx: 11, ry: 9 });
        const lid = shape(face, null, 'ellipse', { cx, cy: 38, rx: 6.500, ry: 4, class: 'white' }), pupil = shape(face, null, 'circle', { cx, cy: 38, r: 2.2, class: 'pupil' });
        this.eyes[s] = { lid, pupil };
      });
      shape(face, null, 'path', { d: 'M15 27l14 3M57 27l-14 3', class: 'line' });
      shape(face, 'nose', 'path', { d: 'M36 36l5 17h-10z' });
      shape(face, null, 'path', { d: 'M28 65h16', class: 'line' });
      this.cuts = svg('g', {}); face.append(this.cuts);
      /* body */
      shape(body, null, 'polygon', { points: '30,4 66,4 70,22 26,22', class: 'l0' }); shape(body, null, 'polygon', { points: '31,56 40,56 40,60 56,60 56,56 65,56 67,68 29,68', class: 'l0' });
      shape(body, 'belly', 'polygon', { points: '42,24 54,24 54,58 42,58' });
      SIDES.forEach((s, i) => {
        for (const k in PART) shape(body, k + s, 'polygon', { points: pts(i ? flip(PART[k]) : PART[k]) });
        shape(body, 'hand' + s, 'circle', { cx: i ? 85 : 11, cy: 63.500, r: 6 });
      });
      this.art = svg('svg', { viewBox: '0 0 190 148', class: 'hurt-map', role: 'img' }, face, body);
      this.node = el('div', { class: 'hurt' }, this.art, this.list);
      this.update();
    }
    update() {
      const x = this.x, B = x.bruise, now = {}, eyes = {};
      const sore = (v, sev) => (sev ? Math.max(3, level(v)) + ' sore' : level(v));
      now.jaw = level(B.jaw); now.belly = level(B.belly); now.nose = sore(0, x.harm('nose'));
      for (const s of SIDES) {
        now['lump' + s] = level(x.swell[s] * 1.05); now['ribs' + s] = sore(B.ribs[s], x.harm('ribs', s)); now['arm' + s] = sore(B.arm[s], x.harm('arm', s)); now['hand' + s] = sore(0, x.harm('hand', s));
        const shin = x.harms.find(h => h.kind === 'leg' && h.side === s), low = shin && /shin|ankle/.test(shin.part);
        now['thigh' + s] = sore(B.thigh[s], shin && !low); now['calf' + s] = sore(B.calf[s], low);
        eyes[s] = Math.round((1 - Math.min(1, Math.max(0, (x.swell[s] - 15) / 65))) * 8) / 8;
      }
      const cuts = x.cuts.map(c => [c.spot, c.side, c.sev, c.flow > .15 ? (c.flow > .5 ? 2 : 1) : 0]), words = MMA.ailments(x), runs = ['nose', 'mouth'].map(k => (x.leaks[k] > .5 ? 3 : x.leaks[k] > .12 ? 2 : x.told[k] ? 1 : 0)), key = JSON.stringify([now, eyes, cuts, runs, words]);
      if (key === this.key) return;
      this.key = key;
      for (const k in now) this.parts[k].setAttribute('class', 'l' + now[k]);
      for (const s of SIDES) { this.eyes[s].lid.setAttribute('ry', Math.max(.5, 4 * eyes[s])); this.eyes[s].pupil.setAttribute('r', eyes[s] < .2 ? 0 : Math.min(2.2, 4 * eyes[s])); }
      this.cuts.replaceChildren(...cuts.flatMap(([spot, side, sev, flow]) => {
        const left = side === 'left', [cx, cy, slope] = { eye: [left ? 50 : 22, 26, left ? 2 : -2], cheek: [left ? 54 : 18, 53, left ? -3 : 3], forehead: [38, 15, 1.500], nose: [36, 41, 0], lip: [39, 63, 2] }[spot], w = 3 + sev * 1.700;
        const out = [svg('path', { d: `M${cx - w} ${cy - slope}L${cx + w} ${cy + slope}`, class: 'cut', 'stroke-width': 1.2 + sev * .7 })];
        if (flow) out.push(svg('path', { d: `M${cx + 1} ${cy}v${6 + 8 * flow}`, class: 'cut', 'stroke-width': .8 + flow * .6 }));
        return out;
      }), ...runs.flatMap((n, k) => (n ? [svg('path', { d: k ? `M43 65.5v${2 + 4 * n}` : `M33.5 53.5v${2 + 3 * n}${n > 1 ? `M38.5 53.5v${1 + 2 * n}` : ''}`, class: 'cut', 'stroke-width': 1 + n * .35 })] : [])));
      const more = words.length - 5;
      this.list.replaceChildren(...(words.length ? words.slice(0, more > 1 ? 4 : 5) : ['No visible damage']).map(t => el('li', { class: words.length ? '' : 'none' }, t)), ...(more > 1 ? [el('li', { class: 'none' }, `And ${words.length - 4} more`)] : []));
      this.art.setAttribute('aria-label', `${x.short}: ${words.length ? words.join(', ') : 'no visible damage'}`);
    }
  }
  MMA.DamageView = DamageView;
})(globalThis.MMA = globalThis.MMA || {});
