/* =====================================================================
   InkyRoad · Idee
   - Sketch da tatuare: disegni che i tatuatori vorrebbero tatuare, con nota e prezzo.
     Sono «lavori» con sketch: true (online stanno nella stessa raccolta dei lavori,
     quindi valgono le stesse regole del database). Non finiscono tra i lavori fatti.
   - Bacheca delle idee: il cliente salva foto e sketch in cartelle (privato, in S.game).
   - Stili seguiti, artisti seguiti, «Per te» e «Novità dalla tua ciurma».
   ===================================================================== */
(function (IM) {
  'use strict';
  const S = IM.S, D = () => S.data, h = () => IM.h;
  const DAY = 864e5;
  const ID = IM.idee = {};
  const esc = (s) => IM.esc(s == null ? '' : String(s));

  /* ---------- dati del giocatore (privati, salvati con il resto del profilo) ---------- */
  const G = () => {
    const g = S.game;
    if (!Array.isArray(g.boards)) g.boards = [];
    if (!Array.isArray(g.styles)) g.styles = [];
    if (!Array.isArray(g.follow)) g.follow = [];
    if (typeof g.feedSeen !== 'number') g.feedSeen = 0;
    return g;
  };
  ID.isSketch = (w) => !!(w && w.sketch);

  // un lavoro (o sketch) è visibile se il suo studio è sulla mappa, oppure se è di un guest
  const visibleSet = () => new Set(IM.visibleStudios().map((s) => s.id));
  const isVisible = (w, ok) => (w.studioId ? ok.has(w.studioId) : !!IM.artist(w.artistId));
  ID.sketchesOf = (sid) => D().works.filter((w) => w.sketch && w.studioId === sid).sort((a, b) => (a.taken ? 1 : 0) - (b.taken ? 1 : 0) || b.t - a.t);
  ID.sketchesOfArtist = (aid) => D().works.filter((w) => w.sketch && w.artistId === aid).sort((a, b) => (a.taken ? 1 : 0) - (b.taken ? 1 : 0) || b.t - a.t);

  /* ---------- tessera di uno sketch ---------- */
  ID.tile = (w) => `<button class="tile sk-tile ${w.taken ? 'taken' : ''}" data-a="work" data-id="${w.id}" style="--bg:${w.img ? '#f3ead6' : '#f5ecd6'}">${IM.art.tattoo(w)}<i class="sk-badge">${w.taken ? 'Prenotato' : 'Sketch'}</i>${w.price ? `<i class="sk-price">${esc(w.price)} €</i>` : ''}</button>`;
  // nella scheda del lavoro: cosa aggiungere se è uno sketch
  ID.lbExtra = (w) => {
    if (!w.sketch) return '';
    return `<div class="sk-info"><b>✏️ Sketch da tatuare</b>${w.note ? `<p>${esc(w.note)}</p>` : ''}<small>${w.price ? `Prezzo indicativo: <b>${esc(w.price)} €</b> · ` : ''}Disegno originale: lo tatua solo questo artista.</small></div>
      ${w.taken ? `<div class="note grey">${IM.ico('check')} <span>Questo sketch è già stato prenotato.</span></div>` : `<button class="btn primary block big" data-a="skWant" data-id="${w.id}">${IM.ico('send')} Lo voglio tatuare!</button>`}`;
  };
  IM.A.skWant = (el) => {
    const w = IM.work(el.dataset.id); if (!w) return;
    const a = IM.artist(w.artistId);
    if (!w.studioId) { IM.closeModal(); if (a) IM.openArtist(a.id); IM.toast('Questo sketch è di un guest: prenota una sua tappa e chiedi lo sketch.', 'route'); return; }
    IM.closeModal();
    IM.A.requestStudio({ dataset: { id: w.studioId } });
    const f = IM.$('#modal-root form[data-form="clientReq"]'); if (!f) return;
    f.idea.value = `Vorrei tatuare il tuo sketch ${w.tag}${a ? ' di ' + a.name : ''}${w.note ? ' («' + w.note + '»)' : ''}.`;
    if (a && f.artist) f.artist.value = a.id;
    if (f.style && [...f.style.options].some((o) => o.value === w.tag)) f.style.value = w.tag;
  };

  /* ---------- Bottega: pubblicare e gestire gli sketch ---------- */
  ID.pubForm = (sid, arts) => {
    const mine = D().works.filter((w) => w.sketch && (sid ? w.studioId === sid : arts.some((a) => a.id === w.artistId))).sort((a, b) => b.t - a.t);
    return `<form data-form="pubSketch" class="form card pad sk-form"><b>✏️ Pubblica uno sketch da tatuare</b>
        <small class="muted">Un disegno tuo che vorresti tatuare. Lo vedono i clienti che seguono quello stile, nella fila «Per te».</small>
        <input type="hidden" name="sid" value="${sid || ''}">
        <label class="drop"><input type="file" name="img" accept="image/*" data-ch="previewSk"><span id="sk-prev">${IM.ico('upload', 'big')}<small>Scegli la foto dello sketch</small></span></label>
        <div class="two"><label class="fld"><span>Artista</span><select name="artist">${arts.map((a) => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select></label>
        <label class="fld"><span>Stile</span><select name="tag">${IM.dataDefs.STYLE_TAGS.map((t) => `<option>${t}</option>`).join('')}</select></label></div>
        <label class="fld"><span>Due righe sullo sketch (facoltative)</span><input name="note" maxlength="120" placeholder="Es. avambraccio, circa 12 cm, si può adattare"></label>
        <label class="fld"><span>Prezzo indicativo in € (facoltativo)</span><input name="price" inputmode="numeric" maxlength="5" placeholder="Es. 150"></label>
        <div class="row-btns"><button class="btn primary" type="submit">${IM.ico('upload')} Pubblica lo sketch</button>${IM.cloud && IM.cloud.on ? '' : `<button class="btn" type="button" data-a="pubSkDemo" data-sid="${sid || ''}">${IM.ico('sparkle')} Sketch di prova</button>`}</div>
      </form>
      ${mine.length ? `<div class="card pad"><b>I tuoi sketch</b><div class="sk-mine">${mine.map((w) => `<div class="sk-row">${ID.tile(w)}<span><b>${esc(w.tag)}</b><small>${esc(w.note || '')}${w.price ? ' · ' + esc(w.price) + ' €' : ''}</small></span>
        <span class="sk-acts"><button class="btn sm ${w.taken ? '' : 'primary'}" data-a="skTaken" data-id="${w.id}">${w.taken ? 'Rimetti libero' : 'Prenotato'}</button><button class="btn sm ghost" data-a="skDel" data-id="${w.id}" aria-label="Elimina lo sketch">${IM.ico('trash')}</button></span></div>`).join('')}</div></div>` : ''}`;
  };
  IM.IN.previewSk = async (el) => { const src = await IM.readImage(el.files[0], 300).catch(() => null); if (src) IM.$('#sk-prev').innerHTML = `<img src="${src}" alt="Anteprima dello sketch">`; };
  const addSketch = (f, sid, img) => {
    const tag = f.tag.value, style = IM.dataDefs.TAG_RENDER[tag] || 'traditional';
    const price = String(f.price.value || '').replace(/[^\d]/g, '').slice(0, 5);
    const w = { id: IM.uid('w'), artistId: f.artist.value, studioId: sid || (IM.artist(f.artist.value) || {}).studioId || null, tag, style, motif: IM.pick(Math.random, IM.dataDefs.MOTIFS[style]), seed: Math.floor(Math.random() * 99999),
      likes: 0, t: Date.now(), img: img || null, status: IM.res.newStatus(), sketch: true, note: String(f.note.value || '').trim().slice(0, 120), price: price || null, taken: false };
    D().works.unshift(w); IM.save();
    return w;
  };
  IM.F.pubSketch = async (f) => {
    const file = f.img.files[0];
    if (!file) { IM.toast('Scegli la foto dello sketch.', 'info'); return; }
    let img = null; try { img = await IM.readImage(file, 720); } catch (e) { img = null; }
    if (!img) { IM.toast('Non riesco a leggere questa immagine.', 'info'); return; }
    addSketch(f, f.sid.value, img);
    IM.sfx('pop'); IM.toast('Sketch pubblicato! Lo vedono i clienti che seguono questo stile.', 'sparkle'); IM.refresh();
  };
  IM.A.pubSkDemo = (el) => {
    const f = el.closest('form').elements;
    addSketch(f, el.dataset.sid, null);
    IM.sfx('pop'); IM.toast('Sketch di prova pubblicato!', 'sparkle'); IM.refresh();
  };
  const mySketch = (id) => { const w = IM.work(id); return w && w.sketch ? w : null; };
  IM.A.skTaken = (el) => {
    const w = mySketch(el.dataset.id); if (!w) return;
    w.taken = !w.taken; IM.save(); IM.sfx('click');
    IM.toast(w.taken ? 'Segnato come prenotato: i clienti lo vedono, ma non possono più chiederlo.' : 'Lo sketch è di nuovo libero.', 'check'); IM.refresh();
  };
  IM.A.skDel = (el) => {
    const w = mySketch(el.dataset.id); if (!w) return;
    if (!confirm('Eliminare questo sketch?')) return;
    D().works = D().works.filter((x) => x.id !== w.id);
    IM.save(); IM.sfx('click'); IM.toast('Sketch eliminato.', 'trash'); IM.refresh();
  };

  /* ---------- gusti del cliente ---------- */
  // quanto piace ogni stile: stili seguiti (forte), poi foto salvate, bacheche, studi salvati, artisti seguiti
  ID.taste = () => {
    const g = G(), t = new Map(), add = (tag, n) => { if (tag) t.set(tag, (t.get(tag) || 0) + n); };
    g.styles.forEach((s) => add(s, 6));
    g.likes.forEach((id) => { const w = IM.work(id); if (w) add(w.tag, 2); });
    g.boards.forEach((b) => b.items.forEach((id) => { const w = IM.work(id); if (w) add(w.tag, 2); }));
    g.saved.forEach((sid) => { const s = IM.studio(sid); if (s) IM.studioTags(s).slice(0, 3).forEach((x) => add(x, 1)); });
    g.follow.forEach((aid) => { const a = IM.artist(aid); if (a) (a.tags || []).slice(0, 3).forEach((x) => add(x, 2)); });
    return t;
  };
  ID.hasTaste = () => { const g = G(); return g.styles.length + g.likes.length + g.follow.length + g.boards.reduce((n, b) => n + b.items.length, 0) > 0; };
  const distOf = (w) => { const s = w.studioId ? IM.studio(w.studioId) : null; return s && S.loc ? IM.dist(s) : null; };
  // «Per te»: foto e sketch scelti per i gusti, i preferiti, la novità e la vicinanza
  ID.forYouList = (n = 16) => {
    const g = G(), taste = ID.taste(), ok = visibleSet(), now = Date.now();
    const liked = new Set(g.likes), follow = new Set(g.follow), saved = new Set(g.saved);
    const scored = [];
    for (const w of D().works) {
      if (!isVisible(w, ok) || liked.has(w.id) || w.taken) continue;
      let sc = (taste.get(w.tag) || 0) * 2;
      if (follow.has(w.artistId)) sc += 8;
      if (w.studioId && saved.has(w.studioId)) sc += 5;
      if (w.sketch) sc += 3;
      const age = (now - (w.t || 0)) / DAY; sc += Math.max(0, 6 - age / 5);
      const d = distOf(w); if (d != null) sc += d < 30 ? 4 : d < 80 ? 2 : 0;
      sc += (IM.hash(w.id + (new Date().getDate())) % 100) / 100; // un po' di varietà ogni giorno
      if (sc > 2) scored.push([sc, w]);
    }
    scored.sort((a, b) => b[0] - a[0]);
    // non più di 3 di fila dello stesso artista
    const out = [], per = new Map();
    for (const [, w] of scored) { const k = per.get(w.artistId) || 0; if (k >= 3) continue; per.set(w.artistId, k + 1); out.push(w); if (out.length >= n) break; }
    return out;
  };
  const tileOf = (w) => (w.sketch ? ID.tile(w) : h().workTile(w));
  ID.forYou = () => {
    const g = G();
    if (!ID.hasTaste()) {
      const top = IM.allTags().slice(0, 10).map(([t]) => t);
      return `<div class="fy-card card pad"><b class="pirate">✨ Per te</b><small>Scegli gli stili che ami: ti mostro tatuaggi e sketch da tatuare fatti apposta per te.</small>
        <div class="tags fy-styles">${top.map((t) => `<button class="tag" data-a="styleToggle" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>`;
    }
    const list = ID.forYouList();
    if (!list.length) return '';
    return `<div class="fy">${h().sec('✨ Per te', `<button class="link small" data-a="styles">${g.styles.length ? 'I tuoi stili (' + g.styles.length + ')' : 'Scegli gli stili'}</button>`)}
      <div class="hscroll fy-scroll">${list.map(tileOf).join('')}</div></div>`;
  };
  IM.A.styleToggle = (el, ev) => {
    const g = G(), t = el.dataset.t, i = g.styles.indexOf(t);
    if (i >= 0) g.styles.splice(i, 1); else { g.styles.push(t); IM.sfx('pop'); if (g.styles.length === 1) IM.earn(2, ev); }
    el.classList.toggle('on', i < 0);
    IM.save();
    if (!el.closest('.modal')) IM.refresh();
  };
  IM.A.styles = () => {
    const g = G(), all = IM.allTags().slice(0, 24).map(([t]) => t);
    g.styles.forEach((t) => { if (!all.includes(t)) all.unshift(t); });
    IM.modal(`<h3>Gli stili che segui</h3><p class="muted">Gli sketch e i tatuaggi di questi stili compaiono in «Per te» e tra le novità del Diario.</p>
      <div class="tags fy-styles">${all.map((t) => `<button class="tag ${g.styles.includes(t) ? 'on' : ''}" data-a="styleToggle" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <button class="btn primary block" data-a="stylesDone">${IM.ico('check')} Fatto</button>`, { cls: 'narrow' });
  };
  IM.A.stylesDone = () => { IM.closeModal(); IM.refresh(); };

  /* ---------- seguire un artista ---------- */
  ID.followBtn = (a) => {
    const on = G().follow.includes(a.id);
    return `<button class="btn ${on ? '' : 'primary'} block follow-btn" data-a="followArtist" data-id="${a.id}">${IM.ico(on ? 'check' : 'plus')} ${on ? 'Lo segui' : 'Segui ' + esc(a.name.split(' ')[0])}</button>`;
  };
  IM.A.followArtist = (el, ev) => {
    if (!IM.requireAccount('Per seguire un tatuatore serve un account (gratis).')) return;
    const g = G(), id = el.dataset.id, a = IM.artist(id), i = g.follow.indexOf(id);
    if (i >= 0) { g.follow.splice(i, 1); IM.sfx('click'); IM.toast('Non lo segui più.', 'info'); }
    else { g.follow.push(id); IM.sfx('pop'); IM.earn(2, ev); IM.toast(`Ora segui <b>${esc(a ? a.name : '')}</b>: le sue novità arrivano nel Diario.`, 'bell'); }
    IM.save(); IM.refresh();
  };

  /* ---------- novità dalla tua ciurma (Diario) ---------- */
  ID.feed = (days = 30) => {
    const g = G(), ok = visibleSet(), since = Date.now() - days * DAY;
    const follow = new Set(g.follow), saved = new Set(g.saved), styles = new Set(g.styles);
    const items = [];
    for (const w of D().works) {
      if (!w.t || w.t < since || !isVisible(w, ok)) continue;
      const why = follow.has(w.artistId) ? 'artist' : (w.studioId && saved.has(w.studioId)) ? 'studio' : (w.sketch && styles.has(w.tag)) ? 'style' : null;
      if (why) items.push({ k: 'w', t: w.t, w, why });
    }
    for (const p of D().posts) if (p.t >= since && saved.has(p.studioId) && ok.has(p.studioId)) items.push({ k: 'p', t: p.t, p });
    if (IM.pl) items.push(...IM.pl.feedItems(since, saved));
    return items.sort((a, b) => b.t - a.t);
  };
  ID.newCount = () => { if (IM.role() === 'visitor') return 0; const seen = G().feedSeen; return ID.feed(14).filter((x) => x.t > seen).length; };
  ID.feedBlock = () => {
    const g = G();
    if (IM.role() === 'visitor') return '';
    const items = ID.feed().slice(0, 12), seen = g.feedSeen;
    setTimeout(() => { if (g.feedSeen < Date.now() - 1000) { g.feedSeen = Date.now(); IM.save(); IM.renderNav(); } }, 1500);
    let html = h().sec('Novità dalla tua ciurma', `<button class="link small" data-a="styles">Stili seguiti</button>`);
    if (!items.length) return html + h().empty('Segui un tatuatore, salva uno studio o scegli degli stili: qui trovi le loro foto nuove e gli sketch da tatuare.', 'bell', `<button class="btn" data-a="styles">${IM.ico('plus')} Scegli gli stili</button>`);
    html += `<div class="feed">${items.map((x) => {
      const fresh = x.t > seen ? '<i class="feed-new">nuovo</i>' : '';
      if (x.k === 'o') return IM.pl.feedRow(x, fresh);
      if (x.k === 'p') { const s = IM.studio(x.p.studioId); return `<button class="card row-card feed-it" data-a="studio" data-id="${s.id}"><span class="post-av">${IM.art.cover(s)}</span><span><b>${esc(s.name)}</b><small>${esc(x.p.text).slice(0, 110)}</small><small class="muted">${IM.timeAgo(x.t)}</small></span>${fresh}</button>`; }
      const w = x.w, a = IM.artist(w.artistId), s = w.studioId ? IM.studio(w.studioId) : null;
      const what = w.sketch ? `nuovo sketch ${esc(w.tag)}${w.price ? ' · ' + esc(w.price) + ' €' : ''}` : `nuovo lavoro ${esc(w.tag)}`;
      const why = x.why === 'style' ? `perché segui ${esc(w.tag)}` : esc(s ? s.name : 'Guest');
      return `<button class="card row-card feed-it" data-a="work" data-id="${w.id}"><span class="feed-thumb ${w.sketch ? 'sk' : ''}" style="--bg:${w.img ? '#d8c7a6' : IM.art.tattooBg(w)}">${IM.art.tattoo(w)}</span><span><b>${esc(a ? a.name : 'Artista')}</b><small>${what}</small><small class="muted">${why} · ${IM.timeAgo(x.t)}</small></span>${fresh}</button>`;
    }).join('')}</div>`;
    return html;
  };

  /* ---------- bacheca delle idee ---------- */
  const board = (id) => G().boards.find((b) => b.id === id);
  IM.A.pin = (el) => {
    if (!IM.requireAccount('Per salvare le idee nella tua bacheca serve un account (gratis).')) return;
    const w = IM.work(el.dataset.id); if (!w) return;
    const g = G();
    IM.modal(`<h3>📌 Salva nella bacheca</h3><p class="muted">Raccogli le idee per il tuo prossimo tatuaggio. Le bacheche le vedi solo tu.</p>
      <div class="pin-list">${g.boards.map((b) => { const on = b.items.includes(w.id); return `<button class="card row-card pin-it ${on ? 'on' : ''}" data-a="pinTo" data-b="${b.id}" data-id="${w.id}"><span class="pin-cover">${cover(b)}</span><span><b>${esc(b.name)}</b><small>${b.items.length} idee</small></span>${IM.ico(on ? 'check' : 'plus')}</button>`; }).join('')}</div>
      <form data-form="newBoard" class="form pin-new"><input type="hidden" name="wid" value="${w.id}">
        <label class="fld"><span>Nuova bacheca</span><input name="name" maxlength="30" required placeholder="${g.boards.length ? 'Es. Idee per la gamba' : 'Es. Il mio prossimo tatuaggio'}"></label>
        <button class="btn primary" type="submit">${IM.ico('plus')} Crea e salva</button></form>`, { cls: 'narrow' });
  };
  const cover = (b) => {
    const ws = b.items.map(IM.work).filter(Boolean).slice(0, 4);
    if (!ws.length) return `<span class="pin-empty">${IM.ico('image')}</span>`;
    return ws.map((w) => `<span class="pin-c" style="--bg:${w.img ? '#d8c7a6' : IM.art.tattooBg(w)}">${IM.art.tattoo(w)}</span>`).join('');
  };
  IM.A.pinTo = (el, ev) => {
    const b = board(el.dataset.b), id = el.dataset.id; if (!b) return;
    const i = b.items.indexOf(id);
    if (i >= 0) { b.items.splice(i, 1); IM.sfx('click'); IM.toast(`Tolto da «${esc(b.name)}».`, 'info'); }
    else { b.items.unshift(id); IM.sfx('pop'); IM.earn(1, ev); IM.toast(`Salvato in «${esc(b.name)}» 📌`, 'check'); }
    b.t = Date.now(); IM.save(); IM.closeModal();
    if (IM.top().v === 'board' || IM.top().v === 'loot') IM.refresh();
  };
  IM.F.newBoard = (f) => {
    const g = G(), name = f.name.value.trim().slice(0, 30); if (!name) return;
    if (g.boards.length >= 30) { IM.toast('Hai già 30 bacheche: eliminane una per crearne un\'altra.', 'info'); return; }
    const b = { id: IM.uid('bd'), name, items: f.wid.value ? [f.wid.value] : [], t: Date.now() };
    g.boards.unshift(b); IM.save(); IM.closeModal(); IM.sfx('pop');
    IM.toast(`Bacheca «${esc(name)}» creata 📌`, 'check');
    if (IM.top().v === 'loot') IM.refresh();
  };
  ID.boardsBlock = () => {
    const g = G();
    let html = h().sec('📌 Le tue bacheche', `<small class="muted">${g.boards.length}</small>`);
    if (!g.boards.length) return html + h().empty('Apri un tatuaggio o uno sketch e premi «Bacheca»: raccogli le idee per il tuo prossimo tatuaggio.', 'image');
    return html + `<div class="boards">${g.boards.map((b) => `<button class="board-card" data-a="openBoard" data-id="${b.id}"><span class="pin-cover big">${cover(b)}</span><b>${esc(b.name)}</b><small>${b.items.length} ${b.items.length === 1 ? 'idea' : 'idee'}</small></button>`).join('')}</div>`;
  };
  IM.A.openBoard = (el) => { IM.go('board', { id: el.dataset.id }); };
  // chi può tatuare le idee di una bacheca: artisti con gli stessi stili, i più vicini prima
  const matchArtists = (b) => {
    const tags = new Map();
    b.items.map(IM.work).filter(Boolean).forEach((w) => tags.set(w.tag, (tags.get(w.tag) || 0) + 1));
    if (!tags.size) return [];
    const ok = visibleSet(), out = [];
    for (const a of D().artists) {
      if (a.kind === 'piercer' || (a.studioId && !ok.has(a.studioId)) || (!a.studioId && !a.guest)) continue;
      let sc = 0; (a.tags || []).forEach((t) => { sc += (tags.get(t) || 0) * 3; });
      IM.worksOfArtist(a.id).slice(0, 30).forEach((w) => { if (tags.has(w.tag)) sc += 0.5; });
      if (sc <= 0) continue;
      const s = a.studioId ? IM.studio(a.studioId) : null, d = s && S.loc ? IM.dist(s) : null;
      if (d != null) sc += d < 25 ? 6 : d < 60 ? 3 : d < 150 ? 1 : -2;
      out.push({ a, s, d, sc });
    }
    return out.sort((x, y) => y.sc - x.sc).slice(0, 8);
  };
  IM.V.board = {
    render({ id }) {
      const b = board(id);
      if (!b) return { title: 'Bacheca', icon: 'image', html: h().empty('Questa bacheca non c\'è più.') };
      const ws = b.items.map(IM.work).filter(Boolean);
      let html = `<div class="board-head"><h2 class="pirate">📌 ${esc(b.name)}</h2><small class="muted">${ws.length} ${ws.length === 1 ? 'idea' : 'idee'} · la vedi solo tu</small></div>`;
      html += ws.length ? `<div class="gallery">${ws.map(tileOf).join('')}</div>` : h().empty('La bacheca è vuota: apri un tatuaggio o uno sketch e premi «Bacheca».', 'image');
      const m = matchArtists(b);
      if (m.length) {
        html += h().sec('Chi può tatuare queste idee', S.loc ? '<small class="muted">i più vicini prima</small>' : '<button class="link small" data-a="locate">Usa la mia posizione</button>');
        html += `<div class="list">${m.map(({ a, s, d }) => `<button class="card row-card" data-a="artist" data-id="${a.id}">${h().av(a.seed)}<span><b>${esc(a.name)}</b><small>${s ? esc(s.name) + ' · ' + esc(s.city) : 'Guest'}${d != null ? ' · ' + IM.fmtKm(d) : ''}</small><small>${(a.tags || []).slice(0, 3).map(esc).join(' ')}</small></span>${IM.ico('chevron')}</button>`).join('')}</div>`;
      }
      html += `<div class="row-btns board-acts"><button class="btn" data-a="renBoard" data-id="${b.id}">${IM.ico('edit')} Rinomina</button><button class="btn ghost" data-a="delBoard" data-id="${b.id}">${IM.ico('trash')} Elimina</button></div>`;
      return { title: b.name, icon: 'image', html };
    }
  };
  IM.A.renBoard = (el) => {
    const b = board(el.dataset.id); if (!b) return;
    const n = prompt('Nuovo nome della bacheca', b.name); if (n == null) return;
    const name = n.trim().slice(0, 30); if (!name) return;
    b.name = name; IM.save(); IM.refresh();
  };
  IM.A.delBoard = (el) => {
    const g = G(), b = board(el.dataset.id); if (!b) return;
    if (!confirm(`Eliminare la bacheca «${b.name}»? Le foto restano nell'app.`)) return;
    g.boards = g.boards.filter((x) => x.id !== b.id); IM.save(); IM.back();
  };
})(window.IM);
