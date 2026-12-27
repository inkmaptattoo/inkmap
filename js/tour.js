/* InkyRoad · Tour guidato.
   - Nell'app: il riquadro «Come funziona InkyRoad?» apre il tour a tutto schermo (in una cornice).
   - Il tour (index.html?tour=clienti oppure ?tour=tatuatori) gira sempre sulla demo con dati di fantasia:
     non tocca il database vero né i dati della demo di chi lo guarda.
   Un cursore finto si muove da solo, tocca i bottoni veri dell'app e una didascalia spiega ogni passo.
   Pausa, avanti, indietro e chiudi. Ogni passo prepara da solo la schermata che gli serve,
   così si può tornare indietro o saltare senza ricaricare. */
(function () {
  const IM = window.IM;

  /* ---------- nell'app normale: il riquadro e la cornice ---------- */
  if (!IM.tourMode) {
    IM.tourCta = () => `<div class="tour-cta"><span class="tour-cta-ico">🎬</span><div><b>Come funziona InkyRoad?</b><small>Guarda il tour guidato: il cursore si muove da solo e ti spiega tutto.</small>
      <div class="tour-cta-btns"><button class="btn primary sm" data-a="tourOpen" data-k="clienti">Per i clienti</button><button class="btn sm" data-a="tourOpen" data-k="tatuatori">Per i tatuatori</button></div></div></div>`;
    const close = () => { const w = document.getElementById('tour-wrap'); if (w) w.remove(); document.documentElement.classList.remove('tour-open'); };
    IM.A.tourOpen = (el) => {
      close();
      const k = el && el.dataset.k === 'tatuatori' ? 'tatuatori' : 'clienti';
      const w = document.createElement('div');
      w.id = 'tour-wrap';
      w.innerHTML = `<iframe src="${location.pathname}?tour=${k}" title="Tour guidato di InkyRoad"></iframe>`;
      document.body.appendChild(w);
      document.documentElement.classList.add('tour-open');
      if (IM.sfx) IM.sfx('whoosh');
    };
    window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data === 'inkmap-tour-close') close(); });
    return;
  }

  /* ---------- dentro il tour ---------- */
  const S = IM.S;
  const PATHS = ['clienti', 'tatuatori', 'intro', 'scuole', 'negozi', 'altri'];
  const PATH = ((location.search.match(/[?&]tour=([a-z]+)/) || [])[1] || '');
  const NAMES = { clienti: 'per i clienti', tatuatori: 'per i tatuatori', intro: 'di presentazione', scuole: 'per le scuole', negozi: 'per i negozi', altri: 'per convention, piercer, staff e guest' };
  // modalità video (?tour=...&video): niente bottoni, parte dopo qualche secondo per dare tempo alla registrazione
  const VIDEO = /[?&]video\b/.test(location.search);
  // nei video ogni passo dura quanto la sua voce (secondi, in ?dur=…); i tempi veri finiscono in IM.tourLog
  const DUR = ((location.search.match(/[?&]dur=([\d.,]+)/) || [])[1] || '').split(',').map(Number).filter((x) => x > 0);
  IM.tourLog = [];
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
    if (IM.ct && IM.ct.closeBattle) IM.ct.closeBattle();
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
    { t: 'Benvenuto in InkyRoad!', s: 'La mappa del tesoro dei tatuatori italiani. Ti mostro come si usa. Puoi mettere in pausa quando vuoi.',
      go: () => { role('visitor'); clearFilters(); root('explore'); sheet('peek'); IM.map.home(); } },
    { t: 'I puntini arancioni', s: 'Ogni puntino è uno studio approvato. Toccali e la mappa si avvicina, fino alla via dello studio.',
      go: () => { sheet('peek'); }, at: mapDot },
    { t: 'Cerca per stile', s: 'Scrivi uno stile nella barra, per esempio #blackwork, e restano solo gli studi che lo fanno.',
      go: () => { clearFilters(); root('explore'); sheet('peek'); }, at: () => $('#topbar .search'), click: () => { const t = IM.allTags()[0]; if (t) IM.toggleTag(t[0]); } },
    { t: 'Vicino a te', s: 'Con il tasto a destra vedi gli studi intorno a te, con la distanza.',
      go: () => { clearFilters(); root('explore'); sheet('peek'); }, at: () => $('#map-ctrls [data-a="locate"]'), click: () => IM.setLoc(45.4642, 9.19, 'Milano') },
    { t: 'Entra in uno studio', s: 'Tocca uno studio per aprire la sua scheda: indirizzo, stili e orari.',
      go: () => { if (!S.loc) IM.setLoc(45.4642, 9.19, 'Milano'); root('explore'); sheet('half'); }, at: () => $(`#panel [data-a="studio"][data-id="${SID}"], #panel [data-id="${SID}"]`), click: () => IM.openStudio(SID) },
    { t: 'Chi ci lavora', s: 'Qui vedi i tatuatori e i piercer dello studio, ognuno con il suo profilo.',
      go: () => { studioAt(SID, 'artisti'); sheet('full'); }, at: () => $('#panel .tab-body .grid3 > *') || $('#panel [data-t="artisti"]') },
    { t: 'Le foto dei lavori', s: 'In «Lavori» trovi i tatuaggi dello studio. Tocca una foto per vederla in grande.',
      go: () => { studioAt(SID, 'lavori'); sheet('full'); }, at: () => $('#panel .tab-body .tile'), click: true },
    { t: 'Dobloni e schermo intero', s: 'Puoi donare dobloni al tatuatore: è il «mi piace» di InkyRoad. Tocca di nuovo la foto per vederla a schermo intero.',
      go: () => { role('client'); studioAt(SID, 'lavori'); openWork(); }, at: () => $('#modal-root .lb-img'), click: true, after: async (tk) => { await wait(1200, tk); dblTapZoom(); } },
    { t: 'Prenota un appuntamento', s: 'Con «Prenota» vedi i giorni liberi e quelli occupati, scegli artista e orario.',
      go: () => { role('client'); studioAt(SID, 'artisti'); sheet('full'); }, at: () => $('#panel .book-cta'), click: true },
    { t: 'Chatta con lo studio', s: 'Se la chat è attiva scrivi subito allo studio. Se è spenta mandi una richiesta.',
      go: () => { role('client'); studioAt(SID, 'artisti'); sheet('full'); }, at: () => $('#panel [data-a="chatStudio"]') },
    { t: 'WhatsApp e Instagram', s: 'Se lo studio lo permette, gli scrivi su WhatsApp con un tocco, e apri il suo profilo Instagram.',
      go: () => { role('client'); const s = S.data.studios.find((x) => x.id === SID); if (s) Object.assign(s, { wa: s.wa || '3331234567', waOn: true, insta: s.insta || 'inkyroad.demo' }); studioAt(SID, 'artisti'); sheet('full'); }, at: () => $('#panel .social-row') },
    { t: 'Posti liberi e flash', s: 'In «Posti liberi» trovi i buchi in agenda e i flash a prezzo fisso dei tatuatori: li prenoti al volo.',
      go: () => { role('client'); clearFilters(); root('explore'); sheet('peek'); }, at: () => byText('#chips .chip', /Posti liberi/), click: true },
    { t: 'Lavori appena pubblicati', s: 'In Esplora trovi le ultime foto dei tatuatori. Con la moneta doni dobloni, «Vedi tutti» apre la Vetrina.',
      go: () => { role('client'); clearFilters(); root('explore'); sheet('full'); }, at: () => $('#vt-latest') },
    { t: 'Walk-in e convention', s: 'Quando c\'è un walk-in o una tattoo convention, sulla mappa lampeggia e ti arriva un avviso.',
      go: () => { root('explore'); sheet('peek'); }, at: () => $('#chips [data-a="walkins"]'), click: true },
    { t: 'Segui i guest artist', s: 'Apri il tour di un guest artist e vedi le sue tappe, unite da una rotta tratteggiata.',
      go: () => { role('client'); root('guests'); sheet('half'); }, at: () => $('#panel [data-a="tour"]'), click: true },
    { t: 'Il contest della settimana', s: 'Ogni contest ha uno stile. I tatuatori iscrivono le foto, e tu scegli il tatuaggio più bello.',
      go: () => { role('client'); clearFilters(); root('explore'); sheet('full'); }, at: () => $('#panel .ct-banner .btn'), click: true },
    { t: 'Battaglia navale!', s: 'Due navi, due tatuaggi anonimi. Tocca la vela che ti piace: la tua nave spara e l\'altra affonda!',
      go: () => { role('client'); IM.go('contest', { id: 'ct-demo-black' }); sheet('full'); }, at: () => $('#panel [data-a="ctBattle"]'), click: true,
      after: async (tk) => { await wait(1500, tk); const s = $('#battle .bt-ship.s0 .bt-sail'); if (s) { cur = s; follow(); await wait(900, tk); tap(); cur = null; s.click(); } } },
    { t: 'Il vincitore', s: 'A fine contest c\'è il podio. Il vincitore ha la corona sulla mappa per una settimana.',
      go: () => { role('client'); IM.go('contest', { id: 'ct-demo-fine' }); sheet('full'); }, at: () => $('#panel .ct-podium') },
    { t: 'Crea il tuo account', s: 'Con un account gratuito prenoti, chatti, voti e raccogli dobloni. Buon viaggio, marinaio! ⚓',
      go: () => { role('visitor'); root('me'); sheet('full'); }, at: () => $('#panel [data-a="auth"]') }
  ];

  const TATUATORI = [
    { t: 'InkyRoad per i tatuatori', s: 'Ti mostro come metti il tuo studio sulla mappa e come lo gestisci. Puoi mettere in pausa quando vuoi.',
      go: () => { role('visitor'); clearFilters(); root('explore'); sheet('peek'); IM.map.home(); } },
    { t: 'Registra il tuo studio', s: 'Crei un account da Tatuatore e mandi la richiesta: nome, indirizzo, stili e contatti.',
      go: () => { role('visitor'); root('me'); sheet('full'); }, at: () => $('#panel [data-a="wizard"]'), click: true },
    { t: 'L\'approvazione', s: 'Chi gestisce InkyRoad approva la richiesta, e il tuo studio compare sulla mappa.',
      go: () => { role('admin'); mtab('req'); sheet('full'); }, at: () => byText('#panel button', /Approva/) || $('#panel [data-t="req"]') },
    { t: 'La tua Bottega', s: 'Col tuo account trovi la Bottega: tutto il tuo studio in un posto solo.',
      go: () => { role('studio'); mtab('home'); sheet('full'); }, at: () => $('#panel .tabs') },
    { t: 'Chat accesa o spenta', s: 'Con un tocco accendi o spegni la chat con i clienti.',
      go: () => { role('studio'); mtab('home'); sheet('full'); }, at: () => { const i = $('#panel [data-ch="chatToggle"]'); return i && i.closest('label'); } },
    { t: 'Organizza un walk-in', s: 'Scegli giorno e orari: il tuo puntino lampeggia e i clienti della zona ricevono un avviso.',
      go: () => { role('studio'); mtab('home'); sheet('full'); }, at: () => $('#panel .wk-new'), click: true },
    { t: 'Agenda e richieste', s: 'Nell\'agenda gestisci appuntamenti, giorni chiusi e guest. Le richieste dei clienti arrivano qui.',
      go: () => { role('studio'); mtab('agenda'); sheet('full'); }, at: () => $('#panel [data-t="agenda"]') },
    { t: 'Pubblica le foto', s: 'Pubblica i tuoi lavori con artista e stile: finiscono nella tua scheda e sulla mappa.',
      go: () => { role('studio'); mtab('pub'); sheet('full'); }, at: () => $('#panel .drop') },
    { t: 'Tatuatori e piercer', s: 'Aggiungi i resident e i piercer che lavorano con te, ognuno con il suo profilo.',
      go: () => { role('studio'); mtab('art'); sheet('full'); }, at: () => $('#panel form[data-form="addArtist"]') },
    { t: 'La tua scheda', s: 'Scrivi la descrizione, gli hashtag dei tuoi stili e gli orari di apertura.',
      go: () => { role('studio'); mtab('card'); sheet('full'); }, at: () => $('#panel input[name="tags"]') },
    { t: 'Il contest', s: 'Quando si apre un contest il bottone lampeggia. Tocca una foto per iscriverla: fino a due per tatuatore.',
      go: () => { role('studio'); IM.go('contest', { id: 'ct-demo-jap' }); sheet('full'); }, at: () => $('#panel [data-a="ctToggle"]'), click: true },
    { t: 'Battaglie e corona', s: 'I clienti votano con le battaglie navali, a foto anonime. Chi vince ha la corona sulla mappa.',
      go: () => { role('studio'); IM.go('contest', { id: 'ct-demo-fine' }); sheet('full'); }, at: () => $('#panel .ct-podium') },
    { t: 'I dobloni dei clienti', s: 'I clienti ti regalano dobloni sulle foto. Qui vedi quanti ne hai ricevuti.',
      go: () => { role('studio'); mtab('home'); sheet('full'); }, at: () => $('#panel .kpis') },
    { t: 'I fornitori', s: 'Solo voi tatuatori vedete i negozi di materiale, in «Fornitori».',
      go: () => { role('studio'); root('explore'); sheet('peek'); }, at: () => $('#chips .shops-chip'), click: true },
    { t: 'Il QR del tuo studio', s: 'Stampa il QR e mettilo in negozio: i clienti che lo inquadrano entrano in InkyRoad, e chi porta più clienti ha più visibilità.',
      go: () => { role('studio'); mtab('qr'); sheet('full'); }, at: () => $('#panel .qr-showbtn') },
    { t: 'Posti liberi e flash', s: 'Hai un buco in agenda o un flash da fare? Pubblicalo e i clienti della zona lo trovano subito.',
      go: () => { role('studio'); clearFilters(); root('explore'); sheet('peek'); }, at: () => byText('#chips .chip', /Posti liberi/) },
    { t: 'L\'Isola del Tesoro', s: 'Il mercatino dell\'usato tra tatuatori: vendi e compri attrezzatura. Ogni annuncio lo controlla un moderatore.',
      go: () => { role('studio'); clearFilters(); root('explore'); sheet('peek'); }, at: () => $('#chips .is-chip') },
    { t: 'Il diario del guest', s: 'Se fai il guest hai il Diario di rotta: dove sei, giorno per giorno.',
      go: () => { role('guest'); root('explore'); sheet('peek'); }, at: () => $('.rt-pill'), click: true },
    { t: 'Serve aiuto?', s: 'Se qualcosa non funziona apri un ticket. Registrati come Tatuatore: ci vediamo sulla mappa! ⚓',
      go: () => { role('studio'); mtab('tk'); sheet('full'); }, at: () => $('#panel [data-a="newTicket"]') }
  ];

  // presentazione uguale per tutti (apre ogni video)
  const INTRO = [
    { t: 'Benvenuto in InkyRoad', s: 'La mappa del tesoro dei tatuatori italiani: studi, artisti, guest, convention e materiale, tutto in un\'app.',
      go: () => { role('visitor'); clearFilters(); root('explore'); sheet('peek'); IM.map.home(); } },
    { t: 'Solo studi approvati', s: 'Ogni puntino arancione è uno studio vero, controllato e approvato uno per uno. Niente annunci a caso.',
      go: () => { role('visitor'); root('explore'); sheet('peek'); }, at: mapDot },
    { t: 'Si entra su invito', s: 'InkyRoad cresce col passaparola, come il vecchio mondo del tatuaggio: ti invita uno studio o un amico, con un QR o un link.',
      go: () => { role('studio'); mtab('qr'); sheet('full'); }, at: () => $('#panel .qr-showbtn') },
    { t: 'Un posto per ognuno', s: 'Ci sono i clienti, i tatuatori e i loro studi, i piercer, lo staff, i guest, le scuole, i negozi di materiale e chi organizza le convention.',
      go: () => { role('visitor'); root('me'); sheet('full'); }, at: () => $('#panel [data-a="auth"]') },
    { t: 'I dobloni', s: 'Nell\'app si raccolgono dobloni d\'oro: si regalano ai tatuatori come «mi piace» e servono per votare nei contest.',
      go: () => { role('client'); root('log'); sheet('half'); }, at: () => $('#coin-counter') },
    { t: 'Ora la tua parte', s: 'Adesso ti mostro come funziona InkyRoad per te. ⚓',
      go: () => { role('visitor'); root('explore'); sheet('peek'); IM.map.home(); } }
  ];

  const SCUOLE = [
    { t: 'InkyRoad per le scuole', s: 'Le scuole di tatuaggio entrano su invito di InkyRoad e portano dentro i loro allievi.',
      go: () => { role('visitor'); root('explore'); sheet('peek'); } },
    { t: 'La registrazione', s: 'Con l\'invito la scuola compila i suoi dati: ragione sociale, partita IVA, sede e referente. Poi InkyRoad la approva.',
      go: () => { role('admin'); root('schoolsAdmin'); sheet('full'); }, at: () => $('#panel .sc-card') },
    { t: 'La pagina della scuola', s: 'Nella sua pagina la scuola scrive la scheda, i corsi e i contatti che vedono gli allievi.',
      go: () => { role('school'); mtab('home'); sheet('full'); }, at: () => $('#panel .tabs') },
    { t: 'Classi e QR', s: 'Per ogni classe la scuola crea due QR: uno per gli allievi e uno per gli ex allievi.',
      go: () => { role('school'); mtab('classes'); sheet('full'); }, at: () => $('#panel [data-a="scClass"]') },
    { t: 'L\'allievo entra subito', s: 'Chi inquadra il QR della sua classe entra già verificato, e vede negozi di materiale e Isola del Tesoro.',
      go: () => { IM.setRole('client', { userId: 'u-al1' }); root('me'); sheet('full'); }, at: () => byText('#panel .card, #panel .note', /Allievo|allievo/) },
    { t: 'Per vendere, l\'attestato', s: 'Per vendere sull\'Isola serve l\'attestato da tatuatore: si manda con una foto e InkyRoad lo controlla.',
      go: () => { role('client'); root('me'); sheet('full'); }, at: () => byText('#panel button', /attestato|imparando/i) },
    { t: 'Gli allievi della scuola', s: 'La scuola vede chi è entrato con ogni QR e conferma i suoi allievi. Benvenuti a bordo! ⚓',
      go: () => { role('school'); mtab('stud'); sheet('full'); }, at: () => $('#panel .tabs [data-t="stud"]') }
  ];

  const NEGOZI = [
    { t: 'InkyRoad per i negozi di materiale', s: 'I fornitori di materiale da tatuaggio hanno la loro vetrina, visibile solo ai tatuatori.',
      go: () => { role('visitor'); root('explore'); sheet('peek'); } },
    { t: 'Solo per professionisti', s: 'Clienti e curiosi non vedono i negozi: «Fornitori» compare solo a tatuatori, piercer e allievi verificati.',
      go: () => { role('studio'); root('explore'); sheet('peek'); }, at: () => $('#chips .shops-chip'), click: true },
    { t: 'Il catalogo', s: 'Il negozio carica i prodotti in un attimo: foto, prezzo e categoria. Inchiostri, cartucce, aghi, macchinette.',
      go: () => { role('shop'); root('me'); sheet('full'); }, at: () => $('#panel [data-a="prNew"]') },
    { t: 'Le offerte lampeggiano', s: 'Quando un prodotto va in offerta, i tatuatori lo vedono lampeggiare: lo sconto si nota subito.',
      go: () => { role('studio'); root('shops'); sheet('full'); }, at: () => $('#panel .pr-deal, #panel .deal, #panel .card') },
    { t: 'L\'ordine', s: 'Il tatuatore manda la richiesta d\'ordine dall\'app, e il negozio la riceve con i contatti per chiudere la vendita.',
      go: () => { role('shop'); root('me'); sheet('full'); }, at: () => $('#panel .kpis') || $('#panel .tabs') },
    { t: 'L\'Isola del Tesoro', s: 'C\'è anche l\'Isola: il mercatino dell\'usato tra tatuatori. Ogni annuncio lo approva un moderatore.',
      go: () => { role('studio'); root('explore'); sheet('peek'); }, at: () => $('#chips .is-chip'), click: true },
    { t: 'Buoni affari! ⚓', s: 'Chi vende si prende la responsabilità di quello che vende. InkyRoad fa incontrare negozi e tatuatori.',
      go: () => { role('shop'); root('me'); sheet('full'); } }
  ];

  const ALTRI = [
    { t: 'Convention, piercer, staff e guest', s: 'Ecco gli altri ruoli di InkyRoad: chi organizza le convention, i piercer, lo staff degli studi e i guest artist.',
      go: () => { role('visitor'); root('explore'); sheet('peek'); } },
    { t: 'Le tattoo convention', s: 'Le convention compaiono sulla mappa con la tenda. Chi organizza pubblica date, artisti con le foto e la mappa degli stand.',
      go: () => { role('client'); root('explore'); sheet('peek'); }, at: () => $('.cv-fab'), click: true },
    { t: 'La pagina dell\'organizzatore', s: 'L\'organizzatore crea la convention, aggiunge i tatuatori e disegna gli stand. InkyRoad la approva prima che esca.',
      go: () => { role('organizer'); root('me'); sheet('full'); }, at: () => $('#panel [data-a="cvNew"]') || $('#panel .tabs') },
    { t: 'I piercer', s: 'I piercer hanno il loro profilo, legato allo studio dove lavorano: agenda, foto e richieste dei clienti.',
      go: () => { role('piercer'); mtab('home'); sheet('full'); }, at: () => $('#panel .tabs') },
    { t: 'Lo staff dello studio', s: 'Il titolare invita shop manager e assistenti, e decide cosa può fare ognuno: agenda, messaggi, foto.',
      go: () => { role('studio'); mtab('staff'); sheet('full'); }, at: () => $('#panel [data-a="stInvite"]') },
    { t: 'I guest artist', s: 'Il guest ha il Diario di rotta: le sue tappe in giro per l\'Italia, unite da una rotta tratteggiata sulla mappa.',
      go: () => { role('guest'); root('explore'); sheet('peek'); }, at: () => $('.rt-pill'), click: true },
    { t: 'Ci vediamo sulla mappa! ⚓', s: 'Ogni ruolo ha la sua pagina, e InkyRoad approva tutti prima che compaiano. Buon viaggio!',
      go: () => { role('visitor'); root('explore'); sheet('peek'); IM.map.home(); } }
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
    cap.querySelector('.tr-badge').textContent = `Tour ${NAMES[PATH] || ''} · ${i + 1} di ${steps.length}`;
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
    const t0 = Date.now(); IM.tourLog[i] = t0;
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
    if (VIDEO && DUR[i]) await wait(Math.max(300, t0 + DUR[i] * 1000 - Date.now()), tk);
    else await wait(Math.max(4200, st.s.length * 62), tk);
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
    IM.tourLog.end = Date.now();
    if (VIDEO) document.title = 'LOG:' + IM.tourLog.join(',') + ',' + IM.tourLog.end; // per sincronizzare la voce del video
    cap.querySelector('.tr-s').innerHTML = VIDEO ? 'Provala sul telefono: <b>inkmaptattoo.github.io/inkmap</b>' : `<span class="tr-endbtns"><button class="btn primary sm" data-tr="again">↺ Rivedilo</button><button class="btn sm" data-tr="other">Guarda il tour ${PATH === 'clienti' ? 'per i tatuatori' : 'per i clienti'}</button><button class="btn sm" data-tr="close">Chiudi</button></span>`;
    cap.querySelector('.tr-prog i').style.width = '100%';
  };

  // per le prove: a che passo siamo e saltare a un passo
  IM.tourState = () => ({ idx, n: steps.length, t: steps[idx] && steps[idx].t, target: found, paused });
  IM.tourGo = (i) => play(i);
  // il testo che la voce legge in ogni passo
  const SAY = (st) => (st.t + (/[.!?]$/.test(st.t) ? ' ' : '. ') + st.s.replace(' Puoi mettere in pausa quando vuoi.', '')).replace(/[«»#⚓]/g, '').replace(/\s+/g, ' ').trim();
  const BY = () => ({ clienti: CLIENTI, tatuatori: TATUATORI, intro: INTRO, scuole: SCUOLE, negozi: NEGOZI, altri: ALTRI })[PATH] || CLIENTI;
  IM.tourVoice = () => BY().map(SAY);

  document.addEventListener('DOMContentLoaded', () => {
    // parte dopo IM.start (registrato prima di questo): la demo è già pronta
    setTimeout(() => {
      S.game.onboarded = true; IM.soundOn = false; S.game.sound = false;
      document.documentElement.classList.add('in-tour');
      steps = BY();
      pickStudio();
      build();
      if (VIDEO) document.documentElement.classList.add('tour-video');
      if (VIDEO) { caption(steps[0], 0); setTimeout(() => play(0), 4000); } else play(0);
    }, 600);
  });
})();
