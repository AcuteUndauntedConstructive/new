/* Top Dog Pomodoro: timer, split-flap board, wake lock, full screen, layout. */
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const app = $('#app');
  const MIN = 60000;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const isIOS = /iP(hone|od|ad)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const touch = matchMedia('(pointer: coarse)').matches;
  const standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;

  /* ---------- storage (may be missing; the app works without it) ---------- */
  const load = (k, d) => {
    try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? { ...d, ...v } : { ...d }; } catch (e) { return { ...d }; }
  };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } };
  const drop = (k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } };

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = load('td.set', { focus: 25, brk: 5, every: 30, jazz: true, vol: 60, sfx: true, vib: true, saver: false, calm: reduced, land: false, flip: false, scene: 0 });
  const saveS = () => save('td.set', S);

  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return ymd(d); };
  const D = load('td.day', { date: ymd(new Date()), n: 0, ms: 0, streak: 0, last: '' });
  function rollDay() { const t = ymd(new Date()); if (D.date !== t) { D.date = t; D.n = 0; D.ms = 0; save('td.day', D); } }
  const streak = () => (D.last === ymd(new Date()) || D.last === yesterday() ? D.streak : 0);
  function addFocus(ms, done) {
    rollDay();
    D.ms += Math.max(0, ms);
    if (done) {
      D.n += 1;
      const t = ymd(new Date());
      if (D.last !== t) { D.streak = D.last === yesterday() ? D.streak + 1 : 1; D.last = t; }
    }
    save('td.day', D);
  }

  /* ---------- lines for the dog (original copy) ---------- */
  const LINES = {
    idle: ['Ready when you are, boss. I keep the screen awake.', '25 minutes of focus, 5 of rest. Repeat until legendary.', 'Turn your phone sideways and tap start.'],
    start: ['Market is open. Phone face down.', 'Clock is running, boss. Show me the work.', 'First session. Make it count.'],
    focus: [
      "Top dogs don't wait for motivation. They start the timer.", 'Hustle quietly. Let the results bark.', 'One focused hour beats a distracted day.',
      'Phone face down. Ambition face up.', 'Compound interest works on skills too.', 'Study like the market opens at nine.',
      "You're not behind. You're building.", 'Small sessions. Big empire.', 'Close the tabs. Open the future.', 'Be the CEO of your GPA.',
      'Deadlines fear you. Act like it.', 'Every session is a deposit.', 'The grind is quiet. The payoff is loud.',
      'Future you is taking notes. Impress them.', 'Discipline is remembering what you want.', 'Bulls make moves. You make progress.',
    ],
    brk: [
      'Break time, boss. Stand up and stretch.', 'Hydrate. Top dogs drink water.', 'Look at something far away for 20 seconds.',
      'Rest is part of the strategy.', 'Roll your shoulders. Unclench your jaw.', 'Refill the coffee. Refuel the mind.',
      'Even top dogs nap. Briefly.', 'Breathe in for four, out for six.', 'Walk around. Good ideas like moving feet.',
    ],
  };

  /* ---------- run state ---------- */
  const st = { mode: 'idle', phase: 'focus', endsAt: 0, remain: S.focus * MIN, dur: S.focus * MIN, session: 1, runMs: 0, sceneAt: 0, wall: 0 };
  let lastSave = 0;
  function saveRun() {
    lastSave = Date.now();
    if (st.mode === 'idle') { drop('td.run'); return; }
    if (st.mode === 'running') st.remain = Math.max(0, st.endsAt - Date.now());
    save('td.run', { ...st, saved: Date.now() });
  }

  /* ---------- split-flap tiles ---------- */
  function Tile(el) {
    el.innerHTML = '<div class="t"><b></b></div><div class="b"><b></b></div><div class="t ft"><b></b></div><div class="b fb"><b></b></div>';
    const parts = [...el.children];
    const tx = parts.map((d) => d.firstChild);
    const ft = parts[2], fb = parts[3];
    let cur = '', token = 0, anims = [];
    const put = (a, b, c, d) => { tx[0].textContent = a; tx[1].textContent = b; tx[2].textContent = c; tx[3].textContent = d; };
    return {
      get value() { return cur; },
      set(ch, ms = 170) {
        if (ch === cur) return;
        const old = cur;
        cur = ch;
        const my = ++token;
        anims.forEach((a) => a.cancel());
        anims = [];
        if (!old || !ft.animate || S.calm) { put(ch, ch, ch, ch); return; }
        put(ch, old, old, ch);
        const a1 = ft.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)' }], { duration: ms, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'forwards' });
        const a2 = fb.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0deg)' }], { duration: ms * 1.15, delay: ms, easing: 'cubic-bezier(.2,.75,.3,1.2)', fill: 'backwards' });
        anims = [a1, a2];
        a2.finished.then(() => {
          if (my !== token) return;
          tx[1].textContent = ch; tx[2].textContent = ch;
          a1.cancel();
          anims = [];
        }).catch(() => {});
      },
    };
  }
  const tiles = [...document.querySelectorAll('.tile')].map(Tile);
  const board = $('#board');
  const fmt = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return String(Math.min(99, Math.floor(s / 60))).padStart(2, '0') + String(s % 60).padStart(2, '0'); };
  let shown = '', shuffling = 0;
  let titled = '';
  function showTime(ms, force) {
    const str = fmt(ms);
    const title = st.mode === 'idle' ? 'Top Dog Pomodoro' : `${str.slice(0, 2)}:${str.slice(2)} ${st.phase === 'focus' ? 'Focus' : 'Break'} · Top Dog`;
    if (title !== titled) {
      titled = title;
      document.title = title;
      board.setAttribute('aria-label', `${+str.slice(0, 2)} minutes ${+str.slice(2)} seconds left`);
    }
    if (str === shown && !force) return;
    shown = str;
    if (performance.now() < shuffling) return;
    tiles.forEach((t, i) => t.set(str[i], i === 3 ? 160 : 200));
  }
  function shuffle() {
    if (S.calm) return;
    shuffling = performance.now() + 1350;
    tiles.forEach((t, i) => {
      let n = 4 + i * 2;
      const step = () => {
        if (n-- > 0) {
          let d;
          do { d = String((Math.random() * 10) | 0); } while (d === t.value);
          t.set(d, 55);
          setTimeout(step, 78);
        } else t.set(shown[i] || '0', 150);
      };
      setTimeout(step, i * 70);
    });
  }

  /* ---------- scenes ---------- */
  const R = new TDScenes.Renderer($('#scene'));
  const SCN = TDScenes.names;
  let quality = 1, lastW = 0, lastH = 0;

  /* ---------- coins and confetti ---------- */
  const FX = (() => {
    const c = $('#fx'), x = c.getContext('2d');
    let w = 1, h = 1, k = 1, live = false;
    const parts = [];
    const COLORS = ['#f6b93b', '#5fe0c0', '#ff6fae', '#ffffff', '#8fb0ff'];
    const coin = document.createElement('canvas');
    function paintCoin() {
      const s = 64;
      coin.width = coin.height = s;
      const g = coin.getContext('2d');
      const grd = g.createRadialGradient(s * 0.38, s * 0.34, 2, s / 2, s / 2, s / 2);
      grd.addColorStop(0, '#fff3c4'); grd.addColorStop(0.5, '#f6c24e'); grd.addColorStop(1, '#c98a1c');
      g.fillStyle = grd; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 1, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(120,70,10,.55)'; g.lineWidth = 3; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 7, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(115,66,8,.8)'; g.font = '800 34px "Big Shoulders Display", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', s / 2, s / 2 + 2);
    }
    paintCoin();
    return {
      repaint: paintCoin,
      resize(W, H) { w = W; h = H; k = Math.min(window.devicePixelRatio || 1, 2); c.width = Math.round(w * k); c.height = Math.round(h * k); live = true; },
      coins() {
        const n = S.calm ? 18 : 64;
        for (let i = 0; i < n; i++) parts.push({ t: 0, x: Math.random() * w, y: -20 - Math.random() * h * 0.8, vx: (Math.random() - 0.5) * 50, vy: 40 + Math.random() * 120, r: 9 + Math.random() * 10, a: Math.random() * 6.3, va: 4 + Math.random() * 8, g: 240 });
      },
      confetti() {
        const n = S.calm ? 30 : 120;
        for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.7, v = 280 + Math.random() * 440;
          parts.push({ t: 1, x: w * 0.4, y: h * 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 4 + Math.random() * 5, a: Math.random() * 6.3, va: (Math.random() - 0.5) * 14, g: 520, c: COLORS[(Math.random() * COLORS.length) | 0] });
        }
      },
      step(dt) {
        if (!parts.length) { if (live) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); live = false; } return; }
        live = true;
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.clearRect(0, 0, c.width, c.height);
        x.setTransform(k, 0, 0, k, 0, 0);
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i];
          p.vy += p.g * dt;
          if (p.t) { p.vx *= 0.985; p.vy = Math.min(p.vy, 240); }
          p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
          if (p.y > h + 40) { parts.splice(i, 1); continue; }
          x.save();
          x.translate(p.x, p.y);
          if (p.t === 0) { x.scale(Math.max(0.08, Math.abs(Math.cos(p.a))), 1); x.drawImage(coin, -p.r, -p.r, p.r * 2, p.r * 2); }
          else { x.rotate(p.a); x.scale(1, Math.cos(p.a * 1.3)); x.fillStyle = p.c; x.fillRect(-p.r, -p.r * 0.45, p.r * 2, p.r * 0.9); }
          x.restore();
        }
      },
    };
  })();

  /* ---------- keep the screen awake ---------- */
  const Awake = (() => {
    let lock = null, want = false, vid = null, mode = 'off', busy = false;
    const pill = $('#awake'), txt = $('#awakeTxt');
    function ui() {
      pill.hidden = !want;
      pill.classList.toggle('warn', mode === 'off');
      txt.textContent = mode === 'off' ? 'Screen may sleep, tap to retry' : 'Screen stays on';
      pill.title = mode === 'video' ? 'Kept awake with a silent looping video' : mode === 'lock' ? 'Screen wake lock is active' : 'The browser refused to keep the screen on';
    }
    function startVid() {
      if (!vid) {
        vid = document.createElement('video');
        vid.muted = true; vid.loop = true; vid.playsInline = true;
        vid.setAttribute('muted', ''); vid.setAttribute('playsinline', ''); vid.setAttribute('aria-hidden', 'true');
        vid.src = 'assets/media/awake.mp4';
        vid.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none;z-index:-1';
        document.body.appendChild(vid);
      }
      try {
        const p = vid.play();
        if (p && p.then) p.then(() => { if (want && mode !== 'lock') { mode = 'video'; ui(); } }).catch(() => { if (mode !== 'lock') mode = 'off'; ui(); });
      } catch (e) { mode = 'off'; ui(); }
    }
    async function on() {
      want = true;
      if (busy) return;
      if ('wakeLock' in navigator && document.visibilityState === 'visible') {
        busy = true;
        try {
          if (!lock) {
            const l = await navigator.wakeLock.request('screen');
            lock = l;
            l.addEventListener('release', () => { if (lock === l) lock = null; if (mode === 'lock') mode = 'off'; ui(); });
          }
          busy = false;
          if (!want) { off(); return; }
          mode = 'lock';
          if (vid) vid.pause();
          ui();
          return;
        } catch (e) { busy = false; /* not allowed here: fall back to a silent looping video */ }
      }
      startVid();
      ui();
    }
    function off() {
      want = false;
      if (lock) { const l = lock; lock = null; l.release().catch(() => {}); }
      if (vid) vid.pause();
      mode = 'off';
      ui();
    }
    document.addEventListener('visibilitychange', () => { if (want && document.visibilityState === 'visible' && mode !== 'lock') on(); });
    pill.addEventListener('click', () => on());
    return { on, off, get mode() { return mode; } };
  })();

  /* ---------- full screen and landscape ---------- */
  const docEl = document.documentElement;
  const fsOK = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  function lockLand() {
    try { const p = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if (p && p.catch) p.catch(() => {}); } catch (e) { /* not supported */ }
  }
  function enterFS() {
    if (!fsOK) return;
    if (fsEl()) { lockLand(); return; }
    try {
      const r = docEl.requestFullscreen ? docEl.requestFullscreen({ navigationUI: 'hide' }) : docEl.webkitRequestFullscreen && docEl.webkitRequestFullscreen();
      if (r && r.then) r.then(lockLand).catch(() => {});
    } catch (e) { /* refused */ }
  }
  function exitFS() {
    try { const r = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen && document.webkitExitFullscreen(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* ignore */ }
  }
  function fsUI() {
    const on = !!fsEl();
    $('#bFull use').setAttribute('href', on ? '#i-unfull' : '#i-full');
    $('#bFull').setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
    setTimeout(layout, 120);
  }
  document.addEventListener('fullscreenchange', fsUI);
  document.addEventListener('webkitfullscreenchange', fsUI);
  if (!fsOK) $('#bFull').hidden = true;

  /* ---------- small UI helpers ---------- */
  let toastT = 0;
  function toast(msg, ms = 2800) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('on'), ms);
  }
  const banner = $('#banner');
  function showBanner(title, sub) {
    $('#bnTitle').textContent = title;
    $('#bnSub').textContent = sub;
    banner.classList.remove('on');
    void banner.offsetWidth;
    banner.classList.add('on');
  }
  const dogBox = $('#dogBox');
  function cheer() {
    dogBox.classList.remove('cheer');
    void dogBox.offsetWidth;
    dogBox.classList.add('cheer');
    setTimeout(() => dogBox.classList.remove('cheer'), 2200);
  }
  const bubble = $('#bubble'), qText = $('#qText'), qGhost = $('#qGhost');
  let sayStr = '', sayN = 0, sayAcc = 0, sayHide = 0, nextLine = 0;
  function say(text, ms = 16000) {
    sayStr = text;
    sayN = S.calm ? text.length : 0;
    sayAcc = 0;
    qText.textContent = text.slice(0, sayN);
    qGhost.textContent = text.slice(sayN);
    bubble.classList.add('show');
    sayHide = ms ? performance.now() + ms : 0;
  }

  /* ---------- ticker tape ---------- */
  const tape = $('#tape');
  let tapeX = 0, tapeW = 1, tapeAt = 0;
  const FUN = [['HUSTLE', 1], ['COFFEE', 1], ['SNOOZE', -1], ['DOOMSCROLL', -1], ['GPA', 1], ['DEADLINES', -1], ['NETWORK', 1], ['PROCRASTINATION', -1], ['AMBITION', 1], ['EXCUSES', -1]];
  function renderTape() {
    rollDay();
    const mins = Math.round(D.ms / MIN), sk = streak();
    const left = Math.max(1, Math.ceil((S.every * MIN - (st.runMs - st.sceneAt)) / MIN));
    const items = [
      ['TDOG', `${D.n} ${D.n === 1 ? 'session' : 'sessions'} today`, 1],
      ['FOCUS', `${mins >= 60 ? `${Math.floor(mins / 60)} h ` : ''}${mins % 60} min today`, 1],
      ['STREAK', `${sk} ${sk === 1 ? 'day' : 'days'}`, sk ? 1 : 0],
      ['SCENE', st.mode === 'idle' ? SCN[R.index] : `new view in ${left} min`, 0],
    ];
    for (const [s, dir] of FUN) items.push([s, `${dir > 0 ? '+' : '−'}${(Math.random() * 9 + 0.4).toFixed(2)}%`, dir]);
    const html = items.map(([s, v, dir]) => `<span><b>${s}</b>${v}${dir ? ` <i class="${dir > 0 ? 'u' : 'd'}">${dir > 0 ? '▲' : '▼'}</i>` : ''}</span>`).join('');
    tape.innerHTML = html + html;
    tapeW = Math.max(1, tape.scrollWidth / 2);
    tapeX = -((-tapeX) % tapeW);
    tapeAt = performance.now();
  }

  /* ---------- state changes ---------- */
  function modeUI() {
    const idle = st.mode === 'idle';
    app.classList.toggle('idle', idle);
    app.classList.toggle('run', st.mode === 'running');
    app.classList.toggle('paused', st.mode === 'paused');
    app.classList.toggle('ph-break', !idle && st.phase === 'break');
    $('#bPause use').setAttribute('href', st.mode === 'paused' ? '#i-play' : '#i-pause');
    $('#bPause').setAttribute('aria-label', st.mode === 'paused' ? 'Resume' : 'Pause');
    $('#phName').textContent = idle ? 'Ready' : st.mode === 'paused' ? 'Paused' : st.phase === 'focus' ? 'Focus' : 'Break';
    $('#phMeta').textContent = idle ? `${S.focus} min focus, ${S.brk} min break, on repeat` : st.phase === 'focus' ? `Session ${st.session}` : `Session ${st.session + 1} up next`;
    if (st.mode !== 'running') poke();
    endsUI();
  }
  function endsUI() {
    let t = '';
    if (st.mode === 'running') t = `until ${new Date(st.endsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
    else if (st.mode === 'paused') t = 'on hold';
    $('#ends').textContent = t;
  }
  function jazzUI() {
    $('#bMusic').setAttribute('aria-pressed', String(!!S.jazz));
    $('#bJazz').setAttribute('aria-pressed', String(!!S.jazz));
    $('#jazzTxt').textContent = S.jazz ? 'Lo-fi jazz on' : 'Lo-fi jazz off';
  }
  function setJazz(on) {
    S.jazz = on;
    saveS();
    TDSound.unlock();
    TDSound.music(on);
    jazzUI();
    if ($('#tJazz')) $('#tJazz').checked = on;
  }

  function start() {
    TDSound.unlock();
    TDSound.setVolume(S.vol / 100);
    if (S.jazz) TDSound.music(true);
    enterFS();
    Awake.on();
    rollDay();
    Object.assign(st, { mode: 'running', phase: 'focus', session: 1, dur: S.focus * MIN, runMs: 0, sceneAt: 0, wall: Date.now() });
    st.endsAt = Date.now() + st.dur;
    st.remain = st.dur;
    TDSound.setMood('focus');
    if (S.sfx) TDSound.chime('focus');
    modeUI();
    shuffle();
    say(pick(LINES.start));
    nextLine = performance.now() + 75000;
    saveRun();
    renderTape();
    rotAsked = false;
    rotPrompt();
    if (isIOS && !standalone && !fsOK) toast('Tip: Share, then Add to Home Screen, for true full screen', 5000);
  }
  function pause() {
    if (st.mode !== 'running') return;
    st.remain = Math.max(0, st.endsAt - Date.now());
    st.mode = 'paused';
    modeUI();
    saveRun();
  }
  function resume() {
    if (st.mode !== 'paused') return;
    st.endsAt = Date.now() + st.remain;
    st.wall = Date.now();
    st.mode = 'running';
    modeUI();
    saveRun();
    Awake.on();
  }
  function advance(live) {
    const at = st.endsAt;
    if (st.phase === 'focus') { addFocus(st.dur, true); st.phase = 'break'; st.dur = S.brk * MIN; }
    else { st.phase = 'focus'; st.dur = S.focus * MIN; st.session += 1; }
    st.endsAt = at + st.dur;
    TDSound.setMood(st.phase);
    modeUI();
    renderTape();
    saveRun();
    if (live) celebrate();
  }
  function celebrate() {
    const toBreak = st.phase === 'break';
    shuffle();
    if (S.sfx) TDSound.chime(toBreak ? 'break' : 'focus');
    if (S.vib && navigator.vibrate) { try { navigator.vibrate(toBreak ? [180, 90, 180] : [120, 60, 120, 60, 260]); } catch (e) { /* ignore */ } }
    if (toBreak) {
      showBanner(`Session ${st.session} closed`, `Take ${S.brk}. Stretch, sip water, look far away.`);
      FX.coins();
      say(pick(LINES.brk));
    } else {
      showBanner(`Session ${st.session}: back to it`, `${S.focus} minutes. Phone face down.`);
      FX.confetti();
      say(pick(LINES.focus));
    }
    nextLine = performance.now() + 75000;
    cheer();
  }
  function skip() {
    if (st.mode === 'idle') return;
    const now = Date.now();
    const left = st.mode === 'paused' ? st.remain : Math.max(0, st.endsAt - now);
    if (st.phase === 'focus') { addFocus(st.dur - left, false); st.phase = 'break'; st.dur = S.brk * MIN; }
    else { st.phase = 'focus'; st.dur = S.focus * MIN; st.session += 1; }
    if (st.mode === 'paused') st.remain = st.dur; else st.endsAt = now + st.dur;
    TDSound.setMood(st.phase);
    modeUI();
    renderTape();
    saveRun();
    shuffle();
    say(st.phase === 'break' ? 'Skipped ahead. Break time, boss.' : `Break skipped. Session ${st.session}, let's go.`, 9000);
  }
  function stop() {
    if (st.mode === 'idle') return;
    if (st.phase === 'focus') { const left = st.mode === 'paused' ? st.remain : Math.max(0, st.endsAt - Date.now()); addFocus(st.dur - left, false); }
    Object.assign(st, { mode: 'idle', phase: 'focus', dur: S.focus * MIN, remain: S.focus * MIN, session: 1 });
    Awake.off();
    TDSound.music(false);
    TDSound.setMood('focus');
    modeUI();
    renderTape();
    drop('td.run');
    shuffle();
    say(pick(LINES.idle), 0);
    $('#rotVeil').hidden = true;
  }
  function primary() {
    if (st.mode === 'idle') start();
    else if (st.mode === 'running') pause();
    else resume();
  }
  function setScene(i, auto) {
    R.show(i);
    S.scene = R.index;
    saveS();
    st.sceneAt = st.runMs;
    $('#selScene').value = String(R.index);
    toast(auto ? `New scene: ${SCN[R.index]}` : SCN[R.index]);
    renderTape();
  }
  const nextScene = (auto) => setScene(R.index + 1, auto);

  /* ---------- timer clock ---------- */
  function tickTimer() {
    if (st.mode !== 'running') return;
    const now = Date.now();
    const d = now - st.wall;
    st.wall = now;
    if (d > 0 && d < 6 * 3600 * 1000) st.runMs += d;
    let guard = 0;
    // Celebrate a change we see within a minute of it (timers in a hidden tab can run late).
    while (now >= st.endsAt && guard++ < 500) advance(now - st.endsAt < MIN);
    if (st.runMs - st.sceneAt >= S.every * MIN) nextScene(true);
    if (now - lastSave > 5000) saveRun();
  }
  setInterval(tickTimer, 1000);

  /* ---------- layout, rotation, canvas size ---------- */
  let rotAsked = false;
  function rotPrompt() {
    const portrait = window.innerHeight > window.innerWidth;
    $('#rotVeil').hidden = !(touch && portrait && !S.land && st.mode !== 'idle' && !rotAsked);
  }
  function sizeCanvases(w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const budget = (S.saver ? 0.5 : touch ? 1.0 : 2.4) * 1e6;
    quality = Math.max(0.5, Math.min(dpr, Math.sqrt(budget / Math.max(1, w * h))));
    R.size(w, h, quality, R.cur ? R.index : clamp(S.scene | 0, 0, SCN.length - 1));
    FX.resize(w, h);
  }
  let progW = 100;
  function layout() {
    const vw = window.innerWidth, vh = window.innerHeight;
    docEl.style.setProperty('--vw', `${vw}px`);
    docEl.style.setProperty('--vh', `${vh}px`);
    const rot = S.land && vh > vw;
    app.classList.toggle('rot', rot);
    app.classList.toggle('flip', rot && !!S.flip);
    const w = app.clientWidth, h = app.clientHeight;
    if (w !== lastW || h !== lastH) { lastW = w; lastH = h; sizeCanvases(w, h); renderTape(); }
    const box = $('#box');
    box.style.setProperty('--mx', `${-box.offsetLeft}px`);
    box.style.setProperty('--my', `${-box.offsetTop}px`);
    progW = $('#prog').clientWidth;
    rotPrompt();
  }
  let layoutT = 0;
  const relayout = () => { clearTimeout(layoutT); layoutT = setTimeout(layout, 80); };
  window.addEventListener('resize', relayout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 300));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', relayout);

  /* ---------- auto-hide controls while running ---------- */
  let lastPoke = performance.now();
  function poke() { lastPoke = performance.now(); app.classList.remove('calm'); }
  const sheetOpen = () => !$('#setVeil').hidden || !$('#stopVeil').hidden || !$('#rotVeil').hidden;

  /* ---------- frame loop ---------- */
  let last = performance.now(), sceneLast = last, frameN = 0, winN = 0, winSlow = 0, winT = 0;
  const fill = $('#fill'), head = $('#head');
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 0.1);
    last = now;
    frameN++;
    tickTimer();
    const remain = st.mode === 'running' ? st.endsAt - Date.now() : st.remain;
    showTime(remain);
    if (shuffling && now > shuffling) { shuffling = 0; showTime(remain, true); }
    const p = clamp(1 - remain / st.dur, 0, 1);
    fill.style.transform = `scaleX(${p.toFixed(4)})`;
    head.style.transform = `translateX(${(p * progW).toFixed(1)}px)`;

    if (!S.saver || frameN % 2 === 0) {
      const sdt = clamp((now - sceneLast) / 1000, 0, 0.12);
      sceneLast = now;
      const env = { speed: (S.calm ? 0.45 : 1) * (st.mode !== 'idle' && st.phase === 'break' ? 0.7 : 1), level: TDSound.level() };
      R.frame(now / 1000, sdt, env);
    }
    FX.step(dt);

    tapeX -= dt * (S.calm ? 22 : 40);
    if (-tapeX >= tapeW) tapeX += tapeW;
    tape.style.transform = `translate3d(${tapeX.toFixed(1)}px,0,0)`;
    if (now - tapeAt > 20000) renderTape();

    if (sayN < sayStr.length) {
      sayAcc += dt * 34;
      const n = Math.min(sayStr.length, Math.floor(sayAcc));
      if (n !== sayN) { sayN = n; qText.textContent = sayStr.slice(0, n); qGhost.textContent = sayStr.slice(n); }
    }
    if (sayHide && now > sayHide) { sayHide = 0; bubble.classList.remove('show'); }
    if (st.mode === 'running' && now > nextLine) { nextLine = now + 75000; say(pick(st.phase === 'focus' ? LINES.focus : LINES.brk)); }

    if (st.mode === 'running' && !sheetOpen() && now - lastPoke > 4500) app.classList.add('calm');

    // Drop drawing resolution on phones that can't keep up.
    if (!document.hidden) {
      winT += dt; winN++;
      if (dt > 0.03) winSlow++;
      if (winT > 4) {
        if (winSlow / winN > 0.4 && quality > 0.7) { quality = Math.max(0.6, quality * 0.8); R.size(lastW, lastH, quality); }
        winT = 0; winN = 0; winSlow = 0;
      }
    }
  }

  /* ---------- settings ---------- */
  const LIM = { focus: [5, 90], brk: [1, 30], every: [5, 120] };
  function statLine() {
    rollDay();
    const mins = Math.round(D.ms / MIN), sk = streak();
    $('#statLine').textContent = `Today: ${D.n} ${D.n === 1 ? 'session' : 'sessions'}, ${mins} min focused${sk ? `, ${sk}-day streak` : ''}`;
  }
  function syncSet() {
    $('#oFocus').textContent = `${S.focus} min`;
    $('#oBrk').textContent = `${S.brk} min`;
    $('#oEvery').textContent = `${S.every} min`;
    $('#tJazz').checked = !!S.jazz;
    $('#rVol').value = S.vol;
    $('#tSfx').checked = !!S.sfx;
    $('#tVib').checked = !!S.vib;
    $('#tSaver').checked = !!S.saver;
    $('#tCalm').checked = !!S.calm;
    $('#tLand').checked = !!S.land;
    $('#tFlip').checked = !!S.flip;
    $('#rowFlip').hidden = !S.land;
    $('#selScene').value = String(R.index);
    statLine();
  }
  $('#selScene').innerHTML = SCN.map((n, i) => `<option value="${i}">${n}</option>`).join('');
  $('#rowVib').hidden = !('vibrate' in navigator);
  $('#iosNote').hidden = !(isIOS && !standalone);
  $('#keysNote').hidden = touch;

  function openSet() { syncSet(); $('#setVeil').hidden = false; poke(); }
  function closeSet() { $('#setVeil').hidden = true; poke(); }
  $('#bSet').addEventListener('click', openSet);
  $('#setClose').addEventListener('click', closeSet);
  $('#setVeil').addEventListener('click', (e) => { if (e.target.id === 'setVeil') closeSet(); });
  document.querySelectorAll('.step button').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.k, [lo, hi] = LIM[k];
    let v = S[k] + Number(b.dataset.d);
    if (k === 'focus' && S[k] < 10 && Number(b.dataset.d) > 0) v = 10;
    S[k] = clamp(v, lo, hi);
    saveS();
    syncSet();
    if (st.mode === 'idle') { st.dur = st.remain = S.focus * MIN; modeUI(); }
    else if (k !== 'every') toast('Applies from the next phase');
  }));
  $('#tJazz').addEventListener('change', (e) => setJazz(e.target.checked));
  $('#rVol').addEventListener('input', (e) => { S.vol = Number(e.target.value); TDSound.setVolume(S.vol / 100); saveS(); });
  $('#tSfx').addEventListener('change', (e) => { S.sfx = e.target.checked; saveS(); if (S.sfx) TDSound.chime('tap'); });
  $('#tVib').addEventListener('change', (e) => { S.vib = e.target.checked; saveS(); if (S.vib && navigator.vibrate) navigator.vibrate(60); });
  $('#tSaver').addEventListener('change', (e) => { S.saver = e.target.checked; saveS(); lastW = 0; layout(); });
  $('#tCalm').addEventListener('change', (e) => { S.calm = e.target.checked; saveS(); });
  $('#tLand').addEventListener('change', (e) => { S.land = e.target.checked; saveS(); $('#rowFlip').hidden = !S.land; layout(); });
  $('#tFlip').addEventListener('change', (e) => { S.flip = e.target.checked; saveS(); layout(); });
  $('#selScene').addEventListener('change', (e) => setScene(Number(e.target.value), false));
  $('#bReset').addEventListener('click', () => { D.n = 0; D.ms = 0; save('td.day', D); statLine(); renderTape(); });

  /* ---------- buttons and keys ---------- */
  $('#bStart').addEventListener('click', start);
  $('#bPause').addEventListener('click', primary);
  $('#bSkip').addEventListener('click', skip);
  $('#bStop').addEventListener('click', () => { $('#stopVeil').hidden = false; poke(); });
  $('#stopNo').addEventListener('click', () => { $('#stopVeil').hidden = true; });
  $('#stopYes').addEventListener('click', () => { $('#stopVeil').hidden = true; stop(); });
  $('#bJazz').addEventListener('click', () => setJazz(!S.jazz));
  $('#bMusic').addEventListener('click', () => setJazz(!S.jazz));
  $('#bScene').addEventListener('click', () => nextScene(false));
  $('#bMini').addEventListener('click', () => {
    const on = !app.classList.contains('mini');
    app.classList.toggle('mini', on);
    $('#bMini').setAttribute('aria-pressed', String(on));
    layout();
  });
  $('#bFull').addEventListener('click', () => (fsEl() ? exitFS() : enterFS()));
  $('#rotYes').addEventListener('click', () => { S.land = true; saveS(); rotAsked = true; layout(); });
  $('#rotNo').addEventListener('click', () => { rotAsked = true; rotPrompt(); });

  // A tap anywhere wakes the controls. Hidden controls ignore that first tap: phones
  // aim the click they synthesise after touchend at whatever is visible by then.
  // After a reload, sound and full screen wait for the first real gesture (touchend, click or a key).
  let needGesture = false, revealAt = 0;
  function gesture() {
    if (!needGesture) return;
    needGesture = false;
    TDSound.unlock();
    if (S.jazz && st.mode !== 'idle') TDSound.music(true);
    enterFS();
    Awake.on();
  }
  app.addEventListener('click', (e) => {
    gesture();
    if (revealAt && performance.now() - revealAt < 800) { e.stopPropagation(); e.preventDefault(); }
    revealAt = 0;
  }, true);
  app.addEventListener('touchend', gesture, { passive: true });
  app.addEventListener('pointerdown', () => {
    revealAt = app.classList.contains('calm') ? performance.now() : 0;
    poke();
  }, { passive: true });
  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') poke(); }, { passive: true });
  window.addEventListener('keydown', (e) => {
    poke();
    if (e.key !== 'Escape') gesture();
    if (e.target.closest && e.target.closest('input, select, textarea')) return;
    if (e.key === 'Escape') { $('#setVeil').hidden = true; $('#stopVeil').hidden = true; return; }
    if (sheetOpen() || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'enter') { if (e.target.tagName === 'BUTTON') return; e.preventDefault(); primary(); }
    else if (k === 's' || k === 'arrowright') skip();
    else if (k === 'n') nextScene(false);
    else if (k === 'm') setJazz(!S.jazz);
    else if (k === 'f') (fsEl() ? exitFS() : enterFS());
  });

  /* ---------- boot: pick up a run after a reload or a republish ---------- */
  function boot(data) {
    let r = data && data.st && data.st.mode && data.st.mode !== 'idle' ? data.st : null;
    if (!r) { const s = load('td.run', {}); if (s.mode && s.mode !== 'idle' && Date.now() - (s.saved || 0) < 15 * MIN) r = s; }
    if (r) {
      for (const k of ['mode', 'phase', 'endsAt', 'remain', 'dur', 'session', 'runMs', 'sceneAt']) if (r[k] !== undefined) st[k] = r[k];
      st.wall = Date.now();
      needGesture = true;
      if (st.mode === 'running') Awake.on();
      toast('Back on the clock. Tap anywhere for full screen and music', 5000);
    } else {
      st.dur = st.remain = S.focus * MIN;
    }
    layout();
    showTime(st.mode === 'running' ? st.endsAt - Date.now() : st.remain, true);
    modeUI();
    jazzUI();
    renderTape();
    TDSound.setVolume(S.vol / 100);
    TDSound.setMood(st.phase);
    say(st.mode === 'idle' ? LINES.idle[0] : pick(st.phase === 'focus' ? LINES.focus : LINES.brk), st.mode === 'idle' ? 0 : 16000);
    nextLine = performance.now() + 75000;
    requestAnimationFrame((t) => { last = sceneLast = t; frame(t); });
  }
  if (window.claude && window.claude.hot && window.claude.hot.snapshot) {
    window.claude.hot.snapshot(() => ({ st: { ...st, remain: st.mode === 'running' ? Math.max(0, st.endsAt - Date.now()) : st.remain } }));
  }
  // Fonts painted into canvases: repaint once they arrive.
  if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load('40px Yellowtail'), document.fonts.load('800 30px "Big Shoulders Display"')]).then(() => {
      FX.repaint();
      if (R.index === 1) R.rebuild();
    }).catch(() => {});
  }
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(boot);
  else boot((window.claude && window.claude.hot && window.claude.hot.data) || {});
})();
