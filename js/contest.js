/* InkyRoad · Contest tra tatuatori con battaglie navali.
   - Lo staff lancia un contest su uno stile (es. #blackwork) dalla Plancia: iscrizioni, poi voto, poi vincitore.
   - I tatuatori ricevono l'avviso (un bottone lampeggia) e iscrivono fino a 2 foto; lo staff le approva.
   - Si vota con le battaglie navali: due navi, due tatuaggi anonimi sulle vele. Tocchi la vela più bella,
     la tua nave spara e l'altra affonda. Le coppie sono a caso: un amico non può puntare su una foto.
   - Votano gli account con almeno 7 giorni (online lo controlla il database), 60 battaglie al giorno.
   - A votazioni chiuse: podio, corona sul puntino dello studio vincitore per 7 giorni.
   Online i voti li tiene il database (tabella duels, funzioni contest_vote / contest_board): vedi supabase/contest.sql. */
(function () {
  const IM = window.IM, S = IM.S, h = IM.h;
  const CT = IM.ct = {};
  const D = () => S.data;
  const online = () => !!(IM.cloud && IM.cloud.on);
  const MAX_DAY = 60, MAX_ENTRIES = 2;
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const add = (day, n) => { const d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  const today = () => IM.today();
  const WEEK = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
  const dayW = (day) => WEEK[new Date(day + 'T12:00:00').getDay()] + ' ' + IM.fmtDay(day);
  const isStaff = () => IM.role() === 'admin';

  /* ---------- dati ---------- */
  const list = () => (D().contests || (D().contests = []));
  const entries = () => (D().entries || (D().entries = []));
  CT.get = (id) => list().find((c) => c.id === id);
  CT.phase = (c) => {
    if (!c || c.status === 'cancelled') return 'off';
    const t = today();
    if (t <= c.submitUntil) return 'iscrizioni';
    // iscrizioni chiuse con meno tatuatori del minimo: niente battaglie finché lo staff non allunga o annulla
    if ((c.minArtists || 0) > CT.artistsIn(c)) return 'pochi';
    if (t < c.voteFrom) return 'attesa';
    if (t <= c.voteUntil) return 'voto';
    return 'finito';
  };
  CT.all = () => list().filter((c) => c.status !== 'cancelled').sort((a, b) => (b.voteFrom || '').localeCompare(a.voteFrom || ''));
  CT.entriesOf = (cid, approvedOnly) => entries().filter((e) => e.contestId === cid && (!approvedOnly || e.status === 'approved') && IM.work(e.workId));
  // quanti tatuatori diversi hanno almeno una foto approvata
  CT.artistsIn = (c) => new Set(CT.entriesOf(c.id, true).map((e) => e.artistId || e.studioId || e.uid)).size;
  CT.MIN = 6;
  // il contest da mostrare adesso: prima uno in votazione, poi uno con le iscrizioni aperte, poi l'ultimo finito da meno di 7 giorni
  CT.current = () => {
    const all = CT.all();
    // un tatuatore vede prima il contest a cui può ancora iscriversi
    const toEnter = CT.canEnter() ? all.find((c) => CT.phase(c) === 'iscrizioni' && !CT.myEntries(c.id).length) : null;
    return toEnter || all.find((c) => CT.phase(c) === 'voto')
      || all.filter((c) => ['iscrizioni', 'attesa'].includes(CT.phase(c))).sort((a, b) => a.voteFrom.localeCompare(b.voteFrom))[0]
      || all.find((c) => CT.phase(c) === 'finito' && add(c.voteUntil, 7) >= today() && c.podium && c.podium.length)
      || null;
  };
  CT.pendingCount = () => entries().filter((e) => e.status === 'pending' && CT.get(e.contestId) && CT.phase(CT.get(e.contestId)) !== 'finito').length;

  // vincitori recenti: corona per 7 giorni dalla fine
  const winners = () => CT.all().filter((c) => CT.phase(c) === 'finito' && c.podium && c.podium[0] && add(c.voteUntil, 7) >= today());
  CT.crownOf = (sid) => { const c = winners().find((x) => x.podium[0].studioId === sid); return c ? c.tag : ''; };
  CT.crownWork = (wid) => { const c = winners().find((x) => x.podium[0].workId === wid); return c ? c.tag : ''; };

  /* ---------- chi può fare cosa ---------- */
  const mine = () => {
    const s = IM.myStudio(), a = IM.myArtist();
    return { s, a, works: s ? IM.worksOf(s.id) : a ? IM.worksOfArtist(a.id) : [] };
  };
  CT.canEnter = () => { const m = mine(); return !!(m.s || m.a); };
  const isMine = (e) => { const m = mine(); return (m.s && e.studioId === m.s.id) || (m.a && e.artistId === m.a.id) || (e.uid && e.uid === IM.userId()); };
  CT.myEntries = (cid) => entries().filter((e) => e.contestId === cid && isMine(e));
  // giorni di vita dell'account (online): per votare ne servono 7
  const ageDays = () => {
    if (!online() || isStaff()) return 99;
    const p = IM.cloud.profile; if (!p || !p.created_at) return 0;
    return (Date.now() - new Date(p.created_at).getTime()) / 86400000;
  };
  CT.voteBlock = () => {
    if (IM.role() === 'visitor') return 'account';
    const a = ageDays();
    if (a < 7) { const p = IM.cloud.profile; return 'eta:' + add(iso(new Date(p && p.created_at ? p.created_at : Date.now())), 7); }
    return '';
  };

  /* ---------- annuncio ai tatuatori e avvisi ---------- */
  const notifyCrew = (text) => {
    const ids = new Set();
    IM.visibleStudios().forEach((s) => { if (s.ownerId) ids.add(s.ownerId); });
    D().artists.forEach((a) => { if (a.guest && a.userId && a.status === 'approved') ids.add(a.userId); });
    ids.forEach((u) => IM.notify(u, text));
  };
  const SEEN = 'inkmap.ctSeen';
  const seenToday = (k) => { try { const v = JSON.parse(localStorage.getItem(SEEN) || 'null'); return !!(v && v.day === today() && v.k.includes(k)); } catch (e) { return false; } };
  const markSeen = (k) => { try { let v = JSON.parse(localStorage.getItem(SEEN) || 'null'); if (!v || v.day !== today()) v = { day: today(), k: [] }; v.k.push(k); localStorage.setItem(SEEN, JSON.stringify(v)); } catch (e) { /* niente */ } };
  CT.check = () => {
    if (IM.tourMode) return;
    proclaimDue();
    const c = CT.current(); if (!c) return;
    const ph = CT.phase(c), key = c.id + ':' + ph;
    if (seenToday(key)) return;
    if (ph === 'iscrizioni' && CT.canEnter() && !CT.myEntries(c.id).length) {
      markSeen(key);
      IM.toast(`🏆 <b>Contest ${IM.esc(c.tag)} aperto!</b> Iscrivi le tue foto entro ${dayW(c.submitUntil)}.`, 'trophy');
    } else if (ph === 'voto') {
      markSeen(key);
      IM.toast(`⚔️ <b>Battaglia navale ${IM.esc(c.tag)}:</b> vota il tatuaggio più bello!`, 'trophy');
    }
  };

  /* ---------- chip, riquadro in Esplora, corona sulla scheda ---------- */
  CT.chip = () => {
    const c = CT.current(); if (!c) return '';
    const ph = CT.phase(c);
    if (ph === 'voto') return `<button class="chip spec ct-chip hot" data-a="ctOpen" data-id="${c.id}">${IM.ico('trophy')} Vota ${IM.esc(c.tag)}</button>`;
    if (ph === 'iscrizioni' && CT.canEnter()) return `<button class="chip spec ct-chip ${CT.myEntries(c.id).length ? '' : 'hot'}" data-a="ctOpen" data-id="${c.id}">${IM.ico('trophy')} Contest ${IM.esc(c.tag)}</button>`;
    if (ph === 'finito') return `<button class="chip spec ct-chip" data-a="ctOpen" data-id="${c.id}">👑 Vincitore ${IM.esc(c.tag)}</button>`;
    return '';
  };
  CT.banner = () => {
    const c = CT.current(); if (!c) return '';
    const ph = CT.phase(c), n = CT.entriesOf(c.id, true).length;
    let t = '', s = '', b = '', hot = false;
    if (ph === 'voto') { hot = true; t = `Battaglia navale ${IM.esc(c.tag)}`; s = `${n} tatuaggi anonimi in gara. Tocca la vela più bella e affonda l'altra nave! Si vota fino a ${dayW(c.voteUntil)}.`; b = '⚔️ Vota ora'; }
    else if (ph === 'iscrizioni' && CT.canEnter()) { const my = CT.myEntries(c.id).length; hot = !my; t = `Contest ${IM.esc(c.tag)}: iscrizioni aperte`; s = my ? `Hai ${my} ${my === 1 ? 'foto' : 'foto'} in gara. Si vota da ${dayW(c.voteFrom)}.` : `Iscrivi fino a ${MAX_ENTRIES} foto ${IM.esc(c.tag)} entro ${dayW(c.submitUntil)}. Il vincitore ha la corona sulla mappa per una settimana.`; b = my ? 'Le mie foto in gara' : '🏆 Partecipa'; }
    else if (ph === 'iscrizioni' || ph === 'attesa') { t = `Contest ${IM.esc(c.tag)} in arrivo`; s = `I tatuatori stanno preparando le foto. Le battaglie navali iniziano ${dayW(c.voteFrom)}: torna a votare!`; b = 'Scopri di più'; }
    else if (ph === 'finito') { const p = c.podium[0], a = IM.artist(p.artistId), st = IM.studio(p.studioId); t = `👑 Ha vinto il contest ${IM.esc(c.tag)}`; s = `${IM.esc(a ? a.name : 'Un tatuatore')}${st ? ' di ' + IM.esc(st.name) : ''}. Guarda il podio!`; b = 'Vedi il podio'; }
    if (!t) return '';
    return `<div class="ct-banner ${hot ? 'hot' : ''}"><span class="ct-trophy">${ph === 'finito' ? '👑' : '🏆'}</span><div><b>${t}</b><small>${s}</small><button class="btn ${hot ? 'primary' : ''} sm" data-a="ctOpen" data-id="${c.id}">${b}</button></div></div>`;
  };
  CT.studioBadge = (sid) => { const t = CT.crownOf(sid); return t ? `<div class="note ct-note">👑 <span>Vincitore del contest <b>${IM.esc(t)}</b>!</span></div>` : ''; };

  IM.A.ctOpen = (el) => { IM.closeModal(); IM.go('contest', { id: el.dataset.id }); };

  /* ---------- classifica ---------- */
  const score = (r) => (r.w + 1) / (r.n + 2); // vittorie su battaglie, con un piccolo correttivo per chi ne ha fatte poche
  const boardLocal = (cid) => {
    const rows = {};
    CT.entriesOf(cid, true).forEach((e) => { rows[e.id] = { e, w: 0, n: 0 }; });
    (D().duels || []).filter((d) => d.contestId === cid).forEach((d) => {
      [d.a, d.b].forEach((x) => { if (rows[x]) rows[x].n++; });
      if (rows[d.winner]) rows[d.winner].w++;
    });
    return Object.values(rows);
  };
  const boardCache = {};
  CT.board = async (cid) => {
    let rows;
    if (online()) {
      const res = await IM.cloud.ctBoard(cid);
      if (!res) return null;
      const byId = {}; CT.entriesOf(cid, true).forEach((e) => { byId[e.id] = e; });
      rows = res.filter((r) => byId[r.entry_id]).map((r) => ({ e: byId[r.entry_id], w: r.n_wins, n: r.n_duels }));
    } else rows = boardLocal(cid);
    rows.sort((a, b) => score(b) - score(a) || b.n - a.n);
    boardCache[cid] = rows;
    return rows;
  };
  // a votazioni chiuse lo staff (o la demo) proclama il podio: resta salvato nel contest e lo vedono tutti
  let proclaiming = false;
  const proclaim = async (c) => {
    if (proclaiming || c.podium) return;
    proclaiming = true;
    try {
      const rows = await CT.board(c.id);
      if (!rows) return;
      c.podium = rows.slice(0, 3).filter((r) => r.n > 0).map((r) => ({ entryId: r.e.id, workId: r.e.workId, studioId: r.e.studioId || null, artistId: r.e.artistId || null, w: r.w, n: r.n, pct: Math.round(r.w / Math.max(1, r.n) * 100) }));
      c.proclaimedAt = Date.now();
      c.podium.forEach((p, i) => {
        const st = p.studioId ? IM.studio(p.studioId) : null, ar = p.artistId ? IM.artist(p.artistId) : null;
        const to = (st && st.ownerId) || (ar && ar.userId);
        if (to) IM.notify(to, i === 0 ? `👑 Hai vinto il contest ${c.tag}! Corona sulla mappa per una settimana.` : `🏆 Sei ${i + 1}° nel contest ${c.tag}. Bravo!`);
      });
      IM.save();
      IM.applyFilters(); IM.renderChips(); IM.refresh();
    } finally { proclaiming = false; }
  };
  const proclaimDue = () => {
    if (online() && !isStaff()) return;
    CT.all().filter((c) => CT.phase(c) === 'finito' && !c.podium).forEach((c) => { proclaim(c); });
  };

  /* ---------- pagina del contest ---------- */
  const PH = { iscrizioni: ['Iscrizioni aperte', 'orange'], attesa: ['Si vota presto', 'blue'], voto: ['Si vota!', 'red'], finito: ['Concluso', 'grey'], pochi: ['Pochi iscritti', 'grey'], off: ['Annullato', 'grey'] };
  const tile = (w, extra = '', attrs = '') => `<span class="ct-tile" ${attrs} style="--bg:${w.img ? '#d8c7a6' : IM.art.tattooBg(w)}">${IM.art.tattoo(w)}${extra}</span>`;
  const whoOf = (x) => { const a = x.artistId ? IM.artist(x.artistId) : null, s = x.studioId ? IM.studio(x.studioId) : null; return { a, s, name: a ? a.name : s ? s.name : 'Tatuatore', place: s ? s.name + ' · ' + s.city : 'Guest artist' }; };

  IM.V.contest = {
    render({ id }) {
      const c = CT.get(id);
      if (!c) return { title: 'Contest', icon: 'trophy', html: h.empty('Questo contest non c\'è più.', 'trophy') };
      const ph = CT.phase(c), [pl, pk] = PH[ph];
      const inGame = CT.entriesOf(c.id, true);
      let html = `<div class="ct-head"><span class="ct-trophy big">${ph === 'finito' ? '👑' : '🏆'}</span><div><h2 class="pirate">Contest ${IM.esc(c.tag)}</h2>${h.pill(pl, pk)} ${h.pill(inGame.length + ' in gara')}</div></div>
        <div class="ct-dates"><span><small>Iscrizioni</small><b>fino a ${dayW(c.submitUntil)}</b></span><span><small>Battaglie</small><b>${c.voteFrom === c.voteUntil ? dayW(c.voteFrom) : dayW(c.voteFrom) + ' – ' + dayW(c.voteUntil)}</b></span><span><small>Vincitore</small><b>${dayW(add(c.voteUntil, 1))}</b></span></div>`;

      if (ph === 'voto') {
        const block = CT.voteBlock();
        html += `<div class="ct-sea-cta"><b>⚔️ Battaglia navale</b><small>Due navi, due tatuaggi anonimi. Tocca la vela che ti piace di più: la tua nave spara e l'altra affonda!</small>`;
        if (block === 'account') html += `<button class="btn primary big block" data-a="auth">Crea un account per votare</button>`;
        else if (block.startsWith('eta:')) html += `<p class="ct-wait">Il tuo account è nuovo: potrai votare da <b>${dayW(block.slice(4))}</b>. Così i voti restano onesti.</p>`;
        else if (inGame.filter((e) => !isMine(e)).length < 2) html += `<p class="ct-wait">Servono almeno due foto in gara (non tue) per iniziare.</p>`;
        else html += `<button class="btn primary big block ct-go" data-a="ctBattle" data-id="${c.id}">⚔️ Inizia la battaglia</button>`;
        html += `</div>`;
      }
      if (ph === 'finito') {
        const pod = c.podium || [];
        html += h.sec(IM.ico('trophy') + ' Il podio');
        html += pod.length ? `<div class="ct-podium">${pod.map((p, i) => { const w = IM.work(p.workId), x = whoOf(p); return `<button class="ct-pod p${i + 1}" data-a="${w ? 'work' : 'studio'}" data-id="${w ? w.id : p.studioId}"><i class="ct-medal">${['🥇', '🥈', '🥉'][i]}</i>${w ? tile(w) : ''}<b>${IM.esc(x.name)}</b><small>${IM.esc(x.place)}</small><small class="ct-pct">${p.pct}% delle battaglie vinte</small></button>`; }).join('')}</div>`
          : (isStaff() || !online() ? h.empty('Sto calcolando il podio…', 'trophy') : h.empty('Il podio arriva a breve: lo staff lo sta proclamando.', 'trophy'));
      }
      if (c.minArtists) {
        const na = CT.artistsIn(c);
        if (ph === 'pochi') html += `<div class="note orange">${IM.ico('info')} <span><b>Servono almeno ${c.minArtists} tatuatori</b>: per ora ne sono in gara ${na}. Le battaglie partono quando si arriva al minimo.</span></div>` + (isStaff() ? `<div class="row-btns"><button class="btn primary" data-a="ctExtend" data-id="${c.id}">${IM.ico('calendar')} Allunga le iscrizioni di 4 giorni</button></div>` : '');
        else if (ph === 'iscrizioni') html += `<p class="muted small">Si parte con almeno <b>${c.minArtists} tatuatori</b> in gara (ora ${na}).</p>`;
      }
      if ((ph === 'iscrizioni' || ph === 'attesa') && !CT.canEnter()) html += `<div class="note blue">${IM.ico('calendar')} <span>Le battaglie navali iniziano <b>${dayW(c.voteFrom)}</b>: torna a votare il tatuaggio più bello!</span></div>`;

      if (CT.canEnter() && ph !== 'finito') {
        const m = mine(), my = CT.myEntries(c.id);
        const open = ph === 'iscrizioni';
        html += h.sec('Le tue foto in gara', `<small class="muted">${my.filter((e) => e.status !== 'rejected').length}/${MAX_ENTRIES}</small>`);
        if (open) html += `<p class="muted">Tocca una foto per iscriverla (o ritirarla). Lo staff la controlla prima delle battaglie. Durante il voto le foto sono anonime.</p>`;
        else html += `<p class="muted">Le iscrizioni sono chiuse.</p>`;
        if (!m.works.length) html += h.empty('Non hai ancora foto pubblicate.', 'camera', isStaff() ? '' : `<button class="btn primary" data-a="mtabGo" data-t="pub">${IM.ico('upload')} Pubblica una foto</button>`);
        else {
          const ST = { pending: ['In attesa', 'orange'], approved: ['In gara', 'green'], rejected: ['Rifiutata', 'red'] };
          const shown = open ? m.works.slice(0, 30) : m.works.filter((w) => my.some((e) => e.workId === w.id));
          html += `<div class="ct-grid">${shown.map((w) => { const e = my.find((x) => x.workId === w.id); return `<button class="ct-pick ${e ? 'on ' + e.status : ''}" ${open ? `data-a="ctToggle" data-cid="${c.id}" data-w="${w.id}"` : 'disabled'}>${tile(w, e ? `<i class="ct-st">${h.pill(ST[e.status][0], ST[e.status][1])}</i>` : (w.tag ? `<i class="ct-tag">${IM.esc(w.tag)}</i>` : ''))}</button>`; }).join('')}</div>`;
        }
      }

      html += h.sec('Come funziona');
      html += `<ul class="ct-rules"><li>🕵️ Durante il voto le foto sono <b>anonime</b>: i nomi si scoprono alla fine.</li><li>⚔️ Le sfide sono a coppie <b>a caso</b>: non si può puntare su una foto.</li><li>⏳ Votano gli account con almeno <b>7 giorni</b>, fino a ${MAX_DAY} battaglie al giorno.</li><li>🪙 Ogni battaglia ti fa guadagnare un doblone.</li><li>👑 Il vincitore ha la <b>corona sulla mappa</b> per una settimana.</li></ul>`;

      if (isStaff()) html += staffBlock(c, ph);
      return { title: 'Contest', icon: 'trophy', html };
    },
    after({ id }) {
      const c = CT.get(id);
      if (c && CT.phase(c) === 'finito' && !c.podium && (isStaff() || !online())) proclaim(c);
      if (c && isStaff() && CT.phase(c) !== 'iscrizioni') loadBoard(c.id);
    }
  };
  IM.A.mtabGo = (el) => { S.ui.mtab = el.dataset.t; IM.root('me'); };

  // parte riservata allo staff: foto da approvare, classifica in tempo reale, annulla
  const staffBlock = (c, ph) => {
    const all = CT.entriesOf(c.id, false);
    const pend = all.filter((e) => e.status === 'pending');
    let html = `<div class="ct-staff">${h.sec('🛠 Gestione (solo staff)', `<small class="muted">${all.length} iscritte</small>`)}`;
    html += pend.length ? `<div class="list">${pend.map((e) => { const w = IM.work(e.workId), x = whoOf(e); return `<div class="card row-card plain ct-pend">${w ? tile(w, '', `data-a="work" data-id="${w.id}" role="button"`) : ''}<span><b>${IM.esc(x.name)}</b><small>${IM.esc(x.place)}</small></span><span class="ct-acts"><button class="btn sm primary" data-a="ctApprove" data-id="${e.id}">${IM.ico('check')}</button><button class="btn sm" data-a="ctReject" data-id="${e.id}" aria-label="Rifiuta">✕</button></span></div>`; }).join('')}</div>` : `<p class="muted">Nessuna foto da approvare.</p>`;
    const ok = all.filter((e) => e.status === 'approved');
    if (ok.length) html += `<p class="muted">In gara: ${ok.length} foto. Puoi toglierne una toccando ✕.</p><div class="ct-grid sm">${ok.map((e) => { const w = IM.work(e.workId); return w ? `<span class="ct-pick on approved">${tile(w)}<button class="ct-rm" data-a="ctReject" data-id="${e.id}" aria-label="Togli dalla gara">✕</button></span>` : ''; }).join('')}</div>`;
    if (ph !== 'iscrizioni') html += `${h.sec('Classifica', `<small class="muted">${ph === 'finito' ? 'finale' : 'parziale: la vedi solo tu'}</small>`)}<div id="ct-board">${boardHTML(boardCache[c.id])}</div>`;
    if (ph === 'finito') html += `<button class="btn block" data-a="ctReproclaim" data-id="${c.id}">${IM.ico('replay')} Ricalcola il podio</button>`;
    html += `<button class="btn block ghost danger" data-a="ctCancelAsk" data-id="${c.id}">${IM.ico('trash')} Annulla il contest</button></div>`;
    return html;
  };
  const boardHTML = (rows) => {
    if (!rows) return `<p class="muted">Carico la classifica…</p>`;
    if (!rows.length) return `<p class="muted">Ancora nessuna battaglia.</p>`;
    return `<div class="ct-board">${rows.slice(0, 15).map((r, i) => { const w = IM.work(r.e.workId), x = whoOf(r.e); return `<div class="ct-row"><b class="ct-pos">${i + 1}</b>${w ? tile(w) : ''}<span><b>${IM.esc(x.name)}</b><small>${r.w} vinte su ${r.n} battaglie</small></span><em>${r.n ? Math.round(r.w / r.n * 100) : 0}%</em></div>`; }).join('')}</div>`;
  };
  const loadBoard = async (cid) => {
    const rows = await CT.board(cid);
    const el = document.getElementById('ct-board');
    if (el) el.innerHTML = boardHTML(rows || []);
  };

  /* ---------- azioni ---------- */
  IM.A.ctToggle = (el) => {
    const c = CT.get(el.dataset.cid), w = IM.work(el.dataset.w);
    if (!c || !w || CT.phase(c) !== 'iscrizioni') return;
    const arr = entries(), i = arr.findIndex((e) => e.contestId === c.id && e.workId === w.id);
    if (i >= 0) { arr.splice(i, 1); IM.sfx('click'); IM.toast('Foto ritirata dal contest.', 'trophy'); }
    else {
      const same = arr.filter((e) => e.contestId === c.id && e.status !== 'rejected' && (e.artistId || null) === (w.artistId || null) && (e.studioId || null) === (w.studioId || null)).length;
      if (same >= MAX_ENTRIES) { IM.toast(`Ogni tatuatore può iscrivere al massimo ${MAX_ENTRIES} foto.`, 'info'); return; }
      arr.push({ id: IM.uid('en'), contestId: c.id, workId: w.id, studioId: w.studioId || null, artistId: w.artistId || null, uid: IM.userId(), status: 'pending', t: Date.now() });
      if (!online()) IM.notify('u-admin', `🏆 Nuova foto iscritta al contest ${c.tag}: da approvare.`);
      IM.sfx('pop'); IM.toast(`Foto iscritta al contest <b>${IM.esc(c.tag)}</b>! Lo staff la controlla a breve.`, 'trophy');
    }
    IM.save(); IM.refresh(); IM.renderChips();
  };
  const setStatus = (id, st) => {
    const e = entries().find((x) => x.id === id); if (!e) return;
    e.status = st;
    const c = CT.get(e.contestId), w = IM.work(e.workId);
    const s = e.studioId ? IM.studio(e.studioId) : null, a = e.artistId ? IM.artist(e.artistId) : null;
    const to = (s && s.ownerId) || (a && a.userId) || e.uid;
    if (to && c) IM.notify(to, st === 'approved' ? `✅ La tua foto è in gara nel contest ${c.tag}!` : `La tua foto non è stata ammessa al contest ${c.tag}.`);
    IM.save(); IM.refresh();
    IM.toast(st === 'approved' ? 'Foto ammessa in gara.' : 'Foto tolta dalla gara.', st === 'approved' ? 'check' : 'info');
    void w;
  };
  IM.A.ctApprove = (el) => setStatus(el.dataset.id, 'approved');
  IM.A.ctReject = (el) => setStatus(el.dataset.id, 'rejected');
  IM.A.ctExtend = (el) => {
    const c = CT.get(el.dataset.id); if (!c) return;
    const span = Math.max(0, Math.round((new Date(c.voteUntil + 'T12:00:00') - new Date(c.voteFrom + 'T12:00:00')) / 864e5));
    c.submitUntil = add(today(), 4); c.voteFrom = add(c.submitUntil, 1); c.voteUntil = add(c.voteFrom, span);
    notifyCrew(`🏆 Contest ${c.tag}: iscrizioni prolungate fino a ${dayW(c.submitUntil)}! Servono almeno ${c.minArtists} tatuatori: iscrivi le tue foto.`);
    IM.save(); IM.renderChips(); IM.sfx('pop'); IM.refresh();
    IM.toast(`Iscrizioni allungate fino a <b>${dayW(c.submitUntil)}</b>. Ho avvisato i tatuatori.`, 'trophy');
  };
  IM.A.ctReproclaim = (el) => { const c = CT.get(el.dataset.id); if (!c) return; c.podium = null; proclaim(c); };
  IM.A.ctCancelAsk = (el) => IM.modal(`<h3>Annullare il contest?</h3><p class="muted">Sparisce dall'app per tutti, con le foto iscritte. Non si può annullare.</p><div class="row-btns"><button class="btn" data-a="closeModal">Tienilo</button><button class="btn primary danger" data-a="ctCancel" data-id="${el.dataset.id}">${IM.ico('trash')} Annulla il contest</button></div>`, { cls: 'narrow' });
  IM.A.ctCancel = (el) => {
    const c = CT.get(el.dataset.id); if (!c) return;
    c.status = 'cancelled';
    const arr = entries(); for (let i = arr.length - 1; i >= 0; i--) if (arr[i].contestId === c.id) arr.splice(i, 1);
    IM.closeModal(); IM.save(); IM.renderChips(); IM.root('me');
    IM.toast('Contest annullato.', 'info');
  };

  /* ---------- Plancia: lanciare un contest ---------- */
  const nextDow = (dow, from) => { let d = from; for (let i = 0; i < 8; i++) { if (new Date(d + 'T12:00:00').getDay() === dow && d > today()) return d; d = add(d, 1); } return add(from, 1); };
  CT.adminTab = () => {
    const sat = nextDow(6, today()), fri = add(sat, -1), sun = add(sat, 1);
    const tags = IM.dataDefs.STYLE_TAGS;
    let html = `<form data-form="ctNew" class="form card pad"><b>🏆 Lancia un contest</b>
      <p class="muted">Tutti i tatuatori ricevono l'avviso e un bottone lampeggia nell'app. Le foto restano anonime durante le battaglie.</p>
      <label class="fld"><span>Stile</span><select name="tag">${tags.map((t) => `<option>${t}</option>`).join('')}</select></label>
      <label class="fld"><span>Iscrizioni fino al</span><input type="date" name="sub" value="${fri}" min="${today()}" required></label>
      <div class="two"><label class="fld"><span>Battaglie dal</span><input type="date" name="from" value="${sat}" required></label><label class="fld"><span>al</span><input type="date" name="to" value="${sun}" required></label></div>
      <label class="fld"><span>Minimo di tatuatori in gara</span><input type="number" name="min" value="${CT.MIN}" min="2" max="60" required></label>
      <button class="btn primary big" type="submit">${IM.ico('trophy')} Lancia il contest</button></form>`;
    const all = CT.all();
    html += h.sec('Contest', `<small class="muted">${all.length}</small>`);
    html += all.length ? `<div class="list">${all.map((c) => { const [pl, pk] = PH[CT.phase(c)]; const pend = CT.entriesOf(c.id).filter((e) => e.status === 'pending').length; return `<button class="card row-card" data-a="ctOpen" data-id="${c.id}"><span class="ct-trophy">${CT.phase(c) === 'finito' ? '👑' : '🏆'}</span><span><b>${IM.esc(c.tag)}</b><small>battaglie ${IM.fmtRange(c.voteFrom, c.voteUntil)} · ${CT.entriesOf(c.id, true).length} in gara${pend ? ` · <b>${pend} da approvare</b>` : ''}</small></span>${h.pill(pl, pk)}</button>`; }).join('')}</div>` : h.empty('Nessun contest ancora: lanciane uno!', 'trophy');
    return html;
  };
  IM.F.ctNew = (f) => {
    const tag = f.tag.value, sub = f.sub.value, from = f.from.value, to = f.to.value, min = Math.max(2, Math.min(60, parseInt(f.min.value, 10) || CT.MIN));
    if (!sub || !from || !to) return IM.toast('Scegli le date.', 'info');
    if (sub < today()) return IM.toast('Le iscrizioni non possono chiudersi nel passato.', 'info');
    if (from <= sub) return IM.toast('Le battaglie iniziano dopo la chiusura delle iscrizioni.', 'info');
    if (to < from) return IM.toast('L\'ultimo giorno di battaglie viene dopo il primo.', 'info');
    if (CT.all().some((c) => c.tag === tag && CT.phase(c) !== 'finito')) return IM.toast(`C'è già un contest ${tag} in corso.`, 'info');
    const c = { id: IM.uid('ct'), tag, submitUntil: sub, voteFrom: from, voteUntil: to, status: 'active', createdAt: Date.now(), podium: null, minArtists: min };
    list().push(c);
    notifyCrew(`🏆 Contest ${tag} aperto! Iscrivi fino a ${MAX_ENTRIES} foto entro ${dayW(sub)}: le battaglie navali iniziano ${dayW(from)} (si parte con almeno ${min} tatuatori).`);
    IM.save(); IM.renderChips(); IM.sfx('pop');
    IM.toast(`Contest <b>${IM.esc(tag)}</b> lanciato! Ho avvisato tutti i tatuatori.`, 'trophy');
    IM.go('contest', { id: c.id });
  };

  /* ---------- la battaglia navale ---------- */
  const HULL = `<svg class="bt-hull" viewBox="0 0 170 74" aria-hidden="true"><path d="M6 16 H164 L146 58 Q85 72 24 58 Z" fill="#8a5a33" stroke="#2b1a10" stroke-width="4" stroke-linejoin="round"/><path d="M12 28 H158" stroke="#2b1a10" stroke-width="3"/><path d="M20 42 Q85 50 150 42" stroke="#6a4224" stroke-width="3" fill="none"/><circle cx="52" cy="36" r="5" fill="#2b1a10"/><circle cx="85" cy="37" r="5" fill="#2b1a10"/><circle cx="118" cy="36" r="5" fill="#2b1a10"/></svg>`;
  let B = null; // stato della battaglia aperta
  const myPairs = (cid) => {
    if (!online()) {
      const me = IM.userId();
      const mineD = (D().duels || []).filter((d) => d.contestId === cid && d.uid === me);
      return { set: new Set(mineD.map((d) => d.a + '|' + d.b)), today: mineD.filter((d) => d.day === today()).length };
    }
    return null;
  };
  // due foto con lo stesso disegno (succede solo con i disegni della demo) non si sfidano
  const look = (e) => { const w = IM.work(e.workId); return w ? (w.img || w.style + '|' + w.motif) : e.id; };
  const pickPair = () => {
    const pool = B.pool;
    let best = null;
    for (let k = 0; k < 60 && !best; k++) {
      const i = Math.floor(Math.random() * pool.length); let j = Math.floor(Math.random() * (pool.length - 1)); if (j >= i) j++;
      const a = pool[i], b = pool[j], key = a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id;
      if (!B.voted.has(key) && look(a) !== look(b)) best = [a, b];
    }
    if (!best) {
      for (let i = 0; i < pool.length && !best; i++) for (let j = i + 1; j < pool.length && !best; j++) {
        const a = pool[i], b = pool[j], key = a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id;
        if (!B.voted.has(key) && look(a) !== look(b)) best = Math.random() < 0.5 ? [a, b] : [b, a];
      }
    }
    return best;
  };
  IM.A.ctBattle = async (el) => {
    const c = CT.get(el.dataset.id); if (!c || CT.phase(c) !== 'voto') return;
    if (IM.role() === 'visitor') { IM.requireAccount('Per votare nelle battaglie serve un account.'); return; }
    const pool = CT.entriesOf(c.id, true).filter((e) => !isMine(e));
    if (pool.length < 2) { IM.toast('Servono almeno due foto in gara per iniziare.', 'info'); return; }
    B = { c, pool, voted: new Set(), today: 0, busy: false, n: 0, timer: null };
    const loc = myPairs(c.id);
    if (loc) { B.voted = loc.set; B.today = loc.today; }
    else {
      const rows = await IM.cloud.ctPairs(c.id);
      (rows || []).forEach((r) => { B.voted.add(r.pa + '|' + r.pb); if (r.pday === today()) B.today++; });
    }
    openBattle();
  };
  const openBattle = () => {
    closeBattle();
    const w = document.createElement('div');
    w.id = 'battle'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Battaglia navale');
    w.innerHTML = `<div class="bt-top"><div><b class="pirate">⚔️ Battaglia ${IM.esc(B.c.tag)}</b><small class="bt-count"></small></div><button class="icon-btn bt-x" aria-label="Chiudi">${IM.ico('x')}</button></div>
      <p class="bt-ask">Quale tatuaggio ti piace di più? <b>Tocca la sua vela!</b></p>
      <div class="bt-sea">
        <div class="bt-waves w1"></div>
        <div class="bt-ship s0"><span class="bt-flag">🏴‍☠️</span><button class="bt-sail" data-side="0" aria-label="Vota il tatuaggio a sinistra"></button><i class="bt-mast"></i>${HULL}</div>
        <div class="bt-ship s1"><span class="bt-flag">🏴‍☠️</span><button class="bt-sail" data-side="1" aria-label="Vota il tatuaggio a destra"></button><i class="bt-mast"></i>${HULL}</div>
        <div class="bt-ball" aria-hidden="true"><i></i></div>
        <div class="bt-boom" aria-hidden="true">💥</div>
        <div class="bt-kraken" aria-hidden="true">🐙</div>
        <div class="bt-waves w2"></div>
      </div>
      <p class="bt-foot">🕵️ Foto anonime: i nomi si scoprono a fine contest.</p>`;
    document.body.appendChild(w);
    document.documentElement.classList.add('battle-open');
    w.querySelector('.bt-x').addEventListener('click', closeBattle);
    w.addEventListener('click', (e) => {
      const sail = e.target.closest('.bt-sail');
      if (sail && !B.busy) { vote(+sail.dataset.side); return; }
      if (B.busy && B.skip) B.skip(); // un tocco durante l'animazione passa subito alla prossima sfida
    });
    nextDuel(true);
  };
  const closeBattle = () => {
    const w = document.getElementById('battle'); if (w) w.remove();
    document.documentElement.classList.remove('battle-open');
    if (B && B.timer) clearTimeout(B.timer);
    if (B && B.n) { IM.refresh(); }
  };
  const countText = () => `Battaglia ${B.n + 1} · oggi ${B.today}/${MAX_DAY}`;
  const nextDuel = (first) => {
    const w = document.getElementById('battle'); if (!w) return;
    B.busy = false; B.skip = null;
    w.querySelectorAll('.bt-ship').forEach((s) => s.classList.remove('sink', 'win', 'in'));
    w.querySelector('.bt-boom').className = 'bt-boom';
    w.querySelector('.bt-ball').className = 'bt-ball';
    if (B.today >= MAX_DAY) return endBattle(`Oggi hai fatto ${MAX_DAY} battaglie: torna domani! ⚓`);
    const pair = pickPair();
    if (!pair) return endBattle('Hai votato tutte le sfide di questo contest. Grazie, capitano! ⚓');
    B.pair = pair;
    w.querySelector('.bt-count').textContent = countText();
    pair.forEach((e, i) => {
      const wk = IM.work(e.workId), sail = w.querySelector(`.bt-ship.s${i} .bt-sail`);
      sail.style.setProperty('--bg', wk.img ? '#d8c7a6' : IM.art.tattooBg(wk));
      sail.innerHTML = IM.art.tattoo(wk);
    });
    if (!first) { void w.offsetWidth; w.querySelectorAll('.bt-ship').forEach((s) => s.classList.add('in')); }
  };
  const endBattle = (msg) => {
    const w = document.getElementById('battle'); if (!w) return;
    w.querySelector('.bt-sea').innerHTML = `<div class="bt-end"><b class="pirate">${msg}</b><small>Hai fatto ${B.n} ${B.n === 1 ? 'battaglia' : 'battaglie'} in questa sessione.</small><button class="btn primary" data-close="1">Torna al contest</button></div>`;
    w.querySelector('.bt-ask').textContent = '';
    w.querySelector('[data-close]').addEventListener('click', closeBattle);
  };
  const vote = async (side) => {
    const w = document.getElementById('battle'); if (!w || !B.pair) return;
    B.busy = true;
    const win = B.pair[side], lose = B.pair[1 - side];
    const key = win.id < lose.id ? win.id + '|' + lose.id : lose.id + '|' + win.id;
    B.voted.add(key);
    // il voto parte subito; l'animazione intanto racconta la battaglia
    let res;
    if (online()) res = IM.cloud.ctVote(B.c.id, win.id, lose.id);
    else {
      const arr = D().duels || (D().duels = []);
      arr.push({ contestId: B.c.id, a: key.split('|')[0], b: key.split('|')[1], winner: win.id, uid: IM.userId(), day: today(), t: Date.now() });
      IM.save();
      res = Promise.resolve({ ok: true, n: B.today + 1 });
    }
    const ws = w.querySelector(`.bt-ship.s${side}`), ls = w.querySelector(`.bt-ship.s${1 - side}`);
    const ball = w.querySelector('.bt-ball'), boom = w.querySelector('.bt-boom'), sea = w.querySelector('.bt-sea').getBoundingClientRect();
    const r0 = ws.getBoundingClientRect(), r1 = ls.getBoundingClientRect();
    ball.style.setProperty('--x0', (r0.left + r0.width / 2 - sea.left) + 'px');
    ball.style.setProperty('--dx', ((r1.left + r1.width / 2) - (r0.left + r0.width / 2)) + 'px');
    boom.style.setProperty('--x', (r1.left + r1.width / 2 - sea.left) + 'px');
    ball.classList.add('fly'); IM.sfx('whoosh');
    let done = false;
    const finish = () => { if (done) return; done = true; clearTimeout(B.timer); B.n++; nextDuel(false); };
    B.skip = finish;
    B.timer = setTimeout(() => {
      boom.classList.add('on'); ls.classList.add('sink'); ws.classList.add('win'); IM.sfx('splash');
      const sr = ws.getBoundingClientRect(); IM.earn(1, { clientX: sr.left + sr.width / 2, clientY: sr.top + 30 });
      if (Math.random() < 0.1) { const k = w.querySelector('.bt-kraken'); k.classList.remove('on'); void k.offsetWidth; k.classList.add('on'); }
      B.timer = setTimeout(finish, 1100);
    }, 520);
    const r = await res;
    if (!r.ok) {
      clearTimeout(B.timer); done = true;
      IM.toast(IM.esc(r.msg || 'Voto non salvato.'), 'info');
      if (/giorni|chiuse|non esiste|60 battaglie/i.test(r.msg || '')) { closeBattle(); IM.refresh(); return; }
      B.n++; nextDuel(false);
      return;
    }
    B.today = r.n;
    const cnt = w.querySelector('.bt-count'); if (cnt) cnt.textContent = countText();
  };

  CT.closeBattle = () => closeBattle();

  /* ---------- dati della demo ---------- */
  CT.seed = (d) => {
    // i contest di prova seguono la data di oggi: li ricreo quando quelli vecchi sono scaduti da più di 7 giorni
    if (d.contests && (d.contests.some((c) => !c.demo) || d.contests.some((c) => c.voteUntil >= add(today(), -7)))) return;
    const t = today();
    d.contests = []; d.entries = []; d.duels = [];
    const used = new Set();
    const pickWorks = (tag, n) => {
      const per = {}, out = [];
      const ws = d.works.filter((w) => !w.sketch && !used.has(w.id) && w.studioId && w.studioId !== 's01');
      const pref = ws.filter((w) => w.tag === tag).concat(ws.filter((w) => w.tag !== tag));
      for (const w of pref) { const k = w.artistId || w.studioId; if ((per[k] || 0) >= 1) continue; per[k] = 1; used.add(w.id); out.push(w); if (out.length >= n) break; }
      return out;
    };
    const mk = (id, tag, sub, from, to, n, pend) => {
      const c = { id, tag, submitUntil: sub, voteFrom: from, voteUntil: to, status: 'active', createdAt: Date.now(), podium: null, demo: true };
      d.contests.push(c);
      pickWorks(tag, n).forEach((w, i) => d.entries.push({ id: id + '-e' + i, contestId: id, workId: w.id, studioId: w.studioId || null, artistId: w.artistId || null, uid: null, status: i < n - pend ? 'approved' : 'pending', t: Date.now() - i * 3600000 }));
      return c;
    };
    // battaglie finte (con un po' di gusto: alcune foto piacciono di più)
    const fakeDuels = (c, k) => {
      const es = d.entries.filter((e) => e.contestId === c.id && e.status === 'approved');
      const like = {}; es.forEach((e) => { like[e.id] = 0.5 + Math.random(); });
      const seen = new Set();
      for (let i = 0; i < k; i++) {
        const a = es[Math.floor(Math.random() * es.length)], b = es[Math.floor(Math.random() * es.length)];
        if (!a || !b || a === b) continue;
        const u = 'u-voto' + (i % 40), key = (a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id);
        if (seen.has(u + key)) continue; seen.add(u + key);
        const win = Math.random() < like[a.id] / (like[a.id] + like[b.id]) ? a : b;
        d.duels.push({ contestId: c.id, a: key.split('|')[0], b: key.split('|')[1], winner: win.id, uid: u, day: c.voteFrom, t: Date.now() });
      }
    };
    fakeDuels(mk('ct-demo-fine', '#fineline', add(t, -5), add(t, -4), add(t, -2), 8, 0), 260);
    fakeDuels(mk('ct-demo-black', '#blackwork', add(t, -1), t, add(t, 1), 10, 0), 120);
    mk('ct-demo-jap', '#japanese', add(t, 4), add(t, 5), add(t, 6), 4, 1);
  };

  CT.init = () => {
    proclaimDue();
    setTimeout(CT.check, 3500);
    setInterval(() => { proclaimDue(); }, 5 * 60000);
  };
})();
