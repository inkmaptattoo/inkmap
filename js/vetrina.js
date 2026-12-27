/* InkyRoad · Vetrina: i lavori appena pubblicati dai tatuatori.
   La vedono tutti quelli che entrano nell'app, tatuatori compresi.
   - in Esplora le ultime 9 foto, piccole, a griglia (3 per fila);
   - la pagina «Vetrina» con tutti i lavori, dal più nuovo, nella stessa griglia.
   Ogni foto ha il tasto dei dobloni; toccandola si apre la finestra del lavoro. */
(function () {
  const IM = window.IM, S = IM.S, h = IM.h;
  const VT = IM.vt = {};
  const DAY = 86400000;

  VT.can = () => true; // la vedono tutti: clienti, visitatori e tatuatori

  // lavori visibili: di studi approvati e visibili, oppure di guest e piercer esistenti; dal più nuovo
  VT.works = () => {
    const ok = new Set(IM.visibleStudios().map((s) => s.id));
    return S.data.works
      .filter((w) => !w.sketch && (w.studioId ? ok.has(w.studioId) : !!IM.artist(w.artistId)))
      .sort((a, b) => (b.t || 0) - (a.t || 0));
  };
  const isNew = (w) => Date.now() - (w.t || 0) < DAY;
  const who = (w) => {
    const a = IM.artist(w.artistId), s = w.studioId ? IM.studio(w.studioId) : null;
    return { a, s, name: a ? a.name : (s ? s.name : 'Tatuatore'), place: s ? s.city : 'Guest artist' };
  };

  const card = (w) => {
    const { a, s, name, place } = who(w);
    return `<div class="vt-card">
      <button class="vt-img" data-a="work" data-id="${w.id}" aria-label="Apri il lavoro di ${IM.esc(name)}" style="--bg:${w.img ? '#d8c7a6' : IM.art.tattooBg(w)}">${IM.art.tattoo(w)}${IM.ct && IM.ct.crownWork(w.id) ? '<i class="vt-crown" title="Vincitore del contest">👑</i>' : ''}${isNew(w) ? '<i class="vt-new">Nuovo</i>' : ''}</button>
      <button class="vt-coin" data-a="giftWork" data-id="${w.id}" aria-label="Dona dobloni a ${IM.esc(name)}"><span>${IM.art.coin()}<b data-coins="${w.id}">${IM.fmtNum(w.coins || 0)}</b></span></button>
      <button class="vt-who" data-a="${a ? 'lbArtist' : (s ? 'studio' : 'work')}" data-id="${a ? a.id : (s ? s.id : w.id)}"><b>${IM.esc(name)}</b><small>${IM.esc(place)}</small></button>
    </div>`;
  };

  // gli ultimi lavori in Esplora
  VT.latest = () => {
    if (!VT.can()) return '';
    const all = VT.works(), list = all.slice(0, 9);
    if (!list.length) return '';
    const today = all.filter(isNew).length;
    return h.sec(`${IM.ico('image')} Lavori appena pubblicati`, `${today ? h.pill(today + ' oggi', 'orange') + ' ' : ''}<button class="link" data-a="vetrina">Vedi tutti</button>`)
      + `<div class="vt-grid" id="vt-latest">${list.map(card).join('')}</div>`
      + (all.length > list.length ? `<button class="btn block" data-a="vetrina">${IM.ico('image')} Vedi tutti i lavori</button>` : '');
  };

  IM.A.vetrina = () => IM.go('vetrina');
  IM.A.vtTag = (el) => { S.ui.vtTag = el.dataset.t || ''; IM.refresh(); };


  IM.V.vetrina = {
    render() {
      if (!VT.can()) return { title: 'Vetrina', icon: 'image', html: h.empty('La vetrina dei lavori è per i clienti.', 'image') };
      const all = VT.works();
      const tags = Array.from(new Set(all.map((w) => w.tag).filter(Boolean))).slice(0, 12);
      const tag = tags.includes(S.ui.vtTag) ? S.ui.vtTag : '';
      const list = tag ? all.filter((w) => w.tag === tag) : all;
      let html = `<p class="muted">Le foto che i tatuatori pubblicano ogni giorno, dalla più nuova. Tocca una foto per aprirla, o la moneta per donare dobloni.</p>`;
      if (tags.length > 1) html += `<div class="hscroll vt-tags"><button class="chip ${tag ? '' : 'on'}" data-a="vtTag" data-t="">Tutti</button>${tags.map((t) => `<button class="chip ${t === tag ? 'on' : ''}" data-a="vtTag" data-t="${IM.esc(t)}">${IM.esc(t)}</button>`).join('')}</div>`;
      html += list.length ? h.lazyList('vetrina:' + tag, list, card, 'vt-grid') : h.empty('Nessun lavoro pubblicato per ora. Torna presto: i tatuatori pubblicano ogni giorno!', 'image');
      return { title: 'Vetrina', icon: 'image', html };
    }
  };

  /* foto a schermo intero: si apre toccando la foto nella finestra del lavoro (per tutti).
     Due dita per ingrandire, doppio tocco per ingrandire o tornare, un dito per spostarla, X o tocco sul fondo per chiudere.
     Si muove solo con transform su un elemento HTML: niente ridisegni. */
  IM.A.zoomWork = (el) => {
    const w = IM.work(el.dataset.id); if (!w) return;
    const old = document.getElementById('zoom'); if (old) old.remove();
    const z = document.createElement('div');
    z.id = 'zoom'; z.setAttribute('role', 'dialog'); z.setAttribute('aria-label', 'Foto a schermo intero');
    z.innerHTML = `<div class="zm-pic" style="--bg:${w.img ? '#d8c7a6' : IM.art.tattooBg(w)}">${IM.art.tattoo(w)}</div>
      <button class="icon-btn zm-x" aria-label="Chiudi">${IM.ico('x')}</button><small class="zm-hint">Due dita o doppio tocco per ingrandire</small>`;
    document.body.appendChild(z);
    const pic = z.querySelector('.zm-pic');
    let k = 1, x = 0, y = 0, queued = false;
    const draw = () => { queued = false; pic.style.transform = `translate3d(${x}px,${y}px,0) scale(${k})`; };
    const q = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    const limit = () => {
      k = IM.clamp(k, 1, 5);
      const mx = (pic.offsetWidth * (k - 1)) / 2, my = (pic.offsetHeight * (k - 1)) / 2;
      x = IM.clamp(x, -mx, mx); y = IM.clamp(y, -my, my);
    };
    const close = () => { z.classList.add('out'); setTimeout(() => z.remove(), 180); document.removeEventListener('keydown', esc); };
    const esc = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc);
    z.querySelector('.zm-x').addEventListener('click', close);
    const pts = new Map(); let start = null, lastTap = 0, moved = false;
    z.addEventListener('pointerdown', (e) => {
      try { z.setPointerCapture(e.pointerId); } catch (err) { /* puntatore già rilasciato */ }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = false;
      const p = [...pts.values()];
      start = p.length === 2 ? { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), k, x, y } : { px: e.clientX, py: e.clientY, x, y };
    });
    z.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId) || !start) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const p = [...pts.values()];
      if (p.length === 2 && start.d) { k = start.k * Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) / start.d; moved = true; }
      else if (p.length === 1 && start.px != null) {
        const dx = e.clientX - start.px, dy = e.clientY - start.py;
        if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
        if (k > 1) { x = start.x + dx; y = start.y + dy; }
      }
      limit(); q();
    });
    const up = (e) => {
      pts.delete(e.pointerId);
      if (pts.size === 1) { const p = [...pts.values()][0]; start = { px: p.x, py: p.y, x, y }; return; }
      if (pts.size) return;
      start = null;
      if (moved || e.type === 'pointercancel') return;
      if (e.target.closest('.zm-x')) return;
      const now = Date.now();
      if (now - lastTap < 300) { lastTap = 0; if (k > 1) { k = 1; x = 0; y = 0; } else k = 2.5; pic.classList.add('anim'); q(); setTimeout(() => pic.classList.remove('anim'), 260); return; }
      lastTap = now;
      // un tocco solo sul fondo, fuori dalla foto e senza ingrandimento, chiude
      if (k === 1 && !e.target.closest('.zm-pic')) setTimeout(() => { if (lastTap === now) close(); }, 300);
    };
    z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
    z.addEventListener('wheel', (e) => { e.preventDefault(); k *= e.deltaY < 0 ? 1.15 : 0.87; limit(); q(); }, { passive: false });
  };

})();
