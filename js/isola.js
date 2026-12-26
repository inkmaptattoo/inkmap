/* =====================================================================
   InkyRoad · L'Isola del Tesoro (demo e online)
   Mercatino tra tatuatori verificati: attrezzatura usata e materiale sigillato.
   - Lo vedono e lo usano solo tatuatori, guest, piercer, negozi (outlet) e staff: i clienti no.
   - Regole d'igiene da accettare prima di pubblicare: niente aghi o cartucce aperte,
     niente inchiostri aperti o scaduti, niente di già usato sulla pelle.
   - I soldi non passano dall'app: «Mi interessa» avvisa il venditore e, se ha messo il numero,
     apre WhatsApp con il messaggio già scritto. Gli annunci durano 30 giorni.
   ===================================================================== */
'use strict';
(function (IM) {
  const S = IM.S, G = IM.geo;
  const IS = IM.isola = {};
  const D = () => S.data;
  const h = () => IM.h;
  const esc = (x) => IM.esc(x == null ? '' : String(x));
  const DAYS = 30, MAX_MINE = 20, REPORTS_HIDE = 3;

  const CATS = IS.CATS = [['Macchinette', 'pen'], ['Alimentatori e pedali', 'psu'], ['Arredamento studio', 'bed'], ['Lampade', 'lamp'], ['Stampanti e stencil', 'printer'], ['Materiale sigillato', 'cart'], ['Altro', 'box']];
  const COND = IS.COND = { sealed: ['Nuovo sigillato', 'green'], likenew: ['Come nuovo', 'blue'], used: ['Usato', 'orange'] };
  const artOf = (cat) => (CATS.find((c) => c[0] === cat) || CATS[CATS.length - 1])[1];
  const RULES = [
    'Sì: macchinette, alimentatori, pedali, lettini, lampade, stampanti, arredamento.',
    'Sì: materiale <b>sigillato e non scaduto</b> (scatole di cartucce chiuse, inchiostri mai aperti).',
    '<b>Mai</b> aghi o cartucce aperte, inchiostri aperti o scaduti, niente di già usato sulla pelle.',
    'I soldi non passano da InkyRoad: vi accordate tra voi. Diffida di chi chiede anticipi strani.',
    '<b>InkyRoad non è responsabile di ciò che si vende</b>: chi pubblica l\'annuncio se ne assume ogni responsabilità (stato, igiene, provenienza, consegna).',
    'Ogni annuncio viene controllato e approvato dal Capitano o da un moderatore prima di comparire.'
  ];

  /* ---------- chi vede e chi pubblica ---------- */
  const canSee = IS.canSee = () => { const r = IM.role(); return ['studio', 'guest', 'resident', 'piercer', 'shop', 'admin'].includes(r) || !!S.session.pro || !!S.session.pierc || !!(IM.learn && IM.learn.ok()); };
  const isAdmin = () => IM.role() === 'admin';
  // chi può vendere (gli allievi senza attestato possono solo comprare)
  IS.canSell = () => canSee() && !(IM.learn && IM.learn.student());
  const ON = () => !!(IM.cloud && IM.cloud.on);
  const D_ = () => (D().market = D().market || []);
  const today = () => IM.today();
  const ok = (x) => x.status !== 'pending' && x.status !== 'rejected';
  IS.ok = ok;
  const alive = (x) => ok(x) && !x.sold && !x.removed && (x.until || '9999') >= today() && (x.reports || 0) < REPORTS_HIDE;
  IS.list = () => D_().filter(alive);
  IS.pending = () => D_().filter((x) => x.status === 'pending' && !x.removed);
  IS.mine = () => D_().filter((x) => x.uid && x.uid === IM.userId() && !x.removed);
  const seller = () => {
    const r = IM.role(), me = IM.me() || {};
    if (r === 'studio' && IM.myStudio()) { const s = IM.myStudio(); return { name: s.name, city: s.city, lat: s.lat, lon: s.lon, kind: 'studio' }; }
    if (r === 'shop' && IM.pro && IM.pro.mine()) { const s = IM.pro.mine(); return { name: s.name, city: s.city, lat: s.lat, lon: s.lon, kind: 'shop' }; }
    const a = IM.myArtist ? IM.myArtist() : null;
    if (a) { const s = a.studioId ? IM.studio(a.studioId) : null; return { name: a.name, city: s ? s.city : (a.city || 'Milano'), lat: s ? s.lat : null, lon: s ? s.lon : null, kind: 'artist' }; }
    return { name: me.name || 'Tatuatore', city: 'Milano', lat: null, lon: null, kind: r === 'admin' ? 'staff' : 'artist' };
  };

  /* ---------- dati di prova ---------- */
  IS.seed = (d) => {
    // solo nella demo: online non si inventa niente
    if ((d.isolaSeeded || 0) >= 2 || (IM.cloud && IM.cloud.on) || !d.studios || !d.studios.some((x) => x.id === 's01')) return;
    d.isolaSeeded = 2;
    const keep = (d.market || []).filter((x) => !x.demo);
    const now = Date.now(), DAY = 864e5;
    const plan = [
      ['s01', 'Macchinette', 'Macchinetta pen wireless con 2 batterie', 'likenew', 260, 'Usata pochi mesi, passo a un modello più leggero. Con valigetta.'],
      ['s03', 'Alimentatori e pedali', 'Alimentatore digitale + pedale', 'used', 70, 'Funziona benissimo, qualche graffio sul case.'],
      ['s07', 'Arredamento studio', 'Lettino regolabile nero', 'used', 320, 'Ritiro a mano in studio, non spedisco.'],
      ['s12', 'Materiale sigillato', '3 scatole cartucce RL da 20, sigillate', 'sealed', 45, 'Scadenza fra 2 anni, ho sbagliato misura.'],
      ['s19', 'Lampade', 'Lampada LED a braccio', 'likenew', 60, 'Luce fredda regolabile, praticamente nuova.'],
      ['s23', 'Stampanti e stencil', 'Stampante termica per stencil', 'used', 110, 'Con 100 fogli di carta stencil inclusi.'],
      ['s30', 'Materiale sigillato', 'Set 12 inchiostri colore, mai aperti', 'sealed', 85, 'Ancora nel cellophane, scadenza 2028.'],
      ['s37', 'Macchinette', 'Macchinetta rotativa da linea', 'used', 120, 'Ottima per linee sottili. Revisionata da poco.'],
      ['s05', 'Arredamento studio', 'Carrello porta-attrezzi in acciaio', 'likenew', 55, 'Tre ripiani, ruote frenanti.'],
      ['s15', 'Altro', 'Specchio da parete con cornice dorata', 'used', 40, 'Era nella sala d\'attesa, ritiro a mano.'],
      ['s09', 'Alimentatori e pedali', 'Pedale wireless', 'likenew', 35, 'Mai dato problemi, con caricatore.', 'pending'],
      ['s27', 'Materiale sigillato', '5 confezioni di guanti in nitrile, sigillate', 'sealed', 25, 'Taglia M, scadenza 2029.', 'pending']
    ];
    d.market = plan.filter(([sid]) => d.studios.some((x) => x.id === sid)).map(([sid, cat, title, cond, price, note, status], i) => {
      const s = d.studios.find((x) => x.id === sid);
      const a = d.artists.find((x) => x.studioId === s.id && !x.guest);
      return { id: 'mk-' + i, uid: s.ownerId || null, sellerName: a ? a.name + ' · ' + s.name : s.name, kind: 'studio', city: s.city, lat: s.lat, lon: s.lon,
        cat, title, cond, price, note, art: artOf(cat), t: now - i * DAY * 0.7, until: IM.addDays(IM.today(), DAYS - i * 2), interest: i % 3 || status ? [] : [{ name: 'Luca R.', t: now - DAY }], status: status || 'approved', demo: true };
    }).concat(keep);
  };

  /* ---------- tessera ---------- */
  const art = (x) => (IM.cat ? IM.cat.art(x) : '');
  const eur = (n) => (IM.cat ? IM.cat.eur(n) : n + ' €');
  const dist = (x) => (x.lat != null && S.loc ? IM.dist(x) : null);
  const tile = (x) => {
    const [cl, ck] = COND[x.cond] || COND.used, d = dist(x);
    return `<button class="pr-tile is-tile ${x.sold ? 'sold' : ''}" data-a="isOpen" data-id="${x.id}">
      <span class="pr-img">${art(x)}<i class="is-cond ${ck}">${cl}</i>${x.sold ? '<i class="is-sold">VENDUTO</i>' : ''}${x.kind === 'shop' ? '<i class="is-outlet">Outlet</i>' : ''}</span>
      <span class="pr-txt"><b>${esc(x.title)}</b><span class="pr-price"><em>${eur(x.price)}</em></span><small>${IM.ico('pin', 'tiny')} ${esc(x.city)}${d != null ? ' · ' + IM.fmtKm(d) : ''}</small></span></button>`;
  };

  /* ---------- chip sulla mappa e ingresso ---------- */
  IS.chip = () => {
    if (!canSee()) return '';
    const n = IS.list().length;
    return `<button class="chip spec is-chip" data-a="isola">🏝️ Isola del Tesoro${n ? ` <i>${n}</i>` : ''}</button>`;
  };
  IS.btn = () => (canSee() ? `<button class="btn block is-btn" data-a="isola">🏝️ L'Isola del Tesoro · mercatino tra tatuatori</button>` : '');

  /* ---------- l'isola ---------- */
  IM.V.isola = {
    render() {
      if (!canSee()) return { title: "L'Isola del Tesoro", icon: 'box', html: h().empty("L'Isola del Tesoro è riservata a tatuatori e studi.", 'box') };
      const cat = S.ui.isCat || '', q = IM.norm(S.ui.isQ || '');
      let list = IS.list().filter((x) => (!cat || x.cat === cat) && (!q || IM.norm(x.title + ' ' + x.note + ' ' + x.city).includes(q)));
      list = S.loc ? list.sort((a, b) => (dist(a) == null ? 1e9 : dist(a)) - (dist(b) == null ? 1e9 : dist(b))) : list.sort((a, b) => b.t - a.t);
      let html = `<div class="is-hero"><span class="is-isle" aria-hidden="true">${IS.isleSVG()}</span><p><b>L'Isola del Tesoro</b>: il mercatino tra tatuatori verificati. Attrezzatura usata e materiale sigillato, vicino a te. <button class="link small" data-a="isRules">Le regole dell'isola</button></p></div>`;
      html += IM.learn && IM.learn.student() ? `<div class="note">🎓 <span>Come allievo puoi comprare. Per vendere sull'isola serve l'attestato verificato.</span></div>` : `<button class="btn primary big block" data-a="isNew">${IM.ico('plus')} Vendi qualcosa</button>`;
      html += `<label class="search-in">${IM.ico('search')}<input type="search" placeholder="Cerca: macchinetta, lettino, cartucce…" value="${esc(S.ui.isQ || '')}" data-in="isQ"></label>`;
      html += `<div class="tags pr-cats">${[''].concat(CATS.map((c) => c[0])).map((c) => `<button class="tag ${cat === c ? 'on' : ''}" data-a="isCat" data-c="${esc(c)}">${c ? esc(c) : 'Tutto'}</button>`).join('')}</div>`;
      if (!S.loc) html += `<button class="btn outline block" data-a="locate">${IM.ico('locate')} Mostra prima i più vicini (ritiro a mano)</button>`;
      html += '<div id="is-res">' + (list.length ? `<div class="pr-grid">${list.map(tile).join('')}</div>` : h().empty('Nessun annuncio con questi filtri.', 'box')) + '</div>';
      const mine = IS.mine();
      if (mine.length) html += h().sec('I tuoi annunci', `<small class="muted">${mine.length}</small>`) + `<div class="pr-rows">${mine.map(row).join('')}</div>`;
      if (isAdmin()) {
        const pend = IS.pending();
        html = h().sec('⏳ Da approvare', `<small class="muted">${pend.length}</small>`) + (pend.length ? `<div class="pr-rows">${pend.map((x) => `<div class="pr-row"><span class="pr-th">${art(x)}</span><span class="pr-rt"><b>${esc(x.title)}</b><small>${eur(x.price)} · ${esc((COND[x.cond] || COND.used)[0])} · ${esc(x.sellerName)}</small></span><button class="btn sm" data-a="isOpen" data-id="${x.id}">Vedi</button><button class="btn sm primary" data-a="isApprove" data-id="${x.id}">Approva</button><button class="btn sm danger" data-a="isReject" data-id="${x.id}">Rifiuta</button></div>`).join('')}</div>` : h().empty('Nessun annuncio da approvare.', 'check')) + html;
        const rep = D_().filter((x) => (x.reports || 0) > 0 && !x.removed);
        html += h().sec('🚩 Segnalati', `<small class="muted">${rep.length}</small>`) + (rep.length ? `<div class="pr-rows">${rep.map((x) => `<div class="pr-row"><span class="pr-th">${art(x)}</span><span class="pr-rt"><b>${esc(x.title)}</b><small>${x.reports} segnalazioni · ${esc(x.sellerName)}</small></span><button class="btn sm" data-a="isOpen" data-id="${x.id}">Vedi</button><button class="btn sm danger" data-a="isRemove" data-id="${x.id}">Togli</button></div>`).join('')}</div>` : h().empty('Nessun annuncio segnalato.', 'shield'));
      }
      return { title: "L'Isola del Tesoro", icon: 'box', html };
    }
  };
  const row = (x) => {
    const left = x.until ? IM.cal.diff(today(), x.until) : DAYS, n = (x.interest || []).length;
    const st = x.status === 'pending' ? '⏳ in attesa di approvazione' : x.status === 'rejected' ? '✖︎ non approvato' : x.sold ? 'venduto' : left < 0 ? 'scaduto' : `ancora ${left} ${left === 1 ? 'giorno' : 'giorni'}`;
    return `<div class="pr-row ${x.sold ? 'is-done' : ''}"><span class="pr-th">${art(x)}</span><span class="pr-rt"><b>${esc(x.title)}</b><small>${eur(x.price)} · ${st}${n ? ` · <b>${n} ${n === 1 ? 'interessato' : 'interessati'}</b>` : ''}</small></span>
      ${x.sold || left < 0 ? `<button class="btn sm" data-a="isRenew" data-id="${x.id}">Rimetti</button>` : `<button class="btn sm primary" data-a="isSold" data-id="${x.id}">Venduto</button>`}
      <button class="icon-btn sm" data-a="isDel" data-id="${x.id}" aria-label="Elimina">${IM.ico('trash')}</button></div>`;
  };
  IM.IN.isQ = (el) => { S.ui.isQ = el.value; IM.typing('isQ', () => IM.refreshPart('#is-res')); };
  IM.A.isCat = (el) => { S.ui.isCat = el.dataset.c; IM.sfx('click'); IM.refresh(); };
  IM.A.isola = () => { IM.closeModal(); IM.sfx('pop'); IM.go('isola'); if (IM.isMobile()) IM.setSheet('half'); };
  IM.A.isRules = () => IM.modal(`<h3>🏝️ Le regole dell'isola</h3><ul class="is-rules">${RULES.map((r) => `<li>${r}</li>`).join('')}</ul><p class="tiny muted">Chi non le rispetta viene segnalato e il Capitano toglie l'annuncio.</p><button class="btn primary block" data-a="closeModal">Ho capito</button>`, { cls: 'narrow' });

  /* ---------- annuncio ---------- */
  IM.A.isOpen = (el) => {
    const x = D_().find((y) => y.id === el.dataset.id); if (!x) return;
    const [cl, ck] = COND[x.cond] || COND.used, mine = x.uid && x.uid === IM.userId(), d = dist(x);
    const n = (x.interest || []).length, asked = (x.interest || []).some((i) => i.uid && i.uid === IM.userId());
    IM.sfx('pop');
    IM.modal(`<div class="pr-big">${art(x)}<i class="is-cond big ${ck}">${cl}</i></div>
      <h3>${esc(x.title)}</h3><p class="pr-price big"><em>${eur(x.price)}</em></p>
      <div class="tags">${h().pill(esc(x.cat), 'white')}${x.kind === 'shop' ? h().pill('Outlet negozio', 'blue') : ''}${n ? h().pill(`${n} ${n === 1 ? 'interessato' : 'interessati'}`, 'orange') : ''}</div>
      ${x.note ? `<p>${esc(x.note)}</p>` : ''}
      <div class="kv"><span>${IM.ico('user')} Venditore</span><b>${esc(x.sellerName)} ✔︎</b></div>
      <div class="kv"><span>${IM.ico('pin')} Dove</span><b>${esc(x.city)}${d != null ? ' · ' + IM.fmtKm(d) : ''}</b></div>
      <div class="kv"><span>${IM.ico('calendar')} Pubblicato</span><b>${IM.timeAgo(x.t)}</b></div>
      ${x.status === 'pending' && isAdmin() ? `<div class="note orange">⏳ In attesa di approvazione.</div><div class="row-btns"><button class="btn primary" data-a="isApprove" data-id="${x.id}">Approva</button><button class="btn danger" data-a="isReject" data-id="${x.id}">Rifiuta</button></div>`
        : x.status === 'pending' || x.status === 'rejected' ? `<div class="note grey">${x.status === 'pending' ? '⏳ In attesa di approvazione: lo vedranno gli altri tatuatori quando il Capitano o un moderatore lo approva.' : '✖︎ Questo annuncio non è stato approvato.'}</div>${mine ? `<button class="btn" data-a="isDel" data-id="${x.id}">${IM.ico('trash')} Elimina</button>` : ''}`
        : mine ? `<p class="small muted center">È un tuo annuncio.</p><div class="row-btns">${x.sold ? '' : `<button class="btn primary" data-a="isSold" data-id="${x.id}">Segna venduto</button>`}<button class="btn" data-a="isDel" data-id="${x.id}">${IM.ico('trash')} Elimina</button></div>`
        : x.sold ? '<div class="note grey">Questo oggetto è già stato venduto.</div>'
        : `<div class="row-btns"><button class="btn primary" data-a="isWant" data-id="${x.id}" ${asked ? 'disabled' : ''}>${asked ? '✔︎ Venditore avvisato' : '🙋 Mi interessa'}</button>${x.phone ? `<a class="btn" href="https://wa.me/${waOf(x.phone)}?text=${encodeURIComponent(wantText(x))}" target="_blank" rel="noopener">${IM.ico('chat')} WhatsApp</a>` : ''}</div>
          <p class="tiny muted">Vi accordate tra voi su prezzo, ritiro o spedizione: i soldi non passano da InkyRoad. InkyRoad non è responsabile di ciò che si vende: ne risponde chi ha pubblicato l'annuncio.</p>
          <button class="btn ghost small" data-a="isReport" data-id="${x.id}">🚩 Segnala l'annuncio</button>`}
      ${isAdmin() && !mine ? `<button class="btn ghost danger small" data-a="isRemove" data-id="${x.id}">${IM.ico('crown')} Togli l'annuncio (Capitano)</button>` : ''}`, { cls: 'narrow' });
  };
  const waOf = (p) => { let t = String(p || '').replace(/[^\d+]/g, '').replace(/^\+/, ''); if (t.startsWith('00')) t = t.slice(2); if (t && !t.startsWith('39')) t = '39' + t; return t; };
  const wantText = (x) => `Ciao! Ho visto il tuo annuncio sull'Isola del Tesoro di InkyRoad: «${x.title}» a ${eur(x.price)}. È ancora disponibile?`;
  IM.A.isWant = (el) => {
    const x = D_().find((y) => y.id === el.dataset.id); if (!x || x.sold) return;
    if (ON()) { el.disabled = true; IM.cloud.marketWant(x.id).then(() => { IM.sfx('coin'); IM.closeModal(); IM.toast(`Il venditore è stato avvisato${x.phone ? ': puoi anche scrivergli su WhatsApp' : ''}. 🏝️`, 'check', 'gold'); IM.refresh(); }).catch((e) => { el.disabled = false; IM.toast(e.message, 'info'); }); return; }
    const me = IM.me() || {}, s = seller();
    x.interest = x.interest || [];
    if (!x.interest.some((i) => i.uid === IM.userId())) x.interest.push({ uid: IM.userId(), name: s.name || me.name || 'Tatuatore', t: Date.now() });
    IM.notify(x.uid, `🏝️ ${s.name || 'Un tatuatore'} è interessato al tuo annuncio «${x.title}» sull'Isola del Tesoro.`);
    IM.save(); IM.sfx('coin'); IM.closeModal();
    IM.toast(`Il venditore è stato avvisato${x.phone ? ': puoi anche scrivergli su WhatsApp' : ''}. 🏝️`, 'check', 'gold');
    IM.refresh();
  };
  IM.A.isReport = (el) => {
    const x = D_().find((y) => y.id === el.dataset.id); if (!x) return;
    if (ON()) { el.disabled = true; IM.cloud.marketReport(x.id).then((n) => { IM.closeModal(); IM.sfx('click'); IM.toast(n >= REPORTS_HIDE ? 'Grazie: l\'annuncio è nascosto finché il Capitano non lo controlla.' : 'Grazie: il Capitano controllerà l\'annuncio.', 'shield'); IM.refresh(); }).catch((e) => { el.disabled = false; IM.toast(e.message, 'info'); }); return; }
    x.reporters = x.reporters || [];
    if (x.reporters.includes(IM.userId())) { IM.toast('Hai già segnalato questo annuncio.', 'info'); return; }
    x.reporters.push(IM.userId()); x.reports = (x.reports || 0) + 1;
    IM.save(); IM.closeModal(); IM.sfx('click');
    IM.toast(x.reports >= REPORTS_HIDE ? 'Grazie: l\'annuncio è nascosto finché il Capitano non lo controlla.' : 'Grazie: il Capitano controllerà l\'annuncio.', 'shield');
    IM.refresh();
  };
  /* ---------- approvazione: Capitano o moderatore ---------- */
  const logIt = (text) => { D().log = D().log || []; D().log.push({ id: IM.uid('l'), t: Date.now(), by: IM.byWho(), text }); };
  IM.A.isApprove = (el) => {
    if (!isAdmin()) return; const x = D_().find((y) => y.id === el.dataset.id); if (!x) return;
    x.status = 'approved'; x.t = Date.now(); x.until = IM.addDays(today(), DAYS);
    IM.notify(x.uid, `🏝️ Il tuo annuncio «${x.title}» è stato approvato ed è sull'Isola del Tesoro.`);
    logIt(`Isola del Tesoro: approvato «${x.title}» di ${x.sellerName}`);
    IM.save(); IM.closeModal(); IM.sfx('coin'); IM.toast('Annuncio approvato: ora lo vedono i tatuatori.', 'check', 'gold'); IM.refresh();
  };
  IM.A.isReject = (el) => {
    if (!isAdmin()) return; const x = D_().find((y) => y.id === el.dataset.id); if (!x) return;
    x.status = 'rejected';
    IM.notify(x.uid, `Il tuo annuncio «${x.title}» non è stato approvato per l'Isola del Tesoro. Controlla le regole dell'isola e riprova.`);
    logIt(`Isola del Tesoro: rifiutato «${x.title}» di ${x.sellerName}`);
    IM.save(); IM.closeModal(); IM.sfx('click'); IM.toast('Annuncio rifiutato: il venditore è stato avvisato.', 'trash'); IM.refresh();
  };
  IS.adminNote = () => { const n = IS.pending().length; return n ? `<div class="note orange">${IM.ico('bell')} <span>🏝️ <button class="link" data-a="isola">${n} ${n === 1 ? 'annuncio' : 'annunci'} dell'Isola del Tesoro da approvare</button></span></div>` : ''; };
  IM.A.isRemove = (el) => {
    if (!isAdmin()) return; const x = D_().find((y) => y.id === el.dataset.id); if (!x) return;
    x.removed = true; IM.notify(x.uid, `Il tuo annuncio «${x.title}» è stato tolto dall'Isola del Tesoro perché non rispetta le regole.`);
    IM.save(); IM.closeModal(); IM.toast('Annuncio tolto.', 'trash'); IM.refresh();
  };
  const mineFrom = (el) => { const x = D_().find((y) => y.id === el.dataset.id); return x && (x.uid === IM.userId() || isAdmin()) ? x : null; };
  IM.A.isSold = (el) => { const x = mineFrom(el); if (!x) return; x.sold = true; IM.save(); IM.closeModal(); IM.sfx('level'); IM.confetti && IM.confetti({ n: 60 }); IM.toast('🎉 Venduto! L\'annuncio resta visibile come «venduto» ancora per poco.', 'check', 'gold'); IM.refresh(); };
  IM.A.isRenew = (el) => { const x = mineFrom(el); if (!x) return; x.sold = false; x.until = IM.addDays(today(), DAYS); x.t = Date.now(); IM.save(); IM.sfx('coin'); IM.toast(`Annuncio rimesso per altri ${DAYS} giorni.`, 'check'); IM.refresh(); };
  IM.A.isDel = (el) => { const x = mineFrom(el); if (!x) return; if (!confirm('Eliminare questo annuncio?')) return; D().market = D_().filter((y) => y.id !== x.id); IM.save(); IM.closeModal(); IM.toast('Annuncio eliminato.', 'trash'); IM.refresh(); };

  /* ---------- vendi: regole, poi il modulo ---------- */
  IM.A.isNew = () => {
    if (!canSee()) return;
    if (IM.learn && IM.learn.student()) { IM.sfx('error'); IM.toast('Come allievo puoi comprare: per vendere serve l\'attestato verificato.', 'info'); return; }
    if (IS.mine().filter(alive).length >= MAX_MINE) { IM.sfx('error'); IM.toast(`Puoi avere al massimo ${MAX_MINE} annunci aperti.`, 'info'); return; }
    if (!S.game.isolaOk) {
      IM.sfx('pop');
      IM.modal(`<h3>🏝️ Prima di salpare: le regole</h3><ul class="is-rules">${RULES.map((r) => `<li>${r}</li>`).join('')}</ul>
        <label class="check"><input type="checkbox" id="is-ok"><span>Ho letto e rispetto le regole dell'isola</span></label>
        <div class="row-btns"><button class="btn" data-a="closeModal">Annulla</button><button class="btn primary" data-a="isRulesOk">Avanti</button></div>`, { cls: 'narrow' });
      return;
    }
    IS.form();
  };
  IM.A.isRulesOk = () => {
    const c = IM.$('#is-ok'); if (!c || !c.checked) { IM.sfx('error'); IM.toast('Spunta la casella per accettare le regole.', 'info'); return; }
    S.game.isolaOk = Date.now(); IM.save(); IS.form();
  };
  IS.form = () => {
    const s = seller(), cities = G.CITIES.slice().sort((a, b) => a.name.localeCompare(b.name));
    IM.modal(`<h3>🏝️ Vendi sull'isola</h3>
      <form data-form="isSave" class="form">
        <input type="hidden" name="art" value="pen">
        <label class="drop pr-drop"><input type="file" name="img" accept="image/*" capture="environment" data-ch="isPrev"><span id="is-prev"><span class="pr-ph">${art({ id: 'x', art: 'pen' })}</span><small>${IM.ico('camera', 'tiny')} Scatta la foto (senza foto usiamo il disegno)</small></span></label>
        <label class="fld"><span>Cosa vendi</span><input name="title" required maxlength="60" placeholder="Es. Macchinetta pen wireless con 2 batterie"></label>
        <div class="fld"><span>Categoria</span><div class="tags">${CATS.map(([c], i) => `<label class="tag-check"><input type="radio" name="cat" value="${esc(c)}" ${i === 0 ? 'checked' : ''} data-ch="isCatPick"><span>${esc(c)}</span></label>`).join('')}</div></div>
        <div class="fld"><span>Condizioni</span><div class="seg radio">${Object.entries(COND).map(([k, [l]], i) => `<label><input type="radio" name="cond" value="${k}" ${i === 2 ? 'checked' : ''}><b>${l}</b></label>`).join('')}</div></div>
        <div class="two"><label class="fld"><span>Prezzo in €</span><input name="price" required inputmode="decimal" maxlength="7" placeholder="Es. 120"></label>
          <label class="fld"><span>Città</span><select name="city">${cities.map((c) => `<option ${c.name === s.city ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label></div>
        <label class="fld"><span>Descrizione (facoltativa)</span><textarea name="note" rows="2" maxlength="200" placeholder="Stato, cosa è incluso, ritiro a mano o spedizione"></textarea></label>
        <label class="fld"><span>WhatsApp per essere contattato (facoltativo)</span><input name="phone" type="tel" maxlength="20" placeholder="Lo vedono solo i tatuatori"></label>
        <p class="tiny muted">L'annuncio dura ${DAYS} giorni e lo vedono solo tatuatori e studi di InkyRoad. Prima di comparire lo controlla il Capitano o un moderatore. Pubblicando ti assumi ogni responsabilità su ciò che vendi: InkyRoad non ne risponde. Materiale per la pelle solo se sigillato e non scaduto.</p>
        <div class="row-btns"><button type="button" class="btn" data-a="closeModal">Annulla</button><button class="btn primary" type="submit">🏝️ Pubblica</button></div>
      </form>`, { cls: 'narrow' });
  };
  IM.IN.isCatPick = (el) => {
    const a = artOf(el.value), f = el.form; f.art.value = a;
    const ph = IM.$('#is-prev .pr-ph'); if (ph) ph.innerHTML = art({ id: 'x', art: a });
    // il materiale per la pelle si vende solo sigillato
    if (el.value === 'Materiale sigillato') { const r = f.querySelector('input[name=cond][value=sealed]'); if (r) r.checked = true; }
  };
  IM.IN.isPrev = async (el) => {
    const file = el.files && el.files[0]; if (!file) return;
    try { const img = await IM.readImage(file, 640); el.dataset.img = img; IM.$('#is-prev').innerHTML = `<img src="${img}" alt="">`; } catch (e) { IM.toast('Questa foto non si legge: provane un\'altra.', 'info'); }
  };
  IM.F.isSave = async (fe, ev, form) => {
    const f = form || fe;
    const bad = (m) => { IM.sfx('error'); IM.toast(m, 'info'); };
    const title = f.title.value.trim(), price = parseFloat(String(f.price.value).replace(',', '.'));
    const cat = (f.querySelector('input[name=cat]:checked') || {}).value, cond = (f.querySelector('input[name=cond]:checked') || {}).value;
    if (!title) return bad('Scrivi cosa vendi.');
    if (!(price > 0)) return bad('Metti il prezzo.');
    if (cat === 'Materiale sigillato' && cond !== 'sealed') return bad('Il materiale per la pelle si vende solo nuovo e sigillato.');
    const c = G.cityByName(f.city.value) || G.CITIES[0], s = seller();
    let img = f.img.dataset.img || null;
    if (!img && f.img.files && f.img.files[0]) { try { img = await IM.readImage(f.img.files[0], 640); } catch (e) { img = null; } }
    const x = { id: IM.uid('mk'), uid: IM.userId(), sellerName: s.name, kind: s.kind, city: c.name, lat: s.city === c.name && s.lat != null ? s.lat : c.lat, lon: s.city === c.name && s.lon != null ? s.lon : c.lon,
      title: title.slice(0, 60), cat, cond, price: Math.round(price * 100) / 100, note: f.note.value.trim().slice(0, 200), phone: f.phone.value.trim().slice(0, 20), art: f.art.value, t: Date.now(), until: IM.addDays(today(), DAYS), interest: [], status: isAdmin() ? 'approved' : 'pending' };
    if (img) x.img = img;
    D_().unshift(x);
    IM.save(); IM.closeModal(); IM.sfx('level'); IM.confetti && IM.confetti({ n: 70 });
    IM.toast(x.status === 'pending' ? '🏝️ Annuncio inviato! Lo vedranno gli altri tatuatori appena il Capitano o un moderatore lo approva.' : '🏝️ Annuncio pubblicato sull\'Isola del Tesoro!', 'check', 'gold');
    if (IM.top().v !== 'isola') IM.go('isola'); else IM.refresh();
    IM.applyFilters();
  };

  /* ---------- disegno dell'isola ---------- */
  IS.isleSVG = () => `<svg viewBox="0 0 64 48"><ellipse cx="32" cy="40" rx="30" ry="6" fill="#5aa9e6" stroke="#2b1d14" stroke-width="2.5"/><path d="M8 40c4-10 12-14 24-14s20 4 24 14z" fill="#f2d48a" stroke="#2b1d14" stroke-width="2.5" stroke-linejoin="round"/><path d="M30 28c0-8 1-14 3-20" fill="none" stroke="#6b3f1d" stroke-width="3" stroke-linecap="round"/><path d="M33 8c-6-2-12 0-14 4 5-1 9-1 14-4zm0 0c6-3 12-2 15 2-5 0-10-1-15-2zm0 0c-3 4-4 8-3 12 2-4 3-8 3-12z" fill="#7cc576" stroke="#2b1d14" stroke-width="2" stroke-linejoin="round"/><path d="M40 36l3-5 3 5z" fill="#d23b2b" stroke="#2b1d14" stroke-width="2"/><path d="M41.5 33.5l3 0M43 32v3" stroke="#fff" stroke-width="1.2"/></svg>`;
})(window.IM);
