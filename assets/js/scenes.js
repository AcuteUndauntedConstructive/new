/* Top Dog Pomodoro: animated background scenes.
   Every scene paints the whole canvas each frame. Heavy static parts are
   painted once per resize into off-screen layers, so phones stay cool.
   Scenes keep their focal art at the top, the edges and the bottom strip,
   because the split-flap board covers the middle of the screen. */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (t) => t * t * (3 - 2 * t);
  const rng = (seed) => {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  };
  const canvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  };
  const layer = (w, h, k, paint) => {
    const c = canvas(w * k, h * k);
    const x = c.getContext('2d');
    x.scale(k, k);
    paint(x, w, h);
    return c;
  };
  const lin = (x, x0, y0, x1, y1, stops) => {
    const g = x.createLinearGradient(x0, y0, x1, y1);
    for (const [o, c] of stops) g.addColorStop(o, c);
    return g;
  };
  const rad = (x, cx, cy, r0, r1, stops) => {
    const g = x.createRadialGradient(cx, cy, r0, cx, cy, r1);
    for (const [o, c] of stops) g.addColorStop(o, c);
    return g;
  };
  const glow = (r, rgb, core = 0.2) => layer(r * 2, r * 2, 1, (x) => {
    x.fillStyle = rad(x, r, r, 0, r, [[0, `rgba(${rgb},1)`], [core, `rgba(${rgb},.45)`], [1, `rgba(${rgb},0)`]]);
    x.fillRect(0, 0, r * 2, r * 2);
  });
  const glyph = (ch, size, color, font) => {
    const s = Math.ceil(size * 1.5);
    const c = canvas(s, s);
    const x = c.getContext('2d');
    x.fillStyle = color;
    x.font = font.replace('#', size);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(ch, s / 2, s / 2);
    return c;
  };
  const rr = (x, a, b, w, h, r) => {
    x.beginPath();
    if (x.roundRect) x.roundRect(a, b, w, h, r);
    else x.rect(a, b, w, h);
  };

  /* A row of buildings. Taller at the screen edges when o.edge > 0. */
  function skyline(x, R, o) {
    let px = -R() * o.wMax;
    while (px < o.w) {
      const bw = o.wMin + R() * (o.wMax - o.wMin);
      const e = Math.abs(((px + bw / 2) / o.w) * 2 - 1);
      const bh = (o.min + R() * (o.max - o.min)) * (1 - (o.edge || 0) * 0.62 * (1 - e));
      const top = o.base - bh;
      x.fillStyle = o.color;
      x.fillRect(px, top, bw + 0.5, o.h - top);
      const v = R();
      if (v < 0.16) {
        x.fillRect(px + bw * 0.18, top - bh * 0.07, bw * 0.64, bh * 0.07 + 1);
        x.fillRect(px + bw * 0.34, top - bh * 0.13, bw * 0.32, bh * 0.06 + 1);
      } else if (v < 0.28 && o.spires) {
        x.beginPath();
        x.moveTo(px + bw * 0.38, top);
        x.lineTo(px + bw * 0.5, top - bh * 0.3);
        x.lineTo(px + bw * 0.62, top);
        x.fill();
        if (o.lights) o.lights.push([px + bw * 0.5, top - bh * 0.3]);
      } else if (v < 0.42) {
        x.fillRect(px + bw * 0.68, top - bh * 0.14, 1.6, bh * 0.14);
        if (o.lights) o.lights.push([px + bw * 0.68 + 0.8, top - bh * 0.14]);
      }
      if (o.glint) {
        x.fillStyle = lin(x, px, 0, px + bw, 0, [[0, 'rgba(255,190,120,0)'], [1, 'rgba(255,190,120,.3)']]);
        x.fillRect(px, top, bw, o.h - top);
      }
      if (o.win) {
        const cw = o.cell, ch = o.cell * 1.4;
        for (let wy = top + ch * 0.7; wy < o.base - ch * 0.6; wy += ch) {
          for (let wx = px + cw * 0.55; wx < px + bw - cw * 0.9; wx += cw) {
            if (R() < o.winP) {
              x.globalAlpha = o.winA[0] + R() * (o.winA[1] - o.winA[0]);
              x.fillStyle = o.win[(R() * o.win.length) | 0];
              x.fillRect(wx, wy, cw * 0.5, ch * 0.52);
            }
          }
        }
        x.globalAlpha = 1;
      }
      px += bw + (R() < 0.35 ? R() * o.gap : 0);
    }
  }

  /* ---------- 1. Wall Street, after hours ---------- */
  function bull(w, h, k) {
    const R = rng(11);
    const base = h * 0.84, cell = clamp(h * 0.012, 3.5, 9), lights = [];
    const sky = layer(w, h, k, (x) => {
      x.fillStyle = lin(x, 0, 0, 0, h, [[0, '#03050d'], [0.45, '#0a1431'], [0.78, '#16305f'], [1, '#0d1b3c']]);
      x.fillRect(0, 0, w, h);
      for (let i = 0, n = (w * h / 1500) | 0; i < n; i++) {
        x.fillStyle = `rgba(215,228,255,${(0.1 + R() * 0.5).toFixed(2)})`;
        const s = R() < 0.93 ? 1 : 1.8;
        x.fillRect(R() * w, R() * h * 0.62, s, s);
      }
      x.fillStyle = rad(x, w * 0.5, base, 0, w * 0.6, [[0, 'rgba(60,220,150,.2)'], [1, 'rgba(60,220,150,0)']]);
      x.fillRect(0, 0, w, h);
    });
    const city = layer(w, h, k, (x) => {
      skyline(x, R, { w, h, base: base - h * 0.03, min: h * 0.08, max: h * 0.3, wMin: w * 0.022, wMax: w * 0.05, gap: w * 0.01, color: '#13234d', win: ['#8fb0ff'], winP: 0.16, winA: [0.12, 0.3], cell: cell * 0.8 });
      skyline(x, R, { w, h, base, min: h * 0.12, max: h * 0.42, wMin: w * 0.028, wMax: w * 0.065, gap: w * 0.012, color: '#0b1532', win: ['#ffd27a', '#ffe7b0', '#a9d8ff'], winP: 0.27, winA: [0.35, 0.9], cell, spires: true, lights, edge: 0.4 });
      skyline(x, R, { w, h, base: h * 0.94, min: h * 0.1, max: h * 0.62, wMin: w * 0.045, wMax: w * 0.09, gap: w * 0.03, color: '#050917', win: ['#ffd27a', '#fff0c8'], winP: 0.3, winA: [0.55, 1], cell: cell * 1.2, spires: true, lights, edge: 1 });
    });
    const red = glow(12, '255,70,70');
    const tri = glyph('▲', 40, '#3ee08f', '700 #px system-ui, sans-serif');
    const usd = glyph('$', 40, '#ffd166', '800 #px system-ui, sans-serif');
    const part = (any) => ({ x: R() * w, y: any ? h * (0.15 + R() * 0.8) : h * (0.9 + R() * 0.1), v: 10 + R() * 18, s: 10 + R() * 10, g: R() < 0.72 ? tri : usd, p: R() * TAU });
    const parts = Array.from({ length: 22 }, () => part(true));

    // Live candlestick chart across the sky, always printing new candles.
    // Room on the right of the newest candle for its price tag.
    const N = 22, sp = w / 21, endX = Math.min(w * 0.8, w - 190), STEP = 1.8;
    const C = [];
    let val = 100, acc = 0, lo = 0, hi = 0, first = true;
    const candle = () => {
      const o = val;
      val = Math.max(20, val + (R() - 0.36) * 3.4);
      return { o, c: val, hi: Math.max(o, val) + R() * 1.8, lo: Math.min(o, val) - R() * 1.8 };
    };
    for (let i = 0; i < N; i++) C.push(candle());

    function chart(x, t, dt) {
      acc += dt;
      while (acc >= STEP) { acc -= STEP; C.shift(); C.push(candle()); }
      const f = acc / STEP;
      let mn = 1e9, mx = -1e9;
      for (const c of C) { if (c.lo < mn) mn = c.lo; if (c.hi > mx) mx = c.hi; }
      if (first) { lo = mn; hi = mx; first = false; }
      else { const q = Math.min(1, dt * 1.2); lo += (mn - lo) * q; hi += (mx - hi) * q; }
      const tall = h > w;
      const y0 = tall ? h * 0.44 : Math.max(h * 0.1, 70), y1 = tall ? h * 0.66 : Math.max(h * 0.5, y0 + 90), span = Math.max(1e-3, hi - lo);
      const Y = (v) => y1 - ((v - lo) / span) * (y1 - y0);
      const X = (i) => endX - (N - 1 - i + f) * sp;
      const grow = smooth(Math.min(1, f * 3));
      const close = (i) => (i === N - 1 ? C[i].o + (C[i].c - C[i].o) * grow : C[i].c);
      x.lineWidth = 1;
      x.strokeStyle = 'rgba(150,190,255,.07)';
      x.beginPath();
      for (let g = 0; g <= 4; g++) { const gy = y0 + (y1 - y0) * g / 4; x.moveTo(0, gy); x.lineTo(w, gy); }
      x.stroke();
      const bw = sp * 0.44;
      for (const up of [true, false]) {
        const col = up ? 'rgba(62,224,143,.42)' : 'rgba(255,99,99,.4)';
        x.strokeStyle = col;
        x.fillStyle = col;
        x.beginPath();
        for (let i = 0; i < N; i++) {
          const c = C[i];
          if ((c.c >= c.o) !== up) continue;
          x.moveTo(X(i), Y(c.hi)); x.lineTo(X(i), Y(c.lo));
        }
        x.stroke();
        for (let i = 0; i < N; i++) {
          const c = C[i];
          if ((c.c >= c.o) !== up) continue;
          const a = Y(c.o), b = Y(close(i));
          x.fillRect(X(i) - bw / 2, Math.min(a, b), bw, Math.max(1.5, Math.abs(a - b)));
        }
      }
      const line = new Path2D();
      for (let i = 0; i < N; i++) { const px = X(i), py = Y(close(i)); i ? line.lineTo(px, py) : line.moveTo(px, py); }
      const lx = X(N - 1), ly = Y(close(N - 1));
      const area = new Path2D(line);
      area.lineTo(lx, y1 + h * 0.1); area.lineTo(X(0), y1 + h * 0.1); area.closePath();
      x.fillStyle = lin(x, 0, y0, 0, y1 + h * 0.1, [[0, 'rgba(62,224,143,.24)'], [1, 'rgba(62,224,143,0)']]);
      x.fill(area);
      x.lineJoin = 'round';
      x.lineCap = 'round';
      x.strokeStyle = 'rgba(62,224,143,.18)'; x.lineWidth = 7; x.stroke(line);
      x.strokeStyle = '#4ff5ad'; x.lineWidth = 2.2; x.stroke(line);
      const pulse = 0.5 + 0.5 * Math.sin(t * 4);
      x.fillStyle = `rgba(79,245,173,${(0.2 + pulse * 0.25).toFixed(3)})`;
      x.beginPath(); x.arc(lx, ly, 6 + pulse * 6, 0, TAU); x.fill();
      x.fillStyle = '#eafff5';
      x.beginPath(); x.arc(lx, ly, 3, 0, TAU); x.fill();
      const now = close(N - 1), pct = (now / C[0].c - 1) * 100;
      const label = `TDOG ${now.toFixed(2)}  ${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct).toFixed(1)}%`;
      x.font = '700 13px "Instrument Sans", system-ui, sans-serif';
      const tw = x.measureText(label).width + 18;
      // Price tag on the right of the newest candle, like a chart's price axis.
      const tx = Math.min(lx + 16, w - tw - 6), ty = lx + 16 + tw > w - 6 ? ly + 12 : ly - 12;
      x.fillStyle = 'rgba(6,24,18,.86)'; rr(x, tx, ty, tw, 24, 6); x.fill();
      x.strokeStyle = 'rgba(79,245,173,.6)'; x.lineWidth = 1; x.stroke();
      x.fillStyle = '#d9ffee'; x.textAlign = 'left'; x.textBaseline = 'middle';
      x.fillText(label, tx + 9, ty + 12.5);
    }

    return {
      draw(x, t, dt, env) {
        x.drawImage(sky, 0, 0, w, h);
        x.save();
        x.globalCompositeOperation = 'lighter';
        for (const [bx, ph] of [[0.1, 0], [0.9, 2.2], [0.55, 4.1]]) {
          const ox = w * bx, oy = h * 0.95, a = -Math.PI / 2 + Math.sin(t * 0.22 * env.speed + ph) * 0.45, L = h * 1.3, s = 0.05;
          x.fillStyle = lin(x, ox, oy, ox + Math.cos(a) * L, oy + Math.sin(a) * L, [[0, 'rgba(170,210,255,.17)'], [1, 'rgba(170,210,255,0)']]);
          x.beginPath();
          x.moveTo(ox, oy);
          x.lineTo(ox + Math.cos(a - s) * L, oy + Math.sin(a - s) * L);
          x.lineTo(ox + Math.cos(a + s) * L, oy + Math.sin(a + s) * L);
          x.closePath();
          x.fill();
        }
        x.restore();
        chart(x, t, dt * env.speed);
        x.drawImage(city, 0, 0, w, h);
        for (let i = 0; i < lights.length; i++) {
          x.globalAlpha = Math.sin(t * 2.1 + i * 1.7) > 0.55 ? 0.95 : 0.22;
          x.drawImage(red, lights[i][0] - 8, lights[i][1] - 8, 16, 16);
        }
        for (const p of parts) {
          p.y -= p.v * dt * env.speed;
          p.x += Math.sin(t * 0.8 + p.p) * 0.15;
          if (p.y < h * 0.04) Object.assign(p, part(false));
          const a = clamp((p.y - h * 0.04) / (h * 0.3), 0, 1) * clamp((h - p.y) / (h * 0.12), 0, 1);
          x.globalAlpha = a * 0.6;
          x.drawImage(p.g, p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
        }
        x.globalAlpha = 1;
      },
    };
  }

  /* ---------- 2. Midnight jazz lounge ---------- */
  function lounge(w, h, k) {
    const R = rng(23);
    const floorY = h * 0.8;
    function drape(x, cw) {
      const tie = h * 0.6;
      const edge = (y) => (y < tie ? cw * (1 - 0.5 * smooth(y / tie)) : cw * (0.5 + 0.45 * smooth((y - tie) / (h - tie))));
      x.save();
      x.beginPath();
      x.moveTo(0, 0);
      for (let y = 0; y <= h + 0.1; y += h / 30) x.lineTo(edge(y), y);
      x.lineTo(0, h);
      x.closePath();
      x.clip();
      const folds = 7, g = x.createLinearGradient(0, 0, cw, 0);
      for (let i = 0; i < folds; i++) { g.addColorStop(i / folds, '#4a0611'); g.addColorStop((i + 0.5) / folds, '#a9192e'); }
      g.addColorStop(1, '#4a0611');
      x.fillStyle = g;
      x.fillRect(0, 0, cw, h);
      x.fillStyle = lin(x, 0, 0, 0, h, [[0, 'rgba(0,0,0,.5)'], [0.4, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.45)']]);
      x.fillRect(0, 0, cw, h);
      x.restore();
      const tx = edge(tie);
      x.strokeStyle = '#d6a44a'; x.lineWidth = 2.5;
      x.beginPath(); x.moveTo(tx - 4, tie); x.lineTo(tx - 12, tie + h * 0.07); x.stroke();
      x.fillStyle = '#e4b45a';
      x.beginPath(); x.ellipse(tx - 4, tie, 10, 4.5, -0.3, 0, TAU); x.fill();
      x.beginPath(); x.moveTo(tx - 16, tie + h * 0.07); x.lineTo(tx - 8, tie + h * 0.07); x.lineTo(tx - 6, tie + h * 0.11); x.lineTo(tx - 18, tie + h * 0.11); x.fill();
    }
    function valance(x, vh) {
      const n = Math.max(3, Math.round(w / (vh * 3))), sw = w / n;
      x.fillStyle = '#3b0510';
      x.fillRect(0, 0, w, vh * 0.45);
      for (let i = 0; i < n; i++) {
        const a = i * sw, b = a + sw;
        x.beginPath();
        x.moveTo(a, 0); x.lineTo(b, 0); x.lineTo(b, vh * 0.45);
        x.quadraticCurveTo(a + sw / 2, vh * 1.35, a, vh * 0.45);
        x.closePath();
        x.fillStyle = lin(x, 0, 0, 0, vh, [[0, '#5c0817'], [1, '#9b1628']]);
        x.fill();
        x.strokeStyle = '#d6a44a'; x.lineWidth = 2;
        x.beginPath(); x.moveTo(b, vh * 0.45); x.quadraticCurveTo(a + sw / 2, vh * 1.35, a, vh * 0.45); x.stroke();
        x.fillStyle = '#e4b45a';
        x.beginPath(); x.moveTo(b - 2, vh * 0.45); x.lineTo(b + 2, vh * 0.45); x.lineTo(b + 3.5, vh * 0.8); x.lineTo(b - 3.5, vh * 0.8); x.fill();
      }
    }
    const back = layer(w, h, k, (x) => {
      x.fillStyle = lin(x, 0, 0, 0, h, [[0, '#140612'], [0.6, '#2c0d22'], [1, '#3d1426']]);
      x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(255,190,210,.035)';
      for (let i = 0; i < w; i += 22) x.fillRect(i, 0, 2, floorY);
      x.fillStyle = 'rgba(255,190,210,.06)';
      for (let yy = 30, r = 0; yy < floorY; yy += 44, r++) {
        for (let xx = (r % 2) * 22 + 11; xx < w; xx += 44) { x.beginPath(); x.arc(xx, yy, 2.2, 0, TAU); x.fill(); }
      }
      x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(0, floorY - h * 0.16, w, h * 0.16);
      x.fillStyle = 'rgba(255,200,150,.1)'; x.fillRect(0, floorY - h * 0.16, w, 2);
      x.fillStyle = lin(x, 0, floorY, 0, h, [[0, '#5a2e18'], [1, '#1d0d07']]);
      x.fillRect(0, floorY, w, h - floorY);
      x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1;
      for (let i = 1; i < 7; i++) { const yy = floorY + (h - floorY) * (i / 7) ** 1.5; x.beginPath(); x.moveTo(0, yy); x.lineTo(w, yy); x.stroke(); }
      x.fillStyle = 'rgba(255,190,120,.3)'; x.fillRect(0, floorY, w, 1.5);
      drape(x, w * 0.17);
      x.save(); x.translate(w, 0); x.scale(-1, 1); drape(x, w * 0.17); x.restore();
      valance(x, h * 0.11);
    });
    // Neon sign, painted once with its glow.
    const fs = Math.round(clamp(h * 0.14, 34, 120));
    const sw = fs * 3, sh = fs * 1.8;
    const neonPaint = (word, rgb, core) => layer(sw, sh, k, (x) => {
      x.font = `${fs}px Yellowtail, "Brush Script MT", "Segoe Script", cursive`;
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      x.shadowColor = `rgba(${rgb},1)`;
      x.shadowBlur = fs * 0.45 * k; x.strokeStyle = `rgba(${rgb},.9)`; x.lineWidth = fs * 0.075; x.strokeText(word, sw / 2, sh / 2);
      x.shadowBlur = fs * 0.15 * k; x.strokeText(word, sw / 2, sh / 2);
      x.shadowBlur = 0; x.strokeStyle = core; x.lineWidth = fs * 0.028; x.strokeText(word, sw / 2, sh / 2);
    });
    const neon = neonPaint('Jazz', '255,60,165', '#ffe4f3');
    const wallGlow = glow(60, '255,70,170', 0.1);
    const signX = w * 0.82, signY = h * 0.25;
    const bok = ['255,120,180', '255,190,110', '170,130,255'].map((c) => glow(40, c, 0.55));
    const bk = Array.from({ length: 22 }, () => ({ x: R() * w, y: R() * h * 0.78, r: 10 + R() * 26, vx: (R() - 0.5) * 8, vy: (R() - 0.5) * 5, p: R() * TAU, s: bok[(R() * 3) | 0] }));
    const NOTES = ['♪', '♫', '♩', '♬'].map((g, i) => glyph(g, 48, i % 2 ? '#ffd28a' : '#ff9fcf', '#px "Segoe UI Symbol", "Noto Sans Symbols", serif'));
    const notes = [];
    let spawn = 0, flick = 6 + R() * 8, flickT = 0;
    return {
      draw(x, t, dt, env) {
        const sp = env.speed;
        x.drawImage(back, 0, 0, w, h);
        // neon sign with an occasional flicker
        flick -= dt;
        if (flick < 0) { flickT = 0.6; flick = 7 + R() * 12; }
        let on = 1;
        if (flickT > 0) { flickT -= dt; on = Math.sin(flickT * 60) > 0 ? 1 : 0.25; }
        x.save();
        x.globalCompositeOperation = 'lighter';
        x.globalAlpha = 0.35 * on;
        x.drawImage(wallGlow, signX - sw * 0.7, signY - sh * 0.6, sw * 1.4, sh * 1.2);
        x.globalAlpha = on;
        x.drawImage(neon, signX - sw / 2, signY - sh / 2, sw, sh);
        x.restore();
        // spotlights sweeping the stage
        x.save();
        x.globalCompositeOperation = 'lighter';
        for (const [sx, ph] of [[0.28, 0], [0.72, 1.9]]) {
          const ox = w * sx, oy = h * 0.07;
          const tx = w * (0.5 + 0.22 * Math.sin(t * 0.3 * sp + ph)), ty = floorY + h * 0.07;
          const spread = h * (0.16 + env.level * 0.05);
          x.fillStyle = lin(x, ox, oy, tx, ty, [[0, 'rgba(255,225,180,.24)'], [1, 'rgba(255,225,180,.04)']]);
          x.beginPath();
          x.moveTo(ox - 5, oy); x.lineTo(tx - spread, ty); x.lineTo(tx + spread, ty); x.lineTo(ox + 5, oy);
          x.closePath(); x.fill();
          x.save();
          x.translate(tx, ty); x.scale(1, 0.22);
          x.fillStyle = rad(x, 0, 0, 0, spread * 1.2, [[0, 'rgba(255,210,150,.3)'], [1, 'rgba(255,210,150,0)']]);
          x.beginPath(); x.arc(0, 0, spread * 1.2, 0, TAU); x.fill();
          x.restore();
        }
        for (const b of bk) {
          b.x += b.vx * dt * sp; b.y += b.vy * dt * sp;
          if (b.x < -40) b.x = w + 40; if (b.x > w + 40) b.x = -40;
          if (b.y < -40) b.y = h * 0.78; if (b.y > h * 0.8) b.y = -30;
          x.globalAlpha = clamp(0.12 + 0.1 * Math.sin(t * 0.7 + b.p) + env.level * 0.25, 0, 0.6);
          x.drawImage(b.s, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
        }
        x.restore();
        // floating notes, faster when the music plays
        spawn += dt * (0.8 + env.level * 6) * sp;
        while (spawn > 1) {
          spawn -= 1;
          const left = R() < 0.5;
          notes.push({ x: left ? w * (0.03 + R() * 0.2) : w * (0.77 + R() * 0.2), y: floorY, v: 16 + R() * 22, s: 14 + R() * 16, p: R() * TAU, g: NOTES[(R() * 4) | 0], life: 0 });
        }
        for (let i = notes.length - 1; i >= 0; i--) {
          const n = notes[i];
          n.life += dt; n.y -= n.v * dt * sp;
          const a = clamp(n.life / 0.8, 0, 1) * clamp((n.y - h * 0.08) / (h * 0.25), 0, 1);
          if (n.y < h * 0.08) { notes.splice(i, 1); continue; }
          x.save();
          x.globalAlpha = a * 0.85;
          x.translate(n.x + Math.sin(n.life * 1.6 + n.p) * 14, n.y);
          x.rotate(Math.sin(n.life * 1.3 + n.p) * 0.25);
          x.drawImage(n.g, -n.s / 2, -n.s / 2, n.s, n.s);
          x.restore();
        }
        x.globalAlpha = 1;
      },
    };
  }

  /* ---------- 3. Late-night library ---------- */
  function library(w, h, k) {
    const R = rng(37);
    const wx = w * 0.45, ww = w * 0.51, wy = h * 0.05, wh = h * 0.66, arch = Math.min(h * 0.14, ww * 0.2);
    const dy = h * 0.85;
    const win = new Path2D();
    win.moveTo(wx, wy + wh);
    win.lineTo(wx, wy + arch);
    win.ellipse(wx + ww / 2, wy + arch, ww / 2, arch, 0, Math.PI, TAU);
    win.lineTo(wx + ww, wy + wh);
    win.closePath();
    const tower = { x: wx + ww * 0.78, w: Math.max(18, ww * 0.075), top: wy + wh * 0.34 };
    const face = { x: tower.x, y: tower.top + tower.w * 0.8, r: tower.w * 0.32 };
    const moon = { x: wx + ww * 0.3, y: wy + wh * 0.26, r: Math.max(10, h * 0.05) };
    const outside = layer(w, h, k, (x) => {
      x.fillStyle = lin(x, 0, wy, 0, wy + wh, [[0, '#0a1326'], [0.7, '#1b2a47'], [1, '#283452']]);
      x.fillRect(0, 0, w, h);
      x.fillStyle = rad(x, moon.x, moon.y, 0, moon.r * 6, [[0, 'rgba(200,215,255,.3)'], [1, 'rgba(200,215,255,0)']]);
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#e9eefc';
      x.beginPath(); x.arc(moon.x, moon.y, moon.r, 0, TAU); x.fill();
      x.fillStyle = 'rgba(38,50,78,.8)';
      for (let i = 0; i < 8; i++) {
        const cx = wx + R() * ww, cy = wy + R() * wh * 0.45;
        for (let j = 0; j < 4; j++) { x.beginPath(); x.ellipse(cx + j * 24 * (R() + 0.5), cy + R() * 6, 24 + R() * 30, 8 + R() * 8, 0, 0, TAU); x.fill(); }
      }
      const gy = wy + wh * 0.8;
      x.fillStyle = '#121a2d';
      x.fillRect(wx, gy - h * 0.08, ww * 0.55, h * 0.08 + 1);
      for (let i = 0; i < 6; i++) { const gx = wx + ww * (0.04 + i * 0.09); x.beginPath(); x.moveTo(gx, gy - h * 0.08); x.lineTo(gx + ww * 0.045, gy - h * 0.13); x.lineTo(gx + ww * 0.09, gy - h * 0.08); x.fill(); }
      x.fillStyle = 'rgba(255,205,120,.75)';
      for (let i = 0; i < 14; i++) if (R() < 0.6) x.fillRect(wx + ww * (0.03 + i * 0.037), gy - h * 0.055, 3, 5);
      x.fillStyle = '#0e1525';
      x.fillRect(tower.x - tower.w / 2, tower.top, tower.w, gy - tower.top);
      x.beginPath(); x.moveTo(tower.x - tower.w * 0.62, tower.top); x.lineTo(tower.x, tower.top - h * 0.1); x.lineTo(tower.x + tower.w * 0.62, tower.top); x.fill();
      x.fillStyle = rad(x, face.x, face.y, 0, face.r * 3, [[0, 'rgba(255,215,140,.35)'], [1, 'rgba(255,215,140,0)']]);
      x.fillRect(face.x - face.r * 3, face.y - face.r * 3, face.r * 6, face.r * 6);
      x.fillStyle = '#f7dfa2';
      x.beginPath(); x.arc(face.x, face.y, face.r, 0, TAU); x.fill();
      x.fillStyle = '#0c1220';
      for (let i = 0; i < 22; i++) { const tx = wx + R() * ww, tr = h * (0.025 + R() * 0.04); x.beginPath(); x.arc(tx, gy - tr * 0.5, tr, 0, TAU); x.fill(); }
      x.fillRect(wx, gy, ww, h);
    });
    function shelves(x, x0, x1, y0, y1) {
      const cols = ['#7a2e2e', '#2e4f7a', '#7a682e', '#2e7a59', '#5a2e7a', '#946f3c', '#3d3d42', '#8c4524', '#a8a08c'];
      x.fillStyle = '#170d07'; x.fillRect(x0, y0, x1 - x0, y1 - y0);
      const rows = 5, rh = (y1 - y0) / rows;
      for (let r = 0; r < rows; r++) {
        const by = y0 + (r + 1) * rh;
        let bx = x0 + 4;
        while (bx < x1 - 8) {
          const bw = rh * (0.1 + R() * 0.1), bh = rh * (0.6 + R() * 0.32);
          if (R() < 0.07) { bx += bw; continue; }
          x.save();
          x.translate(bx, by - 4);
          x.rotate(R() < 0.08 ? (R() - 0.5) * 0.25 : 0);
          x.fillStyle = cols[(R() * cols.length) | 0];
          x.fillRect(0, -bh, bw - 1, bh);
          x.fillStyle = 'rgba(255,220,150,.35)';
          x.fillRect(0, -bh * 0.84, bw - 1, 1.2); x.fillRect(0, -bh * 0.2, bw - 1, 1.2);
          x.fillStyle = 'rgba(0,0,0,.28)';
          x.fillRect(bw - 2.6, -bh, 1.6, bh);
          x.restore();
          bx += bw;
        }
        x.fillStyle = '#4a2c17'; x.fillRect(x0, by - 4, x1 - x0, 5);
        x.fillStyle = 'rgba(255,200,140,.16)'; x.fillRect(x0, by - 4, x1 - x0, 1);
      }
      x.fillStyle = '#3a2213'; x.fillRect(x1 - 7, y0, 7, y1 - y0);
    }
    const lamp = { x: w * 0.1, y: dy - h * 0.13, s: clamp(h * 0.24, 50, 190) };
    const mug = { x: w * 0.25, y: dy, s: clamp(h * 0.07, 16, 50) };
    const room = layer(w, h, k, (x) => {
      x.fillStyle = lin(x, 0, 0, 0, h, [[0, '#1d120c'], [1, '#2b1a10']]);
      x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 1;
      for (let i = 0; i < w; i += w / 14) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); }
      x.save(); x.globalCompositeOperation = 'destination-out'; x.fill(win); x.restore();
      x.lineWidth = Math.max(6, h * 0.02); x.strokeStyle = '#3d2614'; x.stroke(win);
      x.save(); x.clip(win);
      x.fillStyle = '#2c1a0e';
      const mw = Math.max(3, h * 0.009);
      x.fillRect(wx + ww / 3 - mw / 2, wy, mw, wh);
      x.fillRect(wx + (2 * ww) / 3 - mw / 2, wy, mw, wh);
      x.fillRect(wx, wy + wh * 0.56, ww, mw);
      x.restore();
      x.fillStyle = '#4a2f1a'; x.fillRect(wx - 12, wy + wh, ww + 24, h * 0.025);
      shelves(x, 0, wx - w * 0.05, h * 0.03, dy);
      x.fillStyle = lin(x, 0, dy, 0, h, [[0, '#5a3720'], [0.15, '#3e2414'], [1, '#1c0f07']]);
      x.fillRect(0, dy, w, h - dy);
      x.fillStyle = 'rgba(255,210,150,.25)'; x.fillRect(0, dy, w, 1.5);
      // banker's lamp
      const { x: lx, y: sy, s } = lamp;
      x.fillStyle = '#b8862e';
      x.beginPath(); x.ellipse(lx, dy - 3, s * 0.3, s * 0.05, 0, 0, TAU); x.fill();
      x.fillRect(lx - 2, sy + 6, 4, dy - sy - 8);
      x.fillStyle = lin(x, 0, sy - s * 0.06, 0, sy + s * 0.05, [[0, '#33a06a'], [0.55, '#16613d'], [1, '#0b3a24']]);
      x.beginPath();
      x.moveTo(lx - s / 2, sy + s * 0.05);
      x.quadraticCurveTo(lx - s / 2, sy - s * 0.06, lx, sy - s * 0.065);
      x.quadraticCurveTo(lx + s / 2, sy - s * 0.06, lx + s / 2, sy + s * 0.05);
      x.closePath(); x.fill();
      x.fillStyle = 'rgba(255,255,255,.28)'; x.fillRect(lx - s * 0.33, sy - s * 0.03, s * 0.45, 2);
      // book stack
      const bkx = w * 0.32;
      [['#7a2e2e', 0.2], ['#2e4f7a', 0.17], ['#946f3c', 0.19]].forEach(([c, bw], i) => {
        x.fillStyle = c; x.fillRect(bkx - (h * bw) / 2 + i * 3, dy - (i + 1) * h * 0.028, h * bw, h * 0.026);
        x.fillStyle = 'rgba(255,235,200,.5)'; x.fillRect(bkx - (h * bw) / 2 + i * 3 + 2, dy - (i + 1) * h * 0.028 + 2, h * bw - 4, 1);
      });
      // mug
      const m = mug;
      x.fillStyle = '#efe5d2';
      rr(x, m.x - m.s / 2, m.y - m.s * 1.1, m.s, m.s * 1.1, m.s * 0.14); x.fill();
      x.strokeStyle = '#efe5d2'; x.lineWidth = m.s * 0.14;
      x.beginPath(); x.arc(m.x + m.s / 2, m.y - m.s * 0.58, m.s * 0.24, -Math.PI / 2, Math.PI / 2); x.stroke();
      x.fillStyle = '#5a321c'; x.beginPath(); x.ellipse(m.x, m.y - m.s * 1.06, m.s * 0.42, m.s * 0.08, 0, 0, TAU); x.fill();
      x.fillStyle = '#d23a3a'; x.fillRect(m.x - m.s * 0.5, m.y - m.s * 0.62, m.s, m.s * 0.14);
    });
    const rain = Array.from({ length: Math.round(110 * w / 900) + 40 }, () => ({ x: wx + R() * ww, y: wy + R() * wh, v: 380 + R() * 260, l: 8 + R() * 14 }));
    const drops = Array.from({ length: 36 }, () => ({ x: wx + R() * ww, y: wy + R() * wh, r: 1.2 + R() * 2.6, v: 0, hold: R() * 6 }));
    const motes = Array.from({ length: 26 }, () => ({ x: lamp.x + (R() - 0.3) * h * 0.5, y: lamp.y + R() * h * 0.2, vx: (R() - 0.5) * 6, vy: (R() - 0.5) * 4, p: R() * TAU }));
    let bolt = 9, boltT = -1;
    return {
      draw(x, t, dt, env) {
        const sp = env.speed;
        x.save();
        x.clip(win);
        x.drawImage(outside, 0, 0, w, h);
        const d = new Date(), hr = (d.getHours() % 12) + d.getMinutes() / 60, mn = d.getMinutes() + d.getSeconds() / 60;
        x.strokeStyle = '#1d1608'; x.lineCap = 'round';
        x.lineWidth = Math.max(1.5, face.r * 0.14);
        x.beginPath(); x.moveTo(face.x, face.y); x.lineTo(face.x + Math.sin(hr / 12 * TAU) * face.r * 0.55, face.y - Math.cos(hr / 12 * TAU) * face.r * 0.55); x.stroke();
        x.lineWidth = Math.max(1, face.r * 0.09);
        x.beginPath(); x.moveTo(face.x, face.y); x.lineTo(face.x + Math.sin(mn / 60 * TAU) * face.r * 0.85, face.y - Math.cos(mn / 60 * TAU) * face.r * 0.85); x.stroke();
        x.strokeStyle = 'rgba(170,195,255,.3)'; x.lineWidth = 1;
        x.beginPath();
        for (const r of rain) {
          r.y += r.v * dt * sp; r.x += r.v * 0.1 * dt * sp;
          if (r.y > wy + wh) { r.y = wy - R() * 40; r.x = wx + R() * ww; }
          x.moveTo(r.x, r.y); x.lineTo(r.x + r.l * 0.1, r.y + r.l);
        }
        x.stroke();
        bolt -= dt;
        if (bolt < 0) { boltT = 0; bolt = 25 + R() * 45; }
        if (boltT >= 0) {
          boltT += dt;
          const f = boltT < 0.07 ? 1 : boltT < 0.15 ? 0.1 : boltT < 0.32 ? 0.75 * (1 - (boltT - 0.15) / 0.17) : 0;
          if (boltT > 0.35) boltT = -1;
          if (f > 0) { x.fillStyle = `rgba(220,230,255,${(f * 0.55).toFixed(3)})`; x.fillRect(wx, wy, ww, wh); }
        }
        x.fillStyle = 'rgba(200,220,255,.16)';
        x.beginPath();
        for (const p of drops) {
          if (p.hold > 0) p.hold -= dt;
          else { p.v += 30 * dt; p.y += p.v * dt * sp; if (R() < 0.01) { p.hold = 1 + R() * 4; p.v = 0; } }
          if (p.y > wy + wh + 5) { p.y = wy + R() * wh * 0.5; p.x = wx + R() * ww; p.v = 0; p.hold = R() * 5; }
          x.moveTo(p.x + p.r, p.y); x.arc(p.x, p.y, p.r, 0, TAU);
        }
        x.fill();
        x.fillStyle = 'rgba(255,255,255,.4)';
        x.beginPath();
        for (const p of drops) { const r = Math.max(0.6, p.r * 0.3); x.moveTo(p.x - p.r * 0.3 + r, p.y - p.r * 0.35); x.arc(p.x - p.r * 0.3, p.y - p.r * 0.35, r, 0, TAU); }
        x.fill();
        x.restore();
        x.drawImage(room, 0, 0, w, h);
        // lamp light
        const fl = 0.93 + 0.05 * Math.sin(t * 3.1) + 0.02 * Math.sin(t * 13.7);
        x.save();
        x.globalCompositeOperation = 'lighter';
        x.globalAlpha = fl;
        x.fillStyle = rad(x, lamp.x, lamp.y + lamp.s * 0.06, 0, h * 0.6, [[0, 'rgba(255,205,120,.34)'], [0.4, 'rgba(255,170,90,.1)'], [1, 'rgba(255,170,90,0)']]);
        x.fillRect(0, 0, w, h);
        x.fillStyle = 'rgba(255,230,170,.6)';
        x.beginPath();
        for (const m of motes) {
          m.x += m.vx * dt * sp + Math.sin(t * 0.5 + m.p) * 0.08; m.y += m.vy * dt * sp;
          const dx = m.x - lamp.x, dy2 = m.y - lamp.y;
          if (dx * dx + dy2 * dy2 > (h * 0.35) ** 2) { m.x = lamp.x + (R() - 0.3) * h * 0.4; m.y = lamp.y + R() * h * 0.18; }
          x.moveTo(m.x + 1, m.y); x.arc(m.x, m.y, 1, 0, TAU);
        }
        x.fill();
        x.restore();
        // steam from the mug
        x.save();
        x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = Math.max(2, mug.s * 0.1); x.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const bx = mug.x + (i - 1) * mug.s * 0.22, by = mug.y - mug.s * 1.15, L = mug.s * 1.8, ph = t * 1.3 * sp + i * 2;
          x.beginPath();
          x.moveTo(bx, by);
          x.bezierCurveTo(bx + Math.sin(ph) * mug.s * 0.4, by - L * 0.35, bx - Math.sin(ph + 1) * mug.s * 0.4, by - L * 0.65, bx + Math.sin(ph + 2) * mug.s * 0.3, by - L);
          x.stroke();
        }
        x.restore();
      },
    };
  }

  /* ---------- 4. Corner office, golden hour ---------- */
  function golden(w, h, k) {
    const R = rng(51);
    const sun = { x: w * 0.82, y: h * 0.24, r: clamp(h * 0.07, 16, 70) };
    const sky = layer(w, h, k, (x) => {
      x.fillStyle = lin(x, 0, 0, 0, h, [[0, '#2a1d56'], [0.3, '#7b3577'], [0.58, '#e2654f'], [0.8, '#f9a452'], [1, '#ffd88f']]);
      x.fillRect(0, 0, w, h);
      x.fillStyle = rad(x, sun.x, sun.y, 0, h * 0.95, [[0, 'rgba(255,225,160,.75)'], [0.16, 'rgba(255,190,120,.35)'], [1, 'rgba(255,160,100,0)']]);
      x.fillRect(0, 0, w, h);
      x.fillStyle = rad(x, sun.x, sun.y, 0, sun.r, [[0, '#fffbe8'], [0.7, '#ffe9a8'], [1, '#ffd27a']]);
      x.beginPath(); x.arc(sun.x, sun.y, sun.r, 0, TAU); x.fill();
    });
    const cloud = (cw, ch) => layer(cw, ch, k, (x) => {
      x.fillStyle = lin(x, 0, 0, 0, ch, [[0, '#6e3c7d'], [0.55, '#c95f78'], [1, '#ffab73']]);
      for (let i = 0; i < 7; i++) {
        x.beginPath();
        x.ellipse(cw * (0.15 + R() * 0.7), ch * (0.5 + R() * 0.2), cw * (0.1 + R() * 0.16), ch * (0.22 + R() * 0.2), 0, 0, TAU);
        x.fill();
      }
    });
    const clouds = Array.from({ length: 7 }, () => {
      const cw = w * (0.12 + R() * 0.16), ch = cw * 0.3;
      return { c: cloud(cw, ch), x: R() * w, y: h * (0.04 + R() * 0.36), v: 3 + R() * 6, w: cw, h: ch, a: 0.6 + R() * 0.3 };
    });
    function plant(x, px, py, ph) {
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (i - 3.5) * 0.15 + (R() - 0.5) * 0.1, L = ph * (0.55 + R() * 0.45), bw = ph * 0.035;
        const bx = px + (i - 3.5) * ph * 0.022, by = py - ph * 0.2;
        x.fillStyle = i % 2 ? '#1d2b1f' : '#142217';
        x.beginPath();
        x.moveTo(bx - bw, by);
        x.quadraticCurveTo(bx + Math.cos(a) * L * 0.5 - bw, by + Math.sin(a) * L * 0.5, bx + Math.cos(a) * L, by + Math.sin(a) * L);
        x.quadraticCurveTo(bx + Math.cos(a) * L * 0.5 + bw, by + Math.sin(a) * L * 0.5, bx + bw, by);
        x.fill();
      }
      x.fillStyle = '#21141f';
      x.beginPath(); x.moveTo(px - ph * 0.13, py - ph * 0.21); x.lineTo(px + ph * 0.13, py - ph * 0.21); x.lineTo(px + ph * 0.1, py); x.lineTo(px - ph * 0.1, py); x.fill();
    }
    const city = layer(w, h, k, (x) => {
      skyline(x, R, { w, h, base: h * 0.87, min: h * 0.05, max: h * 0.2, wMin: w * 0.02, wMax: w * 0.045, gap: w * 0.01, color: 'rgba(120,58,98,.8)' });
      skyline(x, R, { w, h, base: h * 0.94, min: h * 0.1, max: h * 0.55, wMin: w * 0.04, wMax: w * 0.08, gap: w * 0.02, color: '#2b1431', win: ['#ffcf8a'], winP: 0.12, winA: [0.4, 0.9], cell: clamp(h * 0.012, 3.5, 9), glint: true, edge: 0.9 });
      x.fillStyle = '#140a16';
      const mw = Math.max(5, w * 0.008);
      for (const fx of [0.34, 0.67]) x.fillRect(w * fx - mw / 2, 0, mw, h);
      x.fillRect(0, h * 0.94, w, h * 0.06);
      x.fillStyle = 'rgba(255,200,140,.25)'; x.fillRect(0, h * 0.94, w, 1.5);
      plant(x, w * 0.045, h * 0.94, clamp(h * 0.5, 120, 420));
    });
    const flock = { x: -w * 0.2, y: h * 0.2, v: w / 36 };
    const birds = Array.from({ length: 7 }, (_, i) => ({ dx: -Math.abs(i - 3) * 16 - R() * 6, dy: (i - 3) * 9 + R() * 4, p: R() * TAU, s: 0.8 + R() * 0.4 }));
    const plane = { x: -120, y: h * 0.12, v: w / 26, wait: 4 };
    return {
      draw(x, t, dt, env) {
        const sp = env.speed;
        x.drawImage(sky, 0, 0, w, h);
        x.save();
        x.globalCompositeOperation = 'lighter';
        x.translate(sun.x, sun.y);
        x.rotate(t * 0.02 * sp);
        x.fillStyle = 'rgba(255,220,160,.05)';
        for (let i = 0; i < 12; i++) {
          x.rotate(TAU / 12);
          x.beginPath(); x.moveTo(0, 0); x.lineTo(h * 1.2, -h * 0.05); x.lineTo(h * 1.2, h * 0.05); x.closePath(); x.fill();
        }
        x.restore();
        for (const c of clouds) {
          c.x += c.v * dt * sp;
          if (c.x > w + 10) c.x = -c.w - 10;
          x.globalAlpha = c.a;
          x.drawImage(c.c, c.x, c.y, c.w, c.h);
        }
        x.globalAlpha = 1;
        if (plane.wait > 0) plane.wait -= dt;
        else {
          plane.x += plane.v * dt * sp;
          if (plane.x > w * 1.5) { plane.x = -120; plane.y = h * (0.07 + R() * 0.14); plane.wait = 20 + R() * 25; }
          const trail = w * 0.45;
          x.strokeStyle = lin(x, plane.x - trail, 0, plane.x, 0, [[0, 'rgba(255,240,230,0)'], [1, 'rgba(255,240,230,.6)']]);
          x.lineWidth = 2;
          x.beginPath(); x.moveTo(plane.x - trail, plane.y + 1); x.lineTo(plane.x - 8, plane.y + 1); x.stroke();
          x.fillStyle = '#3a2440';
          x.beginPath(); x.ellipse(plane.x, plane.y, 10, 2.2, 0, 0, TAU); x.fill();
          x.beginPath(); x.moveTo(plane.x - 2, plane.y); x.lineTo(plane.x - 7, plane.y + 6); x.lineTo(plane.x + 1, plane.y); x.fill();
          x.beginPath(); x.moveTo(plane.x - 8, plane.y); x.lineTo(plane.x - 11, plane.y - 5); x.lineTo(plane.x - 6, plane.y); x.fill();
          if (Math.sin(t * 6) > 0.6) { x.fillStyle = '#ff5050'; x.fillRect(plane.x - 1, plane.y + 2, 2, 2); }
        }
        flock.x += flock.v * dt * sp;
        if (flock.x > w * 1.3) { flock.x = -w * 0.3; flock.y = h * (0.08 + R() * 0.28); }
        x.strokeStyle = 'rgba(45,20,45,.85)'; x.lineWidth = 1.7; x.lineCap = 'round';
        x.beginPath();
        for (const b of birds) {
          const bx = flock.x + b.dx, by = flock.y + b.dy + Math.sin(t * 1.3 + b.p) * 3, s = 7 * b.s, f = Math.sin(t * 9 + b.p) * 0.6;
          x.moveTo(bx - s, by - s * f);
          x.quadraticCurveTo(bx - s * 0.4, by - s * 0.2, bx, by);
          x.quadraticCurveTo(bx + s * 0.4, by - s * 0.2, bx + s, by - s * f);
        }
        x.stroke();
        x.drawImage(city, 0, 0, w, h);
      },
    };
  }

  /* ---------- 5. To the moon ---------- */
  function moonshot(w, h, k) {
    const R = rng(67);
    const moon = { x: w * 0.88, y: h * 0.15, r: clamp(h * 0.17, 40, 200) };
    const bg = layer(w, h, k, (x) => {
      x.fillStyle = lin(x, 0, 0, 0, h, [[0, '#03040b'], [0.6, '#0a0f2c'], [1, '#191243']]);
      x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = 'lighter';
      for (const [cx, cy, r, c] of [[0.22, 0.3, 0.55, '120,80,255'], [0.68, 0.62, 0.5, '40,180,255'], [0.5, 0.12, 0.38, '255,80,170']]) {
        x.fillStyle = rad(x, w * cx, h * cy, 0, h * r, [[0, `rgba(${c},.15)`], [1, `rgba(${c},0)`]]);
        x.fillRect(0, 0, w, h);
      }
      x.globalCompositeOperation = 'source-over';
      const px = w * 0.02, py = h * 1.55, pr = h * 0.8;
      x.fillStyle = rad(x, px, py, pr * 0.92, pr * 1.14, [[0, 'rgba(90,200,255,.55)'], [1, 'rgba(90,200,255,0)']]);
      x.fillRect(0, 0, w, h);
      x.fillStyle = lin(x, px, py - pr, px + pr * 0.5, py, [[0, '#3088dd'], [0.5, '#123e7a'], [1, '#081a3a']]);
      x.beginPath(); x.arc(px, py, pr, 0, TAU); x.fill();
      x.save();
      x.beginPath(); x.arc(px, py, pr, 0, TAU); x.clip();
      x.fillStyle = 'rgba(80,170,110,.55)';
      for (let i = 0; i < 7; i++) { x.beginPath(); x.ellipse(px + (R() - 0.2) * pr, py - pr * (0.72 + R() * 0.26), pr * (0.08 + R() * 0.12), pr * (0.03 + R() * 0.04), R(), 0, TAU); x.fill(); }
      x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 3;
      for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(px, py, pr * (0.9 + R() * 0.08), -Math.PI * (0.4 + R() * 0.25), -Math.PI * (0.22 + R() * 0.15)); x.stroke(); }
      x.restore();
      const { x: mx, y: my, r: mr } = moon;
      x.fillStyle = rad(x, mx, my, mr, mr * 2.4, [[0, 'rgba(230,230,255,.22)'], [1, 'rgba(230,230,255,0)']]);
      x.fillRect(0, 0, w, h);
      x.fillStyle = rad(x, mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mr * 1.15, [[0, '#fbf8ef'], [1, '#bab3a3']]);
      x.beginPath(); x.arc(mx, my, mr, 0, TAU); x.fill();
      x.save();
      x.beginPath(); x.arc(mx, my, mr, 0, TAU); x.clip();
      for (let i = 0; i < 16; i++) {
        const a = R() * TAU, d = R() * mr * 0.85, cr = mr * (0.04 + R() * 0.13);
        const cx = mx + Math.cos(a) * d, cy = my + Math.sin(a) * d;
        x.fillStyle = 'rgba(120,110,100,.33)'; x.beginPath(); x.arc(cx, cy, cr, 0, TAU); x.fill();
        x.fillStyle = 'rgba(255,255,255,.22)'; x.beginPath(); x.arc(cx + cr * 0.15, cy + cr * 0.15, cr * 0.75, 0, TAU); x.fill();
        x.fillStyle = 'rgba(120,110,100,.25)'; x.beginPath(); x.arc(cx - cr * 0.1, cy - cr * 0.1, cr * 0.75, 0, TAU); x.fill();
      }
      x.fillStyle = rad(x, mx + mr * 0.9, my + mr * 0.6, mr * 0.2, mr * 1.7, [[0, 'rgba(8,8,30,.6)'], [1, 'rgba(8,8,30,0)']]);
      x.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
      x.restore();
      // a little flag planted on the moon
      const fx = mx - mr * 0.72, fy = my + mr * 0.42;
      x.strokeStyle = '#d9d4c7'; x.lineWidth = 1.5;
      x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx - 2, fy - mr * 0.32); x.stroke();
      x.fillStyle = '#f2b23a';
      x.beginPath(); x.moveTo(fx - 2, fy - mr * 0.32); x.lineTo(fx - 2 - mr * 0.2, fy - mr * 0.27); x.lineTo(fx - 2, fy - mr * 0.21); x.fill();
    });
    const scale = clamp(w * h / 400000, 0.6, 3);
    const sky = [[90, 3], [50, 7], [22, 14]].map(([n, v], i) => ({ v, s: 1 + i * 0.6, a: 0.45 + i * 0.25, st: Array.from({ length: Math.round(n * scale) }, () => ({ x: R() * w, y: R() * h })) }));
    const twinkle = Array.from({ length: 12 }, () => ({ x: R() * w, y: R() * h * 0.8, p: R() * TAU, r: 5 + R() * 6 }));
    const star = glow(16, '235,240,255', 0.15);
    const smoke = glow(24, '210,210,235', 0.35);
    const puffs = [];
    const P0 = [w * 0.05, h * 1.12], P1 = [w * 0.05, h * 0.02], P2 = [moon.x - moon.r * 1.15, moon.y + moon.r * 0.35];
    const bez = (u) => {
      const a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
      return [a * P0[0] + b * P1[0] + c * P2[0], a * P0[1] + b * P1[1] + c * P2[1]];
    };
    const tan = (u) => [2 * (1 - u) * (P1[0] - P0[0]) + 2 * u * (P2[0] - P1[0]), 2 * (1 - u) * (P1[1] - P0[1]) + 2 * u * (P2[1] - P1[1])];
    let fly = 0;
    const FLY = 22, WAIT = 7;
    let shoot = null, shootIn = 4;
    const rs = clamp(h * 0.12, 30, 110);
    function rocket(x, s, t) {
      const fl = s * (0.55 + 0.2 * Math.sin(t * 40) + 0.1 * Math.random());
      x.fillStyle = lin(x, 0, s * 0.42, 0, s * 0.45 + fl, [[0, 'rgba(255,250,200,1)'], [0.3, 'rgba(255,180,60,.9)'], [1, 'rgba(255,80,40,0)']]);
      x.beginPath(); x.moveTo(-s * 0.13, s * 0.4); x.quadraticCurveTo(0, s * 0.45 + fl * 1.2, s * 0.13, s * 0.4); x.closePath(); x.fill();
      x.fillStyle = '#e2474b';
      x.beginPath(); x.moveTo(-s * 0.15, s * 0.08); x.lineTo(-s * 0.32, s * 0.42); x.lineTo(-s * 0.13, s * 0.36); x.closePath(); x.fill();
      x.beginPath(); x.moveTo(s * 0.15, s * 0.08); x.lineTo(s * 0.32, s * 0.42); x.lineTo(s * 0.13, s * 0.36); x.closePath(); x.fill();
      x.fillStyle = lin(x, -s * 0.18, 0, s * 0.18, 0, [[0, '#c3c9d6'], [0.45, '#ffffff'], [1, '#949db0']]);
      x.beginPath();
      x.moveTo(0, -s * 0.55);
      x.bezierCurveTo(s * 0.26, -s * 0.3, s * 0.2, s * 0.25, s * 0.14, s * 0.42);
      x.lineTo(-s * 0.14, s * 0.42);
      x.bezierCurveTo(-s * 0.2, s * 0.25, -s * 0.26, -s * 0.3, 0, -s * 0.55);
      x.fill();
      x.fillStyle = '#e2474b';
      x.beginPath();
      x.moveTo(0, -s * 0.55);
      x.bezierCurveTo(s * 0.11, -s * 0.47, s * 0.16, -s * 0.41, s * 0.18, -s * 0.34);
      x.lineTo(-s * 0.18, -s * 0.34);
      x.bezierCurveTo(-s * 0.16, -s * 0.41, -s * 0.11, -s * 0.47, 0, -s * 0.55);
      x.fill();
      x.fillStyle = '#2a3550'; x.beginPath(); x.arc(0, -s * 0.12, s * 0.09, 0, TAU); x.fill();
      x.fillStyle = '#7fd6ff'; x.beginPath(); x.arc(0, -s * 0.12, s * 0.064, 0, TAU); x.fill();
      x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.arc(-s * 0.022, -s * 0.14, s * 0.022, 0, TAU); x.fill();
    }
    return {
      draw(x, t, dt, env) {
        const sp = env.speed;
        x.drawImage(bg, 0, 0, w, h);
        x.fillStyle = '#e9eeff';
        for (const L of sky) {
          x.globalAlpha = L.a;
          for (const s of L.st) {
            s.x -= L.v * dt * sp;
            if (s.x < 0) s.x += w;
            x.fillRect(s.x, s.y, L.s, L.s);
          }
        }
        for (const s of twinkle) {
          x.globalAlpha = 0.25 + 0.75 * Math.max(0, Math.sin(t * 1.7 + s.p));
          x.drawImage(star, s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
        }
        x.globalAlpha = 1;
        // satellite orbiting the moon
        const sa = t * 0.35 * sp;
        const sx = moon.x + Math.cos(sa) * moon.r * 1.6, sy = moon.y + Math.sin(sa) * moon.r * 0.45;
        if (Math.sin(sa) < 0 || Math.cos(sa) < -0.2) {
          x.fillStyle = '#cfd6e6'; x.fillRect(sx - 3, sy - 1.5, 6, 3);
          x.fillStyle = '#5aa8ff'; x.fillRect(sx - 9, sy - 1, 5, 2); x.fillRect(sx + 4, sy - 1, 5, 2);
          if (Math.sin(t * 5) > 0.7) { x.fillStyle = '#ff6060'; x.fillRect(sx - 1, sy - 3, 2, 2); }
        }
        // shooting star
        shootIn -= dt;
        if (!shoot && shootIn < 0) { shoot = { x: w * (0.25 + R() * 0.6), y: h * (0.02 + R() * 0.2), life: 0 }; shootIn = 6 + R() * 9; }
        if (shoot) {
          shoot.life += dt;
          const u = shoot.life / 0.9, hx = shoot.x - u * w * 0.25, hy = shoot.y + u * h * 0.16;
          x.strokeStyle = lin(x, hx + w * 0.08, hy - h * 0.05, hx, hy, [[0, 'rgba(255,255,255,0)'], [1, `rgba(255,255,255,${(0.9 * (1 - u)).toFixed(3)})`]]);
          x.lineWidth = 1.6;
          x.beginPath(); x.moveTo(hx + w * 0.08, hy - h * 0.05); x.lineTo(hx, hy); x.stroke();
          if (u >= 1) shoot = null;
        }
        // rocket launch, then a short pause, then again
        fly += dt * sp;
        if (fly > FLY + WAIT) fly = 0;
        x.globalCompositeOperation = 'lighter';
        for (let i = puffs.length - 1; i >= 0; i--) {
          const p = puffs[i];
          p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += 14 * dt;
          const a = 0.32 * (1 - p.life / 2.2);
          if (a <= 0) { puffs.splice(i, 1); continue; }
          x.globalAlpha = a;
          x.drawImage(smoke, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
        }
        x.globalAlpha = 1;
        x.globalCompositeOperation = 'source-over';
        if (fly < FLY) {
          const u = smooth(fly / FLY);
          const [px, py] = bez(u), [tx, ty] = tan(Math.min(0.999, Math.max(0.001, u)));
          const ang = Math.atan2(ty, tx) + Math.PI / 2;
          const s = rs * (1 - u * 0.55);
          const tail = [px - Math.sin(ang) * s * 0.5, py + Math.cos(ang) * s * 0.5];
          if (puffs.length < 90) puffs.push({ x: tail[0], y: tail[1], vx: (R() - 0.5) * 16, vy: (R() - 0.5) * 16, r: s * 0.12, life: 0 });
          x.save();
          x.translate(px, py);
          x.rotate(ang);
          rocket(x, s, t);
          x.restore();
        }
      },
    };
  }

  /* ---------- 6. Winter campus ---------- */
  function campus(w, h, k) {
    const R = rng(89);
    const gy = h * 0.84;
    const tower = { x: w * 0.87, w: clamp(w * 0.055, 26, 90), top: h * 0.24 };
    const face = { x: tower.x, y: tower.top + tower.w * 0.8, r: tower.w * 0.34 };
    const lamps = [[w * 0.035, gy], [w * 0.3, gy + h * 0.03], [w * 0.62, gy + h * 0.02], [w * 0.97, gy]];
    const lampH = clamp(h * 0.16, 36, 140);
    function pine(x, px, py, ph) {
      for (let i = 0; i < 3; i++) {
        const tw = ph * (0.42 - i * 0.1), ty = py - ph * (0.18 + i * 0.27);
        x.fillStyle = '#0f2a26';
        x.beginPath(); x.moveTo(px - tw, ty + ph * 0.24); x.lineTo(px, ty - ph * 0.12); x.lineTo(px + tw, ty + ph * 0.24); x.closePath(); x.fill();
        x.fillStyle = '#e8f0ff';
        x.beginPath(); x.moveTo(px - tw * 0.55, ty + ph * 0.06); x.lineTo(px, ty - ph * 0.12); x.lineTo(px + tw * 0.55, ty + ph * 0.06); x.lineTo(px, ty + ph * 0.0); x.closePath(); x.fill();
      }
      x.fillStyle = '#241a14'; x.fillRect(px - ph * 0.03, py - ph * 0.12, ph * 0.06, ph * 0.12);
    }
    const bg = layer(w, h, k, (x) => {
      x.fillStyle = lin(x, 0, 0, 0, gy, [[0, '#0a1230'], [0.65, '#1e2d5c'], [1, '#3b4c82']]);
      x.fillRect(0, 0, w, h);
      for (let i = 0, n = (w * h / 2200) | 0; i < n; i++) { x.fillStyle = `rgba(230,236,255,${(0.15 + R() * 0.45).toFixed(2)})`; x.fillRect(R() * w, R() * h * 0.5, 1, 1); }
      const mx = w * 0.12, my = h * 0.17, mr = clamp(h * 0.05, 12, 50);
      x.fillStyle = rad(x, mx, my, 0, mr * 6, [[0, 'rgba(210,220,255,.35)'], [1, 'rgba(210,220,255,0)']]);
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#f2f4ff'; x.beginPath(); x.arc(mx, my, mr, 0, TAU); x.fill();
      x.fillStyle = '#1e2d5c'; x.beginPath(); x.arc(mx + mr * 0.45, my - mr * 0.2, mr * 0.9, 0, TAU); x.fill();
      x.fillStyle = '#c9d5f1';
      x.beginPath(); x.moveTo(0, gy - h * 0.06);
      for (let i = 0; i <= 12; i++) x.lineTo((w * i) / 12, gy - h * (0.06 + 0.04 * Math.sin(i * 1.7) + 0.02 * R()));
      x.lineTo(w, gy); x.lineTo(0, gy); x.fill();
      const hallT = gy - h * 0.2;
      x.fillStyle = '#141b33';
      x.fillRect(w * 0.12, hallT, w * 0.66, gy - hallT);
      for (let i = 0; i < 7; i++) {
        const gx = w * (0.12 + i * 0.0943);
        x.beginPath(); x.moveTo(gx, hallT); x.lineTo(gx + w * 0.047, hallT - h * 0.08); x.lineTo(gx + w * 0.0943, hallT); x.fill();
      }
      x.strokeStyle = '#eef3ff'; x.lineWidth = 2.5;
      x.beginPath();
      for (let i = 0; i < 7; i++) { const gx = w * (0.12 + i * 0.0943); x.moveTo(gx, hallT); x.lineTo(gx + w * 0.047, hallT - h * 0.08); x.lineTo(gx + w * 0.0943, hallT); }
      x.stroke();
      for (let r = 0; r < 2; r++) {
        for (let i = 0; i < 22; i++) {
          if (R() < 0.25) continue;
          const ax = w * (0.135 + i * 0.0295), ay = hallT + h * (0.04 + r * 0.075), aw = w * 0.011, ah = h * 0.045;
          x.fillStyle = R() < 0.8 ? 'rgba(255,205,120,.85)' : 'rgba(170,200,255,.6)';
          x.beginPath(); x.moveTo(ax, ay + ah); x.lineTo(ax, ay + aw / 2); x.arc(ax + aw / 2, ay + aw / 2, aw / 2, Math.PI, TAU); x.lineTo(ax + aw, ay + ah); x.fill();
        }
      }
      x.fillStyle = '#121933';
      x.fillRect(tower.x - tower.w / 2, tower.top, tower.w, gy - tower.top);
      x.beginPath(); x.moveTo(tower.x - tower.w * 0.62, tower.top); x.lineTo(tower.x, tower.top - h * 0.17); x.lineTo(tower.x + tower.w * 0.62, tower.top); x.fill();
      x.strokeStyle = '#eef3ff'; x.lineWidth = 2.5;
      x.beginPath(); x.moveTo(tower.x - tower.w * 0.62, tower.top); x.lineTo(tower.x, tower.top - h * 0.17); x.lineTo(tower.x + tower.w * 0.62, tower.top); x.stroke();
      x.fillStyle = 'rgba(255,205,120,.7)';
      x.fillRect(tower.x - tower.w * 0.18, tower.top + tower.w * 1.5, tower.w * 0.12, tower.w * 0.4);
      x.fillRect(tower.x + tower.w * 0.06, tower.top + tower.w * 1.5, tower.w * 0.12, tower.w * 0.4);
      x.fillStyle = rad(x, face.x, face.y, 0, face.r * 3.2, [[0, 'rgba(255,215,140,.45)'], [1, 'rgba(255,215,140,0)']]);
      x.fillRect(face.x - face.r * 3.2, face.y - face.r * 3.2, face.r * 6.4, face.r * 6.4);
      x.fillStyle = '#fbe7b0'; x.beginPath(); x.arc(face.x, face.y, face.r, 0, TAU); x.fill();
      x.fillStyle = '#3a2f1c';
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; x.fillRect(face.x + Math.sin(a) * face.r * 0.8 - 1, face.y - Math.cos(a) * face.r * 0.8 - 1, 2, 2); }
      x.fillStyle = lin(x, 0, gy, 0, h, [[0, '#d7e1f7'], [1, '#93a5cf']]);
      x.fillRect(0, gy, w, h - gy);
      x.fillStyle = 'rgba(120,140,190,.35)';
      x.beginPath(); x.moveTo(w * 0.2, h); x.quadraticCurveTo(w * 0.45, gy + h * 0.02, w * 0.75, gy); x.lineTo(w * 0.8, gy); x.quadraticCurveTo(w * 0.5, gy + h * 0.05, w * 0.36, h); x.fill();
      for (const [lx, ly] of lamps) {
        x.fillStyle = '#10131f';
        x.fillRect(lx - 1.5, ly - lampH, 3, lampH);
        x.fillRect(lx - 5, ly - lampH - 6, 10, 7);
        x.fillStyle = '#ffe4a8'; x.fillRect(lx - 3.5, ly - lampH - 4.5, 7, 4);
      }
      const ph = clamp(h * 0.34, 70, 300);
      pine(x, w * 0.02, gy + h * 0.02, ph * 1.1);
      pine(x, w * 0.09, gy + h * 0.04, ph * 0.8);
      pine(x, w * 0.79, gy + h * 0.02, ph * 0.75);
      pine(x, w * 0.955, gy + h * 0.05, ph * 1.05);
    });
    const warm = glow(40, '255,200,120', 0.12);
    const flake = glow(8, '255,255,255', 0.5);
    const area = clamp(w * h / 400000, 0.6, 3);
    const snow = [[110, 18, 1.2, 0.5], [55, 34, 2, 0.75], [16, 60, 5, 0.9]].map(([n, v, s, a]) => ({ v, s, a, f: Array.from({ length: Math.round(n * area) }, () => ({ x: R() * w, y: R() * h, p: R() * TAU })) }));
    return {
      draw(x, t, dt, env) {
        const sp = env.speed;
        x.drawImage(bg, 0, 0, w, h);
        const d = new Date(), hr = (d.getHours() % 12) + d.getMinutes() / 60, mn = d.getMinutes() + d.getSeconds() / 60;
        x.strokeStyle = '#2a2112'; x.lineCap = 'round';
        x.lineWidth = Math.max(1.6, face.r * 0.13);
        x.beginPath(); x.moveTo(face.x, face.y); x.lineTo(face.x + Math.sin(hr / 12 * TAU) * face.r * 0.5, face.y - Math.cos(hr / 12 * TAU) * face.r * 0.5); x.stroke();
        x.lineWidth = Math.max(1, face.r * 0.08);
        x.beginPath(); x.moveTo(face.x, face.y); x.lineTo(face.x + Math.sin(mn / 60 * TAU) * face.r * 0.8, face.y - Math.cos(mn / 60 * TAU) * face.r * 0.8); x.stroke();
        x.save();
        x.globalCompositeOperation = 'lighter';
        lamps.forEach(([lx, ly], i) => {
          const r = lampH * 0.7;
          x.globalAlpha = 0.55 + 0.08 * Math.sin(t * 2 + i * 1.3);
          x.drawImage(warm, lx - r, ly - lampH - 2 - r, r * 2, r * 2);
        });
        x.restore();
        x.fillStyle = '#ffffff';
        for (let L = 0; L < 2; L++) {
          const S = snow[L];
          x.globalAlpha = S.a;
          for (const f of S.f) {
            f.y += S.v * dt * sp; f.x += Math.sin(t * 0.8 + f.p) * 0.3 * S.s;
            if (f.y > h) { f.y = -4; f.x = R() * w; }
            x.fillRect(f.x, f.y, S.s, S.s);
          }
        }
        const S = snow[2];
        x.globalAlpha = S.a;
        for (const f of S.f) {
          f.y += S.v * dt * sp; f.x += Math.sin(t * 0.6 + f.p) * 0.6;
          if (f.y > h + 10) { f.y = -10; f.x = R() * w; }
          x.drawImage(flake, f.x - S.s, f.y - S.s, S.s * 2, S.s * 2);
        }
        x.globalAlpha = 1;
      },
    };
  }

  const SCENES = [
    { name: 'Wall Street, after hours', make: bull },
    { name: 'Midnight jazz lounge', make: lounge },
    { name: 'Late-night library', make: library },
    { name: 'Corner office, golden hour', make: golden },
    { name: 'To the moon', make: moonshot },
    { name: 'Winter campus', make: campus },
  ];

  /* Draws the current scene and cross-fades to the next one. */
  class Renderer {
    constructor(cv) {
      this.cv = cv;
      this.x = cv.getContext('2d', { alpha: false });
      this.buf = canvas(1, 1);
      this.bx = this.buf.getContext('2d', { alpha: false });
      this.w = 1; this.h = 1; this.k = 1;
      this.i = 0; this.cur = null; this.nx = null; this.ni = 0; this.mix = 0;
    }
    get index() { return this.nx ? this.ni : this.i; }
    size(w, h, k, i = this.index) {
      this.w = w; this.h = h; this.k = k;
      this.cv.width = Math.round(w * k);
      this.cv.height = Math.round(h * k);
      this.nx = null;
      this.buf.width = this.buf.height = 1;
      this.i = i;
      this.cur = SCENES[i].make(w, h, k);
    }
    rebuild() { if (this.cur) this.size(this.w, this.h, this.k); }
    show(i) {
      i = ((i % SCENES.length) + SCENES.length) % SCENES.length;
      if (this.nx) { this.cur = this.nx; this.i = this.ni; this.nx = null; }
      if (i === this.i || !this.cur) return;
      this.ni = i;
      this.buf.width = this.cv.width;
      this.buf.height = this.cv.height;
      this.nx = SCENES[i].make(this.w, this.h, this.k);
      this.mix = 0;
    }
    frame(t, dt, env) {
      if (!this.cur) return;
      const { x, k } = this;
      x.setTransform(k, 0, 0, k, 0, 0);
      x.globalAlpha = 1;
      x.globalCompositeOperation = 'source-over';
      this.cur.draw(x, t, dt, env);
      if (this.nx) {
        this.mix = Math.min(1, this.mix + dt / 2.4);
        const b = this.bx;
        b.setTransform(k, 0, 0, k, 0, 0);
        b.globalAlpha = 1;
        b.globalCompositeOperation = 'source-over';
        this.nx.draw(b, t, dt, env);
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.globalAlpha = smooth(this.mix);
        x.drawImage(this.buf, 0, 0);
        x.globalAlpha = 1;
        if (this.mix >= 1) {
          this.cur = this.nx; this.i = this.ni; this.nx = null;
          this.buf.width = this.buf.height = 1;
        }
      }
    }
  }

  window.TDScenes = { names: SCENES.map((s) => s.name), Renderer };
})();
