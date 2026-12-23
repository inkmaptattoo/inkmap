/* =====================================================================
   InkyRoad · Posti liberi e flash della settimana
   - Posto libero: un buco in agenda (giorno, ora, durata, artista) da riempire.
   - Flash: disegni pronti a prezzo fisso per qualche giorno.
   Stanno dentro la scheda dello studio (studio.offers), come i walk-in: online li salva
   il titolare con la sua scheda, senza tabelle in più. Spariscono da soli quando passano.
   ===================================================================== */
'use strict';
(function (IM) {
  const S = IM.S;
  const PL = IM.pl = {};
  const h = () => IM.h;
  const esc = (x) => IM.esc(x == null ? '' : String(x));
  const AHEAD = 30, MAX_OPEN = 12;
  const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
  const GG = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
  const DUR = ['1 ora', '2 ore', '3 ore', 'mezza giornata', 'giornata intera'];
  const nowHM = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const dayWord = (iso) => {
    const n = IM.cal.diff(IM.today(), iso);
    if (n === 0) return 'oggi';
    if (n === 1) return 'domani';
    const d = new Date(iso + 'T12:00:00');
    return n < 7 ? GIORNI[d.getDay()] : GG[d.getDay()] + ' ' + IM.fmtDay(iso);
  };
  const leaf = (iso) => { const d = new Date(iso + 'T12:00:00'); return `<span class="cv-date wk-date pl-date"><b>${d.getDate()}</b><small>${IM.MESI[d.getMonth()]}</small></span>`; };

  /* ---------- demo: qualche posto libero e un paio di flash ---------- */
  PL.seed = (d) => {
    const t = IM.today();
    const live = d.studios.some((s) => (s.offers || []).some((o) => o.demo && (o.until || o.date) >= t));
    const custom = d.studios.some((s) => (s.offers || []).some((o) => !o.demo));
    if (d.plSeeded && (live || custom)) return;
    d.plSeeded = 1;
    const plan = [
      ['s01', 'slot', 1, '15:00', '2 ore', null, 'Si è liberato un posto: ideale per un lavoro medio.'],
      ['s03', 'flash', 0, null, null, 90, 'Rondini, ancore e pugnali dal muro a prezzo fisso.', 5],
      ['s07', 'slot', 3, '11:00', '3 ore', 200, 'Posto per un fineline o un piccolo realistico.'],
      ['s12', 'slot', 0, '17:30', '1 ora', 80, 'Ultimo posto di oggi: piccoli lavori.'],
      ['s19', 'flash', 2, null, null, 70, 'Flash botanici e lettering, fino a esaurimento.', 4],
      ['s23', 'slot', 5, '10:00', 'mezza giornata', null, 'Mezza giornata libera: perfetta per iniziare una manica.']
    ];
    plan.forEach(([sid, type, n, time, dur, price, note, len]) => {
      const s = d.studios.find((x) => x.id === sid); if (!s) return;
      const art = d.artists.find((a) => a.studioId === sid && !a.guest && a.kind !== 'piercer');
      s.offers = (s.offers || []).filter((o) => !o.demo);
      const date = IM.addDays(t, n);
      s.offers.push(Object.assign({ id: 'pl-' + sid + '-' + n, type, date, artistId: art ? art.id : null, price, note, taken: false, t: Date.now() - n * 36e5, demo: true },
        type === 'slot' ? { time, dur } : { until: IM.addDays(date, len - 1) }));
    });
  };

  /* ---------- stato ---------- */
  PL.of = (s) => (s && Array.isArray(s.offers) ? s.offers : []);
  // ancora valida: il posto non è passato e non è preso; il flash non è finito
  PL.alive = (o) => {
    if (o.taken) return false;
    const t = IM.today();
    if (o.type === 'flash') return (o.until || o.date) >= t;
    return o.date > t || (o.date === t && (o.time || '23:59') > nowHM());
  };
  PL.open = (s) => PL.of(s).filter(PL.alive).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.time || '') < (b.time || '') ? -1 : 1));
  PL.get = (s, id) => PL.of(s).find((o) => o.id === id) || null;
  PL.all = () => {
    const out = [];
    IM.visibleStudios().forEach((s) => PL.open(s).forEach((o) => out.push({ s, o, d: IM.dist(s) })));
    return out.sort((a, b) => (a.o.date < b.o.date ? -1 : a.o.date > b.o.date ? 1 : (a.d == null ? 1e9 : a.d) - (b.d == null ? 1e9 : b.d)));
  };
  const when = (o) => o.type === 'flash'
    ? (o.until && o.until !== o.date ? `da ${dayWord(o.date)} a ${dayWord(o.until)}` : dayWord(o.date))
    : `${dayWord(o.date)} alle ${o.time}`;
  const what = (o) => (o.type === 'flash' ? `Flash${o.price ? ' a ' + esc(o.price) + ' €' : ''}` : `Posto libero · ${esc(o.dur || '')}`);
  PL.when = when;

  /* ---------- chip in cima alla mappa ---------- */
  PL.chip = () => {
    const n = PL.all().length; if (!n) return '';
    return `<button class="chip spec pl-chip" data-a="offers">${IM.ico('calendar')} Posti liberi <i>${n}</i></button>`;
  };

  /* ---------- pagina dello studio ---------- */
  const canManage = (s) => !!s && (IM.role() === 'admin' || (!!IM.myStudio() && IM.myStudio().id === s.id));
  const card = (s, o, withStudio) => {
    const a = o.artistId ? IM.artist(o.artistId) : null;
    return `<div class="pl-card ${o.type}">${leaf(o.date)}<span class="pl-mid"><b>${IM.ico(o.type === 'flash' ? 'sparkle' : 'clock')} ${what(o)}</b>
        <small>${esc(when(o))}${a ? ' · con ' + esc(a.name.split(' ')[0]) : ''}${o.type === 'slot' && o.price ? ' · circa ' + esc(o.price) + ' €' : ''}</small>
        ${withStudio ? `<small>${IM.ico('pin', 'tiny')} ${esc(s.name)} · ${esc(s.city)}${IM.dist(s) != null ? ' · ' + IM.fmtKm(IM.dist(s)) : ''}</small>` : ''}
        ${o.note ? `<small class="pl-note">${esc(o.note)}</small>` : ''}</span>
      <button class="btn sm primary" data-a="plTake" data-sid="${s.id}" data-id="${o.id}">${o.type === 'flash' ? 'Ci sto!' : 'Lo prendo!'}</button></div>`;
  };
  PL.studioBlock = (s) => {
    const list = PL.open(s);
    let html = list.length ? `<div class="pl-box">${h().sec(IM.ico('calendar') + ' Posti liberi e flash', `<small class="muted">${list.length}</small>`)}${list.slice(0, 4).map((o) => card(s, o)).join('')}</div>` : '';
    if (canManage(s)) html += PL.manageBlock(s);
    return html;
  };
  PL.manageBlock = (s) => {
    const list = PL.of(s).filter((o) => o.taken ? (o.until || o.date) >= IM.today() : PL.alive(o));
    return `<div class="wk-manage pl-manage"><div class="wk-mh"><span class="pl-ico">⚡</span><span><b>Posti liberi e flash</b><small>Hai un buco in agenda o dei flash a prezzo fisso? Annuncialo: lo vedono i clienti della zona e chi segue lo studio.</small></span></div>
      ${list.map((o) => `<div class="wk-mrow ${o.taken ? 'taken' : ''}">${leaf(o.date)}<span><b>${what(o)}${o.taken ? ' · preso' : ''}</b><small>${esc(when(o))}${o.note ? ' · ' + esc(o.note) : ''}</small></span>
        <button class="btn sm ${o.taken ? '' : 'primary'}" data-a="plTaken" data-sid="${s.id}" data-id="${o.id}">${o.taken ? 'Rimetti' : 'Preso'}</button><button class="icon-btn sm" data-a="plDel" data-sid="${s.id}" data-id="${o.id}" aria-label="Elimina">${IM.ico('trash')}</button></div>`).join('')}
      <div class="row-btns"><button class="btn primary" data-a="plNew" data-sid="${s.id}" data-type="slot">${IM.ico('plus')} Posto libero</button><button class="btn primary" data-a="plNew" data-sid="${s.id}" data-type="flash">⚡ Flash</button></div></div>`;
  };

  /* ---------- modulo ---------- */
  const formHTML = (s, type) => {
    const arts = IM.artistsOf(s.id).filter((a) => !a.guest && a.kind !== 'piercer');
    const t = IM.today(), max = IM.addDays(t, AHEAD);
    const artSel = arts.length ? `<label class="fld"><span>Artista</span><select name="artist">${arts.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select></label>` : '';
    if (type === 'flash') {
      return `<h3>⚡ Flash a prezzo fisso</h3><p class="muted small">Disegni pronti a prezzo fisso per qualche giorno: il cliente sceglie e si tatua.</p>
        <form data-form="plSave" class="form"><input type="hidden" name="sid" value="${s.id}"><input type="hidden" name="type" value="flash">
          <div class="two"><label class="fld"><span>Dal</span><input type="date" name="date" required min="${t}" max="${max}" value="${t}"></label><label class="fld"><span>Al</span><input type="date" name="until" required min="${t}" max="${IM.addDays(t, AHEAD + 14)}" value="${IM.addDays(t, 6)}"></label></div>
          <div class="two">${artSel}<label class="fld"><span>Prezzo fisso in €</span><input name="price" inputmode="numeric" maxlength="5" required placeholder="Es. 80"></label></div>
          <label class="fld"><span>Che flash sono (facoltativo)</span><input name="note" maxlength="110" placeholder="Es. rondini, ancore e lettering, fino a esaurimento"></label>
          <div class="row-btns"><button type="button" class="btn" data-a="closeModal">Annulla</button><button class="btn primary" type="submit">⚡ Pubblica i flash</button></div></form>`;
    }
    return `<h3>🕒 Posto libero</h3><p class="muted small">Si è liberato un appuntamento? Annuncialo e riempilo.</p>
      <form data-form="plSave" class="form"><input type="hidden" name="sid" value="${s.id}"><input type="hidden" name="type" value="slot">
        <div class="two"><label class="fld"><span>Giorno</span><input type="date" name="date" required min="${t}" max="${max}" value="${IM.addDays(t, 1)}"></label><label class="fld"><span>Ora</span><input type="time" name="time" required value="${s.hours.from || '10:00'}"></label></div>
        <div class="two">${artSel}<label class="fld"><span>Durata</span><select name="dur">${DUR.map((x, i) => `<option ${i === 1 ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
        <label class="fld"><span>Prezzo indicativo in € (facoltativo)</span><input name="price" inputmode="numeric" maxlength="5" placeholder="Es. 150"></label>
        <label class="fld"><span>Per che lavoro (facoltativo)</span><input name="note" maxlength="110" placeholder="Es. ideale per un fineline medio"></label>
        <div class="row-btns"><button type="button" class="btn" data-a="closeModal">Annulla</button><button class="btn primary" type="submit">${IM.ico('send')} Pubblica il posto</button></div></form>`;
  };
  const studioFrom = (el) => { const s = IM.studio(el.dataset.sid); return canManage(s) ? s : null; };
  IM.A.plNew = (el) => {
    const s = studioFrom(el); if (!s) return;
    if (PL.open(s).length >= MAX_OPEN) { IM.sfx('error'); IM.toast(`Puoi avere al massimo ${MAX_OPEN} annunci aperti.`, 'info'); return; }
    IM.sfx('pop'); IM.modal(formHTML(s, el.dataset.type), { cls: 'narrow' });
  };
  IM.F.plSave = (f) => {
    const s = IM.studio(f.sid.value); if (!canManage(s)) return;
    const t = IM.today(), type = f.type.value === 'flash' ? 'flash' : 'slot';
    const bad = (m) => { IM.sfx('error'); IM.toast(m, 'info'); };
    const date = f.date.value;
    if (!date || date < t) return bad('Scegli un giorno da oggi in poi.');
    if (IM.cal.diff(t, date) > AHEAD) return bad(`Puoi annunciarlo al massimo ${AHEAD} giorni prima.`);
    const price = String(f.price.value || '').replace(/[^\d]/g, '').slice(0, 5) || null;
    const o = { id: IM.uid('pl'), type, date, artistId: f.artist ? f.artist.value : null, price, note: String(f.note.value || '').trim().slice(0, 110), taken: false, t: Date.now() };
    if (type === 'flash') {
      if (!price) return bad('Metti il prezzo fisso dei flash.');
      if (!f.until.value || f.until.value < date) return bad('La data di fine viene prima di quella di inizio.');
      if (IM.cal.diff(date, f.until.value) > 14) return bad('I flash possono durare al massimo due settimane.');
      o.until = f.until.value;
    } else {
      if (!f.time.value) return bad('Scegli l\'ora.');
      if (date === t && f.time.value <= nowHM()) return bad('Quell\'ora di oggi è già passata.');
      o.time = f.time.value; o.dur = DUR.includes(f.dur.value) ? f.dur.value : DUR[1];
    }
    // gli annunci passati da più di un giorno non servono più
    s.offers = PL.of(s).filter((x) => (x.until || x.date) >= IM.addDays(t, -1));
    s.offers.push(o);
    IM.save(); IM.closeModal(); IM.sfx('level'); IM.confetti && IM.confetti({ n: 50 });
    IM.toast(type === 'flash' ? '⚡ Flash pubblicati: li vedono i clienti della zona!' : '🕒 Posto libero pubblicato: speriamo si riempia presto!', 'calendar', 'gold');
    IM.applyFilters(); IM.refresh();
  };
  IM.A.plTaken = (el) => {
    const s = studioFrom(el); if (!s) return; const o = PL.get(s, el.dataset.id); if (!o) return;
    o.taken = !o.taken; IM.save(); IM.sfx('click');
    IM.toast(o.taken ? 'Segnato come preso: sparisce dagli annunci.' : 'Di nuovo disponibile.', 'check');
    IM.applyFilters(); IM.refresh();
  };
  IM.A.plDel = (el) => {
    const s = studioFrom(el); if (!s) return;
    if (!confirm('Eliminare questo annuncio?')) return;
    s.offers = PL.of(s).filter((o) => o.id !== el.dataset.id);
    IM.save(); IM.sfx('click'); IM.toast('Annuncio eliminato.', 'trash'); IM.applyFilters(); IM.refresh();
  };

  /* ---------- il cliente lo prende: richiesta già scritta ---------- */
  IM.A.plTake = (el) => {
    const s = IM.studio(el.dataset.sid), o = PL.get(s, el.dataset.id); if (!s || !o) return;
    if (!PL.alive(o)) { IM.toast('Questo annuncio non è più disponibile.', 'info'); IM.refresh(); return; }
    IM.A.requestStudio({ dataset: { id: s.id } });
    const f = IM.$('#modal-root form[data-form="clientReq"]'); if (!f) return;
    const a = o.artistId ? IM.artist(o.artistId) : null;
    f.idea.value = o.type === 'flash'
      ? `Vorrei uno dei vostri flash a prezzo fisso${o.price ? ' (' + o.price + ' €)' : ''} ${when(o)}. Il disegno che mi piace: `
      : `Vorrei il posto libero di ${when(o)}${o.dur ? ' (' + o.dur + ')' : ''}${a ? ' con ' + a.name : ''}. La mia idea: `;
    if (a && f.artist) f.artist.value = a.id;
    f.idea.focus();
  };

  /* ---------- elenco di tutti gli annunci ---------- */
  IM.V.offers = {
    render() {
      const all = PL.all(), slots = all.filter((x) => x.o.type === 'slot'), flash = all.filter((x) => x.o.type === 'flash');
      let html = `<div class="wk-hero pl-hero"><span class="pl-ico big">⚡</span><p><b>Posti liberi e flash</b>: appuntamenti che si sono liberati e flash a prezzo fisso per pochi giorni. Chi prima arriva…</p></div>`;
      const my = IM.myStudio();
      if (my) html += `<div class="row-btns"><button class="btn primary" data-a="plNew" data-sid="${my.id}" data-type="slot">${IM.ico('plus')} Posto libero</button><button class="btn primary" data-a="plNew" data-sid="${my.id}" data-type="flash">⚡ Flash</button></div>`;
      if (!all.length) return { title: 'Posti liberi', icon: 'calendar', html: html + h().empty('Nessun posto libero in questo momento. Torna a controllare: gli studi li annunciano qui.', 'calendar') };
      if (!S.loc) html += `<button class="btn outline block" data-a="locate">${IM.ico('locate')} Mostra prima i più vicini</button>`;
      if (slots.length) html += h().sec(IM.ico('clock') + ' Posti liberi', `<small class="muted">${slots.length}</small>`) + slots.map((x) => card(x.s, x.o, true)).join('');
      if (flash.length) html += h().sec(IM.ico('calendar') + ' Flash della settimana', `<small class="muted">${flash.length}</small>`) + flash.map((x) => card(x.s, x.o, true)).join('');
      return { title: 'Posti liberi', icon: 'calendar', html };
    }
  };
  IM.A.offers = () => { IM.sfx('pop'); IM.go('offers'); if (IM.isMobile()) IM.setSheet('half'); };

  /* ---------- per le novità del Diario: annunci degli studi salvati ---------- */
  PL.feedItems = (since, saved) => {
    const out = [];
    IM.visibleStudios().forEach((s) => { if (!saved.has(s.id)) return; PL.open(s).forEach((o) => { if ((o.t || 0) >= since) out.push({ k: 'o', t: o.t, s, o }); }); });
    return out;
  };
  PL.feedRow = (x, fresh) => `<button class="card row-card feed-it" data-a="studio" data-id="${x.s.id}"><span class="feed-thumb pl-thumb">${x.o.type === 'flash' ? '⚡' : '🕒'}</span><span><b>${esc(x.s.name)}</b><small>${what(x.o)} · ${esc(when(x.o))}</small><small class="muted">${IM.timeAgo(x.t)}</small></span>${fresh}</button>`;
})(window.IM);
