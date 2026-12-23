/* InkyRoad — walk-in day
   Giornate in cui uno studio tatua senza appuntamento: chi passa entra, sceglie e si tatua.
   Il titolare (o lo staff) le crea dalla pagina dello studio o dalla Bottega; il giorno del walk-in
   il puntino dello studio lampeggia sulla mappa e i clienti della zona ricevono un avviso.
   I walk-in stanno dentro la scheda dello studio (studio.walkins): online li salva il titolare
   con la sua scheda, senza tabelle in più. */
'use strict';
(function (IM) {
  const S = IM.S, G = IM.geo;
  const WK = IM.wk = {};
  const D = () => S.data;
  const h = () => IM.h;
  const AHEAD = 90, ZONE_KM = 80, MAX_OPEN = 12;
  const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
  const GG = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];

  /* ---------- dati di prova (demo): tre walk-in in arrivo, uno è oggi ---------- */
  IM.dataDefs = IM.dataDefs || {};
  IM.dataDefs.seedWalkins = (d) => {
    d.wkSeeded = 1;
    const t = IM.today();
    const plan = [['s01', 0, '11:00', '19:00', 'Flash a 80 €: scegli dal muro e ti tatui subito. Piccoli lavori, fino a esaurimento posti.'],
      ['s19', 0, '14:00', '21:00', 'Pomeriggio di flash botanici e lettering. Si entra in ordine di arrivo.'],
      ['s23', 2, '10:00', '18:00', 'Walk-in di fineline: piccoli lavori sotto i 5 cm, a partire da 60 €.'],
      ['s37', 6, '12:00', '20:00', 'Flash tradizionali a prezzo fisso: ancore, rondini e pugnali.']];
    plan.forEach(([sid, n, from, to, note]) => {
      const s = d.studios.find((x) => x.id === sid); if (!s) return;
      s.walkins = (s.walkins || []).filter((w) => !w.demo);
      s.walkins.push({ id: 'wk-' + sid + '-' + n, date: IM.addDays(t, n), from, to, note, artistIds: d.artists.filter((a) => a.studioId === sid && !a.guest).map((a) => a.id), demo: true });
    });
  };
  // i walk-in di prova seguono la data di oggi: se sono tutti passati, ripartono
  WK.migrate = (d) => {
    const t = IM.today();
    const demo = d.studios.some((s) => (s.walkins || []).some((w) => w.demo));
    const custom = d.studios.some((s) => (s.walkins || []).some((w) => !w.demo));
    const live = d.studios.some((s) => (s.walkins || []).some((w) => w.demo && w.date >= t));
    if (!d.wkSeeded || (demo && !custom && !live)) IM.dataDefs.seedWalkins(d);
  };

  /* ---------- stato ---------- */
  const nowHM = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.from < b.from ? -1 : 1);
  // "now" = oggi e non ancora finito; "done" = oggi ma già chiuso; "soon" = entro 7 giorni
  WK.state = (w) => {
    const t = IM.today();
    if (w.date < t) return 'past';
    if (w.date === t) return nowHM() < w.to ? 'now' : 'done';
    return IM.cal.diff(t, w.date) <= 7 ? 'soon' : 'later';
  };
  WK.of = (s) => (s && s.walkins ? s.walkins : []);
  WK.upcoming = (s) => WK.of(s).filter((w) => { const st = WK.state(w); return st !== 'past' && st !== 'done'; }).sort(byDate);
  WK.next = (s) => WK.upcoming(s)[0] || null;
  WK.on = (sid, iso) => WK.of(IM.studio(sid)).find((w) => w.date === iso) || null;
  WK.get = (s, id) => WK.of(s).find((w) => w.id === id) || null;
  // tutti i walk-in in arrivo degli studi sulla mappa, prima i più vicini nel tempo e poi nello spazio
  WK.all = (days = 30) => {
    const t = IM.today(), out = [];
    IM.visibleStudios().forEach((s) => WK.upcoming(s).forEach((w) => { if (IM.cal.diff(t, w.date) <= days) out.push({ s, w, d: IM.dist(s) }); }));
    return out.sort((a, b) => byDate(a.w, b.w) || ((a.d == null ? 1e9 : a.d) - (b.d == null ? 1e9 : b.d)));
  };
  WK.live = () => WK.all(0).filter((o) => WK.state(o.w) === 'now');
  const dayWord = (iso) => {
    const n = IM.cal.diff(IM.today(), iso);
    if (n === 0) return 'oggi';
    if (n === 1) return 'domani';
    const d = new Date(iso + 'T12:00:00');
    return n < 7 ? GIORNI[d.getDay()] : GG[d.getDay()] + ' ' + IM.fmtDay(iso);
  };
  WK.when = (w) => dayWord(w.date);
  const hours = (w) => `dalle ${w.from} alle ${w.to}`;

  /* ---------- mappa: il puntino dello studio lampeggia ---------- */
  // per map.js: { state, label } solo per i walk-in di oggi e dei prossimi 7 giorni
  WK.mark = (s) => {
    const w = WK.next(s); if (!w) return null;
    const st = WK.state(w);
    if (st === 'now') return { state: 'now', label: 'WALK-IN OGGI!' };
    if (st === 'soon') return { state: 'soon', label: 'Walk-in ' + (dayWord(w.date) === 'domani' ? 'domani' : GG[new Date(w.date + 'T12:00:00').getDay()]) };
    return null;
  };
  WK.isLive = (s) => { const m = WK.mark(s); return !!m && m.state === 'now'; };
  // walk-in aperto in questo momento (tra l'ora di inizio e quella di fine)
  WK.openNow = (s) => { const w = WK.on(s.id, IM.today()); const n = nowHM(); return !!w && w.from <= n && n < w.to; };

  /* ---------- chip in cima alla mappa ---------- */
  WK.chip = () => {
    const all = WK.all(14); if (!all.length) return '';
    const live = all.filter((o) => WK.state(o.w) === 'now').length;
    return `<button class="chip spec wk-chip${live ? ' live' : ''}" data-a="walkins">${flameSVG('fl-chip')} ${live ? 'Walk-in oggi' : 'Walk-in'} <i>${live || all.length}</i></button>`;
  };
  // la fiammella tremola sul contenitore <i>, non sul disegno (vedi la regola in cima a css/style.css)
  const flameSVG = (cls = '') => `<i class="wk-fl ${cls}" aria-hidden="true"><svg viewBox="-12 -16 24 30">${IM.art.flame()}</svg></i>`;
  WK.flameSVG = flameSVG;

  /* ---------- pagina dello studio ---------- */
  const canManage = (s) => {
    if (!s) return false;
    if (IM.role() === 'admin') return true;
    const my = IM.myStudio();
    return !!my && my.id === s.id;
  };
  WK.canManage = canManage;
  const leaf = (iso) => { const d = new Date(iso + 'T12:00:00'); return `<span class="cv-date wk-date"><b>${d.getDate()}</b><small>${IM.MESI[d.getMonth()]}</small></span>`; };
  const artistsRow = (w) => {
    const arts = (w.artistIds || []).map((id) => IM.artist(id)).filter(Boolean);
    return arts.length ? `<span class="wk-arts">${arts.slice(0, 4).map((a) => h().av(a.seed)).join('')}<small>${arts.map((a) => IM.esc(a.name.split(' ')[0])).join(', ')}</small></span>` : '';
  };
  // riquadro pubblico: walk-in di oggi (grande, lampeggia) o il prossimo in arrivo
  WK.studioBlock = (s) => {
    const list = WK.upcoming(s), w = list[0];
    let html = '';
    if (w) {
      const st = WK.state(w), more = list.length - 1;
      const maps = `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}`;
      if (st === 'now') {
        html += `<div class="wk-card now"><div class="wk-top">${flameSVG('fl-big')}<span><b class="wk-big">Walk-in oggi!</b><small>${hours(w)} · entra senza appuntamento</small></span><span class="cv-live"><i></i>LIVE</span></div>
          ${w.note ? `<p class="wk-note">${IM.esc(w.note)}</p>` : ''}${artistsRow(w)}
          <div class="row-btns"><a class="btn primary" href="${maps}" target="_blank" rel="noopener">${IM.ico('map')} Portami lì</a><button class="btn" data-a="wkIcs" data-sid="${s.id}" data-id="${w.id}">${IM.ico('calendar')} Calendario</button></div>
          ${more ? `<small class="muted">E altri ${more} walk-in in arrivo: ${list.slice(1, 4).map((x) => IM.esc(dayWord(x.date))).join(', ')}.</small>` : ''}</div>`;
      } else {
        html += `<div class="wk-card ${st}">${leaf(w.date)}<span class="wk-mid"><b>Walk-in ${IM.esc(dayWord(w.date))}</b><small>${hours(w)} · senza appuntamento</small>${w.note ? `<small class="wk-note-s">${IM.esc(w.note)}</small>` : ''}</span><button class="icon-btn sm" data-a="wkIcs" data-sid="${s.id}" data-id="${w.id}" aria-label="Aggiungi al calendario" title="Aggiungi al calendario">${IM.ico('calendar')}</button></div>`;
        if (more) html += `<p class="muted small wk-more">E poi: ${list.slice(1, 4).map((x) => IM.esc(dayWord(x.date))).join(', ')}${more > 3 ? '…' : ''}</p>`;
      }
    }
    if (canManage(s)) html += WK.manageBlock(s);
    return html;
  };
  // riquadro del titolare: crea, modifica, cancella
  WK.manageBlock = (s) => {
    const list = WK.upcoming(s);
    return `<div class="wk-manage"><div class="wk-mh">${flameSVG()}<span><b>I tuoi walk-in</b><small>Il giorno del walk-in il tuo studio lampeggia sulla mappa e i clienti della zona ricevono un avviso.</small></span></div>
      ${list.map((w) => `<div class="wk-mrow ${WK.state(w)}">${leaf(w.date)}<span><b>${IM.esc(IM.cal.long(w.date))}</b><small>${hours(w)}${w.note ? ' · ' + IM.esc(w.note) : ''}</small></span>
        <button class="icon-btn sm" data-a="wkEdit" data-sid="${s.id}" data-id="${w.id}" aria-label="Modifica">${IM.ico('edit')}</button><button class="icon-btn sm" data-a="wkDelAsk" data-sid="${s.id}" data-id="${w.id}" aria-label="Elimina">${IM.ico('trash')}</button></div>`).join('')}
      <button class="btn primary block wk-new" data-a="wkNew" data-sid="${s.id}">${IM.ico('plus')} Organizza un walk-in</button></div>`;
  };

  /* ---------- modulo: crea / modifica ---------- */
  const formHTML = (s, w, preset) => {
    const arts = IM.artistsOf(s.id).filter((a) => !a.guest);
    const sel = w ? (w.artistIds || []) : arts.map((a) => a.id);
    const t = IM.today();
    // prima data proposta: il primo giorno di apertura libero da walk-in
    let def = preset && preset >= t ? preset : t;
    if (!w && !preset) for (let i = 0; i < 30; i++) { const d = IM.addDays(t, i), wd = new Date(d + 'T12:00:00').getDay() || 7; if (s.hours.days.includes(wd) && !WK.on(s.id, d)) { def = d; break; } }
    return `<h3>${flameSVG('fl-h3')} ${w ? 'Modifica il walk-in' : 'Organizza un walk-in'}</h3>
      <p class="muted small">Una giornata in cui tatui senza appuntamento: chi passa entra, sceglie e si tatua.</p>
      <form data-form="wkSave" class="form"><input type="hidden" name="sid" value="${s.id}"><input type="hidden" name="id" value="${w ? w.id : ''}">
        <label class="fld"><span>Giorno</span><input type="date" name="date" required min="${t}" max="${IM.addDays(t, AHEAD)}" value="${w ? w.date : def}"></label>
        <div class="two"><label class="fld"><span>Dalle</span><input type="time" name="from" required value="${w ? w.from : s.hours.from}"></label><label class="fld"><span>Alle</span><input type="time" name="to" required value="${w ? w.to : s.hours.to}"></label></div>
        ${arts.length ? `<div class="fld"><span>Chi tatua</span><div class="wk-pick">${arts.map((a) => `<label><input type="checkbox" name="art" value="${a.id}" ${sel.includes(a.id) ? 'checked' : ''}>${h().av(a.seed)}<b>${IM.esc(a.name.split(' ')[0])}</b></label>`).join('')}</div></div>` : ''}
        <label class="fld"><span>Cosa offri (facoltativo)</span><input name="note" maxlength="110" value="${w ? IM.esc(w.note || '') : ''}" placeholder="Es. flash a 80 €, piccoli lavori, fino a esaurimento posti"></label>
        <div class="row-btns"><button type="button" class="btn" data-a="closeModal">Annulla</button><button class="btn primary" type="submit">${flameSVG('fl-btn')} ${w ? 'Salva' : 'Accendi il walk-in'}</button></div>
      </form>`;
  };
  const studioFrom = (el) => { const s = IM.studio(el.dataset.sid); return canManage(s) ? s : null; };
  IM.A.wkNew = (el) => {
    const s = studioFrom(el); if (!s) return;
    if (WK.upcoming(s).length >= MAX_OPEN) { IM.sfx('error'); IM.toast(`Puoi avere al massimo ${MAX_OPEN} walk-in in programma.`, 'info'); return; }
    IM.sfx('pop'); IM.modal(formHTML(s, null, el.dataset.d), { cls: 'narrow' });
  };
  IM.A.wkEdit = (el) => { const s = studioFrom(el); if (!s) return; const w = WK.get(s, el.dataset.id); if (!w) return; IM.sfx('pop'); IM.modal(formHTML(s, w), { cls: 'narrow' }); };
  IM.F.wkSave = (f, ev, form) => {
    const s = IM.studio(f.sid.value); if (!canManage(s)) return;
    const date = f.date.value, from = f.from.value, to = f.to.value, t = IM.today();
    const bad = (m) => { IM.sfx('error'); IM.toast(m, 'info'); };
    if (!date || date < t) return bad('Scegli un giorno da oggi in poi.');
    if (IM.cal.diff(t, date) > AHEAD) return bad(`Puoi programmare un walk-in al massimo ${AHEAD} giorni prima.`);
    if (!from || !to || to <= from) return bad('L\'orario di fine deve venire dopo quello di inizio.');
    if (date === t && to <= nowHM()) return bad('Quell\'orario di oggi è già passato.');
    const id = f.id.value;
    if (WK.of(s).some((w) => w.date === date && w.id !== id)) return bad('Hai già un walk-in quel giorno: modifica quello.');
    const artistIds = Array.from(form.querySelectorAll('input[name="art"]:checked')).map((x) => x.value);
    s.walkins = (s.walkins || []).filter((w) => w.date >= IM.addDays(t, -1)); // i walk-in passati non servono più
    let w = id ? WK.get(s, id) : null;
    const isNew = !w;
    if (!w) { w = { id: IM.uid('wk') }; s.walkins.push(w); }
    Object.assign(w, { date, from, to, artistIds, note: f.note.value.trim().slice(0, 110), t: Date.now() });
    delete w.demo;
    IM.save(); IM.closeModal();
    IM.sfx(isNew ? 'level' : 'coin');
    if (isNew) IM.confetti({ n: 70 });
    IM.toast(date === t ? `🔥 Walk-in <b>acceso</b>: oggi ${IM.esc(s.name)} lampeggia sulla mappa!` : `🔥 Walk-in fissato per <b>${IM.esc(dayWord(date))}</b>: quel giorno lo studio lampeggia sulla mappa.`, 'calendar', 'gold');
    WK.refresh();
    IM.map.flash(s.id);
    IM.refresh();
  };
  IM.A.wkDelAsk = (el) => {
    const s = studioFrom(el); if (!s) return; const w = WK.get(s, el.dataset.id); if (!w) return;
    IM.modal(`<h3>Annullare il walk-in di ${IM.esc(IM.cal.long(w.date))}?</h3><p class="muted">Sparisce dalla mappa e dalla pagina dello studio. Se l'avevi già annunciato, avvisa i clienti con un post.</p>
      <div class="row-btns"><button class="btn" data-a="closeModal">Tienilo</button><button class="btn primary danger" data-a="wkDel" data-sid="${s.id}" data-id="${w.id}">${IM.ico('trash')} Annulla il walk-in</button></div>`, { cls: 'narrow' });
  };
  IM.A.wkDel = (el) => {
    const s = studioFrom(el); if (!s) return;
    s.walkins = WK.of(s).filter((w) => w.id !== el.dataset.id);
    IM.save(); IM.closeModal(); IM.sfx('click'); IM.toast('Walk-in annullato.', 'trash');
    WK.refresh(); IM.refresh();
  };

  /* ---------- file calendario ---------- */
  IM.A.wkIcs = (el) => {
    const s = IM.studio(el.dataset.sid), w = WK.get(s, el.dataset.id); if (!s || !w) return;
    const esc = (x) => String(x).replace(/[\\,;]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
    const dt = w.date.replace(/-/g, ''), hm = (x) => x.replace(':', '') + '00';
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//InkyRoad//Walk-in//IT', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + w.id + '@inkmap', 'DTSTAMP:' + stamp, `DTSTART:${dt}T${hm(w.from)}`, `DTEND:${dt}T${hm(w.to)}`,
      'SUMMARY:' + esc(`Walk-in da ${s.name}`), 'LOCATION:' + esc(`${s.address}, ${s.cap} ${s.city}`),
      'DESCRIPTION:' + esc(`Tatuaggi senza appuntamento. ${w.note || ''} Visto su InkyRoad.`),
      'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc('Tra un\'ora apre il walk-in!'), 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'walk-in-' + s.name.replace(/[^\w]+/g, '-').toLowerCase() + '.ics';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    IM.toast('File calendario pronto: aprilo per salvare il walk-in (con promemoria un\'ora prima).', 'calendar');
  };

  /* ---------- elenco: tutti i walk-in ---------- */
  const row = (o) => {
    const st = WK.state(o.w);
    return `<button class="card row-card wk-row ${st}" data-a="studio" data-id="${o.s.id}">${leaf(o.w.date)}<span><b>${IM.esc(o.s.name)}</b><small>${IM.ico('pin', 'tiny')} ${IM.esc(o.s.city)} · ${IM.esc(dayWord(o.w.date))} ${hours(o.w)}${o.d != null ? ' · ' + IM.fmtKm(o.d) : ''}</small>${o.w.note ? `<small class="wk-note-s">${IM.esc(o.w.note)}</small>` : ''}</span>${st === 'now' ? '<span class="cv-live"><i></i>LIVE</span>' : IM.ico('chevron')}</button>`;
  };
  IM.V.walkins = {
    render() {
      const all = WK.all(45), t = IM.today();
      const today = all.filter((o) => o.w.date === t), tom = all.filter((o) => o.w.date === IM.addDays(t, 1)), later = all.filter((o) => o.w.date > IM.addDays(t, 1));
      let html = `<div class="wk-hero">${flameSVG('fl-hero')}<p><b>Walk-in day</b>: giornate in cui lo studio tatua <b>senza appuntamento</b>. Entri, scegli il disegno e ti siedi. Sulla mappa gli studi col walk-in di oggi lampeggiano.</p></div>`;
      const my = IM.myStudio();
      if (my) html += `<button class="btn primary block" data-a="wkNew" data-sid="${my.id}">${IM.ico('plus')} Organizza un walk-in nel tuo studio</button>`;
      if (!all.length) return { title: 'Walk-in day', icon: 'calendar', html: html + h().empty('Nessun walk-in in programma, per ora. Torna a controllare: gli studi li annunciano qui.', 'calendar') };
      if (all.length > 1) html += `<button class="btn block" data-a="wkMap">${IM.ico('map')} Mostrali sulla mappa</button>`;
      if (today.length) html += h().sec('Oggi', `<small class="muted">${today.length}</small>`) + today.map(row).join('');
      if (tom.length) html += h().sec('Domani') + tom.map(row).join('');
      if (later.length) html += h().sec('Prossimi giorni') + later.map(row).join('');
      return { title: 'Walk-in day', icon: 'calendar', html };
    }
  };
  IM.A.walkins = () => { IM.sfx('pop'); IM.go('walkins'); if (IM.isMobile()) IM.setSheet('half'); };
  IM.A.wkMap = () => {
    const pts = WK.all(45).map((o) => o.s);
    if (!pts.length) return;
    IM.sfx('whoosh');
    if (IM.isMobile()) IM.setSheet('peek');
    IM.map.fitPoints(pts, { maxRel: 6 });
  };

  /* ---------- avviso ai clienti della zona ---------- */
  // Zona: entro 80 km dalla posizione (se l'ha data), altrimenti le regioni degli studi salvati;
  // senza nessuna delle due avvisa comunque, col nome della città. Una volta al giorno per walk-in.
  const SEEN = IM.tourMode ? 'inkmap.tourWkSeen' : 'inkmap.wkSeen';
  const readSeen = () => { try { const v = JSON.parse(localStorage.getItem(SEEN) || 'null'); return v && v.day === IM.today() ? v : { day: IM.today(), ids: [] }; } catch (e) { return { day: IM.today(), ids: [] }; } };
  const writeSeen = (v) => { try { localStorage.setItem(SEEN, JSON.stringify(v)); } catch (e) { /* niente */ } };
  const inZone = (o) => {
    if (S.loc) return o.d != null && o.d <= ZONE_KM;
    const saved = (S.game.saved || []).map((id) => IM.studio(id)).filter(Boolean);
    if (saved.length) return saved.some((x) => x.id === o.s.id || x.region === o.s.region);
    return true;
  };
  WK.zone = () => {
    const my = IM.myStudio();
    const t = IM.today(), tom = IM.addDays(t, 1);
    const cand = WK.all(1).filter((o) => (!my || my.id !== o.s.id) && (WK.state(o.w) === 'now' || o.w.date === tom) && inZone(o));
    const today = cand.filter((o) => o.w.date === t);
    return today.length ? { list: today, day: 'oggi' } : { list: cand, day: 'domani' };
  };
  let alertT = null;
  WK.check = () => {
    if (IM.$('#splash') || IM.$('#modal-root').classList.contains('open')) return;
    const z = WK.zone(); if (!z.list.length) return;
    const seen = readSeen(), fresh = z.list.filter((o) => !seen.ids.includes(o.w.id));
    if (!fresh.length) return;
    seen.ids.push(...fresh.map((o) => o.w.id)); writeSeen(seen);
    WK.showAlert(fresh, z.day);
  };
  WK.showAlert = (list, day) => {
    let el = IM.$('#wk-alert');
    if (!el) { el = document.createElement('div'); el.id = 'wk-alert'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    const o = list[0], many = list.length > 1;
    const where = S.loc ? 'vicino a te' : 'a ' + IM.esc(o.s.city);
    const title = day === 'oggi' ? (many ? `${list.length} walk-in oggi ${S.loc ? 'vicino a te' : ''}` : `Walk-in oggi ${where}!`) : (many ? `${list.length} walk-in domani` : `Domani walk-in ${where}`);
    const sub = many ? list.slice(0, 3).map((x) => IM.esc(x.s.name) + ' (' + IM.esc(x.s.city) + ')').join(', ') : `<b>${IM.esc(o.s.name)}</b> · ${hours(o.w)}${o.d != null ? ' · ' + IM.fmtKm(o.d) : ''}`;
    el.className = 'show' + (day === 'oggi' ? ' live' : '');
    el.innerHTML = `<button class="wk-al" data-a="${many ? 'wkAlertList' : 'wkAlertGo'}" data-id="${o.s.id}">${flameSVG('fl-al')}<span><b>${title}</b><small>${sub}</small><em>Entri senza appuntamento</em></span>${IM.ico('chevron')}</button><button class="icon-btn sm wk-al-x" data-a="wkAlertX" aria-label="Chiudi l'avviso">${IM.ico('x')}</button>`;
    IM.sfx('pop');
    clearTimeout(alertT); alertT = setTimeout(() => WK.hideAlert(), 14000);
  };
  WK.hideAlert = () => { const el = IM.$('#wk-alert'); if (el && el.classList.contains('show')) { el.classList.add('bye'); setTimeout(() => { el.className = ''; }, 400); } };
  IM.A.wkAlertX = () => { IM.sfx('click'); WK.hideAlert(); };
  IM.A.wkAlertGo = (el) => { WK.hideAlert(); IM.openStudio(el.dataset.id); };
  IM.A.wkAlertList = () => { WK.hideAlert(); IM.A.walkins(); };

  /* ---------- avvio e aggiornamenti ---------- */
  WK.refresh = () => { IM.applyFilters(); };
  WK.init = () => {
    // l'avviso parte dopo la schermata iniziale; poi ricontrolla ogni 5 minuti (un walk-in può iniziare o finire)
    let n = 0;
    const wait = setInterval(() => { n++; if (!IM.$('#splash') || n > 240) { clearInterval(wait); setTimeout(WK.check, 2200); } }, 500);
    setInterval(() => { IM.applyFilters(); WK.check(); }, 5 * 60 * 1000);
  };
})(window.IM);
