/* InkyRoad — tatuatori e mappa degli stand della convention
   L'organizzatore (o lo staff) pubblica chi tatua alla sua fiera, con foto del tatuatore e dei lavori,
   e disegna la mappa degli stand: padiglioni, stand numerati e punti utili (palco, bar, bagni…).
   Nella scheda della convention i visitatori sfogliano i tatuatori, li cercano e trovano il loro stand.
   Tutto sta dentro la convention (lineup, floor): online lo salva l'organizzatore con la sua convention.
   Fornitori: li aggiunge l'organizzatore (nella lineup, kind 'shop') oppure si segnano da soli i negozi
   registrati (c.shops, che online scrive solo il database). Il loro stand lo dà l'organizzatore (c.shopStand). */
'use strict';
(function (IM) {
  const S = IM.S;
  const LU = IM.lineup = {};
  const D = () => S.data;
  const h = () => IM.h;
  const MAX_ART = 300, MAX_WORKS = 4, MAX_ZONES = 8, MAX_STANDS = 80;
  const LETTERS = 'ABCDEFGH';
  const SPOTS = {
    ingresso: ['🚪', 'Ingresso'], palco: ['🎤', 'Palco'], contest: ['🏆', 'Contest'], bar: ['🍺', 'Bar'], food: ['🍕', 'Cibo'],
    merch: ['👕', 'Merch'], bagni: ['🚻', 'Bagni'], info: ['ℹ️', 'Info'], relax: ['🛋️', 'Relax'], fornitori: ['📦', 'Fornitori']
  };

  /* ---------- dati ---------- */
  LU.list = (c) => (c && c.lineup ? c.lineup : []);
  LU.tats = (c) => LU.list(c).filter((a) => a.kind !== 'shop');
  // negozi registrati che partecipano; «-» = tolto dall'organizzatore
  LU.joined = (c, all) => ((c && c.shops) || []).map((s) => Object.assign({}, s, { id: 'sh-' + s.shopId, kind: 'shop', joined: true, stand: (c.shopStand || {})[s.shopId] || '' })).filter((s) => all || s.stand !== '-');
  LU.vendors = (c) => LU.list(c).filter((a) => a.kind === 'shop').concat(LU.joined(c));
  LU.all = (c) => LU.tats(c).concat(LU.vendors(c));
  LU.setStand = (c, a, st) => {
    if (!a.joined) { a.stand = st; return; }
    c.shopStand = c.shopStand || {};
    if (st) c.shopStand[a.shopId] = st; else delete c.shopStand[a.shopId];
  };
  LU.get = (c, id) => LU.all(c).find((a) => a.id === id) || null;
  LU.zones = (c) => (c && c.floor && c.floor.zones ? c.floor.zones.filter((z) => z.n > 0) : []);
  LU.stands = (c) => { const out = []; LU.zones(c).forEach((z) => { for (let i = 1; i <= z.n; i++) out.push(z.code + i); }); return out; };
  LU.at = (c, st) => LU.all(c).find((a) => a.stand === st) || null;
  LU.canEdit = (c) => {
    if (!c) return false;
    const r = IM.role();
    return r === 'admin' || (r === 'organizer' && !!c.ownerId && c.ownerId === IM.userId());
  };
  const isUrl = (v) => typeof v === 'string' && /^(data:image\/|https?:\/\/|blob:)/.test(v);
  // faccia del tatuatore: la sua foto o, se non c'è, l'avatar disegnato
  const face = (a, cls = '') => (a.kind === 'shop' ? `<span class="av lu-ph lu-shop ${cls}">${isUrl(a.photo) ? `<img src="${IM.esc(a.photo)}" alt="" loading="lazy" decoding="async">` : IM.pro.logo({ img: isUrl(a.img) ? a.img : null, palette: a.palette || 0 })}</span>` : isUrl(a.photo) ? `<span class="av lu-ph ${cls}"><img src="${IM.esc(a.photo)}" alt="" loading="lazy" decoding="async"></span>` : h().av(a.seed || IM.hash(a.id || a.name) % 99999, cls));
  LU.face = face;
  const workHTML = (w) => (isUrl(w) ? `<img src="${IM.esc(w)}" alt="Lavoro del tatuatore" loading="lazy" decoding="async">` : w && typeof w === 'object' ? IM.art.tattoo(w) : '');

  /* ---------- dati di prova: tatuatori e stand per le convention della demo ---------- */
  const NOMI = ['Bianca', 'Ettore', 'Nina', 'Ruggero', 'Viola', 'Tancredi', 'Greta', 'Oscar', 'Mirta', 'Leone', 'Ines', 'Dario', 'Ada', 'Brando', 'Zoe', 'Ivo', 'Petra', 'Gaspare', 'Lia', 'Corrado'];
  const COGNOMI = ['Scotti', 'Varano', 'Fenu', 'Crespi', 'Loddo', 'Pace', 'Arena', 'Bassi', 'Tosi', 'Nardi', 'Sala', 'Riva', 'Fiore', 'Cocco', 'Vela', 'Neri'];
  const STUDI = ['Inchiostro Errante', 'Ago di Bussola', 'La Rosa dei Venti', 'Tinta di Marea', 'Lanterna Tattoo', 'Il Faro Nero', 'Cala Inchiostro', 'Vento di Levante', 'Officina dell\'Ago', 'Nodo Marinaro'];
  const CITTA = ['Torino', 'Verona', 'Padova', 'Pescara', 'Lecce', 'Catania', 'Trieste', 'Perugia', 'Ancona', 'Sassari', 'Brescia', 'Rimini'];
  LU.seedOne = (d, c) => {
    const r = IM.rng('lu|' + c.id), DD = IM.dataDefs;
    const pick = (arr) => arr[Math.floor(r() * arr.length)];
    const nZ = c.artists >= 150 ? 3 : 2;
    const zones = [];
    for (let i = 0; i < nZ; i++) zones.push({ code: LETTERS[i], name: ['Padiglione centrale', 'Sala delle Vele', 'Area Flash'][i], n: [12, 10, 8][i] });
    const stands = []; zones.forEach((z) => { for (let i = 1; i <= z.n; i++) stands.push(z.code + i); });
    for (let i = stands.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [stands[i], stands[j]] = [stands[j], stands[i]]; }
    const mkWorks = (tags, n) => Array.from({ length: n }, (_, i) => { const tag = pick(tags); const style = DD.TAG_RENDER[tag] || 'traditional'; return { id: c.id + '-lw' + Math.floor(r() * 1e6) + i, tag, style, motif: pick(DD.MOTIFS[style]), seed: 1 + Math.floor(r() * 99998) }; });
    const lineup = [];
    (c.artistIds || []).map((x) => d.artists.find((a) => a.id === x)).filter(Boolean).forEach((a) => {
      const s = a.studioId ? d.studios.find((x) => x.id === a.studioId) : null;
      lineup.push({ id: 'lu-' + a.id, name: a.name, studio: s ? s.name : 'Guest artist', city: s ? s.city : (a.from || ''), tags: a.tags.slice(0, 3), ig: '', seed: a.seed, photo: null, artistId: a.id,
        works: d.works.filter((w) => w.artistId === a.id && !w.sketch).slice(0, 3).map((w) => ({ id: w.id, tag: w.tag, style: w.style, motif: w.motif, seed: w.seed })) });
    });
    const extra = 9 + Math.floor(r() * 6);
    for (let i = 0; i < extra; i++) {
      const tags = [pick(DD.STYLE_TAGS), pick(DD.STYLE_TAGS)].filter((t, k, arr) => arr.indexOf(t) === k);
      lineup.push({ id: 'lu-' + c.id + '-' + i, name: pick(NOMI) + ' ' + pick(COGNOMI), studio: pick(STUDI), city: pick(CITTA), tags, ig: '', seed: 1 + Math.floor(r() * 99998), photo: null, works: mkWorks(tags, 2 + Math.floor(r() * 2)) });
    }
    lineup.forEach((a, i) => { a.stand = stands[i] || ''; });
    c.lineup = lineup;
    c.floor = { zones, spots: ['ingresso', 'palco', 'contest', 'bar', 'merch', 'bagni'], plan: null };
  };
  LU.migrate = (d) => {
    (d.conventions || []).forEach((c, i) => {
      if (!c.demo) return;
      if (!c.lineup) LU.seedOne(d, c);
      // fornitori di prova: due negozi della demo a ogni fiera, su stand liberi
      if (!c.shops && IM.pro && IM.pro.fairCard) {
        const ok = (d.shops || []).filter((s) => s.demo && s.status === 'approved' && s.ownerId !== 'u-shop'); if (!ok.length) return;
        c.shops = [ok[i % ok.length], ok[(i + 1) % ok.length]].filter((s, k, arr) => arr.indexOf(s) === k).map(IM.pro.fairCard);
        LU.joined(c).forEach((s) => { const free = LU.stands(c).find((x) => !LU.at(c, x)); if (free) LU.setStand(c, s, free); });
      }
    });
  };

  /* ---------- mappa degli stand ---------- */
  // sel: lo stand da evidenziare (arrivando dalla scheda del tatuatore)
  LU.mapHTML = (c, sel) => {
    const zones = LU.zones(c); if (!zones.length) return '';
    const sp = (c.floor && c.floor.spots) || [];
    const top = sp.filter((k) => k !== 'ingresso' && SPOTS[k]);
    let html = `<div class="fl-map" role="group" aria-label="Mappa degli stand di ${IM.esc(c.name)}">`;
    if (top.length) html += `<div class="fl-spots">${top.map((k) => `<span class="fl-spot sp-${k}"><i>${SPOTS[k][0]}</i>${SPOTS[k][1]}</span>`).join('')}</div>`;
    zones.forEach((z) => {
      html += `<div class="fl-zone"><div class="fl-zh"><b>${IM.esc(z.code)}</b><span>${IM.esc(z.name || 'Zona ' + z.code)}</span><small>${z.n} stand</small></div><div class="fl-grid">`;
      for (let i = 1; i <= z.n; i++) {
        const code = z.code + i, a = LU.at(c, code);
        const shop = a && a.kind === 'shop';
        html += `<button class="fl-st${a ? ' on' : ''}${shop ? ' shop' : ''}${sel === code ? ' sel' : ''}" data-a="luStand" data-id="${c.id}" data-st="${code}" aria-label="Stand ${code}${a ? ': ' + (shop ? 'fornitore ' : '') + IM.esc(a.name) : ', libero'}"><span class="fl-aw"></span>${a ? face(a, 'fl-face') : '<span class="fl-free"></span>'}<b>${code}</b></button>`;
      }
      html += '</div></div>';
    });
    if (sp.includes('ingresso')) html += `<div class="fl-door"><i>${SPOTS.ingresso[0]}</i> Ingresso</div>`;
    html += '</div>';
    html += `<div class="cal-legend fl-legend"><span><i class="lg fl-lg-on"></i>Tatuatore</span>${LU.vendors(c).some((a) => a.stand) ? '<span><i class="lg fl-lg-shop"></i>Fornitore</span>' : ''}<span><i class="lg fl-lg-free"></i>Libero</span></div>`;
    if (c.floor && isUrl(c.floor.plan)) html += `<button class="btn block" data-a="luPlan" data-id="${c.id}">${IM.ico('map')} Planimetria ufficiale</button>`;
    return html;
  };

  /* ---------- riquadro nella scheda della convention ---------- */
  // social della scheda della fiera; se mancano, quelli del suo profilo su InkyRoad
  const soOf = (a) => { const p = a.artistId ? IM.artist(a.artistId) : null; return [a, p].filter(Boolean); };
  const under = (a) => (a.kind === 'shop' ? [(a.cats || []).slice(0, 2).join(', ') || a.studio, a.city] : [a.studio, a.city]).filter(Boolean).join(' · ');
  const cardHTML = (c, a) => `<div class="lu-cell"><button class="lu-card ${a.kind === 'shop' ? 'shop' : ''}" data-a="luArtist" data-id="${c.id}" data-lid="${a.id}">${face(a, 'lu-big')}<b>${IM.esc(a.name)}</b><small>${IM.esc(under(a))}</small>${a.stand ? `<span class="lu-stand">Stand ${IM.esc(a.stand)}</span>` : ''}</button>${IM.social.icons(a.name, ...soOf(a))}</div>`;
  const norm = (t) => IM.norm(String(t || ''));
  const filtered = (c, src) => {
    const q = norm((S.ui.luQ || {})[c.id]);
    const list = src.slice().sort((x, y) => (x.stand && y.stand ? x.stand.localeCompare(y.stand, 'it', { numeric: true }) : x.stand ? -1 : y.stand ? 1 : x.name.localeCompare(y.name)));
    return q ? list.filter((a) => norm([a.name, a.studio, a.city, a.stand, (a.tags || []).join(' '), (a.cats || []).join(' ')].join(' ')).includes(q)) : list;
  };
  const gridHTML = (c) => {
    const all = filtered(c, LU.tats(c)), open = (S.ui.luAll || {})[c.id], shown = open ? all : all.slice(0, 12);
    if (!all.length) return `<p class="muted small">Nessun tatuatore trovato.</p>`;
    return `<div class="lu-grid">${shown.map((a) => cardHTML(c, a)).join('')}</div>` + (all.length > shown.length ? `<button class="btn block" data-a="luMore" data-id="${c.id}">Vedi tutti i ${all.length} tatuatori</button>` : '');
  };
  const shopsHTML = (c) => {
    const all = filtered(c, LU.vendors(c));
    return all.length ? `<div class="lu-grid">${all.map((a) => cardHTML(c, a)).join('')}</div>` : '<p class="muted small">Nessun fornitore trovato.</p>';
  };
  // il negozio registrato si segna alla fiera (compare agli occhi di tutti, quindi lo dico chiaro)
  LU.shopJoinHTML = (c) => {
    const s = IM.pro.mine();
    if (!s || s.status !== 'approved') return `<div class="note">${IM.ico('box')} <span>Quando il Capitano approva la scheda del tuo negozio puoi segnarti qui come fornitore.</span></div>`;
    const me = LU.joined(c, true).find((x) => x.shopId === s.id);
    if (me && me.stand === '-') return `<div class="note orange">${IM.ico('info')} <span>L'organizzatore ha tolto il tuo negozio da questa fiera. Per informazioni contattalo.</span></div>`;
    return `<button class="btn block ${me ? 'green' : 'primary'}" data-a="cvShopJoin" data-id="${c.id}">${IM.ico(me ? 'check' : 'box')} ${me ? 'Ci sei come fornitore!' : 'Partecipo come fornitore'}</button>
      <p class="tiny muted">${me ? (me.stand ? `Il tuo stand è il <b>${IM.esc(me.stand)}</b>. ` : 'Lo stand te lo assegna l\'organizzatore. ') + 'Tocca di nuovo per toglierti.' : 'Nella pagina della fiera tutti, anche i clienti, vedranno nome del negozio, città, cosa vendi e social. Mai la tua email.'}</p>`;
  };
  IM.A.cvShopJoin = async (el) => {
    const c = IM.conv.get(el.dataset.id), s = IM.pro.mine(); if (!c || !s || s.status !== 'approved') return;
    const was = (c.shops || []).some((x) => x.shopId === s.id);
    el.disabled = true;
    if (IM.cloud && IM.cloud.on) { if (!(await IM.cloud.convShopJoin(c.id, !was))) { el.disabled = false; return; } }
    else { c.shops = (c.shops || []).filter((x) => x.shopId !== s.id); if (!was) c.shops.push(IM.pro.fairCard(s)); else if (c.shopStand) delete c.shopStand[s.id]; }
    IM.save(); IM.sfx(was ? 'click' : 'coin');
    IM.toast(was ? `Non partecipi più a «${IM.esc(c.name)}».` : `Sei tra i fornitori di «${IM.esc(c.name)}»! 📦`, 'tent');
    IM.refresh();
  };
  LU.section = (c) => {
    const list = LU.tats(c), shops = LU.vendors(c), zones = LU.zones(c);
    let html = '';
    if (LU.canEdit(c)) {
      html += `<div class="lu-admin">${IM.conv.tentSVG()}<span><b>${IM.role() === 'admin' ? 'Gestisci questa convention' : 'Sei l\'organizzatore'}</b><small>Pubblica i tatuatori con le loro foto, i fornitori e la mappa degli stand: i visitatori li vedono qui.</small></span>
        <div class="row-btns"><button class="btn primary" data-a="luManage" data-id="${c.id}" data-t="art">${IM.ico('users')} Tatuatori (${list.length})</button><button class="btn" data-a="luManage" data-id="${c.id}" data-t="shop">${IM.ico('box')} Fornitori (${shops.length})</button><button class="btn" data-a="luManage" data-id="${c.id}" data-t="map">${IM.ico('map')} Mappa degli stand</button></div></div>`;
    }
    if (list.length) {
      html += h().sec('Tatuatori presenti', `<small class="muted">${list.length}</small>`);
      if (list.length > 8) html += `<label class="lu-search">${IM.ico('search')}<input type="search" data-in="luQ" data-id="${c.id}" value="${IM.esc((S.ui.luQ || {})[c.id] || '')}" placeholder="Cerca tatuatore, studio, stile o stand" aria-label="Cerca tra i tatuatori della convention"></label>`;
      html += `<div id="lu-grid-${c.id}">${gridHTML(c)}</div>`;
    }
    if (shops.length) html += h().sec('📦 Fornitori', `<small class="muted">${shops.length}</small>`) + `<div id="lu-shops-${c.id}">${shopsHTML(c)}</div>`;
    if (zones.length) {
      html += h().sec('Mappa degli stand', `<small class="muted">${LU.stands(c).length} stand</small>`);
      html += `<div id="lu-map-${c.id}">${LU.mapHTML(c, (S.ui.luSel || {})[c.id])}</div>`;
    }
    return html;
  };
  IM.IN.luQ = (el) => {
    S.ui.luQ = S.ui.luQ || {}; S.ui.luQ[el.dataset.id] = el.value;
    const c = IM.conv.get(el.dataset.id), box = IM.$('#lu-grid-' + el.dataset.id);
    if (c && box) box.innerHTML = gridHTML(c);
    const sb = IM.$('#lu-shops-' + el.dataset.id); if (c && sb) sb.innerHTML = shopsHTML(c);
  };
  IM.A.luMore = (el) => { S.ui.luAll = S.ui.luAll || {}; S.ui.luAll[el.dataset.id] = true; IM.sfx('click'); IM.refresh(); };

  /* ---------- scheda del tatuatore (finestra) ---------- */
  IM.A.luArtist = (el) => LU.openArtist(el.dataset.id, el.dataset.lid);
  LU.openArtist = (cid, lid) => {
    const c = IM.conv.get(cid), a = LU.get(c, lid); if (!a) return;
    IM.sfx('pop');
    const works = (a.works || []).filter(Boolean), shop = a.kind === 'shop';
    const linked = a.artistId && IM.artist(a.artistId);
    const card = a.shopId && IM.canSeeShops() && IM.pro.get(a.shopId);
    IM.modal(`<div class="lu-modal">
      <div class="lu-head">${face(a, 'lu-xl')}<div><h3>${IM.esc(a.name)}</h3><p class="muted">${shop ? '📦 Fornitore · ' : ''}${IM.esc((shop ? [a.studio, a.city] : [a.studio, a.city]).filter(Boolean).join(' · '))}</p>${a.stand ? `<span class="lu-stand big">Stand ${IM.esc(a.stand)}</span>` : ''}</div></div>
      ${(a.tags || []).length ? `<div class="tags">${a.tags.map((t) => h().pill(IM.esc(t), 'orange')).join('')}</div>` : ''}
      ${(a.cats || []).length ? `<div class="tags">${a.cats.map((t) => h().pill(IM.esc(t), 'white')).join('')}</div>` : ''}
      ${IM.social.row(...soOf(a))}
      ${works.length ? `<div class="lu-works">${works.map((w, i) => `<button class="lu-w" data-a="luZoom" aria-label="Ingrandisci il lavoro ${i + 1}">${workHTML(w)}</button>`).join('')}</div>` : shop ? '' : '<p class="muted small">Nessuna foto dei lavori, per ora.</p>'}
      <div class="row-btns">${a.stand && LU.zones(c).length ? `<button class="btn primary" data-a="luShow" data-id="${c.id}" data-st="${IM.esc(a.stand)}">${IM.ico('map')} Trova lo stand</button>` : ''}
        ${card ? `<button class="btn" data-a="shop" data-id="${a.shopId}">${IM.ico('box')} Scheda e catalogo</button>` : ''}
        ${linked ? `<button class="btn" data-a="artist" data-id="${a.artistId}">${IM.ico('user')} Profilo su InkyRoad</button>` : ''}</div>
    </div>`, { cls: 'narrow' });
  };
  IM.A.luZoom = (el) => { el.classList.toggle('big'); IM.sfx('click'); };
  // dalla scheda del tatuatore alla mappa: chiudo la finestra e faccio lampeggiare il suo stand
  IM.A.luShow = (el) => {
    const cid = el.dataset.id, st = el.dataset.st;
    S.ui.luSel = S.ui.luSel || {}; S.ui.luSel[cid] = st;
    IM.closeModal();
    const box = IM.$('#lu-map-' + cid), c = IM.conv.get(cid);
    if (box && c) box.innerHTML = LU.mapHTML(c, st); else IM.refresh();
    setTimeout(() => { const b = IM.$(`.fl-st[data-st="${CSS.escape(st)}"]`); if (b) { b.scrollIntoView({ behavior: 'smooth', block: 'center' }); IM.sfx('pop'); } }, 120);
  };
  IM.A.luStand = (el) => {
    const c = IM.conv.get(el.dataset.id); if (!c) return;
    const a = LU.at(c, el.dataset.st);
    if (a) return LU.openArtist(c.id, a.id);
    IM.sfx('click'); IM.toast(`Stand <b>${IM.esc(el.dataset.st)}</b>: ancora libero.`, 'map');
  };
  IM.A.luPlan = (el) => {
    const c = IM.conv.get(el.dataset.id); if (!c || !c.floor || !isUrl(c.floor.plan)) return;
    IM.modal(`<h3>${IM.ico('map')} Planimetria di ${IM.esc(c.name)}</h3><div class="lu-plan"><img src="${IM.esc(c.floor.plan)}" alt="Planimetria ufficiale della convention"></div><p class="muted small">Allarga con due dita per vedere i dettagli.</p>`);
  };

  /* ---------- gestione: tatuatori e mappa (organizzatore o staff) ---------- */
  IM.A.luManage = (el) => {
    const c = IM.conv.get(el.dataset.id); if (!LU.canEdit(c)) return;
    S.ui.luTab = el.dataset.t || 'art';
    IM.sfx('pop'); IM.go('cvLineup', { id: c.id });
    if (IM.isMobile()) IM.setSheet('full');
  };
  IM.A.luTab = (el) => { S.ui.luTab = el.dataset.t; IM.sfx('click'); IM.refresh(); };
  IM.V.cvLineup = {
    render({ id }) {
      const c = IM.conv.get(id), H = h();
      if (!LU.canEdit(c)) return { title: 'Convention', icon: 'tent', html: H.empty('Solo l\'organizzatore di questa convention può modificarla.', 'tent') };
      const tab = S.ui.luTab === 'map' ? 'map' : S.ui.luTab === 'shop' ? 'shop' : 'art', list = LU.tats(c), shops = LU.vendors(c), stands = LU.stands(c);
      const free = stands.filter((s) => !LU.at(c, s)).length, noStand = list.filter((a) => !a.stand).length;
      const rowHTML = (a) => `<div class="card row-card plain lu-row">${face(a)}<span><b>${IM.esc(a.name)}</b><small>${IM.esc(under(a))}${a.joined ? ' · si è segnato da solo' : ` · ${(a.works || []).length} foto`}</small></span>${a.stand ? `<span class="lu-stand">${IM.esc(a.stand)}</span>` : H.pill('senza stand', 'grey')}<div class="mini-acts"><button class="icon-btn" data-a="${a.joined ? 'luShopEdit' : 'luEdit'}" data-id="${c.id}" data-lid="${a.id}" aria-label="${a.joined ? 'Assegna lo stand' : 'Modifica'}">${IM.ico(a.joined ? 'map' : 'edit')}</button><button class="icon-btn" data-a="luDelAsk" data-id="${c.id}" data-lid="${a.id}" aria-label="Togli">${IM.ico('trash')}</button></div></div>`;
      let html = `<div class="dash-head"><span class="post-av lg org-av">${IM.conv.tentSVG()}</span><div><h2 class="pirate">${IM.esc(c.name)}</h2><p class="muted">${IM.esc(c.city)} · ${IM.esc(IM.fmtRange(c.start, c.end))}</p></div></div>`;
      html += `<div class="tabs"><button class="tab ${tab === 'art' ? 'on' : ''}" data-a="luTab" data-t="art">Tatuatori <i>${list.length}</i></button><button class="tab ${tab === 'shop' ? 'on' : ''}" data-a="luTab" data-t="shop">Fornitori <i>${shops.length}</i></button><button class="tab ${tab === 'map' ? 'on' : ''}" data-a="luTab" data-t="map">Mappa degli stand <i>${stands.length}</i></button></div>`;
      if (tab === 'art') {
        html += `<div class="row-btns"><button class="btn primary" data-a="luNew" data-id="${c.id}">${IM.ico('plus')} Aggiungi tatuatore</button><button class="btn" data-a="luBulk" data-id="${c.id}">${IM.ico('users')} Aggiungi in blocco</button></div>`;
        if (stands.length && noStand && free) html += `<div class="note">${IM.ico('map')} <span>${noStand} ${noStand === 1 ? 'tatuatore non ha' : 'tatuatori non hanno'} uno stand e ci sono ${free} stand liberi.</span><button class="btn small" data-a="luAuto" data-id="${c.id}">Assegna in ordine</button></div>`;
        if (!stands.length) html += `<div class="note">${IM.ico('info')} <span>Disegna prima la <b>mappa degli stand</b> (tab qui sopra): poi potrai dare uno stand a ogni tatuatore.</span></div>`;
        html += list.length ? `<div class="list">${list.map(rowHTML).join('')}</div>`
          : H.empty('Ancora nessun tatuatore. Aggiungili uno per uno con foto, o incolla l\'elenco con «Aggiungi in blocco».', 'users');
      } else if (tab === 'shop') {
        const off = LU.joined(c, true).filter((a) => a.stand === '-');
        html += `<div class="note">${IM.ico('box')} <span>I negozi registrati su InkyRoad si segnano da soli con «Partecipo come fornitore»: tu dai loro lo stand. Gli altri li aggiungi tu.</span></div><div class="row-btns"><button class="btn primary" data-a="luNew" data-id="${c.id}" data-k="shop">${IM.ico('plus')} Aggiungi fornitore</button></div>`;
        html += shops.length ? `<div class="list">${shops.map(rowHTML).join('')}</div>` : H.empty('Ancora nessun fornitore a questa fiera.', 'box');
        if (off.length) html += H.sec('Tolti da te') + off.map((a) => `<div class="card row-card plain lu-row">${face(a)}<span><b>${IM.esc(a.name)}</b><small>Non si vede nella fiera</small></span><button class="btn small" data-a="luShopBack" data-id="${c.id}" data-lid="${a.id}">Rimetti</button></div>`).join('');
      } else {
        html += floorForm(c);
        if (stands.length) html += H.sec('Come la vedono i visitatori') + LU.mapHTML(c, null);
      }
      html += `<button class="btn block" data-a="conv" data-id="${c.id}">${IM.ico('eye')} Vedi la scheda pubblica</button>`;
      return { title: 'Partecipanti e stand', icon: 'tent', html, wide: true };
    }
  };

  /* --- modulo del tatuatore --- */
  const standOptions = (c, cur, lid) => `<option value="">Nessuno stand</option>` + LU.stands(c).map((s) => { const o = LU.at(c, s), busy = o && o.id !== lid; return `<option value="${s}" ${s === cur ? 'selected' : ''} ${busy ? 'disabled' : ''}>${s}${busy ? ' · ' + IM.esc(o.name) : ''}</option>`; }).join('');
  const artForm = (c, a, kind) => {
    const works = a ? (a.works || []) : [], shop = (a ? a.kind : kind) === 'shop';
    return `<h3>${IM.ico(shop ? 'box' : 'user')} ${a ? 'Modifica' : 'Nuovo'} ${shop ? 'fornitore' : 'tatuatore'}</h3>
      <form data-form="luSave" class="form"><input type="hidden" name="kind" value="${shop ? 'shop' : ''}"><input type="hidden" name="cid" value="${c.id}"><input type="hidden" name="lid" value="${a ? a.id : ''}">
        <div class="lu-photo-row"><label class="drop round"><input type="file" name="photo" accept="image/*" data-ch="luPrev" data-t="lu-ph-prev"><span id="lu-ph-prev">${a && isUrl(a.photo) ? `<img src="${IM.esc(a.photo)}" alt="">` : IM.ico('camera', 'big') + '<small>Foto</small>'}</span></label>
          <div class="grow"><label class="fld"><span>${shop ? 'Nome del negozio *' : 'Nome e cognome (o nome d\'arte) *'}</span><input name="name" required maxlength="40" value="${a ? IM.esc(a.name) : ''}"></label>
          ${a && isUrl(a.photo) ? '<label class="chk"><input type="checkbox" name="nophoto"> Togli la foto</label>' : ''}</div></div>
        <div class="two"><label class="fld"><span>${shop ? 'Cosa vende' : 'Studio'}</span><input name="studio" maxlength="40" value="${a ? IM.esc(a.studio || '') : ''}" placeholder="${shop ? 'Es. Inchiostri e cartucce' : 'Es. Inchiostro Errante'}"></label><label class="fld"><span>Città</span><input name="city" maxlength="30" value="${a ? IM.esc(a.city || '') : ''}"></label></div>
        ${shop ? '' : `<label class="fld"><span>Stili (separati da spazio)</span><input name="tags" maxlength="80" value="${a ? IM.esc((a.tags || []).join(' ')) : ''}" placeholder="#blackwork #fineline" list="tag-list-lu"></label>`}
        ${IM.social.fields(a).replace('I tuoi social', 'Social').replace('il tuo profilo', 'il profilo')}
        <datalist id="tag-list-lu">${IM.dataDefs.STYLE_TAGS.map((t) => `<option value="${t}">`).join('')}</datalist>
        <label class="fld"><span>Stand</span><select name="stand" ${LU.stands(c).length ? '' : 'disabled'}>${standOptions(c, a ? a.stand : '', a ? a.id : '')}</select></label>
        <div class="fld"><span>Foto ${shop ? 'dei prodotti' : 'dei lavori'} (fino a ${MAX_WORKS})</span>
          ${works.length ? `<div class="lu-keep">${works.map((w, i) => `<label class="lu-kw"><input type="checkbox" name="keep" value="${i}" checked>${workHTML(w)}<i>${IM.ico('x')}</i></label>`).join('')}</div><small class="muted">Togli la spunta per eliminare una foto.</small>` : ''}
          <label class="drop"><input type="file" name="works" accept="image/*" multiple data-ch="luWorksPrev"><span id="lu-w-prev">${IM.ico('upload', 'big')}<small>Scegli le foto</small></span></label></div>
        <div class="row-btns"><button type="button" class="btn" data-a="closeModal">Annulla</button><button class="btn primary" type="submit">${IM.ico('check')} Salva</button></div>
      </form>`;
  };
  IM.IN.luPrev = async (el) => { const src = await IM.readImage(el.files[0], 240).catch(() => null); const t = IM.$('#' + el.dataset.t); if (src && t) t.innerHTML = `<img src="${src}" alt="Anteprima">`; };
  IM.IN.luWorksPrev = async (el) => {
    const files = Array.from(el.files || []).slice(0, MAX_WORKS), t = IM.$('#lu-w-prev'); if (!t) return;
    const srcs = []; for (const f of files) { const s = await IM.readImage(f, 200).catch(() => null); if (s) srcs.push(s); }
    t.innerHTML = srcs.length ? `<span class="lu-prevs">${srcs.map((s) => `<img src="${s}" alt="">`).join('')}</span>` : IM.ico('upload', 'big');
  };
  const convFrom = (el) => { const c = IM.conv.get(el.dataset.id); return LU.canEdit(c) ? c : null; };
  IM.A.luNew = (el) => {
    const c = convFrom(el); if (!c) return;
    if (LU.list(c).length >= MAX_ART) { IM.sfx('error'); IM.toast(`Al massimo ${MAX_ART} persone per convention.`, 'info'); return; }
    IM.sfx('pop'); IM.modal(artForm(c, null, el.dataset.k), { cls: 'narrow' });
  };
  // stand di un negozio che si è segnato da solo
  IM.A.luShopEdit = (el) => {
    const c = convFrom(el); if (!c) return; const a = LU.get(c, el.dataset.lid); if (!a) return;
    IM.sfx('pop');
    IM.modal(`<h3>${IM.ico('box')} ${IM.esc(a.name)}</h3><p class="muted small">Nome, foto e social li cambia il negozio dalla sua scheda.</p>
      <form data-form="luShopStand" class="form"><input type="hidden" name="cid" value="${c.id}"><input type="hidden" name="lid" value="${a.id}">
      <label class="fld"><span>Stand</span><select name="stand" ${LU.stands(c).length ? '' : 'disabled'}>${standOptions(c, a.stand, a.id)}</select></label>
      ${LU.stands(c).length ? '' : '<p class="tiny muted">Disegna prima la mappa degli stand.</p>'}
      <div class="row-btns"><button type="button" class="btn" data-a="closeModal">Annulla</button><button class="btn primary" type="submit">${IM.ico('check')} Salva</button></div></form>`, { cls: 'narrow' });
  };
  IM.F.luShopStand = (f) => {
    const c = IM.conv.get(f.cid.value); if (!LU.canEdit(c)) return; const a = LU.get(c, f.lid.value); if (!a || f.stand.disabled) return;
    const o = f.stand.value && LU.at(c, f.stand.value); if (o && o.id !== a.id) return;
    LU.setStand(c, a, f.stand.value);
    IM.save(); IM.closeModal(); IM.sfx('coin'); IM.toast(f.stand.value ? `<b>${IM.esc(a.name)}</b>: stand ${IM.esc(f.stand.value)}.` : 'Stand tolto.', 'map'); IM.refresh();
  };
  IM.A.luShopBack = (el) => { const c = convFrom(el); if (!c || !c.shopStand) return; delete c.shopStand[el.dataset.lid.replace(/^sh-/, '')]; IM.save(); IM.sfx('pop'); IM.refresh(); };
  IM.A.luEdit = (el) => { const c = convFrom(el); if (!c) return; const a = LU.get(c, el.dataset.lid); if (!a) return; IM.sfx('pop'); IM.modal(artForm(c, a), { cls: 'narrow' }); };
  IM.F.luSave = async (f, ev, form) => {
    const c = IM.conv.get(f.cid.value); if (!LU.canEdit(c)) return;
    const name = f.name.value.trim(); if (!name) return;
    const so = IM.social.read(f); if (!so) return;
    const shop = f.kind.value === 'shop';
    const btn = form.querySelector('[type=submit]'); if (btn) { btn.disabled = true; btn.innerHTML = 'Salvo le foto…'; }
    let a = f.lid.value ? LU.get(c, f.lid.value) : null;
    const isNew = !a;
    let photo = a ? a.photo : null;
    if (f.nophoto && f.nophoto.checked) photo = null;
    if (f.photo.files[0]) { try { photo = await IM.readImage(f.photo.files[0], 320); } catch (e) { /* foto non leggibile: tengo la vecchia */ } }
    const keep = new Set(Array.from(form.querySelectorAll('input[name=keep]:checked')).map((x) => +x.value));
    let works = a ? (a.works || []).filter((w, i) => keep.has(i)) : [];
    for (const file of Array.from(f.works.files || [])) {
      if (works.length >= MAX_WORKS) break;
      try { const src = await IM.readImage(file, 640); if (src) works.push(src); } catch (e) { /* salto questa foto */ }
    }
    const stand = f.stand && !f.stand.disabled ? f.stand.value : (a ? a.stand : '');
    const taken = stand && LU.at(c, stand);
    if (taken && (!a || taken.id !== a.id)) { IM.sfx('error'); IM.toast(`Lo stand ${IM.esc(stand)} è già di ${IM.esc(taken.name)}.`, 'info'); if (btn) { btn.disabled = false; btn.textContent = 'Salva'; } return; }
    c.lineup = c.lineup || [];
    if (!a) { a = { id: IM.uid('lu'), seed: Math.floor(Math.random() * 99998) + 1 }; c.lineup.push(a); }
    const tags = (f.tags ? f.tags.value : '').split(/[\s,]+/).filter(Boolean).map((t) => (t[0] === '#' ? t : '#' + t).toLowerCase().slice(0, 24)).slice(0, 5);
    Object.assign(a, { name: name.slice(0, 40), studio: f.studio.value.trim().slice(0, 40), city: f.city.value.trim().slice(0, 30), tags, stand, photo, works });
    if (shop) a.kind = 'shop';
    delete a.ig; IM.social.apply(a, so);
    IM.save();
    IM.closeModal(); IM.sfx(isNew ? 'coin' : 'click');
    IM.toast(isNew ? `<b>${IM.esc(a.name)}</b> è nella lineup${stand ? ', stand ' + IM.esc(stand) : ''}!` : 'Scheda aggiornata.', 'users');
    IM.refresh();
  };
  IM.A.luDelAsk = (el) => {
    const c = convFrom(el); if (!c) return; const a = LU.get(c, el.dataset.lid); if (!a) return;
    IM.modal(`<h3>Togliere ${IM.esc(a.name)}?</h3><p class="muted">Sparisce dalla lineup e il suo stand torna libero. Le sue foto vengono tolte dalla convention.</p><div class="row-btns"><button class="btn" data-a="closeModal">Annulla</button><button class="btn primary danger" data-a="luDel" data-id="${c.id}" data-lid="${a.id}">${IM.ico('trash')} Togli</button></div>`, { cls: 'narrow' });
  };
  IM.A.luDel = (el) => {
    const c = convFrom(el); if (!c) return;
    const a = LU.get(c, el.dataset.lid);
    if (a && a.joined) LU.setStand(c, a, '-'); else c.lineup = LU.list(c).filter((x) => x.id !== el.dataset.lid);
    IM.save(); IM.closeModal(); IM.sfx('click'); IM.toast('Tolto dalla lineup.', 'trash'); IM.refresh();
  };
  // aggiunta veloce: un tatuatore per riga, «Nome, Studio, Città» (le foto si aggiungono dopo)
  IM.A.luBulk = (el) => {
    const c = convFrom(el); if (!c) return;
    IM.modal(`<h3>${IM.ico('users')} Aggiungi in blocco</h3><p class="muted small">Un tatuatore per riga: <b>Nome, Studio, Città</b>. Studio e città sono facoltativi. Le foto e lo stand li aggiungi dopo, toccando ✏️.</p>
      <form data-form="luBulkSave" class="form"><input type="hidden" name="cid" value="${c.id}"><textarea name="rows" rows="8" maxlength="12000" placeholder="Bianca Scotti, Inchiostro Errante, Torino&#10;Ettore Varano, Il Faro Nero, Lecce"></textarea>
      <label class="chk"><input type="checkbox" name="auto" ${LU.stands(c).length ? 'checked' : 'disabled'}> Dai a ognuno uno stand libero, in ordine</label>
      <div class="row-btns"><button type="button" class="btn" data-a="closeModal">Annulla</button><button class="btn primary" type="submit">${IM.ico('plus')} Aggiungi</button></div></form>`, { cls: 'narrow' });
  };
  IM.F.luBulkSave = (f) => {
    const c = IM.conv.get(f.cid.value); if (!LU.canEdit(c)) return;
    c.lineup = c.lineup || [];
    const have = new Set(c.lineup.map((a) => norm(a.name)));
    const rows = f.rows.value.split('\n').map((l) => l.split(/[,;\t]/).map((x) => x.trim())).filter((p) => p[0]);
    let n = 0;
    for (const [name, studio = '', city = ''] of rows) {
      if (c.lineup.length >= MAX_ART) break;
      if (have.has(norm(name))) continue;
      have.add(norm(name));
      c.lineup.push({ id: IM.uid('lu'), name: name.slice(0, 40), studio: studio.slice(0, 40), city: city.slice(0, 30), tags: [], stand: '', photo: null, works: [], seed: Math.floor(Math.random() * 99998) + 1 });
      n++;
    }
    if (f.auto && f.auto.checked) autoAssign(c);
    IM.save(); IM.closeModal();
    if (n) { IM.sfx('coin'); IM.confetti({ n: 50 }); IM.toast(`Aggiunti <b>${n}</b> tatuatori. Ora puoi mettere le foto toccando ✏️.`, 'users'); } else { IM.sfx('error'); IM.toast('Nessun nome nuovo da aggiungere.', 'info'); }
    IM.refresh();
  };
  const autoAssign = (c) => {
    const free = LU.stands(c).filter((s) => !LU.at(c, s));
    LU.tats(c).filter((a) => !a.stand).forEach((a) => { const s = free.shift(); if (s) a.stand = s; });
  };
  IM.A.luAuto = (el) => { const c = convFrom(el); if (!c) return; autoAssign(c); IM.save(); IM.sfx('coin'); IM.toast('Stand assegnati in ordine. Puoi cambiarli toccando ✏️.', 'map'); IM.refresh(); };

  /* --- modulo della mappa degli stand --- */
  function floorForm(c) {
    const fl = c.floor || { zones: [], spots: ['ingresso', 'palco', 'bar', 'bagni'], plan: null };
    const zs = LETTERS.split('').slice(0, MAX_ZONES).map((code) => fl.zones.find((z) => z.code === code) || { code, name: '', n: 0 });
    const shown = Math.min(MAX_ZONES, Math.max(3, fl.zones.filter((z) => z.n > 0).length + 1));
    return `<form data-form="luFloor" class="form"><input type="hidden" name="cid" value="${c.id}">
      <p class="muted small">Ogni zona (padiglione, sala, area) ha una lettera e un numero di stand: A1, A2, A3… Metti 0 per non usarla.</p>
      <div class="fl-zones-ed">${zs.slice(0, shown).map((z) => `<div class="fl-zed"><b>${z.code}</b><input name="zn-${z.code}" maxlength="30" value="${IM.esc(z.name || '')}" placeholder="Es. Padiglione ${z.code}" aria-label="Nome della zona ${z.code}"><input type="number" name="zc-${z.code}" min="0" max="${MAX_STANDS}" value="${z.n || 0}" aria-label="Stand della zona ${z.code}"><small>stand</small></div>`).join('')}</div>
      ${shown < MAX_ZONES ? `<small class="muted">Ti servono più zone? Salva: comparirà una riga in più.</small>` : ''}
      <div class="fld"><span>Cosa c'è nella fiera</span><div class="fl-spots-ed">${Object.entries(SPOTS).map(([k, [e, l]]) => `<label><input type="checkbox" name="spot" value="${k}" ${(fl.spots || []).includes(k) ? 'checked' : ''}><span>${e} ${l}</span></label>`).join('')}</div></div>
      <div class="fld"><span>Planimetria ufficiale (facoltativa)</span><label class="drop"><input type="file" name="plan" accept="image/*" data-ch="luPrev" data-t="lu-plan-prev"><span id="lu-plan-prev">${isUrl(fl.plan) ? `<img src="${IM.esc(fl.plan)}" alt="">` : IM.ico('upload', 'big') + '<small>Carica la piantina della fiera (foto o immagine)</small>'}</span></label>
        ${isUrl(fl.plan) ? '<label class="chk"><input type="checkbox" name="noplan"> Togli la planimetria</label>' : ''}</div>
      <button class="btn primary big block" type="submit">${IM.ico('check')} Salva la mappa</button></form>`;
  }
  IM.F.luFloor = async (f, ev, form) => {
    const c = IM.conv.get(f.cid.value); if (!LU.canEdit(c)) return;
    const zones = [];
    LETTERS.split('').forEach((code) => {
      const nEl = f['zc-' + code], tEl = f['zn-' + code]; if (!nEl) return;
      const n = Math.max(0, Math.min(MAX_STANDS, Math.floor(+nEl.value || 0)));
      if (n > 0) zones.push({ code, name: (tEl.value || '').trim().slice(0, 30) || 'Zona ' + code, n });
    });
    let plan = c.floor ? c.floor.plan : null;
    if (f.noplan && f.noplan.checked) plan = null;
    if (f.plan.files[0]) { try { plan = await IM.readImage(f.plan.files[0], 1400); } catch (e) { /* tengo la vecchia */ } }
    const spots = Array.from(form.querySelectorAll('input[name=spot]:checked')).map((x) => x.value).filter((k) => SPOTS[k]);
    c.floor = { zones, spots, plan };
    // gli stand che non esistono più tornano «senza stand»
    const valid = new Set(LU.stands(c)); let lost = 0;
    LU.all(c).forEach((a) => { if (a.stand && !valid.has(a.stand)) { LU.setStand(c, a, ''); lost++; } });
    IM.save(); IM.sfx('coin');
    IM.toast(`Mappa salvata: ${valid.size} stand.${lost ? ` ${lost} ${lost === 1 ? 'persona è rimasta' : 'persone sono rimaste'} senza stand.` : ''}`, 'map');
    IM.refresh();
  };
})(window.IM);
