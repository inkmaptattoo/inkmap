/* InkyRoad — paesi: tutti i comuni italiani, per mettere il puntino nel paese giusto e non nella città più vicina.
   I dati (js/paesi.js, circa 100 KB) si scaricano solo quando servono: scrivendo un paese, cercando un luogo
   o ingrandendo la mappa. Chi apre l'app e guarda l'Italia intera non li scarica mai.
   Dati: GeoNames (https://www.geonames.org), licenza CC BY 4.0. */
'use strict';
(function (IM) {
  const G = IM.geo, PS = IM.paesi = {};
  const ver = (/\?.*$/.exec((document.currentScript || {}).src || '') || [''])[0];
  const norm = PS.norm = (s) => IM.norm(s).replace(/[^a-z0-9]+/g, ' ').trim();
  const CELL = 40; // lato delle caselle (unità della mappa) in cui sono divisi i paesi: si guardano solo quelle in vista
  let all = null, loading = null, byName = null, byCap = null, cells = null;

  /* ---------- dati ---------- */
  const parse = (txt) => {
    all = []; byName = new Map(); byCap = new Map(); cells = new Map();
    const big = new Map(G.CITIES.map((c) => [norm(c.name) + '|' + c.region, c]));
    txt.split('\n').forEach((row) => {
      const region = row.slice(0, 3), prov = row.slice(4, 6); let la = 0, lo = 0;
      row.slice(7).split('|').forEach((x) => {
        const f = x.split(';'), nm = f[0].split('/'); la += +f[1]; lo += +f[2];
        const c = { name: nm[0].trim(), prov, region, lat: la / 1000, lon: lo / 1000, lvl: +f[3], cap: f[4] || '', n: norm(nm[0]), alt: nm[1] ? norm(nm[1]) : '', i: all.length };
        const b = big.get(c.n + '|' + region); if (b) { c.big = true; c.lat = b.lat; c.lon = b.lon; }
        all.push(c);
        [c.n, c.alt].forEach((n) => { if (n) { if (!byName.has(n)) byName.set(n, []); byName.get(n).push(c); } });
        if (c.cap) { if (!byCap.has(c.cap)) byCap.set(c.cap, []); byCap.get(c.cap).push(c); }
        const p = G.project(c.lat, c.lon); c.x = p.x; c.y = p.y;
        if (!c.big) { const k = Math.floor(p.x / CELL) + ',' + Math.floor(p.y / CELL); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(c); }
      });
    });
    cells.forEach((l) => l.sort((a, b) => a.lvl - b.lvl));
  };
  PS.ready = () => !!all;
  PS.load = () => loading || (loading = new Promise((res, rej) => {
    const s = document.createElement('script'); s.async = true; s.src = 'js/paesi.js' + ver;
    s.onload = () => { try { parse(IM.PAESI); IM.PAESI = null; res(true); } catch (e) { loading = null; rej(e); } };
    s.onerror = () => { loading = null; s.remove(); rej(new Error('Elenco dei paesi non scaricato')); };
    document.head.appendChild(s);
  }));
  const warm = () => { PS.load().catch(() => {}); };

  /* ---------- trovare un paese ---------- */
  const fromCity = (c) => (c ? { name: c.name, region: c.region, prov: '', lat: c.lat, lon: c.lon, cap: '', big: true, n: norm(c.name), lvl: 0 } : null);
  PS.label = (c) => (c.prov && !c.big ? `${c.name} (${c.prov})` : c.name);
  // come si scrive il luogo di uno studio, un negozio, una tappa: «Grezzago (MI)», «Milano»
  PS.of = (x) => (x ? x.city + (x.prov ? ` (${x.prov})` : '') : '');
  // «Grezzago», «grezzago (mi)», «Grezzago MI» → il paese; null se non c'è o se ce n'è più di uno con quel nome
  PS.resolve = (txt) => {
    let t = String(txt || '').trim(), pr = ''; if (!t) return null;
    const m = /^(.*?)[\s,]*\(\s*([a-z]{2})\s*\)$/i.exec(t); if (m) { t = m[1]; pr = m[2].toUpperCase(); }
    const n = norm(t);
    if (!all) { warm(); return pr ? null : fromCity(G.CITIES.find((c) => norm(c.name) === n)); }
    let l = byName.get(n) || [];
    if (!l.length && !pr && /\s[a-z]{2}$/.test(n)) { pr = n.slice(-2).toUpperCase(); l = byName.get(n.slice(0, -3)) || []; }
    if (pr) l = l.filter((c) => c.prov === pr);
    return l.length === 1 ? l[0] : l.find((c) => c.big) || null;
  };
  // suggerimenti mentre si scrive: prima chi inizia così, poi i più grandi. Si può scrivere anche il CAP
  PS.search = (txt, max = 6) => {
    const n = norm(String(txt || '').replace(/\(.*$/, '')); if (n.length < 2) return [];
    if (!all) { warm(); return G.CITIES.filter((c) => (' ' + norm(c.name)).includes(' ' + n)).slice(0, max).map(fromCity); }
    if (/^\d{3,5}$/.test(n)) return all.filter((c) => c.cap.startsWith(n)).sort((a, b) => a.lvl - b.lvl).slice(0, max);
    const out = [];
    for (const c of all) {
      const r = c.n === n || c.alt === n ? 0 : c.n.startsWith(n) || (c.alt && c.alt.startsWith(n)) ? 1 : c.n.includes(' ' + n) ? 2 : 9;
      if (r < 9) out.push([r * 1000 + c.lvl, c]);
    }
    return out.sort((a, b) => a[0] - b[0]).slice(0, max).map((x) => x[1]);
  };
  // i paesi con quel CAP (solo quelli che ne hanno uno solo)
  PS.byCap = (cap) => (all && byCap.get(String(cap || '').trim())) || [];
  // uno studio segnato in una città che non va d'accordo con il suo CAP: succedeva quando si potevano scegliere solo le città grandi
  PS.suspect = (s) => {
    const l = PS.byCap(s.cap); if (!l.length || l.some((c) => c.name === s.city)) return null;
    const here = PS.resolve(PS.of(s)); return here && here.cap === s.cap ? null : l;
  };

  /* ---------- il campo «paese» dei moduli ----------
     Si scrive, si tocca il nome nell'elenco. PS.read dà il paese scelto, oppure null (e lo dice a chi scrive). */
  PS.field = (name, cur, o = {}) => {
    warm();
    const v = IM.esc(cur ? PS.of(cur) : o.txt || '');
    return `<div class="fld ps-fld"><label><span>${o.label || 'Città o paese'}</span><input name="${name}" type="text" data-in="paese" data-v0="${v}" value="${v}" ${o.ch ? `data-ch="${o.ch}"` : ''} placeholder="${o.ph || 'Scrivi il nome, es. Grezzago'}" maxlength="70" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" ${o.required ? 'required' : ''}></label><div class="ps-list" role="listbox" aria-label="Paesi trovati"></div></div>`;
  };
  const listOf = (inp) => { const f = inp.closest('.ps-fld'); return f && f.querySelector('.ps-list'); };
  const showList = (inp) => {
    const box = listOf(inp); if (!box) return;
    const t = inp.value.trim(), got = PS.search(t);
    if (norm(t).length < 2) { box.innerHTML = ''; return; }
    box.innerHTML = got.length ? got.map((c) => `<button type="button" class="ps-it" role="option" data-a="paesePick" data-v="${IM.esc(PS.label(c))}">${IM.ico('pin')}<span><b>${IM.esc(c.name)}</b><small>${c.prov ? IM.esc(c.prov) + ' · ' : ''}${IM.esc(G.regionById(c.region).name)}</small></span></button>`).join('')
      : `<p class="ps-none">${all ? 'Nessun comune con questo nome. Se è una frazione, scrivi il comune a cui appartiene.' : 'Carico l\'elenco dei paesi…'}</p>`;
    if (!all) PS.load().then(() => { if (document.activeElement === inp && inp.value.trim() === t) showList(inp); }).catch(() => { box.innerHTML = '<p class="ps-none">Non riesco a caricare l\'elenco dei paesi: controlla la connessione e riprova.</p>'; });
  };
  const pick = (inp, v) => {
    inp.value = v; inp.classList.remove('bad'); listOf(inp).innerHTML = ''; IM.sfx('pop');
    inp.dispatchEvent(new Event('change', { bubbles: true })); // chi ha data-ch si aggiorna (mappa, CAP, studio ospitante)
  };
  IM.IN.paese = (el) => { el.classList.remove('bad'); showList(el); };
  IM.A.paesePick = (el) => pick(el.closest('.ps-fld').querySelector('input'), el.dataset.v);
  IM.A.paeseHint = (el) => pick(el.closest('form').querySelector('input[data-in=paese]'), el.dataset.v);
  document.addEventListener('keydown', (e) => {
    const inp = e.target.closest && e.target.closest('input[data-in=paese]'); if (!inp) return;
    const its = listOf(inp).querySelectorAll('.ps-it'); if (!its.length) return;
    if (e.key === 'Enter') { e.preventDefault(); pick(inp, its[0].dataset.v); } // Invio sceglie il primo, non manda il modulo
    if (e.key === 'ArrowDown') { e.preventDefault(); its[0].focus(); }
  });
  document.addEventListener('focusin', (e) => { const el = e.target; if (el.matches && el.matches('input[data-in=paese]')) { warm(); if (el.value) el.select(); } });
  // cur: il luogo salvato. Se il campo non è stato toccato resta quello, anche senza elenco scaricato
  PS.read = (inp, cur, quiet) => {
    const v = inp.value.trim();
    if (cur && cur.lat != null && v === inp.dataset.v0 && v) return { name: cur.city, prov: cur.prov || '', region: cur.region, lat: cur.lat, lon: cur.lon, same: true };
    const c = PS.resolve(v);
    if (c) return { name: c.name, prov: c.big ? '' : c.prov, region: c.region, lat: c.lat, lon: c.lon, cap: c.cap };
    if (!quiet) { IM.sfx('error'); inp.classList.add('bad'); inp.focus(); showList(inp); IM.toast(v ? 'Tocca il paese giusto nell\'elenco.' : 'Scrivi la città o il paese.', 'pin'); }
    return null;
  };

  /* ---------- il puntino ----------
     Il primo studio di un paese sta al centro; i successivi gli si mettono intorno, a circa 700 metri, a nido d'ape:
     vicini, mai uno sopra l'altro e mai nel paese accanto se non ce n'è bisogno. */
  const STEP = 0.62;
  PS.spot = (c, exceptId) => {
    const p0 = G.project(c.lat, c.lon);
    const taken = IM.S.data.studios.filter((s) => s.id !== exceptId && s.lat != null).map((s) => G.project(s.lat, s.lon)).filter((p) => Math.abs(p.x - p0.x) < 12 && Math.abs(p.y - p0.y) < 12);
    const free = (x, y) => !taken.some((q) => Math.hypot(q.x - x, q.y - y) < STEP * 0.92);
    const out = (x, y) => { const g = G.unproject(x, y); return { lat: +g.lat.toFixed(5), lon: +g.lon.toFixed(5) }; };
    if (free(p0.x, p0.y)) return out(p0.x, p0.y);
    for (let r = 1; r < 14; r++) for (let i = 0; i < 6 * r; i++) {
      const side = Math.floor(i / r), t = (i % r) / r, a = side * Math.PI / 3, b = a + Math.PI / 3;
      const x = p0.x + STEP * r * (Math.cos(a) * (1 - t) + Math.cos(b) * t), y = p0.y + STEP * r * (Math.sin(a) * (1 - t) + Math.sin(b) * t);
      if (free(x, y)) return out(x, y);
    }
    return out(p0.x, p0.y);
  };

  /* ---------- nomi sulla mappa ---------- */
  // i paesi il cui nome ci sta (lvl già calcolato) dentro un riquadro della mappa, con k pixel per unità
  PS.inView = (x0, y0, x1, y1, k) => {
    const out = [], max = k * 10; if (!all) return out;
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) {
      const l = cells.get(cx + ',' + cy); if (!l) continue;
      for (const c of l) { if (c.lvl > max) break; if (c.x >= x0 && c.x <= x1 && c.y >= y0 && c.y <= y1) out.push(c); }
    }
    return out;
  };

  /* ---------- indicazioni ---------- */
  // Google Maps cerca la via vera: il puntino sull'app indica il paese, non il numero civico
  IM.mapsUrl = (s, dir) => {
    const q = encodeURIComponent([s.address, [s.cap, PS.of(s)].filter(Boolean).join(' ')].filter(Boolean).join(', '));
    return dir ? `https://www.google.com/maps/dir/?api=1&destination=${q}` : `https://www.google.com/maps/search/?api=1&query=${q}`;
  };
})(window.IM);
