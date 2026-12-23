/* InkyRoad — effetti: suoni sintetizzati (nessun file audio), coriandoli, monete volanti, toast */
'use strict';
(function (IM) {
  let ctx = null;
  IM.soundOn = true;
  const ac = () => {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const tone = (freq, dur, type = 'sine', vol = 0.12, when = 0, slide) => {
    const c = ac(); if (!c) return;
    const t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + dur + 0.05);
  };
  // il fruscio (vele, schizzi, timbri) si calcola una volta sola e poi si riusa: prima ogni suono
  // generava da capo decine di migliaia di numeri casuali proprio nel momento del tocco
  let noiseBuf = null;
  const noise = (dur, vol = 0.08, from = 400, to = 1800, when = 0) => {
    const c = ac(); if (!c) return;
    const t = c.currentTime + when;
    if (!noiseBuf || noiseBuf.sampleRate !== c.sampleRate) {
      const len = Math.floor(c.sampleRate * 1);
      noiseBuf = c.createBuffer(1, len, c.sampleRate); const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource(); src.buffer = noiseBuf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(c.destination);
    src.start(t); src.stop(t + dur + 0.05);
  };
  const SFX = {
    pop: () => tone(480, 0.09, 'triangle', 0.13, 0, 900),
    click: () => tone(1100, 0.04, 'square', 0.04),
    coin: () => { tone(988, 0.07, 'square', 0.05); tone(1319, 0.22, 'square', 0.05, 0.07); },
    whoosh: () => noise(0.7, 0.07, 300, 1500),
    splash: () => noise(0.35, 0.08, 1800, 300),
    open: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, i * 0.09)); },
    stamp: () => { tone(140, 0.16, 'sine', 0.22, 0, 60); noise(0.12, 0.08, 900, 200); },
    level: () => { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.26, 'square', 0.045, i * 0.08)); },
    msg: () => { tone(660, 0.07, 'sine', 0.1); tone(990, 0.12, 'sine', 0.1, 0.07); },
    error: () => tone(190, 0.22, 'square', 0.05, 0, 130),
    shake: () => { for (let i = 0; i < 5; i++) tone(200 + i * 30, 0.05, 'triangle', 0.06, i * 0.07); },
    arr: () => { tone(220, 0.25, 'sawtooth', 0.05, 0, 160); tone(165, 0.3, 'sawtooth', 0.04, 0.18, 120); }
  };
  IM.sfx = (name) => { if (!IM.soundOn) return; try { SFX[name] && SFX[name](); } catch (e) { /* audio non disponibile */ } };

  /* ---------- coriandoli ---------- */
  IM.confetti = (opts = {}) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cv = document.createElement('canvas');
    cv.className = 'confetti';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    document.body.appendChild(cv);
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const cols = ['#ff7a1a', '#ffd34d', '#d23b2b', '#2f8a4a', '#59b8e0', '#b8397a', '#f6ecd2'];
    const ox = opts.x != null ? opts.x : innerWidth / 2, oy = opts.y != null ? opts.y : innerHeight * 0.35;
    const P = Array.from({ length: opts.n || 140 }, () => {
      const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 9;
      return { x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, s: 5 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: cols[Math.floor(Math.random() * cols.length)], coin: Math.random() < 0.18 };
    });
    const t0 = performance.now();
    const step = (t) => {
      const el = t - t0;
      g.clearRect(0, 0, innerWidth, innerHeight);
      P.forEach((p) => {
        p.vy += 0.32; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.max(0, 1 - el / 2600);
        if (p.coin) { g.fillStyle = '#ffd34d'; g.strokeStyle = '#2b1a10'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, p.s * 0.8, p.s * 0.8 * Math.abs(Math.cos(p.r * 2)) + 1, 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
        else { g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); }
        g.restore();
      });
      if (el < 2600) requestAnimationFrame(step); else cv.remove();
    };
    requestAnimationFrame(step);
  };

  /* ---------- monete che volano verso il contatore ---------- */
  IM.coinFly = (n, from) => {
    const target = IM.$('#coin-counter');
    if (!target) return;
    const tr = target.getBoundingClientRect();
    const sx = from && from.x != null ? from.x : innerWidth / 2, sy = from && from.y != null ? from.y : innerHeight / 2;
    const count = Math.min(8, Math.max(1, Math.round(n / 5)));
    for (let i = 0; i < count; i++) {
      const c = document.createElement('div');
      c.className = 'coin-fly';
      c.innerHTML = IM.art.coin();
      c.style.left = sx + 'px'; c.style.top = sy + 'px';
      document.body.appendChild(c);
      const dx = tr.left + tr.width / 2 - sx, dy = tr.top + tr.height / 2 - sy;
      const jx = (Math.random() - 0.5) * 80, jy = -40 - Math.random() * 60;
      c.animate([
        { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
        { transform: `translate(calc(-50% + ${jx}px), calc(-50% + ${jy}px)) scale(1.15)`, opacity: 1, offset: 0.3 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.6)`, opacity: 0.9 }
      ], { duration: 750 + i * 70, easing: 'cubic-bezier(.5,0,.3,1)', delay: i * 45 }).onfinish = () => {
        c.remove();
        if (i === count - 1) { target.classList.remove('bump'); void target.offsetWidth; target.classList.add('bump'); }
      };
    }
    const plus = document.createElement('div');
    plus.className = 'plus-float'; plus.textContent = '+' + n;
    plus.style.left = sx + 'px'; plus.style.top = sy + 'px';
    document.body.appendChild(plus);
    setTimeout(() => plus.remove(), 1200);
  };

  /* ---------- toast ---------- */
  IM.toast = (msg, icon = 'sparkle', kind = '') => {
    let wrap = IM.$('#toasts');
    if (!wrap) { wrap = document.createElement('div'); wrap.id = 'toasts'; document.body.appendChild(wrap); }
    const t = document.createElement('div');
    t.className = 'toast ' + kind;
    t.innerHTML = `<span class="toast-ico">${IM.ico(icon)}</span><span>${msg}</span>`;
    wrap.appendChild(t);
    while (wrap.children.length > 3) wrap.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, 3200);
  };

  /* ---------- texture carta generata al volo ---------- */
  IM.paperTexture = () => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    const img = g.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = Math.random();
      const v = n < 0.015 ? 90 : 150 + Math.random() * 60;
      img.data[i] = v * 0.62; img.data[i + 1] = v * 0.45; img.data[i + 2] = v * 0.28;
      img.data[i + 3] = n < 0.015 ? 70 : Math.random() * 26;
    }
    g.putImageData(img, 0, 0);
    g.strokeStyle = 'rgba(110,70,30,.08)'; g.lineWidth = 1;
    for (let i = 0; i < 40; i++) { g.beginPath(); const x = Math.random() * 256, y = Math.random() * 256; g.moveTo(x, y); g.quadraticCurveTo(x + Math.random() * 30, y + Math.random() * 10, x + Math.random() * 50 - 10, y + Math.random() * 20 - 10); g.stroke(); }
    return c.toDataURL('image/png');
  };
})(window.IM);
