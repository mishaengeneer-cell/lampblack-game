// Lampblack: online tables without an account. Browsers connect straight to the host's (WebRTC);
// the public PeerJS service only introduces them. Offers the same calls as a claude.ai room.
const Direct = (() => {
  const SRC = 'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.5/peerjs.min.js', SRI = 'sha512-XEKeWX+mI3Ov+tg2evDlVQFzVOIp4T8J3cNcCEPaEUGpxJV3eZaN8rHuvnFPvQpGJBHPmrozJDMpm2xcDvtmyQ==';
  const PREFIX = 'lampblack-bell-', SEATS = 8, LIMIT = 8192, QUIET = 40000;
  let lib;
  const library = () => lib = lib || new Promise((ok, no) => { const s = document.createElement('script'); s.src = SRC; s.integrity = SRI; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => { lib = null; s.remove(); no(Error('PeerJS did not load')); }; document.head.append(s); });
  const plain = o => o && typeof o === 'object' && !Array.isArray(o);

  async function join(name, host) {
    await library(); const peer = host ? new Peer(PREFIX + name) : new Peer(), all = new Map(), links = new Map(), subs = new Set(); let me, up = null, over = false;
    const entry = (id, presence) => ({ peer: id, presence, sameTab: id === me }), tell = (left = []) => subs.forEach(f => f({ peers: [...all.values()], left }));
    const send = (c, m) => { if (c.open) try { c.send(m); } catch { } }, cast = (m, but) => links.forEach((c, id) => { if (id !== but) send(c, m); });
    const gone = id => { const p = all.get(id); links.delete(id); if (!p || over) return; all.delete(id); if (host) cast({ bye: id }); tell([p]); };
    // A guest only ever speaks for itself, and can't claim to be the host.
    const fromGuest = (c, m) => { if (!plain(m)) return; if (m.bye) { c.close(); return gone(c.peer); } if (!plain(m.me) || JSON.stringify(m.me).length > LIMIT) return; const { host: _, lobby, g, ...p } = m.me; all.set(c.peer, entry(c.peer, p)); cast({ one: [c.peer, p] }, c.peer); tell(); };
    const fromHost = m => { if (!plain(m)) return; if (m.all) { for (const [id, p] of m.all) if (id !== me) all.set(id, entry(id, p)); } else if (m.one) { if (m.one[0] !== me) all.set(m.one[0], entry(...m.one)); } else if (m.bye) return m.bye === up.peer ? gone(up.peer) : gone(m.bye); else return; tell(); };
    const watch = (c, on) => { c.heard = Date.now(); c.on('data', m => { c.heard = Date.now(); on(m); }); c.on('close', () => gone(c.peer)); c.on('error', () => gone(c.peer)); };
    try {
      await new Promise((ok, no) => {
        const t = setTimeout(() => no(Error('timed out')), 20000), fin = f => x => { clearTimeout(t); f(x); };
        peer.on('error', e => { if (/unavailable|browser|network|server|ssl|invalid/.test(e.type || '')) fin(no)(e); });
        peer.on('open', id => {
          if (me) return; me = id; all.set(me, entry(me, {})); if (host) return fin(ok)();
          up = peer.connect(PREFIX + name, { reliable: true, serialization: 'json' }); watch(up, m => { fromHost(m); if (m && m.all) fin(ok)(); }); up.on('close', fin(no));
        });
        if (host) peer.on('connection', c => c.on('open', () => { if (links.size >= SEATS) return c.close(); links.set(c.peer, c); watch(c, m => fromGuest(c, m)); send(c, { all: [...all.values()].map(p => [p.peer, p.presence]) }); }));
      });
    } catch (e) { over = true; peer.destroy(); throw e; }
    peer.on('disconnected', () => { if (!over && host) setTimeout(() => { if (!over && !peer.destroyed) peer.reconnect(); }, 2000); }); // Lets new guests find the table again.
    const beat = setInterval(() => { const list = host ? [...links.values()] : [up]; for (const c of list) { send(c, { ping: 1 }); if (Date.now() - c.heard > QUIET) { c.close(); gone(c.peer); } } }, 4000);
    const bye = () => { if (host) cast({ bye: me }); else send(up, { bye: 1 }); }; addEventListener('pagehide', bye);
    return {
      peers: () => [...all.values()], onPeers: f => { subs.add(f); queueMicrotask(() => tell()); return () => subs.delete(f); },
      presence: async patch => { if (over) return; const o = { ...all.get(me).presence, ...patch }; for (const k in o) if (o[k] === null) delete o[k]; const p = JSON.parse(JSON.stringify(o)); all.set(me, entry(me, p)); host ? cast({ one: [me, p] }) : send(up, { me: p }); tell(); },
      leave: async () => { if (over) return; bye(); over = true; subs.clear(); clearInterval(beat); removeEventListener('pagehide', bye); setTimeout(() => peer.destroy(), 300); }
    };
  }
  // There is no list of open tables here: people come by link or by code.
  const lobby = { direct: true, join, peers: () => [], onPeers: () => () => { }, presence: async () => { } };
  return { lobby: () => typeof RTCPeerConnection === 'function' ? lobby : null };
})();
