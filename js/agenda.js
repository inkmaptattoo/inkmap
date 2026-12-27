/* InkyRoad — agenda e prenotazioni
   Calendario con i giorni liberi e occupati di ogni tatuatore, prenotazione in 4 passi,
   appuntamenti del cliente, agenda dello studio e del guest, guest in arrivo giorno per giorno.
   TODO PRODUZIONE: disponibilità e appuntamenti arriveranno dal database (tabella bookings)
   con conferma in tempo reale e promemoria via notifica. */
'use strict';
(function (IM) {
  const S = IM.S;
  const C = IM.cal = {};
  const D = () => S.data;
  const h = () => IM.h;
  const MESI_L = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const GIORNI_L = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
  const WD = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
  C.KINDS = {
    cons: { n: 'Consulenza', d: 'Gratis · 30 min', h: 1, emo: '💬' },
    small: { n: 'Piccolo', d: 'Circa 1 ora', h: 1, emo: '✒️' },
    med: { n: 'Medio', d: '2–3 ore', h: 3, emo: '🎨' },
    big: { n: 'Seduta lunga', d: '4–5 ore', h: 5, emo: '🐉' },
    // con un piercer si prenotano queste
    pierc: { n: 'Piercing', d: 'Circa 30 min', h: 1, emo: '💎', pc: true },
    jewel: { n: 'Cambio gioiello', d: '15 min', h: 1, emo: '💍', pc: true },
    check: { n: 'Controllo', d: 'Gratis · 15 min', h: 1, emo: '🩺', pc: true }
  };
  // i tipi di appuntamento che offre un artista: tatuaggio o piercing
  C.kindsFor = (a) => Object.entries(C.KINDS).filter(([, v]) => !!v.pc === !!(a && a.kind === 'piercer'));
  const ST = { in_attesa: ['Da confermare', 'orange'], confermato: ['Confermato', 'green'], rifiutato: ['Rifiutato', 'red'], annullato: ['Annullato', 'grey'] };
  const LBL = { past: 'passato', off: 'chiuso', full: 'pieno', few: 'pochi posti', free: 'libero' };
  const pad = (n) => String(n).padStart(2, '0');
  const dObj = (iso) => new Date(iso + 'T12:00:00');
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const hIn = (t, up) => { const [a, b] = String(t).split(':').map(Number); return up && b > 0 ? a + 1 : a; };
  const LIVE = (b) => b.status === 'confermato' || b.status === 'in_attesa';
  const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : hIn(a.time) - hIn(b.time));
  C.wd = (iso) => { const g = dObj(iso).getDay(); return g === 0 ? 7 : g; };
  C.diff = (a, b) => Math.round((dObj(b) - dObj(a)) / 864e5);
  C.long = (iso) => { const d = dObj(iso); return GIORNI_L[d.getDay()] + ' ' + d.getDate() + ' ' + MESI_L[d.getMonth()]; };
  C.hm = (x) => pad(x) + ':00';
  C.shiftYm = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
  const cs = (ctx) => { S.ui.cal = S.ui.cal || {}; return S.ui.cal[ctx] || (S.ui.cal[ctx] = { ym: IM.today().slice(0, 7), sel: null }); };
  C.state = cs;

  /* ================= DISPONIBILITÀ ================= */
  C.closed = (sid, iso) => (D().closures || []).some((c) => c.studioId === sid && c.date === iso);
  C.stopOn = (a, iso) => (a.tour || []).find((st) => st.start <= iso && iso <= st.end) || null;
  C.futureStops = (a) => (a.tour || []).filter((st) => st.end > IM.today()).sort((x, y) => (x.start < y.start ? -1 : 1));
  C.stopAt = (a, sid) => C.futureStops(a).find((st) => st.studioId === sid) || null;
  // Il tatuatore lavora quel giorno? Resident: giorni di apertura dello studio. Guest: solo nei giorni della tappa.
  C.workday = (a, iso, sid) => {
    let s = null, hours;
    if (a.guest) {
      const st = C.stopOn(a, iso); if (!st) return null;
      s = st.studioId ? IM.studio(st.studioId) : null;
      hours = s ? s.hours : { from: '11:00', to: '19:00' };
    } else {
      s = IM.studio(a.studioId); if (!s || !s.hours.days.includes(C.wd(iso))) return null;
      hours = s.hours;
    }
    if (s && (s.suspended || C.closed(s.id, iso))) return null;
    const from = hIn(hours.from, true), to = hIn(hours.to, false);
    if (sid && (!s || s.id !== sid)) return null;
    return to > from ? { sid: s ? s.id : null, from, to } : null;
  };
  // Studio e guest dei profili demo usano solo gli appuntamenti veri; gli altri hanno un'agenda simulata
  // gli artisti di uno studio con titolare (o un guest con account) hanno l'agenda vera; gli altri sono simulati
  // online le agende sono sempre vere: niente orari occupati inventati, anche se lo studio non ha ancora un titolare collegato
  C.managed = (a) => { if (IM.cloud && IM.cloud.on) return true; const s = a.studioId ? IM.studio(a.studioId) : null; return !!(s && s.ownerId) || !!IM.artistUser(a.id); };
  let skipId = null; // appuntamento che si sta spostando: il suo orario di adesso non conta come occupato
  const without = (id, fn) => { skipId = id || null; try { return fn(); } finally { skipId = null; } };
  C.busy = (a, iso, sid) => {
    const w = C.workday(a, iso, sid); if (!w) return null;
    const set = new Set();
    D().bookings.forEach((b) => { if (b.id !== skipId && b.artistId === a.id && b.date === iso && LIVE(b)) { const t = hIn(b.time); for (let i = 0; i < b.dur; i++) set.add(t + i); } });
    if (!C.managed(a)) {
      const r = IM.rng(a.id + '|' + iso), ahead = C.diff(IM.today(), iso);
      let load = ahead <= 6 ? 0.7 : ahead <= 14 ? 0.48 : ahead <= 30 ? 0.32 : 0.2;
      if (a.guest) load += 0.15;
      if (r() < load * 0.35) { for (let x = w.from; x < w.to; x++) set.add(x); }
      else for (let x = w.from; x < w.to;) { if (r() < load * 0.55) { const len = 1 + Math.floor(r() * 3); for (let i = 0; i < len; i++) set.add(x + i); x += len; } else x++; }
    }
    return { w, set };
  };
  C.starts = (a, iso, dur = 1, sid) => {
    if (!a || iso <= IM.today()) return [];
    const b = C.busy(a, iso, sid); if (!b) return [];
    const out = [];
    for (let x = b.w.from; x + dur <= b.w.to; x++) {
      let ok = true;
      for (let i = 0; i < dur; i++) if (b.set.has(x + i)) { ok = false; break; }
      if (ok) out.push(x);
    }
    return out;
  };
  C.status = (a, iso, dur = 1, sid) => {
    if (iso <= IM.today()) return 'past';
    if (!C.workday(a, iso, sid)) return 'off';
    const n = C.starts(a, iso, dur, sid).length;
    return n === 0 ? 'full' : n <= 2 ? 'few' : 'free';
  };
  // Chi si può prenotare in uno studio: i resident e i guest che hanno una tappa in arrivo lì
  C.artistsAt = (sid) => {
    const out = IM.artistsOf(sid).slice();
    IM.guests().forEach((g) => { if (C.stopAt(g, sid) && !out.includes(g)) out.push(g); });
    return out;
  };
  C.guestDay = (sid, iso) => IM.guests().filter((g) => { const st = C.stopOn(g, iso); return st && st.studioId === sid; });
  C.studioStatus = (sid, iso, aid) => {
    if (iso <= IM.today()) return 'past';
    const rank = { off: 0, full: 1, few: 2, free: 3 };
    const list = aid && aid !== 'all' ? [IM.artist(aid)].filter(Boolean) : C.artistsAt(sid);
    let best = 'off';
    list.forEach((a) => {
      if (a.guest) { const st = C.stopOn(a, iso); if (!st || st.studioId !== sid) return; }
      const s = C.status(a, iso, 1, sid); if (rank[s] > rank[best]) best = s;
    });
    return best;
  };
  C.firstFree = (sid) => {
    const arts = C.artistsAt(sid);
    for (let i = 1; i <= 45; i++) { const iso = IM.addDays(IM.today(), i); if (arts.some((a) => C.starts(a, iso, 1, sid).length)) return iso; }
    return null;
  };

  /* ================= CALENDARIO (griglia del mese) ================= */
  C.grid = ({ ctx, ym, sel, cell, min, max }) => {
    const [y, m] = ym.split('-').map(Number);
    const off = (new Date(y, m - 1, 1).getDay() + 6) % 7, days = new Date(y, m, 0).getDate(), today = IM.today();
    let cells = '';
    for (let i = 0; i < off; i++) cells += '<span class="cal-blank"></span>';
    for (let d = 1; d <= days; d++) {
      const iso = ym + '-' + pad(d), c = cell(iso) || {};
      cells += `<button class="cal-day ${c.cls || ''}${iso === today ? ' today' : ''}${iso === sel ? ' sel' : ''}" data-a="calPick" data-ctx="${ctx}" data-d="${iso}" ${c.dis ? 'disabled' : ''} aria-label="${C.long(iso)}${c.lbl ? ', ' + c.lbl : ''}"><b>${d}</b>${c.html || ''}</button>`;
    }
    const prev = !min || ym > min, next = !max || ym < max;
    return `<div class="cal"><div class="cal-head"><button class="icon-btn sm" data-a="calNav" data-ctx="${ctx}" data-n="-1" ${prev ? '' : 'disabled'} aria-label="Mese precedente">${IM.ico('back')}</button><b>${MESI_L[m - 1]} ${y}</b><button class="icon-btn sm" data-a="calNav" data-ctx="${ctx}" data-n="1" ${next ? '' : 'disabled'} aria-label="Mese successivo">${IM.ico('chevron')}</button></div>
      <div class="cal-wd">${WD.map((w) => `<span>${w}</span>`).join('')}</div><div class="cal-days">${cells}</div></div>`;
  };
  C.legend = (guest = true, wk = false) => `<div class="cal-legend"><span><i class="lg free"></i>Libero</span><span><i class="lg few"></i>Pochi posti</span><span><i class="lg full"></i>Pieno</span><span><i class="lg off"></i>Chiuso</span>${guest ? '<span><i class="lg-g">⛵</i>Guest ospite</span>' : ''}${wk ? '<span><i class="lg-g">🔥</i>Walk-in</span>' : ''}</div>`;
  // wk: c'è un walk-in quel giorno (le chiamate lo passano solo da oggi in poi, anche se oggi non si prenota più)
  const availCell = (st, guest, wk) => ({ cls: st + (wk ? ' wkd' : ''), dis: st === 'past' || st === 'off', html: (st === 'few' || st === 'free' || st === 'full' ? '<i class="cal-dot"></i>' : '') + (guest ? '<i class="cal-g">⛵</i>' : '') + (wk ? '<i class="cal-wk">🔥</i>' : ''), lbl: LBL[st] + (guest ? ', guest ospite' : '') + (wk ? ', walk-in senza appuntamento' : '') });
  const wkOn = (sid, iso) => !!sid && iso >= IM.today() && !!IM.wk.on(sid, iso);

  IM.A.calNav = (el) => {
    const ctx = el.dataset.ctx, n = +el.dataset.n;
    if (ctx === 'rt') return IM.rotta.nav(n);
    IM.sfx('click');
    if (ctx === 'bk') { bk.ym = C.shiftYm(bk.ym, n); renderBk(); return; }
    const c = cs(ctx); c.ym = C.shiftYm(c.ym, n); IM.refresh();
  };
  IM.A.calPick = (el) => {
    const ctx = el.dataset.ctx, iso = el.dataset.d;
    if (ctx === 'rt') return IM.rotta.pick(iso);
    if (ctx === 'bk') { bk.date = iso; bk.time = null; IM.sfx('pop'); renderBk('#bk-times'); return; }
    if (ctx === 'sd') {
      const sid = IM.top().p.id, f = S.ui.calArt || 'all';
      if (C.studioStatus(sid, iso, f) === 'full') IM.toast('Quel giorno è pieno: ti mostro comunque gli orari, magari se ne libera uno.', 'calendar');
      IM.book({ sid, aid: f !== 'all' ? f : null, date: iso });
      return;
    }
    cs(ctx).sel = iso; IM.sfx('click'); IM.refresh();
  };

  /* ================= CARTA DELL'APPUNTAMENTO ================= */
  C.card = (b, mode = 'client') => {
    const H = h(), s = IM.studio(b.studioId), a = IM.artist(b.artistId), K = C.KINDS[b.kind] || C.KINDS.small, d = dObj(b.date);
    const past = b.date < IM.today(), end = C.hm(hIn(b.time) + b.dur);
    const [lbl, kind] = past && b.status === 'confermato' ? ['Fatto ✓', 'grey'] : ST[b.status];
    const who = mode === 'pro'
      ? `<b>${IM.esc(b.clientName)}</b><small>con ${IM.esc(a ? a.name : '—')}${a && a.guest ? ' ⛵' : ''} · ${K.emo} ${K.n}</small>`
      : `<b>${IM.esc(s ? s.name : 'Studio')}</b><small>con ${IM.esc(a ? a.name : '—')}${a && a.guest ? ' ⛵ guest' : ''} · ${K.emo} ${K.n}</small>`;
    let acts = '';
    const mv = b.move && b.move.date > IM.today() && LIVE(b) && !past ? b.move : null;
    if (mode === 'client' && !past && LIVE(b)) acts = `<div class="bk-acts row bk-cl">${mv ? `<button class="btn small ghost" data-a="bkMoveNo" data-id="${b.id}">Lascia com'è</button>` : `<button class="btn small" data-a="bkMove" data-id="${b.id}">${IM.ico('calendar')} Sposta</button>`}<button class="icon-btn sm" data-a="ics" data-id="${b.id}" aria-label="Aggiungi al tuo calendario" title="Aggiungi al tuo calendario">${IM.ico('calendar')}</button><button class="icon-btn sm" data-a="studio" data-id="${b.studioId}" aria-label="Apri lo studio" title="Apri lo studio">${IM.ico('door')}</button><button class="icon-btn sm" data-a="bkCancel" data-id="${b.id}" aria-label="Annulla l'appuntamento" title="Annulla">${IM.ico('x')}</button></div>`;
    if (mode === 'pro' && b.status === 'in_attesa' && !past) acts = `<div class="bk-acts row"><button class="btn primary small" data-a="bkSet" data-s="confermato" data-id="${b.id}">${IM.ico('check')} Conferma</button><button class="btn small ghost" data-a="bkSet" data-s="rifiutato" data-id="${b.id}">Rifiuta</button></div>`;
    if (mode === 'pro' && mv) acts = `<div class="bk-acts row"><button class="btn primary small" data-a="bkMoveSet" data-ok="1" data-id="${b.id}">${IM.ico('check')} Va bene</button><button class="btn small ghost" data-a="bkMoveSet" data-id="${b.id}">Non posso</button></div>`;
    if (mode === 'client' && past && b.status === 'confermato' && s && IM.A.tkStudio) acts = `<div class="bk-acts row"><button class="link small" data-a="tkStudio" data-id="${s.id}" data-aid="${b.artistId}">${IM.ico('flag', 'tiny')} Hai avuto un problema?</button></div>`;
    if (mv) acts = `<p class="bk-mv">${IM.ico('calendar', 'tiny')} <span>${mode === 'pro' ? IM.esc(b.clientName.split(' ')[0]) + ' chiede di spostare a' : 'Hai chiesto di spostare a'} <b>${C.long(mv.date)}, ${mv.time}</b>${mode === 'pro' ? '' : '. Per ora resta l\'orario qui sopra: aspetti la conferma dello studio.'}</span></p>` + acts;
    if (mode === 'pro' && IM.tm) acts = acts || IM.tm.bookBtn(b);
    return `<div class="card bk-card ${b.status}${past ? ' past' : ''}${mode === 'client' && b.unreadClient ? ' fresh' : ''}">
      <div class="bk-leaf"><small>${WD[(d.getDay() + 6) % 7]}</small><b>${d.getDate()}</b><small>${IM.MESI[d.getMonth()]}</small></div>
      <div class="bk-info">${who}<span class="bk-time">${IM.ico('clock', 'tiny')} ${b.time}–${end} ${H.pill(lbl, kind)}</span>${b.note && mode !== 'client' ? `<small class="bk-note">«${IM.esc(b.note)}»</small>` : ''}</div>${acts}</div>`;
  };

  /* ================= PRENOTAZIONE (modale in 4 passi) ================= */
  let bk = null;
  IM.book = (o = {}) => {
    if (!IM.requireAccount('Per prenotare un appuntamento serve un account (gratis, 20 secondi).')) return;
    if (IM.role() !== 'client') { IM.toast((IM.cloud && IM.cloud.on) ? 'Gli appuntamenti si prenotano con un account <b>Cliente</b>.' : 'Gli appuntamenti si prenotano dal ruolo <b>Cliente</b> (in alto a destra).', 'info'); return; }
    let sid = o.sid || null, aid = o.aid || null;
    const a0 = aid ? IM.artist(aid) : null;
    let guestMode = null;
    if (a0 && a0.guest && !sid) {
      const st = C.futureStops(a0).find((x) => x.studioId);
      if (!st) { IM.toast('Questo guest non ha tappe prenotabili in arrivo.', 'info'); return; }
      sid = st.studioId; guestMode = a0.id;
    }
    if (a0 && !a0.guest) sid = a0.studioId;
    if (!sid || !IM.studio(sid)) return;
    const arts = C.artistsAt(sid);
    if (!aid || !arts.some((a) => a.id === aid)) {
      const firstFree = arts.find((a) => !a.guest && a.kind !== 'piercer' && C.firstFreeFor(a)) || arts.find((a) => a.kind !== 'piercer') || arts[0];
      aid = firstFree ? firstFree.id : null;
    }
    if (!aid) { IM.toast('Questo studio non ha ancora artisti prenotabili.', 'info'); return; }
    bk = { sid, aid, kind: 'small', date: o.date || null, time: null, note: '', ym: (o.date || IM.today()).slice(0, 7), guestMode, done: null };
    fixDate();
    IM.sfx('pop');
    IM.closeModal();
    IM.modal(`<div id="bk">${bkHTML()}</div>`, { cls: 'booking' });
    // online: ricarico gli orari occupati degli altri clienti prima di farli scegliere
    if ((IM.cloud && IM.cloud.on)) IM.cloud.refreshBusy().then(() => { if (IM.$('#bk') && bk && !bk.done) renderBk(); }).catch(() => {});
    if (bk.date) setTimeout(() => { const t = IM.$('#bk-times'); t && t.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 350);
  };
  C.firstFreeFor = (a) => { for (let i = 1; i <= 45; i++) { const iso = IM.addDays(IM.today(), i); if (C.starts(a, iso, 1).length) return iso; } return null; };
  // Se il giorno scelto non va bene per l'artista, porta il calendario dove c'è posto
  function fixDate() {
    const a = IM.artist(bk.aid);
    if (bk.date && ['past', 'off'].includes(C.status(a, bk.date, 1, bk.sid))) bk.date = null;
    if (!bk.date && a.guest) { const st = C.stopAt(a, bk.sid); if (st) bk.ym = (st.start > IM.today() ? st.start : IM.today()).slice(0, 7); }
    if (bk.date) bk.ym = bk.date.slice(0, 7);
  }
  const step = (n, t, extra = '') => `<div class="bk-step"><span class="bk-n">${n}</span><b>${t}</b>${extra}</div>`;
  function bkHTML() {
    if (bk.done) return doneHTML(bk.done);
    if (bk.mv) return without(bk.mv, moveHTML);
    const H = h(), s = IM.studio(bk.sid), a = IM.artist(bk.aid), today = IM.today();
    const kinds = C.kindsFor(a);
    if (!kinds.some(([k]) => k === bk.kind)) bk.kind = kinds.some(([k]) => k === 'small') ? 'small' : kinds[0][0];
    const K = C.KINDS[bk.kind];
    const arts = C.artistsAt(bk.sid).sort((x, y) => (y.id === bk.guestMode) - (x.id === bk.guestMode));
    let html = `<h3>${IM.ico('calendar')} Prenota</h3>
      <div class="bk-studio"><span class="post-av">${IM.art.cover(s)}</span><span><b>${IM.esc(s.name)}</b><small>${IM.esc(s.address)} · ${IM.esc(s.city)}</small></span></div>`;
    if (bk.guestMode) {
      const g = IM.artist(bk.guestMode), stops = C.futureStops(g).filter((x) => x.studioId);
      if (stops.length > 1) html += step('⛵', 'Quale tappa?') + `<div class="bk-stops">${stops.map((x) => `<button class="chip ${x.studioId === bk.sid ? 'on' : ''}" data-a="bkStop" data-sid="${x.studioId}">${IM.ico('pin')} ${IM.esc(x.city)} · ${IM.fmtRange(x.start, x.end)}</button>`).join('')}</div>`;
    }
    html += step(1, 'Con chi?') + `<div class="bk-arts">${arts.map((x) => {
      const st = x.guest ? C.stopAt(x, bk.sid) : null;
      return `<button class="bk-art ${x.id === bk.aid ? 'on' : ''}${x.guest ? ' guest' : ''}" data-a="bkArt" data-id="${x.id}">${H.av(x, 'lg')}<b>${IM.esc(x.name.split(' ')[0])}</b><small>${x.guest ? '⛵ ' + (st ? IM.fmtRange(st.start, st.end) : 'guest') : x.kind === 'piercer' ? '💎 piercer' : IM.esc(x.alias ? '«' + x.alias + '»' : (x.tags[0] || ''))}</small></button>`;
    }).join('')}</div>`;
    html += step(2, 'Che cosa?') + `<div class="bk-kinds">${kinds.map(([k, v]) => `<button class="bk-kind ${k === bk.kind ? 'on' : ''}" data-a="bkKind" data-k="${k}"><span>${v.emo}</span><b>${v.n}</b><small>${v.d}</small></button>`).join('')}</div>`;
    const st = a.guest ? C.stopAt(a, bk.sid) : null;
    html += step(3, 'Quando?', `<small>${a.guest && st ? `⛵ ${IM.esc(a.name.split(' ')[0])} è qui solo ${IM.fmtRange(st.start, st.end)}` : 'Verde = libero · arancione = pochi posti · rosso = pieno'}</small>`);
    html += C.grid({
      ctx: 'bk', ym: bk.ym, sel: bk.date, min: today.slice(0, 7), max: C.shiftYm(today.slice(0, 7), 3),
      cell: (iso) => availCell(C.status(a, iso, K.h, bk.sid), !a.guest && C.guestDay(bk.sid, iso).length > 0, wkOn(bk.sid, iso))
    });
    html += C.legend(!a.guest);
    html += `<div id="bk-times">${timesHTML(a, s, K)}</div>`;
    return html;
  }
  // spostare: stessa persona e stesso tipo di seduta, si scelgono solo giorno e ora
  function moveHTML() {
    const b = D().bookings.find((x) => x.id === bk.mv), s = IM.studio(bk.sid), a = IM.artist(bk.aid), K = C.KINDS[bk.kind], today = IM.today();
    if (!b || !s || !a) return h().empty('Questo appuntamento non c\'è più.', 'calendar');
    return `<h3>${IM.ico('calendar')} Sposta l'appuntamento</h3>
      <div class="bk-studio"><span class="post-av">${IM.art.cover(s)}</span><span><b>${IM.esc(s.name)}</b><small>Adesso: ${C.long(b.date)}, ${b.time} · con ${IM.esc(a.name)}</small></span></div>
      ${step(1, 'Che giorno preferisci?', `<small>${K.emo} ${K.n} · verde = libero</small>`)}
      ${C.grid({ ctx: 'bk', ym: bk.ym, sel: bk.date, min: today.slice(0, 7), max: C.shiftYm(today.slice(0, 7), 3), cell: (iso) => availCell(C.status(a, iso, K.h, bk.sid), false, false) })}
      ${C.legend(false)}<div id="bk-times">${timesHTML(a, s, K)}</div>`;
  }
  function timesHTML(a, s, K) {
    if (!bk.date) return `<p class="bk-hint">${IM.ico('info')} Tocca un giorno <b class="t-free">verde</b> o <b class="t-few">arancione</b> per vedere gli orari liberi.</p>`;
    const b = C.busy(a, bk.date, bk.sid);
    if (!b) return `<p class="bk-hint">${IM.ico('info')} Quel giorno ${IM.esc(a.name.split(' ')[0])} non lavora. Scegline un altro.</p>`;
    const free = new Set(C.starts(a, bk.date, K.h, bk.sid)), first = a.name.split(' ')[0];
    let chips = '';
    for (let x = b.w.from; x < b.w.to; x++) {
      const ok = free.has(x), taken = b.set.has(x);
      chips += `<button class="tm ${ok ? 'free' : taken ? 'busy' : 'nofit'}${bk.time === x ? ' on' : ''}" data-a="bkTime" data-h="${x}" ${ok ? '' : 'disabled'} aria-label="${C.hm(x)} ${ok ? 'libero' : taken ? 'occupato' : 'non abbastanza tempo'}">${C.hm(x)}${taken ? '<small>occupato</small>' : ''}</button>`;
    }
    let html = step(bk.mv ? 2 : 4, 'A che ora?', `<small>${cap(C.long(bk.date))} · ${K.h} ${K.h === 1 ? 'ora' : 'ore'} con ${IM.esc(first)}</small>`) + `<div class="tms">${chips}</div>`;
    if (!free.size) html += `<p class="bk-full">😵 Giorno pieno per «${K.n}»: prova un altro giorno${K.h > 1 ? ' o una durata più corta' : ''}.</p>`;
    if (bk.time != null && free.has(bk.time)) {
      const d = dObj(bk.date);
      html += `<div class="bk-sum"><div class="bk-leaf big"><small>${WD[(d.getDay() + 6) % 7]}</small><b>${d.getDate()}</b><small>${IM.MESI[d.getMonth()]}</small></div>
        <div><b>${C.hm(bk.time)} – ${C.hm(bk.time + K.h)}</b><small>${K.emo} ${K.n} con ${IM.esc(a.name)}${a.guest ? ' (guest)' : ''}</small><small>${IM.esc(s.name)} · ${IM.esc(s.city)}</small></div></div>
        ${bk.mv ? `<button class="btn primary big block" data-a="bkMoveGo">${IM.ico('check')} Proponi questo orario</button><p class="tiny muted center">Lo studio lo deve confermare.</p>` : `<label class="fld"><span>Due righe sulla tua idea (facoltativo)</span><textarea data-in="bkNote" rows="2" maxlength="300" placeholder="Es. una rondine fineline sul polso, 5 cm">${IM.esc(bk.note)}</textarea></label>
        <button class="btn primary big block" data-a="bkConfirm">${IM.ico('check')} Prenota questo orario</button>
        <p class="tiny muted center">Lo studio riceve la richiesta e la conferma. Puoi spostarla o annullarla dalla tua Agenda.</p>`}`;
    }
    return html;
  }
  function renderBk(scrollTo) {
    const box = IM.$('#bk'); if (!box || !bk) return;
    const m = box.closest('.modal'), top = m.scrollTop;
    box.innerHTML = bkHTML(); m.scrollTop = top;
    if (scrollTo) { const t = IM.$(scrollTo, box); if (t) setTimeout(() => t.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 30); }
  }
  IM.A.bkArt = (el) => { bk.aid = el.dataset.id; bk.time = null; fixDate(); IM.sfx('click'); renderBk(); };
  IM.A.bkKind = (el) => { bk.kind = el.dataset.k; bk.time = null; IM.sfx('click'); renderBk(); };
  IM.A.bkStop = (el) => { bk.sid = el.dataset.sid; bk.aid = bk.guestMode; bk.date = null; bk.time = null; fixDate(); IM.sfx('click'); renderBk(); };
  IM.A.bkTime = (el) => { bk.time = +el.dataset.h; IM.sfx('pop'); renderBk('.bk-sum'); };
  IM.IN.bkNote = (el) => { if (bk) bk.note = el.value; };
  IM.A.book = (el) => IM.book({ sid: el.dataset.sid || null, aid: el.dataset.aid || null, date: el.dataset.d || null });
  IM.A.bkConfirm = (el, ev) => {
    const a = IM.artist(bk.aid), s = IM.studio(bk.sid), K = C.KINDS[bk.kind];
    if (!C.starts(a, bk.date, K.h, bk.sid).includes(bk.time)) { IM.sfx('error'); IM.toast('Ops, quell\'orario è appena stato preso. Scegline un altro.', 'info'); bk.time = null; renderBk(); return; }
    const me = IM.me();
    const b = { id: IM.uid('bk'), studioId: s.id, artistId: a.id, clientId: IM.userId(), clientName: me.name, date: bk.date, time: C.hm(bk.time), dur: K.h, kind: bk.kind, note: bk.note.trim().slice(0, 300), status: 'in_attesa', t: Date.now(), unreadClient: false };
    D().bookings.push(b);
    const forStudio = !!s.ownerId, forGuest = a.guest && C.managed(a);
    const when = `${IM.fmtDay(b.date)} alle ${b.time}`;
    if (forStudio) IM.notify(s.ownerId, `Nuova prenotazione da ${me.name}: ${when} con ${a.name} 📅`);
    if (!a.guest && a.userId && a.userId !== s.ownerId) IM.notify(a.userId, `Nuova prenotazione da ${me.name}: ${when} 📅`);
    if (forGuest) IM.notify(IM.artistUser(a.id), `Nuova prenotazione da ${me.name}: ${when} a ${s.city} 📅`);
    S.game.bookings = (S.game.bookings || 0) + 1;
    IM.save(); IM.renderNav();
    const r = el.getBoundingClientRect();
    IM.confetti({ n: 80, x: r.left + r.width / 2, y: r.top });
    IM.sfx('open');
    if (S.game.bookings === 1) IM.earn(20, ev);
    bk.done = b.id; renderBk();
    IM.$('#bk').closest('.modal').scrollTop = 0;
    // conferma automatica solo per gli studi simulati della demo: online conferma sempre una persona vera
    if (!(IM.cloud && IM.cloud.on) && !forStudio && !forGuest) setTimeout(() => autoConfirm(b.id), 2600);
    if (IM.top().v === 'agenda') IM.refresh();
  };
  function autoConfirm(id) {
    const b = D().bookings.find((x) => x.id === id); if (!b || b.status !== 'in_attesa') return;
    b.status = 'confermato'; b.unreadClient = true; IM.save();
    const s = IM.studio(b.studioId);
    IM.sfx('level');
    IM.toast(`<b>${IM.esc(s.name)}</b> ha confermato: ${IM.fmtDay(b.date)} alle ${b.time} ✅`, 'calendar', 'gold');
    if (bk && bk.done === id && IM.$('#bk')) renderBk();
    IM.renderNav(); if (IM.top().v === 'agenda') IM.refresh();
  }
  function doneHTML(id) {
    const b = D().bookings.find((x) => x.id === id); if (!b) return '';
    const s = IM.studio(b.studioId), ok = b.status === 'confermato';
    return `<div class="bk-done"><div class="modal-hero emoji bounce">${ok ? '🎉' : '📅'}</div>
      <h3 class="center">${ok ? 'Confermato!' : 'Richiesta inviata!'}</h3>
      <p class="center muted">${ok ? `${IM.esc(s.name)} ti aspetta. Ricordati: dormi bene, mangia e bevi acqua prima di tatuarti.` : `${IM.esc(s.name)} deve confermare l'orario: di solito risponde ${IM.esc(s.reply)}. Ti avvisiamo nella tua Agenda.`}</p>
      ${C.card(b, 'plain')}
      ${IM.push ? IM.push.offer() : ''}
      <div class="row-btns center"><button class="btn" data-a="ics" data-id="${b.id}">${IM.ico('calendar')} Aggiungi al calendario</button><button class="btn primary" data-a="bkAgenda">${IM.ico('scroll')} La mia agenda</button></div>
      ${!(IM.cloud && IM.cloud.on) && !ok && s.ownerId === 'u-studio' ? '<p class="tiny muted center">Demo: passa al ruolo Studio (Marco) per confermarla tu dalla sua Agenda.</p>' : ''}
      ${!(IM.cloud && IM.cloud.on) && !ok && IM.artist(b.artistId).guest && C.managed(IM.artist(b.artistId)) ? '<p class="tiny muted center">Demo: passa al ruolo Guest (Luna) per confermarla tu.</p>' : ''}</div>`;
  }
  IM.A.bkAgenda = () => { IM.closeModal(); IM.root('agenda'); };

  /* ---------- spostare un appuntamento ----------
     Il cliente propone un altro orario. Se l'appuntamento era già confermato resta valido quello di prima
     finché lo studio (o chi tatua) non dice «Va bene». Se era ancora da confermare cambia subito la richiesta. */
  const whenOf = (o) => `${IM.fmtDay(o.date)} alle ${o.time}`;
  const toPro = (b, text) => {
    const s = IM.studio(b.studioId), a = IM.artist(b.artistId), who = new Set([s && s.ownerId, a && (a.userId || (a.guest ? IM.artistUser(a.id) : null))].filter(Boolean));
    who.forEach((u) => IM.notify(u, text));
  };
  const own = (id) => D().bookings.find((x) => x.id === id && x.clientId === IM.userId() && LIVE(x) && x.date >= IM.today());
  IM.A.bkMove = (el) => {
    const b = own(el.dataset.id), a = b && IM.artist(b.artistId), s = b && IM.studio(b.studioId); if (!b) return;
    if (!a || !s || (a.guest && !C.stopAt(a, b.studioId))) { IM.toast('Non trovo altri giorni per questo tatuatore: scrivi allo studio in chat.', 'info'); return; }
    bk = { sid: b.studioId, aid: b.artistId, kind: C.KINDS[b.kind] ? b.kind : 'small', date: null, time: null, note: '', ym: b.date.slice(0, 7), guestMode: null, done: null, mv: b.id };
    IM.sfx('pop'); IM.modal(`<div id="bk">${bkHTML()}</div>`, { cls: 'booking' });
    if (IM.cloud && IM.cloud.on) IM.cloud.refreshBusy().then(() => { if (IM.$('#bk') && bk && bk.mv) renderBk(); }).catch(() => {});
  };
  IM.A.bkMoveGo = () => {
    const b = bk && bk.mv && own(bk.mv), a = b && IM.artist(b.artistId); if (!b || !a) { IM.closeModal(); return; }
    if (!without(b.id, () => C.starts(a, bk.date, C.KINDS[bk.kind].h, bk.sid)).includes(bk.time)) { IM.sfx('error'); IM.toast('Quell\'orario è appena stato preso. Scegline un altro.', 'info'); bk.time = null; renderBk(); return; }
    const to = { date: bk.date, time: C.hm(bk.time) };
    if (to.date === b.date && to.time === b.time) { IM.toast('È l\'orario che hai già.', 'info'); return; }
    if (b.status === 'in_attesa') { const from = whenOf(b); Object.assign(b, to); toPro(b, `${b.clientName} ha cambiato la richiesta: non più ${from}, ma ${whenOf(to)} 📅`); } else { b.move = Object.assign({ t: Date.now() }, to); toPro(b, `${b.clientName} chiede di spostare l'appuntamento dal ${whenOf(b)} al ${whenOf(to)} 📅`); }
    const id = b.id, s = IM.studio(b.studioId), sim = !(IM.cloud && IM.cloud.on) && !C.managed(a) && !(s && s.ownerId);
    bk = null; IM.save(); IM.closeModal(); IM.sfx('level'); IM.toast('Proposta inviata: ti avvisiamo appena lo studio risponde.', 'calendar', 'gold'); IM.refresh(); IM.renderNav();
    if (sim) setTimeout(() => { const x = D().bookings.find((y) => y.id === id); if (x && x.move) { acceptMove(x); IM.save(); IM.toast(`<b>${IM.esc(s.name)}</b> ha confermato il nuovo orario ✅`, 'calendar', 'gold'); if (IM.top().v === 'agenda') IM.refresh(); } }, 2600);
  };
  IM.A.bkMoveNo = (el) => { const b = own(el.dataset.id); if (!b || !b.move) return; toPro(b, `${b.clientName} non sposta più: resta l'appuntamento del ${whenOf(b)}`); delete b.move; IM.save(); IM.sfx('click'); IM.toast('Va bene: resta l\'orario di prima.', 'calendar'); IM.refresh(); IM.renderNav(); };
  const acceptMove = (b) => { b.date = b.move.date; b.time = b.move.time; b.status = 'confermato'; delete b.move; b.unreadClient = true; };
  IM.A.bkMoveSet = (el) => {
    const b = D().bookings.find((x) => x.id === el.dataset.id); if (!b || !b.move || b.clientId === IM.userId()) return;
    const st = IM.studio(b.studioId), a = IM.artist(b.artistId), name = st ? st.name : 'Lo studio', to = b.move;
    if (el.dataset.ok) {
      if (a && !without(b.id, () => C.starts(a, to.date, b.dur || 1, b.studioId)).includes(hIn(to.time))) { IM.sfx('error'); IM.toast('In quell\'orario non c\'è più posto. Rispondi «Non posso» e proponi un altro giorno in chat.', 'info'); return; }
      acceptMove(b); IM.notify(b.clientId, `✅ ${name} ha confermato: il tuo appuntamento ora è il ${whenOf(b)}`);
      IM.sfx('level'); IM.toast(`Appuntamento di <b>${IM.esc(b.clientName)}</b> spostato al ${whenOf(b)} ✅`, 'calendar');
    } else { delete b.move; b.unreadClient = true; IM.notify(b.clientId, `${name} non può il ${whenOf(to)}: resta l'appuntamento del ${whenOf(b)}.`); IM.sfx('click'); IM.toast('Risposto: resta l\'orario di prima.', 'calendar'); }
    IM.save(); IM.refresh(); IM.renderNav();
  };

  // Annullare (cliente) e confermare/rifiutare (studio o guest)
  IM.A.bkCancel = (el) => {
    const b = D().bookings.find((x) => x.id === el.dataset.id); if (!b) return;
    IM.modal(`<h3>Annullare l'appuntamento?</h3><p class="muted">${IM.esc((IM.studio(b.studioId) || { name: 'Lo studio' }).name)} · ${cap(C.long(b.date))} alle ${b.time}. Lo studio viene avvisato e l'orario torna libero.</p>
      <div class="row-btns"><button class="btn" data-a="closeModal">No, lo tengo</button><button class="btn primary danger" data-a="bkCancelGo" data-id="${b.id}">${IM.ico('x')} Sì, annulla</button></div>`, { cls: 'narrow' });
  };
  IM.A.bkCancelGo = (el) => {
    const b = D().bookings.find((x) => x.id === el.dataset.id); if (!b) return;
    b.status = 'annullato'; delete b.move;
    const s = IM.studio(b.studioId);
    if (s) IM.notify(s.ownerId, `${b.clientName} ha annullato l'appuntamento del ${IM.fmtDay(b.date)} alle ${b.time}`);
    { const ga = IM.artist(b.artistId); if (ga && ga.guest) IM.notify(IM.artistUser(ga.id), `${b.clientName} ha annullato l'appuntamento del ${IM.fmtDay(b.date)} alle ${b.time}`); }
    IM.save(); IM.closeModal(); IM.sfx('click'); IM.toast('Appuntamento annullato. L\'orario torna libero.', 'calendar'); IM.refresh(); IM.renderNav();
  };
  IM.A.bkSet = (el) => {
    const b = D().bookings.find((x) => x.id === el.dataset.id); if (!b) return;
    b.status = el.dataset.s; b.unreadClient = true;
    if ((IM.cloud && IM.cloud.on)) { const st = IM.studio(b.studioId); IM.notify(b.clientId, b.status === 'confermato' ? `✅ ${st ? st.name : 'Lo studio'} ha confermato il tuo appuntamento del ${IM.fmtDay(b.date)} alle ${b.time}` : `${st ? st.name : 'Lo studio'} non può il ${IM.fmtDay(b.date)} alle ${b.time}: scegli un altro orario.`); }
    IM.save(); IM.renderNav();
    if (b.status === 'confermato') { IM.sfx('level'); IM.toast(`Appuntamento di <b>${IM.esc(b.clientName)}</b> confermato ✅`, 'calendar'); }
    else { IM.sfx('click'); IM.toast(`Appuntamento di <b>${IM.esc(b.clientName)}</b> rifiutato: l'orario torna libero.`, 'calendar'); }
    IM.refresh();
  };

  // File .ics per aggiungere l'appuntamento al calendario del telefono
  IM.A.ics = (el) => {
    const b = D().bookings.find((x) => x.id === el.dataset.id); if (!b) return;
    const s = IM.studio(b.studioId), a = IM.artist(b.artistId), K = C.KINDS[b.kind] || C.KINDS.small;
    const esc = (t) => String(t).replace(/[\\,;]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
    const t0 = hIn(b.time), dt = b.date.replace(/-/g, '');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//InkyRoad//Agenda//IT', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + b.id + '@inkmap', 'DTSTAMP:' + stamp, `DTSTART:${dt}T${pad(t0)}0000`, `DTEND:${dt}T${pad(t0 + b.dur)}0000`,
      'SUMMARY:' + esc(`Tatuaggio da ${s.name} (${K.n})`), 'LOCATION:' + esc(`${s.address}, ${s.cap} ${s.city}`),
      'DESCRIPTION:' + esc(`Con ${a ? a.name : ''}. ${b.note || ''} Prenotato con InkyRoad.`),
      'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc('Tra 2 ore hai il tatuaggio!'), 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const lnk = document.createElement('a'); lnk.href = url; lnk.download = 'inkyroad-appuntamento.ics';
    document.body.appendChild(lnk); lnk.click(); lnk.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    IM.toast('File calendario pronto: aprilo per salvare l\'appuntamento (con promemoria 2 ore prima).', 'calendar');
  };

  /* ================= SCHEDA STUDIO: tab Agenda ================= */
  C.studioTab = (sid) => {
    const H = h(), c = cs('sd'), f = S.ui.calArt || 'all', arts = C.artistsAt(sid), today = IM.today();
    if (c.sid !== sid) { c.sid = sid; c.ym = today.slice(0, 7); }
    let html = `<p class="muted small">I giorni liberi e occupati dei prossimi mesi. Tocca un giorno per scegliere l'orario e prenotare.</p>
      <div class="cal-filter">${['all'].concat(arts.map((a) => a.id)).map((k) => {
        const a = k === 'all' ? null : IM.artist(k);
        return `<button class="cf ${f === k ? 'on' : ''}${a && a.guest ? ' guest' : ''}" data-a="calArt" data-id="${k}">${a ? H.av(a) : `<span class="cf-all">${IM.ico('users')}</span>`}<span>${a ? IM.esc(a.name.split(' ')[0]) + (a.guest ? ' ⛵' : '') : 'Tutti'}</span></button>`;
      }).join('')}</div>`;
    html += C.grid({ ctx: 'sd', ym: c.ym, min: today.slice(0, 7), max: C.shiftYm(today.slice(0, 7), 3), cell: (iso) => availCell(C.studioStatus(sid, iso, f), f === 'all' && C.guestDay(sid, iso).length > 0, wkOn(sid, iso)) });
    html += C.legend(f === 'all', IM.wk.upcoming(IM.studio(sid)).length > 0);
    const wks = IM.wk.upcoming(IM.studio(sid));
    if (wks.length) html += `<div class="note wk">🔥 <span>Walk-in senza appuntamento: ${wks.slice(0, 4).map((w) => `<b>${IM.esc(IM.wk.when(w))}</b> ${w.from}–${w.to}`).join(' · ')}</span></div>`;
    const gs = IM.guestsAt(sid);
    if (gs.length) html += `<div class="note blue">⛵ <span>${gs.map(({ a, st }) => `<b>${IM.esc(a.name)}</b> è ospite ${IM.fmtRange(st.start, st.end)}`).join(' · ')}</span></div>`;
    return html;
  };
  IM.A.calArt = (el) => { S.ui.calArt = el.dataset.id; IM.sfx('click'); IM.refresh(); };

  /* ================= AGENDA (voce del menu) ================= */
  IM.V.agenda = {
    render() {
      const r = IM.role();
      if (r === 'studio') return { title: 'Agenda dello studio', icon: 'calendar', html: C.pro({ sid: IM.myStudio().id }), wide: true };
      if (r === 'guest') return { title: 'Agenda del tour', icon: 'calendar', html: C.pro({ aid: IM.myArtist().id }), wide: true };
      if ((r === 'piercer' && IM.myPiercer()) || (r === 'resident' && IM.myArtist())) { const p = IM.myPiercer() || IM.myArtist(); return { title: 'La mia agenda', icon: 'calendar', html: C.pro({ sid: p.studioId, aid: p.id }), wide: true }; }
      return { title: r === 'admin' ? 'Agenda generale' : 'Agenda', icon: 'calendar', html: clientAgenda() };
    },
    after() {
      if (IM.role() !== 'client') return;
      const mine = D().bookings.filter((b) => b.clientId === IM.userId() && b.unreadClient);
      if (mine.length) { setTimeout(() => { mine.forEach((b) => { b.unreadClient = false; }); IM.save(); IM.renderNav(); }, 1500); }
    }
  };
  const guestRow = (a, st, iso) => {
    const H = h(), s = st.studioId ? IM.studio(st.studioId) : null, today = IM.today();
    const arrive = st.start === iso;
    return `<div class="card row-card g-row">${H.av(a)}<span><b>${IM.esc(a.name)}${a.alias ? ' «' + IM.esc(a.alias) + '»' : ''}</b><small>${arrive ? '⛵ Arriva a ' : '📍 A '}${IM.esc(st.city)}${s ? ' · ' + IM.esc(s.name) : ''} · ${IM.fmtRange(st.start, st.end)}</small></span>
      <div class="g-acts">${s && st.end > today ? `<button class="btn small primary" data-a="book" data-aid="${a.id}" data-sid="${s.id}" data-d="${iso > today && iso <= st.end && iso >= st.start ? iso : ''}">${IM.ico('calendar')} Prenota</button>` : ''}<button class="icon-btn sm" data-a="tour" data-id="${a.id}" aria-label="Segui la rotta">${IM.ico('route')}</button></div></div>`;
  };
  function clientAgenda() {
    const H = h(), r = IM.role(), uid = IM.userId(), c = cs('ag'), today = IM.today();
    if (!c.sel) c.sel = today;
    const mine = r === 'client' ? D().bookings.filter((b) => b.clientId === uid).sort(byDate) : [];
    const upcoming = mine.filter((b) => b.date >= today && LIVE(b)), past = mine.filter((b) => b.date < today || !LIVE(b)).reverse();
    const guests = IM.guests();
    let html = '';
    if (r === 'admin') {
      const all = D().bookings, ym = today.slice(0, 7);
      html += `<div class="kpis"><div><b>${all.filter((b) => b.date.startsWith(ym) && LIVE(b)).length}</b><small>appuntamenti questo mese</small></div><div class="${all.some((b) => b.status === 'in_attesa') ? 'hot' : ''}"><b>${all.filter((b) => b.status === 'in_attesa' && b.date >= today).length}</b><small>da confermare</small></div><div><b>${guests.length}</b><small>guest in tour</small></div><div><b>${new Set(all.map((b) => b.studioId)).size}</b><small>studi con prenotazioni</small></div></div>`;
    } else html += `<div class="intro-card">${IM.ico('calendar', 'big')}<div><b>La tua agenda</b><span>I tuoi appuntamenti, i guest in arrivo giorno per giorno e dove trovare posto libero.</span></div></div>`;
    if (r === 'visitor') html += `<button class="btn primary block" data-a="auth">${IM.ico('user')} Accedi per prenotare i tuoi appuntamenti</button>`;
    if (upcoming[0]) {
      const b = upcoming[0], s = IM.studio(b.studioId), a = IM.artist(b.artistId), n = C.diff(today, b.date);
      html += `<div class="next-appt ${b.status}"><span class="na-cd"><b>${n === 0 ? 'Oggi' : n === 1 ? '1' : n}</b><small>${n === 0 ? '' : n === 1 ? 'giorno' : 'giorni'}</small></span>
        <div class="na-t"><small>${b.status === 'confermato' ? 'Il tuo prossimo tatuaggio' : 'In attesa di conferma'}</small><b>${IM.esc(s.name)}</b><small>${cap(C.long(b.date))} · ${b.time} · con ${IM.esc(a.name.split(' ')[0])}</small></div>${H.av(a, 'lg')}</div>`;
    }
    // calendario: i miei appuntamenti (numero) + arrivi dei guest (nave)
    html += C.grid({
      ctx: 'ag', ym: c.ym, sel: c.sel, cell: (iso) => {
        const n = mine.filter((b) => b.date === iso && LIVE(b)), pend = n.some((b) => b.status === 'in_attesa');
        const arr = guests.filter((g) => (g.tour || []).some((st) => st.start === iso));
        const cv = IM.conv.on(iso);
        return { cls: (iso < today ? 'past' : '') + (n.length ? ' has' : ''), html: (n.length ? `<i class="cal-n${pend ? ' p' : ''}">${n.length}</i>` : '') + (arr.length ? '<i class="cal-g">⛵</i>' : '') + (cv.length ? '<i class="cal-cv">🎪</i>' : ''), lbl: (n.length ? n.length + ' appuntamenti' : '') + (arr.length ? ' arriva un guest' : '') + (cv.length ? ' convention' : '') };
      }
    });
    html += `<div class="cal-legend">${r === 'client' ? '<span><i class="cal-n s">1</i>Tuo appuntamento</span><span><i class="cal-n s p">1</i>Da confermare</span>' : ''}<span><i class="lg-g">⛵</i>Arriva un guest</span><span><i class="lg-g">🎪</i>Convention</span></div>`;
    // giorno selezionato
    const dayMine = mine.filter((b) => b.date === c.sel);
    const dayGuests = guests.map((a) => ({ a, st: C.stopOn(a, c.sel) })).filter((x) => x.st).sort((x, y) => (x.st.start === c.sel ? -1 : 0) - (y.st.start === c.sel ? -1 : 0));
    html += `<div class="day-box"><div class="day-h"><h4>${cap(C.long(c.sel))}</h4>${c.sel === today ? H.pill('Oggi', 'orange') : ''}</div>`;
    html += dayMine.map((b) => C.card(b)).join('');
    const dayConv = IM.conv.on(c.sel);
    html += dayConv.length ? `<p class="day-sub">🎪 Tattoo convention questo giorno</p>` + dayConv.map(IM.conv.agendaRow).join('') : '';
    html += dayGuests.length ? `<p class="day-sub">⛵ Guest in Italia questo giorno</p>` + dayGuests.map(({ a, st }) => guestRow(a, st, c.sel)).join('') : '';
    if (!dayMine.length && !dayGuests.length && !dayConv.length) html += `<p class="muted small">Nessun appuntamento e nessun guest in giro questo giorno. Mare calmo 🌊</p>`;
    html += '</div>';
    if (r === 'client') {
      html += H.sec('I miei appuntamenti', `<small class="muted">${upcoming.length}</small>`);
      html += upcoming.length ? upcoming.map((b) => C.card(b)).join('') : H.empty('Nessun appuntamento in arrivo. Apri uno studio e premi «Prenota»: vedi subito i giorni liberi.', 'calendar', `<button class="btn primary" data-a="nav" data-v="explore">${IM.ico('map')} Cerca uno studio</button>`);
      if (past.length) html += `<details class="past-box"><summary>Passati e annullati (${past.length})</summary>${past.map((b) => C.card(b)).join('')}</details>`;
    }
    // prossimi arrivi dei guest
    const soon = [];
    guests.forEach((a) => (a.tour || []).forEach((st) => { const dd = C.diff(today, st.start); if (dd > 0 && dd <= 30) soon.push({ a, st }); }));
    soon.sort((x, y) => (x.st.start < y.st.start ? -1 : 1));
    if (soon.length) html += H.sec('Guest in arrivo (30 giorni)') + soon.map(({ a, st }) => guestRow(a, st, st.start)).join('');
    return html;
  }

  /* ---------- agenda dello studio / del guest ---------- */
  const myConv = (a, iso) => IM.conv.on(iso).find((x) => (x.artistIds || []).includes(a.id)) || null;
  C.pro = ({ sid, aid }) => {
    const H = h(), ctx = sid ? 'st' : 'gd', c = cs(ctx), today = IM.today();
    if (!c.sel) c.sel = today;
    const s = sid ? IM.studio(sid) : null, me = aid ? IM.artist(aid) : null;
    // studio: tutto lo studio · guest: il suo tour · piercer (sid + aid): solo i suoi appuntamenti, nei giorni dello studio
    const list = D().bookings.filter((b) => (aid ? b.artistId === aid : b.studioId === sid));
    const live = list.filter(LIVE);
    const pend = list.filter((b) => b.status === 'in_attesa' && b.date >= today).sort(byDate);
    const week = live.filter((b) => b.status === 'confermato' && b.date >= today && C.diff(today, b.date) < 7);
    let html = `<div class="kpis three"><div class="${pend.length ? 'hot' : ''}"><b>${pend.length}</b><small>da confermare</small></div><div><b>${week.length}</b><small>appuntamenti in 7 giorni</small></div><div><b>${week.reduce((t, b) => t + b.dur, 0)}</b><small>ore prenotate</small></div></div>`;
    if (pend.length) html += H.sec('Da confermare', `<small class="muted">${pend.length}</small>`) + pend.map((b) => C.card(b, 'pro')).join('');
    const moves = live.filter((b) => b.move && b.status === 'confermato' && b.date >= today && b.move.date > today).sort(byDate);
    if (moves.length) html += H.sec('Chiedono di spostare', `<small class="muted">${moves.length}</small>`) + moves.map((b) => C.card(b, 'pro')).join('');
    html += H.sec(sid && aid ? 'Il tuo calendario' : sid ? 'Calendario dello studio' : 'Calendario del tour');
    html += C.grid({
      ctx, ym: c.ym, sel: c.sel, cell: (iso) => {
        const n = live.filter((b) => b.date === iso), p = n.some((b) => b.status === 'in_attesa');
        let cls = iso < today ? 'past' : '', extra = '';
        if (sid) { if (!s.hours.days.includes(C.wd(iso)) || C.closed(sid, iso)) cls += ' off'; }
        else {
          const st = C.stopOn(me, iso), cvm = st ? null : myConv(me, iso);
          if (st) { cls += ' tour'; if (st.start === iso) extra = `<i class="cal-city">${IM.esc(st.city.slice(0, 7))}</i>`; }
          else if (cvm) { cls += ' tour cvme'; if (cvm.start === iso) extra = `<i class="cal-city">${IM.esc(cvm.city.slice(0, 7))}</i>`; }
          else cls += ' off';
        }
        const g = sid && C.guestDay(sid, iso).length;
        const wkd = sid && iso >= today && IM.wk.on(sid, iso);
        if (wkd) cls += ' wkd';
        return { cls, html: (n.length ? `<i class="cal-n${p ? ' p' : ''}">${n.length}</i>` : '') + (g ? '<i class="cal-g">⛵</i>' : '') + extra + (IM.conv.on(iso).length ? '<i class="cal-cv">🎪</i>' : '') + (wkd ? '<i class="cal-wk">🔥</i>' : '') };
      }
    });
    html += `<div class="cal-legend"><span><i class="cal-n s">2</i>Appuntamenti</span><span><i class="cal-n s p">1</i>Da confermare</span>${sid ? '<span><i class="lg-g">⛵</i>Guest ospite</span>' : '<span><i class="lg tour"></i>Giorni di tour</span><span><i class="lg cvme"></i>Tue convention</span>'}<span><i class="lg off"></i>${sid ? 'Chiuso' : 'Fuori tour'}</span><span><i class="lg-g">🎪</i>Convention</span>${sid ? '<span><i class="lg-g">🔥</i>Walk-in</span>' : ''}</div>`;
    // giorno selezionato
    const day = live.filter((b) => b.date === c.sel).sort(byDate);
    html += `<div class="day-box"><div class="day-h"><h4>${cap(C.long(c.sel))}</h4>`;
    if (sid && !aid && c.sel >= today) {
      const regular = s.hours.days.includes(C.wd(c.sel));
      html += regular ? `<label class="switch mini ${C.closed(sid, c.sel) ? '' : 'on'}"><input type="checkbox" data-ch="dayOpen" data-d="${c.sel}" ${C.closed(sid, c.sel) ? '' : 'checked'}><span class="sw"></span><b>${C.closed(sid, c.sel) ? 'Chiuso (ferie)' : 'Aperto'}</b></label>` : H.pill('Chiuso di solito', 'grey');
    }
    if (!sid) { const st = C.stopOn(me, c.sel), cvm = st ? null : myConv(me, c.sel); html += st ? H.pill('⛵ ' + IM.esc(st.city), 'blue') : cvm ? H.pill('🎪 ' + IM.esc(cvm.city), 'red') : H.pill('Fuori tour', 'grey'); }
    html += '</div>';
    if (sid) {
      const gs = C.guestDay(sid, c.sel);
      if (gs.length) html += `<p class="day-sub">⛵ Ospite: ${gs.map((g) => `<b>${IM.esc(g.name)}</b>`).join(', ')}</p>`;
      if (c.sel >= today && !aid) {
        const w = IM.wk.on(sid, c.sel);
        html += w ? `<div class="wk-day">🔥 <span><b>Walk-in day</b> dalle ${w.from} alle ${w.to}${w.note ? ' · ' + IM.esc(w.note) : ''}</span><button class="btn small" data-a="wkEdit" data-sid="${sid}" data-id="${w.id}">${IM.ico('edit')} Modifica</button></div>`
          : (s.hours.days.includes(C.wd(c.sel)) && !C.closed(sid, c.sel) ? `<button class="btn small wk-add" data-a="wkNew" data-sid="${sid}" data-d="${c.sel}">🔥 Fai un walk-in questo giorno</button>` : '');
      }
      const free = (aid ? [IM.artist(aid)].filter(Boolean) : IM.artistsOf(sid)).map((a) => { const b = C.busy(a, c.sel); if (!b) return ''; const n = (b.w.to - b.w.from) - b.set.size; return `<span class="free-h ${n ? '' : 'none'}">${H.av(a)}<b>${IM.esc(a.name.split(' ')[0])}</b><small>${n ? n + (n === 1 ? ' ora libera' : ' ore libere') : 'pieno'}</small></span>`; }).join('');
      if (free) html += `<div class="free-row">${free}</div>`;
    }
    const dayConv = IM.conv.on(c.sel);
    if (dayConv.length) html += `<p class="day-sub">🎪 Tattoo convention questo giorno</p>` + dayConv.map(IM.conv.agendaRow).join('');
    html += day.length ? day.map((b) => C.card(b, 'pro')).join('') : `<p class="muted small">Nessun appuntamento: giornata libera 🌊</p>`;
    html += '</div>';
    const next = live.filter((b) => b.status === 'confermato' && b.date > today).sort(byDate).slice(0, 6);
    if (next.length) html += H.sec('Prossimi confermati') + next.map((b) => C.card(b, 'pro')).join('');
    html += `<p class="muted small center">I clienti vedono i tuoi giorni liberi e occupati nella scheda pubblica (tab «Agenda») e prenotano da lì.</p>`;
    return html;
  };
  IM.IN.dayOpen = (el) => {
    const iso = el.dataset.d, sid = IM.myStudio().id, arr = D().closures;
    const i = arr.findIndex((x) => x.studioId === sid && x.date === iso);
    if (el.checked && i >= 0) arr.splice(i, 1);
    if (!el.checked && i < 0) arr.push({ id: IM.uid('cl'), studioId: sid, date: iso });
    const n = D().bookings.filter((b) => b.studioId === sid && b.date === iso && LIVE(b)).length;
    IM.save(); IM.sfx('click');
    IM.toast(el.checked ? 'Studio <b>aperto</b> quel giorno.' : `Giorno <b>chiuso</b>: i clienti lo vedono grigio.${n ? ` Hai ${n} appuntamenti da spostare: avvisa i clienti in chat.` : ''}`, 'calendar');
    IM.refresh();
  };

  /* ---------- badge sul menu ---------- */
  C.badge = () => {
    const r = IM.role(), today = IM.today(), bs = D().bookings || [], todo = (b) => b.date >= today && (b.status === 'in_attesa' || (b.status === 'confermato' && !!b.move && b.move.date > today));
    if (r === 'client') return bs.filter((b) => b.clientId === IM.userId() && b.unreadClient).length;
    if (r === 'studio') { const sid = (IM.me() || {}).studioId; return bs.filter((b) => b.studioId === sid && todo(b)).length; }
    if (r === 'guest' || r === 'piercer' || r === 'resident') { const aid = (IM.me() || {}).artistId; return bs.filter((b) => b.artistId === aid && todo(b)).length; }
    return 0;
  };
  C.mine = () => (D().bookings || []).filter((b) => b.clientId === IM.userId()).sort(byDate);
  C.LIVE = LIVE;

  /* ================= DATI DI ESEMPIO DELL'AGENDA ================= */
  IM.dataDefs.seedCalendar = (d) => {
    const r = IM.rng('agenda-seed-5'), today = IM.today(), now = Date.now(), day = 864e5;
    d.bookings = []; d.closures = [];
    const NAMES = ['Paolo M.', 'Sara T.', 'Elisa V.', 'Kevin B.', 'Marta P.', 'Ivan R.', 'Nadia C.', 'Omar F.', 'Lisa G.', 'Bruno D.', 'Cleo S.', 'Dario N.', 'Federica L.', 'Teo A.'];
    const IDEAS = ['Rosa blackwork sull\'avambraccio', 'Scritta «Libera» in corsivo sul costato', 'Manica blackwork, seconda seduta', 'Bussola sulla spalla', 'Piccolo cuore sulla caviglia', 'Pantera tradizionale sul petto', 'Ritocco di un vecchio tatuaggio', 'Data in numeri romani', 'Ramo d\'ulivo fineline', 'Serpente lungo la gamba'];
    const busy = {};
    const key = (aid, iso) => aid + '|' + iso;
    const free = (aid, iso, t, dur) => { const s = busy[key(aid, iso)]; if (!s) return true; for (let i = 0; i < dur; i++) if (s.has(t + i)) return false; return true; };
    const add = (o) => {
      const b = Object.assign({ id: 'bk-' + (d.bookings.length + 1), note: IM.pick(r, IDEAS), unreadClient: false, t: now - IM.rint(r, 1, 15) * day, clientId: 'c-' + IM.rint(r, 100, 999), clientName: IM.pick(r, NAMES), status: 'confermato' }, o);
      if (!b.kind) b.kind = b.dur === 1 ? IM.pick(r, ['small', 'small', 'cons']) : b.dur === 3 ? 'med' : 'big';
      const t = parseInt(b.time, 10), k = key(b.artistId, b.date);
      busy[k] = busy[k] || new Set(); for (let i = 0; i < b.dur; i++) busy[k].add(t + i);
      d.bookings.push(b); return b;
    };
    const hrs = (hh) => [parseInt(hh.from, 10) + (hh.from.endsWith(':00') ? 0 : 1), parseInt(hh.to, 10)];
    const wdOf = (iso) => { const g = new Date(iso + 'T12:00:00').getDay(); return g === 0 ? 7 : g; };
    const nextOpen = (s, from) => { for (let i = from; i < from + 14; i++) { const iso = IM.addDays(today, i); if (s.hours.days.includes(wdOf(iso))) return iso; } return IM.addDays(today, from); };
    const fill = (a, sid, iso, from, to, load) => {
      for (let x = from; x < to;) {
        if (r() < load) { const dur = IM.pick(r, [1, 1, 3, 3, 5]); if (x + dur <= to && free(a.id, iso, x, dur)) { add({ studioId: sid, artistId: a.id, date: iso, time: pad(x) + ':00', dur }); x += dur; continue; } }
        x++;
      }
    };
    const sid = d.users['u-studio'].studioId, s = d.studios.find((x) => x.id === sid);
    const res = d.artists.filter((a) => a.studioId === sid && a.status === 'approved');
    const [f0, t0] = hrs(s.hours);
    const marco = res[0], second = res[1] || res[0], third = res[2] || res[0];
    // appuntamenti di Giulia (cliente demo)
    add({ studioId: sid, artistId: second.id, date: nextOpen(s, 9), time: '11:00', dur: 1, kind: 'small', status: 'in_attesa', clientId: 'u-client', clientName: 'Giulia R.', note: 'Rondine fineline sul polso, con una piccola data romana sotto.', t: now - 3 * 3600000 });
    const s23 = d.studios.find((x) => x.id === 's23'), a23 = d.artists.find((a) => a.studioId === 's23');
    if (s23 && a23) add({ studioId: 's23', artistId: a23.id, date: nextOpen(s23, 13), time: '15:00', dur: 3, kind: 'med', status: 'confermato', clientId: 'u-client', clientName: 'Giulia R.', note: 'Ritratto del mio cane sull\'avambraccio.', t: now - day });
    add({ studioId: sid, artistId: marco.id, date: IM.addDays(today, -24), time: '15:00', dur: 1, kind: 'small', status: 'confermato', clientId: 'u-client', clientName: 'Giulia R.', note: 'Piccola ancora sul dito.', t: now - 30 * day });
    // richieste da confermare per lo studio di Marco
    add({ studioId: sid, artistId: marco.id, date: nextOpen(s, 4), time: pad(f0 + 1) + ':00', dur: 3, kind: 'med', status: 'in_attesa', clientName: 'Paolo M.', note: 'Lettering gotico sul petto: «Famiglia».', t: now - 5 * 3600000 });
    add({ studioId: sid, artistId: third.id, date: nextOpen(s, 6), time: pad(t0 - 2) + ':00', dur: 1, kind: 'cons', status: 'in_attesa', clientName: 'Sara T.', note: 'Vorrei parlare di una manica botanica.', t: now - 9 * 3600000 });
    // un giorno di ferie
    d.closures.push({ id: 'cl-1', studioId: sid, date: nextOpen(s, 20) });
    // agenda piena dei resident (anche le ultime due settimane, per lo storico)
    for (let i = -14; i <= 45; i++) {
      const iso = IM.addDays(today, i);
      if (!s.hours.days.includes(wdOf(iso)) || d.closures.some((c) => c.date === iso)) continue;
      const load = i <= 0 ? 0.5 : i <= 7 ? 0.42 : i <= 16 ? 0.26 : 0.12;
      res.forEach((a) => fill(a, sid, iso, f0, t0, load));
    }
    // Luna Ferri (guest demo): appuntamenti durante le sue tappe, uno da confermare
    const luna = d.artists.find((a) => a.id === d.users['u-guest'].artistId);
    if (luna) {
      (luna.tour || []).forEach((st, idx) => {
        const hs = d.studios.find((x) => x.id === st.studioId); if (!hs) return;
        const [hf, ht] = hrs(hs.hours);
        for (let iso = st.start; iso <= st.end; iso = IM.addDays(iso, 1)) {
          if (iso < IM.addDays(today, -14)) continue;
          if (idx === 1 && iso === IM.addDays(st.start, 1)) add({ studioId: hs.id, artistId: luna.id, date: iso, time: pad(hf + 1) + ':00', dur: 3, kind: 'med', status: 'in_attesa', clientName: 'Marta P.', note: 'Peonia fineline sulla spalla, 12 cm.', t: now - 6 * 3600000 });
          fill(luna, hs.id, iso, hf, ht, [0.45, 0.32, 0.2, 0.12][idx] || 0.1);
        }
      });
    }
  };
})(window.IM);
