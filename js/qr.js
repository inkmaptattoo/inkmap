/* InkyRoad · QR personali degli studi.
   - Ogni studio ha il suo QR: apre la sua scheda e ricorda chi ha portato il cliente.
   - Se il cliente poi crea l'account, il database lo conta per quello studio (tabella refs).
   - Chi porta più clienti diventa «Studio ambasciatore»: distintivo, puntino in evidenza, un po' più in alto nelle liste.
   - Materiali da stampare: cartello per il bancone, adesivo per la vetrina, cartoncino della cura del tatuaggio.
   Il generatore del QR è scritto qui (niente librerie esterne): modalità byte, correzione M, versioni 1–10. */
(function (IM) {
  const S = IM.S, D = () => S.data;
  const APP = 'InkyRoad';
  const QR = (IM.qr = {});

  /* ================= generatore QR ================= */
  // [blocchi gruppo 1, dati per blocco, blocchi gruppo 2, dati per blocco, correzione per blocco] — livello M
  const BLK = [null, [1, 16, 0, 0, 10], [1, 28, 0, 0, 16], [1, 44, 0, 0, 26], [2, 32, 0, 0, 18], [2, 43, 0, 0, 24], [4, 27, 0, 0, 16], [4, 31, 0, 0, 18], [2, 38, 2, 39, 22], [3, 36, 2, 37, 22], [4, 43, 1, 44, 26]];
  const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const gmul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z & 0xff; };
  const rsDiv = (deg) => {
    const r = new Array(deg).fill(0); r[deg - 1] = 1; let root = 1;
    for (let i = 0; i < deg; i++) { for (let j = 0; j < deg; j++) { r[j] = gmul(r[j], root); if (j + 1 < deg) r[j] ^= r[j + 1]; } root = gmul(root, 2); }
    return r;
  };
  const rsRem = (data, div) => {
    const r = div.map(() => 0);
    data.forEach((b) => { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= gmul(c, f); }); });
    return r;
  };
  const bit = (x, i) => ((x >>> i) & 1) !== 0;

  QR.matrix = (text) => {
    const bytes = Array.from(new TextEncoder().encode(text));
    let ver = 0, dataCw = 0;
    for (let v = 1; v <= 10; v++) {
      const b = BLK[v], cw = b[0] * b[1] + b[2] * b[3];
      if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= cw * 8) { ver = v; dataCw = cw; break; }
    }
    if (!ver) throw new Error('Testo troppo lungo per il QR');
    // bit dei dati
    const bits = [];
    const push = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    push(4, 4); push(bytes.length, ver < 10 ? 8 : 16); bytes.forEach((b) => push(b, 8));
    push(0, Math.min(4, dataCw * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
    for (let p = 0xec; data.length < dataCw; p ^= 0xec ^ 0x11) data.push(p);
    // blocchi + correzione, poi intreccio
    const [g1, d1, g2, d2, ec] = BLK[ver], div = rsDiv(ec), blocks = [];
    let k = 0;
    for (let i = 0; i < g1 + g2; i++) { const n = i < g1 ? d1 : d2; const dat = data.slice(k, k + n); k += n; blocks.push({ dat, ecc: rsRem(dat, div) }); }
    const all = [];
    for (let i = 0; i < Math.max(d1, d2); i++) blocks.forEach((b) => { if (i < b.dat.length) all.push(b.dat[i]); });
    for (let i = 0; i < ec; i++) blocks.forEach((b) => all.push(b.ecc[i]));
    // griglia
    const size = 17 + ver * 4;
    const mod = Array.from({ length: size }, () => new Array(size).fill(false));
    const fn = Array.from({ length: size }, () => new Array(size).fill(false));
    const set = (x, y, dark) => { if (x < 0 || y < 0 || x >= size || y >= size) return; mod[y][x] = dark; fn[y][x] = true; };
    for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); } };
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    const al = ALIGN[ver], last = al.length - 1;
    al.forEach((ay, i) => al.forEach((ax, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
    const drawFormat = (mask) => {
      const dat = (0 << 3) | mask; // livello M = 00
      let rem = dat; for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const b = ((dat << 10) | rem) ^ 0x5412;
      for (let i = 0; i <= 5; i++) set(8, i, bit(b, i));
      set(8, 7, bit(b, 6)); set(8, 8, bit(b, 7)); set(7, 8, bit(b, 8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(b, i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(b, i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(b, i));
      set(8, size - 8, true);
    };
    drawFormat(0);
    if (ver >= 7) {
      let rem = ver; for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      const b = (ver << 12) | rem;
      for (let i = 0; i < 18; i++) { const a = size - 11 + (i % 3), c = Math.floor(i / 3); set(a, c, bit(b, i)); set(c, a, bit(b, i)); }
    }
    // dati a zig-zag
    let n = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
          if (!fn[y][x] && n < all.length * 8) { mod[y][x] = bit(all[n >>> 3], 7 - (n & 7)); n++; }
        }
      }
    }
    // maschera: provo le 8 e tengo quella con meno penalità
    const MASK = [
      (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
      (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
      (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
    ];
    const apply = (m) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && MASK[m](x, y)) mod[y][x] = !mod[y][x]; };
    const at = (x, y, col) => (col ? mod[x][y] : mod[y][x]);
    const penalty = () => {
      let p = 0, dark = 0;
      for (let col = 0; col < 2; col++) {
        for (let a = 0; a < size; a++) {
          let run = 1;
          for (let b = 1; b <= size; b++) {
            if (b < size && at(b, a, col) === at(b - 1, a, col)) run++;
            else { if (run >= 5) p += 3 + (run - 5); run = 1; }
          }
          for (let b = 0; b + 10 < size; b++) {
            const s = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((o) => (at(b + o, a, col) ? 1 : 0)).join('');
            if (s === '10111010000' || s === '00001011101') p += 40;
          }
        }
      }
      for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) { const c = mod[y][x]; if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) p += 3; }
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (mod[y][x]) dark++;
      p += Math.floor(Math.abs(dark * 100 / (size * size) - 50) / 5) * 10;
      return p;
    };
    let best = 0, bestP = Infinity;
    for (let m = 0; m < 8; m++) { apply(m); drawFormat(m); const pp = penalty(); if (pp < bestP) { bestP = pp; best = m; } apply(m); }
    apply(best); drawFormat(best);
    return { size, ver, mask: best, dark: (x, y) => mod[y][x] };
  };

  // QR come <path> (x, y = angolo in alto a sinistra, w = lato, colori)
  QR.path = (text, x, y, w, fg = '#1b1310') => {
    const m = QR.matrix(text), q = 4, u = w / (m.size + q * 2);
    let d = '';
    for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) if (m.dark(c, r)) d += `M${(x + (c + q) * u).toFixed(2)} ${(y + (r + q) * u).toFixed(2)}h${u.toFixed(2)}v${u.toFixed(2)}h-${u.toFixed(2)}z`;
    return `<path d="${d}" fill="${fg}" shape-rendering="crispEdges"/>`;
  };
  QR.svg = (text, px = 240) => `<svg class="qr-svg" viewBox="0 0 ${px} ${px}" width="${px}" height="${px}" role="img" aria-label="Codice QR"><rect width="${px}" height="${px}" fill="#fffaf0"/>${QR.path(text, 0, 0, px)}</svg>`;

  /* ================= link del QR e cliente portato ================= */
  QR.link = (sid) => location.origin + location.pathname + '?s=' + encodeURIComponent(sid);
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* niente */ } } };
  const DAY = 864e5, REF_DAYS = 60;
  const ago = (k) => IM.isoDay(new Date(Date.now() - k * DAY));
  // lo studio che ha portato questo telefono nell'app (vale 60 giorni dall'ultima scansione)
  QR.ref = () => { const r = store.get('inkmap.ref'); return r && Date.now() - r.t < REF_DAYS * DAY ? r.sid : null; };
  let arrived = null; // studio del QR con cui si è aperta l'app adesso
  QR.init = () => {
    const sid = new URLSearchParams(location.search).get('s');
    if (!sid) return;
    try { history.replaceState(null, '', location.pathname + location.search.replace(/([?&])s=[^&]*&?/, '$1').replace(/[?&]$/, '') + location.hash); } catch (e) { /* niente */ }
    const s = IM.studio(sid);
    if (!s || s.status !== 'approved' || s.suspended) return;
    store.set('inkmap.ref', { sid, t: Date.now() });
    arrived = sid;
    // una scansione al giorno per telefono
    const today = IM.today(), seen = store.get('inkmap.qrseen') || {};
    if (seen[sid] !== today) {
      seen[sid] = today; store.set('inkmap.qrseen', seen);
      if (IM.cloud && IM.cloud.on) IM.cloud.qrHit(sid);
      else { const q = demo(); q.hits[sid] = q.hits[sid] || {}; q.hits[sid][today] = (q.hits[sid][today] || 0) + 1; IM.save(); }
    }
    const sp = IM.$('#splash'); if (sp) sp.remove();
    setTimeout(() => IM.openStudio(sid), 350);
  };
  // riquadro di benvenuto sulla scheda dello studio, per chi arriva dal QR e non ha ancora l'account
  QR.welcome = (sid) => {
    if (arrived !== sid || S.session.role !== 'visitor') return '';
    const s = IM.studio(sid);
    return `<div class="qr-hello"><span class="qr-hello-ico">🧭</span><span><b>Benvenuto a bordo da ${IM.esc(s.name)}!</b><small>Crea l'account gratis: salvi i lavori dei tuoi tatuatori, ricevi gli avvisi di walk-in e guest e ti regaliamo dei dobloni.</small></span><button class="btn primary sm" data-a="auth">${IM.ico('anchor')} Crea l'account</button></div>`;
  };

  /* ================= numeri: scansioni, clienti, livelli ================= */
  // demo: tutto nel salvataggio locale, con qualche numero di esempio
  const demo = () => {
    const d = D();
    if (!d.qrDemo2) {
      d.qrDemo2 = { hits: {}, refs: {} };
      d.studios.filter((s) => s.status === 'approved').forEach((s, i) => {
        const n = i % 4 === 0 ? 4 + (IM.hash(s.id) % 30) : IM.hash(s.id) % 5;
        if (n) d.qrDemo2.refs[s.id] = n;
        const h = {}; for (let k = 0; k < 30; k += 3) h[ago(k)] = (IM.hash(s.id + k) % 9) + (n ? 2 : 0);
        d.qrDemo2.hits[s.id] = h;
      });
    }
    return d.qrDemo2;
  };
  let ranks = new Map(); // studio → clienti portati negli ultimi 90 giorni
  QR.loadRanks = async () => {
    if (IM.cloud && IM.cloud.on) ranks = await IM.cloud.qrRanks();
    else ranks = new Map(Object.entries(demo().refs));
  };
  const LV = [[0, ''], [5, 'Studio ambasciatore'], [15, 'Ambasciatore d\'argento'], [30, 'Ambasciatore d\'oro']];
  QR.count = (sid) => ranks.get(sid) || 0;
  QR.lvl = (sid) => { const n = QR.count(sid); let l = 0; LV.forEach(([min], i) => { if (i && n >= min) l = i; }); return l; };
  // per gli ordinamenti: uno studio ambasciatore sembra un po' più vicino (al massimo il 30%)
  QR.near = (sid, km) => km / (1 + 0.1 * QR.lvl(sid));
  QR.badge = (sid) => { const l = QR.lvl(sid); return l ? `<span class="qr-badge l${l}" title="Ha portato ${QR.count(sid)} clienti nell'app negli ultimi 90 giorni">${'⭐'.repeat(l)} ${LV[l][1]}</span>` : ''; };
  QR.stats = async (sid) => {
    if (IM.cloud && IM.cloud.on) return IM.cloud.qrStats(sid);
    const q = demo(), h = q.hits[sid] || {}, lim = ago(30);
    return { scans30: Object.entries(h).filter(([d]) => d >= lim).reduce((a, [, n]) => a + n, 0), scans: Object.values(h).reduce((a, n) => a + n, 0), signups: q.refs[sid] || 0, signups90: q.refs[sid] || 0 };
  };

  /* ================= Bottega: il tuo QR ================= */
  QR.studioTab = (s) => {
    const link = QR.link(s.id), n = QR.count(s.id), l = QR.lvl(s.id), next = LV[l + 1];
    setTimeout(() => fillStats(s.id), 0);
    return `<div class="qr-card card pad">
        <button class="qr-big" data-a="qrShare" aria-label="Condividi il QR">${QR.svg(link, 220)}<span class="qr-tap">${IM.ico('send', 'tiny')} Tocca per condividere</span></button>
        <div class="qr-side">
          <h3 class="pirate">Il QR di ${IM.esc(s.name)}</h3>
          <p class="small">Chi lo inquadra apre direttamente la tua scheda. Se poi crea l'account, il cliente viene contato come portato da te.</p>
          <div class="qr-link"><input readonly value="${IM.esc(link)}" aria-label="Link del tuo QR"><button class="btn sm" data-a="qrCopy" data-link="${IM.esc(link)}">${IM.ico('send')} Copia</button></div>
        </div></div>
      <div class="kpis" id="qr-kpis"><div><b>…</b><small>scansioni (30 giorni)</small></div><div><b>…</b><small>clienti iscritti</small></div><div class="${l ? 'gold' : ''}"><b>${'⭐'.repeat(l) || '—'}</b><small>${l ? LV[l][1] : 'livello'}</small></div></div>
      <div class="note ${l ? 'orange' : ''}">${IM.ico('star')} <span>${next ? `<b>Ti mancano ${next[0] - n} clienti</b> per diventare «${next[1]}» (contano i clienti degli ultimi 90 giorni).` : '<b>Sei al livello più alto!</b>'} Gli studi ambasciatori hanno un distintivo sulla scheda, il puntino in evidenza sulla mappa e salgono nelle liste degli studi vicini.</span></div>
      <h3 class="sec-t">Da stampare</h3>
      <div class="qr-mats">
        <button class="card qr-mat" data-a="qrMat" data-k="banco"><span class="qr-mat-ico">🪧</span><b>Cartello per il bancone</b><small>A5, da appoggiare alla cassa</small></button>
        <button class="card qr-mat" data-a="qrMat" data-k="vetro"><span class="qr-mat-ico">🔵</span><b>Adesivo per la vetrina</b><small>Rotondo, 10 cm</small></button>
        <button class="card qr-mat" data-a="qrMat" data-k="cura"><span class="qr-mat-ico">🩹</span><b>Cartoncino cura del tatuaggio</b><small>Formato biglietto da visita</small></button>
      </div>
      <p class="tiny muted">Consiglio: il cartoncino della cura va dato subito dopo il tatuaggio, insieme alla pellicola. È il momento in cui il cliente è più contento.</p>`;
  };
  const fillStats = async (sid) => {
    const el = IM.$('#qr-kpis'); if (!el) return;
    try {
      const st = await QR.stats(sid); const box = IM.$('#qr-kpis'); if (!box || !st) return;
      const b = box.querySelectorAll('b'); b[0].textContent = IM.fmtNum(st.scans30); b[1].textContent = IM.fmtNum(st.signups);
    } catch (e) { /* i numeri restano «…» */ }
  };
  IM.A.qrCopy = async (el) => {
    try { await navigator.clipboard.writeText(el.dataset.link); IM.toast('Link copiato!', 'check'); }
    catch (e) { const i = el.parentNode.querySelector('input'); if (i) { i.select(); IM.toast('Tieni premuto sul link per copiarlo.', 'info'); } }
  };

  /* ================= materiali da stampare ================= */
  const P = { bg: '#f3e6c4', ink: '#2b1a10', or: '#ff7a1a', soft: '#7a5a3a' };
  const FONT = "'Pirata One', Georgia, serif", BODY = "Georgia, 'Times New Roman', serif";
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const fit = (name, base, max) => Math.min(base, Math.floor(max / Math.max(1, name.length * 0.52)));
  const MATS = {
    banco: { w: 1480, h: 2100, mm: [148, 210], file: 'cartello-bancone', title: 'Cartello per il bancone' },
    vetro: { w: 1000, h: 1000, mm: [100, 100], file: 'adesivo-vetrina', title: 'Adesivo per la vetrina' },
    cura: { w: 850, h: 550, mm: [85, 55], file: 'cartoncino-cura', title: 'Cartoncino cura del tatuaggio' },
  };
  const matSVG = (k, s, sizeAttr = '') => {
    const m = MATS[k], link = QR.link(s.id), name = esc(s.name);
    const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${m.w} ${m.h}" ${sizeAttr}>`;
    if (k === 'banco') {
      return `${head}<rect width="1480" height="2100" fill="${P.bg}"/><rect x="40" y="40" width="1400" height="2020" rx="40" fill="none" stroke="${P.ink}" stroke-width="10"/><rect x="70" y="70" width="1340" height="1960" rx="28" fill="none" stroke="${P.ink}" stroke-width="3" stroke-dasharray="18 14"/>
        <text x="740" y="250" text-anchor="middle" font-family="${FONT}" font-size="120" fill="${P.ink}">Siamo sulla mappa</text>
        <text x="740" y="380" text-anchor="middle" font-family="${FONT}" font-size="120" fill="${P.or}" stroke="${P.ink}" stroke-width="3" paint-order="stroke">del tesoro!</text>
        <rect x="290" y="470" width="900" height="900" rx="30" fill="#fffaf0" stroke="${P.ink}" stroke-width="8"/>${QR.path(link, 315, 495, 850, P.ink)}
        <text x="740" y="1520" text-anchor="middle" font-family="${FONT}" font-size="${fit(s.name, 110, 1250)}" fill="${P.ink}">${name}</text>
        <text x="740" y="1640" text-anchor="middle" font-family="${BODY}" font-size="52" fill="${P.ink}">Inquadra il codice e scopri</text>
        <text x="740" y="1712" text-anchor="middle" font-family="${BODY}" font-size="52" fill="${P.ink}">i nostri lavori, i walk-in e i guest in arrivo</text>
        <text x="740" y="1900" text-anchor="middle" font-family="${FONT}" font-size="64" fill="${P.soft}">${APP} · la mappa dei tatuatori italiani</text></svg>`;
    }
    if (k === 'vetro') {
      return `${head}<circle cx="500" cy="500" r="490" fill="${P.bg}" stroke="${P.ink}" stroke-width="14"/><circle cx="500" cy="500" r="450" fill="none" stroke="${P.ink}" stroke-width="3" stroke-dasharray="14 10"/>
        <text x="500" y="175" text-anchor="middle" font-family="${FONT}" font-size="78" fill="${P.ink}">Siamo sulla mappa</text>
        <rect x="270" y="225" width="460" height="460" rx="20" fill="#fffaf0" stroke="${P.ink}" stroke-width="6"/>${QR.path(link, 280, 235, 440, P.ink)}
        <text x="500" y="770" text-anchor="middle" font-family="${FONT}" font-size="${fit(s.name, 72, 620)}" fill="${P.or}" stroke="${P.ink}" stroke-width="2" paint-order="stroke">${name}</text>
        <text x="500" y="850" text-anchor="middle" font-family="${BODY}" font-size="40" fill="${P.ink}">Inquadrami · ${APP}</text></svg>`;
    }
    const tips = ['Lascia la pellicola il tempo che ti dice il tatuatore', 'Lava con acqua tiepida e sapone neutro', 'Crema in strato sottile 2–3 volte al giorno', 'Niente sole, mare e piscina per 2–3 settimane', 'Non grattare e non togliere le crosticine'];
    return `${head}<rect width="850" height="550" fill="${P.bg}"/><rect x="14" y="14" width="822" height="522" rx="22" fill="none" stroke="${P.ink}" stroke-width="5"/>
      <text x="44" y="92" font-family="${FONT}" font-size="54" fill="${P.ink}">Cura del tatuaggio</text>
      ${tips.map((t, i) => `<circle cx="56" cy="${150 + i * 62}" r="8" fill="${P.or}" stroke="${P.ink}" stroke-width="2"/><text x="76" y="${159 + i * 62}" font-family="${BODY}" font-size="25" fill="${P.ink}">${esc(t)}</text>`).join('')}
      <text x="44" y="500" font-family="${BODY}" font-style="italic" font-size="21" fill="${P.soft}">Segui sempre le indicazioni del tuo tatuatore.</text>
      <rect x="610" y="120" width="210" height="210" rx="12" fill="#fffaf0" stroke="${P.ink}" stroke-width="4"/>${QR.path(link, 615, 125, 200, P.ink)}
      <text x="715" y="372" text-anchor="middle" font-family="${FONT}" font-size="${fit(s.name, 34, 220)}" fill="${P.ink}">${name}</text>
      <text x="715" y="410" text-anchor="middle" font-family="${BODY}" font-size="20" fill="${P.ink}">Rivedi i tuoi lavori</text>
      <text x="715" y="436" text-anchor="middle" font-family="${BODY}" font-size="20" fill="${P.ink}">su ${APP}</text></svg>`;
  };
  let matCur = null;
  IM.A.qrMat = (el) => {
    const s = IM.myStudio(); if (!s) return;
    matCur = el.dataset.k; const m = MATS[matCur];
    IM.sfx('pop');
    IM.modal(`<h3>${m.title}</h3><div class="qr-prev ${matCur}">${matSVG(matCur, s)}</div>
      <p class="tiny muted">Misura di stampa: ${m.mm[0]} × ${m.mm[1]} mm. Puoi scaricare l'immagine e mandarla a una tipografia, oppure stamparla da qui.</p>
      <div class="row-btns"><button class="btn primary" data-a="qrPng">${IM.ico('image')} Scarica l'immagine</button><button class="btn" data-a="qrPrint">${IM.ico('scroll')} Stampa</button></div>`, { cls: 'qr-modal' });
  };
  const toPng = (svg, w, h) => new Promise((ok, ko) => {
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height); c.toBlob((b) => (b ? ok(b) : ko(new Error('png'))), 'image/png'); };
    img.onerror = ko;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
  IM.A.qrPng = async () => {
    const s = IM.myStudio(); if (!s || !matCur) return;
    const m = MATS[matCur], name = `${m.file}-${s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.png`;
    try {
      const blob = await toPng(matSVG(matCur, s), m.w, m.h), file = new File([blob], name, { type: 'image/png' });
      if (IM.isMobile() && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: m.title }); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      IM.toast('Immagine scaricata!', 'check');
    } catch (e) { if (!e || e.name !== 'AbortError') IM.toast('Non sono riuscito a creare l\'immagine. Prova con «Stampa».', 'info'); }
  };
  IM.A.qrPrint = () => {
    const s = IM.myStudio(); if (!s || !matCur) return;
    const m = MATS[matCur], w = window.open('', '_blank');
    if (!w) { IM.toast('Il browser ha bloccato la finestra di stampa.', 'info'); return; }
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(m.title)}</title><link href="https://fonts.googleapis.com/css2?family=Pirata+One&display=swap" rel="stylesheet"><style>@page{size:${m.mm[0]}mm ${m.mm[1]}mm;margin:0}html,body{margin:0}svg{display:block}</style></head><body>${matSVG(matCur, s, `width="${m.mm[0]}mm" height="${m.mm[1]}mm"`)}<script>(document.fonts?document.fonts.ready:Promise.resolve()).then(function(){setTimeout(function(){window.print()},300)})<\/script></body></html>`);
    w.document.close();
  };

  /* ================= toccare il QR: condividerlo (WhatsApp e simili) ================= */
  const shareSVG = (s) => {
    const link = QR.link(s.id), name = esc(s.name);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000"><rect width="800" height="1000" fill="${P.bg}"/><rect x="24" y="24" width="752" height="952" rx="30" fill="none" stroke="${P.ink}" stroke-width="8"/>
      <text x="400" y="120" text-anchor="middle" font-family="${FONT}" font-size="64" fill="${P.ink}">Vieni a trovarci!</text>
      <text x="400" y="200" text-anchor="middle" font-family="${FONT}" font-size="${fit(s.name, 62, 680)}" fill="${P.or}" stroke="${P.ink}" stroke-width="2" paint-order="stroke">${name}</text>
      <rect x="160" y="240" width="480" height="480" rx="18" fill="#fffaf0" stroke="${P.ink}" stroke-width="6"/>${QR.path(link, 170, 250, 460, P.ink)}
      <text x="400" y="800" text-anchor="middle" font-family="${BODY}" font-size="34" fill="${P.ink}">Inquadra il codice per vedere</text>
      <text x="400" y="846" text-anchor="middle" font-family="${BODY}" font-size="34" fill="${P.ink}">i nostri lavori e prenotare</text>
      <text x="400" y="930" text-anchor="middle" font-family="${FONT}" font-size="40" fill="${P.soft}">${APP}</text></svg>`;
  };
  /* ---------- condividere un QR: parte SEMPRE anche il link scritto ---------- */
  // telefono: menu di condivisione con l'immagine del QR e il messaggio con il link;
  // computer (o se il telefono non lo permette): finestra con WhatsApp (messaggio con il link),
  // «Copia il link» e «Scarica il QR»
  let shareCur = null;
  QR.share = async ({ text, link, svg, w = 400, h = 500, fname = 'qr.png', title = APP }) => {
    const full = text.includes(link) ? text : `${text} ${link}`;
    let blob = null;
    if (svg) { try { blob = await toPng(svg, w, h); } catch (e) { /* solo il link */ } }
    if (IM.isMobile() && navigator.share) {
      try {
        const file = blob ? new File([blob], fname, { type: 'image/png' }) : null;
        if (file && navigator.canShare && navigator.canShare({ files: [file], text: full })) await navigator.share({ files: [file], text: full, title });
        else await navigator.share({ title, text: full });
        return;
      } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    shareCur = { blob, fname, link, full };
    IM.sfx('pop');
    IM.modal(`<h3>${IM.ico('send')} Condividi</h3>
      <p class="small">Il messaggio parte con il link:</p><p class="qr-linkbox">${esc(link)}</p>
      <div class="row-btns"><a class="btn primary" href="https://wa.me/?text=${encodeURIComponent(full)}" target="_blank" rel="noopener">${IM.ico('chat')} Manda su WhatsApp</a>
        <button class="btn" data-a="qrCopyLink">${IM.ico('send')} Copia il link</button>${blob ? `<button class="btn" data-a="qrDlImg">${IM.ico('image')} Scarica il QR</button>` : ''}</div>
      ${blob ? '<p class="tiny muted">Vuoi mandare anche l\'immagine del QR? Scaricala e allegala al messaggio.</p>' : ''}`, { cls: 'narrow' });
  };
  IM.A.qrCopyLink = async () => {
    if (!shareCur) return;
    try { await navigator.clipboard.writeText(shareCur.full); IM.toast('Messaggio con il link copiato! Incollalo su WhatsApp.', 'check'); }
    catch (e) { IM.toast('Seleziona il link e copialo a mano.', 'info'); }
  };
  IM.A.qrDlImg = () => {
    if (!shareCur || !shareCur.blob) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(shareCur.blob); a.download = shareCur.fname; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    IM.toast('QR scaricato.', 'check');
  };
  IM.A.qrShare = () => {
    const s = IM.myStudio(); if (!s) return;
    const link = QR.link(s.id);
    return QR.share({ text: `${s.name} è su ${APP}: guarda i nostri lavori e prenota da qui ${link}`, link, svg: shareSVG(s), title: s.name,
      fname: 'qr-' + s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.png' });
  };

  /* ================= Plancia: classifica dei QR ================= */
  QR.adminTab = () => {
    setTimeout(fillBoard, 0);
    return `<p class="muted small">Quanti clienti ha portato nell'app ogni studio con il suo QR. Le scansioni contano un telefono al giorno; i clienti iscritti contano chi ha creato l'account entro 60 giorni dalla scansione.</p><div id="qr-board">${IM.ico('compass')} Carico i numeri…</div>`;
  };
  const fillBoard = async () => {
    let rows = [];
    try {
      if (IM.cloud && IM.cloud.on) rows = await IM.cloud.qrBoard();
      else { const q = demo(); rows = Object.keys(q.hits).map((sid) => ({ sid, scans: Object.values(q.hits[sid]).reduce((a, n) => a + n, 0), signups: q.refs[sid] || 0 })); }
    } catch (e) { rows = null; }
    const el = IM.$('#qr-board'); if (!el) return;
    if (!rows) { el.innerHTML = '<p class="muted">Non riesco a leggere i numeri adesso.</p>'; return; }
    rows = rows.filter((r) => IM.studio(r.sid)).sort((a, b) => b.signups - a.signups || b.scans - a.scans);
    el.innerHTML = rows.length ? `<div class="qr-table"><div class="qr-tr th"><span>Studio</span><span>Scansioni</span><span>Clienti</span></div>${rows.map((r) => `<div class="qr-tr"><span><b>${IM.esc(IM.studio(r.sid).name)}</b> ${QR.badge(r.sid)}</span><span>${IM.fmtNum(r.scans)}</span><span><b>${IM.fmtNum(r.signups)}</b></span></div>`).join('')}</div>` : '<p class="muted">Nessuna scansione per ora.</p>';
  };
  /* ================= «Mostra QR»: il cliente lo inquadra al bancone ================= */
  IM.A.qrShow = () => {
    const s = IM.myStudio(); if (!s) return;
    IM.sfx('pop');
    IM.modal(`<div class="qr-show"><h2 class="pirate">Inquadra e sali a bordo!</h2><div class="qr-show-code">${QR.svg(QR.link(s.id), 300)}</div><b>${IM.esc(s.name)}</b><small>Apri la fotocamera del telefono e inquadra il codice: entri nella nostra scheda e crei l'account gratis.</small></div><button class="btn block" data-a="qrShare">${IM.ico('send')} Manda il QR su WhatsApp</button>`, { cls: 'narrow qr-modal' });
  };

  /* ================= «Porta un amico»: dobloni per ogni amico iscritto ================= */
  const FRIEND = 25, NEWBIE = 10, MAXF = 50; // dobloni a chi invita, a chi arriva, amici premiati al massimo
  QR.FRIEND = FRIEND;
  const myCode = () => (IM.cloud && IM.cloud.on ? IM.cloud.uid() : IM.userId());
  QR.inviteLink = () => { const c = myCode(); return location.origin + location.pathname + (c ? '?a=' + encodeURIComponent(c) : ''); };
  // chi mi ha invitato (vale 60 giorni), da mandare al database quando creo l'account
  QR.inviter = () => { const r = store.get('inkmap.inv'); return r && Date.now() - r.t < REF_DAYS * DAY ? r.uid : null; };
  const takeInvite = () => {
    const a = new URLSearchParams(location.search).get('a');
    if (!a) return;
    try { history.replaceState(null, '', location.pathname + location.search.replace(/([?&])a=[^&]*&?/, '$1').replace(/[?&]$/, '') + location.hash); } catch (e) { /* niente */ }
    if (!/^[\w-]{6,64}$/.test(a) || a === myCode()) return;
    store.set('inkmap.inv', { uid: a, t: Date.now() });
    if (S.session.role === 'visitor') setTimeout(() => IM.toast(`Un amico ti ha invitato! Crea l'account e ricevi <b>${NEWBIE} dobloni</b> di benvenuto.`, 'coin'), 1400);
  };
  const baseInit = QR.init;
  QR.init = () => { takeInvite(); baseInit(); setTimeout(QR.payInvites, 2500); };
  // regalo di benvenuto a chi è arrivato con un invito (una volta sola, dopo aver creato l'account)
  QR.welcomeGift = () => {
    if (!QR.inviter() || S.game.invGift) return;
    S.game.invGift = true; store.set('inkmap.inv', null);
    setTimeout(() => { IM.earn(NEWBIE); IM.toast(`Il tuo amico ti ha portato a bordo: <b>+${NEWBIE} dobloni</b>!`, 'coin'); }, 1800);
  };
  const friends = async () => {
    if (IM.cloud && IM.cloud.on) return IM.cloud.myInvites();
    return S.game.demoFriends || 0;
  };
  // dobloni per gli amici arrivati dall'ultima volta
  QR.payInvites = async () => {
    if (S.session.role === 'visitor') return;
    let n = 0; try { n = Math.min(MAXF, await friends()); } catch (e) { return; }
    const paid = S.game.invPaid || 0;
    if (n > paid) {
      const k = n - paid; S.game.invPaid = n;
      IM.earn(k * FRIEND);
      IM.toast(`${k === 1 ? 'Un amico è salito' : k + ' amici sono saliti'} a bordo grazie a te: <b>+${k * FRIEND} dobloni</b>!`, 'coin');
    }
  };
  QR.inviteBox = () => {
    setTimeout(async () => { const el = IM.$('#inv-n'); if (!el) return; try { const n = await friends(); const b = IM.$('#inv-n'); if (b) b.textContent = n; } catch (e) { /* niente */ } }, 0);
    return `<div class="inv-card card pad"><div class="inv-top"><span class="inv-ico">🏴‍☠️</span><span><b class="pirate">Porta un amico</b><small>Per ogni amico che crea l'account con il tuo link ricevi <b>${FRIEND} dobloni</b>. Anche lui ne riceve ${NEWBIE}.</small></span></div>
      <div class="qr-link"><input readonly value="${IM.esc(QR.inviteLink())}" aria-label="Il tuo link di invito"><button class="btn sm" data-a="qrCopy" data-link="${IM.esc(QR.inviteLink())}">${IM.ico('send')} Copia</button></div>
      <button class="btn block qr-showbtn" data-a="appQrShow"><span class="qr-mini">${QR.svg(QR.inviteLink(), 40)}</span> Mostra il mio QR</button><div class="row-btns"><button class="btn primary" data-a="invShare">${IM.ico('send')} Invia agli amici</button><span class="inv-count">Amici a bordo: <b id="inv-n">…</b></span></div></div>`;
  };
  IM.A.invShare = async () => {
    const url = QR.inviteLink(), text = `Ti invito su ${APP}, la mappa del tesoro dei tatuatori italiani: crea l'account e ricevi ${NEWBIE} dobloni!`;
    if (navigator.share) { try { await navigator.share({ title: APP, text, url }); } catch (e) { /* annullato */ } return; }
    try { await navigator.clipboard.writeText(text + ' ' + url); IM.toast('Invito copiato: incollalo dove vuoi!', 'check'); } catch (e) { IM.toast('Copia il link qui sopra e mandalo agli amici.', 'info'); }
  };
  /* ================= il QR dell'app: per il Capitano e per chi invita gli amici ================= */
  const appSVG = (link) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000"><rect width="800" height="1000" fill="${P.bg}"/><rect x="24" y="24" width="752" height="952" rx="30" fill="none" stroke="${P.ink}" stroke-width="8"/>
      <text x="400" y="130" text-anchor="middle" font-family="${FONT}" font-size="96" fill="${P.or}" stroke="${P.ink}" stroke-width="3" paint-order="stroke">${APP}</text>
      <text x="400" y="200" text-anchor="middle" font-family="${BODY}" font-size="34" fill="${P.ink}">La mappa del tesoro dei tatuatori italiani</text>
      <rect x="160" y="240" width="480" height="480" rx="18" fill="#fffaf0" stroke="${P.ink}" stroke-width="6"/>${QR.path(link, 170, 250, 460, P.ink)}
      <text x="400" y="800" text-anchor="middle" font-family="${BODY}" font-size="34" fill="${P.ink}">Inquadra il codice: trovi studi,</text>
      <text x="400" y="846" text-anchor="middle" font-family="${BODY}" font-size="34" fill="${P.ink}">artisti e guest vicino a te</text>
      <text x="400" y="930" text-anchor="middle" font-family="${FONT}" font-size="40" fill="${P.soft}">Sali a bordo, è gratis!</text></svg>`;
  QR.appBtn = (label) => `<button class="btn primary big block qr-showbtn" data-a="appQrShow"><span class="qr-mini">${QR.svg(QR.inviteLink(), 40)}</span> ${label}</button>`;
  IM.A.appQrShow = () => {
    IM.sfx('pop');
    const link = QR.inviteLink();
    IM.modal(`<div class="qr-show"><h2 class="pirate">Sali a bordo!</h2><button class="qr-show-code qr-tapcode" data-a="appQrShare" aria-label="Condividi il QR">${QR.svg(link, 300)}</button><small>Fallo inquadrare con la fotocamera, oppure tocca il codice per mandarlo su WhatsApp.</small></div><button class="btn primary block" data-a="appQrShare">${IM.ico('send')} Manda il QR su WhatsApp</button><div class="qr-link"><input readonly value="${IM.esc(link)}" aria-label="Link dell'app"><button class="btn sm" data-a="qrCopy" data-link="${IM.esc(link)}">${IM.ico('send')} Copia</button></div>`, { cls: 'narrow qr-modal' });
  };
  IM.A.appQrShare = () => {
    const link = QR.inviteLink();
    return QR.share({ text: `Sali a bordo di ${APP}, la mappa del tesoro dei tatuatori italiani: crea l'account gratis da qui ${link}`, link, svg: appSVG(link), fname: 'qr-' + APP.toLowerCase() + '.png' });
  };

})(window.IM);
