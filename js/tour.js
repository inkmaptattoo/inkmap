/* InkMap · Tour guidato.
   - Nell'app: il riquadro «Come funziona InkMap?» apre il tour a tutto schermo (in una cornice).
   - Il tour (index.html?tour=clienti oppure ?tour=tatuatori) gira sempre sulla demo con dati di fantasia:
     non tocca il database vero né i dati della demo di chi lo guarda.
   Un cursore finto si muove da solo, tocca i bottoni veri dell'app e una didascalia spiega ogni passo.
   Pausa, avanti, indietro e chiudi. Ogni passo prepara da solo la schermata che gli serve,
   così si può tornare indietro o saltare senza ricaricare. */
(function () {
  const IM = window.IM;

  /* ---------- nell'app normale: il riquadro e la cornice ---------- */
  if (!IM.tourMode) {
    IM.tourCta = () => `<div class="tour-cta"><span class="tour-cta-ico">🎬</span><div><b>Come funziona InkMap?</b><small>Guarda il tour guidato: il cursore si muove da solo e ti spiega tutto.</small>
      <div class="tour-cta-btns"><button class="btn primary sm" data-a="tourOpen" data-k="clienti">Per i clienti</button><button class="btn sm" data-a="tourOpen" data-k="tatuatori">Per i tatuatori</button></div></div></div>`;
    const close = () => { const w = document.getElementById('tour-wrap'); if (w) w.remove(); document.documentElement.classList.remove('tour-open'); };
    IM.A.tourOpen = (el) => {
      close();
      const k = el && el.dataset.k === 'tatuatori' ? 'tatuatori' : 'clienti';
      const w = document.createElement('div');
      w.id = 'tour-wrap';
      w.innerHTML = `<iframe src="${location.pathname}?tour=${k}" title="Tour guidato di InkMap"></iframe>`;
      document.body.appendChild(w);
      document.documentElement.classList.add('tour-open');
      if (IM.sfx) IM.sfx('whoosh');
    };
    window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data === 'inkmap-tour-close') close(); });
    return;
  }

  /* ---------- dentro il tour ---------- */
  const S = IM.S;
  const PATH = /[?&]tour=tatuatori\b/.test(location.search) ? 'tatuatori' : 'clienti';
  // modalità video (?tour=...&video): niente bottoni, parte dopo qualche secondo per dare tempo alla registrazione
  const VIDEO = /[?&]video\b/.test(location.search);
  // dati del tour sempre freschi: ogni volta si riparte dalla demo pulita
  IM.store.clear();
  try { localStorage.removeItem('inkmap.tourWkSeen'); } catch (e) { /* niente */ }
  IM.splash = () => { const sp = document.getElementById('splash'); if (sp) sp.remove(); };

  const STOP = {};
  let token = 0, idx = 0, paused = false, cur = null, steps = [], found = false;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const wait = async (ms, tk) => {
    let t = 0;
    while (t < ms) {
      await sleep(100);
      if (tk !== token) throw STOP;
      if (!paused) t += 100;
      follow();
    }
  };

  /* ---------- aiuti per preparare le schermate ---------- */
  const $ = (s) => document.querySelector(s);
  const role = (r) => { if (IM.role() !== r) IM.setRole(r); };
  const sheet = (m) => { if (IM.isMobile()) IM.setSheet(m); };
  const closeAll = () => {
    IM.closeModal();
    const z = document.getElementById('zoom'); if (z) z.remove();
    S.ui.cvMin = true; S.ui.rtMin = true;
    if (IM.conv && IM.conv.renderWidget) IM.conv.renderWidget();
    if (IM.rotta && IM.rotta.render) IM.rotta.render();
    $('#suggest') && $('#suggest').classList.remove('open');
    if (IM.wk && IM.wk.hideAlert) IM.wk.hideAlert();
  };
  const clearFilters = () => { Object.assign(S.ui.filters, { tags: [], near: false, chat: false, piercing: false, q: '' }); IM.applyFilters(); IM.renderChips && IM.renderChips(); };
  const root = (v) => IM.root(v);
  const mtab = (t) => { S.ui.mtab = t; root('me'); };
  const studioAt = (id, tab) => {
    S.ui.stab = tab || 'artisti';
    const top = IM.top();
    if (top.v === 'studio' && top.p.id === id) IM.refresh(); else IM.go('studio', { id });
  };
  const byText = (sel, re) => Array.from(document.querySelectorAll(sel)).find((b) => re.test(b.textContent));
  const shown = (el) => { if (!el || !el.isConnected) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };

  // studio protagonista: a Milano se possibile, con chat, almeno 2 artisti e 3 lavori
  let SID = null;
  const pickStudio = () => {
    const ok = IM.visibleStudios().filter((s) => s.chatEnabled && IM.artistsOf(s.id).length >= 2 && IM.worksOf(s.id).length >= 3);
    const s = ok.find((x) => x.city === 'Milano') || ok[0] || IM.visibleStudios()[0];
    SID = s && s.id;
  };
  // un puntino o gruppo di puntini ben visibile sulla mappa (non coperto dal pannello)
  const mapDot = () => {
    const panel = $('#sheet'), pr = panel ? panel.getBoundingClientRect() : null;
    const list = Array.from(document.querySelectorAll('#map [data-act="studio"], #map [data-act="cluster"]')).filter((el) => {
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (r.width === 0 || x < 20 || y < 140 || x > innerWidth - 20 || y > innerHeight - 90) return false;
      return !(pr && x > pr.left && x < pr.right && y > pr.top && y < pr.bottom);
    });
    const cx = innerWidth / 2, cy = innerHeight * 0.4;
    list.sort((a, b) => { const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return Math.hypot(ra.left - cx, ra.top - cy) - Math.hypot(rb.left - cx, rb.top - cy); });
    return list[0];
  };
  const workOf = () => IM.worksOf(SID)[0];
  const openWork = () => { const w = workOf(); if (!w) return; const b = document.createElement('div'); b.dataset.id = w.id; IM.A.work(b); };

  /* ---------- i percorsi ---------- */
  const CLIENTI = [
    { t: 'Benvenuto in InkMap!', s: 'Questa è la mappa dei tatuatori italiani, in stile mappa del tesoro. Ti mostro come si usa, passo per passo. Puoi mettere in pausa quando vuoi.',
      go: () => { role('visitor'); clearFilters(); root('explore'); sheet('peek'); IM.map.home(); } },
    { t: 'I puntini arancioni', s: 'Ogni puntino arancione è uno studio approvato. Quando sono vicini si raggruppano: toccali e la mappa si avvicina, fino alla via dello studio.',
      go: () => { sheet('peek'); }, at: mapDot },
    { t: 'Cerca per stile', s: 'Tocca uno stile, per esempio #blackwork, e restano solo gli studi che lo fanno. Nella barra in alto cerchi anche per nome, città o artista.',
      go: () => { clearFilters(); root('explore'); sheet('peek'); }, at: () => byText('#chips .chip:not(.spec)', /#/), click: true },
    { t: 'Vicino a te', s: 'Con «Vicino a me» la mappa ti mostra gli studi intorno a te, con la distanza. Qui facciamo finta di essere a Milano.',
      go: () => { clearFilters(); root('explore'); sheet('peek'); }, at: () => $('#chips [data-a="near"]'), click: () => IM.setLoc(45.4642, 9.19, 'Milano') },
    { t: 'Entra in uno studio', s: 'Tocca uno studio per aprire la sua scheda: indirizzo, stili, orari, e se è aperto adesso.',
      go: () => { if (!S.loc) IM.setLoc(45.4642, 9.19, 'Milano'); root('explore'); sheet('half'); }, at: () => $(`#panel [data-a="studio"][data-id="${SID}"], #panel [data-id="${SID}"]`), click: () => IM.openStudio(SID) },
    { t: 'Chi ci lavora', s: 'Nella scheda Artisti vedi i tatuatori dello studio, e anche i piercer, ognuno con il suo profilo e le sue foto.',
      go: () => { studioAt(SID, 'artisti'); sheet('full'); }, at: () => $('#panel .tab-body .grid3 > *') || $('#panel [data-t="artisti"]') },
    { t: 'Le foto dei lavori', s: 'In «Lavori» trovi i tatuaggi dello studio. Tocca una foto per vederla in grande.',
      go: () => { studioAt(SID, 'lavori'); sheet('full'); }, at: () => $('#panel .tab-body .tile'), click: true },
    { t: 'Salva e dona dobloni', s: 'Sotto la foto puoi salvarla nel tuo Bottino o donare dobloni al tatuatore: è il «mi piace» di InkMap. Per farlo basta un account gratuito.',
      go: () => { role('client'); studioAt(SID, 'lavori'); openWork(); }, at: () => byText('#modal-root button', /Dona/) },
    { t: 'A schermo intero', s: 'Tocca di nuovo la foto: si apre a schermo intero. Due dita o un doppio tocco per ingrandire i dettagli.',
      go: () => { role('client'); studioAt(SID, 'lavori'); openWork(); }, at: () => $('#modal-root .lb-img'), click: true, after: async (tk) => { await wait(1300, tk); dblTapZoom(); } },
    { t: 'Prenota un appuntamento', s: 'Con «Prenota» vedi subito i giorni liberi e quelli occupati, scegli l\'artista e l\'orario, e lo studio ti conferma.',
      go: () => { role('client'); studioAt(SID, 'artisti'); sheet('full'); }, at: () => $('#panel .book-cta'), click: true },
    { t: 'Chatta con lo studio', s: 'Se lo studio ha la chat attiva puoi scrivergli subito. Se è spenta, mandi una richiesta e ti rispondono appena possono.',
      go: () => { role('client'); studioAt(SID, 'artisti'); sheet('full'); }, at: () => $('#panel [data-a="chatStudio"]') },
    { t: 'Lavori appena pubblicati', s: 'Nella pagina Mappa scorrono da sole le ultime foto pubblicate dai tatuatori. «Vedi tutti» apre la Vetrina con tutti i lavori.',
      go: () => { role('client'); clearFilters(); root('explore'); sheet('full'); }, at: () => $('#vt-strip') },
    { t: 'Walk-in: entra senza appuntamento', s: 'Quando uno studio organizza un walk-in, il suo puntino lampeggia sulla mappa e ti arriva un avviso. Qui li trovi tutti.',
      go: () => { root('explore'); sheet('peek'); }, at: () => $('#chips [data-a="walkins"]'), click: true },
    { t: 'Le tattoo convention', s: 'In basso a destra ci sono le tattoo convention. Nei giorni della fiera la città lampeggia sulla mappa.',
      go: () => { root('explore'); sheet('peek'); }, at: () => $('.cv-fab') || $('[data-a="cvOpen"]'), click: true },
    { t: 'Segui i guest artist', s: 'I guest artist girano l\'Italia. Apri il loro tour e vedi le tappe sulla mappa, unite da una rotta tratteggiata.',
      go: () => { root('guests'); sheet('half'); }, at: () => $('#panel [data-a="tour"]'), click: true },
    { t: 'Dobloni e forziere', s: 'Ogni giorno apri il forziere, raccogli dobloni, timbri e tesori nascosti nella mappa. Più esplori, più sali di grado.',
      go: () => { root('explore'); sheet('half'); }, at: () => $('#nav [data-v="log"]') || $('#nav [data-v="loot"]') },
    { t: 'Crea il tuo account', s: 'Per prenotare, chattare e donare dobloni basta un account gratuito da cliente. Buon viaggio, marinaio! ⚓',
      go: () => { role('visitor'); root('me'); sheet('full'); }, at: () => $('#panel [data-a="auth"]') }
  ];

  const TATUATORI = [
    { t: 'InkMap per i tatuatori', s: 'Ti mostro come metti il tuo studio sulla mappa e come lo gestisci ogni giorno. Puoi mettere in pausa quando vuoi.',
      go: () => { role('visitor'); clearFilters(); root('explore'); sheet('peek'); IM.map.home(); } },
    { t: 'Registra il tuo studio', s: 'Crei un account da Tatuatore e mandi la richiesta per il tuo studio: nome, indirizzo, stili e contatti.',
      go: () => { role('visitor'); root('me'); sheet('full'); }, at: () => $('#panel [data-a="wizard"]'), click: true },
    { t: 'L\'approvazione', s: 'Chi gestisce InkMap controlla la richiesta e la approva. Da quel momento il tuo studio compare sulla mappa con il puntino arancione.',
      go: () => { role('admin'); mtab('req'); sheet('full'); }, at: () => byText('#panel button', /Approva/) || $('#panel [data-t="req"]') },
    { t: 'La tua Bottega', s: 'Quando entri col tuo account trovi la Bottega: tutto il tuo studio in un posto solo.',
      go: () => { role('studio'); mtab('home'); sheet('full'); }, at: () => $('#panel .tabs') },
    { t: 'Chat accesa o spenta', s: 'Con un tocco attivi o spegni la chat con i clienti. Quando è spenta ricevi solo le richieste.',
      go: () => { role('studio'); mtab('home'); sheet('full'); }, at: () => { const i = $('#panel [data-ch="chatToggle"]'); return i && i.closest('label'); } },
    { t: 'Organizza un walk-in', s: 'Scegli il giorno e gli orari del walk-in. Il tuo puntino lampeggia sulla mappa e i clienti della zona ricevono un avviso.',
      go: () => { role('studio'); mtab('home'); sheet('full'); }, at: () => $('#panel .wk-new'), click: true },
    { t: 'L\'agenda', s: 'Nell\'Agenda gestisci appuntamenti, giorni chiusi e guest. I clienti vedono subito i giorni liberi e quelli occupati.',
      go: () => { role('studio'); mtab('agenda'); sheet('full'); }, at: () => $('#panel [data-t="agenda"]') },
    { t: 'Richieste e messaggi', s: 'Qui arrivano le richieste e le chat dei clienti: rispondi, conferma o proponi un\'altra data.',
      go: () => { role('studio'); mtab('req'); sheet('full'); }, at: () => $('#panel [data-t="req"]') },
    { t: 'Pubblica le foto', s: 'Pubblica le foto dei tuoi lavori, con artista e stile. Finiscono nella tua scheda e nella striscia che tutti vedono sulla mappa.',
      go: () => { role('studio'); mtab('pub'); sheet('full'); }, at: () => $('#panel .drop') },
    { t: 'Tatuatori e piercer', s: 'Aggiungi i tatuatori resident e i piercer che lavorano con te, ognuno con il suo profilo e le sue foto.',
      go: () => { role('studio'); mtab('art'); sheet('full'); }, at: () => $('#panel form[data-form="addArtist"]') },
    { t: 'La tua scheda', s: 'Nella Scheda scrivi la descrizione, gli hashtag dei tuoi stili (#dotwork, #blackwork…) e gli orari di apertura.',
      go: () => { role('studio'); mtab('card'); sheet('full'); }, at: () => $('#panel input[name="tags"]') },
    { t: 'I dobloni dei clienti', s: 'I clienti ti regalano dobloni sulle foto dei tuoi lavori. Qui vedi quanti ne hai ricevuti, e i cuori.',
      go: () => { role('studio'); mtab('home'); sheet('full'); }, at: () => $('#panel .kpis') },
    { t: 'I fornitori', s: 'Solo voi tatuatori vedete i negozi di materiale: li trovi in «Fornitori». I clienti non li vedono.',
      go: () => { role('studio'); root('explore'); sheet('peek'); }, at: () => $('#chips .shops-chip'), click: true },
    { t: 'Il diario del guest', s: 'Se lavori come guest hai il Diario di rotta: il calendario di dove sei, in quale studio o convention, giorno per giorno.',
      go: () => { role('guest'); root('explore'); sheet('peek'); }, at: () => $('.rt-pill'), click: true },
    { t: 'Serve aiuto?', s: 'Se qualcosa non funziona apri un ticket: arriva direttamente a chi gestisce l\'app.',
      go: () => { role('studio'); mtab('tk'); sheet('full'); }, at: () => $('#panel [data-a="newTicket"]') },
    { t: 'Pronto a salpare?', s: 'Registrati come Tatuatore e manda la richiesta per il tuo studio. Ci vediamo sulla mappa! ⚓',
      go: () => { role('visitor'); root('me'); sheet('full'); }, at: () => $('#panel [data-a="wizard"]') }
  ];

  // doppio tocco simulato sulla foto a schermo intero
  const dblTapZoom = () => {
    const z = document.getElementById('zoom'); if (!z) return;
    const x = innerWidth / 2, y = innerHeight / 2;
    const ev = (t) => z.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 1, clientX: x, clientY: y, pointerType: 'touch', isPrimary: true }));
    tap(); ev('pointerdown'); ev('pointerup');
    setTimeout(() => { tap(); ev('pointerdown'); ev('pointerup'); }, 90);
  };

  /* ---------- interfaccia del tour ---------- */
  let ui, cursor, ring, cap;
  const build = () => {
    ui = document.createElement('div');
    ui.id = 'tr-ui';
    ui.innerHTML = `<div id="tr-shield" aria-hidden="true"></div><div id="tr-ring" aria-hidden="true"></div>
      <div id="tr-cur" aria-hidden="true"><svg viewBox="0 0 32 40"><path d="M3 2 L3 30 L10 23.5 L15 35 L20.5 32.5 L15.5 21.5 L25 21.5 Z" fill="#ff7a1a" stroke="#2b1a10" stroke-width="3" stroke-linejoin="round"/></svg><i class="tr-tap"></i></div>
      <div id="tr-cap" role="dialog" aria-live="polite" aria-label="Tour guidato">
        <div class="tr-top"><span class="tr-badge"></span><button class="tr-x" data-tr="close" aria-label="Chiudi il tour">✕</button></div>
        <b class="tr-t"></b><p class="tr-s"></p>
        <div class="tr-prog"><i></i></div>
        <div class="tr-ctl"><button class="btn sm" data-tr="prev" aria-label="Passo precedente">◀</button><button class="btn primary sm tr-play" data-tr="play" aria-label="Pausa">❚❚ Pausa</button><button class="btn sm" data-tr="next" aria-label="Passo successivo">▶</button></div>
      </div>`;
    document.body.appendChild(ui);
    cursor = ui.querySelector('#tr-cur'); ring = ui.querySelector('#tr-ring'); cap = ui.querySelector('#tr-cap');
    cursor.style.transform = `translate(${innerWidth / 2}px, ${innerHeight * 0.45}px)`;
    ui.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tr]');
      if (e.target.id === 'tr-shield') { setPaused(!paused); return; }
      if (!b) return;
      e.stopPropagation();
      const k = b.dataset.tr;
      if (k === 'close') closeTour();
      if (k === 'play') setPaused(!paused);
      if (k === 'prev') play(Math.max(0, idx - 1));
      if (k === 'next') { if (idx + 1 < steps.length) play(idx + 1); else end(); }
      if (k === 'again') play(0);
      if (k === 'other') location.href = location.pathname + '?tour=' + (PATH === 'clienti' ? 'tatuatori' : 'clienti');
    }, true);
  };
  const setPaused = (p) => {
    paused = p;
    const b = cap.querySelector('[data-tr="play"]');
    if (b) { b.textContent = p ? '▶ Riprendi' : '❚❚ Pausa'; b.setAttribute('aria-label', p ? 'Riprendi' : 'Pausa'); }
    ui.classList.toggle('paused', p);
  };
  const closeTour = () => {
    if (window.parent !== window) window.parent.postMessage('inkmap-tour-close', location.origin);
    else location.href = location.pathname;
  };
  const caption = (st, i) => {
    cap.classList.remove('end');
    cap.querySelector('.tr-badge').textContent = `Tour ${PATH === 'clienti' ? 'per i clienti' : 'per i tatuatori'} · ${i + 1} di ${steps.length}`;
    cap.querySelector('.tr-t').textContent = st.t;
    cap.querySelector('.tr-s').textContent = VIDEO ? st.s.replace(' Puoi mettere in pausa quando vuoi.', '') : st.s;
    cap.querySelector('.tr-prog i').style.width = ((i + 1) / steps.length * 100) + '%';
    cap.querySelector('[data-tr="prev"]').disabled = i === 0;
    cap.classList.remove('pop'); void cap.offsetWidth; cap.classList.add('pop');
  };
  // didascalia sopra o sotto, dalla parte opposta a quello che indico
  const place = (el) => {
    let top = false;
    if (el) { const r = el.getBoundingClientRect(); top = r.top + r.height / 2 > innerHeight * 0.52; }
    cap.classList.toggle('at-top', top);
  };
  const center = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + Math.min(r.width / 2, 60), y: r.top + Math.min(r.height / 2, 40), r }; };
  const follow = () => {
    if (!cur || !shown(cur)) return;
    const { x, y, r } = center(cur);
    cursor.style.transform = `translate(${x}px, ${y}px)`;
    const pad = 6;
    Object.assign(ring.style, { left: (r.left - pad) + 'px', top: (r.top - pad) + 'px', width: (r.width + pad * 2) + 'px', height: (r.height + pad * 2) + 'px' });
  };
  const tap = () => { cursor.classList.remove('tapping'); void cursor.offsetWidth; cursor.classList.add('tapping'); };
  const reveal = async (el, tk) => {
    if (el.closest('#map')) return; // i puntini della mappa sono già al loro posto
    // dentro il pannello o una finestra: al centro; nelle file che scorrono di lato (filtri, schede): al centro della fila
    const inPanel = !!el.closest('#panel-body, .modal, #modal-root');
    el.scrollIntoView({ block: inPanel ? 'center' : 'nearest', inline: 'center', behavior: 'smooth' });
    await wait(600, tk);
  };

  const runStep = async (st, i, tk) => {
    cur = null; ring.classList.remove('on');
    closeAll();
    caption(st, i);
    if (st.go) st.go();
    await wait(500, tk);
    let el = st.at ? st.at() : null;
    if (el && !shown(el)) el = null;
    found = !!el;
    place(el);
    if (el) {
      await reveal(el, tk);
      cur = el; follow(); ring.classList.add('on');
      place(el);
      await wait(1000, tk);
    } else {
      cursor.style.transform = `translate(${innerWidth / 2}px, ${innerHeight * 0.45}px)`;
    }
    if (st.click && (el || typeof st.click === 'function')) {
      tap(); await wait(300, tk);
      cur = null; ring.classList.remove('on');
      if (typeof st.click === 'function') st.click(el); else el.click();
      await wait(400, tk);
    }
    if (st.after) await st.after(tk);
    await wait(Math.max(4200, st.s.length * 62), tk);
  };
  const play = async (i) => {
    const tk = ++token;
    idx = i;
    try {
      await runStep(steps[i], i, tk);
      if (tk !== token) return;
      if (i + 1 < steps.length) play(i + 1); else end();
    } catch (e) {
      if (e === STOP) return;
      console.warn('Tour: passo saltato', e);
      if (tk === token) { if (i + 1 < steps.length) play(i + 1); else end(); }
    }
  };
  const end = () => {
    token++; cur = null; ring.classList.remove('on'); setPaused(false);
    cap.classList.add('end'); cap.classList.remove('at-top');
    cap.querySelector('.tr-badge').textContent = 'Fine del tour';
    cap.querySelector('.tr-t').textContent = 'Tutto qui! ⚓';
    cap.querySelector('.tr-s').innerHTML = VIDEO ? 'Provala sul telefono: <b>inkmaptattoo.github.io/inkmap</b>' : `<span class="tr-endbtns"><button class="btn primary sm" data-tr="again">↺ Rivedilo</button><button class="btn sm" data-tr="other">Guarda il tour ${PATH === 'clienti' ? 'per i tatuatori' : 'per i clienti'}</button><button class="btn sm" data-tr="close">Chiudi</button></span>`;
    cap.querySelector('.tr-prog i').style.width = '100%';
  };

  // per le prove: a che passo siamo e saltare a un passo
  IM.tourState = () => ({ idx, n: steps.length, t: steps[idx] && steps[idx].t, target: found, paused });
  IM.tourGo = (i) => play(i);

  document.addEventListener('DOMContentLoaded', () => {
    // parte dopo IM.start (registrato prima di questo): la demo è già pronta
    setTimeout(() => {
      S.game.onboarded = true; IM.soundOn = false; S.game.sound = false;
      document.documentElement.classList.add('in-tour');
      steps = PATH === 'clienti' ? CLIENTI : TATUATORI;
      pickStudio();
      build();
      if (VIDEO) document.documentElement.classList.add('tour-video');
      if (VIDEO) { caption(steps[0], 0); setTimeout(() => play(0), 4000); } else play(0);
    }, 600);
  });
})();
