/* InkyRoad — tattoo convention
   Dati di prova, tendone che lampeggia sulla città nei giorni della fiera, pop-up in basso a destra,
   scheda della convention, giorni segnati in Agenda e gestione dalla Plancia dell'owner.
   TODO PRODUZIONE: le convention arriveranno dal database (tabella conventions), inserite e verificate dall'admin. */
'use strict';
(function (IM) {
  const S = IM.S, G = IM.geo;
  const CV = IM.conv = {};
  const D = () => S.data;
  const h = () => IM.h;

  /* ---------- dati di prova (nomi e luoghi di fantasia, date relative a oggi) ---------- */
  const SEED = [
    ['cv0', "Bussola d'Oro", 'Milano', 'Ex Scalo delle Merci', 'Via dello Scalo Vecchio 12', -30, -28, 160, 'Tre giorni di tatuaggi in un vecchio scalo ferroviario, con il premio Bussola d\'Oro al miglior lavoro di ogni giornata.'],
    ['cv1', "Arrembaggio d'Inchiostro", 'Genova', 'Magazzini del Porto Antico', 'Calata del Molo Vecchio 3', -1, 1, 140, 'Tre giorni di tatuaggi in riva al mare, tra vele d\'epoca, concerti swing e un contest di flash tradizionale.'],
    ['cv2', 'Marea Nera Fest', 'Venezia', 'Ex Cantiere della Giudecca', 'Fondamenta del Cantiere 12', 0, 2, 90, 'Blackwork, dark art e tatuaggi a mano libera dentro un vecchio cantiere navale sulla laguna.'],
    ['cv3', 'Fiera degli Aghi Erranti', 'Bologna', 'Padiglione delle Arti', 'Via della Fiera Vecchia 21', 5, 7, 180, 'La fiera più grande dell\'inverno: oltre 180 tatuatori, seminari per apprendisti e il premio Best of Show.'],
    ['cv4', 'Lava & Inchiostro', 'Napoli', 'Ex Lanificio del Borgo', 'Vico del Lanificio 9', 12, 14, 110, 'Colore, neotradizionale e pizza a mezzanotte. Ospiti da tutto il Mediterraneo.'],
    ['cv5', 'Raduno della Bussola', 'Torino', 'Officine del Tram', 'Corso delle Officine 40', 19, 21, 130, 'Tatuaggi, moto d\'epoca e barbieri: il raduno per chi ama il tradizionale americano.'],
    ['cv6', 'Inchiostro sul Molo', 'Bari', 'Molo dei Pescatori', 'Lungomare dei Pescatori 5', 26, 28, 70, 'Una convention piccola e calda sul lungomare, con un\'area tutta dedicata al fineline.'],
    ['cv7', 'Notte dei Flash', 'Firenze', 'Loggia delle Stampe', 'Via delle Stampe 14', 33, 34, 60, 'Due giorni solo di flash day: scegli il disegno dal muro, ti siedi e ti tatui. Niente prenotazioni.'],
    ['cv8', 'Ancore e Rose', 'Cagliari', 'Ex Mattatoio del Porto', 'Via del Mattatoio 2', 41, 43, 80, 'Tradizionale, nautico e tanto sole: la convention dei marinai, con gara di lettering.'],
    ['cv9', "Isola d'Inchiostro", 'Palermo', 'Cantieri del Mare', 'Via dei Cantieri 30', 50, 52, 100, 'Tre giorni tra mosaici, cannoli e tatuatori da tutta Europa. Area bambini e mostra di macchinette d\'epoca.'],
    ['cv10', "Gladiatori dell'Ago", 'Roma', 'Ex Mercato Generale', 'Via del Mercato Vecchio 7', 58, 60, 200, 'Duecento tatuatori, tre palchi e la sfida «Gladiatore dell\'Ago» con giuria internazionale.']
  ];
  const CONTESTS = ['Best of Day', 'Best of Show', 'Miglior tradizionale', 'Miglior blackwork', 'Miglior realistico', 'Miglior fineline', 'Miglior colore', 'Miglior giapponese', 'Miglior lettering'];

  IM.dataDefs = IM.dataDefs || {};
  IM.dataDefs.seedConventions = (d) => {
    const today = IM.today();
    d.conventions = SEED.map(([id, name, city, venue, address, a, b, n, desc]) => {
      const c = G.cityByName(city), r = IM.rng('conv|' + id);
      const regionStudios = d.studios.filter((s) => s.region === c.region && !s.suspended);
      const pool = d.artists.filter((x) => !x.guest && regionStudios.some((s) => s.id === x.studioId));
      const others = d.artists.filter((x) => !x.guest && !pool.includes(x));
      const pickN = (arr, k) => { const out = [], src = arr.slice(); while (out.length < k && src.length) out.push(src.splice(Math.floor(r() * src.length), 1)[0]); return out; };
      const artistIds = [...pickN(pool, 3), ...pickN(d.artists.filter((x) => x.guest), 1 + Math.floor(r() * 2)), ...pickN(others, 3)].map((x) => x.id);
      const contests = pickN(CONTESTS, 3);
      return { id, name, city, region: c.region, lat: c.lat, lon: c.lon, venue, address, start: IM.addDays(today, a), end: IM.addDays(today, b),
        hours: '12:00 – 23:00', price: `${12 + Math.floor(r() * 4) * 3} € al giorno`, artists: n, desc, contests, artistIds, demo: true, ownerId: id === 'cv3' ? 'u-org' : null };
    });
    IM.dataDefs.linkGuestConvs(d);
  };
  // Luna Ferri (guest demo) partecipa a due convention nei giorni liberi tra una tappa e l'altra:
  // Bologna (la sua città) e Bari. Così il suo diario di rotta mostra studi e convention insieme.
  IM.dataDefs.linkGuestConvs = (d) => {
    d.rtLinked = 1;
    const u = d.users && d.users['u-guest'], aid = u && u.artistId;
    if (!aid || !d.conventions) return;
    d.conventions.forEach((c) => { if (c.demo) c.artistIds = (c.artistIds || []).filter((x) => x !== aid); });
    ['cv3', 'cv6'].forEach((id) => { const c = d.conventions.find((x) => x.id === id && x.demo); if (c) c.artistIds.splice(3, 0, aid); });
  };

  /* ---------- stato di una convention rispetto a oggi ---------- */
  // sulla mappa e nelle agende vanno solo le convention approvate (quelle degli organizzatori aspettano il Capitano)
  const byStart = (x, y) => (x.start < y.start ? -1 : x.start > y.start ? 1 : 0);
  CV.ok = (c) => !c.status || c.status === 'approved';
  CV.all = () => (D().conventions || []).filter(CV.ok).sort(byStart);
  CV.allAny = () => (D().conventions || []).slice().sort(byStart);
  CV.pending = () => (D().conventions || []).filter((c) => c.status === 'pending');
  CV.get = (id) => (D().conventions || []).find((c) => c.id === id);
  CV.state = (c) => {
    const t = IM.today();
    if (c.end < t) return 'past';
    if (c.start <= t) return 'now';
    const n = IM.cal.diff(t, c.start);
    return n <= 14 ? 'soon' : 'later';
  };
  CV.daysTo = (c) => IM.cal.diff(IM.today(), c.start);
  CV.upcoming = () => CV.all().filter((c) => CV.state(c) !== 'past');
  CV.live = () => CV.all().filter((c) => CV.state(c) === 'now');
  CV.on = (iso) => CV.all().filter((c) => c.start <= iso && c.end >= iso);
  const when = (c) => { const n = CV.daysTo(c); return n === 1 ? 'domani' : `tra ${n} giorni`; };
  const dayN = (c) => IM.cal.diff(c.start, IM.today()) + 1, totN = (c) => IM.cal.diff(c.start, c.end) + 1;
  const tentSVG = (cls = '') => `<svg class="tent-ico ${cls}" viewBox="-24 -34 48 50" aria-hidden="true">${IM.art.tent()}</svg>`;
  CV.tentSVG = tentSVG;

  /* ---------- mappa ---------- */
  CV.refreshMap = () => {
    const list = CV.upcoming().filter((c) => CV.daysTo(c) <= 75).map((c) => {
      const st = CV.state(c);
      return { id: c.id, city: c.city, lat: c.lat, lon: c.lon, state: st, label: st === 'now' ? 'CONVENTION OGGI!' : st === 'soon' ? 'Convention ' + when(c) : IM.fmtRange(c.start, c.end) };
    });
    IM.map.setConventions(list, S.ui.cvSel || null);
  };

  /* ---------- pop-up in basso a destra ---------- */
  const leaf = (c) => { const d = new Date(c.start + 'T12:00:00'); return `<span class="cv-date"><b>${d.getDate()}</b><small>${IM.MESI[d.getMonth()]}</small></span>`; };
  const row = (c) => {
    const st = CV.state(c);
    return `<button class="cv-row ${st}" data-a="conv" data-id="${c.id}">${leaf(c)}<span class="cv-t"><b>${IM.esc(c.name)}</b><small>${IM.ico('pin')} ${IM.esc(c.city)} · ${IM.esc(IM.fmtRange(c.start, c.end))}</small></span>` +
      (st === 'now' ? '<span class="cv-live"><i></i>LIVE</span>' : `<span class="cv-in">${CV.daysTo(c) === 1 ? 'domani' : CV.daysTo(c) + ' g'}</span>`) + '</button>';
  };
  CV.renderWidget = () => {
    const el = IM.$('#conv'); if (!el) return;
    const up = CV.upcoming(), live = up.filter((c) => CV.state(c) === 'now');
    if (!up.length) { el.className = ''; el.innerHTML = ''; return; }
    if (S.ui.cvMin == null) S.ui.cvMin = IM.isMobile();
    const min = S.ui.cvMin;
    el.className = 'show' + (min ? ' min' : '') + (live.length ? ' live' : '');
    if (min) {
      el.innerHTML = `<button class="cv-fab" data-a="cvOpen" aria-label="Tattoo convention: ${live.length} in corso, ${up.length - live.length} in arrivo">${tentSVG()}<i class="cv-count">${up.length}</i></button>` +
        (live.length && !S.ui.cvHint ? `<button class="cv-hint" data-a="conv" data-id="${live[0].id}">🎪 Convention a <b>${IM.esc(live[0].city)}</b>!</button>` : '');
      if (live.length && !S.ui.cvHint) setTimeout(() => { S.ui.cvHint = true; const hEl = IM.$('#conv .cv-hint'); if (hEl) hEl.classList.add('bye'); }, 7000);
      return;
    }
    el.innerHTML = `<div class="cv-card" role="region" aria-label="Tattoo convention">
      <div class="cv-head">${tentSVG()}<span class="cv-ht"><b>Tattoo Convention</b><small>${live.length ? `<em>${live.length} in corso</em> · ` : ''}${up.length - live.length} in arrivo</small></span><button class="icon-btn sm" data-a="cvMin" aria-label="Riduci">${IM.ico('x')}</button></div>
      <div class="cv-list">${up.slice(0, 5).map(row).join('')}</div>
      <button class="cv-all" data-a="convAll">Tutte le convention e le città ${IM.ico('chevron')}</button></div>`;
  };
  IM.A.cvMin = () => { S.ui.cvMin = true; IM.sfx('click'); CV.renderWidget(); };
  IM.A.cvOpen = () => { S.ui.cvMin = false; S.ui.cvHint = true; IM.sfx('pop'); CV.renderWidget(); };
  IM.A.conv = (el) => CV.open(el.dataset.id);
  IM.A.convAll = () => { if (IM.isMobile()) S.ui.cvMin = true; CV.renderWidget(); IM.go('convs'); };
  CV.open = (id) => {
    const c = CV.get(id); if (!c) return;
    IM.sfx('pop');
    if (IM.isMobile()) { S.ui.cvMin = true; S.ui.cvHint = true; CV.renderWidget(); }
    const top = IM.top();
    if (top && top.v === 'conv') { IM.back(); }
    IM.go('conv', { id });
  };

  /* ---------- scheda della convention ---------- */
  IM.V.conv = {
    render({ id }) {
      const H = h(), c = CV.get(id);
      if (!c) return { title: 'Convention', icon: 'tent', html: H.empty('Convention non trovata.', 'tent') };
      const st = CV.state(c), going = (S.game.convs || []).includes(c.id);
      let html = CV.ok(c) ? '' : `<div class="note orange">${IM.ico('info')} <span>Questa convention è <b>${c.status === 'pending' ? 'in attesa di approvazione' : c.status === 'rejected' ? 'stata rifiutata' : 'da correggere'}</b>${c.note ? ': ' + IM.esc(c.note) : ''}. Sulla mappa compare solo dopo l'approvazione del Capitano.</span></div>`;
      html += `<div class="cv-poster ${st}">${IM.art.convPoster(c)}${st === 'now' ? '<span class="cv-badge"><i></i>IN CORSO ORA</span>' : ''}</div>`;
      html += `<h2 class="pirate cv-title">${IM.esc(c.name)}</h2><p class="cv-where">${IM.ico('pin')} ${IM.esc(c.venue)} · ${IM.esc(c.address)}, ${IM.esc(c.city)}</p>`;
      if (st === 'now') html += `<div class="next-appt cv-now"><span class="na-cd"><b>${dayN(c)}</b><small>di ${totN(c)}</small></span><div class="na-t"><small>Oggi c'è la convention!</small><b>Giorno ${dayN(c)} di ${totN(c)}</b><small>Aperta ${IM.esc(c.hours)} · fino al ${IM.esc(IM.cal.long(c.end))}</small></div></div>`;
      else if (st !== 'past') html += `<div class="next-appt in_attesa"><span class="na-cd"><b>${CV.daysTo(c)}</b><small>${CV.daysTo(c) === 1 ? 'giorno' : 'giorni'}</small></span><div class="na-t"><small>Manca poco</small><b>Apre ${when(c)}</b><small>${IM.esc(IM.cal.long(c.start))} – ${IM.esc(IM.cal.long(c.end))}</small></div></div>`;
      else html += `<div class="note grey">${IM.ico('clock')} <span>Questa convention si è già svolta (${IM.esc(IM.fmtRange(c.start, c.end))}).</span></div>`;
      html += `<div class="cv-facts"><div>${IM.ico('calendar')}<span><small>Date</small><b>${IM.esc(IM.fmtRange(c.start, c.end))}</b></span></div><div>${IM.ico('clock')}<span><small>Orari</small><b>${IM.esc(c.hours)}</b></span></div><div>${IM.ico('ticket')}<span><small>Ingresso</small><b>${IM.esc(c.price)}</b></span></div><div>${IM.ico('user')}<span><small>Tatuatori</small><b>${Math.max(c.artists || 0, IM.lineup.tats(c).length)}${IM.lineup.tats(c).length >= (c.artists || 0) ? '' : '+'}</b></span></div></div>`;
      html += `<p class="cv-desc">${IM.esc(c.desc)}</p>`;
      html += IM.social.row(c);
      if (IM.social.mail(c)) html += `<div class="kv"><span>${IM.ico('mail')} Email</span><b><a href="mailto:${IM.esc(IM.social.mail(c))}">${IM.esc(IM.social.mail(c))}</a></b></div>`;
      if (c.contests && c.contests.length) html += `<div class="tags cv-contests">${c.contests.map((t) => H.pill('🏆 ' + IM.esc(t), 'orange')).join('')}</div>`;
      const me = IM.myArtist(), joined = me && (c.artistIds || []).includes(me.id);
      if (st !== 'past' && me) html += `<div class="row-btns"><button class="btn ${joined ? 'green' : 'primary'}" data-a="cvJoin" data-id="${c.id}">${IM.ico(joined ? 'check' : 'flag')} ${joined ? 'Ci sei come artista!' : 'Partecipo come artista'}</button><button class="btn" data-a="cvIcs" data-id="${c.id}">${IM.ico('calendar')} Aggiungi al calendario</button></div>`
        + (joined && me.guest ? `<div class="note">${IM.ico('calendar')} <span>È nel tuo <b>diario di rotta</b>, in alto a sinistra, insieme alle tappe negli studi.</span></div>` : '');
      else if (st !== 'past' && IM.role() === 'shop') html += IM.lineup.shopJoinHTML(c) + `<button class="btn block" data-a="cvIcs" data-id="${c.id}">${IM.ico('calendar')} Aggiungi al calendario</button>`;
      else if (st !== 'past') html += `<div class="row-btns"><button class="btn ${going ? 'green' : 'primary'}" data-a="cvGoing" data-id="${c.id}">${IM.ico(going ? 'check' : 'flag')} ${going ? 'Ci vai!' : 'Ci vado!'}</button><button class="btn" data-a="cvIcs" data-id="${c.id}">${IM.ico('calendar')} Aggiungi al calendario</button></div>`;
      html += IM.lineup.section(c);
      const lineupIds = new Set(IM.lineup.list(c).map((a) => a.artistId).filter(Boolean));
      const arts = (c.artistIds || []).map((x) => IM.artist(x)).filter((a) => a && !lineupIds.has(a.id));
      if (arts.length) html += H.sec('Chi c\'è da InkyRoad', `<small class="muted">${arts.length} artisti</small>`) + `<div class="grid3">${arts.map(H.artistCard).join('')}</div>`;
      const city = IM.visibleStudios().filter((s) => s.city === c.city);
      html += H.sec(`Studi a ${IM.esc(c.city)}`, city.length ? `<button class="link" data-a="cvNearby" data-id="${c.id}">Sulla mappa</button>` : '');
      html += city.length ? city.slice(0, 4).map(H.studioCard).join('') : H.empty(`Ancora nessuno studio a ${IM.esc(c.city)} su InkyRoad.`, 'door');
      html += `<p class="muted small">Le convention sono inserite e verificate dall'owner di InkyRoad. Orari e prezzi possono cambiare: controlla sempre il sito ufficiale della fiera.</p>`;
      return { title: 'Convention', icon: 'tent', html };
    },
    enter({ id }) {
      const c = CV.get(id); if (!c) return;
      S.ui.cvSel = id; CV.refreshMap();
      IM.pop.hideNearby(); IM.pop.hidePeek(); IM.map.select(null);
      IM.map.sailTo({ lat: c.lat, lon: c.lon }, Math.max(IM.map.rel(), 3.2));
    },
    leave() { S.ui.cvSel = null; CV.refreshMap(); }
  };

  /* ---------- tutte le convention e le città ---------- */
  IM.V.convs = {
    render() {
      const H = h(), all = CV.all(), groups = [['now', 'In corso adesso'], ['soon', 'Nelle prossime due settimane'], ['later', 'Più avanti'], ['past', 'Passate']];
      let html = `<div class="intro-card">${tentSVG('big')}<div><b>Tattoo Convention</b><span>Le fiere del tatuaggio in Italia, città per città. Nei giorni della convention la città lampeggia sulla mappa.</span></div></div>`;
      const cities = [...new Set(CV.upcoming().map((c) => c.city))];
      if (cities.length) html += `<div class="tags cv-cities">${cities.map((ct) => { const c = CV.upcoming().find((x) => x.city === ct); return `<button class="tag ${CV.state(c) === 'now' ? 'cv-on' : ''}" data-a="conv" data-id="${c.id}">${CV.state(c) === 'now' ? '🎪 ' : ''}${IM.esc(ct)}</button>`; }).join('')}</div>`;
      groups.forEach(([k, label]) => {
        const list = all.filter((c) => CV.state(c) === k);
        if (!list.length) return;
        if (k === 'past') list.reverse();
        html += H.sec(label, `<small class="muted">${list.length}</small>`);
        html += list.map((c) => `<button class="card cv-item ${k}" data-a="conv" data-id="${c.id}"><span class="cv-thumb">${IM.art.convPoster(c)}</span><span class="cv-it"><b>${IM.esc(c.name)}</b><small>${IM.ico('pin')} ${IM.esc(c.city)} · ${IM.esc(IM.fmtRange(c.start, c.end))}</small>${k === 'now' ? '<span class="cv-live"><i></i>LIVE</span>' : k === 'past' ? H.pill('Passata', 'grey') : H.pill(when(c), k === 'soon' ? 'orange' : 'blue')}</span></button>`).join('');
      });
      return { title: 'Convention', icon: 'tent', html };
    },
    enter() { IM.pop.hideNearby(); IM.pop.hidePeek(); }
  };

  /* ---------- azioni ---------- */
  IM.A.cvGoing = (el, ev) => {
    const c = CV.get(el.dataset.id); if (!c) return;
    S.game.convs = S.game.convs || [];
    const i = S.game.convs.indexOf(c.id);
    if (i >= 0) { S.game.convs.splice(i, 1); IM.sfx('click'); IM.toast(`Tolta «${IM.esc(c.name)}» dalla tua agenda.`, 'info'); }
    else {
      S.game.convs.push(c.id);
      S.game.convSeen = S.game.convSeen || [];
      if (!S.game.convSeen.includes(c.id)) { S.game.convSeen.push(c.id); IM.earn(10, ev); }
      const rc = el.getBoundingClientRect(); IM.confetti({ n: 60, x: rc.left + rc.width / 2, y: rc.top });
      IM.toast(`Segnata! Trovi «${IM.esc(c.name)}» nella tua Agenda. 🎪`, 'tent');
    }
    IM.save(); IM.refresh();
  };
  // il guest si segna tra gli artisti della convention: finisce nel suo diario di rotta
  IM.A.cvJoin = (el, ev) => {
    const c = CV.get(el.dataset.id), a = IM.myArtist(); if (!c || !a) return;
    c.artistIds = c.artistIds || [];
    S.game.convs = S.game.convs || [];
    const i = c.artistIds.indexOf(a.id);
    if (i >= 0) {
      c.artistIds.splice(i, 1); S.game.convs = S.game.convs.filter((x) => x !== c.id);
      IM.sfx('click'); IM.toast(`Non partecipi più a «${IM.esc(c.name)}».`, 'info');
    } else {
      c.artistIds.unshift(a.id);
      if (!S.game.convs.includes(c.id)) S.game.convs.push(c.id);
      S.game.convSeen = S.game.convSeen || [];
      if (!S.game.convSeen.includes(c.id)) { S.game.convSeen.push(c.id); IM.earn(10, ev); }
      const rc = el.getBoundingClientRect(); IM.confetti({ n: 60, x: rc.left + rc.width / 2, y: rc.top });
      const clash = (a.tour || []).find((st) => st.start <= c.end && c.start <= st.end);
      IM.toast(clash ? `🎪 Nel diario di rotta! ⚠️ Si sovrappone alla tappa di <b>${IM.esc(clash.city)}</b> (${IM.esc(IM.fmtRange(clash.start, clash.end))}).`
        : a.guest ? `🎪 Segnata nel tuo <b>diario di rotta</b>, in alto a sinistra!` : `🎪 Sei tra i tatuatori di «${IM.esc(c.name)}»!`, 'tent');
      if (IM.rotta && a.guest) { const r = IM.rotta.state(); r.sel = c.start; r.ym = c.start.slice(0, 7); }
    }
    if (IM.cloud && IM.cloud.on) IM.cloud.convJoin(c.id, i < 0); // online: la presenza la registra il database
    IM.save(); IM.refresh();
  };

  IM.A.cvIcs = (el) => {
    const c = CV.get(el.dataset.id); if (!c) return;
    const esc = (t) => String(t).replace(/[\\,;]/g, (x) => '\\' + x).replace(/\n/g, '\\n');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//InkyRoad//Convention//IT', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + c.id + '@inkmap', 'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + c.start.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + IM.addDays(c.end, 1).replace(/-/g, ''),
      'SUMMARY:' + esc(`${c.name} (tattoo convention)`), 'LOCATION:' + esc(`${c.venue}, ${c.address}, ${c.city}`),
      'DESCRIPTION:' + esc(`${c.desc} Orari ${c.hours}. Ingresso ${c.price}. Trovata con InkyRoad.`),
      'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(`Domani apre ${c.name}!`), 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = c.name.replace(/[^\w]+/g, '-').toLowerCase() + '.ics';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    IM.toast('Evento scaricato: aprilo per aggiungerlo al calendario del telefono.', 'calendar');
  };
  IM.A.cvNearby = (el) => {
    const c = CV.get(el.dataset.id); if (!c) return;
    S.ui.nbOff = false;
    IM.map.sailTo({ lat: c.lat, lon: c.lon }, Math.max(IM.map.rel(), 4));
    if (IM.isMobile()) IM.setSheet('peek');
    setTimeout(() => IM.pop.nearby({ mode: 'here' }), 900);
  };
  // anteprima sulla mappa quando passi su una riga del pop-up
  let lastPing = null;
  const bindHover = () => {
    const el = IM.$('#conv'); if (!el) return;
    el.addEventListener('pointerover', (e) => {
      const r = e.target.closest('.cv-row'); if (!r || r.dataset.id === lastPing || e.pointerType !== 'mouse') return;
      lastPing = r.dataset.id; const c = CV.get(r.dataset.id); if (c) IM.map.ping(c.lat, c.lon);
    });
    el.addEventListener('pointerleave', () => { lastPing = null; });
  };

  /* ---------- agenda: giorni con convention ---------- */
  CV.agendaRow = (c) => {
    const st = CV.state(c), going = (S.game.convs || []).includes(c.id);
    return `<button class="card row-card cv-arow ${st}" data-a="conv" data-id="${c.id}">${tentSVG()}<span><b>${IM.esc(c.name)}${going ? ' ✅' : ''}</b><small>${IM.ico('pin')} ${IM.esc(c.city)} · ${IM.esc(IM.fmtRange(c.start, c.end))}</small></span>${st === 'now' ? '<span class="cv-live"><i></i>LIVE</span>' : IM.ico('chevron')}</button>`;
  };

  /* ---------- Plancia: gestione delle convention ---------- */
  CV.adminTab = () => {
    const H = h(), rank = { now: 0, soon: 1, later: 2, past: 3 }, all = CV.all().sort((x, y) => rank[CV.state(x)] - rank[CV.state(y)]);
    const waiting = CV.allAny().filter((c) => !CV.ok(c));
    const owner = (c) => (c.ownerId && IM.pro ? IM.pro.ownerName(c.ownerId) : '');
    let html = `<p class="muted small">Le convention compaiono sulla mappa fino a 75 giorni prima. Nei giorni della fiera la città lampeggia e la convention finisce in cima al pop-up in basso a destra. Quelle create dagli organizzatori aspettano la tua approvazione.</p>`;
    if (waiting.length) {
      html += `<div class="sec-head"><h3>Da approvare</h3><small class="muted">${waiting.length}</small></div>`;
      html += waiting.map((c) => { const [l, k] = IM.pro.convStatus(c); return `<div class="card cv-wait ${c.status}"><div class="row-card plain">${tentSVG()}<span><b>${IM.esc(c.name)}</b><small>${IM.esc(c.city)} · ${IM.esc(IM.fmtRange(c.start, c.end))} · ${IM.esc(c.venue)}${owner(c) ? ' · di ' + IM.esc(owner(c)) : ''}</small></span>${H.pill(l, k)}</div>
        <div class="row-btns wrap"><button class="btn primary" data-a="cvApprove" data-id="${c.id}">${IM.ico('check')} Approva</button><button class="btn" data-a="cvRejectAsk" data-id="${c.id}">${IM.ico('edit')} Correzioni o rifiuto</button><button class="btn ghost" data-a="conv" data-id="${c.id}">${IM.ico('eye')} Vedi</button></div></div>`; }).join('');
      html += `<div class="sec-head"><h3>Sulla mappa</h3></div>`;
    }
    html += `<button class="btn primary" data-a="cvNew">${IM.ico('plus')} Nuova convention</button>`;
    html += all.map((c) => { const st = CV.state(c); return `<div class="card row-card plain cv-adm ${st}">${tentSVG()}<span><b>${IM.esc(c.name)}</b><small>${IM.esc(c.city)} · ${IM.esc(IM.fmtRange(c.start, c.end))} · ${IM.esc(c.venue)}${owner(c) ? ' · di ' + IM.esc(owner(c)) : ''}</small></span>${st === 'now' ? H.pill('In corso', 'red') : st === 'past' ? H.pill('Passata', 'grey') : H.pill(when(c), 'blue')}<div class="mini-acts"><button class="icon-btn" data-a="conv" data-id="${c.id}" aria-label="Vedi">${IM.ico('eye')}</button><button class="icon-btn" data-a="cvEdit" data-id="${c.id}" aria-label="Modifica">${IM.ico('edit')}</button><button class="icon-btn" data-a="cvDel" data-id="${c.id}" aria-label="Elimina">${IM.ico('trash')}</button></div></div>`; }).join('');
    return html;
  };
  const cvLog = (text) => (D().log = D().log || []).push({ id: IM.uid('l'), t: Date.now(), by: IM.role() === 'organizer' ? ((IM.me() || {}).name || 'Organizzatore') + ' (organizzatore)' : IM.byWho(), text });
  IM.A.cvApprove = (el) => {
    const c = CV.get(el.dataset.id); if (!c) return;
    c.status = 'approved'; c.note = '';
    IM.notify(c.ownerId, `🎪 «${c.name}» è approvata: è sulla mappa e nei giorni della fiera ${c.city} lampeggia!`);
    cvLog(`Convention approvata: ${c.name} (${c.city})`);
    IM.save(); IM.sfx('level'); IM.toast(`«${IM.esc(c.name)}» è sulla mappa!`, 'tent', 'gold'); CV.refresh(); IM.refresh(); IM.renderNav();
  };
  IM.A.cvRejectAsk = (el) => {
    const c = CV.get(el.dataset.id); if (!c) return;
    IM.modal(`<h3>«${IM.esc(c.name)}»</h3><p class="muted">Scrivi all'organizzatore cosa correggere. Può modificarla e rimandartela.</p>
      <form data-form="cvReject" class="form"><input type="hidden" name="id" value="${c.id}"><label class="fld"><span>Nota per l'organizzatore</span><input name="note" maxlength="120" placeholder="Es. manca l'indirizzo del padiglione"></label>
      <div class="row-btns"><button class="btn" type="submit" name="st" value="changes">${IM.ico('edit')} Chiedi correzioni</button><button class="btn primary danger" type="submit" name="st" value="rejected" data-st="rejected">${IM.ico('x')} Rifiuta</button></div></form>`, { cls: 'narrow' });
  };
  IM.F.cvReject = (f, ev) => {
    const c = CV.get(f.id.value); if (!c) return;
    const st = ev && ev.submitter && ev.submitter.value === 'rejected' ? 'rejected' : 'changes';
    c.status = st; c.note = f.note.value.trim();
    IM.notify(c.ownerId, st === 'rejected' ? `«${c.name}» non è stata approvata${c.note ? ': ' + c.note : ''}` : `✏️ Il Capitano chiede una correzione per «${c.name}»${c.note ? ': ' + c.note : ''}`);
    cvLog(`Convention ${st === 'rejected' ? 'rifiutata' : 'da correggere'}: ${c.name}`);
    IM.save(); IM.closeModal(); IM.toast('Fatto: l\'organizzatore riceve un avviso.', 'check'); IM.refresh(); IM.renderNav();
  };
  const formHTML = (c) => {
    const v = (k) => IM.esc(c ? c[k] : '');
    const cities = G.CITIES.slice().sort((a, b) => a.name.localeCompare(b.name));
    return `<h3>${IM.ico('tent')} ${c ? 'Modifica convention' : 'Nuova convention'}</h3>
      <form data-form="cvSave" class="form"><input type="hidden" name="id" value="${v('id')}">
        <label class="fld"><span>Nome della convention</span><input name="name" required maxlength="40" value="${v('name')}" placeholder="Es. Fiera degli Aghi Erranti"></label>
        <div class="two"><label class="fld"><span>Città</span><select name="city">${cities.map((ct) => `<option ${c && c.city === ct.name ? 'selected' : ''}>${IM.esc(ct.name)}</option>`).join('')}</select></label>
        <label class="fld"><span>Luogo</span><input name="venue" required maxlength="50" value="${v('venue')}" placeholder="Es. Padiglione delle Arti"></label></div>
        <label class="fld"><span>Indirizzo</span><input name="address" maxlength="60" value="${v('address')}" placeholder="Via e civico"></label>
        <div class="two"><label class="fld"><span>Dal</span><input type="date" name="start" required value="${v('start')}"></label><label class="fld"><span>Al</span><input type="date" name="end" required value="${v('end')}"></label></div>
        <div class="two"><label class="fld"><span>Orari</span><input name="hours" maxlength="20" value="${c ? v('hours') : '12:00 – 23:00'}"></label><label class="fld"><span>Ingresso</span><input name="price" maxlength="30" value="${c ? v('price') : '15 € al giorno'}"></label></div>
        <div class="two"><label class="fld"><span>Tatuatori presenti</span><input type="number" name="artists" min="1" max="999" value="${c ? c.artists : 80}"></label><label class="fld"><span>Concorsi (separati da virgola)</span><input name="contests" maxlength="90" value="${c ? IM.esc((c.contests || []).join(', ')) : 'Best of Day, Best of Show'}"></label></div>
        <label class="fld"><span>Descrizione</span><textarea name="desc" rows="3" maxlength="300">${v('desc')}</textarea></label>
        ${IM.social.fields(c).replace('I tuoi social', 'Social della convention').replace('il tuo profilo', 'il profilo della fiera')}
        ${IM.social.mailFields(c)}
        <div class="row-btns"><button type="button" class="btn" data-a="closeModal">Annulla</button><button class="btn primary" type="submit">${IM.ico('check')} Salva</button></div>
      </form>`;
  };
  IM.A.cvNew = () => IM.modal(formHTML(null));
  IM.A.cvEdit = (el) => IM.modal(formHTML(CV.get(el.dataset.id)));
  IM.F.cvSave = (f) => {
    const start = f.start.value, end = f.end.value;
    if (end < start) { IM.sfx('error'); IM.toast('La data di fine viene prima di quella di inizio.', 'info'); return; }
    const city = G.cityByName(f.city.value); if (!city) return;
    const so = IM.social.read(f); if (!so) return;
    const ml = IM.social.readMail(f); if (!ml) return;
    const d = D(); d.conventions = d.conventions || [];
    let c = f.id.value ? CV.get(f.id.value) : null;
    const org = IM.role() === 'organizer';
    if (!c) { c = { id: IM.uid('cv'), artistIds: [], custom: true, status: org ? 'pending' : 'approved', ownerId: org ? IM.userId() : null }; d.conventions.push(c); }
    else if (org && (c.status === 'changes' || c.status === 'rejected')) { c.status = 'pending'; c.note = ''; }
    Object.assign(c, { name: f.name.value.trim(), city: city.name, region: city.region, lat: city.lat, lon: city.lon, venue: f.venue.value.trim(), address: f.address.value.trim(),
      start, end, hours: f.hours.value.trim() || '12:00 – 23:00', price: f.price.value.trim() || '—', artists: Math.max(1, +f.artists.value || 1),
      contests: f.contests.value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 6), desc: f.desc.value.trim(), custom: true });
    IM.social.apply(c, so, ml);
    cvLog(`Convention salvata: ${c.name} (${c.city}, ${IM.fmtRange(c.start, c.end)})${c.status === 'pending' ? ' · in attesa' : ''}`);
    IM.save(); IM.closeModal(); IM.sfx('coin');
    if (c.status === 'pending') { IM.confetti({ n: 60 }); IM.toast(`«${IM.esc(c.name)}» è stata inviata al Capitano: appena la approva è sulla mappa.`, 'tent', 'gold'); }
    else IM.toast(`«${IM.esc(c.name)}» è sulla mappa.`, 'tent');
    CV.refresh(); IM.refresh();
  };
  IM.A.cvDel = (el) => {
    const c = CV.get(el.dataset.id); if (!c) return;
    IM.modal(`<h3>Eliminare «${IM.esc(c.name)}»?</h3><p class="muted">Sparisce dalla mappa, dal pop-up e dalle agende. Non si può annullare.</p><div class="row-btns"><button class="btn" data-a="closeModal">Annulla</button><button class="btn primary danger" data-a="cvDelGo" data-id="${c.id}">${IM.ico('trash')} Elimina</button></div>`, { cls: 'narrow' });
  };
  IM.A.cvDelGo = (el) => {
    const d = D(), c = CV.get(el.dataset.id); if (!c) return;
    d.conventions = d.conventions.filter((x) => x.id !== c.id);
    cvLog(`Convention eliminata: ${c.name}`);
    IM.save(); IM.closeModal(); IM.toast('Convention eliminata.', 'trash'); CV.refresh(); IM.refresh();
  };

  /* ---------- avvio ---------- */
  CV.refresh = () => { CV.refreshMap(); CV.renderWidget(); };
  CV.init = () => {
    bindHover();
    CV.refresh();
    let wasMobile = IM.isMobile();
    addEventListener('resize', () => { const m = IM.isMobile(); if (m !== wasMobile) { wasMobile = m; S.ui.cvMin = m; CV.renderWidget(); } });
  };
})(window.IM);
