/* InkyRoad — pop-up sulla mappa
   1) anteprima dello studio quando passi col mouse su un puntino (foto dei tatuatori, lavori, Entra/Prenota)
   2) carosello "Nei dintorni": gli studi più vicini con le facce dei tatuatori e il nome dello studio */
'use strict';
(function (IM) {
  const S = IM.S, h = IM.h;
  const P = IM.pop = {};
  let peekId = null, tIn = 0, tOut = 0, lastPing = '';

  const guestsNow = (sid) => IM.guestsAt(sid).filter((x) => IM.stopStatus(x.st) === 'now').map((x) => x.a);

  // Facce dei tatuatori: la prima grande, le altre piccole sovrapposte
  P.faces = (s, max = 3) => {
    const all = IM.artistsOf(s.id).concat(guestsNow(s.id));
    const shown = all.slice(0, max), more = all.length - shown.length;
    return `<span class="faces n${shown.length}">${shown.map((a, i) => `<span class="av f${i}${a.guest ? ' guest' : ''}">${IM.art.avatarImg(a.seed)}</span>`).join('')}${more > 0 ? `<span class="f-more">+${more}</span>` : ''}</span>`;
  };

  /* ---------- anteprima al passaggio del mouse ---------- */
  const peekEl = () => IM.$('#peek');
  P.hover = (id) => {
    if (IM.isMobile() || IM.map.isSailing() || IM.$('#modal-root').classList.contains('open')) return;
    clearTimeout(tOut);
    if (peekId === id) return;
    clearTimeout(tIn);
    tIn = setTimeout(() => showPeek(id), peekId ? 60 : 230);
  };
  P.unhover = (now) => {
    clearTimeout(tIn); clearTimeout(tOut);
    if (now) P.hidePeek(); else tOut = setTimeout(P.hidePeek, 280);
  };
  P.hidePeek = () => {
    clearTimeout(tIn); clearTimeout(tOut);
    const el = peekEl(); if (el) el.classList.remove('show');
    peekId = null;
  };
  function showPeek(id) {
    const s = IM.studio(id); if (!s) return;
    const el = peekEl(), arts = IM.artistsOf(id), works = IM.worksOf(id).slice(0, 3), d = IM.dist(s), g = guestsNow(id);
    const free = IM.cal ? IM.cal.firstFree(id) : null;
    el.innerHTML = `<div class="pk-card">
      <div class="pk-top">${P.faces(s, 3)}<div class="pk-t"><b>${IM.esc(s.name)}</b><small>${IM.ico('pin', 'tiny')} ${IM.esc(s.city)}${d != null ? ' · <b>' + IM.fmtKm(d) + '</b>' : ''}</small></div></div>
      <div class="pk-arts">${arts.map((a) => `<span>${IM.esc(a.name.split(' ')[0])}${a.alias ? ` <em>«${IM.esc(a.alias)}»</em>` : ''}</span>`).join('')}${g.map((a) => `<span class="g">⛵ ${IM.esc(a.name.split(' ')[0])}</span>`).join('')}</div>
      ${works.length ? `<div class="pk-works">${works.map(h.workTile).join('')}</div>` : ''}
      <div class="pk-pills">${IM.isOpen(s) ? h.pill('Aperto ora', 'orange') : h.pill('Chiuso ora', 'grey')}${h.chatPill(s)}${free ? h.pill(IM.ico('calendar') + ' Libero dal ' + IM.fmtDay(free), 'green') : ''}</div>
      <div class="pk-btns"><button class="btn primary small" data-a="pkGo" data-id="${id}">${IM.ico('door')} Entra</button><button class="btn small" data-a="book" data-sid="${id}">${IM.ico('calendar')} Prenota</button></div>
    </div>`;
    peekId = id;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    place();
  }
  function place() {
    if (!peekId) return;
    const s = IM.studio(peekId), el = peekEl(); if (!s) return;
    const p = IM.map.screenOf(s.lat, s.lon), w = el.offsetWidth, ht = el.offsetHeight;
    const svg = IM.$('#mapsvg');
    const lift = S.ui.sel === peekId ? 96 : svg && svg.classList.contains('z3') ? 66 : 22;
    const x = IM.clamp(p.x, w / 2 + 10, innerWidth - w / 2 - 10);
    const below = p.y - lift - ht < 74;
    el.classList.toggle('below', below);
    el.style.left = x + 'px';
    el.style.top = (below ? p.y + 20 : p.y - lift - ht) + 'px';
    el.style.setProperty('--tail', IM.clamp(p.x - x, -w / 2 + 24, w / 2 - 24) + 'px');
  }
  P.onCam = () => { if (peekId) place(); };
  IM.A.pkGo = (el, ev) => { P.hidePeek(); IM.openStudio(el.dataset.id, ev); };

  /* ---------- carosello "Nei dintorni" ---------- */
  P.card = (s, d, i) => {
    const arts = IM.artistsOf(s.id), g = guestsNow(s.id).length;
    return `<button class="nb-card" data-a="nbGo" data-id="${s.id}" style="--i:${i}">${P.faces(s, 3)}<span class="nb-t"><b>${IM.esc(s.name)}</b><small>${arts.map((a) => IM.esc(a.name.split(' ')[0])).join(' · ')}</small><small class="nb-m">${IM.ico('pin', 'tiny')} ${IM.fmtKm(d)}${IM.isOpen(s) ? ' · <em>Aperto</em>' : ''}</small></span>${g ? '<span class="nb-g">⛵ Guest</span>' : ''}${IM.wk && IM.wk.isLive(s) ? '<span class="nb-wk">🔥 Walk-in oggi</span>' : ''}</button>`;
  };
  P.nearby = (o = {}) => {
    let c, title, sub = '', ico = 'radar', ex = null;
    if (o.mode === 'loc' && S.loc) { c = S.loc; title = 'Vicino a te'; sub = S.loc.label; ico = 'locate'; }
    else if (o.mode === 'studio') { const s = IM.studio(o.id); if (!s) return; c = s; ex = s.id; title = 'Qui vicino'; sub = 'a ' + s.name; ico = 'pin'; }
    else { c = IM.map.centerLatLon(); title = 'In questa zona'; }
    let pool = IM.filtered(); if (pool.length < 4) pool = IM.visibleStudios();
    let list = pool.filter((s) => s.id !== ex).map((s) => ({ s, d: IM.haversine(c.lat, c.lon, s.lat, s.lon) })).sort((a, b) => (IM.qr ? IM.qr.near(a.s.id, a.d) - IM.qr.near(b.s.id, b.d) : a.d - b.d));
    if (o.mode === 'studio') list = list.filter((x) => x.d < 160);
    list = list.slice(0, 8);
    const el = IM.$('#nearby');
    if (!list.length) { P.hideNearby(); if (o.mode !== 'studio') IM.toast('Nessuno studio qui intorno: sposta la mappa e riprova!', 'compass'); return; }
    el.innerHTML = `<div class="nb-head">${IM.ico(ico)}<b>${title}</b>${sub ? `<small>${IM.esc(sub)}</small>` : ''}<button class="icon-btn sm" data-a="nbClose" aria-label="Chiudi">${IM.ico('x')}</button></div>
      <div class="nb-row">${list.map(({ s, d }, i) => P.card(s, d, i)).join('')}</div>`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    if (IM.isMobile() && S.ui.sheet !== 'peek' && S.ui.sheet !== 'clip') IM.setSheet('peek');
    if (o.mode !== 'studio') IM.sfx('pop');
  };
  P.hideNearby = () => { const el = IM.$('#nearby'); if (el) el.classList.remove('show'); };
  IM.A.nbGo = (el, ev) => { IM.openStudio(el.dataset.id, ev); };
  IM.A.nbClose = () => { P.hideNearby(); S.ui.nbOff = true; IM.sfx('click'); };
  IM.A.nearbyHere = () => { S.ui.nbOff = false; P.hidePeek(); P.nearby({ mode: S.loc && S.ui.filters.near ? 'loc' : 'here' }); };

  P.init = () => {
    const pk = peekEl();
    pk.addEventListener('pointerenter', () => clearTimeout(tOut));
    pk.addEventListener('pointerleave', () => P.unhover());
    IM.$('#nearby').addEventListener('pointerover', (e) => {
      const c = e.target.closest('.nb-card'); if (!c || c.dataset.id === lastPing) return;
      lastPing = c.dataset.id; const s = IM.studio(c.dataset.id); if (s) IM.map.ping(s.lat, s.lon);
      setTimeout(() => { lastPing = ''; }, 900);
    });
  };
})(window.IM);
