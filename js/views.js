/* InkyRoad — viste pubbliche: esplora, regione, studio, artista, guest, rotta, bottino, diario
   + modali di gioco (forziere, bottiglie, tesoro, promozioni) e accesso */
'use strict';
(function (IM) {
  const S = IM.S, G = IM.geo;
  const h = IM.h = {};
  const DAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

  /* ---------- pezzi riutilizzabili ---------- */
  h.tags = (tags, max = 99) => `<div class="tags">${tags.slice(0, max).map((t) => `<button class="tag ${S.ui.filters.tags.includes(t) ? 'on' : ''}" data-a="tag" data-t="${IM.esc(t)}">${IM.esc(t)}</button>`).join('')}</div>`;
  // x: una persona ({ seed, pic }) oppure solo il seme dell'avatar disegnato
  h.av = (x, cls = '') => { const o = x && typeof x === 'object' ? x : { seed: x }, p = IM.picUrl(o.pic); return `<span class="av ${cls}">${p ? `<img class="av-img av-pic" src="${IM.esc(p)}" alt="" loading="lazy" decoding="async">` : IM.art.avatarImg(o.seed)}</span>`; };
  h.pill = (txt, kind = '') => `<span class="pill ${kind}">${txt}</span>`;
  h.empty = (txt, ico = 'compass', extra = '') => `<div class="empty">${ico ? IM.ico(ico, 'big') : ''}<p>${txt}</p>${extra}</div>`;
  h.chatPill = (s) => (s.chatEnabled ? h.pill(IM.ico('chat') + ' Chat attiva', 'green') : h.pill(IM.ico('chat') + ' Chat off', 'grey'));
  h.sec = (title, extra = '') => `<div class="sec-head"><h3>${title}</h3>${extra}</div>`;
  h.studioCard = (s) => {
    const d = IM.dist(s);
    return `<button class="card studio-card" data-a="studio" data-id="${s.id}">
      <span class="sc-cover">${IM.art.cover(s)}</span>
      <span class="sc-body"><b class="sc-name">${IM.esc(s.name)}</b>
        <span class="sc-meta">${IM.ico('pin')} ${IM.esc(IM.paesi.of(s))}${d != null ? ` · <b>${IM.fmtKm(d)}</b>` : ''}</span>
        <span class="sc-tags">${s.tags.filter((t) => !t.includes('_')).slice(0, 3).map((t) => `<i>${IM.esc(t)}</i>`).join('')}</span>
        <span class="sc-foot">${h.chatPill(s)}${IM.isOpen(s) ? h.pill('Aperto', 'orange') : ''}${IM.pc && IM.pc.has(s.id) ? IM.pc.pill() : ''}<span class="likes">${IM.ico('heart')} ${IM.fmtNum(s.likes)}</span></span>
      </span>${s.isNew ? '<span class="ribbon sm">Nuovo</span>' : ''}</button>`;
  };
  h.workTile = (w) => (w.sketch && IM.idee) ? IM.idee.tile(w) : `<button class="tile" data-a="work" data-id="${w.id}" style="--bg:${w.img ? '#d8c7a6' : IM.art.tattooBg(w)}">${IM.art.tattoo(w)}${S.game.likes.includes(w.id) ? `<i class="liked">${IM.ico('heart')}</i>` : ''}${w.coins ? `<i class="coins-b">${IM.art.coin()}${IM.fmtNum(w.coins)}</i>` : ''}</button>`;
  h.artistCard = (a) => `<button class="artist-card${a.kind === 'piercer' ? ' pc' : ''}" data-a="artist" data-id="${a.id}">${a.kind === 'piercer' ? '<span class="pc-badge">💎 Piercer</span>' : ''}${h.av(a, 'lg')}<b>${IM.esc(a.name)}</b>${a.alias ? `<small>«${IM.esc(a.alias)}»</small>` : '<small>&nbsp;</small>'}<span class="mini-tags">${a.tags.slice(0, 2).map((t) => `<i>${IM.esc(t)}</i>`).join('')}</span></button>`;
  h.route = (a) => (a.tour || []).slice().sort((x, y) => (x.start < y.start ? -1 : 1)).map((s) => IM.esc(s.city)).join(' → ');
  h.guestCard = (a) => {
    const nx = IM.nextStop(a);
    return `<div class="card guest-card">
      <button class="gc-main" data-a="artist" data-id="${a.id}">${h.av(a, 'lg')}<span><b>${IM.esc(a.name)}${a.alias ? ` <em>«${IM.esc(a.alias)}»</em>` : ''}</b>
      <small>${a.self ? '⛵ Guest' : IM.ico('shield', 'tiny') + ' Verificato'}${a.from ? ' · da ' + IM.esc(a.from) : ''}</small>
      <span class="sc-tags">${a.tags.map((t) => `<i>${IM.esc(t)}</i>`).join('')}</span></span></button>
      ${(a.tour || []).length ? `<div class="gc-route">${IM.ico('route')} <span>${h.route(a)}</span></div>` : `<div class="gallery">${IM.worksOfArtist(a.id).slice(0, 3).map(h.workTile).join('')}</div>`}
      ${nx ? `<div class="gc-next">${IM.stopStatus(nx) === 'now' ? h.pill('Ora a ' + IM.esc(nx.city), 'orange') : h.pill('Prossima: ' + IM.esc(nx.city), 'blue')} <small>${IM.fmtRange(nx.start, nx.end)}</small></div>` : ''}
      <div class="row-btns gc-btns">${(a.tour || []).length ? `<button class="btn primary" data-a="tour" data-id="${a.id}">${IM.ico('ship')} Segui la rotta</button>` : `<button class="btn primary" data-a="artist" data-id="${a.id}">${IM.ico('eye')} Vedi i lavori</button>`}${IM.cal.futureStops(a).some((st) => st.studioId) ? `<button class="btn" data-a="book" data-aid="${a.id}">${IM.ico('calendar')} Prenota</button>` : ''}</div>
    </div>`;
  };
  /* ---------- liste lunghe a pezzi ----------
     Ogni card di studio ha una copertina disegnata (circa 60 forme): costruirle tutte a ogni aggiornamento del
     pannello rallentava i tocchi. Si mostrano le prime 12 e le altre arrivano mentre si scorre. La lista
     ricorda quante card mostrava, così un aggiornamento non la accorcia sotto il dito; riparte da 12
     quando cambiano i filtri o la posizione. */
  const CHUNK = 12, lists = {};
  let lazyIO = null;
  h.lazyList = (key, items, card, cls = 'list') => {
    const sig = JSON.stringify(S.ui.filters) + (S.loc ? '|' + S.loc.lat + ',' + S.loc.lon : '');
    let L = lists[key];
    if (!L || L.sig !== sig) L = lists[key] = { n: CHUNK, sig };
    L.items = items; L.card = card;
    const n = Math.min(items.length, Math.max(CHUNK, L.n));
    return `<div class="${cls}">${items.slice(0, n).map(card).join('')}</div>` + (n < items.length ? `<div class="lazy-more" data-lazy="${IM.esc(key)}" aria-hidden="true"></div>` : '');
  };
  const lazyGrow = (s, max = CHUNK) => {
    const L = lists[s.dataset.lazy], list = s.previousElementSibling;
    if (!L || !list) { s.remove(); return; }
    const have = list.children.length, next = L.items.slice(have, have + max);
    list.insertAdjacentHTML('beforeend', next.map(L.card).join(''));
    L.n = have + next.length;
    if (L.n >= L.items.length) { if (lazyIO) lazyIO.unobserve(s); s.remove(); }
    else if (lazyIO) { lazyIO.unobserve(s); lazyIO.observe(s); } // ricontrolla: se è ancora in vista ne aggiunge altre
  };
  // chiamata da IM.renderPanel dopo ogni ridisegno del pannello
  h.lazyWatch = () => {
    if (lazyIO) { lazyIO.disconnect(); lazyIO = null; }
    const body = IM.$('#panel-body'), s = body && body.querySelector('.lazy-more');
    if (!s) return;
    if (!('IntersectionObserver' in window)) { lazyGrow(s, Infinity); return; }
    lazyIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) lazyGrow(e.target); }), { root: body, rootMargin: '0px 0px 900px 0px' });
    lazyIO.observe(s);
  };
  h.regionStamp = (rg, visited, n) => `<button class="reg-chip ${visited ? 'stamped' : ''}" data-a="region" data-id="${rg.id}"><span class="stamp" style="--h:${IM.hash(rg.id) % 360}">${IM.esc(rg.name.split(/[ '-]/)[0].slice(0, 2).toUpperCase())}</span><b>${IM.esc(rg.name)}</b><small>${n} ${n === 1 ? 'studio' : 'studi'}</small></button>`;

  // chi può registrare uno studio: un tatuatore che non ce l'ha, oppure il Capitano. I clienti no: non gli serve.
  // Chi naviga senza account trova «Sei un tatuatore?» nella pagina «Accedi»
  h.canRegStudio = () => {
    const r = IM.role();
    if (r === 'admin') return !(IM.cloud && IM.cloud.on && IM.cloud.isMod());
    return r === 'guest' || r === 'resident' || (r === 'client' && !!S.session.pro);
  };

  /* ---------- ESPLORA ----------
     Prima le cose da guardare (studi vicini, lavori nuovi), più in basso «Per te» e il grado. */
  IM.V.explore = {
    render() {
      const list = IM.sorted(IM.filtered()); const f = S.ui.filters; const g = S.game; const rk = IM.rankOf(g.xp); const d = IM.daily();
      const me = IM.me(); const name = me ? me.name.split(' ')[0] : 'marinaio';
      const active = f.tags.length || f.chat || (f.near && S.loc) || f.q;
      const hero = () => `<div class="hero">
        <div class="hero-top"><div><small>Ahoy, ${IM.esc(name)}!</small><b>${rk.emo} ${rk.n}</b></div>
        <button class="coin-big" data-a="nav" data-v="log">${IM.art.coinSpin()}<span>${g.coins}</span></button></div>
        <div class="bar"><i style="width:${Math.round(rk.pct * 100)}%"></i></div>
        <small class="muted">${rk.next ? `Ancora <b>${rk.next - g.xp}</b> dobloni per diventare <b>${rk.nextN}</b>` : 'Sei una leggenda dei sette mari!'}</small>
        ${d.chest ? `<button class="btn gold block wobble" data-a="chest">${IM.ico('chest')} Apri il forziere del giorno!</button>` : ''}
      </div>`;
      let html = '';
      if (!S.loc) html += `<button class="btn outline block" data-a="locate">${IM.ico('locate')} Trova gli studi vicino a te</button>`;
      if (!active && IM.vt) html += IM.vt.latest();
      if (!active && IM.ct) html += IM.ct.banner();
      html += h.sec(`${list.length} ${list.length === 1 ? 'studio' : 'studi'} ${active ? 'trovati' : 'sulla mappa'}`, active ? '<button class="link" data-a="clearFilters">Azzera filtri</button>' : '');
      if (active) html += `<div class="active-f">${f.q ? h.pill('«' + IM.esc(f.q) + '»') : ''}${f.tags.map((t) => h.pill(IM.esc(t), 'orange')).join('')}${f.chat ? h.pill('Chat attiva', 'green') : ''}${f.near && S.loc ? h.pill('Vicino a ' + IM.esc(S.loc.label), 'blue') : ''}</div>`;
      if (f.near && S.loc) html += `<div class="seg">${[15, 30, 60, 120, 9999].map((r) => `<button class="${f.radius === r ? 'on' : ''}" data-a="radius" data-r="${r}">${r === 9999 ? 'Italia' : r + ' km'}</button>`).join('')}</div><button class="link small" data-a="chooseLoc">${IM.ico('pin', 'tiny')} Cambia posizione (${IM.esc(S.loc.label)})</button>`;
      if (!active) {
        const counts = {}; IM.visibleStudios().forEach((s) => { counts[s.region] = (counts[s.region] || 0) + 1; });
        html += h.sec('Esplora per regione', `<small class="muted">${g.regions.length}/20 timbri</small>`);
        html += `<div class="hscroll">${G.REGIONS.map((rg) => h.regionStamp(rg, g.regions.includes(rg.id), counts[rg.id] || 0)).join('')}</div>`;
        const gs = IM.guests().map((a) => ({ a, nx: IM.nextStop(a) })).filter((x) => x.nx).sort((x, y) => (x.nx.start < y.nx.start ? -1 : 1));
        if (gs.length) {
          html += h.sec('Guest artist in viaggio', '<button class="link" data-a="nav" data-v="guests">Tutti</button>');
          html += `<div class="hscroll">${gs.map(({ a, nx }) => `<button class="guest-chip" data-a="tour" data-id="${a.id}">${h.av(a)}<span><b>${IM.esc(a.name)}</b><small>${IM.stopStatus(nx) === 'now' ? 'Ora a' : 'Dal ' + IM.fmtDay(nx.start) + ' a'} ${IM.esc(nx.city)}</small></span></button>`).join('')}</div>`;
        }
        if (IM.idee && IM.role() !== 'studio' && IM.role() !== 'admin') html += IM.idee.forYou();
        html += hero();
        if (IM.tourCta) html += IM.tourCta();
        html += h.sec(S.loc ? 'I più vicini a te' : 'I più amati');
      }
      html += list.length ? h.lazyList('explore', list, h.studioCard)
        : h.empty('Nessuno studio con questi filtri. Prova a toglierne qualcuno!', 'search', '<button class="btn" data-a="clearFilters">Azzera filtri</button>');
      if (h.canRegStudio()) html += IM.role() === 'admin'
        ? `<div class="pro-cta"><b>Aggiungi uno studio</b><span>Mandi la richiesta e la approvi dalla Plancia: compare con il suo puntino arancione.</span><button class="btn primary" data-a="wizard">${IM.ico('flag')} Registra uno studio</button></div>`
        : `<div class="pro-cta"><b>Hai uno studio tuo?</b><span>Mettilo sulla mappa: l'owner approva e appari con il tuo puntino arancione.</span><button class="btn primary" data-a="wizard">${IM.ico('flag')} Registra il tuo studio</button></div>`;
      return { title: 'Esplora', icon: 'compass', html };
    },
    enter() { IM.map.select(null); }
  };

  /* ---------- REGIONE ---------- */
  IM.V.region = {
    render({ id }) {
      const rg = G.regionById(id);
      const all = IM.visibleStudios().filter((s) => s.region === id);
      const list = IM.sorted(IM.filtered().filter((s) => s.region === id));
      const visited = S.game.regions.includes(id);
      const cities = Array.from(new Set(all.map((s) => s.city)));
      let html = `<div class="region-hero">
        <span class="stamp big ${visited ? 'on' : ''}" style="--h:${IM.hash(id) % 360}">${IM.esc(rg.name.split(/[ '-]/)[0].slice(0, 2).toUpperCase())}</span>
        <div><h1 class="pirate">${IM.esc(rg.name)}</h1><p class="muted">${all.length} ${all.length === 1 ? 'studio approvato' : 'studi approvati'} · ${IM.guests().filter((a) => (a.tour || []).some((s) => s.region === id && s.end >= IM.today())).length} guest in arrivo</p></div></div>`;
      if (cities.length) html += `<div class="tags">${cities.map((c) => `<button class="tag city" data-a="flyCity" data-c="${IM.esc(c)}">${IM.ico('pin', 'tiny')} ${IM.esc(c)}</button>`).join('')}</div>`;
      if (list.length < all.length) html += `<div class="note">${IM.ico('filter')} ${all.length - list.length} studi nascosti dai filtri. <button class="link" data-a="clearFilters">Mostra tutti</button></div>`;
      html += list.length ? h.lazyList('region:' + id, list, h.studioCard)
        : h.empty(`Ancora nessuno studio${all.length ? ' con questi filtri' : ''} in ${IM.esc(rg.name)}.${h.canRegStudio() ? '' : ' Prova una regione vicina!'}`, 'flag', h.canRegStudio() ? '<button class="btn primary" data-a="wizard">Registra uno studio qui</button>' : '');
      return { title: rg.name, icon: 'map', html };
    },
    enter({ id }, isBack) { if (isBack) IM.map.focusRegion(id); }
  };
  IM.A.grpStudio = (el, ev) => { IM.closeModal(); IM.openStudio(el.dataset.id, ev); };
  IM.A.flyCity = (el) => {
    const c = G.cityByName(el.dataset.c), l = c ? [] : IM.visibleStudios().filter((s) => s.city === el.dataset.c); if (!c && !l.length) return;
    IM.sfx('pop'); const p = c || { lat: l.reduce((a, s) => a + s.lat, 0) / l.length, lon: l.reduce((a, s) => a + s.lon, 0) / l.length };
    IM.map.flyTo({ lat: p.lat, lon: p.lon }, c ? 7 : 14);
  };

  /* ---------- STUDIO ---------- */
  IM.V.studio = {
    render({ id }) {
      const s = IM.studio(id);
      if (!s) return { title: 'Studio', html: h.empty('Questo studio non è più sulla mappa.') };
      const arts = IM.artistsOf(id), works = IM.worksOf(id), posts = IM.postsOf(id), guests = IM.guestsAt(id);
      const sks = IM.idee ? IM.idee.sketchesOf(id) : [];
      const saved = S.game.saved.includes(id), d = IM.dist(s), rg = G.regionById(s.region), tab = S.ui.stab;
      let html = `${IM.qr ? IM.qr.welcome(id) : ''}<div class="cover-wrap">${IM.art.cover(s)}
        <span class="cover-badges">${IM.wk.openNow(s) ? h.pill('🔥 Walk-in aperto', 'red') : IM.isOpen(s) ? h.pill('Aperto ora', 'orange') : h.pill('Chiuso ora', 'grey')}${h.pill(IM.ico('heart') + ' ' + IM.fmtNum(s.likes), 'white')}${IM.pc.has(id) ? IM.pc.pill() : ''}${IM.pro.coinsOfStudio(id) ? h.pill('🪙 ' + IM.fmtNum(IM.pro.coinsOfStudio(id)), 'white') : ''}</span>
        ${s.isNew ? '<span class="ribbon">Nuovo!</span>' : ''}${s.suspended ? '<span class="ribbon red">Sospeso</span>' : ''}</div>
      <div class="studio-head">
        <h1 class="pirate">${IM.esc(s.name)}</h1>
        <p class="addr">${IM.ico('pin', 'tiny')} ${IM.esc(s.address)}, ${IM.esc(s.cap)} ${IM.esc(IM.paesi.of(s))} · ${IM.esc(rg.name)}${d != null ? ` · <b>${IM.fmtKm(d)}</b> da te` : ''}</p>
        <p class="tagline">${IM.esc(s.tagline)}</p>
        ${h.tags(IM.studioTags(s).filter((t) => !t.includes('_')), 9)}
      </div>
      ${(() => { const ff = IM.cal.firstFree(id); return `<button class="btn primary block book-cta" data-a="book" data-sid="${id}">${IM.ico('calendar')}<span><b>Prenota un appuntamento</b><small>${ff ? 'Primo posto libero: ' + IM.fmtDay(ff) : 'Agenda piena: guarda i prossimi mesi'}</small></span>${IM.ico('chevron')}</button>`; })()}
      <div class="actions4">
        <button class="act ${s.chatEnabled ? 'go' : 'off'}" data-a="chatStudio" data-id="${id}">${IM.ico('chat')}<span>${s.chatEnabled ? 'Chatta' : 'Chat off'}</span></button>
        <button class="act" data-a="requestStudio" data-id="${id}">${IM.ico('send')}<span>Richiesta</span></button>
        <button class="act ${saved ? 'on' : ''}" data-a="saveStudio" data-id="${id}">${IM.ico('heart')}<span>${saved ? 'Salvato' : 'Salva'}</span></button>
        <a class="act" href="${IM.esc(IM.mapsUrl(s))}" target="_blank" rel="noopener">${IM.ico('map')}<span>Indicazioni</span></a>
      </div>
      ${IM.socialRow ? IM.socialRow(s) : ''}
      ${IM.res.studioBtn(s)}
      ${s.chatEnabled ? `<div class="note green">${IM.ico('chat')} <span>Chat attiva: di solito risponde <b>${IM.esc(s.reply)}</b>.</span></div>`
        : `<div class="note grey">${IM.ico('info')} <span>La chat di questo studio è <b>disattivata</b>. Manda una richiesta: ti rispondono appena possibile.</span></div>`}
      ${IM.ct ? IM.ct.studioBadge(id) : ''}${IM.qr ? IM.qr.badge(id) : ''}
      ${IM.wk.studioBlock(s)}
      ${IM.pl ? IM.pl.studioBlock(s) : ''}
`;
      if (guests.length) {
        html += h.sec('Guest in arrivo qui');
        html += guests.map(({ a, st }) => `<button class="card row-card" data-a="tour" data-id="${a.id}">${h.av(a)}<span><b>${IM.esc(a.name)}${a.alias ? ' «' + IM.esc(a.alias) + '»' : ''}</b><small>${IM.fmtRange(st.start, st.end)} · ${IM.esc(a.tags.join(" "))}</small></span>${IM.stopStatus(st) === 'now' ? h.pill('Qui ora!', 'orange') : IM.ico('chevron')}</button>`).join('');
      }
      const T = (k, label, n) => `<button class="tab ${tab === k ? 'on' : ''}" data-a="stab" data-t="${k}">${label}${n != null ? ` <i>${n}</i>` : ''}</button>`;
      html += `<div class="tabs scroll">${T('artisti', 'Artisti', arts.length)}${T('agenda', 'Agenda')}${T('lavori', 'Lavori', works.length)}${sks.length ? T('sketch', '✏️ Sketch', sks.length) : ''}${T('post', 'Post', posts.length)}${T('info', 'Info')}</div><div class="tab-body">`;
      if (tab === 'artisti') {
        const tat = arts.filter((a) => a.kind !== 'piercer'), pcs = arts.filter((a) => a.kind === 'piercer');
        html += tat.length ? `<div class="grid3">${tat.map(h.artistCard).join('')}</div>` : h.empty('Nessun tatuatore ancora.');
        if (pcs.length) html += h.sec('💎 Piercer', `<small class="muted">${pcs.length}</small>`) + `<div class="grid3">${pcs.map(h.artistCard).join('')}</div>`;
      }
      if (tab === 'agenda') html += IM.cal.studioTab(id);
      if (tab === 'lavori') {
        const wf = S.ui.wf;
        const shown = wf === 'all' ? works : works.filter((w) => w.artistId === wf);
        html += `<div class="tags">${['all'].concat(arts.map((a) => a.id)).map((k) => `<button class="tag ${wf === k ? 'on' : ''}" data-a="wf" data-f="${k}">${k === 'all' ? 'Tutti' : IM.esc(IM.artist(k).name.split(' ')[0])}</button>`).join('')}</div>`;
        html += shown.length ? `<div class="gallery">${shown.map(h.workTile).join('')}</div>` : h.empty('Nessun lavoro pubblicato.');
      }
      if (tab === 'sketch') html += sks.length ? `<p class="muted small">Disegni originali che gli artisti vorrebbero tatuare. Toccane uno e premi «Lo voglio tatuare!».</p><div class="gallery">${sks.map(IM.idee.tile).join('')}</div>` : h.empty('Nessuno sketch libero in questo momento.');
      if (tab === 'post') html += posts.length ? posts.map((p) => `<div class="post"><div class="post-h"><span class="post-av">${IM.art.cover(s)}</span><b>${IM.esc(s.name)}</b><small>${IM.timeAgo(p.t)}</small></div><p>${IM.esc(p.text)}</p></div>`).join('') : h.empty('Nessun post ancora.');
      if (tab === 'info') {
        const wd = new Date().getDay() === 0 ? 7 : new Date().getDay();
        html += `<p>${IM.esc(s.desc)}</p>
          <div class="street">${IM.art.streetMap(s)}<a class="btn small street-btn" href="${IM.esc(IM.mapsUrl(s))}" target="_blank" rel="noopener">${IM.ico('map')} Apri in Maps</a></div>
          <div class="hours">${DAYS.map((dn, i) => `<div class="${i + 1 === wd ? 'today' : ''}"><span>${dn}</span><b>${s.hours.days.includes(i + 1) ? s.hours.from + '–' + s.hours.to : 'Chiuso'}</b></div>`).join('')}</div>
          ${IM.social.mail(s) ? `<div class="kv"><span>${IM.ico('mail')} Email</span><b><a href="mailto:${IM.esc(IM.social.mail(s))}">${IM.esc(IM.social.mail(s))}</a></b></div>` : ''}
          <div class="kv"><span>${IM.ico('calendar')} Dal</span><b>${s.founded}</b></div>
          <div class="kv"><span>${IM.ico('shield')} Verifica</span><b>Studio approvato da InkyRoad</b></div>
          ${['client', 'visitor'].includes(IM.role()) ? `<button class="btn block ghost" data-a="tkStudio" data-id="${id}">${IM.ico('flag')} Hai avuto un problema con questo studio?</button>` : ''}
          <button class="link small" data-a="newTicket">${IM.ico('bug', 'tiny')} Qualcosa non va in questa pagina? Segnala un bug</button>`;
      }
      html += '</div>';
      // su telefono il carosello della mappa resterebbe sotto il pannello: gli studi vicini li mostro qui
      if (IM.isMobile()) {
        const near = IM.visibleStudios().filter((x) => x.id !== id).map((x) => ({ x, d: IM.haversine(s.lat, s.lon, x.lat, x.lon) })).filter((o) => o.d < 160).sort((a, b) => (IM.qr ? IM.qr.near(a.x.id, a.d) - IM.qr.near(b.x.id, b.d) : a.d - b.d)).slice(0, 6);
        if (near.length) html += h.sec('Qui vicino') + `<div class="hscroll nb-scroll">${near.map((o, i) => IM.pop.card(o.x, o.d, i)).join('')}</div>`;
      }
      return { title: s.name, icon: 'door', html };
    },
    enter({ id }, isBack) {
      if (!isBack) return;
      const s = IM.studio(id); if (!s) return;
      S.ui.sel = id; IM.map.select(id); IM.map.flyTo({ lat: s.lat, lon: s.lon }, Math.max(IM.map.rel(), 4.4));
    }
  };
  IM.A.stab = (el) => { S.ui.stab = el.dataset.t; IM.sfx('click'); IM.refresh(); };
  IM.A.wf = (el) => { S.ui.wf = el.dataset.f; IM.sfx('click'); IM.refresh(); };
  IM.A.saveStudio = (el, ev) => {
    if (!IM.requireAccount('Per salvare gli studi nel tuo Bottino serve un account.')) return;
    const id = el.dataset.id, g = S.game, i = g.saved.indexOf(id), s = IM.studio(id);
    if (i >= 0) { g.saved.splice(i, 1); s.likes = Math.max(0, s.likes - 1); IM.sfx('click'); IM.toast('Rimosso dal Bottino', 'heart'); }
    else { g.saved.push(id); s.likes++; IM.sfx('pop'); heartBurst(el); IM.toast(`<b>${IM.esc(s.name)}</b> è nel tuo Bottino!`, 'chest'); IM.earn(3, ev); }
    if ((IM.cloud && IM.cloud.on)) IM.cloud.like('studios', id, i >= 0 ? -1 : 1);
    IM.save(); IM.refresh();
  };
  function heartBurst(el) {
    const r = el.getBoundingClientRect();
    for (let i = 0; i < 8; i++) {
      const b = document.createElement('div'); b.className = 'heart-p'; b.innerHTML = IM.ico('heart');
      b.style.left = r.left + r.width / 2 + 'px'; b.style.top = r.top + r.height / 2 + 'px';
      document.body.appendChild(b);
      const a = (i / 8) * Math.PI * 2;
      b.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * 50}px), calc(-50% + ${Math.sin(a) * 50}px)) scale(1)`, opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => b.remove();
    }
  }
  IM.heartBurst = heartBurst;

  /* ---------- lightbox del tatuaggio ---------- */
  IM.A.work = (el) => {
    const w = IM.work(el.dataset.id); if (!w) return;
    IM.sfx('pop');
    const a = IM.artist(w.artistId), s = w.studioId ? IM.studio(w.studioId) : null;
    const liked = S.game.likes.includes(w.id);
    IM.modal(`<div class="lb">
      <div class="lb-img" data-a="zoomWork" data-id="${w.id}" role="button" aria-label="Ingrandisci a schermo intero" style="--bg:${w.img ? '#d8c7a6' : IM.art.tattooBg(w)}">${IM.art.tattoo(w)}</div>
      <div class="lb-info">
        <button class="row-card plain" data-a="lbArtist" data-id="${a ? a.id : ''}">${a ? h.av(a) : ''}<span><b>${a ? IM.esc(a.name) : 'Artista'}</b><small>${s ? IM.esc(s.name) + ' · ' + IM.esc(s.city) : 'Guest artist'}</small></span>${IM.ico('chevron')}</button>
        <div class="tags">${h.pill(IM.esc(w.tag), 'orange')}${h.pill(IM.timeAgo(w.t))}</div>
        ${IM.idee ? IM.idee.lbExtra(w) : ''}
        <div class="lb-acts">
          <button class="btn heart-btn ${liked ? 'on' : ''}" data-a="likeWork" data-id="${w.id}">${IM.ico('heart')} <span>${liked ? 'Nel Bottino' : 'Salva'}</span> <b>${IM.fmtNum(w.likes)}</b></button>
          <button class="btn coin-btn" data-a="giftWork" data-id="${w.id}">${IM.art.coinSpin()} <span>Dona</span> <b>${IM.fmtNum(w.coins || 0)}</b></button>
        </div>
        <div class="lb-acts lb-more">
          ${IM.idee ? `<button class="btn" data-a="pin" data-id="${w.id}">📌 Bacheca</button>` : ''}
          <button class="btn ghost" data-a="reportWork" data-id="${w.id}">${IM.ico('flag')} Segnala</button>
        </div>
      </div></div>`, { cls: 'lightbox' });
  };
  IM.A.lbArtist = (el, ev) => { IM.closeModal(); if (el.dataset.id) IM.openArtist(el.dataset.id, ev); };
  IM.A.likeWork = (el, ev) => {
    if (!IM.requireAccount('Per salvare i tatuaggi nel tuo Bottino serve un account.')) return;
    const w = IM.work(el.dataset.id); if (!w) { IM.closeModal(); return; }
    const g = S.game, i = g.likes.indexOf(w.id);
    if (i >= 0) { g.likes.splice(i, 1); w.likes = Math.max(0, w.likes - 1); el.classList.remove('on'); el.querySelector('span').textContent = 'Salva'; IM.sfx('click'); }
    else { g.likes.push(w.id); w.likes++; el.classList.add('on'); el.querySelector('span').textContent = 'Nel Bottino'; heartBurst(el); IM.sfx('pop'); IM.earn(1, ev); }
    el.querySelector('b').textContent = IM.fmtNum(w.likes);
    if ((IM.cloud && IM.cloud.on)) IM.cloud.like('works', w.id, i >= 0 ? -1 : 1);
    IM.save();
    const top = IM.top().v; if (top === 'studio' || top === 'artist' || top === 'loot') IM.refresh();
  };
  IM.A.reportWork = (el) => {
    if ((IM.cloud && IM.cloud.on) && !IM.requireAccount('Per segnalare una foto serve un account.')) return;
    const id = el.dataset.id;
    IM.modal(`<h3>Segnala questa foto</h3><p class="muted">L'owner di InkyRoad la controllerà. Grazie per tenere pulita la mappa!</p>
      <form data-form="report" class="form"><input type="hidden" name="wid" value="${IM.esc(id)}">
      <label class="fld"><span>Motivo</span><select name="reason"><option>Non è un tatuaggio fatto in questo studio</option><option>Contenuto inappropriato</option><option>Foto rubata a un altro artista</option><option>Altro</option></select></label>
      <button class="btn primary big" type="submit">${IM.ico('flag')} Invia segnalazione</button></form>`, { cls: 'narrow' });
  };
  IM.F.report = (f) => {
    const me = IM.me();
    S.data.reports.unshift({ id: IM.uid('rp'), uid: IM.userId(), workId: f.wid.value, reason: f.reason.value, by: me ? me.name : 'Visitatore anonimo', t: Date.now(), status: 'open' });
    IM.save(); IM.closeModal(); IM.renderNav(); IM.toast('Segnalazione inviata all\'admin. Grazie!', 'shield');
  };

  /* ---------- ARTISTA ---------- */
  IM.V.artist = {
    render({ id }) {
      const a = IM.artist(id);
      if (!a) return { title: 'Artista', html: h.empty('Artista non trovato.') };
      const s = a.studioId ? IM.studio(a.studioId) : null, works = IM.worksOfArtist(id), nx = a.guest ? IM.nextStop(a) : null;
      const top3 = works.slice(0, 3), mineA = !!IM.myArtist() && IM.myArtist().id === a.id;
      let html = `<div class="artist-hero${top3.length ? ' has-cover' : ''}">${top3.length ? `<div class="ah-cover n${top3.length}">${top3.map((w) => `<button data-a="work" data-id="${w.id}" aria-label="Apri la foto">${IM.art.tattoo(w)}</button>`).join('')}</div>` : ''}${h.av(a, 'xl')}
        <h1 class="pirate">${IM.esc(a.name)}</h1>${a.alias ? `<p class="alias">«${IM.esc(a.alias)}»</p>` : ''}
        <div class="tags center">${a.guest ? h.pill(a.self ? '⛵ Guest' : IM.ico('shield', 'tiny') + ' Guest verificato', 'blue') : ''}${a.kind === 'piercer' ? IM.pc.pill() : ''}${a.years ? h.pill(a.years + (a.years === 1 ? ' anno' : ' anni') + ' di esperienza') : ''}${IM.pro.coinsOfArtist(a.id) ? h.pill('🪙 ' + IM.fmtNum(IM.pro.coinsOfArtist(a.id)) + ' dobloni ricevuti', 'orange') : ''}</div>
        ${s ? `<button class="row-card plain" data-a="studio" data-id="${s.id}"><span class="post-av">${IM.art.cover(s)}</span><span><b>${IM.esc(s.name)}</b><small>${a.kind === 'piercer' ? 'Piercer' : 'Resident'} · ${IM.esc(s.city)}</small></span>${IM.ico('chevron')}</button>` : `<p class="muted">Tatuatore guest${a.from ? ' · ' + IM.esc(a.from) : ''}</p>`}
        ${a.bio ? `<p>${IM.esc(a.bio)}</p>` : ''}${h.tags(a.tags)}</div>${IM.social.row(a)}
        ${mineA ? `<div class="note blue">${IM.ico('eye')} <span>Così ti vedono gli altri.</span><button class="btn small" data-a="mtabGo" data-t="foto">Modifica</button></div>` : ''}
        ${IM.social.mail(a) ? `<div class="kv"><span>${IM.ico('mail')} Email</span><b><a href="mailto:${IM.esc(IM.social.mail(a))}">${IM.esc(IM.social.mail(a))}</a></b></div>` : ''}`;
      html += IM.res.adminBtns(a);
      const mine = !!IM.myArtist() && IM.myArtist().id === a.id;
      if (IM.idee && !mine && a.kind !== 'piercer') html += IM.idee.followBtn(a);
      const canBook = a.guest ? IM.cal.futureStops(a).some((st) => st.studioId) : !!s;
      const ff = canBook && !a.guest ? IM.cal.firstFreeFor(a) : null;
      if (canBook) html += `<button class="btn ${a.guest ? '' : 'primary'} block big book-cta" data-a="book" data-aid="${a.id}"${s ? ` data-sid="${s.id}"` : ''}>${IM.ico('calendar')}<span><b>Prenota con ${IM.esc(a.name.split(' ')[0])}</b><small>${a.guest ? 'Solo nei giorni del tour' : ff ? 'Primo posto libero: ' + IM.fmtDay(ff) : 'Guarda i giorni liberi'}</small></span>${IM.ico('chevron')}</button>`;
      if (a.guest && (a.tour || []).length) {
        html += `<div class="card tour-teaser">${IM.ico('route', 'big')}<div><b>${(a.tour || []).length} tappe in Italia</b><small>${h.route(a)}</small>${nx ? `<small>${IM.stopStatus(nx) === 'now' ? 'Ora a' : 'Prossima tappa:'} <b>${IM.esc(nx.city)}</b> · ${IM.fmtRange(nx.start, nx.end)}</small>` : ''}</div></div>
          <button class="btn primary block big" data-a="tour" data-id="${a.id}">${IM.ico('ship')} Segui la rotta sulla mappa</button>`;
      }
      html += h.sec(a.kind === 'piercer' ? 'Piercing' : 'Lavori', `<small class="muted">${works.length}</small>`);
      const sks = IM.idee ? IM.idee.sketchesOfArtist(id) : [];
      if (sks.length) html += h.sec('✏️ Sketch da tatuare', `<small class="muted">${sks.length}</small>`) + `<div class="gallery">${sks.map(IM.idee.tile).join('')}</div>`;
      html += works.length ? `<div class="gallery">${works.map(h.workTile).join('')}</div>` : h.empty('Nessun lavoro pubblicato.');
      return { title: a.name, icon: 'user', html };
    }
  };

  /* ---------- GUEST ---------- */
  IM.V.guests = {
    render() {
      const q = S.ui.gq || '';
      let html = `<div class="intro-card">${IM.ico('ship', 'big')}<div><b>Guest artist</b><span>Tatuatori indipendenti e in viaggio. Cerca un artista per nome, oppure scrivi una città e vedi chi arriva e quando.</span></div></div>
        <label class="search-in">${IM.ico('search')}<input id="gq" type="search" placeholder="Nome o città, es. Milano" aria-label="Cerca un artista per nome o per città" value="${IM.esc(q)}" data-in="gq" autocomplete="off"></label>
        <div id="gq-res">${guestResults(q)}</div>
        ${IM.role() === 'visitor' ? `<div class="pro-cta"><b>Sei un tatuatore?</b><span>Registrati e carica le tue foto: hai subito il tuo profilo, anche senza uno studio.</span><button class="btn primary" data-a="guestApply">${IM.ico('camera')} Crea il mio profilo</button></div>` : ''}`;
      return { title: 'Guest & tour', icon: 'ship', html };
    }
  };
  // tutte le tappe non ancora finite, dalla più vicina nel tempo
  const comingStops = () => IM.guests().flatMap((a) => (a.tour || []).filter((st) => st.end >= IM.today()).map((st) => ({ a, st }))).sort((x, y) => (x.st.start < y.st.start ? -1 : x.st.start > y.st.start ? 1 : 0));
  // il testo cercato è l'inizio di una parola del luogo: «mi» trova Milano ma non Rimini
  const startsWord = (txt, n) => (' ' + IM.norm(txt || '')).includes(' ' + n);
  // un guest in una città: chi è, dove lavora e soprattutto quando
  const stopCard = ({ a, st }) => {
    const s = st.studioId ? IM.studio(st.studioId) : null, now = IM.stopStatus(st) === 'now', dd = IM.cal.diff(IM.today(), st.start);
    return `<div class="card guest-card">
      <button class="gc-main" data-a="artist" data-id="${a.id}">${h.av(a, 'lg')}<span><b>${IM.esc(a.name)}${a.alias ? ` <em>«${IM.esc(a.alias)}»</em>` : ''}</b>
      <small>${IM.ico('pin', 'tiny')} ${IM.esc(st.city)}${s ? ' · ' + IM.esc(s.name) : ''}</small>
      <span class="sc-tags">${a.tags.slice(0, 3).map((t) => `<i>${IM.esc(t)}</i>`).join('')}</span></span></button>
      <div class="gc-when"><b>${IM.ico('calendar')} ${IM.fmtRange(st.start, st.end)}</b>${now ? h.pill('È qui ora', 'orange') : h.pill(dd === 1 ? 'Arriva domani' : `Arriva tra ${dd} giorni`, 'blue')}</div>
      <div class="row-btns gc-btns">${s && st.end > IM.today() ? `<button class="btn primary" data-a="book" data-aid="${a.id}" data-sid="${s.id}" data-d="${now ? '' : st.start}">${IM.ico('calendar')} Prenota</button>` : ''}<button class="btn" data-a="tour" data-id="${a.id}">${IM.ico('ship')} Vedi la rotta</button></div>
    </div>`;
  };
  const guestCities = () => {
    const c = new Map(); comingStops().forEach(({ a, st }) => { if (!c.has(st.city)) c.set(st.city, new Set()); c.get(st.city).add(a.id); });
    if (!c.size) return '';
    return h.sec('Dove arrivano') + `<div class="hscroll">${[...c].map(([city, who]) => `<button class="chip" data-a="gqCity" data-c="${IM.esc(city)}">${IM.ico('pin')} ${IM.esc(city)} <small>${who.size}</small></button>`).join('')}</div>`;
  };
  const byName = (a) => (a.guest ? h.guestCard(a) : `<button class="card row-card" data-a="artist" data-id="${a.id}">${h.av(a)}<span><b>${IM.esc(a.name)}</b><small>Resident · ${IM.esc((IM.studio(a.studioId) || {}).name || '')}</small></span>${IM.ico('chevron')}</button>`);
  function guestResults(q) {
    const n = IM.norm(q.trim());
    // senza cercare: le città in arrivo, poi chi ha un tour o almeno una foto
    if (!n) return guestCities() + (IM.guests().filter((a) => (a.tour || []).length || IM.worksOfArtist(a.id).length).map(h.guestCard).join('') || h.empty('Nessun guest artist per ora.'));
    let html = '';
    // per luogo: città o regione
    if (n.length > 1) {
      const city = IM.paesi.resolve(n) || G.CITIES.find((c) => startsWord(c.name, n)), rg = G.REGIONS.find((r) => startsWord(r.name, n));
      const all = comingStops(), here = all.filter(({ st }) => startsWord(st.city, n) || (rg && st.region === rg.id));
      const base = IM.guests().filter((a) => startsWord(a.from, n) && !here.some((x) => x.a === a));
      const names = new Set(here.map((x) => x.st.city)), place = names.size === 1 ? [...names][0] : rg ? rg.name : city ? city.name : q.trim();
      if (here.length) html += h.sec(`Guest in arrivo: ${IM.esc(place)}`, `<small class="muted">${here.length}</small>`) + here.map(stopCard).join('');
      else if (city || rg) {
        html += `<div class="note grey">${IM.ico('ship')} <span>Per ora nessun guest in arrivo a <b>${IM.esc(place)}</b>.</span></div>`;
        const near = city ? all.map((x) => ({ x, d: IM.haversine(city.lat, city.lon, x.st.lat, x.st.lon) })).filter((o) => o.d <= 150).sort((x, y) => x.d - y.d).slice(0, 3) : [];
        if (near.length) html += h.sec(`Più vicini a ${IM.esc(place)}`) + near.map((o) => stopCard(o.x)).join('');
      }
      if (base.length) html += h.sec(`Guest di base qui: ${IM.esc(base[0].from)}`) + base.map(h.guestCard).join('');
    }
    // per nome, nome d'arte o stile
    const arts = S.data.artists.filter((a) => a.status === 'approved' && IM.norm(a.name + ' ' + (a.alias || '') + ' ' + a.tags.join(' ')).includes(n));
    if (arts.length) html += (html ? h.sec('Artisti trovati per nome o stile') : '') + arts.map(byName).join('');
    return html || h.empty(`Nessun artista e nessuna città per «${IM.esc(q)}». Qui compaiono solo gli artisti registrati e approvati.`, 'search');
  }
  IM.IN.gq = (el) => {
    S.ui.gq = el.value; IM.$('#gq-res').innerHTML = guestResults(el.value);
    if (IM.isMobile() && S.ui.sheet !== 'full') IM.setSheet('full'); // sul telefono i risultati resterebbero nascosti sotto
  };
  IM.A.gqCity = (el) => { const i = IM.$('#gq'); i.value = el.dataset.c; IM.sfx('pop'); IM.IN.gq(i); };

  /* ---------- ROTTA DEL TOUR ---------- */
  const sortedStops = (a) => (a.tour || []).slice().sort((x, y) => (x.start < y.start ? -1 : 1));
  IM.V.tour = {
    render({ id }) {
      const a = IM.artist(id);
      if (!a) return { title: 'Rotta', html: h.empty('Artista non trovato.') };
      const stops = sortedStops(a);
      let html = `<div class="card row-card plain">${h.av(a, 'lg')}<span><b>${IM.esc(a.name)}${a.alias ? ' «' + IM.esc(a.alias) + '»' : ''}</b><small>${stops.length} tappe · ${IM.esc(a.tags.join(" "))}</small></span></div>
        <div class="row-btns"><button class="btn primary" data-a="replayTour" data-id="${id}">${IM.ico('replay')} Rigioca</button>${IM.cal.futureStops(a).some((st) => st.studioId) ? `<button class="btn" data-a="book" data-aid="${id}">${IM.ico('calendar')} Prenota</button>` : ''}<button class="btn" data-a="artist" data-id="${id}">${IM.ico('user')} Profilo</button></div>
        <div class="timeline">${stops.map((st, i) => {
          const s = st.studioId ? IM.studio(st.studioId) : null, stt = IM.stopStatus(st);
          return `<button class="stop ${stt}" data-a="tourStop" data-i="${i}"><span class="stop-n">${i + 1}</span><span class="stop-b"><b>${IM.esc(st.city)}</b><small>${s ? IM.esc(s.name) : 'Studio da confermare'} · ${IM.fmtRange(st.start, st.end)}</small></span>${stt === 'now' ? h.pill('In corso', 'orange') : stt === 'past' ? h.pill('Passata', 'grey') : h.pill('In arrivo', 'blue')}</button>`;
        }).join('')}</div>
        <p class="muted small">Le date sono quelle pubblicate dall'artista. Non è una posizione in tempo reale.</p>`;
      return { title: 'Rotta di ' + a.name.split(' ')[0], icon: 'route', html };
    },
    enter({ id }) {
      const a = IM.artist(id); if (!a) return;
      const stops = sortedStops(a);
      IM.map.select(null);
      IM.pop.hideNearby(); IM.pop.hidePeek();
      IM.map.setTour(stops, stops.map(IM.stopStatus));
      if (IM.isMobile()) IM.setSheet('peek');
      IM.map.playTour((i) => IM.V.tour.mark(i));
    },
    leave() { IM.map.clearTour(); },
    mark(i) { IM.$$('.timeline .stop').forEach((b) => b.classList.toggle('active', +b.dataset.i === i)); },
    goStop(i) {
      const p = IM.top().p; const a = IM.artist(p.id); if (!a) return;
      const st = sortedStops(a)[i]; if (!st) return;
      IM.map.setTourActive(i); IM.V.tour.mark(i);
      IM.map.sailTo({ lat: st.lat, lon: st.lon }, Math.max(IM.map.rel(), 3));
    }
  };
  IM.A.replayTour = (el) => { const a = IM.artist(el.dataset.id); const stops = sortedStops(a); IM.map.setTour(stops, stops.map(IM.stopStatus)); IM.map.playTour((i) => IM.V.tour.mark(i)); };
  IM.A.tourStop = (el) => {
    const i = +el.dataset.i; const p = IM.top().p; const a = IM.artist(p.id); const st = sortedStops(a)[i];
    if (el.classList.contains('active') && st.studioId) { IM.openStudio(st.studioId); return; }
    IM.V.tour.goStop(i);
  };

  /* ---------- BOTTINO ---------- */
  IM.V.loot = {
    render() {
      if (IM.role() === 'visitor') {
        return { title: 'Il tuo bottino', icon: 'chest', html: `<div class="chest-hero">${IM.art.chest()}</div>` + h.empty('Il Bottino raccoglie gli studi e i tatuaggi che ami. Crea un account gratuito per iniziare a collezionarli.', '', `<button class="btn primary big" data-a="auth">${IM.ico('user')} Crea il tuo account</button>`) };
      }
      const g = S.game;
      const studios = g.saved.map(IM.studio).filter(Boolean), works = g.likes.map(IM.work).filter(Boolean);
      let html = `<div class="loot-stats"><div><b>${studios.length}</b><small>studi</small></div><div><b>${works.length}</b><small>tatuaggi</small></div><div><b>${g.coins}</b><small>dobloni</small></div></div>`;
      if (IM.idee) html += IM.idee.boardsBlock();
      html += h.sec('Studi salvati');
      html += studios.length ? `<div class="list">${studios.map(h.studioCard).join('')}</div>` : h.empty('Tocca il cuore nella scheda di uno studio per salvarlo qui.', 'heart');
      html += h.sec('Tatuaggi salvati');
      html += works.length ? `<div class="gallery">${works.map(h.workTile).join('')}</div>` : h.empty('Apri un tatuaggio e premi «Salva»: lo ritrovi qui.', 'image');
      html += `<div class="note gold-note">${IM.art.coin()} <span>Ti piace un lavoro? Aprilo e premi <b>Dona</b>: regali i tuoi dobloni al tatuatore${g.gifted ? `. Finora ne hai donati <b>${g.gifted}</b>` : ''}.</span></div>`;
      html += IM.pro.leaderboard();
      return { title: 'Il tuo bottino', icon: 'chest', html };
    }
  };

  /* ---------- DIARIO DI BORDO ---------- */
  IM.V.log = {
    render() {
      const g = S.game, rk = IM.rankOf(g.xp), d = IM.daily();
      const bottlesToday = 3 - d.bottles.length;
      let html = `<div class="rank-card"><span class="rank-emo">${rk.emo}</span><div><small>Il tuo grado</small><h2 class="pirate">${rk.n}</h2>
        <div class="bar"><i style="width:${Math.round(rk.pct * 100)}%"></i></div>
        <small>${rk.next ? `${g.xp}/${rk.next} · prossimo: <b>${rk.nextN}</b>` : 'Grado massimo raggiunto!'}</small></div>
        <div class="coin-big static">${IM.art.coinSpin()}<span>${g.coins}</span></div></div>`;
      html += d.chest ? `<button class="card chest-card" data-a="chest"><span class="chest-mini">${IM.art.chest()}</span><span><b>Il forziere di oggi è pronto!</b><small>Aprilo per dobloni e il tatuaggio del giorno.</small></span></button>`
        : `<div class="card chest-card done"><span class="chest-mini">${IM.art.chest()}</span><span><b>Forziere già aperto oggi</b><small>Torna domani: ce n'è uno nuovo ogni giorno.</small></span></div>`;
      html += `<div class="daily"><div class="${bottlesToday === 3 ? 'ok' : ''}">${IM.ico('sparkle')}<span><b>${bottlesToday}/3</b> bottiglie di oggi</span><small>Galleggiano in mare: toccale!</small></div>
        <div class="${d.treasure ? '' : 'ok'}">${IM.ico('flagX')}<span><b>${d.treasure ? 'Da trovare' : 'Trovata!'}</b> la X di oggi</span><small>Si vede solo zoomando sulla terraferma.</small></div></div>`;
      if (IM.cura) html += IM.cura.card();
      if (IM.idee) html += IM.idee.feedBlock();
      if (IM.tm) html += IM.tm.diary();
      html += h.sec('Timbri delle regioni', `<small class="muted">${g.regions.length}/20</small>`);
      html += `<div class="stamps">${G.REGIONS.map((rg) => { const on = g.regions.includes(rg.id); return `<button class="stamp-cell ${on ? 'on' : ''}" data-a="region" data-id="${rg.id}"><span class="stamp" style="--h:${IM.hash(rg.id) % 360}">${IM.esc(rg.name.split(/[ '-]/)[0].slice(0, 2).toUpperCase())}</span><small>${IM.esc(rg.name)}</small></button>`; }).join('')}</div>`;
      html += h.sec('Imprese', `<small class="muted">${g.ach.length}/${IM.ACH.length}</small>`);
      html += `<div class="achs">${IM.ACH.map((a) => { const on = g.ach.includes(a.id), v = Math.min(a.max, a.v(g)); return `<div class="ach ${on ? 'on' : ''}"><span class="ach-emo">${on ? a.emo : '🔒'}</span><span class="ach-b"><b>${a.n}</b><small>${a.d}</small><span class="bar thin"><i style="width:${Math.round(v / a.max * 100)}%"></i></span></span><small class="ach-n">${v}/${a.max}</small></div>`; }).join('')}</div>`;
      html += `<p class="muted small center">Dobloni: +5 nuovo studio · +15 nuova regione · +10 rotta seguita · +10 bottiglia · +50 tesoro · +20 prima prenotazione · +25 impresa</p>`;
      return { title: 'Diario di bordo', icon: 'scroll', html };
    }
  };

  /* ---------- forziere, bottiglie, tesoro, promozioni ---------- */
  IM.A.chest = () => {
    if (!IM.daily().chest) { IM.toast('Il forziere di oggi è già vuoto. Torna domani!', 'chest'); return; }
    IM.sfx('pop');
    IM.modal(`<button class="chest-stage" data-a="openChest" aria-label="Apri il forziere"><span class="chest-rays-w">${IM.art.chestRays()}</span>${IM.art.chest(false)}</button><h3>Forziere del giorno</h3><p class="muted" id="chest-hint">Toccalo per aprirlo!</p><div id="chest-out"></div>`, { cls: 'narrow chest-modal' });
  };
  IM.A.openChest = (el) => {
    if (el.classList.contains('opening')) return;
    el.classList.add('opening', 'shake'); IM.sfx('shake');
    setTimeout(() => {
      el.classList.remove('shake'); el.classList.add('open'); IM.sfx('open');
      const g = S.game; g.chestDay = IM.today(); g.chests++;
      const reward = 20 + Math.floor(Math.random() * 9) * 5;
      // il tatuaggio del giorno: prima un disegno, altrimenti una foto vera (online ci sono solo quelle),
      // e se non c'è ancora nessun lavoro solo i dobloni. Prima, senza disegni, il forziere andava in errore.
      const done = S.data.works.filter((x) => !x.sketch), drawn = done.filter((x) => !x.img), pool = drawn.length ? drawn : done;
      const w = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
      const s = w && w.studioId ? IM.studio(w.studioId) : null;
      const r = el.getBoundingClientRect();
      IM.confetti({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
      IM.earn(reward, { x: r.left + r.width / 2, y: r.top + r.height / 3 });
      IM.refreshExtras(); IM.renderNav();
      { const t = IM.top().v; if (t === 'explore' || t === 'log') IM.refresh(); }
      // la finestra può essere già stata chiusa mentre il forziere si apriva
      const hint = IM.$('#chest-hint'), outBox = IM.$('#chest-out');
      if (!hint || !outBox || !el.isConnected) return;
      hint.innerHTML = `<b class="big-plus">+${reward} dobloni!</b>`;
      if (!w) return;
      outBox.innerHTML = `<p><b>Tatuaggio del giorno</b></p><div class="chest-prize">${h.workTile(w)}</div>
        ${s ? `<button class="btn primary block" data-a="chestGo" data-id="${s.id}">${IM.ico('ship')} Salpa verso ${IM.esc(s.name)}</button>` : `<button class="btn primary block" data-a="chestGoArtist" data-id="${w.artistId}">${IM.ico('ship')} Scopri l'artista</button>`}`;
    }, 950);
  };
  IM.A.chestGo = (el, ev) => { IM.closeModal(); IM.openStudio(el.dataset.id, ev); };
  IM.A.chestGoArtist = (el, ev) => { IM.closeModal(); IM.openArtist(el.dataset.id, ev); };
  IM.openBottle = (id, ev) => {
    const g = S.game; if (g.bottleIds.includes(id)) return;
    g.bottleIds.push(id); g.bottles++;
    const fact = IM.FACTS[IM.hash(id) % IM.FACTS.length];
    IM.sfx('splash'); IM.earn(10, ev);
    IM.refreshExtras();
    IM.modal(`<div class="scroll-paper"><div class="scroll-ico">🍾</div><h3 class="pirate">Messaggio in bottiglia</h3><p>${IM.esc(fact)}</p><small>+10 dobloni · ${3 - IM.daily().bottles.length}/3 bottiglie oggi</small></div>`, { cls: 'narrow paper-modal' });
  };
  IM.findTreasure = (ev) => {
    const g = S.game; if (g.treasureDay === IM.today()) return;
    g.treasureDay = IM.today(); g.treasures++;
    IM.sfx('open'); IM.confetti(ev ? { x: ev.clientX, y: ev.clientY } : {}); IM.earn(50, ev);
    IM.refreshExtras();
    IM.modal(`<div class="modal-hero emoji">💰</div><h3 class="pirate">Hai trovato il tesoro!</h3><p class="muted">La X di oggi era proprio qui. +50 dobloni nel forziere. Domani ne compare un'altra da qualche parte in Italia…</p><button class="btn primary big block" data-a="closeModal">Arrr!</button>`, { cls: 'narrow' });
  };
  IM.levelUp = (rk) => {
    IM.sfx('level'); IM.confetti({ n: 200 });
    IM.modal(`<div class="modal-hero emoji bounce">${rk.emo}</div><p class="muted center">Promozione!</p><h3 class="pirate center">Ora sei ${IM.esc(rk.n)}</h3><p class="center">${rk.next ? `Prossimo grado: <b>${rk.nextN}</b> a ${rk.next} dobloni.` : 'Non c\'è grado più alto. Il mare è tuo.'}</p><button class="btn primary big block" data-a="closeModal">Avanti tutta!</button>`, { cls: 'narrow' });
  };

  /* ---------- account (registrazione dimostrativa) ---------- */
  IM.openAuth = (reason) => {
    IM.sfx('pop');
    IM.modal(`<div class="modal-hero"><span class="logo-spin">${IM.art.logo()}</span></div><h3>Sali a bordo!</h3>
      <p class="muted">${IM.esc(reason || 'Con un account puoi chattare con gli studi, mandare richieste e salvare i preferiti.')}</p>
      <form data-form="register" class="form">
        <label class="fld"><span>Come ti chiami?</span><input name="name" required maxlength="40" placeholder="Es. Giulia" autofocus></label>
        <label class="fld"><span>Email</span><input name="email" type="email" required placeholder="nome@esempio.it" autocomplete="off"></label>
        <label class="fld"><span>Password</span><input name="pw" type="password" required minlength="6" placeholder="Almeno 6 caratteri" autocomplete="new-password"></label>
        <label class="check"><input type="checkbox" name="ok" required><span>Accetto i termini e l'informativa privacy</span></label>
        <button class="btn primary big" type="submit">${IM.ico('check')} Crea account gratis</button>
      </form>
      <div class="or"><span>oppure</span></div>
      <button class="btn block" data-a="demoClient">${IM.ico('user')} Entra come Giulia (cliente demo)</button>
      <p class="tiny muted center">Demo: nessun dato esce dal tuo browser e la password non viene salvata.</p>`, { cls: 'narrow' });
  };
  IM.A.auth = () => IM.openAuth();
  IM.F.register = (f) => {
    const name = f.name.value.trim().slice(0, 40) || 'Marinaio';
    const id = IM.uid('u');
    S.data.users[id] = { id, role: 'client', name, seed: IM.hash(name + id) };
    IM.closeModal();
    IM.setRole('client', { userId: id });
    IM.toast(`Benvenuto a bordo, <b>${IM.esc(name)}</b>!`, 'anchor');
    IM.earn(20, { x: innerWidth / 2, y: innerHeight / 2 });
  };
  IM.A.demoClient = () => { IM.closeModal(); IM.setRole('client'); IM.toast('Ciao Giulia! Sei entrata come cliente demo.', 'user'); };

  /* ---------- cambio ruolo (demo) ---------- */
  IM.A.role = () => {
    IM.sfx('pop');
    const R = [
      ['visitor', 'flag', 'Visitatore', 'Esplora mappa, studi e tour senza account.'],
      ['client', 'user', 'Cliente · Giulia', 'Chat con gli studi, richieste, Bottino, ticket.'],
      ['studio', 'door', 'Studio · Inchiostro Corsaro', 'Marco gestisce lo studio: chat on/off, foto, artisti, richieste.'],
      ['staff', 'users', 'Staff · Sara Conti', 'Shop manager di Inchiostro Corsaro: agenda, chat e offerte, ma non la scheda dello studio.'],
      ['guest', 'ship', 'Guest artist · Luna Ferri', 'Gestisce le tappe del suo tour.'],
      ['tattoo', 'camera', 'Tatuatore · Nico Ferrante', 'Appena registrato: carica le sue foto e, se vuole, entra in uno studio.'],
      ['piercer', 'gem', 'Piercer · Nadia Ferro', 'Lavora da Inchiostro Corsaro: agenda, foto dei piercing e profilo.'],
      ['shop', 'box', 'Negozio · Ago & Ancora', 'Vende materiale: lo vedono solo tatuatori e studi.'],
      ['organizer', 'tent', 'Organizzatore · Bruno Galli', 'Crea convention: il Capitano le approva.'],
      ['school', 'scroll', 'Scuola · Accademia del Tatuaggio', 'Entra solo su invito del Capitano: scheda, corsi e conferma i suoi allievi.'],
      ['admin', 'crown', 'Admin · tu, l\'owner', 'Approva studi e guest, gestisce schede, hashtag e ticket.']
    ];
    IM.modal(`${IM.me() ? `<div class="acct">${IM.volto.face()}<div><h3>${IM.esc(IM.me().name)}</h3><p class="muted small">Tocca la faccia per mettere la tua foto.</p></div></div>${IM.volto.btns()}` : ''}<h3>Con chi vuoi navigare?</h3><p class="muted">Questa è una demo: cambia ruolo per provare ogni parte dell'app. I dati restano in questo browser.</p>
      <div class="roles">${R.map(([r, ico, n, d]) => `<button class="role-card ${(r === 'staff' ? IM.userId() === 'u-staff' : r === 'tattoo' ? IM.userId() === 'u-tat' : IM.role() === r && !(r === 'studio' && IM.userId() === 'u-staff') && !(r === 'guest' && IM.userId() === 'u-tat')) ? 'on' : ''}" data-a="setRole" data-r="${r}"><span class="role-ico">${IM.ico(ico)}</span><span><b>${n}</b><small>${d}</small></span>${IM.role() === r ? IM.ico('check') : ''}</button>`).join('')}</div>`, { cls: 'narrow' });
  };
  IM.A.setRole = (el) => {
    const r = el.dataset.r;
    IM.closeModal(); IM.setRole(r); IM.sfx('pop');
    IM.toast(`Ora navighi come <b>${IM.ROLE_LABEL[r]}</b>`, 'flag');
    if (r === 'studio' || r === 'staff' || r === 'school' || r === 'admin' || r === 'guest' || r === 'tattoo' || r === 'piercer' || r === 'shop' || r === 'organizer') IM.root('me');
  };

  /* ---------- schermata iniziale ---------- */
  IM.splash = () => {
    const sp = IM.$('#splash');
    const intro = () => {
      IM.map.shipAt(38.4, 10.2);
      setTimeout(() => IM.map.sailTo({ lat: 41.55, lon: 11.35 }, null, { noCam: true, dur: 2600 }), 250);
    };
    if (S.game.onboarded) { sp.remove(); intro(); return; }
    sp.classList.add('show');
    sp.querySelector('.sp-ship').innerHTML = `<svg viewBox="-60 -70 120 100">${IM.art.ship()}</svg>`;
    sp.querySelector('[data-go]').addEventListener('click', () => {
      S.game.onboarded = true;
      sp.classList.add('out'); IM.sfx('whoosh');
      setTimeout(() => sp.remove(), 600);
      intro();
      setTimeout(() => {
        IM.earn(10, { x: innerWidth / 2, y: innerHeight / 2 });
        IM.toast('Benvenuto a bordo! Tocca un <b>puntino arancione</b> per entrare in uno studio.', 'anchor');
      }, 2900);
    });
  };
})(window.IM);

/* ===== bottoni WhatsApp e social nella scheda dello studio (i social sono in js/social.js) ===== */
(function (IM) {

  const wa = (p) => { let t = String(p || '').replace(/[^\d+]/g, '').replace(/^\+/, ''); if (t.startsWith('00')) t = t.slice(2); if (t && !t.startsWith('39')) t = '39' + t; return t; };
  IM.socialRow = (s) => {
    const so = IM.social.btns(s), w = s.waOn ? wa(s.wa) : '';
    if (!so && !w) return '';
    const text = encodeURIComponent(`Ciao ${s.name}! Ti ho trovato su InkyRoad e vorrei informazioni per un tatuaggio.`);
    const waBtn = !w ? '' : IM.me()
      ? `<a class="btn wa-btn" href="https://wa.me/${w}?text=${text}" target="_blank" rel="noopener">${IM.ico('chat')} Scrivi su WhatsApp</a>`
      : `<button class="btn wa-btn" data-a="waLogin">${IM.ico('chat')} Accedi per scrivere su WhatsApp</button>`;
    return `<div class="social-row">${waBtn}${so}</div>`;
  };
  IM.A.waLogin = () => IM.requireAccount('scrivere allo studio su WhatsApp');
})(window.IM);
