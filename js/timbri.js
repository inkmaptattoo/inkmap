/* InkyRoad — timbri degli studi e pagina del cliente.
   - Chi lavora in uno studio (titolare, staff con l'agenda, tatuatore, piercer) mette un timbro al cliente che si è
     tatuato: il cliente riceve 100 dobloni. Uno al giorno per cliente e studio.
   - Ognuno personalizza il suo timbro: forma, colore, disegno e una frase. Il nome è sempre quello dello studio.
   - Il cliente ha la sua pagina: una frase, le foto dei suoi tatuaggi e l'album dei timbri. Di base è chiusa: la apre
     lui ai tatuatori. Per farsi timbrare basta l'appuntamento oppure il suo codice (o il QR).
   Online decide tutto il database (supabase/timbri.sql); qui c'è solo quello che si vede. */
'use strict';
(function (IM) {
  const S = IM.S, TM = IM.tm = {};
  const D = () => S.data, h = () => IM.h, esc = (x) => IM.esc(x), ON = () => !!(IM.cloud && IM.cloud.on);
  const COINS = 100, first = (n) => String(n || '').split(' ')[0];
  const fail = (e) => { IM.sfx('error'); IM.toast(esc((e && e.message) || String(e)), 'info'); };

  /* ================= IL DISEGNO DEL TIMBRO ================= */
  const SHAPES = { tondo: 'Tondo', merlato: 'Francobollo', sole: 'Sole', ottagono: 'Ottagono', esagono: 'Esagono', scudo: 'Scudo' };
  const COLORS = [['#b3261e', 'Rosso'], ['#1f4e8c', 'Blu'], ['#1f6b3a', 'Verde'], ['#6b2d8c', 'Viola'], ['#b8500f', 'Arancio'], ['#0f6b73', 'Petrolio'], ['#97205a', 'Magenta'], ['#2b1a10', 'Nero']];
  const own = {
    teschio: '<path d="M12 3c-4.700 0-8 3.200-8 7.400 0 2.700 1.300 4.500 3 5.700V19a1.500 1.500 0 0 0 1.500 1.500h7A1.500 1.500 0 0 0 17 19v-2.900c1.700-1.200 3-3 3-5.700C20 6.200 16.700 3 12 3z"/><circle cx="8.800" cy="11" r="1.600" fill="currentColor"/><circle cx="15.200" cy="11" r="1.600" fill="currentColor"/><path d="M12 13.600l-.900 1.700h1.800zM10.300 20.300v-2.200M13.700 20.300v-2.200"/>',
    rosa: '<path d="M12 12.500c-3.600 0-5.600-2.300-5.600-5.300 1.600.200 2.600-.300 3-1.700 1.200-1.700 4-1.700 5.200 0 .400 1.400 1.400 1.900 3 1.700 0 3-2 5.300-5.600 5.300z"/><path d="M12 9.700c-1.300 0-2.200-.900-2.200-2.100 1.200-1.300 3.200-1.300 4.400 0 0 1.200-.900 2.100-2.200 2.100zM12 12.500V21.500M12 17.300c-2.600.300-4.300-.900-4.800-2.900 2.400-.300 4.300.700 4.800 2.900zM12 20c2.300.200 3.900-.800 4.400-2.600-2.200-.300-3.900.700-4.400 2.600z"/>',
    rondine: '<path d="M2.500 6.500c4 .200 6.600 1.700 8.200 4.200C12 7.400 15.600 5 21.500 4.500c-1.200 4.200-3.600 7-7.200 8.300l2.900 6.700-4.500-4.200-4.200 4.700 1.300-6.600C6.500 12.700 3.700 10.300 2.500 6.500z"/>',
    pugnale: '<path d="M12 22l-2.300-4.200V9.300h4.600v8.500zM6.300 9.300h11.400M12 9.300V4M10.200 3h3.600M12 12.300v5"/>'
  };
  const ICONS = [['ancora', 'anchor'], ['nave', 'ship'], ['teschio'], ['rosa'], ['rondine'], ['pugnale'], ['cuore', 'heart'], ['stella', 'star'], ['corona', 'crown'], ['bussola', 'compass'], ['fiamma', 'flame'], ['gemma', 'gem']];
  const iconInner = (k) => own[k] || IM.ico((ICONS.find((x) => x[0] === k) || ICONS[0])[1] || 'anchor').replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  const pt = (r, a) => `${(100 + r * Math.cos(a)).toFixed(1)} ${(100 + r * Math.sin(a)).toFixed(1)}`;
  const poly = (n, r, rot) => 'M' + Array.from({ length: n }, (_, i) => pt(r, rot + i * 2 * Math.PI / n)).join('L') + 'Z';
  const outline = {
    tondo: 'M100 6A94 94 0 1 1 99.900 6Z',
    ottagono: poly(8, 96, Math.PI / 8), esagono: poly(6, 98, 0),
    sole: 'M' + Array.from({ length: 48 }, (_, i) => pt(i % 2 ? 86 : 96, i * Math.PI / 24)).join('L') + 'Z',
    merlato: (() => { const n = 26; let d = 'M' + pt(89, 0); for (let i = 1; i <= n; i++) d += `A10.800 10.800 0 0 1 ${pt(89, i * 2 * Math.PI / n)}`; return d + 'Z'; })(),
    scudo: 'M100 5C126 19 156 24 185 21C191 98 170 158 100 196C30 158 9 98 15 21C44 24 74 19 100 5Z'
  };
  // forma, colore e disegno di chi non l'ha ancora scelto: sempre gli stessi per lo stesso studio
  const full = (k) => {
    const s = IM.hash("timbro" + (k.name || "")) >>> 0, sh = Object.keys(SHAPES);
    return Object.assign({}, k, { shape: SHAPES[k.shape] ? k.shape : sh[s % sh.length], color: /^#[0-9a-f]{6}$/.test(k.color || '') ? k.color : COLORS[(s >>> 3) % COLORS.length][0], icon: ICONS.some((x) => x[0] === k.icon) ? k.icon : ICONS[(s >>> 6) % ICONS.length][0] });
  };
  let nId = 0;
  TM.svg = (look, day) => {
    const k = full(look || {}), id = 'tmp' + (++nId), r = IM.rng('t' + (k.name || '') + (day || '')), sc = k.shape === 'scudo';
    const nm = String(k.name || 'Studio').slice(0, 30), low = String(k.motto || k.city || '').slice(0, 24);
    const f1 = Math.min(27, 205 / (nm.length * 0.56)), f2 = Math.min(15, 165 / (Math.max(1, low.length) * 0.54));
    const date = day ? IM.isoDay(new Date(day + 'T12:00:00')).split('-').reverse().map((x, i) => (i === 2 ? x.slice(2) : x)).join('.') : '';
    let worn = ''; for (let i = 0; i < 16; i++) worn += `<circle cx="${(100 + (r() - 0.5) * 176).toFixed(0)}" cy="${(100 + (r() - 0.5) * 176).toFixed(0)}" r="${(0.7 + r() * 1.9).toFixed(1)}"/>`;
    return `<svg class="tm-svg" viewBox="0 0 200 200" role="img" aria-label="Timbro di ${esc(k.name || 'uno studio')}${date ? ' del ' + date : ''}" style="color:${k.color}">
      <path d="${outline[k.shape]}" fill="none" stroke="currentColor" stroke-width="6.500" stroke-linejoin="round"/>
      <g transform="${sc ? 'translate(9 4) scale(.91)' : 'translate(0 0)'}">
        ${sc ? '' : '<circle cx="100" cy="100" r="82" fill="none" stroke="currentColor" stroke-width="2"/>'}<circle cx="100" cy="100" r="50" fill="none" stroke="currentColor" stroke-width="2.400"/>
        <path id="${id}a" d="M41 100A59 59 0 0 1 159 100" fill="none"/><path id="${id}b" d="M30.500 100A69.500 69.500 0 0 0 169.500 100" fill="none"/>
        <text class="tm-nm" font-size="${f1.toFixed(1)}"><textPath href="#${id}a" startOffset="50%">${esc(nm)}</textPath></text>
        ${low ? `<text class="tm-low" font-size="${f2.toFixed(1)}"><textPath href="#${id}b" startOffset="50%">${esc(low)}</textPath></text>` : ''}
        <g transform="translate(${date ? '73 61' : '70 70'}) scale(${date ? 2.25 : 2.5})" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">${iconInner(k.icon)}</g>
        ${date ? `<text class="tm-day" x="100" y="133">${date}</text>` : ''}
      </g><g fill="#fbf1d8" opacity=".75">${worn}</g></svg>`;
  };

  /* ================= DATI: online il database, nella demo questo browser ================= */
  const rpc = (fn, args) => IM.cloud.rpc(fn, args || {});
  const dm = () => {
    const d = D();
    if (!d.tm) {
      const s = d.studios.filter((x) => x.status === 'approved'), ago = (n) => IM.addDays(IM.today(), -n);
      const st = (i, n) => ({ id: IM.uid('st'), uid: 'u-client', studioId: s[i].id, look: { name: s[i].name, city: s[i].city, who: (IM.artistsOf(s[i].id)[0] || {}).name || '' }, day: ago(n), coins: COINS, seen: true, t: Date.now() - n * 864e5 });
      d.tm = { pages: { 'u-client': { code: 'GX7K2M', open: false, bio: 'Tre rondini, due ancore e ancora tanto posto libero.' } }, photos: [], stamps: [st(3, 24), st(9, 71), st(14, 160)] };
    }
    return d.tm;
  };
  const dmPage = (uid) => { const t = dm(); return t.pages[uid] || (t.pages[uid] = { code: Array.from({ length: 6 }, () => IM.pick(Math.random, 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'.split(''))).join(''), open: false, bio: '' }); };
  const dmKnown = (uid) => { const s = TM.studio(); return !!s && (D().bookings.some((b) => b.studioId === s.id && b.clientId === uid) || D().threads.some((t) => t.studioId === s.id && t.clientId === uid) || dm().stamps.some((x) => x.studioId === s.id && x.uid === uid)); };
  const byNew = (a, b) => b.t - a.t;
  const demo = {
    mine: async () => { const u = IM.userId(), p = dmPage(u); return { code: p.code, open: p.open, bio: p.bio, stamps: dm().stamps.filter((x) => x.uid === u).sort(byNew), photos: dm().photos.filter((x) => x.uid === u).sort(byNew) }; },
    claim: async () => { const l = dm().stamps.filter((x) => x.uid === IM.userId() && !x.seen); l.forEach((x) => { x.seen = true; }); IM.save(); return { coins: l.reduce((a, x) => a + x.coins, 0), ids: l.map((x) => x.id) }; },
    save: async (open, bio) => { Object.assign(dmPage(IM.userId()), { open, bio }); IM.save(); },
    addPhoto: async (src, note) => { dm().photos.push({ id: IM.uid('cp'), uid: IM.userId(), path: src, note, status: 'new', t: Date.now() }); IM.save(); },
    delPhoto: async (id) => { dm().photos = dm().photos.filter((x) => x.id !== id); IM.save(); },
    clients: async (q) => {
      const s = TM.studio(), n = IM.norm(q.trim()), today = IM.today();
      return Object.values(D().users).filter((u) => u.role === 'client').map((u) => { const p = dmPage(u.id), l = dm().stamps.filter((x) => x.uid === u.id && x.studioId === s.id); return { uid: u.id, name: u.name, seed: u.seed, pic: u.pic, open: p.open, known: dmKnown(u.id), bycode: p.code === q.trim().toUpperCase(), today: D().bookings.some((b) => b.studioId === s.id && b.clientId === u.id && b.date === today), n: l.length, done: l.some((x) => x.day === today) }; })
        .filter((c) => (!n ? c.known : c.bycode || ((c.known || c.open) && IM.norm(c.name).includes(n))));
    },
    give: async (uid, code) => {
      const s = TM.studio(), u = D().users[uid], a = TM.artist(), p = dmPage(uid); if (!u || u.role !== 'client') throw new Error('I timbri si mettono solo ai clienti.');
      if (!(p.open || p.code === String(code || '').toUpperCase() || dmKnown(uid))) throw new Error('Chiedi al cliente il suo codice: lo trova in Profilo, La mia pagina.');
      if (dm().stamps.some((x) => x.uid === uid && x.studioId === s.id && x.day === IM.today())) throw new Error(`Oggi ${first(u.name)} ha già il timbro del tuo studio.`);
      const x = { id: IM.uid('st'), uid, studioId: s.id, artistId: a ? a.id : null, look: TM.look(), day: IM.today(), coins: COINS, seen: false, t: Date.now(), by: IM.userId() }; dm().stamps.push(x);
      IM.notify(uid, `🎖️ «${s.name}» ti ha messo un timbro: +${COINS} dobloni!`); IM.save(); return Object.assign({ client: u.name }, x);
    },
    undo: async (id) => { const x = dm().stamps.find((y) => y.id === id); if (!x || x.seen) throw new Error('Il cliente ha già visto questo timbro: non si può più togliere.'); dm().stamps = dm().stamps.filter((y) => y !== x); IM.save(); },
    given: async () => { const l = dm().stamps.filter((x) => x.studioId === TM.studio().id).sort(byNew); return { total: l.length, list: l.slice(0, 20).map((x) => Object.assign({ client: (D().users[x.uid] || {}).name || 'Cliente', mine: true }, x)) }; },
    page: async (uid, code) => {
      const u = D().users[uid], p = dmPage(uid), s = TM.studio(), f = p.open || IM.role() === 'admin'; if (!u || !(f || p.code === String(code || '').toUpperCase() || dmKnown(uid))) throw new Error('Questa pagina è chiusa: il cliente può aprirla da Profilo, La mia pagina.');
      const l = dm().stamps.filter((x) => x.uid === uid && (f || (s && x.studioId === s.id))).sort(byNew);
      return { uid, name: u.name, seed: u.seed, pic: u.pic, open: p.open, bio: f ? p.bio : '', stamps: l, photos: f ? dm().photos.filter((x) => x.uid === uid).sort(byNew) : [], done: !!s && l.some((x) => x.studioId === s.id && x.day === IM.today()) };
    },
    queue: async () => dm().photos.filter((x) => x.status === 'new').map((x) => Object.assign({ name: (D().users[x.uid] || {}).name || 'Cliente' }, x)),
    okPhoto: async (id) => { const p = dm().photos.find((x) => x.id === id); if (p) p.status = 'approved'; IM.save(); }
  };
  const cloud = {
    mine: () => rpc('my_stamps'), claim: () => rpc('stamps_claim'), save: (open, bio) => rpc('page_save', { p_open: open, p_bio: bio }),
    addPhoto: async (src, note) => { const path = await IM.cloud.upPic(src, 'tatuaggio'); try { await rpc('client_photo_add', { p_path: path, p_note: note }); } catch (e) { IM.cloud.dropFile(IM.cloud.picUrl(path)); throw e; } },
    delPhoto: async (id) => { const path = await rpc('client_photo_del', { p_id: id }); if (path) IM.cloud.dropFile(IM.cloud.picUrl(path)); },
    clients: (q) => rpc('stamp_clients', { p_q: q }), give: async (uid, code) => { await IM.cloud.sync(); return rpc('stamp_give', { p_uid: uid, p_code: code || null }); }, undo: (id) => rpc('stamp_undo', { p_id: id }),
    given: () => rpc('stamps_given'), page: (uid, code) => rpc('client_page', { p_uid: uid, p_code: code || null }), queue: () => rpc('client_photo_queue'), okPhoto: (id) => rpc('client_photo_ok', { p_id: id })
  };
  const api = () => (ON() ? cloud : demo);
  const redraw = (...v) => { if (v.includes(IM.top().v)) IM.refresh(); };
  // cliente vero: non un tatuatore o un piercer in attesa, che usano la stessa area
  const isClient = () => IM.role() === 'client' && !S.session.pro && !S.session.pierc;

  /* ================= CHI PUÒ TIMBRARE ================= */
  TM.artist = () => { const u = IM.me() || {}; return D().artists.find((a) => a.userId === IM.userId() || (u.artistId && a.id === u.artistId)) || null; };
  TM.studio = () => {
    const r = IM.role(); if (r === 'studio') return IM.myStudio();
    const a = r === 'resident' || r === 'piercer' ? TM.artist() : null; return a && a.studioId ? IM.studio(a.studioId) || null : null;
  };
  const isStaff = () => !!(IM.staff && IM.staff.isStaff && IM.staff.isStaff());
  TM.can = () => { const s = TM.studio(); return !!s && s.status === 'approved' && !s.suspended && (!isStaff() || IM.staff.can('agenda')); };
  // il titolare cambia il timbro dello studio, chi ci lavora il suo. Finché non lo fa usa quello dello studio
  const mineObj = () => (IM.role() === 'studio' ? TM.studio() : TM.artist());
  TM.look = () => { const s = TM.studio() || {}, a = TM.artist(), k = (IM.role() !== 'studio' && a && a.stamp) || (a && a.studioId === s.id && a.stamp) || s.stamp || {}; return { name: s.name, city: s.city, who: a ? a.name : (IM.me() || {}).name || '', shape: k.shape, color: k.color, icon: k.icon, motto: k.motto || '' }; };

  /* ================= LA PAGINA DEL CLIENTE ================= */
  const pic = (x) => IM.picUrl(x.path);
  const tilt = (x) => ((IM.hash(x.id || '') >>> 0) % 15) - 7;
  const album = (l, pad) => `<div class="tm-album">${l.map((x) => `<button class="tm-cell" data-a="tmSee" data-id="${esc(x.id)}" style="--r:${tilt(x)}deg">${TM.svg(x.look, x.day)}</button>`).join('')}${pad ? Array.from({ length: (l.length < 3 ? 3 : Math.ceil((l.length + 1) / 3) * 3) - l.length }, () => '<span class="tm-cell void" aria-hidden="true"></span>').join('') : ''}</div>`;
  const photos = (l, act) => `<div class="gallery">${l.map((x) => `<button class="tile" data-a="${act}" data-id="${esc(x.id)}" aria-label="${esc(x.note || 'Apri la foto')}"><img src="${esc(pic(x))}" alt="" loading="lazy" decoding="async"></button>`).join('')}</div>`;
  const load = async () => { TM.me = await api().mine(); return TM.me; };
  // (demo) cambiando ruolo si ricomincia da capo
  TM.reset = () => { TM.me = TM.cl = TM.gv = TM.pg = null; TM.err = ''; TM.queue = []; if (isClient()) TM.check(); if (IM.role() === 'admin') TM.loadQueue().then(IM.renderNav); };
  const busy = {};
  const lazy = (k, fn, ...v) => { if (busy[k]) return; busy[k] = 1; fn().then(() => { busy[k] = 0; redraw(...v); }).catch((e) => { TM.err = (e && e.message) || String(e); setTimeout(() => { busy[k] = 0; }, 8000); redraw(...v); }); };
  const waiting = () => (TM.err ? h().empty(esc(TM.err), 'info') : '<p class="muted center">Un attimo…</p>');
  const plural = (n) => `${n} ${n === 1 ? 'timbro' : 'timbri'}`;

  // bottone nel Profilo del cliente
  TM.myCard = () => {
    if (!isClient()) return '';
    if (!TM.me) lazy('me', load, 'me', 'log');
    const l = TM.me ? TM.me.stamps : [];
    return `<button class="card tm-card" data-a="tmMine">${TM.svg(l[0] ? l[0].look : { name: 'InkyRoad', motto: 'Il tuo album', shape: 'tondo', color: '#b3261e', icon: 'ancora' }, l[0] && l[0].day)}<span><b>La mia pagina e i miei timbri</b><small>${TM.me ? (l.length ? `${plural(l.length)} da ${new Set(l.map((x) => x.studioId)).size} studi` : `Dopo ogni tatuaggio fatti timbrare: +${COINS} dobloni`) : 'Il tuo codice, i timbri e i tuoi tatuaggi'}</small></span>${IM.ico('chevron')}</button>`;
  };
  TM.diary = () => {
    if (!isClient()) return '';
    if (!TM.me) { lazy('me', load, 'me', 'log'); return ''; }
    return h().sec('Timbri degli studi', `<button class="link" data-a="tmMine">La mia pagina</button>`) + album(TM.me.stamps.slice(0, 6), true);
  };
  IM.A.tmMine = () => { IM.sfx('pop'); IM.go('pagina'); if (IM.isMobile()) IM.setSheet('full'); };

  IM.V.pagina = {
    render() {
      if (!isClient()) return { title: 'La mia pagina', icon: 'user', html: h().empty('Questa pagina è per i clienti.', 'user') };
      const m = TM.me, u = IM.me(); if (!m) { lazy('me', load, 'pagina'); return { title: 'La mia pagina', icon: 'user', html: waiting() }; }
      const html = `<div class="profile-head">${IM.volto.face()}<div><h2 class="pirate">${esc(u.name)}</h2><p class="muted">${plural(m.stamps.length)} · ${m.photos.length} ${m.photos.length === 1 ? 'tatuaggio' : 'tatuaggi'}</p></div></div>
        <button class="card tm-code" data-a="tmCode"><span class="tm-qr">${IM.qr.svg(link(m.code), 84)}</span><span><small>Il tuo codice</small><b>${esc(m.code)}</b><small>Fallo vedere al tatuatore: ti mette il timbro e ricevi ${COINS} dobloni.</small></span></button>
        ${h().sec('I miei timbri', `<small class="muted">${m.stamps.length}</small>`)}${album(m.stamps, true)}
        ${m.stamps.length ? '' : '<p class="muted small center">Il primo timbro arriva quando ti tatui in uno studio della mappa.</p>'}
        ${IM.cura ? IM.cura.card(true) : ''}
        ${h().sec('I miei tatuaggi', `<small class="muted">${m.photos.length}/30</small>`)}
        <label class="btn primary block up-btn">${IM.ico('camera')} Aggiungi la foto di un tatuaggio<input type="file" accept="image/*" data-ch="tmPick"></label>
        ${m.photos.length ? photos(m.photos, 'tmPhoto') : ''}
        <p class="tiny muted">Solo foto dei tuoi tatuaggi. Niente nudi o parti intime in vista, niente foto di altri. I moderatori le guardano tutte.</p>
        ${h().sec('Chi vede la mia pagina')}
        <form data-form="tmSave" class="form card pad">
          <label class="switch"><input type="checkbox" name="open" ${m.open ? 'checked' : ''}><span class="sw"></span><span><b>Aperta ai tatuatori</b><small>I tatuatori registrati ti trovano per nome e vedono frase, foto e timbri. Se è chiusa ti trova solo chi ha un tuo appuntamento o il tuo codice, e vede soltanto nome, avatar e i timbri del suo studio.</small></span></label>
          <label class="fld"><span>La tua frase</span><input name="bio" maxlength="160" value="${esc(m.bio)}" placeholder="Es. Amo i fiori e il blackwork"></label>
          <button class="btn primary" type="submit">${IM.ico('check')} Salva</button></form>
        <p class="tiny muted">Gli altri clienti non vedono la tua pagina. La tua email non la vede nessun tatuatore.</p>`;
      return { title: 'La mia pagina', icon: 'user', html };
    }
  };
  IM.F.tmSave = async (f) => { const open = f.open.checked, bio = f.bio.value.trim(); try { await api().save(open, bio); Object.assign(TM.me, { open, bio }); IM.sfx('pop'); IM.toast(open ? 'Salvato: ora i tatuatori possono trovarti.' : 'Salvato: la tua pagina è chiusa.', 'check'); IM.refresh(); } catch (e) { fail(e); } };
  const link = (code) => location.origin + location.pathname + '?t=' + encodeURIComponent(code);
  IM.A.tmCode = () => { const m = TM.me; if (!m) return; IM.sfx('pop'); IM.modal(`<h3 class="center">Fai vedere questo al tatuatore</h3><div class="tm-bigqr">${IM.qr.svg(link(m.code), 260)}</div><p class="tm-bigcode">${esc(m.code)}</p><p class="center muted small">In «Metti un timbro» apre la fotocamera e inquadra il quadrato, oppure scrive il codice.</p><button class="btn primary big block" data-a="closeModal">Fatto</button>`, { cls: 'narrow' }); };
  const findSt = (id) => (TM.me && IM.role() === 'client' ? TM.me.stamps : []).concat(TM.pg ? TM.pg.stamps : [], TM.gv ? TM.gv.list : []).find((x) => x.id === id);
  IM.A.tmSee = (el) => {
    const x = findSt(el.dataset.id); if (!x) return; const s = IM.studio(x.studioId); IM.sfx('pop');
    IM.modal(`<div class="tm-big">${TM.svg(x.look, x.day)}</div><h3 class="center pirate">${esc(x.look.name)}</h3><p class="center muted">${x.look.who ? 'Timbrato da ' + esc(x.look.who) + ' · ' : ''}${IM.fmtDay(x.day)}</p>${s ? `<button class="btn primary block" data-a="tmStudio" data-id="${s.id}">${IM.ico('door')} Apri lo studio</button>` : ''}`, { cls: 'narrow' });
  };
  IM.A.tmStudio = (el, ev) => { IM.closeModal(); IM.openStudio(el.dataset.id, ev); };

  /* foto dei propri tatuaggi */
  let shot = null;
  IM.IN.tmPick = async (el) => {
    const f = el.files && el.files[0]; el.value = ''; if (!f) return;
    shot = await IM.readImage(f, 1000).catch(() => null);
    if (!shot) { fail('Non riesco a leggere questa foto: provane un\'altra.'); return; }
    IM.modal(`<h3>Aggiungi alla tua pagina</h3><div class="tm-shot"><img src="${shot}" alt="La foto scelta"></div><form data-form="tmAdd" class="form"><label class="fld"><span>Due parole <small>(facoltativo)</small></span><input name="note" maxlength="60" placeholder="Es. Rosa sul braccio, fatta da Evita"></label><div class="row-btns"><button type="button" class="btn" data-a="closeModal">Annulla</button><button class="btn primary" type="submit">${IM.ico('check')} Aggiungi</button></div></form>`, { cls: 'narrow' });
  };
  IM.F.tmAdd = async (f, ev, form) => {
    if (!shot) return; const b = form.querySelector('[type=submit]'); b.disabled = true;
    try { await api().addPhoto(shot, f.note.value.trim()); shot = null; await load(); IM.closeModal(); IM.sfx('coin'); IM.toast('Foto aggiunta alla tua pagina.', 'camera'); redraw('pagina'); } catch (e) { b.disabled = false; fail(e); }
  };
  const photoModal = (x, del) => IM.modal(`<div class="tm-shot"><img src="${esc(pic(x))}" alt="${esc(x.note || 'Tatuaggio')}"></div>${x.note ? `<p class="center">${esc(x.note)}</p>` : ''}<div class="row-btns">${del ? `<button class="btn ghost danger" data-a="tmPhotoDel" data-id="${esc(x.id)}">${IM.ico('trash')} Cancella</button>` : ''}<button class="btn primary" data-a="closeModal">Chiudi</button></div>`, { cls: 'narrow' });
  IM.A.tmPhoto = (el) => { const x = TM.me && TM.me.photos.find((p) => p.id === el.dataset.id); if (x) photoModal(x, true); };
  IM.A.tmPhotoSee = (el) => { const x = TM.pg && TM.pg.photos.find((p) => p.id === el.dataset.id); if (x) photoModal(x, false); };
  IM.A.tmPhotoDel = async (el) => { if (!confirm('Cancellare questa foto dalla tua pagina?')) return; el.disabled = true; try { await api().delPhoto(el.dataset.id); await load(); IM.closeModal(); IM.sfx('click'); IM.toast('Foto cancellata.', 'trash'); redraw('pagina'); } catch (e) { el.disabled = false; fail(e); } };

  /* arriva un timbro: dobloni e colpo di timbro. Aspetta che non ci siano altre finestre aperte */
  const free = () => !IM.$('#modal-root').classList.contains('open') && !IM.$('#splash') && !IM.$('#boot');
  let checking = false;
  TM.check = async () => {
    if (checking || !isClient()) return; checking = true;
    try {
      const r = await api().claim();
      if (r && r.coins > 0) {
        await load(); redraw('pagina', 'log', 'me');
        const l = TM.me.stamps.filter((x) => r.ids.includes(x.id));
        S.game.coins += r.coins; S.game.xp += r.coins; IM.save(); // subito al sicuro, la festa può aspettare
        for (let i = 0; i < 200 && !free(); i++) await new Promise((q) => setTimeout(q, 600));
        IM.renderCoins(); if (IM.checkAch) setTimeout(IM.checkAch, 600);
        IM.modal(`<div class="tm-big hit">${TM.svg(l[0].look, l[0].day)}</div><h3 class="center pirate">${l.length > 1 ? plural(l.length) + ' nuovi!' : 'Nuovo timbro!'}</h3><p class="center">${l.length > 1 ? 'Li hai ricevuti da ' + esc(l.map((x) => x.look.name).join(', ')) : `Te lo ha messo <b>${esc(l[0].look.name)}</b>`}: <b>+${r.coins} dobloni</b>.</p><button class="btn primary big block" data-a="tmMineC">Guarda i miei timbri</button>${IM.cura ? IM.cura.stampBtn(l[0]) : ''}`, { cls: 'narrow' });
        IM.sfx('coin'); setTimeout(() => { IM.sfx('level'); IM.confetti({ n: 110 }); }, 380);
      }
    } catch (e) { console.warn('InkyRoad: timbri', e && e.message); }
    checking = false;
  };
  IM.A.tmMineC = () => { IM.closeModal(); IM.A.tmMine(); };

  /* ================= METTI UN TIMBRO ================= */
  const camBtn = (label, big) => (IM.lettore ? `<button class="btn primary${big ? ' big block' : ''}" data-a="tmCam">${IM.ico('camera')} ${label}</button>` : '');
  TM.proBtn = () => (TM.can() ? `<div class="card tm-pro"><button class="tm-card" data-a="tmOpen">${TM.svg(TM.look())}<span><b>Metti un timbro a un cliente</b><small>Riceve ${COINS} dobloni e il timbro del tuo studio</small></span></button><div class="row-btns">${camBtn('Apri la fotocamera')}<button class="btn" data-a="tmOpen">${IM.ico('search')} Cerca per nome</button></div></div>` : '');
  IM.A.tmOpen = () => { IM.sfx('pop'); TM.q = ''; TM.cl = TM.gv = null; IM.go('timbra'); if (IM.isMobile()) IM.setSheet('full'); };
  const loadCl = async () => { const q = TM.q || ''; const l = await api().clients(q); if (q === (TM.q || '')) { TM.cl = l; TM.clQ = q; } };
  const loadGv = async () => { TM.gv = await api().given(); };
  const row = (c) => `<div class="card row-card plain tm-row"><button class="tm-who" data-a="tmPage" data-u="${esc(c.uid)}">${h().av(c)}<span><b>${esc(c.name)}</b><small>${c.today ? 'Appuntamento oggi' : c.bycode ? 'Trovato con il codice' : c.known ? 'Vostro cliente' : 'Pagina aperta'}${c.n ? ' · ' + plural(c.n) + ' qui' : ''}</small></span></button>${c.done ? h().pill('Timbrato oggi ✓', 'green') : `<button class="btn primary small" data-a="tmGive" data-u="${esc(c.uid)}" data-n="${esc(c.name)}">Timbra</button>`}</div>`;
  const results = () => {
    if (!TM.cl) return waiting();
    if (TM.cl.length) return (TM.q ? '' : `<p class="muted small">I clienti che conosci già: chi ha l'appuntamento oggi è in cima.</p>`) + TM.cl.map(row).join('');
    return TM.q ? h().empty(`Nessun cliente per «${esc(TM.q)}». Chi tiene la pagina chiusa si trova solo con il suo codice: lo legge in Profilo → La mia pagina.`, 'search') : h().empty('Qui compaiono i clienti con un appuntamento o una chat. Per gli altri scrivi il nome o il codice.', 'users');
  };
  IM.V.timbra = {
    render() {
      if (!TM.can()) return { title: 'Metti un timbro', icon: 'users', html: h().empty('I timbri li mette chi lavora in uno studio approvato.', 'info') };
      if (!TM.cl) lazy('cl', loadCl, 'timbra'); if (!TM.gv) lazy('gv', loadGv, 'timbra');
      const gv = TM.gv, k = TM.look();
      const html = `${camBtn('Inquadra il codice del cliente', true)}<p class="muted small center tm-or">oppure cercalo per nome</p>
        <label class="search-in">${IM.ico('search')}<input type="search" placeholder="Nome o codice del cliente" aria-label="Cerca un cliente per nome o codice" value="${esc(TM.q || '')}" data-in="tmQ" autocomplete="off" autocapitalize="words" spellcheck="false"></label>
        <div id="tm-res">${results()}</div>
        ${h().sec('Il tuo timbro')}<div class="card pad tm-mine">${TM.svg(k, IM.today())}<div><b>${esc(k.name)}</b><small class="muted">${IM.role() === 'studio' ? 'Lo usa tutto lo studio' : 'È il tuo: gli altri hanno il loro'}</small>${isStaff() ? '' : `<button class="btn" data-a="tmEdit">${IM.ico('edit')} Personalizza</button>`}</div></div>
        ${IM.cura ? IM.cura.editBtn() : ''}
        ${gv && gv.list.length ? h().sec('Ultimi timbri', `<small class="muted">${gv.total} in tutto</small>`) + gv.list.slice(0, 10).map((x) => `<div class="card row-card plain tm-row"><button class="tm-mini" data-a="tmSee" data-id="${esc(x.id)}" aria-label="Vedi il timbro">${TM.svg(x.look)}</button><span><b>${esc(x.client)}</b><small>${IM.fmtDay(x.day)}${x.look.who ? ' · ' + esc(x.look.who) : ''}${x.seen ? '' : ' · non ancora visto'}</small></span>${!x.seen && x.mine ? `<button class="btn small ghost" data-a="tmUndo" data-id="${esc(x.id)}">Annulla</button>` : ''}</div>`).join('') : ''}`;
      return { title: 'Metti un timbro', icon: 'users', html };
    }
  };
  IM.IN.tmQ = (el) => { TM.q = el.value; IM.typing('tmQ', async () => { try { await loadCl(); } catch (e) { TM.cl = []; fail(e); } const b = IM.$('#tm-res'); if (b) b.innerHTML = results(); }); };
  const codeOf = (uid) => { const c = (TM.cl || []).find((x) => x.uid === uid); return c && c.bycode ? TM.q.trim() : (TM.pgCode && TM.pg && TM.pg.uid === uid ? TM.pgCode : null); };
  IM.A.tmGive = (el) => {
    if (!TM.can()) return; IM.sfx('pop');
    IM.modal(`<div class="tm-big">${TM.svg(TM.look(), IM.today())}</div><h3 class="center">Timbri ${esc(el.dataset.n)}?</h3><p class="center muted">Riceve <b>${COINS} dobloni</b>. Un timbro al giorno per cliente.</p><div class="row-btns"><button class="btn" data-a="closeModal">Annulla</button><button class="btn primary big" data-a="tmGo" data-u="${esc(el.dataset.u)}">Timbra!</button></div>`, { cls: 'narrow' });
  };
  IM.A.tmGo = async (el) => {
    el.disabled = true;
    try {
      const uid = el.dataset.u, x = await api().give(uid, codeOf(uid)); if (TM.pg && TM.pg.uid === uid) { TM.pg.stamps.unshift(x); TM.pg.done = true; }
      IM.modal(`<div class="tm-big hit">${TM.svg(x.look, x.day)}</div><h3 class="center pirate">Timbrato!</h3><p class="center"><b>${esc(x.client)}</b> riceve ${x.coins} dobloni.</p><button class="btn primary big block" data-a="closeModal">Fatto</button>`, { cls: 'narrow' });
      IM.sfx('coin'); setTimeout(() => IM.confetti({ n: 60 }), 380); TM.gv = null; (TM.cl || []).forEach((c) => { if (c.uid === uid) { c.done = true; c.n++; } }); redraw('timbra', 'cliente');
    } catch (e) { el.disabled = false; IM.closeModal(); fail(e); }
  };

  /* ---------- timbrare dalla fotocamera: si inquadra il QR del cliente e si timbra senza uscire da lì ---------- */
  // dal QR esce il link con ?t=CODICE (o il codice da solo). Il link non si apre mai: serve solo il codice
  const codeIn = (t) => { const m = /[?&]t=([A-Za-z0-9]{6})(?:&|#|$)/.exec(t) || /^\s*([A-Za-z0-9]{6})\s*$/.exec(t); return m ? m[1].toUpperCase() : null; };
  const WHERE = '<b>Profilo → La mia pagina → Il tuo codice</b>', ASK = `Il cliente apre ${WHERE}. Inquadra il quadrato.`;
  const camLow = (t, btns) => `<p>${t}</p>${btns ? `<div class="row-btns">${btns}</div>` : ''}`;
  const AGAIN = `<button class="btn" data-a="tmCamAgain">${IM.ico('camera')} Un altro cliente</button>`, WRITE = `<button class="btn" data-a="tmCamWrite">${IM.ico('edit')} Scrivi il codice</button>`;
  let shotCl = null, sayT = 0; // il cliente inquadrato
  const camSay = (t) => { IM.lettore.low(camLow(t)); clearTimeout(sayT); sayT = setTimeout(() => { if (IM.lettore.isOpen() && !shotCl) IM.lettore.low(camLow(ASK)); }, 3500); };
  // true = codice buono: la fotocamera si ferma lì
  const camRead = (t) => {
    const code = codeIn(t);
    if (!code) { IM.sfx('error'); camSay(/[?&]s=/.test(t) ? 'Questo è il QR di uno studio. Serve quello del cliente: ' + WHERE + '.' : 'Questo non è il codice di un cliente InkyRoad. Lo trova in ' + WHERE + '.'); return false; }
    clearTimeout(sayT); shotCl = { code }; IM.lettore.freeze(); IM.sfx('pop'); if (navigator.vibrate) navigator.vibrate(40);
    IM.lettore.low(camLow('Codice letto, cerco il cliente…')); camFind(shotCl); return true;
  };
  const camFind = async (s) => {
    try {
      const c = (await api().clients(s.code) || []).find((x) => x.bycode); if (shotCl !== s || !IM.lettore.isOpen()) return;
      if (!c) { IM.sfx('error'); IM.lettore.low(camLow(`Nessun cliente con il codice <b>${esc(s.code)}</b>.`, AGAIN + WRITE)); return; }
      Object.assign(s, c);
      const who = `<div class="cam-who">${h().av(c, 'lg')}<span><b>${esc(c.name)}</b><small>${c.today ? 'Appuntamento oggi' : c.n ? plural(c.n) + ' da voi' : 'Il primo timbro da voi'}</small></span></div>`;
      if (c.done) IM.lettore.low(who + camLow('Oggi ha già il timbro del tuo studio.', AGAIN + '<button class="btn primary" data-a="camX">Fine</button>'));
      else { IM.lettore.mid(`<div class="tm-big ghost">${TM.svg(TM.look(), IM.today())}</div>`); IM.lettore.low(who + `<button class="btn primary big block" data-a="tmCamGo">Timbra: +${COINS} dobloni</button><button class="link center" data-a="tmCamAgain">Non è questo cliente</button>`); }
    } catch (e) { if (shotCl === s && IM.lettore.isOpen()) { IM.sfx('error'); IM.lettore.low(camLow(esc((e && e.message) || 'Qualcosa non ha funzionato. Riprova.'), AGAIN + WRITE)); } }
  };
  IM.A.tmCam = () => {
    if (!TM.can() || !IM.lettore) return; IM.closeModal(); IM.sfx('pop'); shotCl = null;
    IM.lettore.open({ title: 'Metti un timbro', low: camLow(ASK), onText: camRead, onClose: () => { shotCl = null; clearTimeout(sayT); redraw('timbra', 'me'); },
      onFail: (why) => IM.lettore.low(camLow(why === 'permesso' ? 'La fotocamera è bloccata. Dalle il permesso nelle impostazioni del telefono (su iPhone: Impostazioni → Safari → Fotocamera) e riprova. Intanto puoi fare una foto al codice o scriverlo.' : 'Non riesco ad aprire la fotocamera. Fai una foto al codice, oppure scrivilo.', `<label class="btn primary up-btn">${IM.ico('camera')} Fai una foto<input type="file" accept="image/*" capture="environment" data-ch="tmCamPic"></label>` + WRITE)) });
  };
  IM.IN.tmCamPic = async (el) => { const f = el.files && el.files[0]; el.value = ''; if (!f) return; const t = await IM.lettore.fromFile(f); if (!IM.lettore.isOpen()) return; if (t) camRead(t); else { IM.sfx('error'); IM.toast('In questa foto non trovo il codice: avvicinati e tieni fermo il telefono.', 'info'); } };
  IM.A.tmCamAgain = () => { shotCl = null; IM.sfx('click'); IM.lettore.again(); };
  IM.A.tmCamWrite = () => { IM.lettore.close(); TM.q = ''; TM.cl = null; if (IM.top().v !== 'timbra') IM.go('timbra'); else IM.refresh(); if (IM.isMobile()) IM.setSheet('full'); const f = () => { const i = IM.$('[data-in=tmQ]'); if (i && document.activeElement !== i) i.focus(); }; f(); setTimeout(f, 700); };
  IM.A.tmCamGo = async (el) => {
    const s = shotCl; if (!s || !s.uid || !TM.can()) return; el.disabled = true;
    try {
      const x = await api().give(s.uid, s.code); if (TM.pg && TM.pg.uid === s.uid) { TM.pg.stamps.unshift(x); TM.pg.done = true; }
      TM.cl = TM.gv = null; if (!IM.lettore.isOpen()) return;
      IM.lettore.mid(`<div class="tm-big hit">${TM.svg(x.look, x.day)}</div>`); IM.lettore.low(`<h3 class="center pirate">Timbrato!</h3>` + camLow(`<b>${esc(x.client)}</b> riceve ${x.coins} dobloni.`, AGAIN + '<button class="btn primary" data-a="camX">Fine</button>'));
      if (navigator.vibrate) navigator.vibrate([30, 40, 60]); IM.sfx('coin'); setTimeout(() => IM.confetti({ n: 60 }), 380);
    } catch (e) { IM.sfx('error'); if (IM.lettore.isOpen()) { IM.lettore.mid(''); IM.lettore.low(camLow(esc((e && e.message) || 'Qualcosa non ha funzionato. Riprova.'), AGAIN + '<button class="btn primary" data-a="camX">Chiudi</button>')); } }
  };
  IM.A.tmUndo = async (el) => { if (!confirm('Togliere questo timbro?')) return; el.disabled = true; try { await api().undo(el.dataset.id); IM.sfx('click'); IM.toast('Timbro tolto.', 'trash'); } catch (e) { fail(e); } TM.cl = TM.gv = null; redraw('timbra'); };
  // dall'agenda: solo appuntamenti confermati di oggi o delle ultime due settimane
  TM.bookBtn = (b) => (b.clientId && b.status === 'confermato' && b.date <= IM.today() && b.date >= IM.addDays(IM.today(), -14) && TM.can() && TM.studio().id === b.studioId ? `<div class="bk-acts row"><button class="btn small" data-a="tmGive" data-u="${esc(b.clientId)}" data-n="${esc(b.clientName)}">${IM.ico('sparkle')} Metti il timbro</button></div>` : '');

  /* la pagina di un cliente vista da chi tatua */
  IM.A.tmPage = (el) => { const u = el.dataset.u; TM.pg = null; TM.err = ''; TM.pgCode = codeOf(u); IM.sfx('pop'); IM.go('cliente', { u }); };
  IM.V.cliente = {
    render({ u }) {
      const p = TM.pg; if (!p || p.uid !== u) { lazy('pg' + u, async () => { TM.pg = await api().page(u, TM.pgCode); }, 'cliente'); return { title: 'Cliente', icon: 'user', html: waiting() }; }
      const html = `<div class="profile-head">${h().av(p, 'xl')}<div><h2 class="pirate">${esc(p.name)}</h2>${p.bio ? `<p>${esc(p.bio)}</p>` : ''}</div></div>
        ${TM.can() ? (p.done ? `<div class="note green">${IM.ico('check')} <span>Oggi ha già il timbro del tuo studio.</span></div>` : `<button class="btn primary big block" data-a="tmGive" data-u="${esc(p.uid)}" data-n="${esc(p.name)}">Metti il timbro: +${COINS} dobloni</button>`) : ''}
        ${p.open ? '' : `<div class="note grey">${IM.ico('info')} <span>La sua pagina è chiusa: vedi solo i timbri del tuo studio.</span></div>`}
        ${h().sec('Timbri', `<small class="muted">${p.stamps.length}</small>`)}${p.stamps.length ? album(p.stamps) : h().empty('Ancora nessun timbro.', 'sparkle')}
        ${p.photos.length ? h().sec('I suoi tatuaggi', `<small class="muted">${p.photos.length}</small>`) + photos(p.photos, 'tmPhotoSee') : ''}`;
      return { title: p.name, icon: 'user', html };
    }
  };

  /* ================= PERSONALIZZA IL TIMBRO ================= */
  let ed = null;
  const edBody = () => { const k = full(Object.assign(TM.look(), ed)); return `<div class="tm-big">${TM.svg(k, IM.today())}</div>
    <div class="fld"><span>Forma</span><div class="tm-shapes">${Object.entries(SHAPES).map(([s, n]) => `<button type="button" class="tm-sh ${k.shape === s ? 'on' : ''}" data-a="tmSet" data-k="shape" data-v="${s}" aria-label="${n}" aria-pressed="${k.shape === s}"><svg viewBox="-4 -4 208 208"><path d="${outline[s]}" fill="none" stroke="currentColor" stroke-width="14" stroke-linejoin="round"/></svg></button>`).join('')}</div></div>
    <div class="fld"><span>Colore dell'inchiostro</span><div class="tm-cols">${COLORS.map(([c, n]) => `<button type="button" class="tm-col ${k.color === c ? 'on' : ''}" style="--c:${c}" data-a="tmSet" data-k="color" data-v="${c}" aria-label="${n}" aria-pressed="${k.color === c}"></button>`).join('')}</div></div>
    <div class="fld"><span>Disegno</span><div class="tm-shapes">${ICONS.map(([i]) => `<button type="button" class="tm-sh ${k.icon === i ? 'on' : ''}" data-a="tmSet" data-k="icon" data-v="${i}" aria-label="${i}" aria-pressed="${k.icon === i}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconInner(i)}</svg></button>`).join('')}</div></div>`; };
  IM.A.tmEdit = () => {
    const o = mineObj(); if (!o || !TM.can()) return; const k = full(TM.look()); ed = { shape: k.shape, color: k.color, icon: k.icon, motto: k.motto || '' }; IM.sfx('pop');
    IM.modal(`<h3>Il tuo timbro</h3><div id="tm-ed">${edBody()}</div><form data-form="tmLook" class="form"><label class="fld"><span>La frase in basso <small>(vuota: la città)</small></span><input name="motto" maxlength="22" value="${esc(ed.motto)}" placeholder="Es. Dal 2010" data-in="tmMotto"></label><p class="tiny muted">In alto c'è sempre il nome dello studio. I timbri già dati restano com'erano.</p><div class="row-btns"><button type="button" class="btn" data-a="closeModal">Annulla</button><button class="btn primary" type="submit">${IM.ico('check')} Salva il timbro</button></div></form>`, { cls: 'narrow' });
  };
  const edDraw = () => { const b = IM.$('#tm-ed'); if (b) b.innerHTML = edBody(); };
  IM.A.tmSet = (el) => { if (!ed) return; ed[el.dataset.k] = el.dataset.v; IM.sfx('click'); edDraw(); };
  IM.IN.tmMotto = (el) => { if (ed) { ed.motto = el.value; edDraw(); } };
  IM.F.tmLook = (f) => { const o = mineObj(); if (!o || !ed) return; o.stamp = { shape: ed.shape, color: ed.color, icon: ed.icon, motto: f.motto.value.trim().slice(0, 22) }; ed = null; IM.save(); IM.closeModal(); IM.sfx('coin'); IM.toast('Timbro salvato!', 'check', 'gold'); redraw('timbra', 'me'); };

  /* ================= PLANCIA: foto dei clienti da guardare ================= */
  TM.queue = [];
  TM.loadQueue = async () => { if (IM.role() !== 'admin') return; TM.queue = await api().queue() || []; };
  TM.checkHTML = () => (TM.queue.length ? h().sec('Tatuaggi sulle pagine dei clienti', `<small class="muted">${TM.queue.length}</small>`) + `<div class="ph-check">${TM.queue.map((x) => `<div class="card ph-card"><button class="ph-img" data-a="tmQSee" data-id="${esc(x.id)}" aria-label="Ingrandisci la foto"><img src="${esc(pic(x))}" alt="" loading="lazy"></button><b>${esc(x.name)}</b><small class="muted">${esc(x.note || '')}</small><div class="row-btns"><button class="btn green" data-a="tmQOk" data-id="${esc(x.id)}">${IM.ico('check')} Approva</button><button class="btn ghost danger" data-a="tmQNo" data-id="${esc(x.id)}">${IM.ico('trash')} Cancella</button></div></div>`).join('')}</div>` : '');
  const qOf = (id) => (IM.role() === 'admin' ? TM.queue.find((x) => x.id === id) : null);
  const qDone = (x) => { TM.queue = TM.queue.filter((y) => y !== x); IM.refresh(); IM.renderNav(); };
  IM.A.tmQSee = (el) => { const x = qOf(el.dataset.id); if (x) photoModal(x, false); };
  IM.A.tmQOk = async (el) => { const x = qOf(el.dataset.id); if (!x) return; el.disabled = true; try { await api().okPhoto(x.id); IM.sfx('coin'); qDone(x); } catch (e) { el.disabled = false; fail(e); } };
  IM.A.tmQNo = (el) => { const x = qOf(el.dataset.id); if (!x) return; IM.sfx('pop'); IM.modal(`<h3>${IM.ico('trash')} Cancellare questa foto?</h3><p class="muted small">Sparisce dalla pagina di <b>${esc(x.name)}</b>, che legge il motivo che scrivi qui.</p><form data-form="tmQNo" class="form"><input type="hidden" name="id" value="${esc(x.id)}"><label class="fld"><span>Perché la cancelli? *</span><textarea name="why" rows="3" required maxlength="300" placeholder="Scrivi il motivo"></textarea></label><div class="row-btns"><button type="button" class="btn" data-a="closeModal">Annulla</button><button class="btn primary danger" type="submit">${IM.ico('trash')} Cancella la foto</button></div></form>`, { cls: 'narrow' }); };
  IM.F.tmQNo = async (f) => {
    const x = qOf(f.id.value), why = f.why.value.trim().slice(0, 300); if (!x) { IM.closeModal(); return; }
    if (why.length < 3) { fail('Scrivi il motivo.'); return; }
    try { await api().delPhoto(x.id); } catch (e) { fail(e); return; }
    const body = `Era sulla tua pagina${x.note ? ' («' + x.note + '»)' : ''}. Motivo: ${why}`;
    D().tickets.unshift({ id: IM.uid('tk'), userId: x.uid, userName: x.name, role: 'client', kind: 'photo', subject: 'Foto cancellata', category: 'Foto', body, shot: null, status: 'chiuso', t: Date.now(), replies: [], unread: true });
    IM.notify(x.uid, `📸 Una tua foto è stata cancellata. ${body}`);
    D().log.push({ id: IM.uid('l'), t: Date.now(), by: IM.byWho(), text: `Cancellata una foto dalla pagina di ${x.name}: ${why}` });
    IM.save(); IM.closeModal(); IM.sfx('click'); IM.toast('Foto cancellata: riceve il motivo.', 'shield'); qDone(x);
  };

  /* ================= AVVIO ================= */
  // il QR del cliente apre l'app con ?t=CODICE: chi tatua arriva dritto su «Metti un timbro»
  TM.init = async () => {
    const KEY = 'inkmap.tcode'; let code = new URLSearchParams(location.search).get('t');
    if (code) try { history.replaceState(null, '', location.pathname + location.search.replace(/([?&])t=[^&]*&?/, '$1').replace(/[?&]$/, '') + location.hash); } catch (e) { /* niente */ }
    const fresh = !!code; // appena inquadrato: solo allora si chiede di entrare, non a ogni ricarica
    try { code = code || sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch (e) { /* niente */ }
    if (/^[A-Z0-9]{6}$/i.test(code || '')) {
      const sp = IM.$('#splash'); if (sp && (fresh || TM.can())) sp.remove();
      if (TM.can()) setTimeout(() => { TM.q = code.toUpperCase(); TM.cl = TM.gv = null; IM.go('timbra'); if (IM.isMobile()) IM.setSheet('full'); }, 400);
      else if (IM.role() === 'visitor') { try { sessionStorage.setItem(KEY, code); } catch (e) { /* niente */ } if (fresh) setTimeout(() => IM.requireAccount('Per mettere il timbro entra con il tuo account da tatuatore.'), 500); }
      else if (fresh) setTimeout(() => IM.toast('Questo è il codice di un cliente: lo usa chi lavora in uno studio per mettergli il timbro.', 'info'), 700);
    }
    if (!ON()) { const set = IM.setRole; IM.setRole = (...a) => { set(...a); TM.reset(); }; }
    if (isClient()) TM.check();
    if (IM.role() === 'admin') TM.loadQueue().then(() => IM.renderNav()).catch((e) => console.warn('InkyRoad: foto dei clienti', e && e.message));
  };
})(window.IM);
