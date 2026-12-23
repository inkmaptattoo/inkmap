/* InkyRoad — diario di rotta del guest artist
   Pop-up in alto a sinistra, solo per chi entra come guest: dove sei oggi, il calendario del mese
   con le tappe colorate (uno studio, un altro, una convention), il dettaglio del giorno e le prossime tappe.
   TODO PRODUZIONE: tappe (tour_stops) e partecipazioni alle convention (convention_artists) dal database. */
'use strict';
(function (IM) {
  const S = IM.S;
  const RT = IM.rotta = {};
  const D = () => S.data;
  const PAL = ['#ff7a1a', '#1f9e8f', '#8a5cd6', '#2f6fb5', '#3fae5f', '#e0569b', '#b07a2a'];
  const CONV = '#d23b2b';
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  RT.me = () => (IM.role() === 'guest' ? IM.myArtist() : null);
  RT.state = () => { S.ui.rt = S.ui.rt || { ym: IM.today().slice(0, 7), sel: IM.today() }; return S.ui.rt; };

  /* ---------- le tappe: studi ospitanti + convention a cui partecipa ---------- */
  RT.legs = (a) => {
    const legs = [];
    (a.tour || []).forEach((st) => {
      const s = st.studioId ? IM.studio(st.studioId) : null;
      legs.push({ kind: 'studio', id: st.id, start: st.start, end: st.end, city: st.city, name: s ? s.name : 'Studio da confermare', sid: s ? s.id : '', lat: st.lat, lon: st.lon });
    });
    IM.conv.all().filter((c) => (c.artistIds || []).includes(a.id))
      .forEach((c) => legs.push({ kind: 'conv', id: c.id, start: c.start, end: c.end, city: c.city, name: c.name, sid: '', lat: c.lat, lon: c.lon }));
    legs.sort((x, y) => (x.start < y.start ? -1 : x.start > y.start ? 1 : x.kind === 'conv' ? 1 : -1));
    let i = 0;
    legs.forEach((l) => { l.color = l.kind === 'conv' ? CONV : PAL[i++ % PAL.length]; });
    return legs;
  };
  const on = (legs, iso) => legs.filter((l) => l.start <= iso && iso <= l.end);
  const stOf = (l) => { const t = IM.today(); return l.end < t ? 'past' : l.start <= t ? 'now' : 'next'; };
  const dayN = (l, iso) => IM.cal.diff(l.start, iso) + 1;
  const totN = (l) => IM.cal.diff(l.start, l.end) + 1;
  const inDays = (iso) => { const n = IM.cal.diff(IM.today(), iso); return n === 0 ? 'oggi' : n === 1 ? 'domani' : n < 0 ? `${-n} g fa` : `tra ${n} g`; };
  const books = (a, iso) => (D().bookings || []).filter((b) => b.artistId === a.id && b.date === iso && IM.cal.LIVE(b))
    .sort((x, y) => parseInt(x.time, 10) - parseInt(y.time, 10));
  const leaf = (iso, cls = 'cv-date') => { const d = new Date(iso + 'T12:00:00'); return `<span class="${cls}"><b>${d.getDate()}</b><small>${IM.MESI[d.getMonth()]}</small></span>`; };
  const ico = (l) => (l.kind === 'conv' ? '🎪' : '⛵');
  const what = (l) => (l.kind === 'conv' ? '🎪 ' + IM.esc(l.name) : l.sid ? 'Guest da ' + IM.esc(l.name) : 'Studio ospitante da confermare');

  /* ---------- pillola (ridotto) ---------- */
  const pill = (a, legs) => {
    const t = IM.today(), cur = on(legs, t)[0], nx = legs.find((l) => l.start > t);
    const d = new Date(t + 'T12:00:00');
    const main = cur ? `<small>Oggi sei a</small><b>${IM.esc(cur.city)}</b><i>${ico(cur)} fino al ${IM.fmtDay(cur.end)}</i>`
      : `<small>Oggi</small><b>Giorno libero</b><i>${nx ? `Poi ${IM.esc(nx.city)} ${inDays(nx.start)}` : 'Nessuna tappa in vista'}</i>`;
    const lbl = `Diario di rotta: ${cur ? 'oggi sei a ' + cur.city : 'oggi giorno libero'}${nx ? ', prossima tappa ' + nx.city + ' ' + inDays(nx.start) : ''}. Apri il calendario`;
    return `<button class="rt-pill" data-a="rtOpen" style="--c:${cur ? cur.color : '#7aa9b8'}" aria-label="${IM.esc(lbl)}">
      <span class="rt-leaf"><small>${IM.MESI[d.getMonth()]}</small><b>${d.getDate()}</b></span>
      <span class="rt-pt">${main}</span>
      ${nx && cur ? `<span class="rt-nx" style="--c:${nx.color}"><small>Prossima tappa</small>${ico(nx)} ${IM.esc(nx.city)} <em>${inDays(nx.start)}</em></span>` : ''}
      <span class="rt-cal">${IM.ico('calendar')}</span></button>`;
  };

  /* ---------- riga di una tappa ---------- */
  const row = (l, iso) => {
    const s = stOf(l);
    const sub = iso ? `${l.kind === 'conv' ? 'Convention' : what(l)} · giorno ${dayN(l, iso)} di ${totN(l)}`
      : `${l.kind === 'conv' ? '🎪 ' : ''}${IM.esc(l.name)} · ${IM.esc(IM.fmtRange(l.start, l.end))}`;
    const right = s === 'now' ? '<span class="rt-in now">ORA</span>' : s === 'past' ? '<span class="rt-in done">✓</span>' : `<span class="rt-in">${inDays(l.start)}</span>`;
    return `<button class="rt-row ${l.kind} ${s}" style="--c:${l.color}" data-a="rtGo" data-k="${l.kind}" data-id="${l.id}" data-lat="${l.lat}" data-lon="${l.lon}">
      <span class="rt-dot">${ico(l)}</span>${leaf(l.start)}
      <span class="rt-rt"><b>${IM.esc(iso && l.kind === 'conv' ? l.name : l.city)}</b><small>${iso && l.kind === 'conv' ? IM.esc(l.city) + ' · ' : ''}${sub}</small></span>${iso ? IM.ico('chevron') : right}</button>`;
  };

  /* ---------- scheda aperta ---------- */
  const card = (a, legs) => {
    const H = IM.h, C = IM.cal, t = IM.today(), c = RT.state();
    const cur = on(legs, t)[0], nx = legs.find((l) => l.start > t), up = legs.filter((l) => l.end >= t);
    let km = 0;
    for (let i = 1; i < up.length; i++) km += IM.haversine(up[i - 1].lat, up[i - 1].lon, up[i].lat, up[i].lon);
    let html = `<div class="rt-card" role="region" aria-label="Diario di rotta">
      <div class="rt-head">${H.av(a.seed)}<span class="rt-ht"><b>Diario di rotta</b><small>Dove sarai, ${IM.esc(a.name.split(' ')[0])}: studi e convention</small></span><button class="icon-btn sm" data-a="rtMin" aria-label="Riduci il diario di rotta">${IM.ico('x')}</button></div>
      <div class="rt-body">`;

    // oggi
    if (cur) {
      const n = books(a, t).length;
      html += `<button class="rt-now" style="--c:${cur.color}" data-a="rtGo" data-k="${cur.kind}" data-id="${cur.id}" data-lat="${cur.lat}" data-lon="${cur.lon}">
        <span class="rt-now-ico">${cur.kind === 'conv' ? IM.conv.tentSVG() : '⛵'}</span>
        <span class="rt-nt"><small>Oggi sei a</small><b>${IM.esc(cur.city)}</b><i>${what(cur)} · giorno ${dayN(cur, t)} di ${totN(cur)}</i>${n ? `<i>📅 ${n} appuntament${n === 1 ? 'o' : 'i'} oggi</i>` : ''}</span>${IM.ico('chevron')}</button>`;
    } else {
      html += `<div class="rt-now free"><span class="rt-now-ico">🌊</span><span class="rt-nt"><small>Oggi</small><b>Giorno libero</b><i>${nx ? `Prossima tappa: ${IM.esc(nx.city)} ${inDays(nx.start)}${nx.kind === 'conv' ? ' (convention)' : ''}` : 'Nessuna tappa in programma'}</i></span></div>`;
    }
    html += `<div class="rt-stats"><span><b>${up.filter((l) => l.kind === 'studio').length}</b>studi</span><span><b>${up.filter((l) => l.kind === 'conv').length}</b>convention</span><span><b>${new Set(up.map((l) => l.city)).size}</b>città</span><span><b>${Math.round(km).toLocaleString('it-IT')}</b>km di rotta</span></div>`;

    // calendario del mese con le tappe colorate
    const last = legs.length ? legs[legs.length - 1].end.slice(0, 7) : t.slice(0, 7);
    const maxYm = C.shiftYm(t.slice(0, 7), 2) > last ? C.shiftYm(t.slice(0, 7), 2) : last;
    html += C.grid({
      ctx: 'rt', ym: c.ym, sel: c.sel, min: C.shiftYm(t.slice(0, 7), -1), max: maxYm,
      cell: (iso) => {
        const L = on(legs, iso), n = books(a, iso).length, wd = C.wd(iso), mon = wd === 1, edge = mon ? ' w1' : wd === 7 ? ' w7' : '';
        let inner = L.map((l, k) => {
          const lbl = L.length === 1 && (l.start === iso || mon) ? (l.kind === 'conv' ? '🎪' + IM.esc(l.city) : IM.esc(l.city)) : '';
          return `<i class="rt-band ${l.kind}${l.start === iso ? ' s' : ''}${l.end === iso ? ' e' : ''}${k ? ' k2' : ''}${edge}" style="--c:${l.color}">${lbl}</i>`;
        }).join('');
        if (n) inner += `<i class="cal-n">${n}</i>`;
        if (L.length > 1) inner += '<i class="rt-warn">!</i>';
        return {
          cls: (iso < t ? 'past' : '') + (L.length ? ' rt-on' : ' rt-off') + (L.length > 1 ? ' rt-clash' : ''), html: inner,
          lbl: (L.length ? L.map((l) => (l.kind === 'conv' ? 'convention a ' : 'guest a ') + l.city).join(' e ') : 'giorno libero') + (n ? `, ${n} appuntamenti` : '')
        };
      }
    });
    const [y, m] = c.ym.split('-').map(Number);
    const mA = c.ym + '-01', mB = c.ym + '-' + String(new Date(y, m, 0).getDate()).padStart(2, '0');
    const inMonth = legs.filter((l) => l.end >= mA && l.start <= mB);
    html += `<div class="rt-legend">${inMonth.map((l) => `<button class="${l.kind}" style="--c:${l.color}" data-a="rtPick" data-d="${l.start < mA ? mA : l.start}"><i></i>${l.kind === 'conv' ? '🎪 ' : ''}${IM.esc(l.city)}</button>`).join('')}<span class="free"><i></i>Libero</span></div>`;

    // giorno selezionato
    const sel = c.sel || t, L = on(legs, sel), bs = books(a, sel);
    html += `<div class="rt-day"><div class="rt-dh"><b>${cap(C.long(sel))}</b>${sel === t ? H.pill('Oggi', 'orange') : sel > t ? H.pill(inDays(sel), 'blue') : H.pill('Passato', 'grey')}</div>`;
    if (L.length > 1) html += `<p class="rt-clash-msg">⚠️ Due impegni nello stesso giorno: controlla le date.</p>`;
    html += L.map((l) => row(l, sel)).join('');
    if (bs.length) html += `<div class="rt-appts">${bs.map((b) => { const K = C.KINDS[b.kind] || C.KINDS.small; return `<span class="rt-ap ${b.status}"><b>${IM.esc(b.time)}</b> ${IM.esc(b.clientName)} · ${K.emo} ${K.n}${b.status === 'in_attesa' ? ' · <em>da confermare</em>' : ''}</span>`; }).join('')}</div>`;
    if (!L.length) html += `<p class="rt-free-msg">🌊 Nessuna tappa: giorno di viaggio o di riposo.</p>${sel >= t ? `<button class="btn small" data-a="rtAdd" data-d="${sel}">${IM.ico('plus')} Aggiungi una tappa da questo giorno</button>` : ''}`;
    html += '</div>';

    // prossime tappe
    html += `<div class="rt-sec"><b>Prossime tappe</b><small>${up.length}</small></div>`;
    html += up.length ? `<div class="rt-list">${up.map((l) => row(l)).join('')}</div>` : '<p class="rt-free-msg">Nessuna tappa in programma: aggiungine una!</p>';
    html += `</div><div class="rt-foot"><button class="btn small" data-a="tour" data-id="${a.id}">${IM.ico('route')} Rotta sulla mappa</button><button class="btn small primary" data-a="rtAdd">${IM.ico('plus')} Aggiungi tappa</button></div></div>`;
    return html;
  };

  /* ---------- disegno del pop-up ---------- */
  let lastHtml = '';
  RT.render = () => {
    const el = IM.$('#rotta'); if (!el) return;
    const a = RT.me();
    if (!a) { if (el.className || lastHtml) { el.className = ''; el.innerHTML = ''; lastHtml = ''; } return; }
    if (S.ui.rtMin == null) S.ui.rtMin = IM.isMobile();
    const min = S.ui.rtMin, cls = 'show' + (min ? ' min' : '');
    const html = min ? pill(a, RT.legs(a)) : card(a, RT.legs(a));
    if (html === lastHtml && el.className.replace(' anim', '') === cls) return;
    const body = el.querySelector('.rt-body'), keep = body ? body.scrollTop : 0;
    const changed = el.className.replace(' anim', '') !== cls; // l'animazione d'entrata solo quando si apre o si riduce
    el.className = cls + (changed ? ' anim' : ''); el.innerHTML = html; lastHtml = html;
    const nb = el.querySelector('.rt-body'); if (nb) nb.scrollTop = keep;
  };

  /* ---------- azioni ---------- */
  IM.A.rtOpen = () => { S.ui.rtMin = false; IM.sfx('pop'); RT.render(); };
  IM.A.rtMin = () => { S.ui.rtMin = true; IM.sfx('click'); RT.render(); };
  RT.nav = (n) => { const c = RT.state(); c.ym = IM.cal.shiftYm(c.ym, n); IM.sfx('click'); RT.render(); };
  RT.pick = (iso) => { const c = RT.state(); c.sel = iso; c.ym = iso.slice(0, 7); IM.sfx('click'); RT.render(); };
  IM.A.rtPick = (el) => RT.pick(el.dataset.d);
  IM.A.rtGo = (el, ev) => {
    const a = RT.me(); if (!a) return;
    const l = RT.legs(a).find((x) => x.id === el.dataset.id && x.kind === el.dataset.k); if (!l) return;
    const c = RT.state(); if (!(c.sel >= l.start && c.sel <= l.end)) { c.sel = l.start < IM.today() && l.end >= IM.today() ? IM.today() : l.start; c.ym = c.sel.slice(0, 7); }
    if (IM.isMobile()) S.ui.rtMin = true;
    RT.render();
    if (l.kind === 'conv') IM.conv.open(l.id);
    else if (l.sid) IM.openStudio(l.sid, ev);
    else { IM.sfx('pop'); IM.map.sailTo({ lat: l.lat, lon: l.lon }, Math.max(IM.map.rel(), 4)); }
  };
  IM.A.rtAdd = (el) => {
    const d = el.dataset.d;
    S.ui.mtab = 'tour';
    if (IM.isMobile()) S.ui.rtMin = true;
    IM.root('me');
    if (IM.isMobile()) IM.setSheet('full');
    setTimeout(() => {
      const f = IM.$('form[data-form="addStop"]'); if (!f) return;
      if (d) {
        // fine: 3 giorni dopo, ma senza finire sopra la tappa successiva
        const a = RT.me(), nx = a ? RT.legs(a).find((l) => l.start > d) : null;
        let e = IM.addDays(d, 3); if (nx && e >= nx.start) e = IM.addDays(nx.start, -1); if (e < d) e = d;
        f.elements.start.value = d; f.elements.end.value = e;
      }
      f.scrollIntoView({ behavior: 'smooth', block: 'center' });
      f.classList.remove('flash'); void f.offsetWidth; f.classList.add('flash');
    }, 90);
  };

  /* ---------- anteprima sulla mappa passando su una tappa ---------- */
  let lastPing = null;
  const bindHover = () => {
    const el = IM.$('#rotta'); if (!el) return;
    el.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = e.target.closest('[data-lat]'); if (!r) return;
      const k = r.dataset.k + r.dataset.id; if (k === lastPing) return;
      lastPing = k; IM.map.ping(+r.dataset.lat, +r.dataset.lon);
    });
    el.addEventListener('pointerleave', () => { lastPing = null; });
  };

  /* ---------- avvio: si ridisegna insieme al menu (cambio ruolo, nuove tappe, prenotazioni) ---------- */
  RT.init = () => {
    const rn = IM.renderNav;
    IM.renderNav = () => { rn(); RT.render(); };
    bindHover();
    RT.render();
    let wasMobile = IM.isMobile();
    addEventListener('resize', () => { const mob = IM.isMobile(); if (mob !== wasMobile) { wasMobile = mob; S.ui.rtMin = mob; RT.render(); } });
  };
})(window.IM);
