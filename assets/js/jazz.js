/* Top Dog Pomodoro: procedural lo-fi jazz and phase chimes (Web Audio).
   Rhodes-style FM keys with smooth voice leading, a walking-ish bass,
   swung boom-bap drums, vinyl crackle and the odd vibraphone phrase.
   Breaks switch to a slower, drumless "chill" groove. */
(() => {
  'use strict';
  let ctx = null, master = null, musicBus = null, sfxBus = null, analyser = null, wow = null, noiseBuf = null, crackleBuf = null, levelData = null;
  let sess = null, timer = 0, nextBar = 0, prog = null, progLeft = 0, prev = null;
  let playing = false, mood = 'focus', vol = 0.6, unlocked = false;

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const SWING = 0.63;

  // Chord colours: intervals above the root for a 4-note rootless voicing.
  const Q = {
    maj9: [4, 7, 11, 14],
    m9: [3, 7, 10, 14],
    m11: [3, 10, 14, 17],
    13: [4, 10, 14, 21],
    '7b9': [4, 10, 13, 19],
    sus: [5, 10, 14, 19],
  };
  // Four-bar loops (bass roots in octave 2).
  const PROGS = [
    [[43, 'm9'], [36, '13'], [41, 'maj9'], [38, 'm9']],
    [[41, 'maj9'], [40, 'm9'], [38, 'm9'], [36, 'maj9']],
    [[36, 'maj9'], [45, 'm9'], [38, 'm9'], [43, '13']],
    [[39, 'maj9'], [36, 'm9'], [41, 'm9'], [46, '13']],
    [[44, 'maj9'], [43, '7b9'], [36, 'm9'], [46, 'sus']],
    [[38, 'm11'], [43, '13'], [36, 'maj9'], [45, '7b9']],
  ];
  // Keys comping: [eighth index, length in eighths]
  const COMP = [
    [[0, 8]],
    [[0, 3], [3, 5]],
    [[0, 5], [5, 3]],
    [[1, 4], [6, 2]],
    [[0, 2], [3, 3], [6, 2]],
  ];

  function voice(root, q, last) {
    const pcs = Q[q].map((i) => (root + i) % 12);
    const opts = pcs.map((pc) => { const a = []; for (let m = 55; m <= 75; m++) if (m % 12 === pc) a.push(m); return a; });
    let best = null, cost = Infinity;
    const acc = [];
    (function rec(i) {
      if (i === opts.length) {
        const s = acc.slice().sort((a, b) => a - b);
        if (s[3] - s[0] > 15) return;
        let c = 0;
        if (last) for (let j = 0; j < 4; j++) c += Math.abs(s[j] - last[j]);
        else c = Math.abs((s[0] + s[3]) / 2 - 64);
        for (let j = 1; j < 4; j++) if (s[j] === s[j - 1]) c += 50;
        if (s[1] - s[0] === 1) c += 4;
        if (c < cost) { cost = c; best = s; }
        return;
      }
      for (const m of opts[i]) { acc.push(m); rec(i + 1); acc.pop(); }
    })(0);
    return best || pcs.map((pc) => 60 + pc).sort((a, b) => a - b);
  }

  function makeNoise(sec) {
    const len = (ctx.sampleRate * sec) | 0, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function makeCrackle(sec) {
    const len = (ctx.sampleRate * sec) | 0, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] += (Math.random() * 2 - 1) * 0.01;
      if (Math.random() < 0.0003) {
        const amp = 0.15 + Math.random() * 0.55, n = 16 + ((Math.random() * 50) | 0);
        for (let j = 0; j < n && i + j < len; j++) d[i + j] += (Math.random() * 2 - 1) * amp * Math.exp(-j / 7);
      }
    }
    return b;
  }
  function makeImpulse(sec, decay) {
    const len = (ctx.sampleRate * sec) | 0, b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC({ latencyHint: 'playback' }); } catch (e) { try { ctx = new AC(); } catch (e2) { return false; } }
    master = ctx.createGain();
    master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.008; comp.release.value = 0.3;
    master.connect(comp);
    comp.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0;
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    levelData = new Uint8Array(analyser.fftSize);
    musicBus.connect(analyser);
    musicBus.connect(master);
    // Chimes get a small echo so they ring out
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.85;
    const echo = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain();
    echo.delayTime.value = 0.3; fb.gain.value = 0.28; wet.gain.value = 0.35;
    sfxBus.connect(master);
    sfxBus.connect(echo); echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(master);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.33;
    wow = ctx.createGain();
    wow.gain.value = 7;
    lfo.connect(wow);
    lfo.start();
    noiseBuf = makeNoise(2);
    crackleBuf = makeCrackle(5);
    return true;
  }

  function resume() {
    if (!ctx) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (!unlocked) {
      unlocked = true;
      try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch (e) { /* ignore */ }
    }
  }

  /* One "session" of the band: its own filters so stopping kills pending notes. */
  function newSession() {
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(musicBus);
    const keys = ctx.createBiquadFilter(); keys.type = 'lowpass'; keys.frequency.value = 2600; keys.Q.value = 0.4; keys.connect(out);
    const bass = ctx.createBiquadFilter(); bass.type = 'lowpass'; bass.frequency.value = 900; bass.connect(out);
    const drums = ctx.createBiquadFilter(); drums.type = 'lowpass'; drums.frequency.value = 8000; drums.connect(out);
    const rev = ctx.createConvolver(); rev.buffer = makeImpulse(2.6, 2.4);
    const send = ctx.createGain(); send.gain.value = 0.35;
    const revOut = ctx.createGain(); revOut.gain.value = 0.4;
    send.connect(rev); rev.connect(revOut); revOut.connect(out);
    const crackle = ctx.createBufferSource(); crackle.buffer = crackleBuf; crackle.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const cg = ctx.createGain(); cg.gain.value = 0.3;
    crackle.connect(hp); hp.connect(cg); cg.connect(out);
    crackle.start();
    return { out, keys, bass, drums, send, crackle };
  }

  function ep(S, t, m, v, dur) {
    const f = mtof(m);
    const c = ctx.createOscillator(), mo = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    c.frequency.value = f; mo.frequency.value = f;
    mg.gain.setValueAtTime(f * 1.4, t);
    mg.gain.exponentialRampToValueAtTime(f * 0.18, t + 0.9);
    mo.connect(mg); mg.connect(c.frequency);
    wow.connect(c.detune);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.008);
    g.gain.exponentialRampToValueAtTime(v * 0.4, t + 0.6);
    g.gain.setTargetAtTime(0.0001, t + Math.max(0.7, dur), 0.35);
    c.connect(g); g.connect(S.keys); g.connect(S.send);
    const end = t + Math.max(0.7, dur) + 1.8;
    c.start(t); mo.start(t); c.stop(end); mo.stop(end);
    c.onended = () => { try { wow.disconnect(c.detune); } catch (e) { /* already gone */ } };
  }

  function bass(S, t, m, v, dur) {
    const f = mtof(m);
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), g2 = ctx.createGain();
    o.frequency.value = f;
    o2.type = 'triangle'; o2.frequency.value = f; g2.gain.value = 0.45;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(v * 0.55, t + 0.25);
    g.gain.setTargetAtTime(0.0001, t + Math.max(0.26, dur), 0.08);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(S.bass);
    const end = t + Math.max(0.26, dur) + 0.6;
    o.start(t); o2.start(t); o.stop(end); o2.stop(end);
  }

  function kick(S, t, v) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.11);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    o.connect(g); g.connect(S.drums);
    o.start(t); o.stop(t + 0.4);
  }

  function snare(S, t, v) {
    const n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noiseBuf;
    bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.7;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    n.connect(bp); bp.connect(g); g.connect(S.drums);
    n.start(t, Math.random()); n.stop(t + 0.22);
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(210, t);
    o.frequency.exponentialRampToValueAtTime(160, t + 0.08);
    og.gain.setValueAtTime(v * 0.6, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(og); og.connect(S.drums);
    o.start(t); o.stop(t + 0.12);
  }

  function hat(S, t, v) {
    const n = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noiseBuf;
    hp.type = 'highpass'; hp.frequency.value = 5200;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(hp); hp.connect(g); g.connect(S.drums);
    n.start(t, Math.random() * 1.5); n.stop(t + 0.06);
  }

  function vibe(S, t, m, v) {
    const f = mtof(m);
    const c = ctx.createOscillator(), mo = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    c.frequency.value = f; mo.frequency.value = f * 4;
    mg.gain.setValueAtTime(f * 0.6, t);
    mg.gain.exponentialRampToValueAtTime(f * 0.02, t + 0.4);
    mo.connect(mg); mg.connect(c.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    c.connect(g); g.connect(S.keys); g.connect(S.send);
    c.start(t); mo.start(t); c.stop(t + 1.7); mo.stop(t + 1.7);
  }

  function scheduleBar(t0) {
    const S = sess;
    if (!prog || progLeft <= 0) { prog = pick(PROGS); progLeft = 8; }
    const ci = (8 - progLeft) % 4;
    progLeft--;
    const [root, q] = prog[ci];
    const nextRoot = prog[(ci + 1) % 4][0];
    const chill = mood === 'break';
    const beat = 60 / (chill ? 66 : 74);
    const at = (e) => t0 + Math.floor(e / 2) * beat + (e % 2 ? beat * SWING : 0) + (Math.random() - 0.5) * 0.012;
    const v = voice(root, q, prev);
    prev = v;
    for (const [e, len] of chill ? [[0, 8]] : pick(COMP)) {
      const t = at(e), roll = Math.random() < 0.6;
      v.forEach((m, i) => ep(S, t + (roll ? i * 0.014 : 0), m, (chill ? 0.07 : 0.085) * (0.85 + Math.random() * 0.3), len * beat / 2));
    }
    const b = root < 36 ? root + 12 : root;
    bass(S, at(0), b, 0.5, beat * 1.6);
    if (!chill) {
      bass(S, at(4), Math.random() < 0.6 ? b + 7 : b + 12, 0.38, beat * 1.2);
      if (Math.random() < 0.55) { const ap = nextRoot + (Math.random() < 0.5 ? -1 : 1); bass(S, at(7), ap < 36 ? ap + 12 : ap, 0.3, beat * 0.45); }
      kick(S, at(0), 0.85);
      if (Math.random() < 0.7) kick(S, at(5), 0.55);
      if (Math.random() < 0.25) kick(S, at(3), 0.4);
      snare(S, at(2), 0.3);
      snare(S, at(6), 0.32);
      if (Math.random() < 0.2) snare(S, at(7), 0.07);
      for (let e = 0; e < 8; e++) if (Math.random() < 0.94) hat(S, at(e), e % 2 ? 0.035 : 0.06);
    } else {
      bass(S, at(4), b + 7, 0.3, beat * 1.8);
      for (let e = 0; e < 8; e += 2) hat(S, at(e), 0.018);
    }
    if (Math.random() < (chill ? 0.3 : 0.45)) {
      const tones = Q[q].map((i) => { let m = root + i; while (m < 69) m += 12; while (m > 84) m -= 12; return m; });
      [1, 2, 3, 4, 5, 6].filter(() => Math.random() < 0.38).slice(0, 3).forEach((e) => vibe(S, at(e), pick(tones), 0.045 + Math.random() * 0.03));
    }
    return 4 * beat;
  }

  function tick() {
    if (!playing || !sess) return;
    const ahead = document.hidden ? 2.6 : 0.7;
    while (nextBar < ctx.currentTime + ahead) {
      if (nextBar < ctx.currentTime) nextBar = ctx.currentTime + 0.05;
      nextBar += scheduleBar(nextBar);
    }
  }

  function ramp(param, to, sec) {
    const n = ctx.currentTime;
    param.cancelScheduledValues(n);
    param.setValueAtTime(param.value, n);
    param.linearRampToValueAtTime(to, n + sec);
  }

  function music(on) {
    if (!init()) return false;
    resume();
    if (navigator.audioSession) { try { navigator.audioSession.type = on ? 'playback' : 'auto'; } catch (e) { /* ignore */ } }
    if (on && !playing) {
      playing = true;
      sess = newSession();
      prev = null; prog = null;
      nextBar = ctx.currentTime + 0.15;
      ramp(musicBus.gain, vol, 0.3);
      ramp(sess.out.gain, 1, 1.4);
      clearInterval(timer);
      timer = setInterval(tick, 100);
      tick();
    } else if (!on && playing) {
      playing = false;
      clearInterval(timer);
      const old = sess;
      sess = null;
      ramp(old.out.gain, 0, 0.5);
      setTimeout(() => { try { old.crackle.stop(); old.out.disconnect(); } catch (e) { /* ignore */ } }, 900);
    }
    return true;
  }

  function bell(t, m, v, len) {
    const f = mtof(m);
    const c = ctx.createOscillator(), mo = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    c.frequency.value = f; mo.frequency.value = f * 3.5;
    mg.gain.setValueAtTime(f * 1.8, t);
    mg.gain.exponentialRampToValueAtTime(f * 0.04, t + len * 0.6);
    mo.connect(mg); mg.connect(c.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    c.connect(g); g.connect(sfxBus);
    c.start(t); mo.start(t); c.stop(t + len + 0.05); mo.stop(t + len + 0.05);
  }

  /* kind: 'break' = focus finished, 'focus' = break finished, 'tap' = small tick */
  function chime(kind) {
    if (!init()) return;
    resume();
    const t = ctx.currentTime + 0.05;
    // Duck the band under the phase chime so the change is unmistakable.
    if (kind !== 'tap' && playing) {
      const g = musicBus.gain;
      g.cancelScheduledValues(t - 0.05);
      g.setValueAtTime(g.value, t - 0.05);
      g.linearRampToValueAtTime(vol * 0.35, t + 0.05);
      g.setValueAtTime(vol * 0.35, t + 1.6);
      g.linearRampToValueAtTime(vol, t + 3.4);
    }
    if (kind === 'break') [72, 76, 79, 83, 88].forEach((m, i) => bell(t + i * 0.13, m, 0.3 - i * 0.03, 2.4));
    else if (kind === 'focus') { bell(t, 79, 0.32, 1.8); bell(t + 0.22, 84, 0.32, 2); bell(t + 0.44, 91, 0.14, 2.4); }
    else bell(t, 84, 0.08, 0.8);
  }

  function level() {
    if (!playing || !analyser) return 0;
    analyser.getByteTimeDomainData(levelData);
    let s = 0;
    for (let i = 0; i < levelData.length; i += 4) { const v = (levelData[i] - 128) / 128; s += v * v; }
    return Math.min(1, Math.sqrt(s / (levelData.length / 4)) * 5);
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx && (playing || ctx.state === 'interrupted')) resume(); });

  window.TDSound = {
    unlock() { if (init()) resume(); },
    music,
    chime,
    level,
    setMood(m) { mood = m === 'break' ? 'break' : 'focus'; },
    setVolume(v) { vol = Math.max(0, Math.min(1, v)); if (ctx && playing) ramp(musicBus.gain, vol, 0.3); },
    get playing() { return playing; },
    get available() { return !!(window.AudioContext || window.webkitAudioContext); },
  };
})();
