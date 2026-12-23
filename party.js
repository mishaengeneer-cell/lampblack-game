// Lampblack: the shared table. Lobby, turns, talk, and playing back what the host decides.
const Party = (() => {
  const $ = id => document.getElementById(id), { TOOLS } = Table, CREW = { foe: 'The Purser', left: 'The Stoker', right: 'The Cook' }, SEATS = { 2: ['me', 'foe'], 3: ['me', 'left', 'right'], 4: ['me', 'left', 'foe', 'right'] };
  const LINES = ['It is charged', 'It is hollow', 'Truce?', 'Trust me', 'You are lying', 'Get the leader'], WAIT = 60000;
  let ctx, active = false, life = 0, main = null, net = null, host = false, code = '', opts, wins = {}, st = null, my = 0, waiting = null, step = null, offs = [], done, bubbles = {}, talkSeen = {}, auto = false, notice = '', invite = (/^#([A-Z]{5})$/i.exec(location.hash) || [])[1]?.toUpperCase() || '';
  const el = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const k in o) k in e ? e[k] = o[k] : e.setAttribute(k, o[k]); e.append(...kids.filter(k => k != null)); return e; };
  const clean = (x, n) => String(x ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, n), low = k => TOOLS[k].name.toLowerCase();
  const say = t => { $('say').textContent = t; }, wait = ms => Scene.wait(ms);
  let nick = 'Diver'; try { nick = clean(localStorage.getItem('lampblack-name'), 16) || nick; } catch { }
  const setNick = v => { nick = clean(v, 16) || 'Diver'; try { localStorage.setItem('lampblack-name', nick); } catch { } };
  const meIn = r => r.peers().find(p => p.sameTab)?.peer, pres = p => p?.presence || {};

  // ---- lobby
  function panel(...kids) { $('tray').hidden = true; $('tags').replaceChildren(); const box = $('lobbybox'), f = document.activeElement?.id; box.replaceChildren(...kids.filter(Boolean)); $('lobby').hidden = false; if (f && box.contains($(f))) $(f).focus(); }
  const go = (t, f, cls = '') => el('button', { className: cls, onclick: () => { Sound.init(); f(); } }, t);
  function door() {
    const n = el('input', { id: 'nick', value: nick, maxLength: 16, autocomplete: 'off', oninput: e => setNick(e.target.value) }), c = el('input', { id: 'code', maxLength: 5, placeholder: 'Code', autocomplete: 'off', spellcheck: false });
    const online = el('div', { id: 'online' });
    panel(el('h2', {}, 'Shared table'), el('p', {}, 'Two to four sit down, and the last one with a lit lamp wins. The crew take any empty seats.'), notice && el('p', { className: 'note', role: 'status' }, notice), el('label', {}, 'Your name', n),
      invite && el('div', { className: 'row' }, go(`Join table ${invite}`, () => join(invite), 'go')),
      el('div', { className: 'row' }, go('Play with the crew', () => { host = true; net = null; code = ''; opts = { ...Table.DEFAULTS, ...opts }; setup(); }, invite ? '' : 'go'), go('Back', leave)), online);
    const paint = () => {
      if (!online.isConnected) return;
      if (main === undefined) { online.replaceChildren(el('p', { className: 'note' }, 'Looking for other divers…')); return; }
      if (!main) { online.replaceChildren(el('p', { className: 'note' }, 'Online tables can\'t be reached from here right now.')); return; }
      const open = main.peers().filter(p => !p.sameTab && /^[A-Z]{5}$/.test(pres(p).table?.code || ''));
      const kept = c.value; online.replaceChildren(el('h3', {}, 'Online'), el('div', { className: 'row' }, go('Open a table', openTable), c, go('Join by code', () => join(c.value.toUpperCase().trim()))),
        ...open.map(p => el('div', { className: 'line' }, el('span', {}, `${clean(p.presence.table.name, 16) || 'Diver'}'s table`), go('Join', () => join(p.presence.table.code)))),
        ...(open.length ? [] : [el('p', { className: 'note' }, main.direct ? 'Open a table and send your friends its link. No account needed. Players connect directly, so their computers can see each other\'s network address.' : 'No open tables right now. Everyone needs access to this page to join.')])); c.value = kept;
    };
    paint(); if (main) offs.push(main.onPeers(paint)); else { const l = life; main = undefined; paint(); Table.connect().then(r => { if (l !== life) return; main = r; paint(); if (r) offs.push(r.onPeers(paint)); }); }
  }
  const people = () => {
    const h = net ? net.peers().filter(p => p.sameTab || pres(p).at).sort((a, b) => (b.sameTab - a.sameTab) || pres(a).at - pres(b).at).slice(0, 4).map(p => ({ name: p.sameTab ? nick : clean(pres(p).name, 16) || 'Diver', peer: p.peer })) : [{ name: nick, peer: 'me' }];
    if (h.length > opts.seats) opts.seats = h.length; while (h.length < opts.seats) h.push({ name: CREW[SEATS[opts.seats][h.length]], bot: true }); return h;
  };
  const winKey = p => p.peer || p.name;
  function setup(result) {
    if (result !== undefined) setup.result = result; const ps = people(), sel = (id, label, from, to, key) => el('label', {}, label, el('select', { id, onchange: e => { opts[key] = +e.target.value; setup(); } }, ...Array.from({ length: to - from + 1 }, (_, i) => el('option', { value: from + i, selected: from + i === opts[key] }, String(from + i)))));
    if (net) net.presence({ lobby: { code, who: ps.map(p => [p.name, !!p.bot, wins[winKey(p)] || 0]), lamps: opts.lamps, tools: opts.tools, caps: opts.caps, result: setup.result || '' } });
    panel(el('h2', {}, setup.result || (net ? `Table ${code}` : 'With the crew')), net && (main.direct ? share() : el('p', {}, `Others can pick your table from the list, or type ${code}.`)), seatList(ps.map(p => [p.name, !!p.bot, wins[winKey(p)] || 0])),
      el('div', { className: 'grid' }, sel('o-seats', 'Seats', 2, 4, 'seats'), sel('o-lamps', 'Lamps each', 1, 6, 'lamps'), sel('o-tools', 'Tools per load', 0, 4, 'tools'), sel('o-caps', 'Largest load', 3, 8, 'caps')),
      el('h3', {}, 'Tools in play'), el('div', { className: 'row picks' }, ...Object.keys(TOOLS).map(k => el('button', { id: 'k-' + k, title: `${TOOLS[k].name}. ${TOOLS[k].does}`, 'aria-pressed': !opts.ban.includes(k), 'aria-label': TOOLS[k].name, onclick: () => { opts.ban = opts.ban.includes(k) ? opts.ban.filter(x => x !== k) : [...opts.ban, k]; setup(); } }, el('img', { src: ctx.icons()[k], alt: '' })))),
      el('div', { className: 'row' }, go(setup.result ? 'Deal again' : 'Start', () => hostGame(people()), 'go'), go('Leave', quit)));
  }
  function share() {
    const url = `${location.origin}${location.pathname}#${code}`, box = el('input', { id: 'link', value: url, readOnly: true, onfocus: e => e.target.select() });
    const copy = el('button', { id: 'copy', onclick: async () => { try { await navigator.clipboard.writeText(url); copy.textContent = 'Copied'; } catch { box.focus(); box.select(); copy.textContent = 'Press Ctrl+C'; } } }, 'Copy link');
    return el('div', { id: 'share' }, el('label', {}, 'Send this link to your friends, and keep this tab open', box), copy);
  }
  const seatList = l => el('ul', { className: 'seats' }, ...l.slice(0, 4).map(([n, bot, w]) => el('li', {}, el('span', {}, clean(n, 16)), el('span', { className: 'note' }, (bot ? 'crew' : 'player') + (w ? `, ${Number(w) || 0} won` : '')))));
  async function openTable() {
    const l = life; host = true; opts = { ...Table.DEFAULTS, ...opts }; code = Array.from({ length: 5 }, () => 'BCDFGHJKLMNPRSTVWXZ'[Math.floor(Math.random() * 19)]).join('');
    if (!await enter()) return; if (l !== life) return; await net.presence({ host: true, name: nick, at: Date.now() }); main.presence({ table: { code, name: nick } });
    offs.push(net.onPeers(() => { if (!active || !net) return; if (!$('lobby').hidden) { const sig = JSON.stringify(people()); if (sig !== setup.sig) { setup.sig = sig; setup(); } } hear(); })); setup.sig = ''; setup();
  }
  async function enter() {
    const l = life; clearSubs(); if (main.direct) panel(el('h2', {}, `Table ${code}`), el('p', { role: 'status' }, 'Connecting…'), el('div', { className: 'row' }, go('Cancel', quit)));
    try { const r = await main.join('t-' + code.toLowerCase(), host); if (l !== life) { r.leave(); return false; } net = r; return true; }
    catch { if (l !== life) return false; net = null; notice = host ? 'The table could not be opened. Check your connection and try again.' : `Table ${code} could not be reached. Check the code, and that the host still has the game open.`; door(); notice = ''; return false; }
  }
  async function join(c) {
    if (!/^[A-Z]{5}$/.test(c)) { notice = 'A table code is five letters.'; return door(); }
    code = c; host = false; if (!await enter()) return; notice = invite = ''; await net.presence({ name: nick, at: Date.now() }); let boss = null, seen = -1, queue = [], busy = false; const l = life; setup.result = '';
    const lost = () => { if (l !== life) return; notice = 'The table has closed.'; quit(); };
    setTimeout(() => { if (l === life && !boss) { notice = `Nobody is keeping table ${code}.`; quit(); } }, 6000);
    const waitRoom = o => panel(el('h2', {}, clean(o?.result, 60) || `Table ${code}`), el('p', {}, o ? 'Waiting for the host to start.' : 'Sitting down…'), o && Array.isArray(o.who) && seatList(o.who), o && el('p', { className: 'note' }, `${lampsN(Number(o.lamps))} each,${Number(o.tools)} tools a load, up to ${Number(o.caps)} capsules.`), el('div', { className: 'row' }, go('Leave', quit)));
    waitRoom(); let shown = '';
    const run = async () => {
      if (busy) return; busy = true;
      try { while (queue.length && l === life) { if (queue.length > 3) queue = queue.slice(-1); const e = queue.shift(); await play(e); if (l !== life) return; if (!queue.length && e.e !== 'end' && st.turn === my && st.seats[my].lamps > 0) decide().then(a => { if (l === life && net) net.presence({ act: { tk: e.n, a } }); }); } } catch (err) { console.error(err); } busy = false; if (queue.length) run(); else if (l === life && net) look({ left: [] });
    };
    const look = ({ left }) => {
      if (l !== life) return; const peers = net.peers(); boss = boss || peers.find(p => pres(p).host)?.peer; if (!boss) return; if (left.some(p => p.peer === boss)) return lost(); const o = pres(peers.find(p => p.peer === boss)); hear();
      if (o.g) { const seat = o.g.who.indexOf(meIn(net)); if (seat < 0) { if (shown !== 'full') { shown = 'full'; panel(el('h2', {}, 'A game is under way'), el('p', {}, 'You can sit down when it ends.'), el('div', { className: 'row' }, go('Leave', quit))); } return; } my = seat; who = o.g.who; for (const e of o.g.ev) if (e.n > seen) { seen = e.n; if (waiting) { waiting = null; step = null; } queue.push(e); } if (queue.length) run(); }
      if (o.lobby && !o.g) { const sig = JSON.stringify(o.lobby); if (sig !== shown && !busy && !queue.length) { shown = sig; waitRoom(o.lobby); } }
    };
    offs.push(net.onPeers(look));
  }
  let who = [];

  // ---- the host decides everything
  async function hostGame(ps) {
    const l = life, seats = ps.map(p => ({ ...p })), g = Table.start(seats, { ...opts, ban: [...opts.ban] }); let n = hostGame.n || 0, last = [], gone = new Set(), act = null; my = 0; who = seats.map(p => p.peer || null); auto = false;
    if (net) { main.presence({ table: null }); offs.push(net.onPeers(({ left }) => { left.forEach(p => gone.add(p.peer)); if (act) act(); })); }
    const tell = async ev => { ev.n = hostGame.n = ++n; ev.st = Table.view(g); last = [...last, ev].slice(-2); if (net) net.presence({ lobby: null, g: { who, ev: last } }); await play(ev); };
    const remote = i => new Promise(res => { // Waits for that seat's move, their leaving, or the clock.
      const tk = n, t = setTimeout(() => fin(null), WAIT), fin = a => { clearTimeout(t); act = null; res(a); };
      act = () => { const peer = seats[i].peer; if (l !== life || gone.has(peer)) return fin(null); const m = pres(net.peers().find(p => p.peer === peer)).act; if (m && m.tk === tk && Table.legal(g, i, m.a)) fin(m.a); }; act();
    });
    await tell({ e: 'start' });
    while (Table.alive(g).length > 1 && l === life) {
      if (!g.tube.length) { Table.load(g); await tell({ e: 'load' }); continue; }
      const i = g.turn, p = seats[i]; let a = null;
      if (i === 0 && !api.auto) a = await decide(); else if (!p.bot && i && !gone.has(p.peer)) { a = await remote(i); } if (l !== life) return;
      const crew = !a; if (crew) { if (p.bot || api.auto) await wait(750); a = Table.think(g, i); }
      if (a.do === 'buy') await tell({ e: 'buy', ...Table.buy(g, i) });
      else if (a.do === 'use') { const r = Table.use(g, i, a); if (p.bot && (a.k === 'shell') && Math.random() < .55) r.claim = Math.random() < .6 ? r.sec : !r.sec; if (p.bot) delete r.sec; await tell({ e: 'use', ...r }); }
      else await tell({ e: 'fire', ...Table.fire(g, a.to) });
    }
    if (l !== life) return; const w = Table.alive(g)[0]; wins[winKey(ps[w])] = (wins[winKey(ps[w])] || 0) + 1; await tell({ e: 'end', w }); if (l !== life) return;
    const text = `${ps[w].name} kept the last light`; if (net) { await net.presence({ g: null }); main.presence({ table: { code, name: nick } }); } setup(text);
  }

  // ---- what happened, as everyone sees it
  const side = i => SEATS[st.seats.length][(i - my + st.seats.length) % st.seats.length], nm = i => i === my ? 'You' : clean(st.seats[i].name, 16), him = i => i === my ? 'you' : nm(i), v = (i, a, b) => i === my ? a : b, lampsN = n => `${n} lamp${n === 1 ? '' : 's'}`;
  const world = s => { const o = { wound: s.wound }; s.seats.forEach((p, i) => { o[side(i)] = { ...p, tools: p.lamps > 0 ? p.tools : [] }; }); return o; };
  const bubble = (i, t) => { bubbles[i] = { t, until: Date.now() + 6000 }; tags(); };
  async function play(e) {
    st = e.st; const l = life, o = world(st), ok = () => l === life;
    if (e.e === 'start') { $('lobby').hidden = true; $('fire').hidden = true; $('pfire').hidden = false; $('talk').hidden = !net; $('tray').hidden = false; bubbles = {}; Scene.seat(SEATS[st.seats.length], !net); Scene.setDepth(1200); Scene.setLamps(o); Scene.setProps(o); say(`${nm(st.turn)} ${v(st.turn, 'go', 'goes')} first.`); ui(); await Scene.setTools(o); await wait(1300); return; }
    if ($('tray').hidden) { $('lobby').hidden = true; $('fire').hidden = true; $('pfire').hidden = false; $('talk').hidden = !net; $('tray').hidden = false; Scene.seat(SEATS[st.seats.length], !net); Scene.setLamps(o); } ui();
    if (e.e === 'load') {
      Scene.setProps(o); say(`Into the jar: ${st.hot} charged, ${st.cold} hollow.`); await Scene.lay([...Array(st.hot).fill({ hot: true }), ...Array(st.cold).fill({ hot: false })], Sound.play); await wait(1600); await Scene.stow(Sound.play); if (!ok()) return;
      if (st.o.tools) { say('New tools all round.'); Sound.play('tool'); await Scene.setTools(o); await wait(700); }
    } else if (e.e === 'buy') { Sound.play('pearl'); say(`${nm(e.by)} ${v(e.by, 'buy', 'buys')} a ${low(e.k)}.`); await Scene.setTools(o); await wait(900); Scene.setProps(o); }
    else if (e.e === 'use') {
      say(`${nm(e.by)} ${e.from !== undefined ? `${v(e.by, 'hook', 'hooks')} a ${low(e.k)} from ${him(e.from)}.` : `${v(e.by, 'use', 'uses')} the ${low(e.k)}.`}`); Sound.play('tool'); if (e.by !== my) Scene.reach(side(e.by)); await Scene.setTools(o); if (!ok()) return;
      if (e.k === 'shell' || e.k === 'line') { const w = e.k === 'shell' ? 'next' : 'last'; if (e.by === my && e.sec !== undefined) { say(`The ${w} capsule is ${e.sec ? 'charged' : 'hollow'}. Only you know.`); await Scene.peek(!!e.sec); await wait(500); } else { say(`${nm(e.by)} knows the ${w} capsule now.`); Sound.play('gurgle'); if (e.claim !== undefined) bubble(e.by, e.claim ? 'It is charged' : 'It is hollow'); await wait(1300); } }
      if (e.k === 'valve') { say(`A ${e.hot ? 'charged' : 'hollow'} capsule drops out.`); Sound.play('load'); await Scene.eject(!!e.hot); }
      if (e.k === 'tide') { say('The next capsule and the last one change places.'); Sound.play('swivel'); await wait(1000); } if (e.k === 'salt') { say('Salt in the jar. The next capsule turns to its opposite.'); Sound.play('hollow'); await wait(1100); }
      if (e.k === 'key') { say('The jar is wound tight. The next charge puts out 2 lamps.'); Sound.play('wind'); await wait(1000); } if (e.k === 'knot') { say(`${nm(e.to)} ${v(e.to, 'are', 'is')} tied up and will miss a turn.`); await wait(1200); }
      if (e.k === 'wick') { Sound.play('relight'); Scene.setLamps(o); await wait(800); } if (e.k === 'screw') { say(`Turns now run ${st.dir > 0 ? 'to the left' : 'to the right'}.`); Sound.play('swivel'); await wait(1200); } Scene.setProps(o);
    } else if (e.e === 'fire') {
      const self = e.by === e.to; say(`${nm(e.by)} ${v(e.by, 'turn', 'turns')} the horn on ${self ? v(e.by, 'yourself', 'themselves') : him(e.to)}.`); Sound.play('swivel'); await Scene.aim(side(e.to)); Sound.play('wind'); await Scene.wind(side(e.by)); if (!ok()) return;
      if (e.hot) {
        Sound.play('bolt'); if (e.ground) { say(`Charged. Rubber boots take it to ground.`); await wait(1400); }
        else { Sound.play('glass'); if (e.to === my) Sound.deafen(); const h = Scene.bolt(side(e.to)); Scene.setLamps(o); await h; if (!ok()) return; say(`Charged. ${nm(e.to)} ${v(e.to, 'lose', 'loses')} ${lampsN(e.lost)}.` + (e.bounty ? ` ${nm(e.by)} ${v(e.by, 'earn', 'earns')} a pearl for hitting the leader.` : '')); await wait(e.bounty ? 1900 : 1200); }
        if (e.out) { say(`${nm(e.to)} ${v(e.to, 'are', 'is')} in the dark, and out.`); Sound.play('gurgle'); await Scene.setTools(o); await wait(1500); }
      } else { Sound.play('hollow'); if (e.again) setTimeout(() => Sound.play('pearl'), 250); say(e.again ? `Hollow. ${nm(e.by)} ${v(e.by, 'gain', 'gains')} a pearl and ${v(e.by, 'go', 'goes')} again.` : 'Hollow. Nothing happens.'); await wait(1200); }
      if (e.skipped.length) { say(`${e.skipped.map(nm).join(' and ')} ${e.skipped.length > 1 || e.skipped[0] === my ? 'are' : 'is'} tied up and ${e.skipped.length > 1 || e.skipped[0] === my ? 'miss' : 'misses'} a turn.`); await wait(1300); } Scene.setProps(o);
    } else if (e.e === 'end') { say(`${nm(e.w)} ${v(e.w, 'keep', 'keeps')} the last light.`); Sound.play('rise'); await wait(2600); return; }
    if (!ok()) return; ui(); if (st.len && st.turn !== my) say(`${nm(st.turn)} is thinking.`);
  }

  // ---- your side
  function decide() { return new Promise(res => { waiting = res; step = null; say('Your turn.'); ui(); }); }
  const act = a => { if (!waiting) return; const w = waiting; waiting = null; step = null; ui(); w(a); };
  function tool(k) { if (!waiting || step || !Table.usable(st, my, k)) return; if (k === 'hook') { step = { pick: 'loot' }; return ui(); } if (k === 'knot') { step = { pick: 'who', k }; return ui(); } act({ do: 'use', k }); }
  function hint(k) { $('hint').textContent = k ? TOOLS[k].does : step?.pick === 'loot' ? 'Choose whose tool to take.' : step ? 'Choose who to tie up.' : st.seats[my].lamps <= 0 ? 'Your lamps are out. You can watch to the end.' : st.wound ? 'The jar is wound: 2 lamps.' : 'Hitting whoever leads on lamps earns a pearl. So does a hollow turned on yourself.'; }
  function ui() {
    if (!st || !active) return; const mine = !!waiting, me = st.seats[my], icons = ctx.icons();
    $('where').textContent = (net ? `Table ${code}` : 'Shared table') + `. Turns run ${st.dir > 0 ? 'left' : 'right'}` + (ctx.tally() && st.len ? `. In the jar: ${st.hot} charged, ${st.cold} hollow` : '');
    $('pfire').replaceChildren(el('button', { disabled: !mine || !!step, className: 'self', onclick: () => act({ do: 'fire', to: my }) }, 'Turn it on yourself'), ...Table.others(st, my).sort((a, b) => 'left foe right'.indexOf(side(a)) - 'left foe right'.indexOf(side(b))).map(i => el('button', { disabled: !mine || !!step, className: 'hit', onclick: () => act({ do: 'fire', to: i }) }, clean(st.seats[i].name, 16))));
    const b = (k, label, f, off) => { const x = el('button', { disabled: off, onclick: f, title: TOOLS[k].does }, el('img', { src: icons[k], alt: '' }), label); x.onmouseenter = x.onfocus = () => hint(k); x.onmouseleave = x.onblur = () => hint(); return x; };
    let list; const back = el('button', { onclick: () => { step = null; ui(); } }, 'Never mind');
    if (step?.pick === 'loot') list = [...Table.others(st, my).flatMap(i => Table.loot(st, my, i).map(k => b(k, `${TOOLS[k].name} from ${clean(st.seats[i].name, 16)}`, () => { if (k === 'knot') { step = { pick: 'who', k, from: i }; ui(); } else act({ do: 'use', k, from: i }); }, false))), back];
    else if (step) list = [...Table.others(st, my).filter(i => Table.usable(st, my, 'knot', i)).map(i => b('knot', clean(st.seats[i].name, 16), () => act({ do: 'use', k: 'knot', to: i, ...(step.from !== undefined ? { from: step.from } : {}) }), false)), back];
    else { list = me.tools.map(k => b(k, TOOLS[k].name, () => tool(k), !mine || !Table.usable(st, my, k))); if (st.o.tools && me.lamps > 0) list.push(el('button', { id: 'pearls', disabled: !mine || !Table.canBuy(st, my), onclick: () => act({ do: 'buy' }) }, me.pearls > 2 ? `Buy a tool (you have ${me.pearls} pearls)` : `Buy a tool (${me.pearls} of 2 pearls)`)); }
    $('tools').hidden = false; $('tools').replaceChildren(...list, el('button', { onclick: quit }, 'Leave')); hint(); tags();
  }
  function tags() {
    if (!st) return; const top = Table.leader(st);
    $('tags').replaceChildren(...st.seats.map((s, i) => { if (i === my && !bubbles[i]) return null; const b = bubbles[i] && bubbles[i].until > Date.now() ? bubbles[i].t : ''; if (i === my) return b ? el('div', { className: 'tag mine', 'data-s': 'me' }, el('q', {}, b)) : null; return el('div', { className: 'tag' + (st.turn === i && st.len ? ' on' : '') + (s.lamps <= 0 ? ' out' : ''), 'data-s': side(i) }, b ? el('q', {}, b) : null, el('strong', {}, clean(s.name, 16)), el('span', {}, s.lamps > 0 ? `${s.lamps} of ${s.max} lamps` + (i === top ? ', leads' : '') : 'out')); }).filter(Boolean)); place();
  }
  function place() { const W = $('stage').clientWidth; for (const t of $('tags').children) { const s = t.dataset.s; if (s === 'me') continue; const [x, y] = Scene.above(s), h = t.offsetWidth / 2 + 6; t.style.transform = `translate(${Math.round(Math.min(W - h, Math.max(h, x)))}px,${Math.round(Math.max(t.offsetHeight + $('bar').offsetHeight, y))}px) translate(-50%,-100%)`; } }
  setInterval(() => { if (!active || !st || $('tray').hidden) return; let old = false; for (const i in bubbles) if (bubbles[i].until < Date.now()) { delete bubbles[i]; old = true; } old ? tags() : place(); }, 120);

  // ---- talk
  function hear() { for (const p of net.peers()) { const t = pres(p).talk; if (!t || t.n === talkSeen[p.peer]) continue; const first = !(p.peer in talkSeen) && Date.now() - t.n > 8000; talkSeen[p.peer] = t.n; const i = who.indexOf(p.peer), m = clean(t.t, 80); if (i >= 0 && m && st && !first) bubble(i, m); } }
  const speak = t => { t = clean(t, 80); if (net && t) net.presence({ talk: { t, n: Date.now() } }); };
  $('lines').append(...LINES.map(t => el('button', { onclick: () => speak(t) }, t))); $('talkform').onsubmit = e => { e.preventDefault(); speak($('talktext').value); $('talktext').value = ''; };

  function clearSubs() { offs.forEach(f => f()); offs = []; }
  function drop() { life++; clearSubs(); if (net) { net.leave().catch(() => { }); net = null; } if (main) main.presence({ table: null }).catch(() => { }); st = null; waiting = null; step = null; who = []; talkSeen = {}; setup.result = ''; setup.sig = ''; $('tags').replaceChildren(); $('tray').hidden = true; $('where').textContent = ''; $('fire').hidden = false; $('pfire').hidden = true; $('talk').hidden = true; Scene.seat(null); Scene.setLamps({ me: { lamps: 3, max: 3 }, foe: { lamps: 3, max: 3 } }); }
  function quit() { drop(); wins = {}; door(); notice = ''; }
  function leave() { drop(); $('lobby').hidden = true; active = false; done(); }
  const api = { auto: false, invited: () => !!invite, get active() { return active; }, get state() { return st; }, get waiting() { return !!waiting; }, tool, ui, run(c) { ctx = c; active = true; notice = ''; return new Promise(r => { done = r; door(); }); } };
  return api;
})();
