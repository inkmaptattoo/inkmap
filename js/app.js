/* InkyRoad — cuore dell'app: stato, ruoli, gioco, navigazione, eventi */
'use strict';
(function (IM) {
  const S = IM.S = {};
  const G = IM.geo;
  IM.V = {};   // viste del pannello
  IM.A = {};   // azioni (click su [data-a])
  IM.IN = {};  // input (data-in)
  IM.F = {};   // form (data-form)

  /* ---------- gioco ---------- */
  IM.RANKS = [
    { n: 'Mozzo', at: 0, emo: '🧽' }, { n: 'Marinaio', at: 60, emo: '⚓' }, { n: 'Nostromo', at: 160, emo: '🪢' },
    { n: 'Quartiermastro', at: 350, emo: '🗡️' }, { n: 'Capitano', at: 650, emo: '🏴‍☠️' }, { n: 'Leggenda dei Sette Mari', at: 1100, emo: '👑' }
  ];
  IM.ACH = [
    { id: 'primo', n: 'Primo approdo', d: 'Apri il tuo primo studio', emo: '🏝️', v: (g) => g.studios.length, max: 1 },
    { id: 'forziere', n: 'Mani bucate', d: 'Apri il forziere del giorno', emo: '💰', v: (g) => g.chests, max: 1 },
    { id: 'esploratore', n: 'Esploratore', d: 'Visita 5 regioni', emo: '🧭', v: (g) => g.regions.length, max: 5 },
    { id: 'stili', n: 'Cacciatore di stili', d: 'Prova 5 filtri hashtag diversi', emo: '🎯', v: (g) => g.tags.length, max: 5 },
    { id: 'naufrago', n: 'Posta del naufrago', d: 'Raccogli 3 messaggi in bottiglia', emo: '🍾', v: (g) => g.bottles, max: 3 },
    { id: 'tesoro', n: 'Cercatore di tesori', d: 'Trova la X nascosta sulla mappa', emo: '❌', v: (g) => g.treasures, max: 1 },
    { id: 'rotte', n: 'Segugio delle rotte', d: 'Segui 3 tour di guest artist', emo: '⛵', v: (g) => g.tours.length, max: 3 },
    { id: 'cuori', n: 'Collezionista', d: 'Salva 10 tatuaggi nel Bottino', emo: '💖', v: (g) => g.likes.length, max: 10 },
    { id: 'pappagallo', n: 'Pappagallo', d: 'Manda il primo messaggio in chat', emo: '🦜', v: (g) => g.chats, max: 1 },
    { id: 'bug', n: 'Cacciatore di bug', d: 'Apri un ticket di segnalazione', emo: '🐛', v: (g) => g.tickets, max: 1 },
    { id: 'lupo', n: 'Lupo di mare', d: 'Apri 15 studi diversi', emo: '🐺', v: (g) => g.studios.length, max: 15 },
    { id: 'agenda', n: 'Appuntamento col destino', d: 'Prenota il tuo primo appuntamento', emo: '📅', v: (g) => g.bookings || 0, max: 1 },
    { id: 'fiera', n: 'Fiera dell\'inchiostro', d: 'Segna una tattoo convention a cui andrai', emo: '🎪', v: (g) => (g.convs || []).length, max: 1 },
    { id: 'giro', n: "Giro d'Italia", d: 'Visita tutte le 20 regioni', emo: '🇮🇹', v: (g) => g.regions.length, max: 20 },
    { id: 'mecenate', n: 'Mecenate', d: 'Dona 10 dobloni ai lavori dei tatuatori', emo: '🪙', v: (g) => g.gifted || 0, max: 10 }
  ];
  IM.FACTS = [
    'Ötzi, la mummia del Similaun trovata nel 1991 sulle Alpi tra Alto Adige e Austria, ha 61 tatuaggi: tra i più antichi mai scoperti.',
    'La parola inglese "tattoo" viene dal tahitiano "tatau", arrivata in Europa con i viaggi del capitano James Cook nel Settecento.',
    'Nel tradizionale americano la rondine era il tatuaggio dei marinai: si diceva che ne guadagnassi una ogni 5.000 miglia di navigazione.',
    'Il "flash" è il foglio di disegni pronti che i tatuatori appendono alle pareti: scegli, paghi un prezzo fisso, tatui.',
    'Il dotwork crea ombre e sfumature solo con puntini, uno accanto all\'altro. Pazienza da santi.',
    'Prima di tatuarti: dormi bene, mangia, bevi acqua e niente alcol la sera prima. La tua pelle ringrazia.',
    'Dopo il tatuaggio: crema, niente sole e niente mare finché non è guarito. Sì, anche ad agosto.',
    'Un tatuatore serio ti fa firmare un consenso informato e usa aghi monouso aperti davanti a te.'
  ];

  const defaultGame = IM.defaultGame = () => ({
    coins: 0, xp: 0, regions: [], studios: [], artists: [], likes: [], saved: [], tours: [], tags: [],
    bottles: 0, bottleIds: [], treasures: 0, treasureDay: null, ach: [], chestDay: null, chests: 0,
    chats: 0, tickets: 0, reqs: 0, bookings: 0, convs: [], convSeen: [], onboarded: false, sound: true,
    gifted: 0, giftDay: null, giftToday: 0
  });

  /* ---------- persistenza ---------- */
  IM.load = () => {
    const sv = IM.store.load();
    if (sv && sv.v === 1 && sv.data && sv.data.studios) {
      S.data = sv.data; S.session = sv.session || { role: 'visitor' }; S.game = Object.assign(defaultGame(), sv.game); S.loc = sv.loc || null;
    } else {
      S.data = IM.dataDefs.build(); S.session = { role: 'visitor', userId: null, name: '' }; S.game = defaultGame(); S.loc = null;
    }
    // agenda e prenotazioni (aggiunte dopo: le creo anche per chi aveva già dati salvati)
    if (!S.data.bookings || !S.data.closures) IM.dataDefs.seedCalendar(S.data);
    // convention di prova: se nessuna è in corso oggi (e l'admin non ne ha aggiunte), le date ripartono da oggi
    const cvs = S.data.conventions, t0 = IM.today();
    if (!cvs || (!cvs.some((c) => c.custom) && !cvs.some((c) => c.start <= t0 && c.end >= t0))) IM.dataDefs.seedConventions(S.data);
    // il guest demo partecipa a due convention (aggiunto dopo: lo collego anche ai dati già salvati)
    if (!S.data.rtLinked) IM.dataDefs.linkGuestConvs(S.data);
    // negozi di materiale, organizzatore e dobloni donati (aggiunti dopo)
    if (!S.data.shops) IM.dataDefs.seedShops(S.data);
    // catalogo dei negozi di prova (demo)
    if (IM.cat) IM.cat.seed(S.data);
    // Isola del Tesoro di prova (demo)
    if (IM.isola) IM.isola.seed(S.data);
    if (IM.staff) IM.staff.seed(S.data);
    if (IM.learn) IM.learn.seed(S.data);
    if (IM.school) IM.school.seed(S.data);
    if (!S.data.gifts) S.data.gifts = [];
    // walk-in day di prova (aggiunti dopo; seguono la data di oggi)
    if (IM.wk) IM.wk.migrate(S.data);
    // posti liberi e flash di prova (aggiunti dopo)
    if (IM.pl) IM.pl.seed(S.data);
    // tatuatori e mappa degli stand delle convention di prova (aggiunti dopo)
    if (IM.lineup) IM.lineup.migrate(S.data);
    // piercer negli studi della demo (aggiunti dopo)
    if (IM.pc) IM.pc.seed(S.data);
    // tatuatore senza studio della demo (aggiunto dopo)
    if (IM.res) IM.res.seed(S.data);
    // contest con battaglie navali (aggiunti dopo)
    if (IM.ct) IM.ct.seed(S.data);
    const cv3 = (S.data.conventions || []).find((c) => c.id === 'cv3' && c.demo); if (cv3 && !cv3.ownerId) cv3.ownerId = 'u-org';
    IM.initUI();
  };
  IM.initUI = () => {
    S.ui = { stack: [{ v: 'explore', p: {} }], filters: { tags: [], near: false, radius: 60, chat: false, q: '' }, sel: null, sheet: 'half', stab: 'artisti', wf: 'all', mtab: null, cal: {}, calArt: 'all', nbOff: false, cvMin: null, cvHint: false, cvSel: null, rtMin: null, rt: null };
    IM.soundOn = S.game.sound !== false;
  };
  const saveNow = () => {
    if (IM.cloud && IM.cloud.on) { IM.cloud.sync(); return; } // versione online: salva nel database
    if (!IM.store.save({ v: 1, data: S.data, session: S.session, game: S.game, loc: S.loc })) {
      if (!IM._warnedQuota) { IM._warnedQuota = true; IM.toast('Memoria del browser piena: le ultime foto non verranno ricordate.', 'info'); }
    }
  };
  IM.save = IM.debounce(saveNow, 300);
  window.addEventListener('beforeunload', saveNow);
  IM.resetDemo = () => { if (IM.cloud && IM.cloud.on) return; IM.store.clear(); window.removeEventListener('beforeunload', saveNow); location.reload(); };

  /* ---------- ricerca dati ---------- */
  IM.studio = (id) => S.data.studios.find((s) => s.id === id);
  IM.artist = (id) => S.data.artists.find((a) => a.id === id);
  IM.work = (id) => S.data.works.find((w) => w.id === id);
  IM.artistsOf = (sid) => S.data.artists.filter((a) => a.studioId === sid && a.status === 'approved');
  IM.worksOf = (sid) => S.data.works.filter((w) => w.studioId === sid && !w.sketch).sort((a, b) => b.t - a.t);
  IM.worksOfArtist = (aid) => S.data.works.filter((w) => w.artistId === aid && !w.sketch).sort((a, b) => b.t - a.t);
  IM.postsOf = (sid) => S.data.posts.filter((p) => p.studioId === sid).sort((a, b) => b.t - a.t);
  IM.guests = () => S.data.artists.filter((a) => a.guest && a.status === 'approved');
  IM.visibleStudios = () => S.data.studios.filter((s) => s.status === 'approved' && !s.suspended);
  IM.studioTags = (s) => {
    const set = new Set(s.tags);
    // gli stili sono quelli dei tatuatori: le specialità dei piercer si trovano cercando «piercing»
    IM.artistsOf(s.id).forEach((a) => { if (a.kind !== 'piercer') a.tags.forEach((t) => set.add(t)); });
    return Array.from(set);
  };
  IM.dist = (s) => (S.loc ? IM.haversine(S.loc.lat, S.loc.lon, s.lat, s.lon) : null);
  IM.isOpen = (s) => {
    const d = new Date(); const wd = d.getDay() === 0 ? 7 : d.getDay();
    if (!s.hours.days.includes(wd)) return false;
    const m = d.getHours() * 60 + d.getMinutes();
    const [h1, m1] = s.hours.from.split(':').map(Number), [h2, m2] = s.hours.to.split(':').map(Number);
    return m >= h1 * 60 + m1 && m < h2 * 60 + m2;
  };
  IM.stopStatus = (st) => { const t = IM.today(); return st.end < t ? 'past' : st.start <= t ? 'now' : 'next'; };
  IM.nextStop = (a) => (a.tour || []).slice().sort((x, y) => (x.start < y.start ? -1 : 1)).find((s) => s.end >= IM.today());
  IM.guestsAt = (sid) => {
    const out = [];
    IM.guests().forEach((a) => (a.tour || []).forEach((st) => { if (st.studioId === sid && st.end >= IM.today()) out.push({ a, st }); }));
    return out.sort((x, y) => (x.st.start < y.st.start ? -1 : 1));
  };
  IM.allTags = () => {
    const c = {};
    IM.visibleStudios().forEach((s) => IM.studioTags(s).forEach((t) => { c[t] = (c[t] || 0) + 1; }));
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  };

  /* ---------- ruoli e sessione ---------- */
  IM.role = () => S.session.role;
  IM.userId = () => S.session.userId;
  IM.me = () => S.data.users[S.session.userId] || null;
  IM.myStudio = () => { const u = IM.me(); return IM.role() === 'studio' && u && u.studioId ? IM.studio(u.studioId) || null : null; };
  // guest in viaggio, oppure tatuatore che lavora in uno studio con il suo account (resident)
  IM.myArtist = () => { const u = IM.me(); return (IM.role() === 'guest' || IM.role() === 'resident') && u && u.artistId ? IM.artist(u.artistId) || null : null; };
  // chi riceve gli avvisi di uno studio o di un guest artist
  IM.artistUser = (aid) => { const a = IM.artist(aid); if (a && a.userId) return a.userId; const u = Object.values(S.data.users || {}).find((x) => x.artistId === aid); return u ? u.id : null; };
  // chi firma le azioni della Plancia nel registro
  IM.byWho = () => (IM.cloud && IM.cloud.on && IM.cloud.isMod && IM.cloud.isMod() ? ((IM.me() && IM.me().name) || 'Moderatore') + ' (moderatore)' : 'Capitano');
  IM.notify = (userId, text) => { if (userId) S.data.notifs.unshift({ id: IM.uid('n'), userId, text, t: Date.now(), read: false }); };
  IM.ROLE_LABEL = { visitor: 'Visitatore', client: 'Cliente', studio: 'Studio', guest: 'Guest artist', resident: 'Tatuatore', tattoo: 'Tatuatore', piercer: 'Piercer', shop: 'Negozio', organizer: 'Organizzatore', admin: 'Admin', staff: 'Staff dello studio', school: 'Scuola' };
  IM.setRole = (role, opts = {}) => {
    if (IM.cloud && IM.cloud.on) return; // online il ruolo lo decide l'account
    const map = { client: 'u-client', studio: 'u-studio', guest: 'u-guest', piercer: 'u-pierc', shop: 'u-shop', organizer: 'u-org', admin: 'u-admin', school: 'u-school' };
    if (role === 'visitor') S.session = { role: 'visitor', userId: null };
    else if (role === 'staff') S.session = { role: S.data.users['u-staff'] && S.data.users['u-staff'].staff ? 'studio' : 'client', userId: 'u-staff' };
    else if (role === 'tattoo') S.session = IM.res.demoSession();
    else if (opts.userId) S.session = { role, userId: opts.userId };
    else S.session = { role, userId: map[role] };
    S.ui.mtab = null;
    IM.save();
    IM.renderChrome();
    const top = S.ui.stack[S.ui.stack.length - 1];
    if (top.v === 'me' || top.v === 'chat' || top.v === 'loot') IM.root(top.v === 'chat' ? 'me' : top.v);
    else IM.renderPanel();
  };
  IM.requireAccount = (reason) => {
    if (IM.role() !== 'visitor') return true;
    IM.openAuth(reason);
    return false;
  };

  /* ---------- gradi e dobloni ---------- */
  IM.rankOf = (xp) => {
    let i = 0;
    IM.RANKS.forEach((r, j) => { if (xp >= r.at) i = j; });
    const r = IM.RANKS[i], nx = IM.RANKS[i + 1];
    return { i, n: r.n, emo: r.emo, at: r.at, next: nx ? nx.at : null, nextN: nx ? nx.n : null, pct: nx ? (xp - r.at) / (nx.at - r.at) : 1 };
  };
  const evPoint = (ev) => {
    if (!ev) return null;
    if (ev.clientX != null && (ev.clientX || ev.clientY)) return { x: ev.clientX, y: ev.clientY };
    if (ev.getBoundingClientRect) { const r = ev.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    if (ev.x != null) return ev;
    return null;
  };
  IM.earn = (n, ev) => {
    const g = S.game; const before = IM.rankOf(g.xp);
    g.coins += n; g.xp += n;
    IM.coinFly(n, evPoint(ev));
    IM.sfx('coin');
    setTimeout(IM.renderCoins, 700);
    const after = IM.rankOf(g.xp);
    if (after.i > before.i) setTimeout(() => IM.levelUp(after), 900);
    IM.save();
    setTimeout(checkAch, 300);
  };
  function checkAch() {
    const g = S.game;
    IM.ACH.forEach((a) => {
      if (g.ach.includes(a.id) || a.v(g) < a.max) return;
      g.ach.push(a.id);
      setTimeout(() => {
        IM.sfx('level');
        IM.toast(`<b>Impresa sbloccata!</b> ${a.emo} ${a.n} <small>+25</small>`, 'trophy', 'gold');
        IM.confetti({ n: 90, y: 80 });
        IM.earn(25, { x: innerWidth / 2, y: 70 });
      }, 400);
    });
  }
  IM.checkAch = checkAch;
  IM.track = (kind, id, ev) => {
    const g = S.game;
    if (kind === 'studio' && !g.studios.includes(id)) { g.studios.push(id); IM.earn(5, ev); }
    if (kind === 'artist' && !g.artists.includes(id)) { g.artists.push(id); IM.earn(2, ev); }
    if (kind === 'tag' && !g.tags.includes(id)) { g.tags.push(id); IM.earn(3, ev); }
    if (kind === 'tour' && !g.tours.includes(id)) { g.tours.push(id); IM.earn(10, ev); }
    if (kind === 'region' && !g.regions.includes(id)) {
      g.regions.push(id);
      const rg = G.regionById(id);
      setTimeout(() => { IM.sfx('stamp'); IM.toast(`Timbro sul diario: <b>${IM.esc(rg.name)}</b> (${g.regions.length}/20)`, 'scroll', 'stamp'); IM.earn(15, ev); }, 650);
    }
    IM.save();
  };

  /* ---------- tesori del giorno ---------- */
  IM.daily = () => {
    const t = IM.today(); const h = IM.hash(t);
    const spots = G.SEA_SPOTS;
    const bottles = [0, 1, 2].map((i) => { const sp = spots[(h + i * 5) % spots.length]; return { id: t + '-' + i, lat: sp[0], lon: sp[1] }; })
      .filter((b) => !S.game.bottleIds.includes(b.id));
    const ts = G.TREASURE_SPOTS[h % G.TREASURE_SPOTS.length];
    const treasure = S.game.treasureDay === t ? null : { lat: ts[0], lon: ts[1] };
    return { bottles, treasure, chest: S.game.chestDay !== t };
  };
  // le isole che si vedono dipendono da chi guarda
  const isles = () => { if (IM.map && IM.map.setIsle) { IM.map.setIsle(!!(IM.isola && IM.isola.canSee())); IM.map.setBay(!!(IM.baia && IM.baia.canSee())); } };
  IM.refreshExtras = () => { const d = IM.daily(); IM.map.setExtras(d.bottles, d.treasure); isles(); IM.$('#chest-fab').classList.toggle('show', d.chest); };

  /* ---------- filtri ---------- */
  IM.filtered = () => {
    const f = S.ui.filters, q = IM.norm(f.q);
    return IM.visibleStudios().filter((s) => {
      if (f.tags.length) { const tg = IM.studioTags(s); if (!f.tags.some((t) => tg.includes(t))) return false; }
      if (f.chat && !s.chatEnabled) return false;
      if (f.piercing && !(IM.pc && IM.pc.has(s.id))) return false;
      if (f.near && S.loc && f.radius < 9999 && IM.dist(s) > f.radius) return false;
      if (q) {
        const pcs = IM.pc ? IM.pc.of(s.id) : [];
        const hay = IM.norm([s.name, s.city, G.regionById(s.region).name, s.tags.join(' '), IM.artistsOf(s.id).map((a) => a.name + ' ' + (a.alias || '')).join(' '), pcs.length ? 'piercing piercer ' + pcs.map((a) => a.tags.join(' ')).join(' ') : ''].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  };
  IM.sorted = (list) => {
    // gli studi ambasciatori (portano clienti con il loro QR) salgono un po', senza scavalcare chi è molto più vicino
    const lv = (s) => (IM.qr ? IM.qr.lvl(s.id) : 0), nd = (s) => (IM.qr ? IM.qr.near(s.id, IM.dist(s)) : IM.dist(s));
    if (S.loc) return list.slice().sort((a, b) => nd(a) - nd(b));
    return list.slice().sort((a, b) => ((b.likes || 0) * (1 + 0.1 * lv(b))) - ((a.likes || 0) * (1 + 0.1 * lv(a))));
  };
  IM.applyFilters = () => {
    const list = IM.filtered();
    IM.map.setStudios(list, S.ui.sel);
    const counts = {};
    list.forEach((s) => { counts[s.region] = (counts[s.region] || 0) + 1; });
    IM.map.setRegionCounts(counts);
    IM.renderChips();
    return list;
  };
  IM.toggleTag = (t, ev) => {
    const f = S.ui.filters;
    const i = f.tags.indexOf(t);
    if (i >= 0) f.tags.splice(i, 1); else { f.tags.push(t); IM.track('tag', t, ev); }
    IM.sfx('pop');
    const list = IM.applyFilters();
    const top = S.ui.stack[S.ui.stack.length - 1].v;
    if (top !== 'explore' && top !== 'region') IM.root('explore'); else IM.renderPanel();
    if (f.tags.length && list.length && list.length < 25) IM.map.fitPoints(list, { maxRel: 4 });
  };

  /* ---------- navigazione del pannello ---------- */
  const top = () => S.ui.stack[S.ui.stack.length - 1];
  IM.top = top;
  const leave = (entry) => { const V = IM.V[entry.v]; V && V.leave && V.leave(entry.p || {}); };
  IM.go = (v, p = {}, opts = {}) => {
    const cur = top();
    if (cur && cur.v === v && JSON.stringify(cur.p) === JSON.stringify(p)) { IM.renderPanel(); return; }
    if (cur) { cur.scroll = IM.$('#panel-body') ? IM.$('#panel-body').scrollTop : 0; leave(cur); }
    if (opts.replace) S.ui.stack.pop();
    S.ui.stack.push({ v, p });
    if (S.ui.stack.length > 14) S.ui.stack.splice(1, 1);
    IM.renderPanel(true);
    if (IM.isMobile() && IM.wk && IM.wk.hideAlert) IM.wk.hideAlert(); // sul telefono l'avviso non deve coprire la pagina appena aperta
    const V = IM.V[v]; V && V.enter && V.enter(p);
    if (IM.isMobile() && (S.ui.sheet === 'peek' || S.ui.sheet === 'clip')) IM.setSheet('half');
  };
  IM.back = () => {
    if (S.ui.stack.length <= 1) return;
    leave(S.ui.stack.pop());
    const cur = top();
    if (cur.v === 'explore' || cur.v === 'region') { S.ui.sel = null; IM.map.select(null); }
    IM.renderPanel(false, cur.scroll || 0);
    const V = IM.V[cur.v]; V && V.enter && V.enter(cur.p, true);
    IM.sfx('click');
  };
  IM.root = (v, p = {}) => {
    S.ui.stack.forEach(leave);
    S.ui.stack = [{ v, p }];
    if (v === 'explore') { S.ui.sel = null; IM.map.select(null); }
    IM.renderPanel(true);
    if (IM.isMobile() && IM.wk && IM.wk.hideAlert) IM.wk.hideAlert(); // sul telefono l'avviso non deve coprire la pagina appena aperta
    const V = IM.V[v]; V && V.enter && V.enter(p);
  };
  IM.renderPanel = (resetScroll, scrollTo) => {
    const cur = top(); const V = IM.V[cur.v];
    if (!V) return;
    const body = IM.$('#panel-body');
    const keep = resetScroll ? 0 : (scrollTo != null ? scrollTo : body ? body.scrollTop : 0);
    const out = V.render(cur.p || {});
    const canBack = S.ui.stack.length > 1;
    IM.$('#panel').innerHTML = `
      <div class="panel-head">
        ${canBack ? `<button class="icon-btn back" data-a="back" aria-label="Indietro">${IM.ico('back')}</button>` : `<span class="panel-ico">${IM.ico(out.icon || 'compass')}</span>`}
        <h2 class="panel-title">${out.title || ''}</h2>
        ${out.actions || ''}
      </div>
      <div id="panel-body" class="panel-body">${out.html}</div>`;
    IM.$('#sheet').classList.toggle('wide', !!out.wide);
    IM.$('#panel-body').scrollTop = keep;
    V.after && V.after(cur.p || {});
    if (IM.h && IM.h.lazyWatch) IM.h.lazyWatch();
    IM.renderNav();
    IM.layout();
  };
  IM.refresh = () => IM.renderPanel(false);
  // Aggiorna solo un pezzo del pannello (per esempio i risultati di una ricerca) e lascia com'è tutto il resto,
  // compreso il campo in cui si sta scrivendo: su iPhone ricreare il campo può chiudere la tastiera e far saltare il cursore.
  IM.refreshPart = (sel) => {
    const cur = top(), V = IM.V[cur.v], live = IM.$('#panel-body ' + sel);
    if (!V || !live) return; // nel frattempo si è cambiata pagina: niente da aggiornare
    const tpl = document.createElement('template');
    tpl.innerHTML = V.render(cur.p || {}).html;
    const fresh = tpl.content.querySelector(sel);
    if (!fresh) { IM.refresh(); return; }
    live.replaceWith(fresh);
    if (IM.h && IM.h.lazyWatch) IM.h.lazyWatch();
  };
  // mentre si scrive si aspetta una pausa di 120 ms prima di cercare (non a ogni tasto)
  const typingT = {};
  IM.typing = (k, fn, ms = 120) => { clearTimeout(typingT[k]); typingT[k] = setTimeout(fn, ms); };

  /* ---------- aperture con animazione della nave ---------- */
  IM.openStudio = (id, ev, opts = {}) => {
    const s = IM.studio(id); if (!s) return;
    S.ui.sel = id; S.ui.stab = opts.tab || 'artisti'; S.ui.wf = 'all'; S.ui.calArt = 'all';
    IM.map.select(id);
    IM.sfx('pop');
    const rel = Math.max(IM.map.rel(), 4.4);
    IM.map.sailTo({ lat: s.lat, lon: s.lon }, Math.min(rel, 6.5));
    const cur = top();
    IM.go('studio', { id }, { replace: cur.v === 'studio' || cur.v === 'artist' && opts.replace });
    IM.track('studio', id, ev);
    IM.track('region', s.region, ev);
    // pop-up: via l'anteprima; su desktop compare il carosello con gli studi qui vicino
    IM.pop.hidePeek();
    if (!IM.isMobile() && !S.ui.nbOff) setTimeout(() => { if (S.ui.sel === id) IM.pop.nearby({ mode: 'studio', id }); }, 900);
    else IM.pop.hideNearby();
  };
  IM.openRegion = (id, ev) => {
    IM.map.focusRegion(id);
    IM.go('region', { id }, { replace: top().v === 'region' });
    IM.track('region', id, ev);
  };
  IM.openArtist = (id, ev) => { IM.go('artist', { id }); IM.track('artist', id, ev); };
  IM.openTour = (id, ev) => { IM.go('tour', { id }); IM.track('tour', id, ev); };

  /* ---------- modali ---------- */
  let modalOnClose = null;
  IM.modal = (html, opts = {}) => {
    const root = IM.$('#modal-root');
    root.classList.toggle('again', root.classList.contains('open'));
    root.innerHTML = `<div class="modal-back" data-a="closeModal"></div><div class="modal ${opts.cls || ''}" role="dialog" aria-modal="true">${opts.noClose ? '' : `<button class="icon-btn modal-x" data-a="closeModal" aria-label="Chiudi">${IM.ico('x')}</button>`}${html}</div>`;
    root.classList.add('open');
    modalOnClose = opts.onClose || null;
    const f = root.querySelector('[autofocus]'); if (f) setTimeout(() => f.focus(), 60);
    return root.querySelector('.modal');
  };
  IM.closeModal = () => {
    const root = IM.$('#modal-root');
    if (!root.classList.contains('open')) return;
    root.classList.remove('open'); root.innerHTML = '';
    const cb = modalOnClose; modalOnClose = null; cb && cb();
  };
  IM.A.closeModal = () => IM.closeModal();

  /* ---------- layout: pannello laterale (desktop) / bottom sheet (mobile) ---------- */
  IM.isMobile = () => innerWidth < 900;
  IM.setSheet = (st) => { S.ui.sheet = st; const sh = IM.$('#sheet'); sh.classList.remove('clip', 'peek', 'half', 'full'); sh.classList.add(st); IM.layout(); };
  // scrive una variabile CSS solo se cambia: cambiare quelle della pagina ricalcola lo stile di tutto
  const setVar = (el, k, v) => { if (el.style.getPropertyValue(k) !== v) el.style.setProperty(k, v); };
  let panelT = 0;
  IM.layout = () => {
    const tb = IM.$('#topbar'), ch = IM.$('#chips'), sh = IM.$('#sheet'), nav = IM.$('#nav'), root = document.documentElement;
    if (!tb || !sh) return;
    const topH = tb.offsetHeight + ch.offsetHeight + 16;
    if (IM.isMobile()) {
      const navH = nav.offsetHeight;
      const full = innerHeight - topH - navH;
      const vis = S.ui.sheet === 'clip' ? 36 : S.ui.sheet === 'peek' ? 132 : S.ui.sheet === 'half' ? Math.round(full * 0.5) : full;
      // sul telefono il pannello è sempre alto quanto lo spazio intero e scorre su e giù (vedi #sheet nel CSS):
      // così aprirlo e chiuderlo non ricalcola ogni volta l'impaginazione di tutto il contenuto
      setVar(sh, '--full', full + 'px'); setVar(sh, '--vis', vis + 'px');
      setVar(root, '--sheet-vis', vis + 'px');
      // altezza del contenuto = parte visibile. Se cresce cambia subito; se cala aspetta la fine dello scorrimento,
      // altrimenti mentre il pannello scende si vedrebbe la pergamena vuota sotto il contenuto
      const panel = IM.$('#panel'), ph = Math.max(60, vis - Math.round(panel.getBoundingClientRect().top - sh.getBoundingClientRect().top));
      clearTimeout(panelT);
      if (ph >= (parseFloat(panel.style.height) || 0)) panel.style.height = ph + 'px';
      else panelT = setTimeout(() => { panel.style.height = ph + 'px'; }, 380);
      if (root.dataset.sheet !== S.ui.sheet) root.dataset.sheet = S.ui.sheet;
      IM.map.setInsets({ l: 0, t: topH, r: 0, b: navH + Math.min(vis, full * 0.55) });
    } else {
      sh.style.removeProperty('--vis'); sh.style.removeProperty('--full');
      clearTimeout(panelT); IM.$('#panel').style.removeProperty('height');
      IM.map.setInsets({ l: sh.offsetWidth + 28, t: topH, r: 64, b: 24 });
    }
  };
  function bindSheetDrag() {
    const sh = IM.$('#sheet'); let st = null;
    sh.addEventListener('pointerdown', (e) => {
      if (!IM.isMobile() || st) return;
      if (!e.target.closest('.sheet-handle, .panel-head')) return;
      if (e.target.closest('button')) return;
      const cs = getComputedStyle(sh);
      st = { id: e.pointerId, y: e.clientY, t: performance.now(), vis: parseFloat(cs.getPropertyValue('--vis')) || 300, full: parseFloat(cs.getPropertyValue('--full')) || innerHeight };
      sh.classList.add('dragging');
      // mentre si trascina il contenuto riempie tutto il pannello: tirandolo su si vede subito cosa c'è sotto
      const panel = IM.$('#panel'); clearTimeout(panelT);
      panel.style.height = Math.max(60, st.full - Math.round(panel.getBoundingClientRect().top - sh.getBoundingClientRect().top)) + 'px';
    });
    window.addEventListener('pointermove', (e) => {
      if (!st || e.pointerId !== st.id) return;
      // fin dove arriva il pannello: oltre resterebbe un buco sopra la barra in basso
      const v = IM.clamp(st.vis - (e.clientY - st.y), 30, st.full + 30);
      sh.style.setProperty('--vis', v + 'px');
    });
    // il sistema può rubare il gesto (notifiche, cambio app): il pannello torna dov'era invece di restare «appeso» al dito
    window.addEventListener('pointercancel', (e) => {
      if (!st || e.pointerId !== st.id) return;
      st = null; sh.classList.remove('dragging'); sh.style.removeProperty('--vis'); IM.setSheet(S.ui.sheet);
    });
    window.addEventListener('pointerup', (e) => {
      if (!st || e.pointerId !== st.id) return;
      sh.classList.remove('dragging');
      const dy = e.clientY - st.y, dt = performance.now() - st.t, v = dy / Math.max(1, dt);
      const order = ['clip', 'peek', 'half', 'full']; let i = order.indexOf(S.ui.sheet);
      // un tocco sulla linguetta: chiuso → basso → metà → tutto → metà
      if (Math.abs(dy) < 6) i = i === 3 ? 2 : i + 1;
      else if (v < -0.4 || dy < -80) i = Math.min(3, i + (dy < -260 ? 2 : 1));
      else if (v > 0.4 || dy > 80) i = Math.max(0, i - (dy > 260 ? 2 : 1));
      st = null; IM.setSheet(order[i]);
    });
  }

  /* ---------- barra superiore, filtri, navigazione ---------- */
  IM.renderCoins = () => { const c = IM.$('#coin-counter b'); if (c) c.textContent = S.game.coins; IM.$$('.coin-big span').forEach((s) => { s.textContent = S.game.coins; }); };
  IM.renderChrome = () => {
    isles();
    const role = IM.role(); const me = IM.me();
    const seed = me ? me.seed : 5;
    const online = IM.cloud && IM.cloud.on;
    const top = online ? (role === 'visitor' ? 'Ospite' : IM.cloud.isMod && IM.cloud.isMod() ? 'Moderatore' : IM.ROLE_LABEL[role]) : 'Navighi come';
    const label = online ? (role === 'visitor' ? 'Accedi' : IM.esc((me && me.name || '').split(' ')[0])) : IM.ROLE_LABEL[role];
    IM.$('#role-btn').innerHTML = `<span class="role-av">${role === 'visitor' ? IM.ico(online ? 'user' : 'flag') : me && IM.picUrl(me.pic) ? `<img src="${IM.esc(IM.picUrl(me.pic))}" alt="">` : IM.art.avatar(seed)}</span><span class="role-txt"><small>${top}</small>${label}</span>${IM.ico('down', 'tiny')}`;
    IM.$('#role-btn').setAttribute('aria-label', online ? (role === 'visitor' ? 'Accedi o registrati' : 'Il mio account') : 'Cambia ruolo demo');
    IM.renderCoins();
    IM.renderNav();
    if (IM.$('#chips')) IM.renderChips(); // il bottone «Fornitori» dipende dal ruolo
    IM.$('#sound-btn').innerHTML = IM.ico(IM.soundOn ? 'sound' : 'mute');
  };
  IM.badges = () => {
    const role = IM.role(), d = S.data;
    if (role === 'studio') {
      const sid = (IM.me() || {}).studioId;
      return d.threads.filter((t) => t.studioId === sid && t.unreadStudio).length + d.clientReqs.filter((r) => r.studioId === sid && r.status === 'nuova').length + IM.res.count() + d.notifs.filter((n) => n.userId === IM.userId() && !n.read).length;
    }
    if (role === 'admin') return d.requests.filter((r) => r.status === 'pending').length + IM.res.count() + d.tickets.filter((t) => t.status === 'aperto').length + d.reports.filter((r) => r.status === 'open').length
      + (d.shops || []).filter((s) => s.status === 'pending').length + (d.conventions || []).filter((c) => c.status === 'pending').length + (IM.school ? IM.school.pendingCount() : 0);
    if (role === 'shop' || role === 'organizer' || role === 'school') return d.notifs.filter((n) => n.userId === IM.userId() && !n.read).length;
    if (role === 'client' || false) return d.threads.filter((t) => t.clientId === IM.userId() && t.unreadClient).length + d.tickets.filter((t) => t.userId === IM.userId() && t.replies.length && t.unread).length + (IM.cloud && IM.cloud.on ? d.notifs.filter((n) => n.userId === IM.userId() && !n.read).length : 0);
    if (role === 'guest' || role === 'piercer' || role === 'resident') return d.notifs.filter((n) => n.userId === IM.userId() && !n.read).length;
    return 0;
  };
  IM.renderNav = () => {
    const role = IM.role();
    const meLabel = { visitor: 'Accedi', client: 'Profilo', studio: 'Bottega', guest: 'Plancia', resident: 'Plancia', piercer: 'Postazione', shop: 'Negozio', organizer: 'Convention', admin: 'Plancia', school: 'Scuola' }[role];
    const meIco = { visitor: 'user', client: 'user', studio: 'door', guest: 'camera', resident: 'camera', piercer: 'gem', shop: 'box', organizer: 'tent', admin: 'crown', school: 'scroll' }[role];
    const v = S.ui.stack[0].v;
    const b = IM.badges();
    const item = (id, ico, label, badge) => `<button class="nav-it ${v === id ? 'on' : ''}" data-a="nav" data-v="${id}">${IM.ico(ico)}<span>${label}</span>${badge ? `<i class="badge">${badge}</i>` : ''}</button>`;
    IM.$('#nav').innerHTML = item('explore', 'compass', 'Esplora') + item('agenda', 'calendar', 'Agenda', IM.cal ? IM.cal.badge() : 0) + item('guests', 'ship', 'Guest') + item('loot', 'chest', 'Bottino', 0) + item('log', 'scroll', 'Diario', IM.daily().chest ? '!' : (IM.idee ? IM.idee.newCount() : 0)) + item('me', meIco, meLabel, b);
  };
  IM.renderChips = () => {
    // Fila corta: cosa c'è adesso (walk-in, posti liberi, contest) e, per chi lavora nel settore, offerte, Isola, fornitori e piercing.
    // Il primo posto è di «Iscriviti ora» per chi è fuori e della Baia dei Pirati per i clienti; chi lavora nel settore ha la Baia in fondo.
    // Gli stili si cercano nella barra e la posizione è nel tasto a destra: qui compaiono solo quando sono attivi, per toglierli.
    const out = IM.role() === 'visitor', trade = !!(IM.inTrade && IM.inTrade()), bay = IM.baia ? IM.baia.chip() : '';
    const f = S.ui.filters, off = (a, t, l) => `<button class="chip on f-on" data-a="${a}"${t ? ` data-t="${IM.esc(t)}"` : ''} aria-label="Togli il filtro ${IM.esc(l)}">${IM.esc(l)} ${IM.ico('x')}</button>`;
    IM.$('#chips').innerHTML = `<div class="chips-row">
      ${out ? `<button class="chip join-chip" data-a="joinNow">${IM.ico('anchor')} Iscriviti ora</button>` : trade ? '' : bay}
      ${f.near && S.loc ? off('near', '', 'Vicino a ' + (S.loc.label === 'La tua posizione' ? 'te' : S.loc.label)) : ''}
      ${f.tags.map((t) => off('tag', t, t)).join('')}
      ${IM.wk ? IM.wk.chip() : ''}
      ${IM.pl ? IM.pl.chip() : ''}
      ${IM.isola ? IM.isola.chip() : ''}
      ${IM.canSeeShops && IM.canSeeShops() ? `<button class="chip spec shops-chip" data-a="shops">${IM.ico('box')} Fornitori</button>` : ''}
      ${IM.cat ? IM.cat.chip() : ''}
      ${IM.ct ? IM.ct.chip() : ''}
      ${IM.pc && trade ? `<button class="chip spec pc-chip ${f.piercing ? 'on' : ''}" data-a="pcFilter">💎 Piercing</button>` : f.piercing ? off('pcFilter', '', 'Piercing') : ''}
      ${trade ? bay : ''}
    </div>`;
  };

  /* ---------- posizione ---------- */
  // tag: cosa scrivere sul segnaposto. Vuoto = «Sei qui»
  IM.setLoc = (lat, lon, label, tag) => {
    S.loc = typeof tag === 'string' ? { lat, lon, label, tag } : { lat, lon, label };
    S.ui.filters.near = true;
    IM.map.setUser(lat, lon, S.loc.tag);
    const list = IM.applyFilters();
    IM.save();
    IM.root('explore');
    const near = IM.sorted(list).slice(0, 6);
    IM.map.fitPoints([{ lat, lon }].concat(near), { maxRel: 7 });
    IM.toast(`Posizione impostata: <b>${IM.esc(label)}</b>`, 'locate');
    S.ui.nbOff = false;
    setTimeout(() => IM.pop.nearby({ mode: 'loc' }), 700);
  };
  IM.locate = () => {
    if (!navigator.geolocation) return IM.chooseLoc();
    IM.toast('Cerco la tua posizione…', 'locate');
    navigator.geolocation.getCurrentPosition((pos) => {
      const { latitude: lat, longitude: lon } = pos.coords;
      if (!G.inItaly(lat, lon)) { IM.toast('Sembri fuori dall\'Italia: scegli una città.', 'info'); IM.chooseLoc(); return; }
      IM.setLoc(lat, lon, 'La tua posizione');
    }, () => IM.chooseLoc('Non riesco a leggere la posizione del dispositivo.'), { timeout: 7000, maximumAge: 600000 });
  };
  IM.chooseLoc = (why) => {
    IM.modal(`<div class="modal-hero">${IM.ico('locate', 'big')}</div><h3>Dove sei, marinaio?</h3>
      <p class="muted">${why ? IM.esc(why) + ' ' : ''}Scrivi la tua città o il tuo paese: lo useremo per mostrarti gli studi intorno a te. Resta solo su questo dispositivo.</p>
      <form data-form="loc" class="form">${IM.paesi.field('city')}
      <button class="btn primary big" type="submit">${IM.ico('check')} Usa questo posto</button></form>`, { cls: 'narrow' });
  };
  IM.F.loc = (f) => { const c = IM.paesi.read(f.city); if (!c) return; IM.closeModal(); IM.setLoc(c.lat, c.lon, c.name + (c.prov ? ` (${c.prov})` : '')); };

  /* ---------- azioni globali ---------- */
  Object.assign(IM.A, {
    back: () => IM.back(),
    nav: (el) => {
      const v = el.dataset.v; IM.sfx('click');
      IM.root(v);
      if (v === 'explore') { IM.applyFilters(); if (IM.isMobile()) IM.setSheet('full'); } // «Esplora» si apre tutta; la mappa si rivede abbassando il pannello o toccando il logo
      if (IM.isMobile() && (S.ui.sheet === 'peek' || S.ui.sheet === 'clip')) IM.setSheet('half');
    },
    home: () => { IM.root('explore'); if (IM.isMobile() && S.ui.sheet !== 'clip') IM.setSheet('peek'); IM.map.home(); IM.pop.hideNearby(); IM.pop.hidePeek(); },
    tag: (el, ev) => IM.toggleTag(el.dataset.t, ev),
    near: () => {
      const f = S.ui.filters;
      if (f.near) { f.near = false; IM.applyFilters(); IM.renderPanel(); return; }
      if (S.loc) { f.near = true; IM.setLoc(S.loc.lat, S.loc.lon, S.loc.label, S.loc.tag); } else IM.locate();
    },

    clearFilters: () => { S.ui.filters = { tags: [], near: false, radius: S.ui.filters.radius, chat: false, q: '' }; IM.$('#q').value = ''; IM.applyFilters(); IM.renderPanel(); },
    radius: (el) => { S.ui.filters.radius = +el.dataset.r; IM.applyFilters(); IM.renderPanel(); if (S.loc) { const near = IM.sorted(IM.filtered()).slice(0, 8); IM.map.fitPoints([S.loc].concat(near), { maxRel: 7 }); } },
    locate: () => IM.locate(),
    chooseLoc: () => IM.chooseLoc(),
    zoomIn: () => IM.map.zoomBy(1.8),
    zoomOut: () => IM.map.zoomBy(1 / 1.8),
    homeMap: () => IM.map.home(),
    sound: () => { IM.soundOn = !IM.soundOn; S.game.sound = IM.soundOn; IM.save(); IM.renderChrome(); IM.sfx('pop'); },
    studio: (el, ev) => IM.openStudio(el.dataset.id, ev),
    region: (el, ev) => IM.openRegion(el.dataset.id, ev),
    artist: (el, ev) => IM.openArtist(el.dataset.id, ev),
    tour: (el, ev) => IM.openTour(el.dataset.id, ev),
    sheet: () => IM.setSheet(S.ui.sheet === 'full' ? 'half' : 'full')
  });

  /* ---------- ricerca con suggerimenti ---------- */
  function suggest(q) {
    const box = IM.$('#suggest');
    const n = IM.norm(q.trim());
    if (n.length < 2) { box.innerHTML = ''; box.classList.remove('open'); return; }
    const res = [];
    const nn = n.replace(/^@/, '');
    // i tatuatori: per nome, nome d'arte o nome sui social. Accanto c'è una loro foto
    const arts = S.data.artists.filter((a) => a.status === 'approved' && (a.guest || IM.studio(a.studioId))).filter((a) => IM.norm([a.name, a.alias, a.insta, a.tiktok].filter(Boolean).join(' ')).includes(nn)).slice(0, 6);
    arts.forEach((a) => { const s = a.studioId ? IM.studio(a.studioId) : null, w = IM.worksOfArtist(a.id)[0]; res.push({ k: 'artist', id: a.id, t: a.name + (a.alias ? ` «${a.alias}»` : ''), s: (a.kind === 'piercer' ? 'Piercer' : 'Tatuatore') + (s ? ` · ${s.name}, ${s.city}` : ' · guest' + (a.from ? `, ${a.from}` : '')), pic: w ? IM.art.tattoo(w) : IM.picUrl(a.pic) ? `<img src="${IM.esc(IM.picUrl(a.pic))}" alt="">` : IM.art.avatar(a.seed) }); });
    IM.visibleStudios().forEach((s) => { if (IM.norm(s.name).includes(n)) res.push({ k: 'studio', id: s.id, t: s.name, s: s.city, ico: 'door' }); });

    G.REGIONS.forEach((rg) => { if (IM.norm(rg.name).includes(n)) res.push({ k: 'region', id: rg.id, t: rg.name, s: 'Regione', ico: 'map' }); });
    // città e paesi: l'elenco dei comuni si scarica alla prima ricerca, poi i suggerimenti si completano da soli
    IM.paesi.search(q, 5).forEach((c) => { const m = IM.visibleStudios().filter((s) => s.city === c.name && s.region === c.region).length; res.push({ k: 'city', id: IM.paesi.label(c), t: IM.paesi.label(c), s: G.regionById(c.region).name + (m ? ` · ${m} ${m === 1 ? 'studio' : 'studi'}` : ''), ico: 'pin' }); });
    if (!IM.paesi.ready()) IM.paesi.load().then(() => { const i = IM.$('#q'); if (i.value === q && document.activeElement === i) suggest(q); }).catch(() => {});
    IM.allTags().forEach(([t, c]) => { if (IM.norm(t).includes(n.replace('#', ''))) res.push({ k: 'tag', id: t, t, s: c + ' studi', ico: 'hash' }); });
    box.innerHTML = res.slice(0, 9).map((r) => `<button class="sug" data-a="sug" data-k="${r.k}" data-id="${IM.esc(r.id)}">${r.pic ? `<i class="sug-pic">${r.pic}</i>` : IM.ico(r.ico)}<span><b>${IM.esc(r.t)}</b><small>${IM.esc(r.s || '')}</small></span></button>`).join('') ||
      `<div class="sug none">Nessun risultato per «${IM.esc(q)}»</div>`;
    box.classList.add('open');
  }
  IM.A.sug = (el, ev) => {
    const k = el.dataset.k, id = el.dataset.id;
    IM.$('#suggest').classList.remove('open');
    IM.$('#q').blur();
    if (k === 'studio') IM.openStudio(id, ev);
    else if (k === 'artist') IM.openArtist(id, ev);
    else if (k === 'region') IM.openRegion(id, ev);
    else if (k === 'tag') { IM.$('#q').value = ''; IM.toggleTag(id, ev); }
    else if (k === 'city') {
      const c = IM.paesi.resolve(id); if (!c) return;
      // un paese senza studi: si mostrano i più vicini
      if (!IM.visibleStudios().some((s) => s.city === c.name && s.region === c.region)) { IM.$('#q').value = ''; S.ui.filters.q = ''; IM.setLoc(c.lat, c.lon, id, c.name); return; }
      S.ui.filters.q = c.name; IM.$('#q').value = c.name;
      IM.applyFilters(); IM.root('explore'); IM.map.flyTo({ lat: c.lat, lon: c.lon }, c.big ? 5 : 14);
    }
  };

  /* ---------- delega degli eventi ---------- */
  function bindEvents() {
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-a]');
      if (!el || el.closest('#mapsvg')) return;
      if (el.tagName === 'A' && !el.dataset.keep) e.preventDefault();
      const fn = IM.A[el.dataset.a];
      if (fn) fn(el, e);
    });
    document.addEventListener('input', (e) => { const el = e.target.closest('[data-in]'); if (el && IM.IN[el.dataset.in]) IM.IN[el.dataset.in](el, e); });
    document.addEventListener('change', (e) => { const el = e.target.closest('[data-ch]'); if (el && IM.IN[el.dataset.ch]) IM.IN[el.dataset.ch](el, e); });
    document.addEventListener('submit', (e) => {
      const f = e.target.closest('form[data-form]'); if (!f) return;
      e.preventDefault();
      const fn = IM.F[f.dataset.form]; if (fn) fn(f.elements, e, f);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { if (IM.$('#modal-root').classList.contains('open')) IM.closeModal(); else IM.$('#suggest').classList.remove('open'); }
    });
    const q = IM.$('#q');
    q.addEventListener('input', () => suggest(q.value));
    q.addEventListener('focus', () => suggest(q.value));
    q.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { S.ui.filters.q = q.value.trim(); IM.$('#suggest').classList.remove('open'); q.blur(); const one = S.data.artists.find((a) => a.status === 'approved' && IM.norm(q.value.trim()) && [a.name, a.alias, a.insta].some((x) => x && IM.norm(x) === IM.norm(q.value.trim()).replace(/^@/, ''))); if (one) { S.ui.filters.q = ''; IM.openArtist(one.id, e); return; } const list = IM.applyFilters(); IM.root('explore'); if (list.length) IM.map.fitPoints(list, { maxRel: 6 }); }
    });
    document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.search')) IM.$('#suggest').classList.remove('open'); });
    let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { IM.setSheet(S.ui.sheet); }, 120); });
  }

  /* ---------- orologio del lampeggio ----------
     Tutto ciò che lampeggia (convention, walk-in, scritte LIVE) segue questo orologio: data-ph su <html> cambia
     4 volte al secondo (i cerchi "radar") e .bk resta accesa mezzo secondo ogni secondo (i colori). Sono pochi
     piccoli ridisegni al secondo, al posto delle animazioni CSS infinite che costringevano il telefono a
     ridisegnare tutta la mappa 60 volte al secondo (ed era la causa principale del ritardo ai tocchi). */
  IM.blink = (() => {
    const root = document.documentElement, RM = window.matchMedia('(prefers-reduced-motion: reduce)');
    let ph = 0, id = 0;
    const tick = () => { ph = (ph + 1) & 3; root.dataset.ph = ph; root.classList.toggle('bk', ph >= 2); };
    const run = () => {
      clearInterval(id); id = 0;
      if (!document.hidden && !RM.matches) id = setInterval(tick, 250);
      else { delete root.dataset.ph; root.classList.remove('bk'); }
    };
    document.addEventListener('visibilitychange', run);
    if (RM.addEventListener) RM.addEventListener('change', run);
    run();
    return { run };
  })();

  /* ---------- avvio ---------- */
  IM.start = async () => {
    if (IM.cloud && IM.cloud.on) { try { await IM.cloud.boot(); } catch (e) { return; } } // versione online
    else IM.load();
    document.documentElement.style.setProperty('--paper', `url(${IM.paperTexture()})`);
    document.body.insertAdjacentHTML('afterbegin', IM.art.defs());
    IM.$('#compass').innerHTML = IM.art.compass();
    if (innerWidth < 560) IM.$('#q').placeholder = 'Cerca'; // sul telefono il testo lungo verrebbe tagliato
    IM.$$('[data-ico]').forEach((el) => { el.innerHTML = IM.ico(el.dataset.ico); });
    IM.$('#chest-fab').innerHTML = IM.art.chest() + '<i class="badge">!</i>';
    IM.$('#logo-ico').innerHTML = IM.art.logo();
    IM.map.init(IM.$('#map'), {
      studio: (id, ev) => IM.openStudio(id, ev),
      region: (id, ev) => IM.openRegion(id, ev),
      bottle: (id, ev) => IM.openBottle(id, ev),
      treasure: (id, ev) => IM.findTreasure(ev),
      isle: () => { if (IM.A.isola) IM.A.isola(); },
      bay: () => { if (IM.A.baia) IM.A.baia(); },
      ship: (id, ev) => { IM.sfx('arr'); IM.toast(IM.pick(Math.random, ['Arrr! Dove si salpa, capitano?', 'Yo-ho-ho! Tocca un puntino arancione e ti ci porto.', 'La ciurma è pronta. Scegli uno studio!']), 'ship'); },
      creature: (id, ev) => { IM.sfx('splash'); IM.toast({ kraken: 'Il Kraken saluta con 8 braccia (e 0 tatuaggi… per ora).', serpent: 'Il serpente di mare cerca un tatuatore #japanese.', whale: 'Lo sapevi? Nel Mar Ligure c\'è il Santuario Pelagos, rifugio di balene e delfini.' }[id], 'sparkle'); },
      tourstop: (i) => IM.V.tour && IM.V.tour.goStop && IM.V.tour.goStop(+i),
      conv: (id) => IM.conv.open(id),
      // studi così vicini che i puntini non si possono dividere: si sceglie dall'elenco
      group: (ids) => {
        const l = ids.map(IM.studio).filter(Boolean), towns = Array.from(new Set(l.map(IM.paesi.of)));
        IM.modal(`<h3>${IM.ico('pin')} ${l.length} studi ${towns.length === 1 ? 'a ' + IM.esc(towns[0]) : 'in questo punto'}</h3><div class="grp-list">${l.map((s) => IM.h.studioCard(s).replace('data-a="studio"', 'data-a="grpStudio"')).join('')}</div>`, { cls: 'narrow' });
      },
      background: () => { IM.$('#suggest').classList.remove('open'); },
      // bolla sopra al puntino: foto del primo tatuatore, quanti altri, distanza o artisti
      bubble: (s) => {
        const arts = IM.artistsOf(s.id), d = IM.dist(s);
        const first = arts[0] ? arts[0].name.split(' ')[0] : s.city;
        const guest = IM.guestsAt(s.id).some((x) => IM.stopStatus(x.st) === 'now');
        return { seeds: arts.map((a) => a.seed), guest, sub: first + (d != null ? ' · ' + IM.fmtKm(d) : arts.length > 1 ? ` · ${arts.length} tatuatori` : '') };
      },
      hover: (id) => IM.pop.hover(id),
      unhover: (now) => IM.pop.unhover(now),
      camera: () => IM.pop.onCam()
    });
    IM.pop.init();
    bindEvents();
    bindSheetDrag();
    IM.renderChrome();
    IM.applyFilters();
    if (S.loc) IM.map.setUser(S.loc.lat, S.loc.lon, S.loc.tag);
    IM.refreshExtras();
    IM.conv.init();
    IM.rotta.init();
    IM.wk.init();
    if (IM.cat) IM.cat.init();
    if (IM.staff) IM.staff.init();
    if (IM.ct) IM.ct.init();
    IM.setSheet(IM.isMobile() ? 'peek' : 'half');
    IM.root('explore');
    IM.map.home();
    IM.splash();
    if (IM.cloud && IM.cloud.on) IM.cloud.afterStart();
    if (IM.qr) { IM.qr.init(); IM.qr.loadRanks().then(() => IM.applyFilters()).catch(() => {}); }
    if (IM.tm) IM.tm.init();
    if (IM.push) IM.push.init();
  };
  document.addEventListener('DOMContentLoaded', IM.start);
})(window.IM);
