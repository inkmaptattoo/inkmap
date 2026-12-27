/* InkyRoad — la fotocamera dentro l'app e il lettore di QR.
   Sugli iPhone il browser non sa leggere i QR da solo, quindi il lettore è scritto qui: niente servizi esterni,
   le immagini restano nel telefono e non vengono né salvate né spedite.
   - IM.lettore.decode(rgba, w, h) → testo del QR, '' se è un QR che non è dei nostri, null se non c'è niente
   - IM.lettore.open({ title, low, onText }) apre la fotocamera a tutto schermo
   Legge i QR che fa l'app (js/qr.js): versioni 1–10, correzione M. */
'use strict';
(function (IM) {
  const LT = IM.lettore = {};

  /* ================= 1. dall'immagine al bianco e nero ================= */
  // ogni punto si confronta con la luce attorno a lui: riflessi e ombre non danno fastidio. 1 = scuro
  const binarize = (g, w, h) => {
    const W = w + 1, I = new Float64Array(W * (h + 1)), out = new Uint8Array(w * h), r = Math.max(8, Math.round(Math.min(w, h) / 9));
    for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * W + x + 1] = I[y * W + x + 1] + s; } }
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), m = (I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0]) / ((x1 - x0) * (y1 - y0));
        out[y * w + x] = g[y * w + x] < m * 0.88 - 1 ? 1 : 0;
      }
    }
    return out;
  };

  /* ================= 2. i tre quadrati agli angoli ================= */
  const ratio = (r) => { const t = r[0] + r[1] + r[2] + r[3] + r[4]; if (t < 9) return false; const m = t / 7, e = m * 0.62; return Math.abs(r[0] - m) < e && Math.abs(r[1] - m) < e && Math.abs(r[2] - 3 * m) < 3 * e * 0.7 && Math.abs(r[3] - m) < e && Math.abs(r[4] - m) < e; };
  // dal punto dato guarda in una direzione e nell'opposta: devono uscire scuro-chiaro-scuro(3)-chiaro-scuro
  const cross = (b, w, h, x, y, dx, dy) => {
    const r = [0, 0, 0, 0, 0], at = (i, j) => (i >= 0 && j >= 0 && i < w && j < h ? b[j * w + i] : -1); let i = x, j = y, back = 0, fwd = 0;
    while (at(i, j) === 1) { back++; i -= dx; j -= dy; } if (!back) return null;
    while (at(i, j) === 0) { r[1]++; i -= dx; j -= dy; } while (at(i, j) === 1 && r[0] < r[1] * 4) { r[0]++; i -= dx; j -= dy; }
    i = x + dx; j = y + dy;
    while (at(i, j) === 1) { fwd++; i += dx; j += dy; } while (at(i, j) === 0) { r[3]++; i += dx; j += dy; } while (at(i, j) === 1 && r[4] < r[3] * 4) { r[4]++; i += dx; j += dy; }
    r[2] = back + fwd; return ratio(r) ? { off: (fwd - back + 1) / 2, len: r[0] + r[1] + r[2] + r[3] + r[4] } : null;
  };
  const finders = (b, w, h) => {
    const out = [];
    for (let y = 0; y < h; y++) {
      let r = [0, 0, 0, 0, 0], st = 0, prev = b[y * w];
      if (!prev) st = -1; // si parte dal primo scuro
      for (let x = 0; x <= w; x++) {
        const c = x < w ? b[y * w + x] : 1 - prev;
        if (c === prev && x < w) { if (st >= 0) r[st]++; continue; }
        // cambio di colore
        if (st === 4 && prev === 1) {
          if (ratio(r)) hit(x - r[4] - r[3] - r[2] / 2, y);
          r = [r[2], r[3], r[4], 0, 0]; st = 2;
        }
        st++; prev = c; if (st > 4) st = 4; r[st] = 1;
      }
    }
    function hit(cx, y) {
      let x = Math.floor(cx); const v = cross(b, w, h, x, y, 0, 1); if (!v) return;
      const cy = y + v.off, o = cross(b, w, h, x, Math.round(cy), 1, 0); if (!o) return; x += o.off;
      if (!cross(b, w, h, Math.round(x), Math.round(cy), 1, 1) && !cross(b, w, h, Math.round(x), Math.round(cy), 1, -1)) return;
      const m = (v.len + o.len) / 14, f = out.find((p) => Math.abs(p.x - x) < m * 2 && Math.abs(p.y - cy) < m * 2);
      if (f) { f.x = (f.x * f.n + x) / (f.n + 1); f.y = (f.y * f.n + cy) / (f.n + 1); f.m = (f.m * f.n + m) / (f.n + 1); f.n++; } else out.push({ x, y: cy, m, n: 1 });
    }
    return out.sort((p, q) => q.n - p.n).slice(0, 9);
  };
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  // terne che stanno ad angolo retto come in un QR, la più bella per prima. Torna [alto a sinistra, alto a destra, basso a sinistra]
  const triples = (f) => {
    const l = [];
    for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) for (let k = j + 1; k < f.length; k++) {
      const P = [f[i], f[j], f[k]], d = [dist(P[1], P[2]), dist(P[0], P[2]), dist(P[0], P[1])], v = d.indexOf(Math.max(...d)), a = d[(v + 1) % 3], c = d[(v + 2) % 3], big = d[v];
      const ms = P.map((p) => p.m), mm = Math.max(...ms), score = Math.abs(a - c) / Math.max(a, c) + Math.abs(big * big - a * a - c * c) / (big * big) + (mm - Math.min(...ms)) / mm;
      if (score > 1.25 || Math.min(a, c) < mm * 9) continue;
      const T = P[v]; let A = P[(v + 1) % 3], B = P[(v + 2) % 3];
      if ((A.x - T.x) * (B.y - T.y) - (A.y - T.y) * (B.x - T.x) < 0) [A, B] = [B, A];
      l.push({ s: score, p: [T, A, B] });
    }
    return l.sort((p, q) => p.s - q.s).slice(0, 5).map((x) => x.p);
  };

  /* ================= 3. raddrizzare e leggere la griglia ================= */
  // prospettiva che porta 4 punti della griglia sui 4 punti della foto
  const persp = (src, dst) => {
    const M = []; src.forEach(([x, y], i) => { const [u, v] = dst[i]; M.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
    for (let c = 0; c < 8; c++) {
      let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-9) return null; [M[c], M[p]] = [M[p], M[c]];
      for (let r = 0; r < 8; r++) if (r !== c) { const k = M[r][c] / M[c][c]; if (k) for (let q = c; q < 9; q++) M[r][q] -= k * M[c][q]; }
    }
    const a = M.map((r, i) => r[8] / r[i]); return (x, y) => { const z = a[6] * x + a[7] * y + 1; return [(a[0] * x + a[1] * y + a[2]) / z, (a[3] * x + a[4] * y + a[5]) / z]; };
  };
  const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const px = (b, w, h, x, y) => { const i = Math.floor(x), j = Math.floor(y); return i >= 0 && j >= 0 && i < w && j < h ? b[j * w + i] : 0; };
  const read = (b, w, h, map, n) => {
    const m = new Uint8Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (const [ax, ay] of [[0.5, 0.5], [0.3, 0.5], [0.7, 0.5], [0.5, 0.3], [0.5, 0.7]]) { const [u, v] = map(x + ax, y + ay); s += px(b, w, h, u, v); } m[y * n + x] = s > 2 ? 1 : 0; }
    return m;
  };
  // il quadratino in basso a destra: si cerca attorno a dove dovrebbe stare
  const aligns = (b, w, h, T, ex, ey, n) => {
    const c = n - 6.5, l = [], base = [T.x + ex[0] * (c - 3.5) + ey[0] * (c - 3.5), T.y + ex[1] * (c - 3.5) + ey[1] * (c - 3.5)], R = Math.min(6, 2.5 + n * 0.09);
    for (let dy = -R; dy <= R; dy += 0.34) for (let dx = -R; dx <= R; dx += 0.34) {
      const X = base[0] + ex[0] * dx + ey[0] * dy, Y = base[1] + ex[1] * dx + ey[1] * dy; let s = 0;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (px(b, w, h, X + ex[0] * i + ey[0] * j, Y + ex[1] * i + ey[1] * j) === (Math.max(Math.abs(i), Math.abs(j)) !== 1 ? 1 : 0)) s++;
      if (s >= 21) l.push({ X, Y, s: s - Math.hypot(dx, dy) * 0.25 });
    }
    l.sort((p, q) => q.s - p.s); const out = [];
    // punti vicini con lo stesso punteggio sono lo stesso quadratino: se ne prende il centro
    const step = Math.hypot(ex[0], ex[1]);
    for (const p of l) { if (out.length > 2) break; if (out.some((q) => Math.hypot(p.X - q[0], p.Y - q[1]) < step * 2)) continue; const near = l.filter((q) => q.s > p.s - 1.2 && Math.hypot(p.X - q.X, p.Y - q.Y) < step * 1.1); out.push([near.reduce((a, q) => a + q.X, 0) / near.length, near.reduce((a, q) => a + q.Y, 0) / near.length]); }
    return out;
  };

  /* ================= 4. dalla griglia al testo ================= */
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0), inv = (a) => EXP[255 - LOG[a]];
  // corregge gli errori di un blocco (Reed-Solomon). false se sono troppi
  const fix = (d, ec) => {
    const N = d.length, S = []; let bad = false;
    for (let i = 0; i < ec; i++) { let s = 0; for (let k = 0; k < N; k++) s = mul(s, EXP[i]) ^ d[k]; S.push(s); if (s) bad = true; }
    if (!bad) return true;
    let C = [1], B = [1], L = 0, m = 1, bb = 1;
    for (let n = 0; n < ec; n++) {
      let dl = S[n]; for (let i = 1; i <= L; i++) dl ^= mul(C[i] || 0, S[n - i]);
      if (!dl) { m++; continue; }
      const T = C.slice(), k = mul(dl, inv(bb)); for (let i = 0; i < B.length; i++) C[i + m] = (C[i + m] || 0) ^ mul(k, B[i]);
      if (2 * L <= n) { L = n + 1 - L; B = T; bb = dl; m = 1; } else m++;
    }
    for (let i = 0; i < C.length; i++) C[i] = C[i] || 0;
    if (L > ec / 2) return false;
    const pos = []; for (let k = 0; k < N; k++) { const xi = EXP[(255 - (N - 1 - k)) % 255]; let v = 0; for (let i = C.length - 1; i >= 0; i--) v = mul(v, xi) ^ C[i]; if (!v) pos.push(k); }
    if (pos.length !== L) return false;
    const O = []; for (let i = 0; i < ec; i++) { let v = 0; for (let j = 0; j <= i; j++) v ^= mul(C[j] || 0, S[i - j]); O.push(v); }
    for (const k of pos) {
      const X = EXP[(N - 1 - k) % 255], xi = inv(X); let o = 0, dv = 0; for (let i = L - 1; i >= 0; i--) o = mul(o, xi) ^ O[i];
      for (let i = 1; i < C.length; i += 2) { let p = 1; for (let q = 0; q < i - 1; q++) p = mul(p, xi); dv ^= mul(C[i], p); }
      if (!dv) return false; d[k] ^= mul(X, mul(o, inv(dv)));
    }
    for (let i = 0; i < ec; i++) { let s = 0; for (let k = 0; k < N; k++) s = mul(s, EXP[i]) ^ d[k]; if (s) return false; }
    return true;
  };
  const FORMATS = Array.from({ length: 32 }, (_, d) => { let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); return ((d << 10) | r) ^ 0x5412; });
  const ones = (x) => { let n = 0; while (x) { x &= x - 1; n++; } return n; };
  const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];
  const BLK = [null, [1, 16, 0, 0, 10], [1, 28, 0, 0, 16], [1, 44, 0, 0, 26], [2, 32, 0, 0, 18], [2, 43, 0, 0, 24], [4, 27, 0, 0, 16], [4, 31, 0, 0, 18], [2, 38, 2, 39, 22], [3, 36, 2, 37, 22], [4, 43, 1, 44, 26]];
  const isFn = (x, y, n, v) => {
    if ((x < 9 && y < 9) || (x >= n - 8 && y < 9) || (x < 9 && y >= n - 8) || x === 6 || y === 6) return true;
    if (v > 6 && ((x >= n - 11 && y < 6) || (y >= n - 11 && x < 6))) return true;
    const al = ALIGN[v], z = al.length - 1; return al.some((ay, i) => al.some((ax, j) => !((!i && !j) || (!i && j === z) || (i === z && !j)) && Math.abs(x - ax) < 3 && Math.abs(y - ay) < 3));
  };
  // '' = è un QR ma non dei nostri; null = lettura non riuscita
  const text = (m, n) => {
    const v = (n - 17) / 4, at = (x, y) => m[y * n + x]; let ok = 0;
    for (let i = 8; i < n - 8; i++) { if (at(i, 6) === 1 - (i % 2)) ok++; if (at(6, i) === 1 - (i % 2)) ok++; }
    if (ok < (n - 16) * 2 * 0.8) return null;
    let f1 = 0, f2 = 0;
    for (let i = 0; i < 15; i++) { const [x, y] = i < 6 ? [8, i] : i === 6 ? [8, 7] : i === 7 ? [8, 8] : i === 8 ? [7, 8] : [14 - i, 8]; f1 |= at(x, y) << i; f2 |= (i < 8 ? at(n - 1 - i, 8) : at(8, n - 15 + i)) << i; }
    let fd = -1, best = 4; FORMATS.forEach((c, d) => { const e = Math.min(ones(c ^ f1), ones(c ^ f2)); if (e < best) { best = e; fd = d; } });
    if (fd < 0) return null; if (fd >> 3) return '';
    const mk = MASK[fd & 7], cw = []; let cur = 0, nb = 0;
    for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let t = 0; t < n; t++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - t : t; if (isFn(x, y, n, v)) continue; cur = (cur << 1) | (at(x, y) ^ (mk(x, y) === 0 ? 1 : 0)); if (++nb === 8) { cw.push(cur); cur = nb = 0; } } }
    const [g1, d1, g2, d2, ec] = BLK[v], bl = Array.from({ length: g1 + g2 }, (_, i) => ({ n: i < g1 ? d1 : d2, d: [] })); let k = 0;
    for (let i = 0; i < Math.max(d1, d2); i++) bl.forEach((q) => { if (i < q.n) q.d.push(cw[k++]); });
    for (let i = 0; i < ec; i++) bl.forEach((q) => q.d.push(cw[k++]));
    const data = []; for (const q of bl) { if (!fix(q.d, ec)) return null; data.push(...q.d.slice(0, q.n)); }
    let p = 0; const take = (c) => { let r = 0; for (let i = 0; i < c; i++, p++) r = (r << 1) | ((data[p >> 3] >> (7 - (p & 7))) & 1); return r; };
    if (take(4) !== 4) return ''; const len = take(v < 10 ? 8 : 16); if (len > data.length) return '';
    try { return new TextDecoder().decode(Uint8Array.from({ length: len }, () => take(8))); } catch (e) { return ''; }
  };

  LT.decodeGray = (g, w, h) => {
    const b = binarize(g, w, h), f = finders(b, w, h); let other = null;
    if (f.length < 3) return null;
    for (const [T, A, B] of triples(f)) {
      const da = dist(T, A), db = dist(T, B), tilt = (P, d) => Math.max(Math.abs(P.x - T.x), Math.abs(P.y - T.y)) / d, m = (T.m + A.m + B.m) / 3 * (tilt(A, da) + tilt(B, db)) / 2, est = Math.round(((da + db) / 2 / m + 7 - 17) / 4);
      for (const v of [est, est + 1, est - 1, est + 2, est - 2]) {
        if (v < 1 || v > 10) continue; const n = 17 + v * 4, ex = [(A.x - T.x) / (n - 7), (A.y - T.y) / (n - 7)], ey = [(B.x - T.x) / (n - 7), (B.y - T.y) / (n - 7)];
        const three = [[3.5, 3.5], [n - 3.5, 3.5], [3.5, n - 3.5]], p3 = [T, A, B].map((p) => [p.x + 0.5, p.y + 0.5]);
        const tries = (v > 1 ? aligns(b, w, h, { x: T.x + 0.5, y: T.y + 0.5 }, ex, ey, n) : []).map((q) => [[n - 6.5, n - 6.5], q]).concat([[[n - 3.5, n - 3.5], [p3[1][0] + p3[2][0] - p3[0][0], p3[1][1] + p3[2][1] - p3[0][1]]]]);
        for (const [s4, d4] of tries) { const map = persp(three.concat([s4]), p3.concat([d4])); if (!map) continue; const t = text(read(b, w, h, map, n), n); if (t) return t; if (t === '') other = ''; }
      }
    }
    return other;
  };
  LT.decode = (rgba, w, h) => { const g = new Uint8Array(w * h); for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8; return LT.decodeGray(g, w, h); };

  /* ================= 5. la fotocamera a tutto schermo ================= */
  let stream = null, timer = 0, opt = null, native = null, cv = null, last = '', lastT = 0;
  const el = (s) => document.querySelector('#cam ' + s);
  const grab = (src, sw, sh, side) => { // il quadrato centrale, ridotto
    if (!cv) cv = document.createElement('canvas'); const q = Math.min(sw, sh), n = Math.min(side, q); cv.width = cv.height = n;
    const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(src, (sw - q) / 2, (sh - q) / 2, q, q, 0, 0, n, n); return c.getImageData(0, 0, n, n);
  };
  const tick = async () => {
    const vd = el('video'); if (!stream || !opt || !vd) return;
    if (vd.readyState > 1 && vd.videoWidth) {
      let t = null; try { const im = grab(vd, vd.videoWidth, vd.videoHeight, 560); t = LT.decode(im.data, im.width, im.height); } catch (e) { console.warn('InkyRoad: lettore', e && e.message); }
      if (!t && native) { try { const l = await native.detect(vd); if (l.length) t = l[0].rawValue; } catch (e) { native = null; } }
      if (!stream || !opt) return;
      // lo stesso codice sbagliato non ripete l'avviso di continuo
      if (t != null && !(t === last && Date.now() - lastT < 2500)) { last = t; lastT = Date.now(); if (opt.onText(t) === true) return; }
    }
    timer = setTimeout(tick, 110);
  };
  const stop = () => { clearTimeout(timer); if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; };
  const start = async () => {
    stop(); const mine = opt; if (!mine) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { mine.onFail('no'); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
      if (opt !== mine) { s.getTracks().forEach((t) => t.stop()); return; } // chiusa mentre si aspettava il permesso
      stream = s; const vd = el('video'); vd.srcObject = s; await vd.play().catch(() => {}); el('.cam-box').classList.add('live'); last = ''; tick();
    } catch (e) { if (opt === mine) mine.onFail(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'permesso' : 'no'); }
  };
  LT.open = (o) => {
    LT.close(); opt = o; if (!native && 'BarcodeDetector' in window) { try { native = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { native = null; } }
    document.body.insertAdjacentHTML('beforeend', `<div id="cam" role="dialog" aria-modal="true" aria-label="${IM.esc(o.title)}"><div class="cam-box"><video playsinline muted autoplay></video><i class="cam-frame"></i><div class="cam-mid"></div></div><div class="cam-top"><button class="icon-btn" data-a="camX" aria-label="Chiudi la fotocamera">${IM.ico('x')}</button><b>${IM.esc(o.title)}</b></div><div class="cam-low" aria-live="polite">${o.low}</div></div>`);
    el('[data-a=camX]').focus(); start();
  };
  LT.low = (html) => { const l = el('.cam-low'); if (l) l.innerHTML = html; };
  LT.mid = (html) => { const l = el('.cam-mid'); if (l) l.innerHTML = html; };
  LT.freeze = () => { clearTimeout(timer); const v = el('video'); if (v) v.pause(); const b = el('.cam-box'); if (b) b.classList.add('still'); };
  LT.again = () => { LT.mid(''); LT.low(opt ? opt.low : ''); const b = el('.cam-box'); if (b) b.classList.remove('still'); last = ''; if (stream && stream.active) { const v = el('video'); if (v) v.play().catch(() => {}); clearTimeout(timer); tick(); } else start(); };
  LT.isOpen = () => !!opt;
  LT.close = () => { const o = opt; opt = null; stop(); const c = document.getElementById('cam'); if (c) c.remove(); if (o && o.onClose) o.onClose(); };
  // una foto già fatta: si prova a più grandezze
  LT.fromFile = async (file) => {
    const url = URL.createObjectURL(file);
    try {
      const im = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; }); let other = null;
      for (const n of [560, 900, 1300, 360]) { const d = grab(im, im.naturalWidth, im.naturalHeight, n), t = LT.decode(d.data, d.width, d.height); if (t) return t; if (t === '') other = ''; }
      return other;
    } catch (e) { return null; } finally { URL.revokeObjectURL(url); }
  };
  IM.A.camX = () => { IM.sfx('click'); LT.close(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && opt) { e.stopPropagation(); LT.close(); } }, true);
  // app in secondo piano: la fotocamera si spegne, al ritorno riparte se si stava ancora inquadrando
  document.addEventListener('visibilitychange', () => { if (!opt) return; if (document.hidden) stop(); else if (!el('.still')) start(); });
})(window.IM);
