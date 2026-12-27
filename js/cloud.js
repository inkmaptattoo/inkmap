/* InkyRoad — versione online: account veri, database Supabase, foto e aggiornamenti in tempo reale.
   Si accende solo se js/config.js contiene l'indirizzo e la chiave pubblica di un progetto Supabase;
   se è vuoto l'app resta la demo che salva tutto nel browser.

   Come funziona: all'avvio scarica dal database tutto quello che l'account può vedere e lo mette in
   S.data, come nella demo. Ogni volta che l'app salva (IM.save), qui si confronta S.data con l'ultima
   copia sincronizzata e si mandano al database solo i contenuti cambiati. I permessi veri (chi può
   leggere o cambiare cosa) li decide il database: vedi supabase/schema.sql. */
'use strict';
(function (IM) {
  const CFG = IM.CLOUD || {};
  const S = IM.S, h = IM.h;
  const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.min.js';
  const COLS = ['studios', 'artists', 'works', 'posts', 'requests', 'threads', 'clientReqs', 'tickets', 'reports', 'log', 'notifs', 'bookings', 'closures', 'conventions', 'shops', 'gifts', 'contests', 'entries', 'market', 'schools', 'schoolReqs'];
  const DEMO_COLS = ['studios', 'artists', 'works', 'posts', 'bookings', 'closures', 'conventions'];
  const APPEND = { threads: 'messages', tickets: 'replies' }; // liste a cui scrivono in due: si uniscono, non si sovrascrivono
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const uu = (x) => (typeof x === 'string' && UUID.test(x) ? x : null);
  const D = () => S.data;
  const C = IM.cloud = { on: !!(CFG.url && CFG.key), user: null, profile: null, crew: null };
  if (!C.on) return;

  let sb = null, me = null, gameJson = '', loadedAt = Date.now(), leaving = false; // leaving: account appena eliminato, niente più salvataggi
  const snap = {}; // col → Map(id → JSON dell'ultima versione sincronizzata)
  const snapOf = (col) => snap[col] || (snap[col] = new Map());

  /* ---------- piccole utilità ---------- */
  const readLocal = (k) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  const writeLocal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* niente */ } };
  const here = () => location.origin + location.pathname;
  // link arrivato per email (password dimenticata): lo riconosco prima che supabase-js lo consumi
  const urlAuth = (() => {
    const hp = new URLSearchParams((location.hash || '').replace(/^#/, '')), qp = new URLSearchParams(location.search);
    const get = (k) => hp.get(k) || qp.get(k);
    return { recovery: get('type') === 'recovery', error: get('error_code') || get('error') || '' };
  })();
  let recovering = urlAuth.recovery, uiReady = false;
  // nell'app il moderatore usa la Plancia come il Capitano; i poteri in più del proprietario li decide il database
  // il piercer non ancora collegato a uno studio usa l'area cliente, con la sua richiesta in evidenza
  // un tatuatore è guest; se il suo profilo è in uno studio diventa «resident» (lo vede boot, dopo aver letto i dati)
  const ROLE_OF = (P) => (P.role === 'tattoo' ? (P.artist_id ? 'guest' : 'client') : P.role === 'staff' ? 'studio' : P.role === 'piercer' && !P.artist_id ? 'client' : P.role === 'mod' ? 'admin' : P.role);
  const ROLE_NAME = { client: 'Cliente', tattoo: 'Tatuatore', studio: 'Titolare di studio', staff: 'Staff di uno studio', guest: 'Guest artist', piercer: 'Piercer', shop: 'Negozio di materiale', organizer: 'Organizzatore di convention', mod: 'Moderatore', admin: 'Capitano (proprietario)' };
  const KINDS = ['tattoo', 'piercer', 'shop', 'organizer']; // tipi di account che si scelgono da soli alla registrazione (oltre a cliente)
  const kindOf = (k) => (KINDS.includes(k) ? k : 'client');
  C.ROLE_NAME = ROLE_NAME;
  const isStaff = () => !!C.profile && (C.profile.role === 'admin' || C.profile.role === 'mod');
  C.isOwner = () => !!C.profile && C.profile.role === 'admin';
  C.isMod = () => !!C.profile && C.profile.role === 'mod';
  C.uid = () => me;

  const ERRS = [
    [/invalid login|invalid credentials/i, 'Email o password sbagliate.'],
    [/already registered|already been registered|already exists/i, 'C\'è già un account con questa email: prova ad accedere.'],
    [/password should|weak password|at least 6/i, 'La password deve avere almeno 6 caratteri.'],
    [/rate limit|too many|security purposes/i, 'Troppi tentativi ravvicinati: aspetta un minuto e riprova.'],
    [/email not confirmed/i, 'Devi prima confermare l\'email: cerca il messaggio di Supabase nella posta (anche nello spam).'],
    [/invalid.*email|unable to validate email|email address .* is invalid/i, 'L\'email non sembra valida.'],
    [/signups? not allowed|signup is disabled/i, 'Le registrazioni sono chiuse in questo momento.'],
    [/failed to fetch|network|load failed/i, 'Connessione assente: controlla internet e riprova.'],
    [/auth session missing|link is invalid or has expired|token has expired or is invalid|otp_expired/i, 'Il link è scaduto o è già stato usato: chiedine uno nuovo da «Ho dimenticato la password».'],
    [/different from the old|same password/i, 'La nuova password deve essere diversa da quella vecchia.']
  ];
  const errText = (e) => { const m = (e && (e.message || e.error_description || e.msg)) || String(e); const hit = ERRS.find(([re]) => re.test(m)); return hit ? hit[1] : 'Qualcosa è andato storto: ' + m; };

  /* ---------- schermata di caricamento ---------- */
  const bootUI = (html) => {
    let el = IM.$('#boot');
    if (!el) { document.body.insertAdjacentHTML('beforeend', '<div id="boot" role="status"></div>'); el = IM.$('#boot'); }
    if (html === null) { el.classList.add('gone'); setTimeout(() => el.remove(), 500); return; }
    el.innerHTML = `<div class="boot-card">${html}</div>`;
  };
  const bootWait = (msg) => bootUI(`<div class="boot-ship">${IM.art.logo()}</div><b>${IM.esc(msg)}</b><span class="boot-dots"><i></i><i></i><i></i></span>`);
  const bootFail = (title, why) => bootUI(`<div class="boot-ship">⚓</div><b>${IM.esc(title)}</b><p>${why}</p><button class="btn primary big" onclick="location.reload()">Riprova</button>`);

  const loadLib = () => new Promise((res, rej) => {
    if (window.supabase && window.supabase.createClient) return res();
    const s = document.createElement('script');
    s.src = LIB; s.integrity = 'sha384-7i/4BYWz4Mn+lJfg2HWfEPfZQ7tmFKF3CTSKlXBpxWjNlLjcg+T6smpHG4gLmU1u'; s.crossOrigin = 'anonymous'; s.onload = () => res(); s.onerror = () => rej(new Error('failed to fetch supabase-js'));
    document.head.appendChild(s);
  });

  /* ---------- da contenuto dell'app a riga del database ---------- */
  const ROW = {
    studios: (r) => ({ uid: uu(r.ownerId), studio_id: r.id, status: r.suspended ? 'suspended' : (r.status || 'approved') }),
    artists: (r) => ({ uid: uu(r.userId), studio_id: r.studioId || null, artist_id: r.id, status: r.status || 'approved' }),
    works: (r) => ({ studio_id: r.studioId || null, artist_id: r.artistId || null, status: r.status || 'approved' }),
    posts: (r) => ({ studio_id: r.studioId || null }),
    requests: (r) => ({ uid: uu(r.uid), status: r.status || 'pending' }),
    threads: (r) => ({ uid: uu(r.clientId), studio_id: r.studioId || null }),
    clientReqs: (r) => ({ uid: uu(r.clientId), studio_id: r.studioId || null }),
    bookings: (r) => ({ uid: uu(r.clientId), studio_id: r.studioId || null, artist_id: r.artistId || null, status: r.status || null }),
    closures: (r) => ({ studio_id: r.studioId || null }),
    tickets: (r) => ({ uid: uu(r.userId), status: r.status || null }),
    reports: (r) => ({ uid: uu(r.uid) }),
    notifs: (r) => ({ uid: uu(r.userId) }),
    log: () => ({}),
    conventions: (r) => ({ uid: uu(r.ownerId), status: r.status || 'approved' }),
    shops: (r) => ({ uid: uu(r.ownerId), status: r.status || 'pending' }),
    gifts: (r) => ({ uid: uu(r.uid), studio_id: r.studioId || null, artist_id: r.artistId || null }),
    contests: (r) => ({ status: r.status || 'active' }),
    entries: (r) => ({ uid: uu(r.uid), studio_id: r.studioId || null, artist_id: r.artistId || null, status: r.status || 'pending' }),
    market: (r) => ({ uid: uu(r.uid), status: r.status || 'pending' }),
    schools: (r) => ({ uid: uu(r.ownerId), status: r.status || 'approved' }),
    schoolReqs: (r) => ({ status: r.status || 'new' })
  };
  const clean = (r) => JSON.parse(JSON.stringify(r, (k, v) => (k && k[0] === '_' ? undefined : v)));
  const rowOf = (col, r) => Object.assign({ col, id: r.id, data: clean(r), uid: null, studio_id: null, artist_id: null, status: null }, ROW[col](r));

  // stesse regole del database, solo per non provare scritture che verrebbero rifiutate
  const myStudioId = () => (C.profile && C.profile.role === 'studio' ? C.profile.studio_id : null);
  const myArtistId = () => (C.profile && ['guest', 'piercer', 'tattoo'].includes(C.profile.role) ? C.profile.artist_id : null);
  // staff di uno studio (shop manager, assistente): lo studio, solo se ha quel permesso
  const staffSid = (p) => (C.profile && C.profile.role === 'staff' && (!p || !!(C.profile.staff_perms || {})[p]) ? C.profile.studio_id : null);
  const staffMay = (col, r, isNew) => {
    switch (col) {
      case 'studios': return !isNew && !!staffSid() && r.id === staffSid();
      case 'works': case 'posts': return !!staffSid('posts') && r.studioId === staffSid('posts');
      case 'closures': case 'bookings': return !!staffSid('agenda') && r.studioId === staffSid('agenda');
      case 'threads': case 'clientReqs': return !!staffSid('chat') && r.studioId === staffSid('chat');
      default: return false;
    }
  };
  const mayWrite = (col, r, isNew) => {
    if (!me || !C.profile) return false;
    if (isStaff()) return true;
    if (staffMay(col, r, isNew)) return true;
    const st = myStudioId(), ar = myArtistId();
    switch (col) {
      case 'studios': return !isNew && r.ownerId === me;
      case 'artists': return (!!st && r.studioId === st) || (!isNew && r.userId === me);
      case 'works': return (!!st && r.studioId === st) || (!!ar && r.artistId === ar);
      case 'posts': case 'closures': return !!st && r.studioId === st;
      case 'threads': case 'clientReqs': case 'bookings': return r.clientId === me || (!!st && r.studioId === st) || (!!ar && r.artistId === ar);
      case 'tickets': return r.userId === me;
      case 'requests': case 'reports': return r.uid === me;
      case 'notifs': return isNew || r.userId === me;
      case 'shops': return C.profile.role === 'shop' && r.ownerId === me;
      case 'conventions': return C.profile.role === 'organizer' && r.ownerId === me;
      case 'entries': return isNew && ((!!st && r.studioId === st) || (!!ar && r.artistId === ar));
      case 'market': return isNew ? !!(IM.isola && IM.isola.canSell && IM.isola.canSell()) : r.uid === me;
      case 'schools': return !isNew && C.profile.role === 'school' && r.ownerId === me;
      default: return false; // i dobloni donati (gifts) li scrive solo il database
    }
  };
  const mayDelete = (col, r) => {
    if (!me || !C.profile) return false;
    if (isStaff()) return true;
    if (['works', 'posts', 'closures'].includes(col) && staffMay(col, r, false)) return true;
    const st = myStudioId(), ar = myArtistId();
    if (['artists', 'works', 'posts', 'closures'].includes(col) && st && r.studioId === st) return true;
    if (col === 'works' && ar && r.artistId === ar) return true;
    if (col === 'entries' && ((st && r.studioId === st) || (ar && r.artistId === ar))) return true;
    if ((col === 'shops' || col === 'conventions') && r.ownerId === me) return true;
    if (col === 'market' && r.uid === me) return true;
    return col === 'notifs' && r.userId === me;
  };

  /* ---------- caricamento ---------- */
  const sanitize = (d) => {
    // se uno studio è stato cancellato, nascondo quello che lo cita (solo in questa copia)
    const ids = new Set(d.studios.map((s) => s.id));
    const ok = (sid) => !sid || ids.has(sid);
    ['threads', 'clientReqs', 'bookings', 'closures', 'posts'].forEach((c) => { d[c] = d[c].filter((r) => ok(r.studioId)); });
    d.artists = d.artists.filter((a) => a.guest || ok(a.studioId));
    const aids = new Set(d.artists.map((a) => a.id));
    d.works = d.works.filter((w) => ok(w.studioId) && (!w.artistId || aids.has(w.artistId)));
    d.bookings = d.bookings.filter((b) => !b.artistId || aids.has(b.artistId));
    d.artists.forEach((a) => (a.tour || []).forEach((st) => { if (st.studioId && !ids.has(st.studioId)) st.studioId = null; }));
    d.conventions.forEach((c) => { c.artistIds = (c.artistIds || []).filter((x) => aids.has(x)); });
    d.studios.forEach((s) => { if (!Array.isArray(s.tags)) s.tags = []; if (!s.hours) s.hours = { days: [2, 3, 4, 5, 6], from: '10:00', to: '19:00' }; });
    d.tickets.forEach((t) => { if (!Array.isArray(t.replies)) t.replies = []; });
    d.threads.forEach((t) => { if (!Array.isArray(t.messages)) t.messages = []; });
  };
  const busyRow = (b) => ({ id: b.id, studioId: b.studio_id, artistId: b.artist_id, date: b.day, time: b.start_time, dur: b.dur, status: b.status, kind: b.kind || 'small', clientId: null, clientName: 'Occupato', note: '', t: 0, _ro: 1 });

  /* Tutto quello che arriva dal database può averlo scritto chiunque: tolgo i caratteri con cui si può infilare
     del codice nella pagina (< > e le virgolette dritte diventano ‹ › e ”). Vale per ogni testo, anche annidato. */
  const DIRTY = /[<>"]/, SWAP = { '<': '‹', '>': '›', '"': '”' };
  const scrub = C.scrub = (v) => {
    if (typeof v === 'string') return DIRTY.test(v) ? v.replace(/[<>"]/g, (c) => SWAP[c]) : v;
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) v[i] = scrub(v[i]); return v; }
    if (v && typeof v === 'object') { Object.keys(v).forEach((k) => { if (DIRTY.test(k)) delete v[k]; else v[k] = scrub(v[k]); }); }
    return v;
  };
  const loadAll = async () => {
    const d = { users: {} };
    COLS.forEach((c) => { d[c] = []; });
    const N = 1000;
    for (let from = 0; ; from += N) {
      const { data, error } = await sb.from('docs').select('col,id,data').order('col').order('id').range(from, from + N - 1);
      if (error) throw error;
      data.forEach((row) => { if (d[row.col] && row.data) { const r = scrub(row.data); r.id = scrub(row.id); d[row.col].push(r); } });
      if (data.length < N) break;
    }
    const { data: busy } = await sb.rpc('busy_slots');
    if (busy) { const have = new Set(d.bookings.map((b) => b.id)); busy.forEach((b) => { if (!have.has(b.id)) d.bookings.push(busyRow(b)); }); }
    sanitize(d);
    COLS.forEach((c) => { const m = snapOf(c); m.clear(); d[c].forEach((r) => { if (!r._ro) m.set(r.id, JSON.stringify(r)); }); });
    return d;
  };
  let photoPing = 0;
  /* richieste dei tatuatori agli studi: tabella a parte (supabase/tatuatori-studio.sql) */
  C.loadJoins = async () => {
    if (!me) return;
    const { data, error } = await sb.from('studio_joins').select('uid,studio_id,data,status,note,t');
    if (error) { console.warn('InkyRoad: richieste agli studi', error.message); return; }
    D().joins = (data || []).map((r) => Object.assign({}, scrub(r.data), { uid: r.uid, studioId: scrub(r.studio_id), status: r.status, note: scrub(r.note), t: Date.parse(r.t) || Date.now() }));
    if (uiReady) { IM.renderChrome(); C.softRefresh(); }
  };
  // rilegge tutto: dopo che un tatuatore entra, esce o cambia studio si spostano profilo, foto e appuntamenti
  C.reload = async () => {
    await C.sync();
    const d = await loadAll(); d.users = D().users; d.joins = D().joins; S.data = d;
    await C.loadJoins();
    checkPlace();
    if (C.crew && isStaff()) await C.loadCrew();
    IM.applyFilters(); IM.renderChrome(); C.softRefresh();
  };
  // sono entrato in uno studio o ne sono uscito: la mia area cambia
  const checkPlace = () => {
    const a = C.profile && ['tattoo', 'guest'].includes(C.profile.role) ? IM.artist(C.profile.artist_id) : null; if (!a || C.place === undefined) return;
    const now = a.studioId || ''; if (now === C.place) return; C.place = now;
    const s = now && IM.studio(now);
    IM.sfx(now ? 'level' : 'pop'); if (now) IM.confetti({ n: 120 });
    IM.modal(`<div class="modal-hero emoji bounce">${now ? '✒️' : '⛵'}</div><h3 class="pirate center">${now ? 'Sei nella ciurma!' : 'Sei di nuovo guest'}</h3><p class="center">${now ? `Ora lavori da <b>${IM.esc(s ? s.name : 'uno studio')}</b>.` : 'Non lavori più in uno studio. Profilo, foto e dobloni restano tuoi.'}</p>
      <button class="btn primary big block" data-a="cloudReload">${IM.ico('anchor')} Apri la mia plancia</button>`, { cls: 'narrow', noClose: true });
  };
  C.joinCall = async (fn, args) => { await C.sync(); await rpcOrThrow(fn, args); if (fn === 'join_ask' || fn === 'join_cancel') await C.loadJoins(); else await C.reload(); };
  C.refreshBusy = async () => {
    const { data: busy } = await sb.rpc('busy_slots'); if (!busy) return;
    const bs = D().bookings, have = new Set(bs.filter((b) => !b._ro).map((b) => b.id));
    for (let i = bs.length - 1; i >= 0; i--) if (bs[i]._ro) bs.splice(i, 1);
    busy.forEach((b) => { if (!have.has(b.id)) bs.push(busyRow(b)); });
  };

  const userOf = (P) => ({ id: P.id, role: ROLE_OF(P), name: P.name, seed: P.seed, pic: P.pic || undefined, studioId: P.studio_id, artistId: P.artist_id, email: P.email, pro: P.role === 'tattoo' && !P.artist_id, pierc: P.role === 'piercer' && !P.artist_id, staff: P.role === 'staff' ? { kind: P.staff_kind || 'assistant', perms: Object.assign({}, P.staff_perms || {}), since: P.staff_since ? Date.parse(P.staff_since) : Date.now() } : undefined, learn: P.learn || undefined, schoolId: P.school_id || undefined });
  // l'email non si legge dalla tabella dei profili: la propria è nell'accesso, quelle degli altri le vede solo
  // il proprietario, con la funzione crew_emails
  const PCOLS = 'id,name,role,studio_id,artist_id,seed,game,created_at,staff_kind,staff_perms,staff_since,learn,school_id,pic,pic_new';
  const loadProfile = async () => {
    let { data: P, error } = await sb.from('profiles').select(PCOLS).eq('id', me).maybeSingle();
    if (error) throw error;
    if (!P) {
      // il profilo non c'è (account creato prima del database): lo creo adesso
      const meta = (C.user && C.user.user_metadata) || {};
      const ins = await sb.from('profiles').insert({ id: me, email: C.user.email, name: (meta.name || C.user.email.split('@')[0]).slice(0, 40), role: kindOf(meta.kind) }).select(PCOLS).single();
      if (ins.error) throw ins.error;
      P = ins.data;
    }
    P.name = scrub(P.name); P.email = (C.user && C.user.email) || '';
    C.profile = P;
    return P;
  };

  /* ---------- avvio ---------- */
  C.boot = async () => {
    bootWait('Issiamo le vele…');
    try {
      await loadLib();
      sb = C.sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } });
      // in ascolto subito: il segnale «nuova password» parte mentre supabase-js legge il link
      sb.auth.onAuthStateChange((ev) => {
        if (ev === 'PASSWORD_RECOVERY') { recovering = true; if (uiReady) setTimeout(() => newPwModal(true), 300); }
        else if (ev === 'SIGNED_OUT' && me) setTimeout(() => location.reload(), 50);
      });
      const { data: { session } } = await sb.auth.getSession();
      // tolgo dall'indirizzo i codici del link, così un ricaricamento non li riusa
      if (/access_token|error_code|error=|type=/.test(location.hash)) { try { history.replaceState(null, '', location.href.split('#')[0]); } catch (e) { /* niente: resta l'indirizzo com'è */ } }
      C.user = session ? session.user : null; me = C.user ? C.user.id : null;
      if (me) await loadProfile();
      // il tatuatore ha sempre il suo profilo pubblico: se manca lo crea il database
      if (C.profile && C.profile.role === 'tattoo' && !C.profile.artist_id) { const r = await sb.rpc('tattoo_ready'); if (r.error) console.warn('InkyRoad: profilo da tatuatore', r.error.message); else await loadProfile(); }
      S.data = await loadAll();
      await C.loadJoins();
    } catch (e) {
      const m = (e && e.message) || String(e);
      if (/docs|profiles|relation|schema cache|PGRST20|42P01/i.test(m) && !/fetch/i.test(m)) bootFail('Il database non è ancora pronto', 'In Supabase apri <b>SQL Editor</b>, incolla il file <b>supabase/schema.sql</b> e premi <b>Run</b>. Poi ricarica questa pagina.');
      else if (/fetch|network|load failed/i.test(m)) bootFail('Non riesco a collegarmi', 'Controlla la connessione internet. Se il problema resta, controlla l\'indirizzo del progetto in <b>js/config.js</b>.');
      else if (/api key|apikey|jwt|invalid key|401/i.test(m)) bootFail('Chiave del database non valida', 'Controlla la chiave pubblica in <b>js/config.js</b> (quella «anon» o «publishable», mai la «service_role»).');
      else bootFail('Qualcosa è andato storto', IM.esc(m));
      console.error('InkyRoad: avvio online non riuscito', e);
      throw e;
    }
    const P = C.profile;
    if (P) {
      const u = userOf(P);
      // ruolo assegnato ma studio/artista non più presente: torna tatuatore in attesa
      if (u.role === 'studio' && !D().studios.some((s) => s.id === u.studioId)) { u.role = 'client'; u.pro = P.role !== 'staff'; delete u.staff; }
      if (u.role === 'guest' && !D().artists.some((a) => a.id === u.artistId)) { u.role = 'client'; u.pro = true; }
      if (u.role === 'guest') { const a = IM.artist(u.artistId); C.place = a.studioId || ''; if (a.studioId && IM.studio(a.studioId)) u.role = 'resident'; }
      if (u.role === 'piercer' && !D().artists.some((a) => a.id === u.artistId && a.status === 'approved')) { u.role = 'client'; u.pierc = true; }
      D().users[me] = u;
      S.session = { role: u.role, userId: me, name: u.name, pro: u.pro, pierc: u.pierc };
      S.game = Object.assign(IM.defaultGame(), P.game || {});
    } else {
      S.session = { role: 'visitor', userId: null, name: '' };
      S.game = Object.assign(IM.defaultGame(), readLocal('inkmap.cloud.game') || {});
    }
    gameJson = JSON.stringify(S.game);
    S.loc = readLocal('inkmap.loc');
    IM.initUI();
    loadedAt = Date.now();
    live();
  };
  C.afterStart = () => {
    bootUI(null);
    const sp = IM.$('.sp-note'); if (sp) sp.textContent = 'Versione di prova: grazie per il tuo aiuto!';
    let after = null; try { after = sessionStorage.getItem('inkmap.after'); sessionStorage.removeItem('inkmap.after'); } catch (e) { /* niente */ }
    if (after) { const sp2 = IM.$('#splash'); if (sp2) sp2.remove(); setTimeout(() => { IM.root('me'); if (IM.isMobile()) IM.setSheet('full'); }, 200); }
    if (after === 'welcome') setTimeout(welcome, 600);
    uiReady = true;
    IM.volto.start();
    if (recovering || urlAuth.error) { const sp3 = IM.$('#splash'); if (sp3) sp3.remove(); }
    if (recovering) setTimeout(() => newPwModal(true), 500);
    else if (urlAuth.error) setTimeout(linkBad, 500);
    if (me && isStaff()) C.loadCrew().catch(() => {});
    if (me && isStaff()) Promise.all([C.loadLearners(), C.loadSchoolInvites(), C.loadSchoolBiz()]).then(() => { IM.renderChrome && IM.renderChrome(); IM.refresh(); }).catch((e) => console.warn('InkyRoad: allievi e scuole', e.message));
    if (me && C.profile && C.profile.role === 'school') Promise.all([C.loadSchoolStudents().catch(() => null), C.loadSchoolCodes(), C.loadSchoolBiz()]).then(() => IM.refresh()).catch(() => {});
  };

  /* ---------- salvataggio: mando solo quello che è cambiato ---------- */
  const toBlob = (dataUrl) => {
    const [head, b64] = dataUrl.split(','); const type = (head.match(/data:([^;]+)/) || [])[1] || 'image/jpeg';
    const bin = atob(b64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return new Blob([u8], { type });
  };
  const uploadIn = async (obj, col, id) => {
    for (const k of ['img', 'shot', 'photo']) {
      const v = obj && obj[k];
      if (typeof v !== 'string' || !v.startsWith('data:image/')) continue;
      const blob = toBlob(v), ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
      const path = `${me}/${col}-${id}-${k}-${Date.now().toString(36)}.${ext}`;
      const up = await sb.storage.from('media').upload(path, blob, { contentType: blob.type, upsert: true, cacheControl: '31536000' });
      if (up.error) { console.warn('InkyRoad: foto non caricata', up.error.message); continue; }
      obj[k] = sb.storage.from('media').getPublicUrl(path).data.publicUrl;
    }
  };
  // foto dentro la convention: tatuatori della lineup (foto e lavori) e planimetria degli stand.
  // Se una foto non si carica la tolgo, così nel database non finisce mai un'immagine intera in testo.
  const upOne = async (v, col, id, k) => {
    try {
      const blob = toBlob(v), ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
      const path = `${me}/${col}-${id}-${k}-${Date.now().toString(36)}.${ext}`;
      const up = await sb.storage.from('media').upload(path, blob, { contentType: blob.type, upsert: true, cacheControl: '31536000' });
      if (up.error) { console.warn('InkyRoad: foto non caricata', up.error.message); return null; }
      return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
    } catch (e) { console.warn('InkyRoad: foto non caricata', e); return null; }
  };
  /* foto personale: il file va nella mia cartella, poi il database la mette su profilo, artista e chat */
  C.picUrl = (path) => sb.storage.from('media').getPublicUrl(path).data.publicUrl;
  C.setPic = async (src) => {
    const old = C.profile && C.profile.pic; let path = null;
    if (src) {
      const blob = toBlob(src); path = `${me}/volto-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}.jpg`;
      const up = await sb.storage.from('media').upload(path, blob, { contentType: blob.type, upsert: true, cacheControl: '31536000' });
      if (up.error) throw new Error('La foto non si è caricata: riprova tra un attimo.');
    }
    try { await rpcOrThrow('set_pic', { p_path: path }); } catch (e) { if (path) C.dropFile(C.picUrl(path)); throw e; }
    if (old) C.dropFile(C.picUrl(old));
    C.profile.pic = path; IM.volto.spread(path);
    D().artists.forEach((a) => { if (a.userId === me) settle('artists', a.id); });
    D().threads.forEach((t) => { if (t.clientId === me) settle('threads', t.id); });
    const p = (C.crew || []).find((x) => x.id === me); if (p) { p.pic = path; p.pic_new = false; }
  };
  // carica una foto nella mia cartella e restituisce il percorso (js/timbri.js)
  C.upPic = async (src, name) => {
    const blob = toBlob(src), path = `${me}/${name}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}.jpg`;
    const up = await sb.storage.from('media').upload(path, blob, { contentType: blob.type, upsert: true, cacheControl: '31536000' });
    if (up.error) throw new Error('La foto non si è caricata: riprova tra un attimo.');
    return path;
  };
  C.picReview = async (uid, pic, ok) => {
    await rpcOrThrow('pic_review', { p_uid: uid, p_path: pic, p_ok: ok });
    if (!ok) C.dropFile(C.picUrl(pic));
    const p = (C.crew || []).find((x) => x.id === uid); if (p) { p.pic_new = false; if (!ok) p.pic = null; }
    if (!ok) { D().artists.forEach((a) => { if (a.userId === uid) { delete a.pic; settle('artists', a.id); } }); D().threads.forEach((t) => { if (t.clientId === uid) { delete t.clientPic; settle('threads', t.id); } }); }
  };
  const isData = (v) => typeof v === 'string' && v.startsWith('data:image/');
  const uploadDeep = async (r, col) => {
    if (col === 'shops') { for (const p of (r.products || [])) if (isData(p.img)) p.img = await upOne(p.img, col, r.id, 'p-' + p.id); return; }
    if (col !== 'conventions') return;
    for (const a of (r.lineup || [])) {
      if (isData(a.photo)) a.photo = await upOne(a.photo, col, r.id, 'lu-' + a.id);
      if (Array.isArray(a.works)) {
        for (let i = 0; i < a.works.length; i++) if (isData(a.works[i])) a.works[i] = await upOne(a.works[i], col, r.id, 'lu-' + a.id + '-w' + i);
        a.works = a.works.filter(Boolean);
      }
    }
    if (r.floor && isData(r.floor.plan)) r.floor.plan = await upOne(r.floor.plan, col, r.id, 'plan');
  };
  const mergeRemote = async (col, r) => {
    const key = APPEND[col];
    const { data } = await sb.from('docs').select('data').eq('col', col).eq('id', r.id).maybeSingle();
    if (!data || !data.data) return;
    const remote = scrub(data.data[key] || []), local = r[key] || [];
    const sig = (m) => `${m.t}|${m.from}|${scrub(m.text)}`;
    const have = new Set(local.map(sig));
    const extra = remote.filter((m) => !have.has(sig(m)));
    if (extra.length) { r[key] = local.concat(extra).sort((a, b) => a.t - b.t); kick(col); }
  };
  let fails = 0;
  const put = async (col, r, isNew) => {
    await uploadIn(r, col, r.id);
    if (r.payload) await uploadIn(r.payload, col, r.id);
    await uploadDeep(r, col);
    if (APPEND[col] && !isNew) await mergeRemote(col, r);
    // fotografia di quello che parte adesso: se intanto il contenuto cambia (foto lenta da caricare),
    // la differenza resta da mandare al giro successivo invece di andare persa
    const row = rowOf(col, r), sent = JSON.stringify(r);
    let res;
    if (isNew) {
      res = await sb.from('docs').insert(row);
      if (res.error && res.error.code === '23505') isNew = false; // c'era già: aggiorno
    }
    if (!isNew) {
      const up = Object.assign({}, row); delete up.col; delete up.id;
      res = await sb.from('docs').update(up).eq('col', col).eq('id', r.id).select('id');
      if (!res.error && res.data && !res.data.length) console.warn('InkyRoad: modifica non permessa dal database', col, r.id);
    }
    if (res.error) {
      fails++; console.warn('InkyRoad: salvataggio non riuscito', col, r.id, res.error.message);
      if (fails === 1 || fails % 10 === 0) IM.toast('Non riesco a salvare online: controlla la connessione.', 'info');
      return false;
    }
    fails = 0;
    snapOf(col).set(r.id, sent);
    return true;
  };
  // toglie il file di una foto cancellata (il proprio, oppure Capitano e moderatori)
  C.dropFile = (url) => {
    const i = String(url).indexOf('/public/media/'); if (i < 0) return;
    sb.storage.from('media').remove([decodeURIComponent(String(url).slice(i + 14).split('?')[0])]).then(({ error }) => { if (error) console.warn('InkyRoad: file non cancellato', error.message); });
  };
  const del = async (col, id) => {
    const { error } = await sb.from('docs').delete().eq('col', col).eq('id', id);
    if (error) console.warn('InkyRoad: cancellazione non riuscita', col, id, error.message);
  };

  // un salvataggio alla volta; chi chiede mentre uno è in corso aspetta il giro successivo
  let running = null, queued = null;
  C.sync = () => {
    if (queued) return queued;
    if (running) { queued = running.then(() => { queued = null; running = runSync().finally(() => { running = null; }); return running; }); return queued; }
    running = runSync().finally(() => { running = null; });
    return running;
  };
  const runSync = async () => {
    if (!sb || leaving) return;
    if (!me) { writeLocal('inkmap.cloud.game', S.game); writeLocal('inkmap.loc', S.loc); return; }
    try {
      writeLocal('inkmap.loc', S.loc);
      for (const col of COLS) {
        const arr = D()[col] || (D()[col] = []), m = snapOf(col), seen = new Set();
        for (const r of arr.slice()) {
          if (!r || r._ro) continue;
          if (!r.id) r.id = IM.uid(col.slice(0, 2));
          seen.add(r.id);
          const js = JSON.stringify(r), old = m.get(r.id);
          if (old === js) continue;
          const isNew = old === undefined;
          if (!mayWrite(col, r, isNew)) { m.set(r.id, js); continue; }
          const ok = await put(col, r, isNew);
          if (!ok) m.set(r.id, js); // non insisto: riprovo alla prossima modifica di questo contenuto
        }
        for (const [id, js] of Array.from(m.entries())) {
          if (seen.has(id)) continue;
          m.delete(id);
          let old = null; try { old = JSON.parse(js); } catch (e) { /* niente */ }
          if (old && mayDelete(col, old)) await del(col, id);
        }
      }
      const g = JSON.stringify(S.game);
      if (g !== gameJson) {
        const { error } = await sb.from('profiles').update({ game: S.game }).eq('id', me);
        if (!error) gameJson = g;
      }
    } catch (e) {
      console.warn('InkyRoad: sincronizzazione interrotta', e);
    }
  };
  window.addEventListener('pagehide', () => { C.sync(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') C.sync(); });

  /* ---------- aggiornamenti in tempo reale ---------- */
  // Un cambiamento arrivato da un altro account ridisegna il pannello, ma mai sotto il dito:
  // - mentre si scrive in un campo del pannello si aspetta che il campo venga lasciato
  //   (ricreare il campo su iPhone chiude la tastiera);
  // - mentre si tocca o si scorre si aspetta un attimo di calma (ridisegnare ferma lo scorrimento);
  // - in chat si aggiornano solo i messaggi, il campo in cui si scrive resta com'è.
  // I lavori (foto, «mi piace», dobloni) non cambiano la mappa: niente ridisegno della mappa per quelli.
  let kickT = null, kickMap = false, lastTouch = 0;
  const touched = () => { lastTouch = Date.now(); };
  ['pointerdown', 'touchstart', 'wheel', 'keydown', 'scroll'].forEach((t) => document.addEventListener(t, touched, { passive: true, capture: true }));
  document.addEventListener('pointermove', (e) => { if (e.buttons) touched(); }, { passive: true, capture: true });
  const typingInPanel = () => {
    const a = document.activeElement;
    return !!a && !!a.closest && !!a.closest('#panel') && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'file', 'range'].includes(a.type)));
  };
  const flush = () => {
    kickT = null;
    const top = IM.top(), box = top.v === 'chat' ? IM.$('#chat-box') : null, typing = typingInPanel(), calm = Date.now() - lastTouch;
    // chi scrive in chat riceve subito i messaggi (il campo non viene toccato); tutto il resto aspetta il dito fermo
    if (calm < 900 && !(box && typing)) { kickT = setTimeout(flush, 950 - calm); return; }
    if (kickMap) { kickMap = false; IM.applyFilters(); if (IM.conv.refreshMap) IM.conv.refreshMap(); if (IM.wk) IM.wk.check(); }
    IM.renderNav();
    if (box) {
      // in chat: messaggi nuovi in fondo se si era in fondo, altrimenti si resta dove si stava leggendo
      const pb = IM.$('#panel-body'), atEnd = !pb || pb.scrollHeight - pb.scrollTop - pb.clientHeight < 80, prev = pb ? pb.scrollTop : 0;
      if (typing) {
        IM.refreshPart('#chat-box');
        const t = D().threads.find((x) => x.id === top.p.th);
        if (t) { if (IM.role() === 'studio') t.unreadStudio = 0; else t.unreadClient = 0; IM.save(); IM.renderNav(); }
      } else C.softRefresh();
      const np = IM.$('#panel-body'); if (np) np.scrollTop = atEnd ? np.scrollHeight : prev;
      return;
    }
    if (typing) { IM.$('#panel').addEventListener('focusout', () => kick(), { once: true }); return; }
    C.softRefresh();
  };
  const kick = (col) => {
    if (['studios', 'artists', 'conventions', 'contests', 'entries'].includes(col)) kickMap = true;
    clearTimeout(kickT);
    kickT = setTimeout(flush, 220);
  };
  // ridisegna il pannello senza perdere quello che si sta scrivendo
  C.softRefresh = () => {
    const panel = IM.$('#panel'); if (!panel) return;
    // chiave di ogni campo: modulo + nome (i radio anche con il loro valore, i doppioni con il numero d'ordine),
    // così una scelta tra più opzioni non si confonde con le altre dello stesso gruppo
    const fields = () => {
      const seen = new Map(), out = [];
      panel.querySelectorAll('input, textarea, select').forEach((el) => {
        if (el.type === 'file' || el.type === 'hidden') return;
        const f = el.closest('form');
        const base = (f ? f.dataset.form || '' : '') + '|' + (el.name || el.id || el.dataset.in || '') + (el.type === 'radio' ? '=' + el.value : '');
        const n = seen.get(base) || 0; seen.set(base, n + 1);
        // fuori dai moduli, interruttori e menu mostrano dati già aggiornati: non rimetto il valore vecchio
        out.push({ k: base + '#' + n, el, keep: !!f || !(el.type === 'checkbox' || el.type === 'radio' || el.tagName === 'SELECT') });
      });
      return out;
    };
    const tick = (el) => el.type === 'checkbox' || el.type === 'radio';
    const vals = new Map(), ae = document.activeElement;
    let focus = null;
    fields().forEach(({ k, el }) => {
      vals.set(k, tick(el) ? el.checked : el.value);
      if (el === ae) focus = { k, s: el.selectionStart, e: el.selectionEnd };
    });
    IM.refresh();
    fields().forEach(({ k, el, keep }) => {
      if (!vals.has(k)) return;
      if (keep) { if (tick(el)) el.checked = vals.get(k); else el.value = vals.get(k); }
      if (focus && focus.k === k) { el.focus(); try { el.setSelectionRange(focus.s, focus.e); } catch (e) { /* niente */ } }
    });
  };
  const ping = (col, r, prev) => {
    if (Date.now() - loadedAt < 2500) return;
    if (col === 'notifs' && !prev && r.userId === me) { IM.sfx('msg'); IM.toast(IM.esc(r.text), 'bell'); if (/^✒️/.test(r.text)) C.reload().catch(() => {}); if (/^🎖️/.test(r.text) && IM.tm) IM.tm.check(); return; }
    if (col === 'threads' && prev) {
      // lo staff riceve tutte le chat: avviso solo chi partecipa a questa
      const myS = IM.myStudio(), asStudio = !!myS && r.studioId === myS.id;
      if (!asStudio && r.clientId !== me) return;
      const before = (prev.messages || []).length, last = (r.messages || [])[r.messages.length - 1];
      if (!last || r.messages.length <= before) return;
      const mine = asStudio ? last.from === 'studio' : last.from === 'client';
      if (mine) return;
      const top = IM.top();
      IM.sfx('msg');
      if (!(top.v === 'chat' && top.p.th === r.id)) {
        const s = IM.studio(r.studioId);
        IM.toast(`Nuovo messaggio da <b>${IM.esc(IM.role() === 'studio' ? r.clientName : (s ? s.name : 'uno studio'))}</b>`, 'chat');
      }
    }
  };
  const onDoc = (p) => {
    const row = scrub(p.eventType === 'DELETE' ? p.old : p.new);
    const col = row && row.col; if (!col || !D()[col]) return;
    const arr = D()[col], i = arr.findIndex((x) => x.id === row.id);
    if (p.eventType === 'DELETE') {
      if (i >= 0) arr.splice(i, 1);
      snapOf(col).delete(row.id); kick(col); return;
    }
    const r = row.data; if (!r) return;
    r.id = row.id;
    const js = JSON.stringify(r);
    let prev = null;
    if (i >= 0) {
      const cur = arr[i];
      if (JSON.stringify(cur) === js) { snapOf(col).set(row.id, js); return; }
      prev = JSON.parse(JSON.stringify(cur));
      Object.keys(cur).forEach((k) => { delete cur[k]; });
      Object.assign(cur, r); // stesso oggetto: chi lo sta mostrando resta collegato
    } else arr.push(r);
    snapOf(col).set(row.id, js);
    ping(col, r, prev);
    if (col === 'artists' && C.profile && r.id === C.profile.artist_id) checkPlace();
    // foto nuova: il numero sulla Plancia si aggiorna subito, l'avviso al massimo uno al minuto
    if (col === 'works' && isStaff() && r.status === 'new' && !prev) { IM.renderNav(); if (Date.now() - photoPing > 60000) { photoPing = Date.now(); IM.toast('Nuova foto da guardare in <b>Approvazione foto</b>.', 'camera'); } }
    kick(col);
  };
  const onProfile = (p) => {
    const P = p.new; if (!P || P.id !== me) return;
    const was = C.profile || {};
    C.profile = Object.assign({}, was, P);
    if (was.role === P.role && was.studio_id === P.studio_id && was.artist_id === P.artist_id) return;
    // guest ↔ studio: se ne accorge checkPlace dal profilo d'artista
    if (P.role === 'tattoo' && ['tattoo', 'guest'].includes(was.role)) return;
    const s = P.studio_id ? IM.studio(P.studio_id) : null, a = P.artist_id ? IM.artist(P.artist_id) : null;
    const what = P.role === 'studio' && s ? `ti ha affidato lo studio <b>${IM.esc(s.name)}</b> (${IM.esc(s.city)})`
      : P.role === 'guest' && a ? `ti ha verificato come guest artist <b>${IM.esc(a.name)}</b>`
      : P.role === 'piercer' && a ? `ti ha verificato come piercer${a.studioId && IM.studio(a.studioId) ? ` da <b>${IM.esc(IM.studio(a.studioId).name)}</b>` : ''}`
        : P.role === 'admin' ? 'ti ha dato i pieni poteri' : P.role === 'mod' ? 'ti ha nominato <b>Moderatore</b>: dalla Plancia approvi studi e tatuatori' : `ti ha cambiato ruolo: ora sei <b>${ROLE_NAME[P.role]}</b>`;
    IM.sfx('level'); IM.confetti({ n: 120 });
    IM.modal(`<div class="modal-hero emoji bounce">🏴‍☠️</div><h3 class="pirate center">Novità dal Capitano!</h3><p class="center">Il Capitano ${what}.</p>
      <button class="btn primary big block" data-a="cloudReload">${IM.ico('anchor')} Apri la mia area</button>`, { cls: 'narrow', noClose: true });
  };
  IM.A.cloudReload = () => { try { sessionStorage.setItem('inkmap.after', 'me'); } catch (e) { /* niente */ } location.reload(); };
  const live = () => {
    sb.channel('inkmap-docs').on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, onDoc).subscribe();
    if (me) sb.channel('inkmap-me').on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: 'id=eq.' + me }, onProfile).subscribe();
  };

  /* ---------- «mi piace» e convention: piccole scritture dedicate ---------- */
  const settle = (col, id) => { const r = (D()[col] || []).find((x) => x.id === id); if (r) snapOf(col).set(id, JSON.stringify(r)); };
  C.like = (col, id, delta) => {
    if (!me) return;
    settle(col, id); // il contatore lo aggiorna il database: niente doppio conteggio
    sb.rpc('bump_like', { p_col: col, p_id: id, p_delta: delta }).then(({ error }) => { if (error) console.warn('InkyRoad: mi piace non salvato', error.message); });
  };
  // dobloni donati a un lavoro: li conta il database (massimo 10 alla volta e 50 al giorno)
  C.gift = async (g) => {
    if (!me) return { ok: false, msg: 'Serve un account per donare dobloni.' };
    settle('works', g.workId);
    const { data, error } = await sb.rpc('give_coins', { p_id: g.id, p_work: g.workId, p_n: g.n });
    if (error) return { ok: false, msg: /dobloni|account|foto|lavori/i.test(error.message || '') ? error.message : errText(error) };
    if (!D().gifts.some((x) => x.id === g.id)) D().gifts.unshift(g);
    snapOf('gifts').set(g.id, JSON.stringify(g));
    const w = IM.work(g.workId); if (w) { w.coins = data; settle('works', g.workId); }
    return { ok: true, total: data };
  };
  // contest: i voti delle battaglie e la classifica li tiene il database (vedi supabase/contest.sql)
  const ctMsg = (error) => (/votare|voti|contest|sfida|foto|battaglie|account|classifica/i.test(error.message || '') ? error.message : errText(error));
  C.ctVote = async (cid, win, lose) => {
    const { data, error } = await sb.rpc('contest_vote', { p_contest: cid, p_win: win, p_lose: lose });
    return error ? { ok: false, msg: ctMsg(error) } : { ok: true, n: data };
  };
  C.ctPairs = async (cid) => { if (!me) return []; const { data, error } = await sb.rpc('contest_my_pairs', { p_contest: cid }); return error ? [] : data; };
  /* ---------- QR degli studi e «porta un amico» ---------- */
  C.qrHit = (sid) => { sb.rpc('qr_hit', { p_sid: sid }).then(({ error }) => { if (error) console.warn('InkyRoad: scansione QR non contata', error.message); }); };
  C.qrRanks = async () => {
    const { data, error } = await sb.rpc('qr_ranks');
    if (error) { console.warn('InkyRoad: classifica QR', error.message); return new Map(); }
    return new Map((data || []).map((r) => [r.studio_id, r.n]));
  };
  C.qrStats = async (sid) => {
    const { data, error } = await sb.rpc('qr_stats', { p_sid: sid });
    if (error) { console.warn('InkyRoad: numeri del QR', error.message); return null; }
    const r = (data || [])[0] || {}; return { scans30: r.scans30 || 0, scans: r.scans || 0, signups: r.signups || 0, signups90: r.signups90 || 0 };
  };
  /* ---------- staff dello studio (supabase/staff.sql) ---------- */
  const rpcOrThrow = async (fn, args) => { const { data, error } = await sb.rpc(fn, args); if (error) throw new Error(errText(error).replace(/^Qualcosa è andato storto: /, '')); return scrub(data); };
  C.rpc = rpcOrThrow;
  C.staffInvite = (kind) => rpcOrThrow('staff_invite', { p_kind: kind });
  C.staffJoin = (code) => rpcOrThrow('staff_join', { p_code: code });
  C.staffSet = (uid, kind, perms) => rpcOrThrow('staff_set', { p_uid: uid, p_kind: kind, p_perms: perms });
  C.staffRemove = (uid) => rpcOrThrow('staff_remove', { p_uid: uid });
  C.staffList = async () => (await rpcOrThrow('staff_list', {}) || []).map((r) => ({ id: r.id, name: r.name, seed: r.seed, staff: { kind: r.kind, perms: r.perms || {}, since: Date.parse(r.since) || Date.now() } }));
  C.staffInvites = async (sid) => {
    const { data, error } = await sb.from('staff_invites').select('code,kind,until,perms').eq('studio_id', sid).order('t', { ascending: false });
    if (error) throw error; return data || [];
  };
  C.staffInviteDel = async (code) => { const { error } = await sb.from('staff_invites').delete().eq('code', code); if (error) throw error; };
  C.staffLog = async (sid) => {
    const { data, error } = await sb.from('staff_log').select('name,what,t').eq('studio_id', sid).order('t', { ascending: false }).limit(15);
    if (error) throw error; return (data || []).map((l) => ({ who: l.name || 'Staff', what: l.what, t: Date.parse(l.t) }));
  };
  C.staffLogAdd = async (sid, what) => { const { error } = await sb.from('staff_log').insert({ studio_id: sid, what: String(what).slice(0, 120) }); if (error) console.warn('InkyRoad: registro dello staff', error.message); };
  C.qrBoard = async () => {
    const { data, error } = await sb.rpc('qr_board');
    if (error) throw error;
    return (data || []).map((r) => ({ sid: r.studio_id, scans: r.scans || 0, signups: r.signups || 0 }));
  };
  C.myInvites = async () => {
    const { data, error } = await sb.rpc('my_invites');
    if (error) throw error;
    return data || 0;
  };

  /* ---------- allievi, scuole, Isola e catalogo (supabase/novita.sql) ---------- */
  const meUser = () => (me ? D().users[me] : null);
  // l'allievo manda il suo livello; la foto dell'attestato va in una tabella privata
  C.learnSend = async (p, photo) => {
    if (photo) {
      const { error } = await sb.from('learn_photos').upsert({ uid: me, photo, t: new Date().toISOString() });
      if (error) throw new Error('La foto dell\'attestato non si è caricata: riprova con una foto più piccola.');
    }
    const l = await rpcOrThrow('learn_request', { p });
    const u = meUser(); if (u) u.learn = l;
    C.profile.learn = l;
    return l;
  };
  // Plancia: elenco di chi sta imparando, con le foto degli attestati da controllare
  C.learners = null;
  C.loadLearners = async () => {
    const rows = await rpcOrThrow('learn_list', {}) || [];
    const ph = rows.some((r) => r.has_photo) ? await sb.from('learn_photos').select('uid,photo') : { data: [] };
    const pm = new Map(((ph && ph.data) || []).map((x) => [x.uid, x.photo]));
    C.learners = rows.map((r) => ({ id: r.id, name: r.name, seed: r.seed, learn: Object.assign({}, r.learn, pm.has(r.id) ? { photo: pm.get(r.id) } : {}) }));
    return C.learners;
  };
  C.learnDecide = async (uid, ok) => { await rpcOrThrow('learn_decide', { p_uid: uid, p_ok: ok }); await C.loadLearners(); };
  // scuole
  C.schoolInvites = null;
  C.loadSchoolInvites = async () => {
    const { data, error } = await sb.from('school_invites').select('code,name,until,t').order('t', { ascending: false });
    if (error) throw error; C.schoolInvites = data || []; return C.schoolInvites;
  };
  C.schoolInvite = async (name, req) => { const code = await rpcOrThrow('school_invite', { p_name: name, p_req: req || null }); await C.loadSchoolInvites(); return code; };
  C.schoolInviteDel = async (code) => { const { error } = await sb.from('school_invites').delete().eq('code', code); if (error) throw error; await C.loadSchoolInvites(); };
  C.schoolJoin = (code, p) => rpcOrThrow('school_join', { p_code: code, p });
  // dati aziendali (privati): la scuola vede i suoi, lo staff tutti
  C.schoolBiz = null;
  C.loadSchoolBiz = async () => { const { data, error } = await sb.from('school_biz').select('school_id,data'); if (error) throw error; C.schoolBiz = new Map((data || []).map((r) => [r.school_id, r.data])); return C.schoolBiz; };
  // QR delle classi
  C.schoolCodes = null;
  C.loadSchoolCodes = async () => { const { data, error } = await sb.from('school_codes').select('code,class_id,kind,uses'); if (error) throw error; C.schoolCodes = data || []; return C.schoolCodes; };
  C.schoolCodeNew = async (cls, kind) => { const c = await rpcOrThrow('school_code_new', { p_class: cls, p_kind: kind }); await C.loadSchoolCodes(); return c; };
  C.schoolCodeDel = async (cls) => { const { error } = await sb.from('school_codes').delete().eq('class_id', cls); if (error) throw error; await C.loadSchoolCodes(); };
  C.schoolCodeInfo = async (code) => { const { data, error } = await sb.rpc('school_code_info', { p_code: code }); if (error) throw new Error(errText(error)); return (data || [])[0] || null; };
  C.schoolCodeJoin = async (code) => { const l = await rpcOrThrow('school_code_join', { p_code: code }); const u = meUser(); if (u) u.learn = l; C.profile.learn = l; return l; };
  C.schoolContact = (r) => rpcOrThrow('school_contact', { p_name: r.name, p_city: r.city, p_contact: r.contact, p_msg: r.msg });
  C.schoolStudents = null;
  C.loadSchoolStudents = async () => {
    C.schoolStudents = (await rpcOrThrow('school_students', {}) || []).map((r) => ({ id: r.id, name: r.name, seed: r.seed, learn: r.learn || {} }));
    return C.schoolStudents;
  };
  C.schoolMark = async (uid, v) => { await rpcOrThrow('school_mark', { p_uid: uid, p_v: v }); await C.loadSchoolStudents(); };
  // Isola del Tesoro: «mi interessa» e «segnala» li scrive il database
  const reloadDoc = async (col, id) => {
    const { data } = await sb.from('docs').select('id,data').eq('col', col).eq('id', id).maybeSingle();
    const arr = D()[col] || [], i = arr.findIndex((x) => x.id === id);
    if (data && data.data) { const r = scrub(data.data); r.id = data.id; if (i >= 0) arr[i] = r; else arr.unshift(r); snapOf(col).set(id, JSON.stringify(r)); }
  };
  C.marketWant = async (id) => { await rpcOrThrow('market_want', { p_id: id }); await reloadDoc('market', id); };
  C.marketReport = async (id) => { const n = await rpcOrThrow('market_report', { p_id: id }); await reloadDoc('market', id); return n; };
  // catalogo: «Ordina» conta un contatto per il negozio
  C.shopOrder = (sid) => { if (!me) return; settle('shops', sid); sb.rpc('shop_order', { p_sid: sid }).then(({ error }) => { if (error) console.warn('InkyRoad: ordine non contato', error.message); }); };

  C.ctBoard = async (cid) => { const { data, error } = await sb.rpc('contest_board', { p_contest: cid }); if (error) { console.warn('InkyRoad: classifica', error.message); return null; } return data; };
  C.convJoin = async (id, join) => {
    settle('conventions', id);
    const { data, error } = await sb.rpc('conv_join', { p_id: id, p_join: join });
    if (error) { IM.toast(errText(error), 'info'); return; }
    const c = IM.conv.get(id); if (c && Array.isArray(data)) { c.artistIds = data; settle('conventions', id); }
  };

  // il negozio si segna (o si toglie) da una convention: lo scrive il database, dalla scheda approvata
  C.convShopJoin = async (id, join) => {
    settle('conventions', id);
    const { data, error } = await sb.rpc('conv_shop_join', { p_id: id, p_join: join });
    if (error) { IM.sfx('error'); IM.toast(errText(error), 'info'); return false; }
    const c = IM.conv.get(id); if (c && Array.isArray(data)) { c.shops = data; settle('conventions', id); }
    return true;
  };

  /* ---------- account: registrazione, accesso, uscita ---------- */
  let authKind = 'client';
  const authHTML = (mode, reason) => `<div class="modal-hero"><span class="logo-spin">${IM.art.logo()}</span></div>
    <h3 class="center">${mode === 'in' ? 'Bentornato a bordo!' : 'Sali a bordo!'}</h3>
    ${reason ? `<p class="muted center">${IM.esc(reason)}</p>` : ''}
    <div class="seg auth-seg"><button type="button" class="${mode === 'up' ? 'on' : ''}" data-a="authMode" data-m="up">Registrati</button><button type="button" class="${mode === 'in' ? 'on' : ''}" data-a="authMode" data-m="in">Accedi</button></div>
    ${mode === 'up' ? `<form data-form="cloudUp" class="form auth-form">
      <div class="kind-pick" role="radiogroup" aria-label="Che tipo di account vuoi?">
        <label class="kind"><input type="radio" name="kind" value="client" ${!KINDS.includes(authKind) ? 'checked' : ''} data-ch="authKind"><span>${IM.ico('user')}<b>Cliente</b><small>Cerco tatuatori, prenoto e chatto</small></span></label>
        <label class="kind"><input type="radio" name="kind" value="tattoo" ${authKind === 'tattoo' ? 'checked' : ''} data-ch="authKind"><span>${IM.ico('door')}<b>Tatuatore</b><small>Carico le mie foto</small></span></label>
        <label class="kind"><input type="radio" name="kind" value="piercer" ${authKind === 'piercer' ? 'checked' : ''} data-ch="authKind"><span>${IM.ico('gem')}<b>Piercer</b><small>Faccio piercing in uno studio</small></span></label>
        <label class="kind"><input type="radio" name="kind" value="shop" ${authKind === 'shop' ? 'checked' : ''} data-ch="authKind"><span>${IM.ico('box')}<b>Negozio</b><small>Vendo materiale per tatuatori</small></span></label>
        <label class="kind"><input type="radio" name="kind" value="organizer" ${authKind === 'organizer' ? 'checked' : ''} data-ch="authKind"><span>${IM.ico('tent')}<b>Convention</b><small>Organizzo tattoo convention</small></span></label>
      </div>
      <label class="fld"><span>Nome e cognome</span><input name="name" required maxlength="40" autocomplete="name" placeholder="Es. Giulia Rossi"></label>
      <label class="fld"><span>Email</span><input name="email" type="email" required autocomplete="email" inputmode="email" autocapitalize="off" placeholder="nome@esempio.it"></label>
      <label class="fld"><span>Password</span><input name="pw" type="password" required minlength="6" autocomplete="new-password" placeholder="Almeno 6 caratteri"></label>
      <p class="tiny muted">${IM.ico('shield', 'tiny')} La tua email non la vede nessun altro utente. La vede solo il proprietario di InkyRoad, per aiutarti se c'è un problema. La password non la vede nessuno.</p>
      <label class="check"><input type="checkbox" name="ok" required><span>Accetto che il proprietario di InkyRoad possa vedere la mia email per assistenza, e ho capito che è una versione di prova: i miei dati servono solo per provare l'app.</span></label>
      <p class="form-err" id="auth-err" role="alert"></p>
      <button class="btn primary big" type="submit">${IM.ico('check')} Crea il mio account</button>
    </form>` : `<form data-form="cloudIn" class="form auth-form">
      <label class="fld"><span>Email</span><input name="email" type="email" required autocomplete="email" inputmode="email" autocapitalize="off"></label>
      <label class="fld"><span>Password</span><input name="pw" type="password" required autocomplete="current-password"></label>
      <p class="form-err" id="auth-err" role="alert"></p>
      <button class="btn primary big" type="submit">${IM.ico('anchor')} Entra</button>
      <button class="link center auth-forgot" type="button" data-a="authForgot">Ho dimenticato la password</button>
    </form>`}`;
  let authReason = '';
  IM.openAuth = (reason, opts = {}) => {
    IM.sfx('pop');
    authReason = reason || '';
    if (opts.kind) authKind = opts.kind;
    IM.modal(authHTML(opts.mode || 'up', authReason), { cls: 'narrow auth' });
  };
  IM.A.auth = () => IM.openAuth();
  IM.A.login = () => IM.openAuth('', { mode: 'in' });
  IM.A.authMode = (el) => { const f = IM.$('#modal-root .modal'); if (f) f.innerHTML = f.querySelector('.modal-x').outerHTML + authHTML(el.dataset.m, authReason); IM.sfx('click'); };
  IM.IN.authKind = (el) => { authKind = el.value; };
  const authBusy = (f, on, label) => { const b = f.querySelector('button[type=submit]'); if (!b) return; b.disabled = on; if (on) { b.dataset.l = b.innerHTML; b.innerHTML = label; } else if (b.dataset.l) b.innerHTML = b.dataset.l; };
  const authErr = (msg) => { const e = IM.$('#auth-err'); if (e) { e.textContent = msg; e.classList.toggle('on', !!msg); } if (msg) IM.sfx('error'); };
  IM.F.cloudUp = async (f, ev, form) => {
    authErr('');
    const name = f.name.value.trim().slice(0, 40), email = f.email.value.trim().toLowerCase(), pw = f.pw.value, kind = kindOf(f.kind.value);
    if (name.length < 2) return authErr('Scrivi il tuo nome (almeno 2 lettere).');
    if (pw.length < 6) return authErr('La password deve avere almeno 6 caratteri.');
    authBusy(form, true, 'Creo l\'account…');
    const { data, error } = await sb.auth.signUp({ email, password: pw, options: { data: Object.assign({ name, kind }, IM.qr && IM.qr.ref() ? { ref: IM.qr.ref() } : {}, IM.qr && IM.qr.inviter() ? { inv: IM.qr.inviter() } : {}), emailRedirectTo: here() } });
    authBusy(form, false);
    if (error) return authErr(errText(error));
    if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length) return authErr('C\'è già un account con questa email: prova ad accedere.');
    if (!data.session) {
      IM.modal(`<div class="modal-hero emoji bounce">📬</div><h3 class="center">Controlla la posta</h3><p class="center">Ti abbiamo mandato un'email a <b>${IM.esc(email)}</b>. Tocca il link per confermare l'account, poi torna qui e accedi.</p><p class="tiny muted center">Non arriva? Guarda nello spam, oppure chiedi al Capitano di disattivare la conferma email per la prova.</p><button class="btn primary big block" data-a="login">${IM.ico('anchor')} Accedi</button>`, { cls: 'narrow' });
      return;
    }
    try { sessionStorage.setItem('inkmap.after', 'welcome'); } catch (e) { /* niente */ }
    location.reload();
  };
  IM.F.cloudIn = async (f, ev, form) => {
    authErr('');
    authBusy(form, true, 'Entro…');
    const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim().toLowerCase(), password: f.pw.value });
    authBusy(form, false);
    if (error) return authErr(errText(error));
    try { sessionStorage.setItem('inkmap.after', 'me'); } catch (e) { /* niente */ }
    location.reload();
  };
  IM.A.authForgot = () => {
    const em = IM.$('#modal-root input[name=email]');
    IM.modal(`<h3>Password dimenticata</h3><p class="muted">Scrivi l'email dell'account: ti mandiamo un link per sceglierne una nuova.</p>
      <form data-form="cloudReset" class="form"><label class="fld"><span>Email</span><input name="email" type="email" required autocomplete="email" value="${IM.esc(em ? em.value : '')}"></label>
      <p class="form-err" id="auth-err" role="alert"></p><button class="btn primary big" type="submit">${IM.ico('mail')} Mandami il link</button></form>`, { cls: 'narrow' });
  };
  IM.F.cloudReset = async (f, ev, form) => {
    authBusy(form, true, 'Invio…');
    const { error } = await sb.auth.resetPasswordForEmail(f.email.value.trim().toLowerCase(), { redirectTo: here() });
    authBusy(form, false);
    if (error) return authErr(errText(error));
    IM.modal(`<div class="modal-hero emoji bounce">📬</div><h3 class="center">Link in arrivo</h3><p class="center">Se l'email ha un account, tra poco ricevi il link per la nuova password. Toccalo <b>una volta sola</b>: si apre InkyRoad e ti chiede la password nuova.</p><p class="tiny muted center">Non arriva? Guarda nello spam. Il link vale un'ora.</p><button class="btn primary big block" data-a="closeModal">Ok</button>`, { cls: 'narrow' });
  };
  // nuova password: dopo il link dell'email (fromLink) oppure dal menu dell'account
  const newPwModal = (fromLink) => IM.modal(`<div class="modal-hero emoji bounce">🗝️</div><h3 class="center">${fromLink ? 'Scegli la nuova password' : 'Cambia password'}</h3>
    ${fromLink ? '<p class="muted center">Il link funziona: scrivi la password nuova due volte e salva.</p>' : ''}
    <form data-form="cloudNewPw" class="form"><label class="fld"><span>Nuova password</span><input name="pw" type="password" required minlength="6" autocomplete="new-password" placeholder="Almeno 6 caratteri"></label>
    <label class="fld"><span>Ripeti la password</span><input name="pw2" type="password" required minlength="6" autocomplete="new-password"></label>
    <label class="check"><input type="checkbox" data-ch="pwShow"><span>Mostra la password</span></label>
    <p class="form-err" id="auth-err" role="alert"></p><button class="btn primary big" type="submit">${IM.ico('check')} Salva la nuova password</button>
    ${fromLink ? `<button class="link center auth-forgot" type="button" data-a="authForgot">Il link non funziona? Chiedine uno nuovo</button>` : ''}</form>`, { cls: 'narrow', noClose: !!fromLink });
  IM.IN.pwShow = (el) => { el.form.querySelectorAll('input[name^=pw]').forEach((i) => { i.type = el.checked ? 'text' : 'password'; }); };
  const linkBad = () => IM.modal(`<div class="modal-hero emoji bounce">⌛</div><h3 class="center">Link non più valido</h3><p class="center">Il link per la password è scaduto o è già stato usato. Chiedine uno nuovo: arriva in un minuto. Quando arriva, toccalo una volta sola.</p><button class="btn primary big block" data-a="authForgot">${IM.ico('mail')} Mandami un nuovo link</button>`, { cls: 'narrow' });
  IM.A.pwChange = () => newPwModal(false);
  IM.F.cloudNewPw = async (f, ev, form) => {
    authErr('');
    if (f.pw.value.length < 6) return authErr('La password deve avere almeno 6 caratteri.');
    if (f.pw.value !== f.pw2.value) return authErr('Le due password non sono uguali.');
    authBusy(form, true, 'Salvo…');
    const { error } = await sb.auth.updateUser({ password: f.pw.value });
    authBusy(form, false);
    if (error) return authErr(errText(error));
    recovering = false;
    IM.sfx('level');
    IM.modal(`<div class="modal-hero emoji bounce">✅</div><h3 class="center">Password cambiata!</h3><p class="center">Da adesso entri con la password nuova.</p><button class="btn primary big block" data-a="cloudReload">${IM.ico('anchor')} Continua</button>`, { cls: 'narrow', noClose: true });
  };
  IM.A.logout = async () => {
    IM.toast('Esco…', 'logout');
    await C.sync();
    if (IM.push) await IM.push.leave(); // questo telefono non deve più ricevere gli avvisi di questo account
    me = null;
    await sb.auth.signOut();
    location.reload();
  };
  const welcome = () => {
    const P = C.profile; if (!P) return;
    if (IM.qr) IM.qr.welcomeGift();
    IM.sfx('level'); IM.confetti({ n: 140 });
    const pro = P.role === 'tattoo';
    if (pro && IM.myArtist()) return IM.res.welcome();
    if (P.role === 'piercer') {
      IM.modal(`<div class="modal-hero emoji bounce">💎</div><h3 class="pirate center">Benvenuto a bordo, ${IM.esc(P.name.split(' ')[0])}!</h3>
        <p class="center">Il tuo account da piercer è pronto. Scegli lo studio in cui lavori: il Capitano ti verifica e ti collega. Da lì hai la tua postazione, con agenda, foto dei piercing e profilo nella scheda dello studio.</p>
        <button class="btn primary big block" data-a="pcApply">💎 Scegli il mio studio</button><button class="btn block" data-a="closeModal">Più tardi</button>`, { cls: 'narrow' });
      return;
    }
    if (P.role === 'shop' || P.role === 'organizer') {
      const shop = P.role === 'shop';
      IM.modal(`<div class="modal-hero emoji bounce">${shop ? '📦' : '🎪'}</div><h3 class="pirate center">Benvenuto a bordo, ${IM.esc(P.name.split(' ')[0])}!</h3>
        <p class="center">${shop ? 'Il tuo account da negozio è pronto. Crea la scheda del negozio: quando il Capitano la approva la vedono tutti i tatuatori e gli studi di InkyRoad (i clienti no).' : 'Il tuo account da organizzatore è pronto. Crea la tua convention: quando il Capitano la approva finisce sulla mappa e nei giorni della fiera la città lampeggia.'}</p>
        <button class="btn primary big block" data-a="${shop ? 'shopEdit' : 'cvNew'}">${IM.ico(shop ? 'box' : 'tent')} ${shop ? 'Crea la scheda del negozio' : 'Crea la tua convention'}</button><button class="btn block" data-a="closeModal">Più tardi</button>`, { cls: 'narrow' });
      return;
    }
    IM.modal(`<div class="modal-hero emoji bounce">${pro ? '🏴‍☠️' : '⚓'}</div><h3 class="pirate center">Benvenuto a bordo, ${IM.esc(P.name.split(' ')[0])}!</h3>
      <p class="center">${pro ? 'Il tuo account da tatuatore è pronto. Lavori in uno studio che è già sulla mappa? Manda la richiesta: quando ti accettano risulti lì. Altrimenti registra il tuo studio o diventa guest artist.' : 'Ora puoi prenotare, chattare con gli studi, salvare i preferiti e raccogliere dobloni.'}</p>
      ${pro ? `<button class="btn primary big block" data-a="wizard">${IM.ico('door')} Registra il mio studio</button><button class="btn block" data-a="guestApply">${IM.ico('ship')} Sono un guest artist</button>` : `<button class="btn primary big block" data-a="closeModal">${IM.ico('map')} Esplora la mappa</button>`}`, { cls: 'narrow' });
  };

  // menu dell'account (al posto del selettore di ruolo della demo)
  IM.A.role = () => {
    if (!me) return IM.openAuth('', { mode: 'in' });
    IM.sfx('pop');
    const P = C.profile, u = IM.me();
    const extra = u.role === 'studio' && IM.myStudio() ? `Titolare di <b>${IM.esc(IM.myStudio().name)}</b>` : u.role === 'guest' && IM.myArtist() ? `Tatuatore guest <b>${IM.esc(IM.myArtist().name)}</b>` : u.role === 'piercer' && IM.myPiercer() && IM.studio(IM.myPiercer().studioId) ? `Piercer da <b>${IM.esc(IM.studio(IM.myPiercer().studioId).name)}</b>` : u.role === 'resident' && IM.myArtist() && IM.studio(IM.myArtist().studioId) ? `Tatuatore da <b>${IM.esc(IM.studio(IM.myArtist().studioId).name)}</b>` : u.role === 'shop' && IM.pro.mine() ? `Negozio <b>${IM.esc(IM.pro.mine().name)}</b>` : ROLE_NAME[P.role];
    const area = { admin: [C.isMod() ? 'Plancia del moderatore' : 'Plancia del Capitano', 'Approva studi, negozi e convention, gestisci tutto', 'crown'], studio: ['La mia Bottega', 'Agenda, chat, richieste e impostazioni', 'door'], guest: ['La mia plancia', 'Foto, profilo, tour e agenda', 'camera'], resident: ['La mia plancia', 'Foto, profilo e agenda', 'camera'], piercer: ['La mia postazione', 'Agenda, foto dei piercing e profilo', 'gem'], shop: ['Il mio negozio', 'La scheda che vedono i tatuatori', 'box'], organizer: ['Le mie convention', 'Crea e modifica le tue fiere', 'tent'] }[u.role] || ['Il mio profilo', 'Agenda, chat, richieste e impostazioni', 'user'];
    IM.modal(`<div class="acct">${IM.volto.face()}<div><h3>${IM.esc(u.name)}</h3><p class="muted">${IM.esc(P.email || '')}</p><p>${extra}</p></div></div>
      ${IM.volto.btns()}
      <div class="roles"><button class="role-card" data-a="acctMe"><span class="role-ico">${IM.ico(area[2])}</span><span><b>${area[0]}</b><small>${area[1]}</small></span>${IM.ico('chevron')}</button>
      <button class="role-card" data-a="pwChange"><span class="role-ico">${IM.ico('shield')}</span><span><b>Cambia password</b><small>Scegline una nuova per questo account</small></span></button>
      <button class="role-card" data-a="logout"><span class="role-ico">${IM.ico('logout')}</span><span><b>Esci</b><small>Puoi rientrare quando vuoi con email e password</small></span></button></div>
      ${IM.canDeleteAccount() ? `<p class="center acct-del-row"><button class="link small danger" data-a="acctDelAsk">${IM.ico('trash')} Elimina il mio account</button></p>` : ''}`, { cls: 'narrow' });
  };

  /* ---------- Elimina il mio account ----------
     1. il database controlla che si possa (il Capitano no) senza cancellare niente;
     2. cancello le foto della mia cartella (Supabase non lascia farlo dal database);
     3. il database cancella contenuti, profilo e accesso (supabase/elimina-account.sql);
     4. esco da questo telefono: da qui in poi niente più salvataggi. */
  const delErr = (e) => {
    const m = (e && e.message) || '';
    if (/delete_my_account|could not find the function|does not exist|PGRST202/i.test(m + ' ' + (e && e.code))) return 'Questa funzione non è ancora attiva: riprova più tardi o scrivi al Capitano con un ticket.';
    if (e && e.code === 'P0001' && m) return m; // messaggio scritto da noi nel database
    return errText(e);
  };
  const removeMyMedia = async () => {
    const bucket = sb.storage.from('media');
    for (let round = 0; round < 100; round++) {
      const { data, error } = await bucket.list(me, { limit: 100, offset: 0 });
      if (error) throw error;
      const files = (data || []).filter((x) => x && x.name && x.id).map((x) => `${me}/${x.name}`);
      if (!files.length) return;
      const rm = await bucket.remove(files);
      if (rm.error) throw rm.error;
      if (!rm.data || !rm.data.length) return; // niente è stato tolto: non giro a vuoto
    }
  };
  IM.F.acctDelGo = async (f, ev, form) => {
    authErr('');
    if (!IM.acctDelOk(f.word.value)) return authErr('Scrivi ELIMINA per confermare.');
    if (!me) return authErr('Devi essere dentro il tuo account.');
    authBusy(form, true, 'Controllo…');
    const chk = await sb.rpc('delete_my_account', { p_check: true });
    if (chk.error) { authBusy(form, false); return authErr(delErr(chk.error)); }
    leaving = true;
    IM.modal(`<div class="modal-hero emoji bounce">⚓</div><h3 class="center">Elimino il tuo account…</h3><p class="center muted">Cancello foto, contenuti e accesso. Non chiudere l'app per qualche secondo.</p>`, { cls: 'narrow', noClose: true });
    try { await removeMyMedia(); } catch (e) { console.warn('InkyRoad: foto non cancellate', e); }
    const { error } = await sb.rpc('delete_my_account', { p_check: false });
    if (error) {
      leaving = false;
      console.warn('InkyRoad: account non eliminato', error);
      IM.sfx('error');
      IM.modal(`<div class="modal-hero emoji">🌊</div><h3 class="center">Non sono riuscito a eliminare l'account</h3><p class="center">${IM.esc(delErr(error))}</p><p class="center muted">Riprova tra qualche minuto. Se non funziona, scrivi al Capitano con un ticket.</p><button class="btn primary big block" data-a="closeModal">Ho capito</button>`, { cls: 'narrow' });
      return;
    }
    me = null; C.user = null; C.profile = null;
    try { await sb.auth.signOut({ scope: 'local' }); } catch (e) { /* l'accesso non esiste più comunque */ }
    try { localStorage.removeItem('inkmap.cloud.game'); } catch (e) { /* niente */ }
    IM.sfx('pop');
    IM.modal(`<div class="modal-hero emoji bounce">🏝️</div><h3 class="pirate center">Account eliminato</h3><p class="center">Abbiamo cancellato il tuo account e tutti i tuoi dati. Grazie di aver navigato con InkyRoad: se vuoi tornare, la mappa è sempre qui.</p><button class="btn primary big block" data-a="acctDelDone">${IM.ico('map')} Torna alla mappa</button>`, { cls: 'narrow', noClose: true, onClose: () => location.reload() });
  };
  IM.A.acctDelDone = () => location.reload();
  IM.A.acctMe = () => { IM.closeModal(); IM.root('me'); if (IM.isMobile()) IM.setSheet('full'); };
  IM.A.demoClient = () => IM.openAuth();
  IM.resetDemo = () => {};

  /* ---------- Plancia: la ciurma (account) e i titolari degli studi ---------- */
  C.loadCrew = async () => {
    const { data, error } = await sb.from('profiles').select('id,name,role,studio_id,artist_id,seed,created_at,pic,pic_new').order('created_at', { ascending: false });
    if (error) throw error;
    if (C.isOwner()) {
      const em = await sb.rpc('crew_emails');
      if (em.error) console.warn('InkyRoad: email della ciurma', em.error.message);
      const by = new Map((em.data || []).map((x) => [x.id, x.email])); data.forEach((p) => { p.email = by.get(p.id) || ''; });
    }
    C.crew = scrub(data); C.crewAt = Date.now();
    return data;
  };
  const crewName = (uid) => { const p = (C.crew || []).find((x) => x.id === uid); return p ? p.name : null; };
  C.ownerName = (s) => (s.ownerId ? crewName(s.ownerId) || 'account' : null);
  const ROLE_PILL = { client: ['Cliente', 'grey'], school: ['Scuola', 'blue'], tattoo: ['Tatuatore', 'orange'], studio: ['Titolare', 'green'], staff: ['Staff studio', 'green'], guest: ['Guest', 'blue'], piercer: ['Piercer', 'orange'], shop: ['Negozio', 'white'], organizer: ['Convention', 'white'], mod: ['Moderatore', 'blue'], admin: ['Capitano', 'red'] };

  C.crewTab = () => {
    if (!C.crew) { C.loadCrew().then(() => IM.refresh()).catch((e) => IM.toast(errText(e), 'info')); return h.empty('Carico la ciurma…', 'users'); }
    const q = IM.norm(S.ui.cq || '');
    const list = C.crew.filter((p) => !q || IM.norm(p.name + ' ' + (p.email || '')).includes(q));

    const pcWait = C.crew.filter((p) => p.role === 'piercer' && !p.artist_id);
    let html = `<p class="muted small">Qui ci sono tutti gli account. Tocca un tatuatore per affidargli uno studio (per esempio quello di Milano): da quel momento, entrando con il suo account, gestisce agenda, guest, appuntamenti e foto.${C.isOwner() ? ' Puoi anche nominare dei <b>moderatori</b>: approvano studi e tatuatori al posto tuo, ma solo tu puoi nominarli o toglierli.' : ' I ruoli dei moderatori e del Capitano li cambia solo il proprietario.'}</p>`;

    if (pcWait.length) html += `<div class="note orange">${IM.ico('gem')} <span><b>${pcWait.length}</b> ${pcWait.length === 1 ? 'piercer aspetta di essere collegato' : 'piercer aspettano di essere collegati'} a uno studio (trovi le loro richieste in <b>Richieste</b>).</span></div>`;
    html += `<label class="search-in">${IM.ico('search')}<input type="search" placeholder="${C.isOwner() ? 'Cerca nome o email…' : 'Cerca nome…'}" value="${IM.esc(S.ui.cq || '')}" data-in="cq"></label>`;
    html += '<div id="cq-res">' + (list.length ? list.map((p) => {
      const [l, k] = ROLE_PILL[p.role] || ['?', 'grey'];
      const s = p.studio_id ? IM.studio(p.studio_id) : null, a = p.artist_id ? IM.artist(p.artist_id) : null;
      const sh = p.role === 'shop' ? (D().shops || []).find((x) => x.ownerId === p.id) : null;
      const sub = (p.role === 'studio' || p.role === 'staff') ? (s ? `${IM.esc(s.name)} · ${IM.esc(s.city)}` : 'Studio non trovato') : p.role === 'guest' ? (a ? IM.esc(a.name) : 'Profilo guest non trovato') : p.role === 'piercer' ? (a && IM.studio(a.studioId) ? 'Piercer da ' + IM.esc(IM.studio(a.studioId).name) : 'Non ancora collegato a uno studio') : p.role === 'tattoo' ? (a && IM.studio(a.studioId) ? 'Lavora da ' + IM.esc(IM.studio(a.studioId).name) : 'Guest') : sh ? `${IM.esc(sh.name)} · ${IM.esc(sh.city)}` : IM.esc(p.email || '');
      return `<button class="card row-card crew-row ${p.role}" data-a="crewEdit" data-id="${p.id}"><span class="post-av">${h.av(p)}</span><span><b>${IM.esc(p.name)}${p.id === me ? ' (tu)' : ''}</b><small>${sub} · dal ${IM.fmtDay(String(p.created_at).slice(0, 10))}</small></span>${h.pill(l, k)}</button>`;
    }).join('') : h.empty('Nessun account trovato.', 'users')) + '</div>';
    return html;
  };
  IM.IN.cq = (el) => { S.ui.cq = el.value; IM.typing('cq', () => IM.refreshPart('#cq-res')); };
  // «ha già un titolare» solo se il titolare è un altro account (prima confrontava lo studio con il titolare e lo scriveva sempre)
  const studioOptions = (sel, uid) => D().studios.slice().sort((x, y) => x.city.localeCompare(y.city) || x.name.localeCompare(y.name))
    .map((s) => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${IM.esc(s.city)} · ${IM.esc(s.name)}${s.ownerId && s.ownerId !== uid ? ' (ha già un titolare)' : ''}</option>`).join('');
  IM.A.crewEdit = (el) => {
    const p = (C.crew || []).find((x) => x.id === el.dataset.id); if (!p) return;
    const guests = D().artists.filter((a) => a.guest && a.status === 'approved').sort((x, y) => x.name.localeCompare(y.name));
    const pcs = D().artists.filter((a) => a.kind === 'piercer' && a.status === 'approved').sort((x, y) => x.name.localeCompare(y.name));
    const self = p.id === me, owner = C.isOwner();
    const locked = self || p.role === 'admin' || (!owner && p.role === 'mod');
    const lockMsg = self ? (owner ? 'Questo sei tu: sei il proprietario dell\'app e il tuo ruolo non si cambia da qui.' : 'Questo sei tu: il tuo ruolo lo cambia solo il proprietario.')
      : p.role === 'admin' ? 'È il proprietario dell\'app: il suo ruolo non si cambia da qui.' : 'È un moderatore: solo il proprietario può cambiargli ruolo.';
    const roles = Object.entries(ROLE_NAME).filter(([k]) => k !== 'admin' && (owner || k !== 'mod') && (k !== 'staff' || p.role === 'staff'));
    IM.modal(`<div class="acct">${h.av(p, 'xl')}<div><h3>${IM.esc(p.name)}</h3><p class="muted">${IM.esc(p.email || '')}</p></div></div>
      ${locked ? '<div class="note blue">' + IM.ico('info') + ' <span>' + lockMsg + '</span></div>' : `
      <form data-form="crewSave" class="form"><input type="hidden" name="id" value="${p.id}">
        <label class="fld"><span>Ruolo</span><select name="role" data-ch="crewRole">${roles.map(([k, n]) => `<option value="${k}" ${p.role === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="fld crew-st" ${p.role === 'studio' ? '' : 'hidden'}><span>Studio affidato (ne diventa titolare)</span><select name="studio"><option value="">— scegli lo studio —</option>${studioOptions(p.studio_id, p.id)}</select></label>
        <label class="fld crew-rs" ${p.role === 'tattoo' ? '' : 'hidden'}><span>Studio in cui lavora</span><select name="works"><option value="">— nessuno: è guest —</option>${D().studios.filter((s) => s.status === 'approved').sort((x, y) => x.city.localeCompare(y.city) || x.name.localeCompare(y.name)).map((s) => `<option value="${s.id}" ${p.role === 'tattoo' && s.id === ((IM.artist(p.artist_id) || {}).studioId || '') ? 'selected' : ''}>${IM.esc(s.city)} · ${IM.esc(s.name)}</option>`).join('')}</select></label>
        <label class="fld crew-gs" ${p.role === 'guest' ? '' : 'hidden'}><span>Profilo guest artist</span><select name="guest"><option value="">— scegli il profilo —</option>${guests.map((a) => `<option value="${a.id}" ${a.id === p.artist_id ? 'selected' : ''}>${IM.esc(a.name)}${a.alias ? ' «' + IM.esc(a.alias) + '»' : ''}</option>`).join('')}</select></label>
        <label class="fld crew-pc" ${p.role === 'piercer' ? '' : 'hidden'}><span>Profilo piercer</span><select name="piercer"><option value="">— nessuno: aspetta la sua richiesta —</option>${pcs.map((a) => `<option value="${a.id}" ${a.id === p.artist_id ? 'selected' : ''}>${IM.esc(a.name)} · ${IM.esc((IM.studio(a.studioId) || {}).name || '')}${a.userId && a.userId !== p.id ? ' (già collegato)' : ''}</option>`).join('')}</select></label>
        <p class="tiny muted">Il titolare gestisce la Bottega del suo studio. Se lo studio aveva già un titolare, quello torna «Tatuatore».${owner ? ' «Moderatore» approva studi e tatuatori e gestisce la Plancia, ma non nomina altri moderatori: dallo solo a chi ti aiuta davvero.' : ''}</p>
        <p class="form-err" id="auth-err" role="alert"></p>
        <button class="btn primary big" type="submit">${IM.ico('check')} Salva</button></form>`}`, { cls: 'narrow' });
  };
  IM.IN.crewRole = (el) => {
    const f = el.form;
    f.querySelector('.crew-st').hidden = el.value !== 'studio';
    f.querySelector('.crew-rs').hidden = el.value !== 'tattoo';
    f.querySelector('.crew-gs').hidden = el.value !== 'guest';
    f.querySelector('.crew-pc').hidden = el.value !== 'piercer';
  };
  IM.F.crewSave = async (f, ev, form) => {
    const uid = f.id.value, role = f.role.value, sid = f.studio.value || null, aid = role === 'piercer' ? (f.piercer.value || null) : (f.guest.value || null);
    if (role === 'studio' && !sid) return authErr('Scegli lo studio da affidare.');
    if (role === 'guest' && !aid) return authErr('Scegli il profilo guest artist.');
    authBusy(form, true, 'Salvo…');
    try {
      const was = C.crew.find((x) => x.id === uid) || {}, here = was.role === 'tattoo' && was.artist_id ? (IM.artist(was.artist_id) || {}).studioId || null : null, to = role === 'tattoo' ? f.works.value || null : null;
      // chi cambia ruolo esce prima dallo studio in cui lavora, con il suo profilo
      if (here && !to) { await rpcOrThrow('join_remove', { p_uid: uid }); await C.reload(); }
      if (was.role !== role || role !== 'tattoo') await C.applyCrew(uid, role, sid, aid);
      if (to && to !== here) await rpcOrThrow('join_move', { p_uid: uid, p_studio: to });
      if (to) await C.reload();
    } catch (e) { authBusy(form, false); return authErr(errText(e).replace(/^Qualcosa è andato storto: /, '')); }
    IM.closeModal(); IM.sfx('level'); IM.refresh();
    const p = C.crew.find((x) => x.id === uid);
    IM.toast(role === 'studio' ? `<b>${IM.esc(p.name)}</b> ora è titolare di <b>${IM.esc(IM.studio(sid).name)}</b> ⚓` : `<b>${IM.esc(p.name)}</b>: ${ROLE_NAME[role]}`, 'check', 'gold');
  };
  // affida uno studio o un profilo guest a un account (e scioglie i legami vecchi)
  C.applyCrew = async (uid, role, sid, aid, quiet) => {
    const d = D();
    const setP = async (id, patch) => {
      const { error } = await sb.from('profiles').update(patch).eq('id', id);
      if (error) throw error;
      const p = (C.crew || []).find((x) => x.id === id); if (p) Object.assign(p, patch);
    };
    const dropped = [];
    for (const s of d.studios) {
      if (s.ownerId === uid && !(role === 'studio' && s.id === sid)) s.ownerId = null;
      if (role === 'studio' && s.id === sid && s.ownerId && s.ownerId !== uid && uu(s.ownerId)) dropped.push([s.ownerId, { role: 'tattoo', studio_id: null }]);
    }
    // guest e piercer si collegano a un profilo artista; un piercer può anche restare senza profilo (aspetta la richiesta)
    const linked = (role === 'guest' || role === 'piercer') && !!aid;
    for (const a of d.artists) {
      if (a.userId === uid && !(linked && a.id === aid)) {
        // il tatuatore che diventa titolare entra nel suo studio con il suo profilo e le sue foto
        if (role === 'studio' && a.kind !== 'piercer') { a.studioId = sid; a.guest = false; d.works.forEach((w) => { if (w.artistId === a.id) w.studioId = sid; }); } else if (role === 'tattoo' && a.kind !== 'piercer') continue; else { a.userId = null; if (a.self && !a.studioId) a.status = 'removed'; }
      }
      if (linked && a.id === aid && a.userId && a.userId !== uid && uu(a.userId)) dropped.push([a.userId, { role: a.kind === 'piercer' ? 'piercer' : 'tattoo', artist_id: null }]);
    }
    if (role === 'studio') IM.studio(sid).ownerId = uid;
    if (linked) IM.artist(aid).userId = uid;
    await C.sync();
    for (const [id, patch] of dropped) await setP(id, patch);
    await setP(uid, { role, studio_id: role === 'studio' ? sid : null, artist_id: linked ? aid : null });
    const who = (C.crew || []).find((x) => x.id === uid);
    d.log.push({ id: IM.uid('l'), t: Date.now(), by: IM.byWho(), text: role === 'studio' ? `Affidato «${IM.studio(sid).name}» a ${who ? who.name : 'un account'}` : `${who ? who.name : 'Un account'} ora è ${ROLE_NAME[role]}` });
    if (!quiet && role === 'mod') IM.notify(uid, '🛡️ Il Capitano ti ha nominato moderatore: trovi la Plancia nel menu in basso.');
    if (!quiet && role === 'piercer' && linked) IM.notify(uid, `💎 Sei collegato come piercer da «${(IM.studio(IM.artist(aid).studioId) || {}).name || 'uno studio'}»: apri la tua postazione!`);
    if (!quiet && (role === 'studio' || role === 'guest')) IM.notify(uid, role === 'studio' ? `🎉 Il Capitano ti ha affidato «${IM.studio(sid).name}»: apri la tua Bottega!` : '🎉 Il tuo profilo guest è verificato: apri il tuo tour!');
    IM.save();
    await C.sync();
  };
  // titolare dalla scheda di uno studio (Plancia → Studi → Modifica)
  C.ownerField = (s) => {
    if (!C.crew) return '';
    const people = C.crew.filter((p) => p.role !== 'admin' && p.role !== 'mod').sort((x, y) => x.name.localeCompare(y.name));
    return `<label class="fld"><span>Titolare (account che gestisce lo studio)</span><select name="owner"><option value="">— nessun titolare —</option>${people.map((p) => `<option value="${p.id}" ${p.id === s.ownerId ? 'selected' : ''}>${IM.esc(p.name)} · ${IM.esc(p.email || '')}${p.role === 'studio' && p.studio_id !== s.id ? ' (ha già uno studio)' : ''}</option>`).join('')}</select></label>`;
  };
  C.saveOwner = async (s, uid) => {
    const prev = s.ownerId || null;
    if ((uid || null) === prev) return false;
    const w = uid && (C.crew || []).find((x) => x.id === uid);
    if (w && w.role === 'tattoo' && w.artist_id) { await rpcOrThrow('join_remove', { p_uid: uid }); await C.reload(); s = IM.studio(s.id); }
    if (uid) await C.applyCrew(uid, 'studio', s.id, null);
    else if (prev && uu(prev)) await C.applyCrew(prev, 'tattoo', null, null);
    else { s.ownerId = null; IM.save(); }
    return true;
  };

  /* ---------- Plancia: studi di esempio ---------- */
  C.adminHome = () => {
    if (!C.isOwner()) return '';
    const d = D(), demo = d.studios.filter((s) => s.demo).length;
    // la mappa online parte pulita: niente studi di esempio, solo quelli che approvi
    if (!d.studios.length) return `<div class="note grey">${IM.ico('map')} <span><b>La mappa è ancora vuota.</b> Ogni studio che approvi da <b>Richieste</b> compare sulla mappa come puntino arancione.</span></div>`;
    if (demo) return `<div class="note grey">${IM.ico('info')} <span>Sulla mappa ci sono <b>${demo}</b> studi di esempio. Puoi affidarne uno a un tatuatore (Plancia → Ciurma) oppure <button class="link" data-a="clearDemoAsk">togliere tutti quelli senza titolare</button>.</span></div>`;
    return '';
  };
  IM.A.seedDemo = async (el) => {
    el.disabled = true; el.innerHTML = 'Carico…';
    try {
      const d = IM.dataDefs.build();
      IM.dataDefs.seedCalendar(d); IM.dataDefs.seedConventions(d);
      if (IM.dataDefs.linkGuestConvs) IM.dataDefs.linkGuestConvs(d);
      d.studios.forEach((s) => { s.ownerId = null; });
      d.bookings.forEach((b) => { b.clientId = null; });
      const rows = [];
      DEMO_COLS.forEach((col) => (d[col] || []).forEach((r) => { r.demo = true; rows.push(rowOf(col, r)); }));
      for (let i = 0; i < rows.length; i += 300) {
        const { error } = await sb.from('docs').upsert(rows.slice(i, i + 300));
        if (error) throw error;
      }
      IM.toast('Studi di esempio caricati!', 'check', 'gold');
      setTimeout(() => IM.A.cloudReload(), 600);
    } catch (e) { IM.toast(errText(e), 'info'); el.disabled = false; el.innerHTML = 'Riprova'; }
  };
  IM.A.clearDemoAsk = () => IM.modal(`<h3>Togliere gli studi di esempio?</h3><p class="muted">Spariscono dalla mappa gli studi di esempio senza titolare, con i loro artisti, foto, post e agende. Gli studi veri e quelli affidati a un tatuatore restano. Non si può annullare.</p><div class="row-btns"><button class="btn" data-a="closeModal">Annulla</button><button class="btn primary danger" data-a="clearDemo">${IM.ico('trash')} Sì, toglili</button></div>`, { cls: 'narrow' });
  IM.A.clearDemo = async (el) => {
    el.disabled = true;
    const d = D(), gone = new Set(d.studios.filter((s) => s.demo && !s.ownerId).map((s) => s.id));
    const guestsKept = new Set(d.artists.filter((a) => a.guest && a.userId).map((a) => a.id));
    const kill = [];
    d.studios.forEach((s) => { if (gone.has(s.id)) kill.push(['studios', s.id]); });
    d.artists.forEach((a) => { if (a.demo && (gone.has(a.studioId) || (a.guest && !guestsKept.has(a.id)))) kill.push(['artists', a.id]); });
    const deadArt = new Set(kill.filter(([c]) => c === 'artists').map(([, id]) => id));
    d.works.forEach((w) => { if (w.demo && (gone.has(w.studioId) || deadArt.has(w.artistId))) kill.push(['works', w.id]); });
    ['posts', 'closures', 'bookings'].forEach((c) => d[c].forEach((r) => { if (r.demo && !r._ro && (gone.has(r.studioId) || deadArt.has(r.artistId))) kill.push([c, r.id]); }));
    d.conventions.forEach((c) => { if (c.demo) kill.push(['conventions', c.id]); });
    try {
      for (const c of DEMO_COLS) {
        const ids = kill.filter(([x]) => x === c).map(([, id]) => id);
        for (let i = 0; i < ids.length; i += 200) {
          const { error } = await sb.from('docs').delete().eq('col', c).in('id', ids.slice(i, i + 200));
          if (error) throw error;
        }
      }
      IM.toast('Studi di esempio tolti.', 'check');
      setTimeout(() => IM.A.cloudReload(), 500);
    } catch (e) { IM.toast(errText(e), 'info'); el.disabled = false; }
  };
})(window.IM);
