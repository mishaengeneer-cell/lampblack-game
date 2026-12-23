// Lampblack: rules and opponent. No drawing or sound in here.
const Rules = (() => {
  const TOOLS = {
    shell: { name: 'Listening shell', does: 'Hear whether the next capsule is charged. Only you know.' },
    line: { name: 'Sounding line', does: 'Learn what the last capsule in the jar is.' },
    valve: { name: 'Purge valve', does: 'Drop the next capsule out of the jar, in plain sight.' },
    tide: { name: 'Undertow', does: 'Swap the next capsule with the last one.' },
    salt: { name: 'Pinch of salt', does: 'Turn a charged capsule hollow, or a hollow one charged.' },
    key: { name: 'Winding key', does: 'The next discharge puts out 2 lamps. Wasted on a hollow.' },
    knot: { name: 'Kelp knot', does: 'Your opponent misses their next turn.' },
    boots: { name: 'Rubber boots', does: 'The next charge that hits you goes to ground.' },
    wick: { name: 'Fresh wick', does: 'Relight one of your lamps.' },
    hook: { name: 'Gaff hook', does: 'Take one of your opponent\'s tools and use it at once.' },
  };
  const DIVES = [
    { name: 'The shallows', depth: 40, lamps: 3, tools: 0, min: 3, max: 5, note: 'Three lamps each and no tools. Learn the jar.' },
    { name: 'The twilight', depth: 600, lamps: 4, tools: 2, min: 3, max: 7, note: 'Four lamps each. Two tools arrive with every load.' },
    { name: 'The trench', depth: 3800, lamps: 5, tools: 3, min: 4, max: 8, crush: true, note: 'Five lamps, three tools a load. Each time the jar is refilled, the pressure breaks a lamp socket on both sides.' },
  ];
  const SLOTS = 6, DRAW_COST = 2;
  const rnd = n => Math.floor(Math.random() * n);
  const pick = a => a[rnd(a.length)];
  const other = w => (w === 'me' ? 'foe' : 'me');

  function deep(n) {
    return { name: 'The long dive', depth: 4000 + n * 350, lamps: 2 + rnd(4), tools: 1 + rnd(4), min: 2, max: 8, note: 'Lamps, tools and capsules are all left to chance.' };
  }
  const side = (d, pearls) => ({ lamps: d.lamps, max: d.lamps, tools: [], pearls: pearls || 0, tied: false, loose: false, boots: false });
  function start(dive, pearls) {
    return { dive, me: side(dive, pearls), foe: side(dive, 0), tube: [], hot: 0, cold: 0, turn: 'me', wound: false, loads: 0 };
  }

  function load(s) {
    const d = s.dive, out = { crushed: false, dealt: { me: [], foe: [] } };
    if (d.crush && s.loads > 0 && s.me.max > 2) {
      out.crushed = true;
      for (const w of ['me', 'foe']) { s[w].max--; s[w].lamps = Math.min(s[w].lamps, s[w].max); }
    }
    s.loads++;
    const n = d.min + rnd(d.max - d.min + 1);
    const hot = Math.max(1, Math.min(n - 1, Math.round(n / 2 + (Math.random() - .5) * 2)));
    const t = Array.from({ length: n }, (_, i) => ({ hot: i < hot, flip: false, me: false, foe: false }));
    for (let i = n - 1; i > 0; i--) { const j = rnd(i + 1); [t[i], t[j]] = [t[j], t[i]]; }
    s.tube = t; s.hot = hot; s.cold = n - hot; s.wound = false;
    for (const w of ['me', 'foe']) for (let i = 0; i < d.tools && s[w].tools.length < SLOTS; i++) {
      const k = pick(Object.keys(TOOLS)); s[w].tools.push(k); out.dealt[w].push(k);
    }
    for (const w of ['me', 'foe']) s[w].tied = s[w].loose = false;
    s.turn = s.foe.lamps < s.me.lamps ? 'foe' : 'me';
    return out;
  }

  // Chance that capsule c is charged, from everything `who` could work out.
  function odds(s, who, c = s.tube[0]) {
    if (!c) return 0;
    if (c[who]) return c.hot ? 1 : 0;
    let hot = s.hot, n = s.tube.length;
    for (const x of s.tube) if (x[who]) { n--; if (x.hot !== x.flip) hot--; }
    const p = hot / n;
    return c.flip ? 1 - p : p;
  }
  function take(s) {
    const c = s.tube.shift();
    if (c.hot !== c.flip) s.hot--; else s.cold--;
    return c;
  }
  function pass(s) {
    const a = s[s.turn], b = s[other(s.turn)];
    a.loose = false;
    if (b.tied) { b.tied = false; b.loose = true; return true; }
    s.turn = other(s.turn);
    return false;
  }

  function fire(s, target) {
    const who = s.turn, c = take(s), t = s[target], r = { who, target, hot: c.hot, lost: 0, ground: false, pearl: false, again: false, skipped: false };
    if (c.hot) {
      if (t.boots) { t.boots = false; r.ground = true; }
      else { r.lost = Math.min(t.lamps, s.wound ? 2 : 1); t.lamps -= r.lost; }
    } else if (target === who) { r.again = true; r.pearl = true; s[who].pearls++; }
    s.wound = false;
    if (!r.again && t.lamps > 0) r.skipped = pass(s);
    return r;
  }

  function usable(s, who, k) {
    const a = s[who], b = s[other(who)];
    if (k === 'wick') return a.lamps < a.max;
    if (k === 'knot') return !b.tied && !b.loose;
    if (k === 'boots') return !a.boots;
    if (k === 'key') return !s.wound;
    if (k === 'tide' || k === 'line') return s.tube.length > 1;
    if (k === 'hook') return b.tools.some(x => x !== 'hook' && usable(s, who, x));
    return true;
  }
  const loot = (s, who) => s[other(who)].tools.filter(x => x !== 'hook' && usable(s, who, x));

  // `from` is set when the tool was hooked off the other side.
  function use(s, who, k, from) {
    const owner = s[from || who], a = s[who], b = s[other(who)], r = { who, tool: k };
    owner.tools.splice(owner.tools.indexOf(k), 1);
    const c = s.tube[0], z = s.tube[s.tube.length - 1];
    if (k === 'shell') { c[who] = true; r.hot = c.hot; }
    if (k === 'line') { z[who] = true; r.hot = z.hot; }
    if (k === 'valve') r.hot = take(s).hot;
    if (k === 'tide') { s.tube[0] = z; s.tube[s.tube.length - 1] = c; }
    if (k === 'salt') { c.hot = !c.hot; c.flip = !c.flip; }
    if (k === 'key') s.wound = true;
    if (k === 'knot') b.tied = true;
    if (k === 'boots') a.boots = true;
    if (k === 'wick') a.lamps++;
    return r;
  }
  function draw(s, who) {
    const a = s[who];
    if (!canDraw(s, who)) return null;
    a.pearls -= DRAW_COST;
    const k = pick(Object.keys(TOOLS)); a.tools.push(k);
    return k;
  }
  const canDraw = (s, who) => s.dive.tools > 0 && s[who].pearls >= DRAW_COST && s[who].tools.length < SLOTS;

  // One decision at a time: {do:'use',tool}, {do:'hook',tool}, {do:'draw'} or {do:'fire',target}.
  function think(s, who = 'foe', sharp = s.dive.tools > 0) {
    const a = s[who], foe = other(who), b = s[foe], c = s.tube[0], z = s.tube[s.tube.length - 1];
    const can = k => a.tools.includes(k) && usable(s, who, k);
    let p = odds(s, who);
    if (!sharp && !c[who] && p > 0 && p < 1) p = .5 + (Math.random() - .5) * .3;
    const sure = c[who] || p === 0 || p === 1;
    const u = tool => ({ do: 'use', tool });
    if (canDraw(s, who)) return { do: 'draw' };
    if (can('wick')) return u('wick');
    if (!sure && can('shell')) return u('shell');
    if (!sure && s.tube.length > 2 && !z[who] && can('line')) return u('line');
    if (p < .4 && s.tube.length > 1 && odds(s, who, z) > .7 && can('tide')) return u('tide');
    if (p <= .3 && can('salt') && (b.lamps <= 2 || s.tube.length < 4)) return u('salt');
    if (!sure && p > .35 && p < .65 && can('valve')) return u('valve');
    if (a.lamps <= 2 && p > 0 && p < 1 && can('boots')) return u('boots');
    if (can('hook')) {
      const l = loot(s, who);
      const want = ['wick', !sure && 'shell', p > .6 && !b.boots && 'key', p > .5 && 'knot', a.lamps <= 2 && 'boots'].find(k => k && l.includes(k));
      if (want) return { do: 'hook', tool: want };
    }
    if (p >= .5) {
      if (s.tube.length > 1 && can('knot')) return u('knot');
      if (p >= .65 && b.lamps > 1 && !b.boots && can('key')) return u('key');
      return { do: 'fire', target: foe };
    }
    // Never turn a wound jar on yourself unless it is certainly hollow.
    return { do: 'fire', target: s.wound && p > 0 ? foe : who };
  }
  return { TOOLS, DIVES, SLOTS, DRAW_COST, deep, start, load, odds, fire, use, usable, loot, draw, canDraw, think, other };
})();
