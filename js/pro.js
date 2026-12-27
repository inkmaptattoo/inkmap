/* InkyRoad — negozi di materiale, organizzatori di convention e dobloni donati ai tatuatori.
   - Negozi: chi si registra come negozio crea la sua scheda; il Capitano (o un moderatore) la approva.
     Le schede le vedono solo tatuatori, titolari di studio, guest e staff: i clienti no
     (nella versione online lo decide il database, non solo l'app).
   - Organizzatori: creano le loro convention; il Capitano le approva e finiscono sulla mappa.
   - Dobloni: chi ha un account dona i suoi dobloni alle foto dei lavori; l'artista li riceve. */
'use strict';
(function (IM) {
  const S = IM.S, G = IM.geo, h = IM.h;
  const D = () => S.data;
  const P = IM.pro = {};
  const online = () => !!(IM.cloud && IM.cloud.on);
  const CATS = P.CATS = ['Aghi e cartucce', 'Inchiostri', 'Macchinette', 'Alimentatori', 'Igiene e monouso', 'Aftercare', 'Stencil e stampa', 'Arredamento studio', 'Merch e abbigliamento'];
  const ST = { pending: ['In attesa', 'orange'], changes: ['Da correggere', 'blue'], approved: ['Visibile', 'green'], rejected: ['Rifiutato', 'red'], suspended: ['Sospeso', 'grey'] };
  const COLORS = ['#f28a3c', '#5aa9e6', '#7cc576', '#e86a6a', '#b58ad8', '#e8b84a'];
  const GIFT_MAX_DAY = P.GIFT_MAX_DAY = 50;

  /* ---------- chi vede cosa ---------- */
  // i negozi li vedono tatuatori (anche senza studio), titolari, guest e staff
  // chi lavora nel settore: tutti tranne i clienti e chi non ha un account. Vale per i fornitori e per l'Isola del Tesoro.
  // (allievi con corso o attestato verificato: sì, come prima)
  IM.inTrade = () => { const r = IM.role(); return !['visitor', 'client'].includes(r) || !!S.session.pro || !!S.session.pierc || !!(IM.learn && IM.learn.ok()); };
  P.canSeeShops = IM.canSeeShops = IM.inTrade;
  P.get = (id) => (D().shops || []).find((s) => s.id === id);
  P.list = () => (D().shops || []).filter((s) => s.status === 'approved');
  P.mine = () => (D().shops || []).find((s) => s.ownerId && s.ownerId === IM.userId());
  P.ownerName = (uid) => {
    if (!uid) return '—';
    const c = IM.cloud && IM.cloud.crew ? IM.cloud.crew.find((p) => p.id === uid) : null;
    const u = c || (D().users || {})[uid];
    return u ? u.name : 'account';
  };
  P.pendingShops = () => (D().shops || []).filter((s) => s.status === 'pending').length;

  /* ---------- dati di prova (nomi di fantasia) ---------- */
  const SEED = [
    ['sh1', 'Ago & Ancora Forniture', 'Milano', 'Via dei Cordai 18', 'u-shop', ['Aghi e cartucce', 'Inchiostri', 'Igiene e monouso'], true, '-10% sul primo ordine per i tatuatori InkyRoad', 'Cartucce, inchiostri vegani e tutto il monouso per lo studio. Ritiro in negozio o spedizione in 24 ore.', 'approved'],
    ['sh2', "Bottega dell'Inchiostro", 'Napoli', 'Vico delle Reti 7', null, ['Inchiostri', 'Macchinette', 'Alimentatori'], true, 'Spedizione gratis sopra 80 €', 'Macchinette rotative e pen, alimentatori e inchiostri delle marche più usate. Assistenza e riparazioni in negozio.', 'approved'],
    ['sh3', 'Polena Supply', 'Bologna', 'Via della Canapa 31', null, ['Stencil e stampa', 'Aftercare', 'Igiene e monouso'], false, '', 'Carta stencil, stampanti termiche, pellicole e creme per la guarigione. Prodotti testati da tatuatori.', 'approved'],
    ['sh4', 'Rosa dei Venti Supply', 'Torino', 'Corso dei Velieri 12', null, ['Arredamento studio', 'Alimentatori', 'Macchinette'], true, 'Consulenza gratuita per arredare lo studio', 'Lettini, poltrone, lampade e carrelli: tutto per aprire o rinnovare lo studio.', 'approved'],
    ['sh5', 'Il Faro Forniture', 'Palermo', 'Via del Molo 4', null, ['Aghi e cartucce', 'Inchiostri', 'Merch e abbigliamento'], true, '', 'Forniture per tatuatori e merch personalizzato per il tuo studio: magliette, adesivi e biglietti.', 'approved'],
    ['sh6', 'Cassa del Nostromo', 'Roma', 'Via dei Funai 22', null, ['Aghi e cartucce', 'Aftercare'], true, '', 'Nuovo negozio di forniture a Roma: aghi, cartucce e aftercare con consegna in giornata in città.', 'pending']
  ];
  IM.dataDefs = IM.dataDefs || {};
  IM.dataDefs.seedShops = (d) => {
    const now = Date.now();
    d.shops = SEED.map(([id, name, city, address, ownerId, cats, ships, promo, desc, status], i) => {
      const c = G.cityByName(city) || G.CITIES[0];
      return { id, name, city: c.name, region: c.region, lat: c.lat, lon: c.lon, address, ownerId, cats, ships, promo, desc, status,
        email: 'info@' + name.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').slice(0, 14) + '.example', phone: '', web: '', insta: '', palette: i, t: now - (i + 1) * 86400000 * 3, demo: true };
    });
    d.gifts = d.gifts || [];
    d.users = d.users || {};
    if (!d.users['u-shop']) d.users['u-shop'] = { id: 'u-shop', role: 'shop', name: 'Sara Ferretti', seed: 3131 };
    if (!d.users['u-org']) d.users['u-org'] = { id: 'u-org', role: 'organizer', name: 'Bruno Galli', seed: 5150 };
  };

  /* ---------- disegni ---------- */
  P.logo = (s) => (s && s.img ? `<img src="${IM.esc(s.img)}" alt="" loading="lazy" decoding="async">` : `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M11 13l6-7h14l6 7" fill="#f6e3b8" stroke="#2b1d14" stroke-width="3" stroke-linejoin="round"/><rect x="5" y="13" width="38" height="29" rx="4" fill="${COLORS[((s && s.palette) || 0) % COLORS.length]}" stroke="#2b1d14" stroke-width="3"/><path d="M5 23h38M5 32h38" stroke="#2b1d14" stroke-width="2.4"/><path d="M14 13v29M34 13v29" stroke="#2b1d14" stroke-width="2" opacity=".45"/><circle cx="24" cy="27.5" r="5.5" fill="#ffd34d" stroke="#2b1d14" stroke-width="2.6"/><path d="M24 24.5v6M22 26h4" stroke="#c98a12" stroke-width="1.6" stroke-linecap="round"/></svg>`);

  /* ---------- elenco dei negozi (solo per i professionisti) ---------- */
  P.card = (s) => {
    const d = IM.dist(s);
    return `<button class="card row-card shop-row" data-a="shop" data-id="${s.id}"><span class="shop-ico">${P.logo(s)}</span><span><b>${IM.esc(s.name)}</b><small>${IM.ico('pin', 'tiny')} ${IM.esc(s.city)}${d != null ? ' · ' + IM.fmtKm(d) : ''}${s.ships ? ' · spedisce in Italia' : ''}</small><small class="shop-cats">${(s.cats || []).slice(0, 3).map(IM.esc).join(' · ')}</small></span>${s.promo ? h.pill('Promo', 'orange') : IM.ico('chevron')}</button>`;
  };
  IM.V.shops = {
    render() {
      if (!IM.canSeeShops()) return { title: 'Fornitori', icon: 'box', html: h.empty('Questa sezione è per chi lavora nel settore: tatuatori, studi, negozi, convention e scuole.', 'box') };
      const q = IM.norm(S.ui.shq || ''), cat = S.ui.shCat || '', reg = S.ui.shReg || '', all = P.list();
      let list = all.filter((s) => (!cat || (s.cats || []).includes(cat)) && (!reg || s.region === reg)
        && (!q || IM.norm([s.name, s.city, s.desc, (s.cats || []).join(' ')].join(' ')).includes(q)));
      list = S.loc ? list.sort((a, b) => IM.dist(a) - IM.dist(b)) : list.sort((a, b) => a.name.localeCompare(b.name));
      const regs = [...new Set(all.map((s) => s.region))].map(G.regionById).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
      let html = `<div class="note blue">${IM.ico('shield')} <span><b>Solo per chi lavora nel settore.</b> Negozi di materiale verificati da InkyRoad: i clienti non li vedono.</span></div>`;
      html += `<label class="search-in">${IM.ico('search')}<input type="search" placeholder="Cerca negozio, città o prodotto…" value="${IM.esc(S.ui.shq || '')}" data-in="shq"></label>`;
      html += `<div class="tags shop-filter">${[''].concat(CATS).map((c) => `<button class="tag ${cat === c ? 'on' : ''}" data-a="shCat" data-c="${IM.esc(c)}">${c ? IM.esc(c) : 'Tutto'}</button>`).join('')}</div>`;
      if (regs.length > 1) html += `<label class="fld shop-reg"><span>Regione</span><select data-ch="shReg"><option value="">Tutta Italia</option>${regs.map((rg) => `<option value="${rg.id}" ${rg.id === reg ? 'selected' : ''}>${IM.esc(rg.name)}</option>`).join('')}</select></label>`;
      if (IM.isola) html += IM.isola.btn();
      if (IM.role() === 'shop') html += `<p class="muted small">Qui trovi anche gli altri negozi. La tua scheda si modifica dalla tua area.</p>`;
      html += '<div id="shq-res">' + (list.length ? `<div class="list">${list.map(P.card).join('')}</div>` : h.empty(all.length ? 'Nessun negozio con questi filtri.' : 'Ancora nessun negozio approvato: torna presto!', 'box')) + '</div>';
      return { title: 'Fornitori', icon: 'box', html };
    }
  };
  IM.IN.shq = (el) => { S.ui.shq = el.value; IM.typing('shq', () => IM.refreshPart('#shq-res')); };
  IM.A.shCat = (el) => { S.ui.shCat = el.dataset.c; IM.sfx('click'); IM.refresh(); };
  IM.IN.shReg = (el) => { S.ui.shReg = el.value; IM.refresh(); };
  IM.A.shops = () => { IM.sfx('pop'); IM.go('shops'); };

  /* ---------- scheda del negozio ---------- */
  const telOf = (p) => String(p || '').replace(/[^\d+]/g, '');
  const waOf = (p) => { let t = telOf(p).replace(/^\+/, ''); if (t.startsWith('00')) t = t.slice(2); if (!t.startsWith('39')) t = '39' + t; return t; };
  const webOf = (u) => { const t = String(u || '').trim(); if (!t) return ''; return /^https?:\/\//i.test(t) ? t : 'https://' + t.replace(/^\/+/, ''); };
  /* La scheda «da fiera»: solo quello che i visitatori vedono allo stand. L'elenco dei fornitori resta riservato
     ai professionisti, ma chi decide di partecipare a una convention si mostra lì a tutti. */
  P.fairCard = (s) => Object.assign({ shopId: s.id, name: s.name, city: s.city, cats: (s.cats || []).slice(0, 9), palette: s.palette || 0 }, s.img ? { img: s.img } : {}, IM.social.pick(s));
  // demo: quando il negozio cambia la sua scheda si aggiorna anche nelle fiere (online lo fa il database)
  P.syncFairs = (s) => { if (online()) return; (D().conventions || []).forEach((c) => { const i = (c.shops || []).findIndex((x) => x.shopId === s.id); if (i >= 0) c.shops[i] = P.fairCard(s); }); };
  IM.V.shop = {
    render({ id }) {
      const s = P.get(id), mine = !!s && s.ownerId === IM.userId();
      if (!s || (!IM.canSeeShops() && !mine) || (s.status !== 'approved' && !mine && IM.role() !== 'admin')) return { title: 'Negozio', icon: 'box', html: h.empty('Questo negozio non è disponibile.', 'box') };
      const d = IM.dist(s), rg = G.regionById(s.region);
      const maps = IM.mapsUrl(s);
      let html = `<div class="shop-hero"><span class="shop-logo">${P.logo(s)}</span><div><h1 class="pirate">${IM.esc(s.name)}</h1><p class="addr">${IM.ico('pin', 'tiny')} ${IM.esc(s.address)}, ${IM.esc(s.city)}${rg ? ' · ' + IM.esc(rg.name) : ''}${d != null ? ` · <b>${IM.fmtKm(d)}</b> da te` : ''}</p></div></div>`;
      if (s.status !== 'approved') { const [l, k] = ST[s.status] || ST.pending; html += `<div class="note ${k === 'green' ? 'green' : 'orange'}">${IM.ico('info')} <span>Stato della scheda: <b>${l}</b>. I tatuatori la vedono solo dopo l'approvazione del Capitano.</span></div>`; }
      if (s.promo) html += `<div class="note orange shop-promo">${IM.ico('sparkle')} <span><b>Per i tatuatori InkyRoad:</b> ${IM.esc(s.promo)}</span></div>`;
      html += `<div class="tags">${(s.cats || []).map((c) => h.pill(IM.esc(c), 'white')).join('')}${s.ships ? h.pill('📦 Spedisce in tutta Italia', 'blue') : ''}</div>`;
      if (s.desc) html += `<p>${IM.esc(s.desc)}</p>`;
      if (IM.cat) html += IM.cat.shopBlock(s);
      const L = [];
      if (s.phone) L.push(`<a class="act" href="tel:${IM.esc(telOf(s.phone))}">${IM.ico('phone')}<span>Chiama</span></a>`, `<a class="act" href="https://wa.me/${waOf(s.phone)}" target="_blank" rel="noopener">${IM.ico('chat')}<span>WhatsApp</span></a>`);
      const ml = IM.social.mail(s);
      if (ml) L.push(`<a class="act" href="mailto:${IM.esc(ml)}">${IM.ico('mail')}<span>Email</span></a>`);
      if (s.web) L.push(`<a class="act" href="${IM.esc(webOf(s.web))}" target="_blank" rel="noopener">${IM.ico('globe')}<span>Sito</span></a>`);
      L.push(...IM.social.acts(s));
      L.push(`<a class="act" href="${maps}" target="_blank" rel="noopener">${IM.ico('map')}<span>Indicazioni</span></a>`);
      html += `<div class="actions4">${L.join('')}</div>`;
      html += `<div class="street">${IM.art.streetMap(s)}<button class="btn small street-btn" data-a="shopSail" data-id="${s.id}">${IM.ico('ship')} Vedi la città sulla mappa</button></div>`;
      if (s.phone) html += `<div class="kv"><span>${IM.ico('phone')} Telefono</span><b>${IM.esc(s.phone)}</b></div>`;
      if (ml) html += `<div class="kv"><span>${IM.ico('mail')} Email</span><b>${IM.esc(ml)}</b></div>`;
      html += `<div class="kv"><span>${IM.ico('shield')} Verifica</span><b>${s.status === 'approved' ? 'Negozio approvato da InkyRoad' : 'In attesa di approvazione'}</b></div>`;
      if (mine) html += `<button class="btn primary block" data-a="shopEdit">${IM.ico('edit')} Modifica la scheda</button>`;
      if (IM.role() === 'admin') html += `<button class="btn block" data-a="shopAdm" data-id="${s.id}">${IM.ico('crown')} Gestisci dalla Plancia</button>`;
      return { title: s.name, icon: 'box', html };
    }
  };
  IM.A.shop = (el) => { IM.closeModal(); IM.sfx('pop'); IM.go('shop', { id: el.dataset.id }); };
  IM.A.shopSail = (el) => {
    const s = P.get(el.dataset.id); if (!s) return;
    IM.map.sailTo({ lat: s.lat, lon: s.lon }, Math.max(IM.map.rel(), 4));
    if (IM.map.ping) setTimeout(() => IM.map.ping(s.lat, s.lon), 1400);
    if (IM.isMobile()) IM.setSheet('peek');
  };

  /* ---------- area del negozio ---------- */
  const shopForm = (s) => {
    const v = (k) => IM.esc(s ? s[k] || '' : '');
    return `<h3>${IM.ico('box')} ${s ? 'Modifica il negozio' : 'La scheda del tuo negozio'}</h3>
      <form data-form="shopSave" class="form">
        <label class="fld"><span>Nome del negozio</span><input name="name" required maxlength="40" value="${v('name')}" placeholder="Es. Ago &amp; Ancora Forniture"></label>
        ${IM.paesi.field('city', s)}
        <label class="fld"><span>Indirizzo</span><input name="address" required maxlength="60" value="${v('address')}" placeholder="Via e civico"></label>
        <div class="fld"><span>Cosa vendi</span><div class="tags shop-cats-pick">${CATS.map((c) => `<label class="tag-check"><input type="checkbox" name="cats" value="${IM.esc(c)}" ${s && (s.cats || []).includes(c) ? 'checked' : ''}><span>${IM.esc(c)}</span></label>`).join('')}</div></div>
        <label class="fld"><span>Descrizione</span><textarea name="desc" rows="3" maxlength="400" placeholder="Marche, servizi, orari, ritiro in negozio…">${v('desc')}</textarea></label>
        <label class="fld"><span>Offerta per i tatuatori InkyRoad (facoltativa)</span><input name="promo" maxlength="70" value="${v('promo')}" placeholder="Es. -10% sul primo ordine"></label>
        <div class="two"><label class="fld"><span>Telefono o WhatsApp</span><input name="phone" type="tel" maxlength="20" value="${v('phone')}" autocomplete="tel"></label>
        <label class="fld"><span>Sito web</span><input name="web" maxlength="80" value="${v('web')}" placeholder="www.…" autocapitalize="off"></label></div>
        ${IM.social.fields(s)}
        ${IM.social.mailFields(s)}
        <label class="check"><input type="checkbox" name="ships" ${s && s.ships ? 'checked' : ''}><span>Spedisco in tutta Italia</span></label>
        <label class="drop"><input type="file" name="img" accept="image/*" data-ch="previewImg"><span id="img-prev">${s && s.img ? `<img src="${IM.esc(s.img)}" alt="">` : IM.ico('upload', 'big') + '<small>Logo o foto del negozio (facoltativa)</small>'}</span></label>
        <p class="tiny muted">La scheda la vedono solo tatuatori, studi e guest di InkyRoad: i clienti no.${s && s.status === 'approved' ? '' : ' Prima di comparire la controlla il Capitano.'}</p>
        <div class="row-btns"><button type="button" class="btn" data-a="closeModal">Annulla</button><button class="btn primary" type="submit">${IM.ico('check')} ${s ? 'Salva' : 'Invia al Capitano'}</button></div>
      </form>`;
  };
  IM.A.shopEdit = () => IM.modal(shopForm(P.mine() || null));
  IM.F.shopSave = async (f, ev, form) => {
    const city = IM.paesi.read(f.city, P.mine()); if (!city) return;
    const cats = Array.from(form.querySelectorAll('input[name=cats]:checked')).map((i) => i.value);
    if (!cats.length) { IM.sfx('error'); IM.toast('Scegli almeno una cosa che vendi.', 'info'); return; }
    const so = IM.social.read(f); if (!so) return;
    const ml = IM.social.readMail(f); if (!ml) return;
    const file = f.img.files && f.img.files[0];
    let img = null; if (file) { try { img = await IM.readImage(file, 640); } catch (e) { img = null; } }
    const d = D(); d.shops = d.shops || [];
    let s = P.mine(); const isNew = !s;
    if (!s) { s = { id: IM.uid('sh'), ownerId: IM.userId(), status: 'pending', t: Date.now(), palette: Math.floor(Math.random() * COLORS.length) }; d.shops.unshift(s); }
    Object.assign(s, { name: f.name.value.trim(), city: city.name, prov: city.prov, region: city.region, lat: city.lat, lon: city.lon, address: f.address.value.trim(), cats,
      desc: f.desc.value.trim(), promo: f.promo.value.trim(), phone: f.phone.value.trim(), web: f.web.value.trim(), ships: f.ships.checked });
    IM.social.apply(s, so, ml);
    if (img) s.img = img;
    P.syncFairs(s);
    if (s.status === 'changes' || s.status === 'rejected') { s.status = 'pending'; s.note = ''; }
    IM.save(); IM.closeModal(); IM.sfx('level');
    IM.toast(isNew || s.status === 'pending' ? 'Scheda inviata al Capitano: ti avvisiamo quando i tatuatori la vedono.' : 'Scheda salvata.', 'box', 'gold');
    if (isNew) IM.confetti({ n: 80 });
    IM.refresh();
  };
  const notifList = (uid) => {
    const notifs = D().notifs.filter((n) => n.userId === uid);
    const html = h.sec('Notifiche') + (notifs.length ? notifs.slice(0, 12).map((n) => `<div class="notif ${n.read ? '' : 'unread'}">${IM.ico('bell')}<span>${IM.esc(n.text)}<small>${IM.timeAgo(n.t)}</small></span></div>`).join('') : h.empty('Nessuna notifica.', 'bell'));
    if (notifs.some((n) => !n.read)) { notifs.forEach((n) => { n.read = true; }); IM.save(); setTimeout(IM.renderNav, 0); }
    return html;
  };
  P.shopDash = () => {
    const me = IM.me() || { name: '' }, s = P.mine();
    let html = `<div class="dash-head"><span class="shop-logo lg">${P.logo(s || { palette: 0 })}</span><div><h2 class="pirate">${s ? IM.esc(s.name) : 'Il tuo negozio'}</h2><p class="muted">${IM.esc(me.name)} · Negozio di materiale ${s ? h.pill(...(ST[s.status] || ST.pending)) : ''}</p></div></div>`;
    if (!s) {
      html += `<div class="intro-card">${IM.ico('box', 'big')}<div><b>Fatti trovare dai tatuatori</b><span>Crea la scheda del negozio: cosa vendi, dove sei e come contattarti. Il Capitano la controlla e poi la vedono tutti i tatuatori e gli studi di InkyRoad. I clienti no.</span></div></div>
        <button class="btn primary big block" data-a="shopEdit">${IM.ico('plus')} Crea la scheda del negozio</button>`;
    } else {
      const msg = {
        pending: 'La scheda è in attesa: il Capitano la controlla e ti avvisa appena è visibile ai tatuatori.',
        changes: `Il Capitano chiede qualche correzione${s.note ? ': <b>' + IM.esc(s.note) + '</b>' : ''}. Modifica la scheda e salvala di nuovo.`,
        approved: 'La tua scheda è visibile a tutti i tatuatori, gli studi e i guest di InkyRoad. I clienti non la vedono.',
        rejected: `La scheda non è stata approvata${s.note ? ': <b>' + IM.esc(s.note) + '</b>' : ''}. Correggila e salvala: torna in attesa.`,
        suspended: 'La scheda è sospesa. Per informazioni apri un ticket dal tuo profilo.'
      }[s.status] || '';
      html += `<div class="note ${s.status === 'approved' ? 'green' : s.status === 'pending' ? 'orange' : 'grey'}">${IM.ico(s.status === 'approved' ? 'check' : 'info')} <span>${msg}</span></div>`;
      html += `<div class="row-btns"><button class="btn primary" data-a="shopEdit">${IM.ico('edit')} Modifica la scheda</button><button class="btn" data-a="shop" data-id="${s.id}">${IM.ico('eye')} Come la vedono i tatuatori</button></div>`;
      html += `<div class="kpis"><div><b>${IM.visibleStudios().length}</b><small>studi su InkyRoad</small></div><div><b>${(s.cats || []).length}</b><small>categorie</small></div><div><b>${s.ships ? 'Sì' : 'No'}</b><small>spedizioni</small></div><div><b>${s.promo ? 'Sì' : 'No'}</b><small>offerta</small></div></div>`;
      if (s.status === 'approved') html += `<div class="note">${IM.ico('tent')} <span>Hai uno stand a una fiera? Apri la convention e premi <b>«Partecipo come fornitore»</b>: i visitatori vedono il tuo nome, i social e lo stand.</span><button class="btn small" data-a="convAll">Convention</button></div>`;
      if (IM.cat) html += IM.cat.dashBlock(s);
      if (IM.isola) html += IM.isola.btn();
    }
    html += h.sec('Gli studi di InkyRoad') + `<p class="muted small">Come negozio vedi tutti gli studi sulla mappa: toccane uno per conoscere i tatuatori e i loro lavori.</p><button class="btn block" data-a="nav" data-v="explore">${IM.ico('map')} Esplora gli studi sulla mappa</button>`;
    html += notifList(IM.userId());
    html += IM.dashSettings ? IM.dashSettings() : '';
    return { title: 'Il mio negozio', icon: 'box', html };
  };

  /* ---------- Plancia: negozi ---------- */
  const ORD = { pending: 0, changes: 1, approved: 2, suspended: 3, rejected: 4 };
  P.adminTab = () => {
    const all = (D().shops || []).slice().sort((a, b) => (ORD[a.status] ?? 9) - (ORD[b.status] ?? 9) || b.t - a.t);
    let html = `<p class="muted small">I negozi di materiale li vedono solo tatuatori, studi e guest: i clienti no. Tocca un negozio per approvarlo, chiedere correzioni o sospenderlo.</p>`;
    html += all.length ? all.map((s) => { const [l, k] = ST[s.status] || ST.pending; return `<button class="card row-card shop-row ${s.status}" data-a="shopAdm" data-id="${s.id}"><span class="shop-ico">${P.logo(s)}</span><span><b>${IM.esc(s.name)}</b><small>${IM.esc(s.city)} · ${IM.esc(P.ownerName(s.ownerId))} · ${IM.timeAgo(s.t)}</small></span>${h.pill(l, k)}</button>`; }).join('') : h.empty('Nessun negozio registrato per ora.', 'box');
    return html;
  };
  IM.A.shopAdm = (el) => {
    const s = P.get(el.dataset.id); if (!s) return;
    const [l, k] = ST[s.status] || ST.pending;
    const btn = (st, label, cls, ico) => `<button class="btn ${cls}" data-a="shopSet" data-id="${s.id}" data-st="${st}">${IM.ico(ico)} ${label}</button>`;
    IM.modal(`<div class="acct"><span class="shop-logo lg">${P.logo(s)}</span><div><h3>${IM.esc(s.name)}</h3><p class="muted">${IM.esc(s.address)}, ${IM.esc(s.city)}</p><p>${h.pill(l, k)}</p></div></div>
      <div class="kv"><span>${IM.ico('user')} Account</span><b>${IM.esc(P.ownerName(s.ownerId))}</b></div>
      <div class="kv"><span>${IM.ico('box')} Vende</span><b>${(s.cats || []).map(IM.esc).join(', ')}</b></div>
      ${s.desc ? `<p class="small">${IM.esc(s.desc)}</p>` : ''}
      ${s.phone || s.web ? `<p class="tiny muted">${[s.phone, IM.social.mail(s), s.web].filter(Boolean).map(IM.esc).join(' · ')}</p>` : ''}${IM.social.row(s)}
      <label class="fld"><span>Nota per il negozio (se chiedi correzioni o rifiuti)</span><input id="shop-note" maxlength="120" value="${IM.esc(s.note || '')}" placeholder="Es. aggiungi l'indirizzo completo"></label>
      <div class="row-btns wrap">
        ${s.status !== 'approved' ? btn('approved', s.status === 'suspended' ? 'Riattiva' : 'Approva', 'primary', 'check') : btn('suspended', 'Sospendi', '', 'eye')}
        ${s.status === 'pending' || s.status === 'changes' ? btn('changes', 'Chiedi correzioni', '', 'edit') + btn('rejected', 'Rifiuta', 'danger', 'x') : ''}
        <button class="btn" data-a="shop" data-id="${s.id}">${IM.ico('eye')} Scheda</button>
        <button class="btn ghost danger" data-a="shopDelAsk" data-id="${s.id}">${IM.ico('trash')} Elimina</button>
      </div>`, { cls: 'narrow' });
  };
  IM.A.shopSet = (el) => {
    const s = P.get(el.dataset.id), st = el.dataset.st; if (!s) return;
    const note = (IM.$('#shop-note') || {}).value || '';
    s.status = st; s.note = st === 'changes' || st === 'rejected' ? note.trim() : '';
    const text = {
      approved: `🎉 «${s.name}» è approvato: adesso lo vedono tutti i tatuatori di InkyRoad!`,
      changes: `✏️ Il Capitano chiede una correzione per «${s.name}»${s.note ? ': ' + s.note : ''}`,
      rejected: `«${s.name}» non è stato approvato${s.note ? ': ' + s.note : ''}`,
      suspended: `«${s.name}» è stato sospeso: per informazioni apri un ticket.`
    }[st];
    IM.notify(s.ownerId, text);
    (D().log = D().log || []).push({ id: IM.uid('l'), t: Date.now(), by: IM.byWho(), text: `Negozio «${s.name}» (${s.city}): ${(ST[st] || ['?'])[0].toLowerCase()}` });
    IM.save(); IM.closeModal(); IM.sfx(st === 'approved' ? 'level' : 'click');
    IM.toast(`«${IM.esc(s.name)}»: ${(ST[st] || ['?'])[0]}`, st === 'approved' ? 'check' : 'info', st === 'approved' ? 'gold' : '');
    IM.refresh(); IM.renderNav();
  };
  IM.A.shopDelAsk = (el) => {
    const s = P.get(el.dataset.id); if (!s) return;
    IM.modal(`<h3>Eliminare «${IM.esc(s.name)}»?</h3><p class="muted">La scheda sparisce per sempre. L'account del negozio resta e può crearne una nuova. Non si può annullare.</p><div class="row-btns"><button class="btn" data-a="closeModal">Annulla</button><button class="btn primary danger" data-a="shopDel" data-id="${s.id}">${IM.ico('trash')} Elimina</button></div>`, { cls: 'narrow' });
  };
  IM.A.shopDel = (el) => {
    const d = D(), s = P.get(el.dataset.id); if (!s) return;
    d.shops = d.shops.filter((x) => x.id !== s.id);
    (d.log = d.log || []).push({ id: IM.uid('l'), t: Date.now(), by: IM.byWho(), text: `Negozio eliminato: ${s.name}` });
    IM.save(); IM.closeModal(); IM.toast('Negozio eliminato.', 'trash'); IM.refresh(); IM.renderNav();
  };

  /* ---------- area dell'organizzatore di convention ---------- */
  const CST = { pending: ['In attesa', 'orange'], changes: ['Da correggere', 'blue'], approved: ['Sulla mappa', 'green'], rejected: ['Rifiutata', 'red'] };
  P.convStatus = (c) => CST[c.status || 'approved'] || CST.pending;
  // fornitori e Isola nelle aree di organizzatori e scuole
  const tradeBtns = P.tradeBtns = () => h.sec('Per il tuo lavoro') + `<button class="btn block" data-a="shops">${IM.ico('box')} Fornitori di materiale</button>` + (IM.isola ? IM.isola.btn() : '');
  P.orgDash = () => {
    const me = IM.me() || { name: '' }, uid = IM.userId();
    const mine = (D().conventions || []).filter((c) => c.ownerId && c.ownerId === uid).sort((x, y) => (x.start < y.start ? -1 : 1));
    let html = `<div class="dash-head"><span class="post-av lg org-av">${IM.conv.tentSVG()}</span><div><h2 class="pirate">Le mie convention</h2><p class="muted">${IM.esc(me.name)} · Organizzatore di convention</p></div></div>`;
    html += `<div class="note orange">${IM.ico('tent')} <span>Crea la tua convention: il Capitano la controlla e la mette sulla mappa. Nei giorni della fiera la città lampeggia e la convention va in cima al pop-up in basso a destra.</span></div>`;
    html += `<div class="note">${IM.ico('users')} <span>Con il bottone ${IM.ico('users', 'tiny')} di ogni convention pubblichi <b>i tatuatori con le loro foto</b>, <b>i fornitori</b> e la <b>mappa degli stand</b>: i visitatori li trovano nella scheda della fiera.</span></div>`;
    html += `<button class="btn primary big block" data-a="cvNew">${IM.ico('plus')} Nuova convention</button>`;
    html += h.sec('Le tue convention', `<small class="muted">${mine.length}</small>`);
    html += mine.length ? mine.map((c) => {
      const [l, k] = P.convStatus(c), st = IM.conv.state(c), n = (c.artistIds || []).length;
      return `<div class="card row-card plain cv-adm ${st}">${IM.conv.tentSVG()}<span><b>${IM.esc(c.name)}</b><small>${IM.esc(c.city)} · ${IM.esc(IM.fmtRange(c.start, c.end))}${n ? ` · ${n} ${n === 1 ? 'artista' : 'artisti'} InkyRoad` : ''}${c.note && c.status !== 'approved' ? ' · ' + IM.esc(c.note) : ''}</small></span>${h.pill(l, k)}<div class="mini-acts"><button class="icon-btn" data-a="conv" data-id="${c.id}" aria-label="Vedi">${IM.ico('eye')}</button><button class="icon-btn" data-a="luManage" data-id="${c.id}" data-t="art" aria-label="Tatuatori e stand">${IM.ico('users')}</button><button class="icon-btn" data-a="cvEdit" data-id="${c.id}" aria-label="Modifica">${IM.ico('edit')}</button><button class="icon-btn" data-a="cvDel" data-id="${c.id}" aria-label="Elimina">${IM.ico('trash')}</button></div></div>`;
    }).join('') : h.empty('Non hai ancora creato convention. Premi «Nuova convention» per iniziare.', 'tent');
    html += tradeBtns();
    html += notifList(uid);
    html += IM.dashSettings ? IM.dashSettings() : '';
    return { title: 'Le mie convention', icon: 'tent', html };
  };

  /* ---------- dobloni donati ai lavori ---------- */
  P.coinsOfArtist = (aid) => D().works.filter((w) => w.artistId === aid).reduce((n, w) => n + (w.coins || 0), 0);
  P.coinsOfStudio = (sid) => D().works.filter((w) => w.studioId === sid).reduce((n, w) => n + (w.coins || 0), 0);
  const isMine = (w) => {
    const r = IM.role(), u = IM.me();
    return !!u && ((r === 'studio' && !!w.studioId && w.studioId === u.studioId) || ((r === 'guest' || r === 'piercer' || r === 'resident') && !!w.artistId && w.artistId === u.artistId));
  };
  const giftedToday = () => (S.game.giftDay === IM.today() ? S.game.giftToday || 0 : 0);
  IM.A.giftWork = (el) => {
    if (!IM.requireAccount('Per donare dobloni ai tatuatori serve un account: è gratis!')) return;
    const w = IM.work(el.dataset.id); if (!w) return;
    if (isMine(w)) { IM.sfx('click'); IM.toast('È un tuo lavoro: i dobloni li ricevi, non li doni 😉', 'info'); return; }
    const a = IM.artist(w.artistId), name = a ? a.name.split(' ')[0] : "l'artista";
    const have = S.game.coins, left = Math.max(0, GIFT_MAX_DAY - giftedToday());
    IM.sfx('pop');
    IM.modal(`<div class="gift-hero">${IM.art.coinSpin()}${IM.art.coinSpin()}${IM.art.coinSpin()}</div><h3 class="center pirate">Dona dobloni a ${IM.esc(name)}</h3>
      <p class="center muted">I dobloni sono i tuoi «mi piace» d'oro: più ne riceve un lavoro, più l'artista sale nella classifica dei più premiati.</p>
      <div class="gift-opts">${[1, 5, 10].map((n) => `<button class="gift-opt" data-a="giftGo" data-id="${w.id}" data-n="${n}" ${n > have || n > left ? 'disabled' : ''}>${IM.art.coin()}<b>${n}</b></button>`).join('')}</div>
      <p class="center small">Nel forziere hai <b>${have}</b> dobloni · oggi puoi donarne ancora <b>${left}</b></p>
      ${have < 1 ? `<div class="note grey">${IM.ico('info')} <span>Non hai ancora dobloni: li guadagni esplorando la mappa, aprendo il forziere del giorno e raccogliendo i messaggi in bottiglia.</span></div>` : ''}`, { cls: 'narrow' });
  };
  IM.A.giftGo = async (el) => {
    const w = IM.work(el.dataset.id), n = +el.dataset.n; if (!w || !n) return;
    if (n > S.game.coins) { IM.toast('Non hai abbastanza dobloni.', 'info'); return; }
    if (giftedToday() + n > GIFT_MAX_DAY) { IM.toast(`Puoi donare al massimo ${GIFT_MAX_DAY} dobloni al giorno.`, 'info'); return; }
    const opts = IM.$$('.gift-opt'); opts.forEach((b) => { b.disabled = true; });
    const a = IM.artist(w.artistId), me = IM.me() || {};
    const g = { id: IM.uid('gf'), workId: w.id, n, from: me.name || 'Marinaio', uid: IM.userId(), studioId: w.studioId || null, artistId: w.artistId || null, t: Date.now(), day: IM.today() };
    if (online()) {
      const r = await IM.cloud.gift(g);
      if (!r.ok) { IM.sfx('error'); IM.toast(IM.esc(r.msg), 'info'); opts.forEach((b) => { b.disabled = false; }); return; }
    } else {
      w.coins = (w.coins || 0) + n;
      (D().gifts = D().gifts || []).unshift(g);
      const s = w.studioId ? IM.studio(w.studioId) : null;
      IM.notify(s ? s.ownerId : IM.artistUser(w.artistId), `💰 ${g.from} ha donato ${n} ${n === 1 ? 'doblone' : 'dobloni'} a un lavoro di ${a ? a.name : 'tuo'}!`);
    }
    const G0 = S.game;
    if (G0.giftDay !== IM.today()) { G0.giftDay = IM.today(); G0.giftToday = 0; }
    G0.coins -= n; G0.giftToday += n; G0.gifted = (G0.gifted || 0) + n;
    IM.renderCoins(); IM.save();
    IM.$$('[data-coins]').forEach((b) => { if (b.dataset.coins === w.id) b.textContent = IM.fmtNum(w.coins || 0); }); // il numero sotto la foto, nella griglia
    IM.closeModal(); IM.sfx('coin'); IM.confetti({ n: 70 });
    IM.toast(`Hai donato <b>${n}</b> ${n === 1 ? 'doblone' : 'dobloni'} a <b>${IM.esc(a ? a.name : "l'artista")}</b>! 💰`, 'heart', 'gold');
    if (IM.checkAch) setTimeout(IM.checkAch, 400);
    const top = IM.top().v; if (top === 'studio' || top === 'artist' || top === 'loot') IM.refresh();
  };
  // ultimi dobloni ricevuti da uno studio o da un guest
  P.giftList = (filter, max = 6) => {
    const list = (D().gifts || []).filter(filter).sort((a, b) => b.t - a.t).slice(0, max);
    if (!list.length) return h.empty('Ancora nessun doblone: quando un cliente ne dona uno a un vostro lavoro lo vedi qui.', 'heart');
    return list.map((g) => { const w = IM.work(g.workId), a = IM.artist(g.artistId); return `<div class="notif gift-row">${w ? `<button class="gift-thumb" data-a="work" data-id="${w.id}">${IM.art.tattoo(w)}</button>` : IM.art.coin()}<span><b>${IM.esc(g.from)}</b> ha donato <b>${g.n}</b> ${g.n === 1 ? 'doblone' : 'dobloni'}${a ? ' a ' + IM.esc(a.name.split(' ')[0]) : ''}<small>${IM.timeAgo(g.t)}</small></span></div>`; }).join('');
  };
  // classifica dei tatuatori più premiati con i dobloni
  P.topArtists = (max = 5) => D().artists.filter((a) => a.status !== 'removed').map((a) => ({ a, n: P.coinsOfArtist(a.id) })).filter((x) => x.n > 0).sort((x, y) => y.n - x.n).slice(0, max);
  P.leaderboard = () => {
    const top = P.topArtists();
    if (!top.length) return '';
    return h.sec('I più premiati', '<small class="muted">dobloni ricevuti</small>') + `<div class="leader">${top.map(({ a, n }, i) => `<button class="card row-card lead-row" data-a="artist" data-id="${a.id}"><span class="lead-n">${['🥇', '🥈', '🥉'][i] || i + 1}</span>${h.av(a)}<span><b>${IM.esc(a.name)}</b><small>${a.studioId && IM.studio(a.studioId) ? IM.esc(IM.studio(a.studioId).name) : 'Guest artist'}</small></span><span class="lead-c">${IM.art.coin()}<b>${IM.fmtNum(n)}</b></span></button>`).join('')}</div>`;
  };
})(window.IM);
