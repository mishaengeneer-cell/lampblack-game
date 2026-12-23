// Lampblack: rules for a shared table of two to four, the crew that fills empty seats, and the connection.
const Table = (() => {
  const TOOLS = {
    ...Rules.TOOLS,
    knot: { name: 'Kelp knot', does: 'Tie up a player you choose. They miss their next turn.' },
    hook: { name: 'Gaff hook', does: 'Take a tool from any player and use it at once.' },
    screw: { name: 'Brass screw', does: 'Turns go round the table the other way.' },
  };
  const SLOTS = 6, COST = 2, rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
  const DEFAULTS = { lamps: 4, tools: 2, caps: 8, seats: 4, ban: [] };
  const len = g => g.len ?? g.tube.length;
  const alive = g => g.seats.map((s, i) => i).filter(i => g.seats[i].lamps > 0);
  const others = (g, i) => alive(g).filter(j => j !== i);

  function start(people, o) {
    const seats = people.map(p => ({ name: p.name, bot: !!p.bot, lamps: o.lamps, max: o.lamps, tools: [], pearls: 0, boots: false, tied: false, loose: false, grudge: -1 }));
    return { o, seats, tube: [], hot: 0, cold: 0, turn: rnd(seats.length), dir: 1, wound: false };
  }
  const kinds = o => Object.keys(TOOLS).filter(k => !o.ban.includes(k));
  function load(g) {
    const n = 2 + rnd(g.o.caps - 1), hot = Math.max(1, Math.min(n - 1, Math.round(n / 2 + (Math.random() - .5) * 2)));
    const t = Array.from({ length: n }, (_, i) => ({ hot: i < hot, flip: false, k: [] }));
    for (let i = n - 1; i > 0; i--) { const j = rnd(i + 1);[t[i], t[j]] = [t[j], t[i]]; }
    g.tube = t; g.hot = hot; g.cold = n - hot; g.wound = false; const all = kinds(g.o);
    for (const i of alive(g)) for (let j = 0; all.length && j < g.o.tools && g.seats[i].tools.length < SLOTS; j++) g.seats[i].tools.push(pick(all));
  }
  function odds(g, i, c = g.tube[0]) {
    if (c.k[i]) return c.hot ? 1 : 0; let hot = g.hot, n = g.tube.length;
    for (const x of g.tube) if (x.k[i]) { n--; if (x.hot !== x.flip) hot--; }
    return c.flip ? 1 - hot / n : hot / n;
  }
  function take(g) { const c = g.tube.shift(); if (c.hot !== c.flip) g.hot--; else g.cold--; return c; }
  // Moves the turn on. Returns the players who were tied up and missed theirs.
  function next(g) {
    const skipped = [], n = g.seats.length; g.seats[g.turn].loose = false;
    for (let guard = 0; guard < n * 3; guard++) {
      g.turn = (g.turn + g.dir + n) % n; const s = g.seats[g.turn];
      if (s.lamps <= 0) continue; if (s.tied) { s.tied = false; s.loose = true; skipped.push(g.turn); continue; } break;
    }
    return skipped;
  }
  // The one player with the most lamps. Hitting them earns a pearl.
  function leader(g) { const a = alive(g), m = Math.max(...a.map(i => g.seats[i].lamps)), top = a.filter(i => g.seats[i].lamps === m); return top.length === 1 && a.length > 2 ? top[0] : -1; }
  function fire(g, t) {
    const i = g.turn, s = g.seats[i], v = g.seats[t], top = leader(g), c = take(g), r = { by: i, to: t, hot: c.hot, lost: 0, skipped: [] };
    if (c.hot) {
      if (v.boots) { v.boots = false; r.ground = true; } else { r.lost = Math.min(v.lamps, g.wound ? 2 : 1); v.lamps -= r.lost; if (t !== i) { v.grudge = i; if (t === top) { s.pearls++; r.bounty = true; } } }
      if (v.lamps <= 0) { r.out = true; Object.assign(v, { tools: [], boots: false, tied: false, loose: false }); }
    } else if (t === i) { r.again = true; s.pearls++; }
    g.wound = false; if (!r.again && alive(g).length > 1) r.skipped = next(g); return r;
  }
  function usable(g, i, k, t) {
    const s = g.seats[i];
    if (k === 'wick') return s.lamps < s.max; if (k === 'boots') return !s.boots; if (k === 'key') return !g.wound; if (k === 'tide' || k === 'line') return len(g) > 1;
    const canTie = j => !g.seats[j].tied && !g.seats[j].loose;
    if (k === 'knot') return t === undefined ? others(g, i).some(canTie) : others(g, i).includes(t) && canTie(t);
    if (k === 'hook') return others(g, i).some(j => loot(g, i, j).length);
    if (k === 'screw') return alive(g).length > 2; return true;
  }
  const loot = (g, i, j) => [...new Set(g.seats[j].tools)].filter(k => k !== 'hook' && usable(g, i, k));
  const canBuy = (g, i) => g.o.tools > 0 && g.seats[i].pearls >= COST && g.seats[i].tools.length < SLOTS && kinds(g.o).length > 0;
  // An action from another browser is only a request: everything in it is checked here.
  function legal(g, i, a) {
    if (!a || typeof a !== 'object') return false; const mine = g.seats[i].tools;
    if (a.do === 'fire') return Number.isInteger(a.to) && alive(g).includes(a.to); if (a.do === 'buy') return canBuy(g, i);
    if (a.do !== 'use' || typeof a.k !== 'string' || !Object.hasOwn(TOOLS, a.k) || a.k === 'hook') return false;
    if (a.k === 'knot' && !Number.isInteger(a.to)) return false;
    if (a.from !== undefined) return Number.isInteger(a.from) && others(g, i).includes(a.from) && mine.includes('hook') && loot(g, i, a.from).includes(a.k) && usable(g, i, a.k, a.to);
    return mine.includes(a.k) && usable(g, i, a.k, a.to);
  }
  function use(g, i, a) {
    const s = g.seats[i], k = a.k, drop = (o, x) => o.tools.splice(o.tools.indexOf(x), 1), r = { by: i, k, from: a.from, to: a.to };
    if (a.from !== undefined) { drop(s, 'hook'); drop(g.seats[a.from], k); g.seats[a.from].grudge = i; } else drop(s, k);
    const c = g.tube[0], z = g.tube[g.tube.length - 1];
    if (k === 'shell') { c.k[i] = true; r.sec = c.hot; } if (k === 'line') { z.k[i] = true; r.sec = z.hot; } if (k === 'valve') r.hot = take(g).hot;
    if (k === 'tide') { g.tube[0] = z; g.tube[g.tube.length - 1] = c; } if (k === 'salt') { c.hot = !c.hot; c.flip = !c.flip; }
    if (k === 'key') g.wound = true; if (k === 'knot') { g.seats[a.to].tied = true; g.seats[a.to].grudge = i; } if (k === 'boots') s.boots = true; if (k === 'wick') s.lamps++; if (k === 'screw') g.dir *= -1; return r;
  }
  function buy(g, i) { g.seats[i].pearls -= COST; const k = pick(kinds(g.o)); g.seats[i].tools.push(k); return { by: i, k }; }

  // The crew go after leaders, easy kills and whoever wronged them last.
  function think(g, i) {
    const s = g.seats[i], foes = others(g, i), n = g.tube.length, c = g.tube[0], z = g.tube[n - 1], p = odds(g, i), sure = p === 0 || p === 1, can = (k, t) => s.tools.includes(k) && usable(g, i, k, t), top = leader(g), u = k => ({ do: 'use', k });
    const rate = j => { const v = g.seats[j]; return v.lamps * .5 + (j === top ? 1.2 : 0) + (j === s.grudge ? 1.4 : 0) + (v.lamps <= (g.wound ? 2 : 1) ? 1.5 : 0) - (v.boots ? 3 : 0) + Math.random(); };
    const t = foes.map(j => [rate(j), j]).sort((a, b) => b[0] - a[0])[0][1], v = g.seats[t];
    if (canBuy(g, i)) return { do: 'buy' }; if (can('wick')) return u('wick'); if (!sure && can('shell')) return u('shell'); if (!sure && n > 2 && !z.k[i] && can('line')) return u('line');
    if (p < .4 && n > 1 && odds(g, i, z) > .7 && can('tide')) return u('tide'); if (p <= .25 && can('salt')) return u('salt'); if (!sure && p > .35 && p < .65 && can('valve')) return u('valve');
    if (s.lamps <= 2 && p > 0 && p < 1 && can('boots')) return u('boots');
    if (can('hook')) for (const k of ['wick', !sure && 'shell', p > .6 && 'key', s.lamps <= 2 && 'boots']) if (k) { const from = foes.find(j => loot(g, i, j).includes(k)); if (from !== undefined) return { do: 'use', k, from }; }
    const after = (i + g.dir + g.seats.length) % g.seats.length; if (can('screw') && g.seats[after].grudge === i && Math.random() < .5) return u('screw');
    if (p >= .5) { if (n > 1) { const tie = foes.find(j => can('knot', j)); if (tie !== undefined) return { do: 'use', k: 'knot', to: usable(g, i, 'knot', t) ? t : tie }; } if (p >= .65 && v.lamps > 1 && !v.boots && can('key')) return u('key'); return { do: 'fire', to: t }; }
    return { do: 'fire', to: g.wound && p > 0 ? t : i };
  }
  // What everyone may see: never the order of the capsules.
  const view = g => ({ o: { tools: g.o.tools, ban: g.o.ban }, seats: g.seats.map(({ grudge, ...s }) => ({ ...s, tools: [...s.tools] })), len: g.tube.length, hot: g.hot, cold: g.cold, turn: g.turn, dir: g.dir, wound: g.wound });

  // ---- connection. Everyone here publishes their own state; the host's state is the game.
  let main;
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  function connect() { return main = main || (window.claude?.use ? window.claude.use('room').catch(() => null) : Promise.resolve(local ? tabs('main') : null)); }
  // On a local server, browser tabs stand in for players.
  function tabs(name) {
    const me = tabs.id = tabs.id || Math.random().toString(36).slice(2, 12), ch = new BroadcastChannel('lampblack-' + name), all = new Map(), subs = new Set(), mk = (peer, presence) => ({ peer, presence, sameTab: peer === me, seen: Date.now() });
    all.set(me, mk(me, {})); const tell = left => subs.forEach(f => f({ peers: [...all.values()], left: left || [] })), send = () => ch.postMessage({ peer: me, presence: all.get(me).presence });
    ch.onmessage = ({ data: d }) => { if (d.bye) { const p = all.get(d.peer); all.delete(d.peer); tell(p ? [p] : []); return; } const fresh = !all.has(d.peer); all.set(d.peer, mk(d.peer, d.presence)); if (fresh) send(); tell(); };
    addEventListener('pagehide', () => ch.postMessage({ peer: me, bye: true })); send();
    return { presence: async p => { const o = { ...all.get(me).presence, ...p }; for (const k in o) if (o[k] === null) delete o[k]; all.set(me, mk(me, JSON.parse(JSON.stringify(o)))); send(); tell(); }, peers: () => [...all.values()], onPeers: f => { subs.add(f); queueMicrotask(tell); return () => subs.delete(f); }, join: async n => tabs(n), leave: async () => { ch.postMessage({ peer: me, bye: true }); ch.close(); subs.clear(); } };
  }
  return { TOOLS, SLOTS, COST, DEFAULTS, start, load, odds, fire, use, buy, usable, loot, canBuy, legal, think, alive, others, leader, view, connect };
})();
