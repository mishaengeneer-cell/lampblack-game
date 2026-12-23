// Lampblack: turn flow, interface and saved progress.
{
  const $ = id => document.getElementById(id), { TOOLS, DIVES } = Rules, KEY = 'lampblack-save';
  let s = null, waiting = null, hooking = false, tally = false, muted = false, icons = {};
  let run = { mode: 'story', dive: 0, pearls: 0, haul: 0, wins: 0 };
  let save = { dive: 0, beaten: false, best: 0, time: 0 };
  try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };

  const count = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const say = t => { $('say').textContent = t; };
  const mix = () => `${s.hot} charged, ${s.cold} hollow`;

  // The first three tables pay for lamps kept and for speed. After that each three double the lot.
  const payout = (lamps, ms) => 300 + lamps * 20 + Math.max(0, Math.round((12 - ms / 60000) * 15));
  const ladder = h => { $('ladder').hidden = !h; if (h) $('ladder').replaceChildren(...[0, 1, 2, 3].map(i => { const e = document.createElement('span'); e.textContent = (h * 2 ** i).toLocaleString('en'); e.className = ['now', 'next'][i] || ''; return e; })); };

  function card(title, text, choices, stake) {
    ladder(stake);
    $('tray').hidden = true; say(''); $('title').textContent = title; $('text').textContent = text; $('card').hidden = false;
    return new Promise(res => {
      $('choices').replaceChildren(...choices.map(([label, val], i) => {
        const b = document.createElement('button'); b.textContent = label; if (!i) b.className = 'go';
        b.onclick = () => { Sound.init(); $('card').hidden = true; res(val); }; return b;
      }));
      $('choices').firstChild.focus({ preventScroll: true });
    });
  }

  function ui() {
    if (!s) return;
    const mine = !!waiting;
    $('where').textContent = `${s.dive.name}, ${s.dive.depth.toLocaleString('en')} m` + (run.mode === 'deep' ? `. Haul ${run.haul.toLocaleString('en')}` : '') + (tally && s.tube.length ? `. In the jar: ${mix()}` : '');
    $('atme').disabled = $('atfoe').disabled = !mine || hooking;
    const list = hooking ? Rules.loot(s, 'me') : s.me.tools;
    const btns = list.map((k, i) => {
      const b = document.createElement('button'), im = new Image(); im.src = icons[k]; im.alt = ''; b.append(im, TOOLS[k].name); b.title = TOOLS[k].does;
      b.disabled = !mine || (!hooking && !Rules.usable(s, 'me', k));
      b.onclick = () => chooseTool(k);
      b.onmouseenter = b.onfocus = () => { hint(k); if (!hooking) Scene.lift(i); }; b.onmouseleave = b.onblur = () => { hint(); Scene.lift(-1); };
      return b;
    });
    if (hooking) { const b = document.createElement('button'); b.textContent = 'Put the hook back'; b.onclick = () => { hooking = false; ui(); }; btns.push(b); }
    else if (s.dive.tools || s.me.pearls) {
      const b = document.createElement('button'); b.id = 'pearls'; b.textContent = s.dive.tools ? `Buy a tool (${Math.min(s.me.pearls, 2)} of 2 pearls)` : count(s.me.pearls, 'pearl');
      if (s.me.pearls > 2) b.textContent = `Buy a tool (you have ${s.me.pearls} pearls)`;
      b.disabled = !mine || !Rules.canDraw(s, 'me'); b.onclick = () => act({ do: 'draw' }); btns.push(b);
    }
    $('tools').replaceChildren(...btns); $('tools').hidden = !btns.length; hint();
  }
  function hint(k) {
    const on = s && [s.me.boots && 'You are wearing rubber boots.', s.foe.boots && 'The Purser is wearing rubber boots.', s.foe.tied && 'The Purser is tied up.', s.wound && 'The jar is wound: 2 lamps.'].filter(Boolean).join(' ');
    $('hint').textContent = k ? TOOLS[k].does : hooking ? 'Choose a tool to take from the Purser.' : on || (s && s.dive.tools ? (matchMedia('(hover: none)').matches ? 'Tap a tool to use it. Rules explains each one.' : 'Point at a tool to see what it does.') : 'A hollow turned on yourself earns a pearl and another go.');
  }
  const act = a => { if (waiting) { const w = waiting; waiting = null; hooking = false; ui(); w(a); } };
  function chooseTool(k) {
    if (!waiting) return;
    if (hooking) return act({ do: 'hook', tool: k });
    if (!Rules.usable(s, 'me', k)) return;
    if (k === 'hook') { hooking = true; ui(); return; }
    act({ do: 'use', tool: k });
  }
  const myMove = () => new Promise(res => { waiting = res; ui(); });

  // ---- one side's use of a tool
  async function useTool(who, k, from) {
    const you = who === 'me', name = TOOLS[k].name.toLowerCase();
    const r = Rules.use(s, who, k, from);
    say(you ? `You use the ${name}.` : from ? `The Purser hooks your ${name} and uses it.` : `The Purser uses the ${name}.`);
    Sound.play(from ? 'swivel' : 'tool'); ui(); if (!you) Scene.reach();
    await Scene.setTools(s);
    const kind = r.hot ? 'charged' : 'hollow';
    if (k === 'shell' || k === 'line') {
      const which = k === 'shell' ? 'next' : 'last';
      if (you) { say(`The ${which} capsule is ${kind}.`); await Scene.peek(r.hot); } else { say(`The Purser listens for the ${which} capsule. Its fish goes very still.`); Sound.play('gurgle'); await Scene.wait(1000); }
    }
    if (k === 'valve') { Sound.play('load'); say(`A ${kind} capsule drops out.`); await Scene.eject(r.hot); }
    if (k === 'tide') { say('The next capsule and the last one change places.'); Sound.play('swivel'); await Scene.wait(900); }
    if (k === 'salt') { say('Salt in the jar. The next capsule turns to its opposite.'); Sound.play('hollow'); await Scene.wait(1000); }
    if (k === 'key') { say('The jar is wound tight. The next charge puts out 2 lamps.'); Sound.play('wind'); await Scene.wait(900); }
    if (k === 'knot') { say(you ? 'The Purser is tied up and misses its next turn.' : 'You are tied up and miss your next turn.'); await Scene.wait(1100); }
    if (k === 'boots') await Scene.wait(700);
    if (k === 'wick') { Sound.play('relight'); Scene.setLamps(s); await Scene.wait(700); }
    Scene.setProps(s); ui();
  }

  async function shoot(target) {
    const you = s.turn === 'me', self = target === s.turn;
    say(you ? (self ? 'You turn the horn on yourself.' : 'You turn the horn on the Purser.') : (self ? 'The Purser turns the horn on itself.' : 'The Purser turns the horn on you.'));
    Sound.play('swivel'); await Scene.aim(target); Sound.play('wind'); await Scene.wind(s.turn);
    const r = Rules.fire(s, target); Scene.setProps(s);
    if (r.hot) {
      Sound.play('bolt');
      if (r.ground) { say(target === 'me' ? 'Charged. Your boots take it to ground.' : 'Charged. The Purser\'s boots take it to ground.'); await Scene.wait(1300); }
      else {
        Sound.play('glass'); if (target === 'me') Sound.deafen();
        const hit = Scene.bolt(target); Scene.setLamps(s); ui(); await hit; if (target === 'foe') Sound.play('gurgle');
        say(target === 'me' ? `Charged. You lose ${count(r.lost, 'lamp')}.` : `Charged. The Purser loses ${count(r.lost, 'lamp')}.`); await Scene.wait(1100);
      }
    } else {
      Sound.play('hollow'); if (r.pearl) setTimeout(() => Sound.play('pearl'), 250);
      say(r.again ? (you ? 'Hollow. You gain a pearl and go again.' : 'Hollow. The Purser gains a pearl and goes again.') : 'Hollow. Nothing happens.'); await Scene.wait(1200);
    }
    if (r.skipped) { say(s.turn === 'me' ? 'The Purser is still tied up. You go again.' : 'You are still tied up. The Purser goes again.'); await Scene.wait(1300); }
    Scene.setProps(s); ui(); await Scene.aim('none');
  }

  async function refill() {
    const r = Rules.load(s); Scene.setProps(s); ui();
    if (r.crushed) { say('The pressure rises. A lamp socket breaks on both sides.'); Sound.play('crush'); Scene.setLamps(s); await Scene.crush(); await Scene.wait(1200); }
    say(`Into the jar: ${mix()}.`); await Scene.lay(s.tube, Sound.play); await Scene.wait(1700); await Scene.stow(Sound.play);
    if (r.dealt.me.length || r.dealt.foe.length) { say(r.dealt.me.length ? `You get ${r.dealt.me.map(k => TOOLS[k].name.toLowerCase()).join(', ')}.` : 'Your side is full, so you get no tools.'); Sound.play('tool'); await Scene.setTools(s); await Scene.wait(1300); }
    if (s.turn === 'foe') { say('The Purser has fewer lamps, so it goes first.'); await Scene.wait(1200); }
    ui();
  }

  // Plays one dive. Resolves true if you win.
  async function play(dive) {
    s = Rules.start(dive, run.pearls); Scene.setDepth(dive.depth); $('tray').hidden = false; Scene.reset(); Scene.setLamps(s); Scene.setProps(s); await Scene.setTools(s); ui();
    while (s.me.lamps > 0 && s.foe.lamps > 0) {
      if (!s.tube.length) { await refill(); continue; }
      const who = s.turn; let a;
      if (who === 'me') { say(tally ? `Your turn. ${mix()}.` : 'Your turn.'); a = await (api.auto ? Rules.think(s, 'me') : myMove()); }
      else { ui(); await Scene.wait(900); a = Rules.think(s); }
      if (a.do === 'draw') { const k = Rules.draw(s, who); Sound.play('pearl'); say(who === 'me' ? `Two pearls buy you a ${TOOLS[k].name.toLowerCase()}.` : `The Purser buys a ${TOOLS[k].name.toLowerCase()}.`); await Scene.setTools(s); await Scene.wait(800); ui(); }
      else if (a.do === 'use') await useTool(who, a.tool);
      else if (a.do === 'hook') { const t = s[who].tools; t.splice(t.indexOf('hook'), 1); await useTool(who, a.tool, Rules.other(who)); }
      else await shoot(a.target);
    }
    await Scene.wait(500); return s.me.lamps > 0;
  }

  async function travel(up) { Sound.play(up ? 'rise' : 'descend'); await Scene.travel(up); }

  async function story(from) {
    run = { mode: 'story', dive: from, pearls: 0, haul: 0, wins: 0, lamps: 0 }; if (!from) save.time = 0;
    while (run.dive < DIVES.length) {
      const d = DIVES[run.dive]; await travel();
      await card(d.name, d.note, [['Load the jar']]);
      const t0 = Date.now(), won = await play(d); save.time = (save.time || 0) + Date.now() - t0;
      if (won) {
        run.pearls = s.me.pearls; run.dive++;
        if (run.dive < DIVES.length) { save.dive = run.dive; keep(); await card('Its lamps are out', `The Purser relights them, unhurried, and lets out more chain. You keep your ${count(run.pearls, 'pearl')}.`, [['Go deeper']]); }
      } else if (!await card('Lights out', `The Purser relights your lamps and waits. You can try ${d.name.toLowerCase()} again.`, [['Try again', true], ['Leave the table', false]])) return;
    }
    save.dive = 0; save.beaten = true; keep(); const h = payout(s.me.lamps, save.time);
    if (!await card('The third table is yours', `The Purser pushes ${h} pearls across the cloth. Surface with them, or stake them all on three more tables.`, [['Surface', true], [`Stake them for ${(h * 2).toLocaleString('en')}`, false]], h)) return long(h);
    await surface(h, 'The bell breaks the surface. The Purser unlatches the hatch for you, then settles back into its seat. It isn\'t coming up.');
  }

  async function surface(h, text) {
    const best = h > save.best; save.best = Math.max(save.best, h); keep(); await travel(true);
    await card('Daylight', `${text} You bring up ${h.toLocaleString('en')} pearls.${best ? ' That is your best haul.' : ''}`, [['Climb out']]);
  }

  // Three tables at a time. `stake` is what you already have on the cloth, if anything.
  async function long(stake = 0) {
    run = { mode: 'deep', dive: 0, pearls: 0, haul: stake, wins: 0 }; let kept = 0, ms = 0;
    for (; ;) {
      const d = Rules.deep(run.wins); await travel();
      await card(`Table ${run.wins % 3 + 1} of 3`, `${count(d.lamps, 'lamp')} each, ${count(d.tools, 'tool')} a load.` + (run.haul ? ` ${run.haul.toLocaleString('en')} pearls are at stake.` : ''), [['Load the jar']]);
      const t0 = Date.now(), won = await play(d); ms += Date.now() - t0;
      if (!won) { await card('Lights out', run.haul ? `Your ${run.haul.toLocaleString('en')} pearls stay on the sea floor.` : 'You go home with nothing.', [['Back to the surface']]); return; }
      run.wins++; run.pearls = s.me.pearls; kept += s.me.lamps;
      if (run.wins % 3) { await card('Its lamps are out', `${count(3 - run.wins % 3, 'table')} to go.`, [['Next table']]); continue; }
      run.haul = run.haul ? run.haul * 2 : payout(Math.min(5, kept), ms);
      if (await card('Surface or sink', `${run.haul.toLocaleString('en')} pearls in the net. Surface and keep them, or stake them all on three more tables.`, [['Surface', true], [`Stake them for ${(run.haul * 2).toLocaleString('en')}`, false]], run.haul)) return surface(run.haul, 'The bell breaks the surface.');
    }
  }

  const party = () => Party.run({ icons: () => icons, tally: () => tally });
  async function menu() {
    if (Party.invited()) { $('card').hidden = true; Scene.reset(); Scene.setLamps({ me: { lamps: 3, max: 3 }, foe: { lamps: 3, max: 3 } }); await party(); }
    for (; ;) {
      s = null; $('where').textContent = ''; Scene.reset(); Scene.setLamps({ me: { lamps: 3, max: 3 }, foe: { lamps: 3, max: 3 } });
      const c = [];
      if (save.dive) c.push([`Continue at ${DIVES[save.dive].name.toLowerCase()}`, 'on']);
      c.push([save.dive ? 'Start over' : 'Start the first dive', 'new']);
      if (save.beaten) c.push(['The long dive', 'deep']);
      c.push(['Shared table', 'party']);
      const pick = await card('Lampblack', 'You share a diving bell with the Purser, a brass suit worked by one small fish. Between you stands a storm jar, loaded with charged and hollow capsules in an order nobody knows. Keep your lamps lit longer than it does.' + (save.best ? ` Best haul: ${save.best.toLocaleString('en')} pearls.` : ''), c);
      if (pick === 'party') await party(); else if (pick === 'deep') await long(); else await story(pick === 'on' ? save.dive : 0);
    }
  }

  // ---- controls
  $('atme').onclick = () => act({ do: 'fire', target: 'me' }); $('atfoe').onclick = () => act({ do: 'fire', target: 'foe' });
  $('tally').onclick = e => { tally = !tally; e.target.textContent = tally ? 'Hide tally' : 'Show tally'; e.target.setAttribute('aria-pressed', tally); ui(); if (Party.active) Party.ui(); };
  $('mute').onclick = e => { muted = !muted; Sound.mute(muted); e.target.textContent = muted ? 'Unmute' : 'Mute'; e.target.setAttribute('aria-pressed', muted); };
  $('help').onclick = () => $('rules').showModal(); $('shut').onclick = () => $('rules').close();
  $('toollist').innerHTML = Object.entries({ ...TOOLS, screw: { name: 'Brass screw', does: 'Turns go round the other way. Shared table only.' } }).map(([k, t]) => `<div data-k="${k}"><dt>${t.name}</dt><dd>${t.does}</dd></div>`).join('');
  $('view').onclick = e => { const o = Scene.pick(e.clientX, e.clientY); if (!o) return; if (Party.active) { if (o.w === 'me') Party.tool(o.k); return; } if (o.w === 'me' && !hooking) chooseTool(o.k); else if (o.w === 'foe' && hooking && Rules.loot(s, 'me').includes(o.k)) chooseTool(o.k); else hint(o.k); };
  $('view').onmousemove = e => { const o = s && Scene.pick(e.clientX, e.clientY); $('view').style.cursor = o ? 'pointer' : ''; if (s) hint(o ? o.k : undefined); Scene.lift(o && o.w === 'me' ? o.i : -1); };
  addEventListener('keydown', e => {
    if (!waiting || $('rules').open || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 's' && !hooking) act({ do: 'fire', target: 'me' }); else if (k === 'p' && !hooking) act({ do: 'fire', target: 'foe' });
    else if (k === 'b' && !hooking && Rules.canDraw(s, 'me')) act({ do: 'draw' }); else if (k >= '1' && k <= '6') { const t = (hooking ? Rules.loot(s, 'me') : s.me.tools)[k - 1]; if (t) chooseTool(t); } else if (k === 'escape') { hooking = false; ui(); }
  });

  const api = window.Lampblack = { auto: false, get state() { return s; }, get run() { return run; } };
  // Let the title paint first: building the surfaces takes a moment.
  setTimeout(() => {
    try { Scene.init($('view')); icons = Scene.icons(); menu(); } catch (err) { console.error(err); $('choices').textContent = 'This game needs WebGL, and your browser could not start it.'; }
  }, 60);
}
