/* =====================================================================
   InkyRoad · Catalogo dei negozi di materiale (demo e online)
   - Prodotti già impostati per categoria: il negozio tocca «Cartucce RL», mette foto e prezzo, fatto.
   - Offerte: prezzo di prima + prezzo scontato. Dal -25% in su è un «Prezzo bomba» e lampeggia
     ai tatuatori (bottone in cima alla mappa, avviso, badge sul prodotto).
   - «Ordina»: WhatsApp o email al negozio con il messaggio già scritto e il codice INKYROAD.
   I prodotti stanno dentro la scheda del negozio (shop.products).
   ===================================================================== */
'use strict';
(function (IM) {
  const S = IM.S;
  const CT = IM.cat = {};
  const D = () => S.data;
  const h = () => IM.h;
  const esc = (x) => IM.esc(x == null ? '' : String(x));
  const MAX = 120, HOT = 25, CODE = 'INKYROAD';

  /* ---------- prodotti già impostati ---------- */
  // [nome, disegno, prezzo indicativo]
  const PRESETS = CT.PRESETS = {
    'Aghi e cartucce': [['Cartucce RL · scatola da 20', 'cart', 22], ['Cartucce RS · scatola da 20', 'cart', 22], ['Cartucce Magnum · scatola da 20', 'cart', 24], ['Aghi su barra · scatola da 50', 'needle', 18], ['Grip monouso · 20 pezzi', 'grip', 25]],
    'Inchiostri': [['Nero da linea · 30 ml', 'ink', 14], ['Nero da sfumatura · 120 ml', 'ink', 32], ['Bianco · 30 ml', 'inkw', 13], ['Set colori · 12 × 30 ml', 'inkset', 120], ['Grigi pronti · set da 4', 'inkset', 45]],
    'Macchinette': [['Macchinetta pen wireless', 'pen', 390], ['Macchinetta rotativa', 'rotary', 260], ['Batteria di ricambio', 'battery', 70]],
    'Alimentatori': [['Alimentatore digitale', 'psu', 120], ['Pedale', 'pedal', 35], ['Cavo clip-cord', 'cable', 15]],
    'Igiene e monouso': [['Guanti in nitrile · 100 pezzi', 'glove', 9], ['Pellicola protettiva · rotolo', 'roll', 12], ['Copri-cavo · 100 pezzi', 'roll', 8], ['Cups per inchiostro · 1000 pezzi', 'cups', 10], ['Disinfettante superfici · 1 litro', 'spray', 11]],
    'Aftercare': [['Crema per tatuaggi · 50 ml', 'cream', 9], ['Pellicola traspirante · rotolo', 'roll', 28], ['Sapone neutro · 250 ml', 'soap', 7]],
    'Stencil e stampa': [['Carta stencil · 100 fogli', 'paper', 25], ['Stampante termica', 'printer', 180], ['Gel transfer · 120 ml', 'cream', 16]],
    'Arredamento studio': [['Lettino regolabile', 'bed', 650], ['Lampada a braccio', 'lamp', 95], ['Carrello porta-attrezzi', 'cart3', 140]],
    'Merch e abbigliamento': [['Maglietta con logo', 'shirt', 15], ['Adesivi · 100 pezzi', 'sticker', 30]]
  };
  CT.CATS = Object.keys(PRESETS);
  const artOfName = (cat, name) => { const p = (PRESETS[cat] || []).find((x) => x[0] === name); return p ? p[1] : ({ 'Aghi e cartucce': 'cart', Inchiostri: 'ink', Macchinette: 'pen', Alimentatori: 'psu', 'Igiene e monouso': 'glove', Aftercare: 'cream', 'Stencil e stampa': 'paper', 'Arredamento studio': 'lamp', 'Merch e abbigliamento': 'shirt' })[cat] || 'box'; };

  /* ---------- disegni dei prodotti (stile cartoon) ---------- */
  const K = 'stroke="#2b1d14" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  const COL = ['#f28a3c', '#5aa9e6', '#7cc576', '#e86a6a', '#b58ad8', '#e8b84a'];
  const ART = {
    cart: (c) => `<rect x="14" y="20" width="36" height="30" rx="4" fill="${c}" ${K}/><path d="M14 30h36" ${K}/>${[20, 28, 36, 44].map((x) => `<path d="M${x} 20v-8" ${K}/><circle cx="${x}" cy="11" r="2.5" fill="#fff" ${K}/>`).join('')}`,
    needle: (c) => `<rect x="12" y="26" width="40" height="22" rx="4" fill="${c}" ${K}/>${[18, 26, 34, 42].map((x) => `<path d="M${x} 26l2-16" ${K}/>`).join('')}`,
    grip: (c) => `<rect x="24" y="8" width="16" height="44" rx="7" fill="${c}" ${K}/>${[18, 26, 34, 42].map((y) => `<path d="M24 ${y}h16" ${K}/>`).join('')}<path d="M32 52v6" ${K}/>`,
    ink: (c) => `<path d="M24 22h16l4 8v22a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4V30z" fill="#2b1d14" ${K}/><rect x="26" y="10" width="12" height="12" rx="2" fill="${c}" ${K}/><rect x="23" y="34" width="18" height="12" rx="2" fill="#f6e3b8" ${K}/>`,
    inkw: () => `<path d="M24 22h16l4 8v22a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4V30z" fill="#fff" ${K}/><rect x="26" y="10" width="12" height="12" rx="2" fill="#ddd" ${K}/><rect x="23" y="34" width="18" height="12" rx="2" fill="#f6e3b8" ${K}/>`,
    inkset: () => ['#e86a6a', '#5aa9e6', '#7cc576', '#e8b84a'].map((c, i) => `<rect x="${6 + i * 13}" y="${22 - (i % 2) * 4}" width="11" height="30" rx="3" fill="${c}" ${K}/><rect x="${8 + i * 13}" y="${14 - (i % 2) * 4}" width="7" height="8" rx="1.5" fill="#2b1d14" ${K}/>`).join(''),
    pen: (c) => `<path d="M14 50L44 14l6 6-30 36z" fill="${c}" ${K}/><path d="M14 50l-4 6 6-2" ${K}/><path d="M38 22l6 6" ${K}/><circle cx="46" cy="16" r="2" fill="#fff"/>`,
    rotary: (c) => `<rect x="16" y="14" width="26" height="22" rx="8" fill="${c}" ${K}/><rect x="24" y="36" width="10" height="18" rx="3" fill="#cfcfcf" ${K}/><path d="M29 54v6" ${K}/><circle cx="29" cy="25" r="5" fill="#fff" ${K}/>`,
    battery: (c) => `<rect x="14" y="20" width="34" height="24" rx="5" fill="${c}" ${K}/><rect x="48" y="27" width="5" height="10" rx="2" fill="#2b1d14"/><path d="M28 24l-4 9h8l-4 9" fill="none" ${K}/>`,
    psu: (c) => `<rect x="10" y="16" width="44" height="32" rx="6" fill="${c}" ${K}/><rect x="16" y="22" width="20" height="12" rx="2" fill="#bff0c8" ${K}/><text x="26" y="31.5" font-size="8" text-anchor="middle" font-family="monospace" fill="#2b1d14">8.5V</text><circle cx="45" cy="28" r="4" fill="#fff" ${K}/><circle cx="20" cy="42" r="2" fill="#2b1d14"/><circle cx="28" cy="42" r="2" fill="#2b1d14"/>`,
    pedal: (c) => `<path d="M10 46l8-24h28l8 24z" fill="${c}" ${K}/><path d="M20 30h24" ${K}/><path d="M54 46c4 0 6-4 6-8" fill="none" ${K}/>`,
    cable: (c) => `<path d="M12 44c8-20 20 10 28-10s10-14 14-14" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M12 44c8-20 20 10 28-10s10-14 14-14" fill="none" ${K} stroke-width="1.5"/><rect x="6" y="42" width="10" height="8" rx="2" fill="#cfcfcf" ${K}/>`,
    glove: () => `<path d="M20 56V30l-4-8a3 3 0 0 1 5-3l3 6V12a3 3 0 0 1 6 0v12V9a3 3 0 0 1 6 0v15V12a3 3 0 0 1 6 0v14-8a3 3 0 0 1 6 0v22c0 9-6 16-16 16z" fill="#5a8fd8" ${K}/>`,
    roll: (c) => `<ellipse cx="22" cy="32" rx="9" ry="18" fill="${c}" ${K}/><path d="M22 14h22v36H22" fill="${c}" ${K}/><ellipse cx="22" cy="32" rx="3" ry="6" fill="#fff" ${K}/><path d="M44 50l10 4V18l-10-4" fill="#fff8" ${K}/>`,
    cups: (c) => [0, 1, 2].map((i) => `<path d="M${10 + i * 16} 28h12l-2 20h-8z" fill="${c}" ${K}/><ellipse cx="${16 + i * 16}" cy="28" rx="6" ry="2" fill="#2b1d14"/>`).join(''),
    spray: (c) => `<rect x="20" y="24" width="22" height="32" rx="5" fill="${c}" ${K}/><path d="M24 24v-6h12v6M36 18h8l2 4" ${K} fill="#fff"/><path d="M50 18l4-2M50 22h5M50 26l4 2" ${K}/><rect x="24" y="34" width="14" height="12" rx="2" fill="#fff" ${K}/>`,
    cream: (c) => `<path d="M18 14h28l-4 34H22z" fill="${c}" ${K}/><rect x="26" y="48" width="12" height="8" rx="2" fill="#fff" ${K}/><path d="M24 26h16" ${K}/><path d="M18 14l2-4h24l2 4" fill="#fff" ${K}/>`,
    soap: (c) => `<rect x="18" y="24" width="28" height="32" rx="6" fill="${c}" ${K}/><path d="M28 24v-8h8v8M36 16h8" ${K} fill="#fff"/><circle cx="26" cy="38" r="3" fill="#fff"/><circle cx="36" cy="44" r="4" fill="#fff"/>`,
    paper: (c) => `<rect x="16" y="10" width="30" height="40" rx="2" fill="#fff" ${K} transform="rotate(-6 31 30)"/><rect x="18" y="12" width="30" height="40" rx="2" fill="${c}" ${K}/><path d="M24 22c6-4 12 4 18 0M24 32c6-4 12 4 18 0" fill="none" ${K}/>`,
    printer: (c) => `<rect x="10" y="22" width="44" height="22" rx="5" fill="${c}" ${K}/><rect x="18" y="10" width="28" height="12" fill="#fff" ${K}/><rect x="18" y="38" width="28" height="16" fill="#fff" ${K}/><circle cx="46" cy="30" r="2.5" fill="#bff0c8" ${K}/>`,
    bed: (c) => `<path d="M8 30h36l12-8" fill="none" ${K}/><rect x="8" y="26" width="38" height="8" rx="3" fill="${c}" ${K}/><path d="M46 26l10-6 2 4-10 6" fill="${c}" ${K}/><path d="M16 34v18M38 34v18M12 52h30" ${K}/>`,
    lamp: (c) => `<path d="M14 54h22M25 54V34l14-14" fill="none" ${K}/><path d="M34 12l14 6-6 10-12-6z" fill="${c}" ${K}/><path d="M44 30l4 6M40 32l1 6" ${K}/>`,
    cart3: (c) => `<rect x="12" y="14" width="36" height="8" rx="2" fill="${c}" ${K}/><rect x="12" y="30" width="36" height="8" rx="2" fill="${c}" ${K}/><path d="M14 22v24M46 22v24" ${K}/><circle cx="16" cy="50" r="4" fill="#fff" ${K}/><circle cx="44" cy="50" r="4" fill="#fff" ${K}/>`,
    shirt: (c) => `<path d="M22 10l-12 8 6 10 6-4v30h20V24l6 4 6-10-12-8c-2 4-6 6-10 6s-8-2-10-6z" fill="${c}" ${K}/><path d="M28 32l4 4 4-4-4-4z" fill="#2b1d14"/>`,
    sticker: (c) => `<circle cx="30" cy="32" r="20" fill="${c}" ${K}/><path d="M42 48c-2-6 2-10 8-8" fill="#fff" ${K}/><path d="M22 30l6 6 10-12" fill="none" ${K}/>`,
    box: (c) => `<path d="M10 22l22-10 22 10v24L32 56 10 46z" fill="${c}" ${K}/><path d="M10 22l22 10 22-10M32 32v24" fill="none" ${K}/>`
  };
  CT.art = (p) => {
    if (p.img) return `<img src="${esc(p.img)}" alt="" loading="lazy" decoding="async">`;
    const c = COL[(IM.hash ? IM.hash(p.id || p.name) : 0) % COL.length];
    return `<svg viewBox="0 0 64 64" aria-hidden="true">${(ART[p.art] || ART.box)(c)}</svg>`;
  };

  /* ---------- offerte ---------- */
  const today = () => IM.today();
  CT.isDeal = (p) => !!p.was && +p.was > +p.price && (!p.until || p.until >= today());
  CT.pct = (p) => (CT.isDeal(p) ? Math.round((1 - p.price / p.was) * 100) : 0);
  CT.isHot = (p) => CT.pct(p) >= HOT;
  const eur = (n) => { const v = Math.round(+n * 100) / 100; return (Number.isInteger(v) ? String(v) : v.toFixed(2).replace('.', ',')) + ' €'; };
  CT.eur = eur;
  const prods = (s) => (s && Array.isArray(s.products) ? s.products : []);
  CT.of = prods;
  const shopsOk = () => (IM.pro ? IM.pro.list() : []);
  CT.deals = () => {
    const out = [];
    shopsOk().forEach((s) => prods(s).forEach((p) => { if (CT.isDeal(p)) out.push({ s, p, pct: CT.pct(p), d: IM.dist(s) }); }));
    return out.sort((a, b) => b.pct - a.pct || ((a.d == null ? 1e9 : a.d) - (b.d == null ? 1e9 : b.d)));
  };
  const canSee = () => !!IM.pro && IM.pro.canSeeShops() && IM.role() !== 'shop';

  /* ---------- dati di prova ---------- */
  CT.seed = (d) => {
    if (d.catSeeded || !d.shops || (IM.cloud && IM.cloud.on)) return; // online non si inventa niente
    d.catSeeded = 1;
    const t = Date.now(), DAY = 864e5;
    const plan = {
      sh1: [['Aghi e cartucce', 0, 22, 15], ['Aghi e cartucce', 2, 24, 0], ['Inchiostri', 0, 14, 0], ['Inchiostri', 3, 120, 79], ['Igiene e monouso', 0, 9, 7], ['Igiene e monouso', 3, 10, 0]],
      sh2: [['Inchiostri', 1, 32, 0], ['Inchiostri', 4, 45, 38], ['Macchinette', 0, 390, 290], ['Macchinette', 1, 260, 0], ['Alimentatori', 0, 120, 0], ['Alimentatori', 1, 35, 0]],
      sh3: [['Stencil e stampa', 0, 25, 19], ['Stencil e stampa', 1, 180, 0], ['Aftercare', 0, 9, 0], ['Aftercare', 1, 28, 0], ['Igiene e monouso', 1, 12, 0]],
      sh4: [['Arredamento studio', 0, 650, 520], ['Arredamento studio', 1, 95, 0], ['Arredamento studio', 2, 140, 0], ['Alimentatori', 0, 120, 0]],
      sh5: [['Aghi e cartucce', 1, 22, 0], ['Aghi e cartucce', 3, 18, 12], ['Inchiostri', 2, 13, 0], ['Merch e abbigliamento', 0, 15, 0], ['Merch e abbigliamento', 1, 30, 25]]
    };
    Object.entries(plan).forEach(([sid, list]) => {
      const s = d.shops.find((x) => x.id === sid); if (!s) return;
      s.products = list.map(([cat, i, base, deal], k) => {
        const [name, art] = PRESETS[cat][i];
        return Object.assign({ id: 'pr-' + sid + '-' + k, cat, name, art, price: deal || base, t: t - k * DAY / 3, demo: true }, deal ? { was: base, until: IM.addDays(IM.today(), 3 + k), dealT: t - k * 36e5 } : {});
      });
      s.orders = s.orders || 0;
    });
  };

  /* ---------- tessera prodotto ---------- */
  CT.tile = (s, p, withShop) => {
    const pct = CT.pct(p), hot = pct >= HOT;
    return `<button class="pr-tile ${pct ? 'deal' : ''} ${hot ? 'hot' : ''}" data-a="prOpen" data-sid="${s.id}" data-id="${p.id}">
      <span class="pr-img">${CT.art(p)}${pct ? `<i class="pr-badge">-${pct}%</i>` : ''}${hot ? '<i class="pr-bomb">💥 Prezzo bomba</i>' : ''}</span>
      <span class="pr-txt">${p.brand ? `<small class="pr-brand">${esc(p.brand)}</small>` : ''}<b>${esc(p.name)}</b><span class="pr-price">${pct ? `<s>${eur(p.was)}</s>` : ''}<em>${eur(p.price)}</em></span>${withShop ? `<small>${esc(s.name)} · ${esc(s.city)}</small>` : ''}</span></button>`;
  };
  const grid = (items) => `<div class="pr-grid">${items.join('')}</div>`;

  /* ---------- nella scheda del negozio ---------- */
  CT.shopBlock = (s) => {
    const list = prods(s); if (!list.length) return '';
    const deals = list.filter(CT.isDeal).sort((a, b) => CT.pct(b) - CT.pct(a));
    const cats = CT.CATS.filter((c) => list.some((p) => p.cat === c));
    const sel = S.ui.prCat && cats.includes(S.ui.prCat) ? S.ui.prCat : '';
    let html = h().sec('🛒 Catalogo', `<small class="muted">${list.length} prodotti</small>`);
    html += `<div class="note orange pr-code">${IM.ico('sparkle')} <span>Ordini da InkyRoad: scrivi il codice <b>${CODE}</b>${s.promo ? ' · ' + esc(s.promo) : ''}</span></div>`;
    if (deals.length) html += `<h4 class="pr-h">🔥 In offerta</h4>` + grid(deals.map((p) => CT.tile(s, p)));
    if (cats.length > 1) html += `<div class="tags pr-cats">${[''].concat(cats).map((c) => `<button class="tag ${sel === c ? 'on' : ''}" data-a="prCat" data-c="${esc(c)}">${c ? esc(c) : 'Tutto'}</button>`).join('')}</div>`;
    html += grid(list.filter((p) => !sel || p.cat === sel).map((p) => CT.tile(s, p)));
    return html;
  };
  IM.A.prCat = (el) => { S.ui.prCat = el.dataset.c; IM.sfx('click'); IM.refresh(); };

  /* ---------- scheda del prodotto ---------- */
  const tel = (p) => { let t = String(p || '').replace(/[^\d+]/g, '').replace(/^\+/, ''); if (t.startsWith('00')) t = t.slice(2); if (t && !t.startsWith('39')) t = '39' + t; return t; };
  const orderText = (s, p) => `Ciao ${s.name}! Vi ho trovato su InkyRoad. Vorrei ordinare: ${p.name} a ${eur(p.price)}${CT.isDeal(p) ? ' (offerta -' + CT.pct(p) + '%)' : ''}. Codice ${CODE}.`;
  IM.A.prOpen = (el) => {
    const s = IM.pro.get(el.dataset.sid), p = prods(s).find((x) => x.id === el.dataset.id); if (!s || !p) return;
    const pct = CT.pct(p), mine = s.ownerId && s.ownerId === IM.userId();
    const msg = encodeURIComponent(orderText(s, p));
    const btns = [];
    if (s.phone) btns.push(`<a class="btn primary" href="https://wa.me/${tel(s.phone)}?text=${msg}" target="_blank" rel="noopener" data-a="prOrder" data-sid="${s.id}">${IM.ico('chat')} Ordina su WhatsApp</a>`);
    if (IM.social.mail(s)) btns.push(`<a class="btn ${s.phone ? '' : 'primary'}" href="mailto:${esc(IM.social.mail(s))}?subject=${encodeURIComponent('Ordine da InkyRoad · ' + CODE)}&body=${msg}" data-a="prOrder" data-sid="${s.id}">${IM.ico('mail')} Ordina per email</a>`);
    IM.sfx('pop');
    IM.modal(`<div class="pr-big ${pct >= HOT ? 'hot' : ''}">${CT.art(p)}${pct ? `<i class="pr-badge big">-${pct}%</i>` : ''}</div>
      ${p.brand ? `<p class="pr-brand big">${esc(p.brand)}</p>` : ''}<h3>${esc(p.name)}</h3>
      <p class="pr-price big">${pct ? `<s>${eur(p.was)}</s>` : ''}<em>${eur(p.price)}</em>${pct >= HOT ? ' <i class="pr-bomb inline">💥 Prezzo bomba</i>' : ''}</p>
      ${pct && p.until ? `<p class="small muted">Offerta valida fino a ${esc(IM.cal.long(p.until))}</p>` : ''}
      ${p.note ? `<p>${esc(p.note)}</p>` : ''}
      <button class="card row-card shop-row" data-a="shop" data-id="${s.id}"><span class="shop-ico">${IM.pro.logo(s)}</span><span><b>${esc(s.name)}</b><small>${IM.ico('pin', 'tiny')} ${esc(s.city)}${IM.dist(s) != null ? ' · ' + IM.fmtKm(IM.dist(s)) : ''}${s.ships ? ' · spedisce in Italia' : ''}</small></span>${IM.ico('chevron')}</button>
      <div class="note orange">${IM.ico('sparkle')} <span>Il messaggio è già scritto, con il codice <b>${CODE}</b>: così il negozio sa che arrivi da InkyRoad.</span></div>
      ${mine ? '<p class="small muted center">È un tuo prodotto: così lo vedono i tatuatori.</p>' : `<div class="row-btns">${btns.join('') || '<span class="muted small">Il negozio non ha ancora messo un contatto.</span>'}</div>`}`, { cls: 'narrow' });
  };
  // conta i contatti che il negozio riceve da InkyRoad (nella demo: sul telefono di chi prova)
  IM.A.prOrder = (el, ev) => { const s = IM.pro.get(el.dataset.sid); if (s) { s.orders = (s.orders || 0) + 1; if (IM.cloud && IM.cloud.on) IM.cloud.shopOrder(s.id); else IM.save(); } IM.sfx('coin'); };

  /* ---------- tutte le offerte (per i tatuatori) ---------- */
  CT.chip = () => {
    if (!canSee()) return '';
    const all = CT.deals(); if (!all.length) return '';
    const hot = all.filter((x) => x.pct >= HOT).length;
    return `<button class="chip spec dl-chip ${hot ? 'hot' : ''}" data-a="deals">🔥 Offerte fornitori <i>${all.length}</i></button>`;
  };
  IM.V.deals = {
    render() {
      if (!canSee()) return { title: 'Offerte', icon: 'box', html: h().empty('Le offerte dei fornitori sono riservate a tatuatori e studi.', 'box') };
      const all = CT.deals(), cat = S.ui.dlCat || '';
      const cats = CT.CATS.filter((c) => all.some((x) => x.p.cat === c));
      let html = `<div class="wk-hero dl-hero"><span class="pl-ico big">🔥</span><p><b>Offerte dei fornitori</b>: prezzi scontati dei negozi di materiale verificati da InkyRoad. Dal -${HOT}% in su è un <b>prezzo bomba</b>. Ordina con il codice <b>${CODE}</b>.</p></div>`;
      if (!all.length) return { title: 'Offerte fornitori', icon: 'box', html: html + h().empty('Nessuna offerta in questo momento: torna presto!', 'box') };
      if (cats.length > 1) html += `<div class="tags pr-cats">${[''].concat(cats).map((c) => `<button class="tag ${cat === c ? 'on' : ''}" data-a="dlCat" data-c="${esc(c)}">${c ? esc(c) : 'Tutto'}</button>`).join('')}</div>`;
      html += grid(all.filter((x) => !cat || x.p.cat === cat).map((x) => CT.tile(x.s, x.p, true)));
      html += `<button class="btn block" data-a="shops">${IM.ico('box')} Tutti i fornitori</button>`;
      return { title: 'Offerte fornitori', icon: 'box', html };
    }
  };
  IM.A.dlCat = (el) => { S.ui.dlCat = el.dataset.c; IM.sfx('click'); IM.refresh(); };
  IM.A.deals = () => { IM.sfx('pop'); IM.go('deals'); if (IM.isMobile()) IM.setSheet('half'); };

  /* ---------- avviso che lampeggia ai tatuatori ---------- */
  const SEEN = 'inkmap.dealsSeen';
  const readSeen = () => { try { return JSON.parse(localStorage.getItem(SEEN)) || []; } catch (e) { return []; } };
  CT.check = (force) => {
    if (!canSee() || IM.$('#splash') || IM.$('#modal-root').classList.contains('open')) return;
    const wk = IM.$('#wk-alert'); if (!force && wk && wk.classList.contains('show')) { setTimeout(CT.check, 15000); return; }
    const hot = CT.deals().filter((x) => x.pct >= HOT);
    const seen = readSeen(), fresh = force ? hot : hot.filter((x) => !seen.includes(x.p.id));
    if (!fresh.length) return;
    try { localStorage.setItem(SEEN, JSON.stringify([...new Set(seen.concat(fresh.map((x) => x.p.id)))].slice(-300))); } catch (e) { /* pieno */ }
    let el = IM.$('#dl-alert');
    if (!el) { el = document.createElement('div'); el.id = 'dl-alert'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    const x = fresh[0], many = fresh.length > 1;
    el.className = 'show';
    el.innerHTML = `<button class="dl-al" data-a="${many ? 'dlAlertList' : 'dlAlertGo'}" data-sid="${x.s.id}" data-id="${x.p.id}"><span class="dl-thumb">${CT.art(x.p)}<i>-${x.pct}%</i></span>
      <span><b>💥 Prezzo bomba${many ? ` · ${fresh.length} offerte` : ''}!</b><small>${esc(x.p.name)} a <b>${eur(x.p.price)}</b> <s>${eur(x.p.was)}</s></small><em>${esc(x.s.name)} · ${esc(x.s.city)}</em></span>${IM.ico('chevron')}</button>
      <button class="icon-btn sm dl-x" data-a="dlAlertX" aria-label="Chiudi">${IM.ico('x')}</button>`;
    IM.sfx('coin');
    clearTimeout(CT._t); CT._t = setTimeout(CT.hideAlert, 14000);
  };
  CT.hideAlert = () => { const el = IM.$('#dl-alert'); if (el && el.classList.contains('show')) { el.classList.add('bye'); setTimeout(() => { el.className = ''; }, 400); } };
  IM.A.dlAlertX = () => { IM.sfx('click'); CT.hideAlert(); };
  IM.A.dlAlertGo = (el) => { CT.hideAlert(); IM.A.prOpen(el); };
  IM.A.dlAlertList = () => { CT.hideAlert(); IM.A.deals(); };
  CT.init = () => {
    let n = 0;
    const wait = setInterval(() => { n++; if (!IM.$('#splash') || n > 240) { clearInterval(wait); setTimeout(CT.check, 9000); } }, 500);
  };

  /* ---------- area del negozio: il catalogo ---------- */
  const myShop = () => (IM.pro ? IM.pro.mine() : null);
  const canEdit = (s) => !!s && (IM.role() === 'admin' || (s.ownerId && s.ownerId === IM.userId()));
  CT.dashBlock = (s) => {
    if (!s) return '';
    const list = prods(s).slice().sort((a, b) => (CT.isDeal(b) - CT.isDeal(a)) || (b.t - a.t));
    const deals = list.filter(CT.isDeal).length;
    let html = h().sec('🛒 Il tuo catalogo', `<small class="muted">${list.length}/${MAX}</small>`);
    html += `<div class="kpis"><div><b>${list.length}</b><small>prodotti</small></div><div class="${deals ? 'gold' : ''}"><b>${deals}</b><small>in offerta</small></div><div><b>${s.orders || 0}</b><small>contatti da InkyRoad</small></div></div>`;
    html += `<button class="btn primary big block" data-a="prNew" data-sid="${s.id}">${IM.ico('plus')} Aggiungi un prodotto</button>`;
    html += `<p class="tiny muted">Scegli il prodotto già pronto, scatta la foto e metti il prezzo: è fatto. Metti un prezzo scontato e, dal -${HOT}% in su, l'offerta <b>lampeggia</b> a tutti i tatuatori.</p>`;
    html += list.length ? `<div class="pr-rows">${list.map((p) => {
      const pct = CT.pct(p);
      return `<div class="pr-row ${pct ? 'deal' : ''}"><span class="pr-th">${CT.art(p)}</span><span class="pr-rt"><b>${esc(p.name)}</b><small>${pct ? `<s>${eur(p.was)}</s> ` : ''}<b>${eur(p.price)}</b>${pct ? ` · <i class="pr-badge sm">-${pct}%</i>` : ''} · ${esc(p.cat)}</small></span>
        <button class="btn sm ${pct ? '' : 'primary'}" data-a="prSale" data-sid="${s.id}" data-id="${p.id}">${pct ? 'Offerta' : '🔥 Sconto'}</button>
        <button class="icon-btn sm" data-a="prEdit" data-sid="${s.id}" data-id="${p.id}" aria-label="Modifica">${IM.ico('edit')}</button>
        <button class="icon-btn sm" data-a="prDel" data-sid="${s.id}" data-id="${p.id}" aria-label="Elimina">${IM.ico('trash')}</button></div>`;
    }).join('')}</div>` : h().empty('Il catalogo è vuoto: aggiungi il primo prodotto, ci vogliono 10 secondi.', 'box');
    return html;
  };

  // passo 1: scegli il prodotto già pronto
  IM.A.prNew = (el) => {
    const s = IM.pro.get(el.dataset.sid); if (!canEdit(s)) return;
    if (prods(s).length >= MAX) { IM.sfx('error'); IM.toast(`Puoi avere al massimo ${MAX} prodotti.`, 'info'); return; }
    const cat = el.dataset.c && PRESETS[el.dataset.c] ? el.dataset.c : (S.ui.prNewCat && PRESETS[S.ui.prNewCat] ? S.ui.prNewCat : (s.cats || []).find((c) => PRESETS[c]) || CT.CATS[0]);
    S.ui.prNewCat = cat;
    IM.sfx('pop');
    IM.modal(`<h3>🛒 Che prodotto aggiungi?</h3><p class="muted small">Tocca un prodotto già pronto: poi metti solo foto e prezzo.</p>
      <div class="tags pr-cats">${CT.CATS.map((c) => `<button class="tag ${c === cat ? 'on' : ''}" data-a="prNew" data-sid="${s.id}" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <div class="pr-presets">${PRESETS[cat].map(([name, art], i) => `<button class="pr-pre" data-a="prForm" data-sid="${s.id}" data-c="${esc(cat)}" data-i="${i}"><span>${CT.art({ id: name, art })}</span><b>${esc(name)}</b></button>`).join('')}
        <button class="pr-pre other" data-a="prForm" data-sid="${s.id}" data-c="${esc(cat)}" data-i="-1"><span>${IM.ico('plus', 'big')}</span><b>Altro prodotto</b></button></div>`, { cls: 'narrow' });
  };
  const formHTML = (s, p, cat, preset) => {
    const name = p ? p.name : preset ? preset[0] : '';
    const art = p ? p.art : preset ? preset[1] : artOfName(cat, '');
    const sug = preset ? preset[2] : null;
    return `<h3>${p ? 'Modifica il prodotto' : '🛒 Nuovo prodotto'}</h3>
      <form data-form="prSave" class="form"><input type="hidden" name="sid" value="${s.id}"><input type="hidden" name="id" value="${p ? p.id : ''}"><input type="hidden" name="cat" value="${esc(cat)}"><input type="hidden" name="art" value="${esc(art)}">
        <label class="drop pr-drop"><input type="file" name="img" accept="image/*" capture="environment" data-ch="prPrev"><span id="pr-prev">${p && p.img ? `<img src="${esc(p.img)}" alt="">` : `<span class="pr-ph">${CT.art({ id: name, art })}</span><small>${IM.ico('camera', 'tiny')} Scatta o scegli la foto (facoltativa: senza foto usiamo il disegno)</small>`}</span></label>
        <label class="fld"><span>Nome</span><input name="name" required maxlength="60" value="${esc(name)}" placeholder="Es. Cartucce RL 0,35 · scatola da 20"></label>
        <label class="fld"><span>Marca (facoltativa)</span><input name="brand" maxlength="30" value="${p ? esc(p.brand || '') : ''}" placeholder="La marca del prodotto" autocapitalize="words"></label>
        <div class="two"><label class="fld"><span>Prezzo in €</span><input name="price" required inputmode="decimal" maxlength="8" value="${p ? String(p.price).replace('.', ',') : ''}" placeholder="${sug ? 'Es. ' + sug : 'Es. 20'}"></label>
          <label class="fld"><span>Prezzo di prima (se è in offerta)</span><input name="was" inputmode="decimal" maxlength="8" value="${p && p.was ? String(p.was).replace('.', ',') : ''}" placeholder="Vuoto = niente sconto"></label></div>
        <label class="fld"><span>Note (facoltative)</span><input name="note" maxlength="90" value="${p ? esc(p.note || '') : ''}" placeholder="Es. marca, misure, disponibile in 5 colori"></label>
        <div class="row-btns">${p ? '<button type="button" class="btn" data-a="closeModal">Annulla</button>' : `<button class="btn" type="submit" name="again" value="1">${IM.ico('plus')} Salva e aggiungi un altro</button>`}<button class="btn primary" type="submit">${IM.ico('check')} Salva</button></div>
      </form>`;
  };
  IM.A.prForm = (el) => {
    const s = IM.pro.get(el.dataset.sid); if (!canEdit(s)) return;
    const cat = el.dataset.c, i = +el.dataset.i, preset = i >= 0 ? (PRESETS[cat] || [])[i] : null;
    IM.sfx('pop'); IM.modal(formHTML(s, null, cat, preset), { cls: 'narrow' });
    setTimeout(() => { const f = IM.$('#modal-root input[name=price]'); if (f) f.focus(); }, 80);
  };
  IM.A.prEdit = (el) => {
    const s = IM.pro.get(el.dataset.sid); if (!canEdit(s)) return;
    const p = prods(s).find((x) => x.id === el.dataset.id); if (!p) return;
    IM.modal(formHTML(s, p, p.cat, null), { cls: 'narrow' });
  };
  IM.IN.prPrev = async (el) => {
    const file = el.files && el.files[0]; if (!file) return;
    try { const img = await IM.readImage(file, 640); el.dataset.img = img; IM.$('#pr-prev').innerHTML = `<img src="${img}" alt="">`; } catch (e) { IM.toast('Questa foto non si legge: provane un\'altra.', 'info'); }
  };
  const num = (v) => { const n = parseFloat(String(v || '').replace(/[^\d,.]/g, '').replace(',', '.')); return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null; };
  IM.F.prSave = async (f, ev, form) => {
    const s = IM.pro.get(f.sid.value); if (!canEdit(s)) return;
    const bad = (m) => { IM.sfx('error'); IM.toast(m, 'info'); };
    const price = num(f.price.value), was = num(f.was.value);
    if (!f.name.value.trim()) return bad('Scrivi il nome del prodotto.');
    if (!price) return bad('Metti il prezzo.');
    if (was && was <= price) return bad('Il prezzo di prima deve essere più alto del prezzo scontato.');
    const again = ev && ev.submitter && ev.submitter.name === 'again';
    let img = f.img.dataset.img || null;
    if (!img && f.img.files && f.img.files[0]) { try { img = await IM.readImage(f.img.files[0], 640); } catch (e) { img = null; } }
    s.products = prods(s);
    let p = f.id.value ? s.products.find((x) => x.id === f.id.value) : null;
    const isNew = !p;
    if (!p) { p = { id: IM.uid('pr'), t: Date.now() }; s.products.unshift(p); }
    const wasDeal = CT.isDeal(p);
    Object.assign(p, { cat: f.cat.value, art: f.art.value, name: f.name.value.trim().slice(0, 60), price, note: f.note.value.trim().slice(0, 90), brand: f.brand.value.trim().slice(0, 30) });
    if (was) { p.was = was; if (!wasDeal) { p.dealT = Date.now(); p.until = p.until || IM.addDays(IM.today(), 7); } } else { delete p.was; delete p.until; }
    if (img) p.img = img;
    delete p.demo;
    IM.save(); IM.sfx(CT.isHot(p) ? 'level' : 'coin');
    IM.toast(CT.isHot(p) ? `💥 Prezzo bomba! <b>-${CT.pct(p)}%</b>: lampeggia a tutti i tatuatori.` : isNew ? 'Prodotto aggiunto al catalogo.' : 'Prodotto salvato.', 'box', CT.isHot(p) ? 'gold' : '');
    if (again) { IM.A.prNew({ dataset: { sid: s.id, c: p.cat } }); IM.refresh(); return; }
    IM.closeModal(); IM.refresh(); IM.applyFilters();
  };
  // sconto veloce: -10 / -20 / -30 / -50 % per una settimana
  IM.A.prSale = (el) => {
    const s = IM.pro.get(el.dataset.sid); if (!canEdit(s)) return;
    const p = prods(s).find((x) => x.id === el.dataset.id); if (!p) return;
    const base = CT.isDeal(p) ? p.was : p.price;
    IM.sfx('pop');
    IM.modal(`<h3>🔥 Metti in offerta</h3><p><b>${esc(p.name)}</b> · prezzo pieno ${eur(base)}</p>
      <div class="pr-sales">${[10, 20, 30, 50].map((n) => `<button class="pr-sale ${n >= HOT ? 'hot' : ''}" data-a="prSaleGo" data-sid="${s.id}" data-id="${p.id}" data-n="${n}"><b>-${n}%</b><small>${eur(Math.round(base * (100 - n)) / 100)}</small>${n >= HOT ? '<i>💥 lampeggia</i>' : ''}</button>`).join('')}</div>
      <p class="tiny muted">L'offerta dura 7 giorni. Dal -${HOT}% in su è un prezzo bomba: compare lampeggiando a tutti i tatuatori di InkyRoad.</p>
      <div class="row-btns">${CT.isDeal(p) ? `<button class="btn" data-a="prSaleGo" data-sid="${s.id}" data-id="${p.id}" data-n="0">Togli l'offerta</button>` : ''}<button class="btn" data-a="prEdit" data-sid="${s.id}" data-id="${p.id}">Prezzo a mano</button></div>`, { cls: 'narrow' });
  };
  IM.A.prSaleGo = (el) => {
    const s = IM.pro.get(el.dataset.sid); if (!canEdit(s)) return;
    const p = prods(s).find((x) => x.id === el.dataset.id); if (!p) return;
    const n = +el.dataset.n, base = CT.isDeal(p) ? p.was : p.price;
    if (!n) { p.price = base; delete p.was; delete p.until; IM.toast('Offerta tolta: torna al prezzo pieno.', 'check'); }
    else { p.was = base; p.price = Math.round(base * (100 - n)) / 100; p.until = IM.addDays(IM.today(), 6); p.dealT = Date.now(); IM.toast(n >= HOT ? `💥 Prezzo bomba -${n}%: lampeggia a tutti i tatuatori!` : `Offerta -${n}% attiva per 7 giorni.`, 'box', n >= HOT ? 'gold' : ''); if (n >= HOT && IM.confetti) IM.confetti({ n: 60 }); }
    IM.save(); IM.closeModal(); IM.sfx(n >= HOT ? 'level' : 'click'); IM.refresh(); IM.applyFilters();
  };
  IM.A.prDel = (el) => {
    const s = IM.pro.get(el.dataset.sid); if (!canEdit(s)) return;
    if (!confirm('Togliere questo prodotto dal catalogo?')) return;
    s.products = prods(s).filter((p) => p.id !== el.dataset.id);
    IM.save(); IM.sfx('click'); IM.toast('Prodotto tolto.', 'trash'); IM.refresh(); IM.applyFilters();
  };
})(window.IM);
