// Lampblack: every sound is synthesised here, no audio files.
const Sound = (() => {
  let ac, out, lp, noise, on = true, timer, beat = 0;
  function init() {
    if (ac) { ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    out = ac.createGain(); out.gain.value = on ? .8 : 0;
    lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000;
    lp.connect(out); out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Water pressing on the hull.
    const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = noise; n.loop = true; f.type = 'lowpass'; f.frequency.value = 170; g.gain.value = .22;
    n.connect(f).connect(g).connect(lp); n.start();
    timer = setInterval(pulse, 1300);
  }
  function tone(freq, dur, { type = 'sine', vol = .2, to = freq, at = 0, attack = .005 } = {}) {
    if (!ac) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(lp); o.start(t); o.stop(t + dur + .05);
  }
  function hiss(dur, { vol = .2, f = 1000, to = f, q = 1, at = 0, type = 'bandpass' } = {}) {
    if (!ac) return;
    const t = ac.currentTime + at, n = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = noise; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(b).connect(g).connect(lp); n.start(t, Math.random()); n.stop(t + dur + .05);
  }
  // The air pump keeps time; now and then a low reed or a hull groan answers it.
  const reeds = [98, 110, 130.8, 146.8, 196];
  function pulse() {
    if (document.hidden || ac.state !== 'running') return;
    beat++;
    tone(beat % 2 ? 62 : 52, .3, { vol: .2, to: 34 });
    hiss(.35, { vol: .035, f: 700, to: 300, at: .25 });
    if (beat % 4 === 0) {
      const f = reeds[Math.floor(Math.random() * reeds.length)];
      tone(f, 4.5, { type: 'triangle', vol: .05, attack: 1.4 }); tone(f * 1.006, 4.5, { type: 'triangle', vol: .04, attack: 1.8 });
    }
    if (Math.random() < .07) tone(70 + Math.random() * 40, 2.4, { type: 'sawtooth', vol: .035, to: 48, attack: .6 });
  }
  const fx = {
    clink: () => { tone(2100 + Math.random() * 500, .16, { vol: .09 }); tone(3300, .1, { vol: .04 }); },
    load: () => { hiss(.06, { vol: .3, f: 2400, q: 3 }); tone(190, .12, { type: 'square', vol: .07, to: 90 }); },
    swivel: () => { hiss(.5, { vol: .1, f: 500, to: 900, q: 6 }); tone(140, .5, { type: 'sawtooth', vol: .025, to: 180 }); },
    wind: () => { tone(80, 1.15, { type: 'sawtooth', vol: .06, to: 420, attack: .4 }); hiss(1.1, { vol: .03, f: 800, to: 5000, q: 4 }); },
    hollow: () => { tone(310, .12, { type: 'square', vol: .09, to: 120 }); tone(420, .5, { vol: .08, to: 900, at: .1 }); },
    bolt: () => { hiss(.5, { vol: .9, f: 3500, to: 200, q: .5 }); hiss(1.8, { vol: .5, f: 300, to: 60, type: 'lowpass' }); tone(120, .9, { type: 'square', vol: .2, to: 30 }); },
    glass: () => { for (let i = 0; i < 7; i++) tone(2400 + Math.random() * 3600, .25, { vol: .05, at: .05 + Math.random() * .35 }); hiss(.2, { vol: .2, f: 6000, at: .04 }); },
    pearl: () => { tone(880, .4, { vol: .08 }); tone(1320, .6, { vol: .07, at: .09 }); },
    tool: () => { hiss(.12, { vol: .16, f: 1500, q: 2 }); tone(520, .14, { type: 'triangle', vol: .1, to: 390 }); },
    relight: () => { hiss(.5, { vol: .12, f: 2500, to: 700 }); tone(330, .8, { type: 'triangle', vol: .1, to: 495 }); },
    gurgle: () => { for (let i = 0; i < 6; i++) tone(110 + Math.random() * 130, .14, { vol: .12, to: 280, at: i * .1 + Math.random() * .05 }); },
    crush: () => { tone(90, 2, { type: 'sawtooth', vol: .16, to: 30, attack: .3 }); hiss(1.6, { vol: .25, f: 200, to: 80, type: 'lowpass' }); fx.glass(); },
    descend: () => { tone(160, 2.6, { type: 'triangle', vol: .12, to: 45, attack: .4 }); hiss(2.6, { vol: .3, f: 1200, to: 150 }); },
    rise: () => { [196, 247, 294, 392].forEach((f, i) => tone(f, 2.6, { type: 'triangle', vol: .09, at: i * .3, attack: .3 })); },
  };
  function play(n) { if (ac && fx[n]) fx[n](); }
  function deafen() {
    if (!ac) return;
    const t = ac.currentTime;
    lp.frequency.cancelScheduledValues(t); lp.frequency.setValueAtTime(110, t + .35); lp.frequency.setValueAtTime(110, t + 1.5); lp.frequency.exponentialRampToValueAtTime(9000, t + 4);
  }
  function mute(m) { on = !m; if (out) out.gain.value = on ? .8 : 0; }
  return { init, play, deafen, mute };
})();
