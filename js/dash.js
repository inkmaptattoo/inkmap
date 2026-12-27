/* InkyRoad — area personale: chat, richieste, ticket, Bottega dello studio, tour del guest,
   Plancia dell'admin (approvazioni, studi, hashtag, segnalazioni) e registrazione degli studi */
'use strict';
(function (IM) {
  const S = IM.S, G = IM.geo, h = IM.h;
  const D = () => S.data;
  const now = () => Date.now();
  const TK_STATUS = { aperto: ['Aperto', 'orange'], in_lavorazione: ['In lavorazione', 'blue'], verifica: ['In verifica', 'blue'], risolto: ['Risolto', 'green'], chiuso: ['Chiuso', 'grey'] };
  const RQ_STATUS = { pending: ['In attesa', 'orange'], changes: ['Da modificare', 'blue'], approved: ['Approvata', 'green'], rejected: ['Rifiutata', 'red'] };
  const REPLIES = [
    'Ciao! Grazie per averci scritto 🖤 Raccontaci la tua idea: zona del corpo, dimensione e stile.',
    'Perfetto! Hai qualche foto di riferimento? Intanto descrivila qui.',
    'Per un lavoro così servono circa 2-3 ore. Ti va una consulenza gratuita in studio?',
    'Ti mandiamo le date libere di gennaio appena chiudiamo l\'agenda 📅',
    'Ricevuto! A presto, marinaio ⚓'
  ];
  const ZONES = ['Braccio', 'Avambraccio', 'Polso', 'Mano', 'Spalla', 'Schiena', 'Petto', 'Costato', 'Gamba', 'Polpaccio', 'Caviglia', 'Collo', 'Altro'];
  IM.pivaOk = (p) => {
    if (!/^\d{11}$/.test(p)) return false;
    let s = 0;
    for (let i = 0; i < 10; i++) { let d = +p[i]; if (i % 2) { d *= 2; if (d > 9) d -= 9; } s += d; }
    return (10 - (s % 10)) % 10 === +p[10];
  };

  /* ================= CHAT ================= */
  IM.A.chatStudio = (el) => {
    const s = IM.studio(el.dataset.id);
    if (!s.chatEnabled) { IM.sfx('error'); IM.toast('Chat disattivata da questo studio: manda una richiesta.', 'info'); IM.A.requestStudio(el); return; }
    if (!IM.requireAccount(`Per chattare con ${s.name} serve un account (gratis, 20 secondi).`)) return;
    if (IM.role() !== 'client') { IM.toast('Per scrivere a uno studio passa al ruolo Cliente (in alto a destra).', 'info'); return; }
    let t = D().threads.find((x) => x.studioId === s.id && x.clientId === IM.userId());
    if (!t) { t = { id: IM.uid('th'), studioId: s.id, clientId: IM.userId(), clientName: IM.me().name, unreadStudio: 0, unreadClient: 0, step: 0, messages: [] }; D().threads.push(t); }
    IM.go('chat', { th: t.id });
  };
  IM.A.openThread = (el) => IM.go('chat', { th: el.dataset.id });
  IM.V.chat = {
    render({ th }) {
      const t = D().threads.find((x) => x.id === th);
      if (!t) return { title: 'Chat', html: h.empty('Conversazione non trovata.') };
      const s = IM.studio(t.studioId), asStudio = IM.role() === 'studio';
      const typing = S.ui.typing === t.id;
      const head = asStudio
        ? `<div class="chat-head">${h.av({ seed: IM.hash(t.clientId) % 9999, pic: t.clientPic })}<span><b>${IM.esc(t.clientName)}</b><small>Cliente</small></span></div>`
        : `<div class="chat-head"><span class="post-av">${IM.art.cover(s)}</span><span><b>${IM.esc(s.name)}</b><small>${s.chatEnabled ? '● Chat attiva · risponde ' + IM.esc(s.reply) : '○ Chat disattivata'}</small></span><button class="icon-btn" data-a="studio" data-id="${s.id}" aria-label="Apri studio">${IM.ico('door')}</button></div>`;
      const msgs = t.messages.map((m) => {
        const mine = (m.from === 'studio') === asStudio;
        return `<div class="msg ${mine ? 'me' : 'them'}"><p>${IM.esc(m.text)}</p><small>${m.by ? (asStudio ? IM.esc(m.by) : 'Risponde: ' + IM.esc(m.by)) + ' · ' : ''}${IM.clock(m.t)}</small></div>`;
      }).join('') || `<div class="chat-empty">${IM.ico('chat', 'big')}<p>${asStudio ? 'Nessun messaggio.' : 'Scrivi il primo messaggio! Racconta la tua idea di tatuaggio.'}</p></div>`;
      const disabled = !asStudio && !s.chatEnabled;
      const html = `${head}<div class="chat-box" id="chat-box">${msgs}${typing ? '<div class="msg them typing"><p><i></i><i></i><i></i></p></div>' : ''}</div>
        ${disabled ? `<div class="note grey">${IM.ico('info')} Lo studio ha disattivato la chat. <button class="link" data-a="requestStudio" data-id="${s.id}">Manda una richiesta</button></div>` : ''}
        <form data-form="chat" class="chat-form"><input type="hidden" name="th" value="${t.id}"><input name="msg" placeholder="${asStudio ? 'Rispondi al cliente…' : 'Scrivi un messaggio…'}" autocomplete="off" maxlength="500" ${disabled ? 'disabled' : ''}><button class="btn primary round" type="submit" aria-label="Invia" ${disabled ? 'disabled' : ''}>${IM.ico('send')}</button></form>`;
      return { title: asStudio ? t.clientName : s.name, icon: 'chat', html };
    },
    after({ th }) {
      const t = D().threads.find((x) => x.id === th); if (!t) return;
      if (IM.role() === 'studio') t.unreadStudio = 0; else t.unreadClient = 0;
      IM.save(); IM.renderNav();
      // a scorrere è il pannello, non la chat: si va in fondo, all'ultimo messaggio
      const pb = IM.$('#panel-body'); if (pb) pb.scrollTop = pb.scrollHeight;
      if (!IM.isMobile()) { const i = IM.$('.chat-form input[name=msg]'); i && !i.disabled && i.focus(); }
    }
  };
  IM.F.chat = (f, ev) => {
    const text = f.msg.value.trim(); if (!text) return;
    const t = D().threads.find((x) => x.id === f.th.value); const s = IM.studio(t.studioId);
    const asStudio = IM.role() === 'studio';
    t.messages.push({ from: asStudio ? 'studio' : 'client', text, t: now() });
    IM.sfx('msg');
    if (asStudio) { t.unreadClient++; }
    else {
      S.game.chats++;
      if (S.game.chats === 1) IM.earn(10, f.msg);
      if (s.ownerId) {
        t.unreadStudio++;
        if (!(IM.cloud && IM.cloud.on) && !S.ui.hintOwner) { S.ui.hintOwner = true; setTimeout(() => IM.toast('Messaggio inviato! Per rispondere passa al ruolo <b>Studio</b> (Marco) 😉', 'chat'), 500); }
      } else if (s.chatEnabled) {
        S.ui.typing = t.id;
        setTimeout(() => {
          const reply = REPLIES[Math.min(t.step || 0, REPLIES.length - 1)]; t.step = (t.step || 0) + 1;
          t.messages.push({ from: 'studio', text: reply, t: now() });
          S.ui.typing = null; IM.save();
          const top = IM.top();
          if (top.v === 'chat' && top.p.th === t.id) { IM.refresh(); IM.sfx('msg'); } else { t.unreadClient++; IM.renderNav(); IM.toast(`Nuovo messaggio da <b>${IM.esc(s.name)}</b>`, 'chat'); }
        }, 1300 + Math.random() * 900);
      }
    }
    IM.save(); IM.refresh();
  };

  /* ================= RICHIESTA ALLO STUDIO ================= */
  IM.A.requestStudio = (el) => {
    const s = IM.studio(el.dataset.id);
    if (!IM.requireAccount(`Per mandare una richiesta a ${s.name} serve un account.`)) return;
    if (IM.role() !== 'client') { IM.toast('Le richieste agli studi si mandano dal ruolo Cliente.', 'info'); return; }
    const arts = IM.artistsOf(s.id);
    IM.modal(`<h3>Richiesta a ${IM.esc(s.name)}</h3><p class="muted">Più dettagli dai, più veloce è il preventivo.</p>
      <form data-form="clientReq" class="form"><input type="hidden" name="sid" value="${s.id}">
        <label class="fld"><span>La tua idea *</span><textarea name="idea" required rows="3" maxlength="600" placeholder="Es. una rondine fineline sul polso con una data sotto"></textarea></label>
        <div class="two"><label class="fld"><span>Stile</span><select name="style">${IM.studioTags(s).filter((t) => !t.includes('_')).map((t) => `<option>${IM.esc(t)}</option>`).join('')}<option>Non so, consigliatemi</option></select></label>
        <label class="fld"><span>Zona</span><select name="zone">${ZONES.map((z) => `<option>${z}</option>`).join('')}</select></label></div>
        <div class="fld"><span>Dimensione</span><div class="seg radio">${['S', 'M', 'L', 'XL'].map((z, i) => `<label><input type="radio" name="size" value="${z}" ${i === 1 ? 'checked' : ''}><b>${z}</b></label>`).join('')}</div></div>
        <div class="two"><label class="fld"><span>Artista</span><select name="artist"><option value="">Indifferente</option>${arts.map((a) => `<option value="${a.id}">${IM.esc(a.name)}</option>`).join('')}</select></label>
        <label class="fld"><span>Budget</span><select name="budget"><option>Fino a 100 €</option><option selected>100–200 €</option><option>200–500 €</option><option>Oltre 500 €</option></select></label></div>
        <label class="fld"><span>Foto di riferimento (facoltativa)</span><input type="file" name="ref" accept="image/*"></label>
        <button class="btn primary big" type="submit">${IM.ico('send')} Invia richiesta</button>
      </form>`);
  };
  IM.F.clientReq = async (f) => {
    const s = IM.studio(f.sid.value);
    let img = null; try { img = await IM.readImage(f.ref.files[0], 480); } catch (e) { img = null; }
    D().clientReqs.unshift({ id: IM.uid('cr'), studioId: s.id, clientId: IM.userId(), clientName: IM.me().name, idea: f.idea.value.trim(), style: f.style.value, zone: f.zone.value, size: f.size.value, budget: f.budget.value, artistId: f.artist.value, img, status: 'nuova', t: now(), reply: '' });
    IM.notify(s.ownerId, `Nuova richiesta da ${IM.me().name} 📩`);
    S.game.reqs++;
    IM.closeModal(); IM.save(); IM.renderNav();
    IM.toast(`Richiesta inviata a <b>${IM.esc(s.name)}</b>! Trovi lo stato nel tuo Profilo.`, 'send');
    if (S.game.reqs === 1) IM.earn(15, { x: innerWidth / 2, y: innerHeight / 2 });
  };

  /* ================= TICKET ================= */
  IM.A.newTicket = () => {
    if (!IM.requireAccount('Per aprire un ticket di supporto serve un account: così ti rispondiamo.')) return;
    IM.modal(`<h3>${IM.ico('bug')} Segnala un problema</h3><p class="muted">Il ticket arriva all'owner di InkyRoad. Ti rispondiamo qui, nel tuo profilo.</p>
      <form data-form="ticket" class="form">
        <label class="fld"><span>Oggetto *</span><input name="subject" required maxlength="80" placeholder="Es. La chat non si apre"></label>
        <label class="fld"><span>Categoria</span><select name="cat"><option>Mappa</option><option>Chat</option><option>Foto</option><option>Account</option><option>Tour</option><option>Altro</option></select></label>
        <label class="fld"><span>Cosa è successo? *</span><textarea name="body" required rows="4" maxlength="1000" placeholder="Cosa stavi facendo, cosa ti aspettavi, cosa è successo invece."></textarea></label>
        <label class="fld"><span>Screenshot (facoltativo)</span><input type="file" name="shot" accept="image/*"></label>
        <button class="btn primary big" type="submit">${IM.ico('ticket')} Apri ticket</button>
      </form>`);
  };
  IM.F.ticket = async (f) => {
    let shot = null; try { shot = await IM.readImage(f.shot.files[0], 640); } catch (e) { shot = null; }
    const role = IM.role(), me = IM.me();
    const name = role === 'studio' ? me.name + ' · ' + IM.myStudio().name : role === 'guest' ? me.name + ' (guest)' : role === 'piercer' ? me.name + ' (piercer)' : role === 'resident' ? me.name + ' (tatuatore)' : me.name;
    D().tickets.unshift({ id: IM.uid('tk'), userId: IM.userId(), userName: name, role, subject: f.subject.value.trim(), category: f.cat.value, body: f.body.value.trim(), shot, status: 'aperto', t: now(), replies: [] });
    S.game.tickets++;
    IM.closeModal(); IM.save(); IM.renderNav();
    IM.toast('Ticket aperto! L\'owner lo vede nella sua Plancia.', 'ticket');
    if (S.game.tickets === 1) IM.earn(5, { x: innerWidth / 2, y: innerHeight / 2 });
    if (IM.top().v === 'me') IM.refresh();
  };
  /* Un problema con uno studio: niente recensioni pubbliche, si apre un ticket che leggono solo Capitano e moderatori.
     Se serve, un moderatore va sul posto a controllare (stato «In verifica»). Lo studio non lo vede. */
  const TK_WHY = ['Igiene e sicurezza', 'Comportamento', 'Lavoro fatto male', 'Soldi o caparra', 'Appuntamento non rispettato', 'Altro'];
  IM.A.tkStudio = (el) => {
    const s = IM.studio(el.dataset.id), a = el.dataset.aid ? IM.artist(el.dataset.aid) : null; if (!s) return;
    if (!IM.requireAccount('Per segnalare un problema serve un account: così ti rispondiamo.')) return;
    IM.sfx('pop');
    IM.modal(`<h3>${IM.ico('flag')} Un problema con «${IM.esc(s.name)}»?</h3><p class="muted">Lo leggono solo il Capitano e i moderatori di InkyRoad. <b>Lo studio non lo vede.</b> Se serve, un moderatore va sul posto a controllare. Ti rispondiamo nel tuo Profilo.</p>
      <form data-form="tkStudio" class="form"><input type="hidden" name="sid" value="${s.id}"><input type="hidden" name="aid" value="${a ? a.id : ''}">
        <label class="fld"><span>Di cosa si tratta?</span><select name="why">${TK_WHY.map((x) => `<option>${x}</option>`).join('')}</select></label>
        <label class="fld"><span>Cosa è successo? *</span><textarea name="body" required rows="5" maxlength="1000" placeholder="Quando è successo e cosa hai visto."></textarea></label>
        <label class="fld"><span>Foto (facoltativa)</span><input type="file" name="shot" accept="image/*"></label>
        <p class="tiny muted">Se non stai bene o il tatuaggio sembra infetto, senti subito il medico: noi non possiamo aiutarti su questo.</p>
        <button class="btn primary big" type="submit">${IM.ico('send')} Invia la segnalazione</button></form>`);
  };
  IM.F.tkStudio = async (f) => {
    const s = IM.studio(f.sid.value), a = f.aid.value ? IM.artist(f.aid.value) : null, body = f.body.value.trim(); if (!s) { IM.closeModal(); return; }
    if (body.length < 10) { IM.sfx('error'); IM.toast('Scrivi due righe in più: ci serve per capire.', 'info'); return; }
    let shot = null; try { shot = await IM.readImage(f.shot.files[0], 1000); } catch (e) { shot = null; }
    D().tickets.unshift({ id: IM.uid('tk'), userId: IM.userId(), userName: IM.me().name, role: IM.role(), kind: 'studio', studioId: s.id, artistId: a ? a.id : null, subject: `${f.why.value} · ${s.name}`.slice(0, 80), category: 'Problema con uno studio', body, shot, status: 'aperto', t: now(), replies: [] });
    IM.closeModal(); IM.save(); IM.renderNav(); IM.sfx('pop'); IM.toast('Segnalazione inviata. La risposta arriva nel tuo Profilo, sotto «I miei ticket».', 'shield');
    if (IM.top().v === 'me') IM.refresh();
  };
  const tkAbout = (t) => {
    const s = t.kind === 'studio' ? IM.studio(t.studioId) : null, a = t.artistId ? IM.artist(t.artistId) : null; if (t.kind !== 'studio') return '';
    return s ? `<div class="tk-about">${IM.ico('door')} <span><button class="link" data-a="studio" data-id="${s.id}">${IM.esc(s.name)}</button>${a ? ' · con ' + IM.esc(a.name) : ''}<small>${IM.esc(s.address)}, ${IM.esc(s.cap)} ${IM.esc(IM.paesi.of(s))}</small></span><a class="btn small" href="${IM.esc(IM.mapsUrl(s, true))}" target="_blank" rel="noopener">${IM.ico('map')} Portami lì</a></div>` : '<p class="muted small">Lo studio non è più sulla mappa.</p>';
  };
  const ticketCard = (t, admin) => {
    const [lbl, kind] = TK_STATUS[t.status] || TK_STATUS.aperto;
    return `<details class="card ticket" ${admin && t.status === 'aperto' ? 'open' : ''}>
      <summary><span class="tk-ico">${IM.ico(t.kind === 'photo' ? 'camera' : t.kind === 'studio' ? 'flag' : 'bug')}</span><span><b>${IM.esc(t.subject)}</b><small>${admin ? IM.esc(t.userName) + ' · ' : ''}${IM.esc(t.category)} · ${IM.timeAgo(t.t)}</small></span>${h.pill(lbl, kind)}</summary>
      <div class="tk-body">${admin ? tkAbout(t) : t.status === 'verifica' ? `<div class="note blue">${IM.ico('shield')} <span>Un moderatore sta controllando.</span></div>` : ''}<p>${IM.esc(t.body)}</p>${t.shot ? `<img class="tk-shot" src="${IM.esc(t.shot)}" alt="Screenshot allegato">` : ''}
      ${t.replies.map((r) => `<div class="msg ${r.from === 'admin' ? 'them' : 'me'} small"><p>${IM.esc(r.text)}</p><small>${r.from === 'admin' ? 'Owner InkyRoad' : 'Tu'} · ${IM.timeAgo(r.t)}</small></div>`).join('')}
      ${admin ? `<form data-form="tkReply" class="form inline"><input type="hidden" name="id" value="${t.id}"><textarea name="text" rows="2" placeholder="Rispondi all'utente…"></textarea>
        <div class="row-btns"><select name="status">${Object.entries(TK_STATUS).map(([k, [l]]) => `<option value="${k}" ${k === t.status ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn primary" type="submit">${IM.ico('send')} Salva</button></div></form>` : ''}
      </div></details>`;
  };
  IM.F.tkReply = (f) => {
    const t = D().tickets.find((x) => x.id === f.id.value);
    const text = f.text.value.trim();
    if (text) { t.replies.push({ from: 'admin', text, t: now() }); t.unread = true; IM.notify(t.userId, `💬 Ti abbiamo risposto al ticket «${t.subject.slice(0, 40)}»: leggilo nel tuo Profilo.`); }
    t.status = f.status.value;
    IM.save(); IM.toast('Ticket aggiornato', 'check'); IM.refresh(); IM.renderNav();
  };

  /* ================= PROFILO / AREA PERSONALE ================= */
  IM.V.me = {
    render() {
      const r = IM.role();
      if (r === 'visitor') return visitorMe();
      if (r === 'client') { const v = clientMe(); if (IM.learn && IM.me()) v.html += IM.learn.block(); if (IM.staff && IM.me()) v.html += IM.staff.joinBlock(); return v; }
      if (r === 'studio') return studioDash();
      if (r === 'guest') return guestDash();
      if (r === 'resident') return IM.res.dash();
      if (r === 'piercer') return IM.pc.dash();
      if (r === 'shop') return IM.pro.shopDash();
      if (r === 'organizer') return IM.pro.orgDash();
      if (r === 'school' && IM.school) return IM.school.dash();
      return adminDash();
    },
    after() {
      if (IM.role() === 'guest') syncHostSelect();
    }
  };
  const settings = () => `${h.sec('Impostazioni')}
    <div class="settings">
      <label class="switch"><input type="checkbox" data-ch="soundSw" ${IM.soundOn ? 'checked' : ''}><span class="sw"></span><b>Effetti sonori</b></label>
      ${(IM.cloud && IM.cloud.on) ? '' : `<button class="btn block" data-a="role">${IM.ico('flag')} Cambia ruolo demo</button>`}
      ${IM.role() !== 'visitor' ? `<button class="btn block" data-a="logout">${IM.ico('logout')} Esci</button>` : ''}
      ${(IM.cloud && IM.cloud.on) ? '' : `<button class="btn block ghost danger" data-a="resetAsk">${IM.ico('replay')} Ricomincia la demo da zero</button>`}
      ${IM.canDeleteAccount() ? `<button class="link small danger acct-del" data-a="acctDelAsk">${IM.ico('trash')} Elimina il mio account</button>` : ''}
      ${IM.push ? IM.push.row() : ''}
      <p class="tiny muted">Nomi e posizioni dei paesi: <a href="https://www.geonames.org" target="_blank" rel="noopener" data-keep="1">GeoNames</a>, licenza CC BY 4.0.</p>
    </div>`;
  IM.dashSettings = settings;
  IM.IN.soundSw = (el) => { IM.soundOn = el.checked; S.game.sound = el.checked; IM.save(); IM.renderChrome(); IM.sfx('pop'); };
  IM.A.logout = () => { IM.setRole('visitor'); IM.toast('Sei uscito. A presto!', 'logout'); };
  IM.A.resetAsk = () => IM.modal(`<h3>Ricominciare da zero?</h3><p class="muted">Cancella da questo browser studi approvati, chat, ticket, dobloni e timbri della demo. Non si può annullare.</p><div class="row-btns"><button class="btn" data-a="closeModal">Annulla</button><button class="btn primary danger" data-a="resetGo">${IM.ico('trash')} Sì, ricomincia</button></div>`, { cls: 'narrow' });
  IM.A.resetGo = () => IM.resetDemo();

  /* ---------- Elimina il mio account ----------
     Online lo fa davvero cloud.js (foto, contenuti e accesso); nella demo si vede soltanto.
     Il Capitano non lo vede: è l'unico proprietario dell'app. */
  IM.canDeleteAccount = () => {
    if (IM.role() === 'visitor') return false;
    if (IM.cloud && IM.cloud.on) return !!(IM.cloud.uid && IM.cloud.uid()) && !IM.cloud.isOwner();
    return IM.role() !== 'admin';
  };
  // cosa sparisce, detto con i nomi veri di studio, negozio, convention…
  IM.acctDelList = () => {
    const online = !!(IM.cloud && IM.cloud.on), P = (online && IM.cloud.profile) || {}, uid = IM.userId(), r = IM.role(), esc = IM.esc;
    const items = ['il profilo, l\'email e la password'];
    const st = IM.myStudio();
    if (st && online && P.role === 'staff') items.push(`il tuo posto nello staff di <b>«${esc(st.name)}»</b> (lo studio resta)`);
    else if (st && (!online || st.ownerId === uid)) items.push(`lo studio <b>«${esc(st.name)}»</b>: sparisce dalla mappa con artisti, foto dei lavori, post, agenda e chat`);
    const ar = IM.myArtist() || (IM.myPiercer ? IM.myPiercer() : null);
    if (ar) items.push(`il tuo profilo d'artista <b>«${esc(ar.name)}»</b> con ${r === 'guest' ? 'tour, ' : ''}foto e agenda`);
    const sh = IM.pro && IM.pro.mine ? IM.pro.mine() : null;
    if (sh) items.push(`il negozio <b>«${esc(sh.name)}»</b> e il suo catalogo`);
    const cv = (S.data.conventions || []).filter((c) => c.ownerId && c.ownerId === uid);
    if (cv.length) items.push(cv.length === 1 ? `la convention <b>«${esc(cv[0].name)}»</b>` : `le tue ${cv.length} convention`);
    const sc = r === 'school' && IM.school && IM.school.mine ? IM.school.mine() : null;
    if (sc) items.push(`la scheda della scuola <b>«${esc(sc.name)}»</b>`);
    items.push('le tue chat, richieste e prenotazioni: chi aveva un appuntamento futuro con te riceve un avviso');
    items.push('le foto che hai caricato, i dobloni, i timbri e i preferiti');
    if (online && P.role === 'mod') items.push('i tuoi poteri da moderatore');
    return items;
  };
  IM.A.acctDelAsk = () => {
    if (!IM.canDeleteAccount()) return;
    IM.sfx('pop');
    IM.modal(`<div class="modal-hero emoji">🏴‍☠️</div><h3 class="center">Eliminare il tuo account?</h3>
      <p>Con l'account sparisce per sempre tutto quello che è tuo su InkyRoad:</p>
      <ul class="del-list">${IM.acctDelList().map((t) => `<li>${t}</li>`).join('')}</ul>
      <div class="note red">${IM.ico('info')} <span><b>Non si può annullare.</b> Se un giorno vuoi tornare, crei un account nuovo da zero.</span></div>
      <form data-form="acctDelGo" class="form"><label class="fld"><span>Per confermare scrivi <b>ELIMINA</b></span><input name="word" data-in="acctDelWord" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ELIMINA"></label>
      <p class="form-err" id="auth-err" role="alert"></p>
      <div class="row-btns"><button class="btn" type="button" data-a="closeModal">Annulla</button><button class="btn primary danger" type="submit" disabled>${IM.ico('trash')} Elimina per sempre</button></div></form>`, { cls: 'narrow' });
  };
  IM.acctDelOk = (v) => String(v || '').trim().toUpperCase() === 'ELIMINA';
  IM.IN.acctDelWord = (el) => { const b = el.form && el.form.querySelector('button[type=submit]'); if (b) b.disabled = !IM.acctDelOk(el.value); };
  // demo: gli account sono finti, quindi spiego e basta (cloud.js lo sostituisce con quello vero)
  IM.F.acctDelGo = (f) => {
    if (!IM.acctDelOk(f.word.value)) return;
    IM.setRole('visitor');
    IM.modal(`<div class="modal-hero emoji bounce">🧪</div><h3 class="center">Questa è la demo</h3><p class="center">Qui gli account sono finti, quindi non ho cancellato niente. Nella versione online, a questo punto l'account e tutti i suoi dati verrebbero eliminati per sempre.</p><button class="btn primary big block" data-a="closeModal">Ho capito</button>`, { cls: 'narrow' });
  };

  function visitorMe() {
    const html = `<div class="intro-card">${IM.ico('user', 'big')}<div><b>Navighi senza account</b><span>Puoi esplorare tutto. Per chattare, mandare richieste, salvare preferiti e aprire ticket serve un account gratuito.</span></div></div>
      <button class="btn primary big block" data-a="auth">${IM.ico('user')} Registrati gratis</button>
      ${(IM.cloud && IM.cloud.on) ? `<button class="btn block" data-a="login">${IM.ico('anchor')} Ho già un account: accedi</button>` : '<button class="btn block" data-a="demoClient">Entra come Giulia (cliente demo)</button>'}
      ${IM.tourCta ? IM.tourCta() : ""}
      ${h.sec('Sei un tatuatore?')}
      <div class="pro-grid">
        <button class="card pro" data-a="wizard">${IM.ico('door', 'big')}<b>Registra il tuo studio</b><small>Mandi la richiesta, l'owner la approva e compari sulla mappa.</small></button>
        <button class="card pro" data-a="guestApply">${IM.ico('ship', 'big')}<b>Crea il tuo profilo</b><small>Carichi le tue foto e i clienti ti trovano, anche senza uno studio.</small></button>
        ${IM.learn ? '<button class="card pro" data-a="alForm"><span class="al-big">🎓</span><b>Sto imparando a tatuare</b><small>Segui un corso o hai l\'attestato? Dopo la verifica vedi negozi e Isola del Tesoro.</small></button>' : ''}
      </div>
      ${h.sec('Sei un piercer, hai un negozio o organizzi convention?')}
      <div class="pro-grid">
        <button class="card pro" data-a="joinAs" data-k="piercer">${IM.ico('gem', 'big')}<b>Sono un piercer</b><small>Lavori in uno studio: agenda, foto e profilo tutti tuoi.</small></button>
        <button class="card pro" data-a="joinAs" data-k="shop">${IM.ico('box', 'big')}<b>Negozio di materiale</b><small>Fatti trovare da tatuatori e studi (i clienti non ti vedono).</small></button>
        <button class="card pro" data-a="joinAs" data-k="organizer">${IM.ico('tent', 'big')}<b>Organizzo convention</b><small>Metti la tua fiera sulla mappa: la città lampeggerà.</small></button>
      </div>${settings()}`;
    return { title: 'Accedi', icon: 'user', html };
  }

  IM.A.joinAs = (el) => {
    const k = el.dataset.k;
    if (IM.cloud && IM.cloud.on) return IM.openAuth('', { kind: k });
    IM.setRole(k); IM.root('me'); IM.sfx('pop');
    IM.toast(`Ora navighi come <b>${IM.ROLE_LABEL[k]}</b> (demo)`, k === 'shop' ? 'box' : k === 'piercer' ? 'gem' : 'tent');
  };
  // tatuatore registrato che non ha ancora uno studio: richieste e stato
  function proPending(uid) {
    const mine = D().requests.filter((r) => r.uid === uid || (r.payload && r.payload.ownerUserId === uid));
    if (!S.session.pro && !S.session.pierc && !mine.length) return '';
    let html = '';
    if (S.session.pierc && !mine.some((r) => r.kind === 'piercer' && r.status !== 'rejected')) html += `<div class="note orange">${IM.ico('gem')} <span><b>Account da piercer.</b> Scegli lo studio in cui lavori: quando il Capitano ti verifica, compari nella scheda dello studio e hai la tua postazione con agenda, foto e profilo.</span></div>
      <button class="btn primary big block" data-a="pcApply">💎 Scegli il mio studio</button><button class="btn block" data-a="shops">${IM.ico('box')} Fornitori di materiale</button>`;
    if (S.session.pro) html += `<div class="note orange">${IM.ico('door')} <span><b>Account da tatuatore.</b> Stiamo preparando il tuo profilo: ricarica la pagina tra un attimo.</span></div>
      <div class="pro-grid"><button class="card pro" data-a="wizard">${IM.ico('door', 'big')}<b>Registra il tuo studio</b><small>Il Capitano lo approva e compare sulla mappa.</small></button><button class="card pro" data-a="guestApply">${IM.ico('ship', 'big')}<b>Sono un guest artist</b><small>Pubblica le tappe del tuo tour.</small></button></div>
      <button class="btn block" data-a="shops">${IM.ico('box')} Fornitori di materiale (solo per tatuatori)</button>`;
    if (mine.length) html += h.sec('Le mie richieste al Capitano') + mine.map((r) => { const [l, k] = RQ_STATUS[r.status] || ['?', 'grey']; return `<div class="card row-card plain">${IM.ico(r.kind === 'studio' ? 'door' : r.kind === 'piercer' ? 'gem' : 'ship')}<span><b>${IM.esc(r.payload.name)}</b><small>${r.kind === 'studio' ? IM.esc(r.payload.city) : r.kind === 'piercer' ? 'Piercer da ' + IM.esc(r.payload.studioName || '') : 'Guest artist'} · inviata ${IM.timeAgo(r.t)}${r.note ? ' · ' + IM.esc(r.note) : ''}</small></span>${h.pill(l, k)}</div>`; }).join('');
    return html;
  }
  function clientMe() {
    const me = IM.me(), uid = IM.userId(), rk = IM.rankOf(S.game.xp);
    const threads = D().threads.filter((t) => t.clientId === uid);
    const reqs = D().clientReqs.filter((r) => r.clientId === uid);
    const tks = D().tickets.filter((t) => t.userId === uid);
    let html = `<div class="profile-head">${h.av(me, 'xl')}<div><h2 class="pirate">${IM.esc(me.name)}</h2><p class="muted">${rk.emo} ${rk.n} · ${S.game.coins} dobloni</p></div></div>`;
    if (IM.tm) html += IM.tm.myCard();
    if (IM.cura) html += IM.cura.card();
    html += IM.res.removedHTML() + proPending(uid);
    if (IM.qr) html += IM.qr.inviteBox();
    const appts = IM.cal.mine().filter((b) => b.date >= IM.today() && IM.cal.LIVE(b));
    html += h.sec('I miei appuntamenti', `<button class="link" data-a="nav" data-v="agenda">${IM.ico('calendar', 'tiny')} Agenda</button>`);
    html += appts.length ? appts.slice(0, 2).map((b) => IM.cal.card(b)).join('') + (appts.length > 2 ? `<button class="btn block" data-a="nav" data-v="agenda">Vedi tutti (${appts.length})</button>` : '')
      : h.empty('Nessun appuntamento. Apri uno studio e premi «Prenota»: vedi subito i giorni liberi.', 'calendar');
    html += h.sec('Le mie chat', `<small class="muted">${threads.length}</small>`);
    html += threads.length ? threads.map((t) => { const s = IM.studio(t.studioId); const last = t.messages[t.messages.length - 1]; return `<button class="card row-card" data-a="openThread" data-id="${t.id}"><span class="post-av">${IM.art.cover(s)}</span><span><b>${IM.esc(s.name)}</b><small>${last ? IM.esc(last.text.slice(0, 60)) : 'Nessun messaggio'}</small></span>${t.unreadClient ? `<i class="badge static">${t.unreadClient}</i>` : IM.ico('chevron')}</button>`; }).join('')
      : h.empty('Nessuna chat. Apri uno studio con la chat attiva e scrivigli!', 'chat');
    html += h.sec('Le mie richieste', `<small class="muted">${reqs.length}</small>`);
    html += reqs.length ? reqs.map((r) => { const s = IM.studio(r.studioId); return `<div class="card req"><div class="req-h"><b>${IM.esc(s ? s.name : 'Studio')}</b>${h.pill(r.status === 'nuova' ? 'Inviata' : r.status === 'risposta' ? 'Risposta in chat' : 'Archiviata', r.status === 'nuova' ? 'orange' : r.status === 'risposta' ? 'green' : 'grey')}</div><p>${IM.esc(r.idea)}</p><small class="muted">${IM.esc(r.style)} · ${IM.esc(r.zone)} · taglia ${IM.esc(r.size)} · ${IM.esc(r.budget)} · ${IM.timeAgo(r.t)}</small></div>`; }).join('')
      : h.empty('Nessuna richiesta inviata.', 'send');
    html += h.sec('I miei ticket', `<button class="link" data-a="newTicket">${IM.ico('plus', 'tiny')} Nuovo</button>`);
    html += tks.length ? tks.map((t) => ticketCard(t, false)).join('') : h.empty('Nessun ticket. Se trovi un bug, segnalalo: ci aiuti a migliorare!', 'bug');
    tks.forEach((t) => { if (t.kind !== 'photo') t.unread = false; }); // una foto cancellata resta in vista finché non si preme «Ho capito»
    html += settings();
    return { title: 'Profilo', icon: 'user', html };
  }

  /* ---------- Bottega (studio) ---------- */
  const tabs = (list, cur) => `<div class="tabs scroll">${list.map(([k, l, n]) => `<button class="tab ${cur === k ? 'on' : ''}" data-a="mtab" data-t="${k}">${l}${n ? ` <i>${n}</i>` : ''}</button>`).join('')}</div>`;
  // pezzi riusati da altre aree (piercer)
  IM.dashKit = { tabs, ticketCard: (t, admin) => ticketCard(t, admin), RQ_STATUS };
  IM.A.mtab = (el) => { S.ui.mtab = el.dataset.t; IM.sfx('click'); IM.renderPanel(true); };
  function studioDash() {
    const s = IM.myStudio(), sid = s.id;
    const threads = D().threads.filter((t) => t.studioId === sid);
    const reqs = D().clientReqs.filter((r) => r.studioId === sid);
    const notifs = D().notifs.filter((n) => n.userId === IM.userId());
    const tks = D().tickets.filter((t) => t.userId === IM.userId());
    const unreadT = threads.filter((t) => t.unreadStudio).length, newR = reqs.filter((r) => r.status === 'nuova').length;
    const ST = IM.staff, stf = ST ? ST.me() : null, can = (p) => !ST || ST.can(p);
    let tab = S.ui.mtab || 'home';
    if (ST && !ST.tabOk(tab) || (tab === 'staff' && stf) || (stf && (tab === 'art' || tab === 'card'))) tab = 'home';
    let html = `<div class="dash-head"><span class="post-av lg">${IM.art.cover(s)}</span><div><h2 class="pirate">${IM.esc(s.name)}</h2><p class="muted">${IM.esc(IM.me().name)}${stf ? ' · ' + IM.esc(ST.label(IM.me())) : ''} · ${IM.esc(s.city)} ${h.pill(IM.ico('check', 'tiny') + ' Sulla mappa', 'green')}</p></div></div>`;
    html += tabs([['home', 'Panoramica'], ['agenda', 'Agenda', IM.cal.badge()], ['msg', 'Messaggi', unreadT], ['req', 'Richieste', newR], ['pub', 'Pubblica'], ['art', 'Artisti', stf ? 0 : IM.res.forStudio(sid).length], ['card', 'Scheda'], ['staff', 'Staff'], ['qr', 'QR'], ['tk', 'Ticket']].filter(([k]) => !stf ? (k !== 'staff' || !!ST) : ST.tabOk(k)), tab);
    if (tab === 'staff' && ST) html += ST.ownerTab(s);
    if (tab === 'home' && stf) html += ST.homeNote(s);
    if (tab === 'home' || tab === 'qr') html += `<button class="btn primary big block qr-showbtn" data-a="qrShow"><span class="qr-mini">${IM.qr.svg(IM.qr.link(sid), 40)}</span> Mostra QR al cliente</button>`;
    if (tab === 'home' && IM.tm) html += IM.tm.proBtn();
    if (tab === 'qr') html += IM.qr.studioTab(s);
    if (tab === 'agenda') html += IM.cal.pro({ sid });
    if (tab === 'home') {
      const coins = IM.pro.coinsOfStudio(sid);
      if (can('chat'))       html += `<label class="switch big ${s.chatEnabled ? 'on' : ''}"><input type="checkbox" data-ch="chatToggle" ${s.chatEnabled ? 'checked' : ''}><span class="sw"></span><span><b>${s.chatEnabled ? 'Chat attiva' : 'Chat disattivata'}</b><small>${s.chatEnabled ? 'I clienti possono scriverti in tempo reale, 24 ore su 24.' : 'I clienti vedono "Chat off" e ti mandano solo richieste.'}</small></span></label>`;
      html += `<div class="kpis"><div class="${coins ? 'gold' : ''}"><b>${IM.fmtNum(coins)}</b><small>dobloni ricevuti</small></div><div><b>${IM.fmtNum(s.likes)}</b><small>cuori</small></div><div><b>${newR}</b><small>richieste nuove</small></div><div><b>${unreadT}</b><small>chat da leggere</small></div></div>`;
      if (can('offers')) { html += IM.wk.manageBlock(s); if (IM.pl) html += IM.pl.manageBlock(s); }
      html += `<div class="row-btns"><button class="btn" data-a="studio" data-id="${sid}">${IM.ico('eye')} Vedi la scheda pubblica</button><button class="btn" data-a="shops">${IM.ico('box')} Fornitori</button>${stf ? '' : `<button class="btn" data-a="wizard">${IM.ico('plus')} Registra un altro studio</button>`}</div>`;
      if (IM.isola && !stf) html += IM.isola.btn();
      html += h.sec('Dobloni dai clienti', `<small class="muted">${IM.fmtNum(coins)} in tutto</small>`) + IM.pro.giftList((g) => g.studioId === sid, 5);
      html += h.sec('Notifiche');
      html += notifs.length ? notifs.map((n) => `<div class="notif ${n.read ? '' : 'unread'}">${IM.ico('bell')}<span>${IM.esc(n.text)}<small>${IM.timeAgo(n.t)}</small></span></div>`).join('') : h.empty('Nessuna notifica.', 'bell');
      notifs.forEach((n) => { n.read = true; });
      const mine = D().requests.filter((r) => r.payload.ownerUserId === IM.userId() || r.uid === IM.userId());
      if (mine.length && !stf) {
        html += h.sec('Le tue richieste di registrazione');
        html += mine.map((r) => { const [l, k] = RQ_STATUS[r.status]; return `<div class="card row-card plain">${IM.ico('door')}<span><b>${IM.esc(r.payload.name)}</b><small>${IM.esc(r.payload.city)} · inviata ${IM.timeAgo(r.t)}${r.note ? ' · ' + IM.esc(r.note) : ''}</small></span>${h.pill(l, k)}</div>`; }).join('');
      }
      IM.save(); setTimeout(IM.renderNav, 0);
    }
    if (tab === 'msg') html += threads.length ? threads.map((t) => { const last = t.messages[t.messages.length - 1]; return `<button class="card row-card" data-a="openThread" data-id="${t.id}">${h.av({ seed: IM.hash(t.clientId) % 9999, pic: t.clientPic })}<span><b>${IM.esc(t.clientName)}</b><small>${last ? (last.from === 'studio' ? 'Tu: ' : '') + IM.esc(last.text.slice(0, 70)) : ''}</small></span>${t.unreadStudio ? `<i class="badge static">${t.unreadStudio}</i>` : IM.ico('chevron')}</button>`; }).join('') : h.empty('Ancora nessun messaggio.', 'chat');
    if (tab === 'req') html += reqs.length ? reqs.map((r) => { const a = r.artistId ? IM.artist(r.artistId) : null; return `<div class="card req ${r.status}"><div class="req-h"><b>${IM.esc(r.clientName)}</b>${h.pill(r.status === 'nuova' ? 'Nuova' : r.status === 'risposta' ? 'Risposta' : 'Archiviata', r.status === 'nuova' ? 'orange' : r.status === 'risposta' ? 'green' : 'grey')}</div><p>${IM.esc(r.idea)}</p>${r.img ? `<img class="tk-shot" src="${IM.esc(r.img)}" alt="Riferimento">` : ''}<small class="muted">${IM.esc(r.style)} · ${IM.esc(r.zone)} · taglia ${IM.esc(r.size)} · ${IM.esc(r.budget)}${a ? ' · per ' + IM.esc(a.name) : ''} · ${IM.timeAgo(r.t)}</small>${r.status === 'nuova' ? `<div class="row-btns"><button class="btn primary" data-a="reqReply" data-id="${r.id}">${IM.ico('chat')} Rispondi in chat</button><button class="btn ghost" data-a="reqArchive" data-id="${r.id}">Archivia</button></div>` : ''}</div>`; }).join('') : h.empty('Nessuna richiesta ricevuta.', 'send');
    if (tab === 'pub') html += publishForms(sid, IM.artistsOf(sid));
    if (tab === 'home' && !stf) html += IM.res.removedHTML();
    if (tab === 'home' && !stf && IM.res.forStudio(sid).length) html += `<div class="note orange">${IM.ico('users')} <span><b>${IM.res.forStudio(sid).length === 1 ? 'Un tatuatore vuole' : IM.res.forStudio(sid).length + ' tatuatori vogliono'} entrare nel tuo studio.</b></span><button class="btn small" data-a="mtab" data-t="art">Rispondi</button></div>`;
    if (tab === 'art') {
      html += IM.res.ownerBlock(sid);
      html += `<div class="list">${IM.artistsOf(sid).map((a) => `<div class="card row-card plain">${h.av(a)}<span><b>${IM.esc(a.name)}${a.alias ? ' «' + IM.esc(a.alias) + '»' : ''}${a.kind === 'piercer' ? ' 💎' : ''}</b><small>${a.kind === 'piercer' ? 'Piercer · ' : ''}${IM.esc(a.tags.join(" "))} · ${IM.worksOfArtist(a.id).length} ${a.kind === 'piercer' ? 'foto' : 'lavori'}${a.userId ? ' · ha il suo account' : ''}</small></span>${stf || a.kind === 'piercer' ? '' : `<button class="icon-btn" data-a="rsEdit" data-id="${a.id}" aria-label="Modifica ${IM.esc(a.name)}">${IM.ico('edit')}</button>`}${stf ? '' : `<button class="icon-btn" data-a="soArtEdit" data-id="${a.id}" aria-label="Instagram, TikTok e Facebook di ${IM.esc(a.name)}">${IM.ico('insta')}</button>`}${a.kind === 'piercer' ? `<button class="icon-btn" data-a="pcEditBy" data-id="${a.id}" aria-label="Modifica il piercer">${IM.ico('edit')}</button>` : ''}<button class="icon-btn" data-a="delArtist" data-id="${a.id}" aria-label="Rimuovi">${IM.ico('trash')}</button></div>`).join('')}</div>`;
      html += `<form data-form="addArtist" class="form card pad"><b>Aggiungi un artista resident</b>
        <div class="kind-seg" role="radiogroup" aria-label="Che cosa fa"><label><input type="radio" name="kind" value="tattoo" checked data-ch="artKind"><span>✒️ Tatuatore</span></label><label><input type="radio" name="kind" value="piercer" data-ch="artKind"><span>💎 Piercer</span></label></div>
        <div class="two"><label class="fld"><span>Nome e cognome *</span><input name="name" required maxlength="40"></label><label class="fld"><span>Soprannome</span><input name="alias" maxlength="20"></label></div>
        <label class="fld"><span class="art-tags-l">Stili (separati da spazio)</span><input name="tags" placeholder="#fineline #botanico" value="${IM.esc(s.tags[0] || '')}" data-tattoo="${IM.esc(s.tags[0] || '')}"></label>
        <button class="btn primary" type="submit">${IM.ico('plus')} Aggiungi</button></form>`;
    }
    if (tab === 'card') {
      html += `<div class="card row-card plain">${IM.ico('pin')}<span><b>${IM.esc(s.address)}</b><small>${IM.esc(s.cap)} ${IM.esc(IM.paesi.of(s))}</small></span>${canMove(s) ? `<button class="btn small" data-a="stMove" data-id="${sid}">Cambia</button>` : ''}</div>`;
      if (IM.cura) html += IM.cura.editBtn();
      html += `<form data-form="editStudio" class="form"><input type="hidden" name="id" value="${sid}">
        <label class="fld"><span>Frase breve</span><input name="tagline" maxlength="90" value="${IM.esc(s.tagline)}"></label>
        <label class="fld"><span>Descrizione</span><textarea name="desc" rows="4" maxlength="600">${IM.esc(s.desc)}</textarea></label>
        <label class="fld"><span>Hashtag di specializzazione (separati da spazio)</span><input name="tags" value="${IM.esc(s.tags.join(' '))}" list="tag-list"></label>
        <datalist id="tag-list">${IM.dataDefs.STYLE_TAGS.map((t) => `<option value="${t}">`).join('')}</datalist>
        <div class="fld"><span>Giorni di apertura</span><div class="days">${['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].map((d, i) => `<label><input type="checkbox" name="day" value="${i + 1}" ${s.hours.days.includes(i + 1) ? 'checked' : ''}><b>${d}</b></label>`).join('')}</div></div>
        <div class="two"><label class="fld"><span>Apre alle</span><input type="time" name="from" value="${s.hours.from}"></label><label class="fld"><span>Chiude alle</span><input type="time" name="to" value="${s.hours.to}"></label></div>
        ${IM.social.fields(s)}
        <label class="fld"><span>Numero WhatsApp dello studio</span><input name="wa" type="tel" maxlength="20" value="${IM.esc(s.wa || '')}" placeholder="Es. 333 1234567" autocomplete="off"></label>
        <label class="switch"><input type="checkbox" name="waOn" ${s.waOn ? 'checked' : ''}><span class="sw"></span><b>Mostra il bottone «WhatsApp» ai clienti registrati</b></label>
        ${IM.social.mailFields(s)}

        <button class="btn primary big" type="submit">${IM.ico('check')} Salva la scheda</button></form>`;
    }
    if (tab === 'tk') html += `<button class="btn primary block" data-a="newTicket">${IM.ico('bug')} Apri un nuovo ticket</button>` + (tks.length ? tks.map((t) => ticketCard(t, false)).join('') : h.empty('Nessun ticket aperto.', 'bug'));
    html += tab === 'home' ? settings() : '';
    return { title: 'Bottega', icon: 'door', html, wide: true };
  }
  IM.IN.chatToggle = (el) => {
    const s = IM.myStudio(); s.chatEnabled = el.checked;
    IM.sfx(el.checked ? 'pop' : 'click'); IM.save(); IM.applyFilters(); IM.refresh();
    IM.toast(el.checked ? 'Chat <b>attivata</b>: i clienti possono scriverti.' : 'Chat <b>disattivata</b>: riceverai solo richieste.', 'chat');
  };
  IM.A.reqReply = (el) => {
    const r = D().clientReqs.find((x) => x.id === el.dataset.id); r.status = 'risposta';
    let t = D().threads.find((x) => x.studioId === r.studioId && x.clientId === r.clientId);
    if (!t) { t = { id: IM.uid('th'), studioId: r.studioId, clientId: r.clientId, clientName: r.clientName, unreadStudio: 0, unreadClient: 0, step: 0, messages: [] }; D().threads.push(t); }
    t.messages.push({ from: 'client', text: '📩 Richiesta: ' + r.idea, t: r.t });
    t.messages.sort((a, b) => a.t - b.t);
    IM.save(); IM.go('chat', { th: t.id });
  };
  IM.A.reqArchive = (el) => { D().clientReqs.find((x) => x.id === el.dataset.id).status = 'archiviata'; IM.save(); IM.refresh(); IM.renderNav(); };
  IM.A.delArtist = (el) => {
    const a = IM.artist(el.dataset.id);
    if (IM.artistsOf(a.studioId).length <= 1) { IM.toast('Uno studio deve avere almeno un artista.', 'info'); return; }
    a.status = 'removed'; IM.save(); IM.refresh(); IM.toast(`${IM.esc(a.name)} rimosso dalla ciurma.`, 'trash');
  };
  IM.F.addArtist = (f) => {
    const s = IM.myStudio();
    const tags = f.tags.value.split(/[\s,]+/).filter(Boolean).map(IM.tagNorm).filter((t) => t.length > 1);
    const pierc = f.kind && f.kind.value === 'piercer';
    // un piercer ha specialità di piercing, non stili di tatuaggio
    if (pierc) { const ok = tags.filter((t) => IM.pc.TAGS.includes(t)); tags.length = 0; tags.push(...(ok.length ? ok : ['#lobo', '#helix'])); }
    const a = { id: IM.uid('a'), name: f.name.value.trim(), alias: f.alias.value.trim(), studioId: s.id, guest: false, tags: tags.length ? tags : [pierc ? '#lobo' : s.tags[0]], years: 1, seed: IM.hash(f.name.value + Date.now()), bio: (pierc ? 'Piercer' : 'Nuovo arrivo') + ' nella ciurma di ' + s.name + '.', status: 'approved' };
    if (pierc) a.kind = 'piercer';
    D().artists.push(a); IM.save(); IM.refresh(); IM.sfx('pop'); IM.toast(`Benvenuto a bordo, <b>${IM.esc(a.name)}</b>${pierc ? ' 💎' : ''}!`, 'users');
  };
  IM.F.editStudio = (f) => {
    const s = IM.studio(f.id.value);
    const so = IM.social.read(f); if (!so) return;
    const ml = IM.social.readMail(f); if (!ml) return;
    IM.social.apply(s, so, ml);
    s.tagline = f.tagline.value.trim() || s.tagline; s.desc = f.desc.value.trim() || s.desc;
    const tags = f.tags.value.split(/[\s,]+/).filter(Boolean).map(IM.tagNorm).filter((t) => t.length > 1);
    if (tags.length) s.tags = Array.from(new Set(tags)).slice(0, 8);

    const days = Array.from(f.day).filter((c) => c.checked).map((c) => +c.value);
    if (days.length) s.hours.days = days;
    s.hours.from = f.from.value || s.hours.from; s.hours.to = f.to.value || s.hours.to;
    if (f.wa) { s.wa = f.wa.value.trim().slice(0, 20); s.waOn = !!f.waOn.checked && !!s.wa.replace(/[^0-9]/g, ''); }
    IM.save(); IM.applyFilters(); IM.sfx('pop'); IM.toast('Scheda salvata!', 'check'); IM.refresh();
  };
  function publishForms(sid, arts) {
    return `<form data-form="pubWork" class="form card pad"><b>${IM.ico('camera')} Pubblica una foto</b>
        <input type="hidden" name="sid" value="${sid || ''}">
        <label class="drop"><input type="file" name="img" accept="image/*" data-ch="previewImg"><span id="img-prev">${IM.ico('upload', 'big')}<small>Scegli una foto del tatuaggio</small></span></label>
        <div class="two"><label class="fld"><span>Artista</span><select name="artist">${arts.map((a) => `<option value="${a.id}">${IM.esc(a.name)}</option>`).join('')}</select></label>
        <label class="fld"><span>Stile</span><select name="tag">${IM.dataDefs.STYLE_TAGS.map((t) => `<option>${t}</option>`).join('')}</select></label></div>
        <div class="row-btns"><button class="btn primary" type="submit">${IM.ico('upload')} Pubblica</button><button class="btn" type="button" data-a="pubDemo" data-sid="${sid || ''}">${IM.ico('sparkle')} Genera un flash di prova</button></div></form>
      ${sid ? `<form data-form="pubPost" class="form card pad"><b>${IM.ico('edit')} Scrivi un post</b><input type="hidden" name="sid" value="${sid}">
        <textarea name="text" rows="3" maxlength="400" required placeholder="Es. Flash day sabato! Disegni pronti a prezzo fisso."></textarea>
        <button class="btn primary" type="submit">${IM.ico('send')} Pubblica il post</button></form>` : ''}${IM.idee ? IM.idee.pubForm(sid, arts) : ''}`;
  }

  IM.IN.previewImg = async (el) => { const src = await IM.readImage(el.files[0], 300).catch(() => null); if (src) IM.$('#img-prev').innerHTML = `<img src="${src}" alt="Anteprima">`; };
  const addWork = (artistId, sid, tag, img) => {
    const style = IM.dataDefs.TAG_RENDER[tag] || 'traditional';
    const w = { id: IM.uid('w'), artistId, studioId: sid || (IM.artist(artistId) || {}).studioId || null, tag, style, motif: IM.pick(Math.random, IM.dataDefs.MOTIFS[style]), seed: Math.floor(Math.random() * 99999), likes: 0, t: now(), img: img || null, status: IM.res.newStatus() };
    D().works.unshift(w); IM.save(); return w;
  };
  IM.F.pubWork = async (f) => {
    const file = f.img.files[0];
    if (!file) { IM.toast('Scegli una foto, oppure genera un flash di prova.', 'info'); return; }
    let img = null; try { img = await IM.readImage(file, 720); } catch (e) { img = null; }
    if (!img) { IM.toast('Non riesco a leggere questa immagine.', 'info'); return; }
    addWork(f.artist.value, f.sid.value, f.tag.value, img);
    IM.sfx('pop'); IM.toast('Foto pubblicata nella galleria!', 'camera'); IM.refresh();
  };
  IM.A.pubDemo = (el) => {
    const f = el.closest('form').elements;
    addWork(f.artist.value, el.dataset.sid, f.tag.value, null);
    IM.sfx('pop'); IM.toast('Flash di prova pubblicato! Lo vedi nella scheda pubblica.', 'sparkle');
  };
  IM.F.pubPost = (f) => {
    D().posts.push({ id: IM.uid('p'), studioId: f.sid.value, text: f.text.value.trim(), t: now() });
    IM.save(); IM.sfx('pop'); IM.toast('Post pubblicato!', 'send'); f.text.value = '';
  };

  /* ---------- Tour (guest) ---------- */
  function guestDash() {
    const a = IM.myArtist(), tab = S.ui.mtab || 'foto';
    const stops = (a.tour || []).slice().sort((x, y) => (x.start < y.start ? -1 : 1));
    const unread = D().notifs.filter((n) => n.userId === IM.userId() && !n.read).length;
    let html = IM.res.head(a) + tabs([['foto', 'Le mie foto'], ['prof', 'Profilo'], ['tour', 'Tour'], ['agenda', 'Agenda', IM.cal.badge()], ['set', 'Altro', unread]], tab);
    if (tab === 'foto') html += IM.res.photoTab(a);
    if (tab === 'prof') html += IM.res.profileTab(a);
    if (tab === 'set') html += IM.res.otherTab(a);
    if (tab === 'agenda') html += IM.cal.pro({ aid: a.id });
    if (tab === 'tour') {
      html += `<button class="btn primary block big" data-a="tour" data-id="${a.id}">${IM.ico('ship')} Guarda la mia rotta sulla mappa</button><button class="btn block" data-a="shops">${IM.ico('box')} Fornitori di materiale</button>`;
      if (IM.isola) html += IM.isola.btn();
      html += `<div class="timeline">${stops.map((st, i) => { const s = st.studioId ? IM.studio(st.studioId) : null; const stt = IM.stopStatus(st); return `<div class="stop ${stt}"><span class="stop-n">${i + 1}</span><span class="stop-b"><b>${IM.esc(IM.paesi.of(st))}</b><small>${s ? IM.esc(s.name) : 'Studio da confermare'} · ${IM.fmtRange(st.start, st.end)}</small></span><button class="icon-btn" data-a="delStop" data-id="${st.id}" aria-label="Elimina tappa">${IM.ico('trash')}</button></div>`; }).join('')}</div>`;
      html += `<form data-form="addStop" class="form card pad"><b>${IM.ico('plus')} Aggiungi una tappa</b>
        ${IM.paesi.field('city', null, { ch: 'hostSync', label: 'Città o paese *' })}
        <label class="fld"><span>Studio ospitante</span><select name="host" id="host-sel"></select></label>
        <div class="two"><label class="fld"><span>Dal *</span><input type="date" name="start" required value="${IM.addDays(IM.today(), 60)}"></label><label class="fld"><span>Al *</span><input type="date" name="end" required value="${IM.addDays(IM.today(), 64)}"></label></div>
        <button class="btn primary" type="submit">${IM.ico('plus')} Aggiungi alla rotta</button></form>`;
    }
    return { title: 'La mia plancia', icon: 'camera', html, wide: true };
  }
  function syncHostSelect() {
    const sel = IM.$('#host-sel'); if (!sel) return;
    const c = IM.paesi.read(sel.form.city, null, true);
    const list = c ? IM.visibleStudios().filter((s) => s.city === c.name && s.region === c.region) : [];
    sel.innerHTML = '<option value="">Da confermare</option>' + list.map((s) => `<option value="${s.id}">${IM.esc(s.name)}</option>`).join('');
  }
  IM.IN.hostSync = syncHostSelect;
  IM.F.addStop = (f) => {
    const a = IM.myArtist(), c = IM.paesi.read(f.city), sid = f.host.value, s = sid ? IM.studio(sid) : null;
    if (!c) return;
    if (f.end.value < f.start.value) { IM.sfx('error'); IM.toast('La data di fine viene prima di quella di inizio.', 'info'); return; }
    a.tour.push({ id: IM.uid('ts'), city: c.name, prov: c.prov, region: c.region, lat: s ? s.lat : c.lat, lon: s ? s.lon : c.lon, studioId: sid || null, start: f.start.value, end: f.end.value });
    IM.save(); IM.sfx('pop'); IM.toast(`Tappa a <b>${IM.esc(c.name)}</b> aggiunta alla rotta!`, 'route'); IM.refresh();
  };
  IM.A.delStop = (el) => {
    const a = IM.myArtist();
    if (a.tour.length <= 1) { IM.toast('Il tour deve avere almeno una tappa.', 'info'); return; }
    a.tour = a.tour.filter((s) => s.id !== el.dataset.id); IM.save(); IM.refresh();
  };

  /* ---------- Plancia (admin) ---------- */
  function adminDash() {
    const d = D(), tab = S.ui.mtab || 'home';
    const pend = d.requests.filter((r) => r.status === 'pending' || r.status === 'changes');
    const openTk = d.tickets.filter((t) => ['aperto', 'in_lavorazione', 'verifica'].includes(t.status));
    const reps = d.reports.filter((r) => r.status === 'open');
    let html = `<div class="dash-head">${h.av(IM.me() || 4242, 'lg')}<div><h2 class="pirate">${IM.cloud && IM.cloud.on && IM.cloud.isMod() ? 'Plancia del moderatore' : 'Plancia del Capitano'}</h2><p class="muted">Tutto quello che entra sulla mappa passa da qui.</p></div></div>`;
    html += tabs([['home', 'Panoramica'], ['req', 'Richieste', d.requests.filter((r) => r.status === 'pending').length], ['tat', 'Tatuatori', IM.res.pending().length], ['studi', 'Studi'], ['tk', 'Ticket', d.tickets.filter((t) => t.status === 'aperto').length], ['tag', 'Hashtag'], ['foto', 'Approvazione foto', IM.res.checkCount()], ['rep', 'Segnalazioni', reps.length], ['ct', 'Contest', IM.ct ? IM.ct.pendingCount() : 0], ['qr', 'QR studi'], ['conv', 'Convention', IM.conv.pending().length || IM.conv.live().length], ['shops', 'Negozi', IM.pro.pendingShops()]].concat((IM.cloud && IM.cloud.on) ? [['crew', 'Ciurma']] : []), tab);
    if (tab === 'foto') html += IM.res.checkTab();
    if (tab === 'tat') html += IM.res.staffTab();
    if (tab === 'home') html += IM.volto.box();
    if (tab === 'home' && IM.res.pending().length) html += `<div class="note orange">${IM.ico('users')} <span><b>${IM.res.pending().length}</b> ${IM.res.pending().length === 1 ? 'tatuatore vuole' : 'tatuatori vogliono'} entrare in uno studio.</span><button class="btn small" data-a="mtab" data-t="tat">Guarda</button></div>`;
    if (tab === 'home' && IM.res.checkCount()) html += `<div class="note orange">${IM.ico('camera')} <span><b>${IM.res.checkCount()}</b> ${IM.res.checkCount() === 1 ? 'foto nuova' : 'foto nuove'} da guardare.</span><button class="btn small" data-a="mtab" data-t="foto">Guarda</button></div>`;
    if (tab === 'crew' && (IM.cloud && IM.cloud.on)) html += IM.cloud.crewTab();
    if (tab === 'ct' && IM.ct) html += IM.ct.adminTab();
    if (tab === 'qr' && IM.qr) html += IM.qr.adminTab();
    if (tab === 'home' && IM.qr) html += IM.qr.appBtn('Il QR di InkyRoad da condividere');
    if (tab === 'home' && (IM.cloud && IM.cloud.on)) html += IM.cloud.adminHome();
    if (tab === 'home') {
      const vis = IM.visibleStudios();
      html += `<div class="kpis"><div><b>${vis.length}</b><small>studi sulla mappa</small></div><div class="${pend.length ? 'hot' : ''}"><b>${d.requests.filter((r) => r.status === 'pending').length}</b><small>richieste in attesa</small></div><div><b>${IM.guests().length}</b><small>guest verificati</small></div><div class="${openTk.length ? 'hot' : ''}"><b>${openTk.length}</b><small>ticket aperti</small></div></div>`;
      const pShops = IM.pro.pendingShops(), pConvs = IM.conv.pending().length;
      if (pShops || pConvs) html += `<div class="note orange">${IM.ico('bell')} <span>Da controllare: ${pShops ? `<button class="link" data-a="mtab" data-t="shops">${pShops} ${pShops === 1 ? 'negozio' : 'negozi'}</button>` : ''}${pShops && pConvs ? ' e ' : ''}${pConvs ? `<button class="link" data-a="mtab" data-t="conv">${pConvs} ${pConvs === 1 ? 'convention' : 'convention'}</button>` : ''} in attesa di approvazione.</span></div>`;
      html += capNote();
      if (IM.isola) html += IM.isola.adminNote();
      if (IM.learn) html += IM.learn.adminNote();
      if (IM.school) html += IM.school.adminNote();
      const counts = G.REGIONS.map((rg) => [rg, vis.filter((s) => s.region === rg.id).length]).sort((a, b) => b[1] - a[1]);
      const max = Math.max(1, ...counts.map((c) => c[1]));
      html += h.sec('Studi per regione') + `<div class="bars">${counts.map(([rg, n]) => `<button class="bar-row" data-a="region" data-id="${rg.id}"><span>${IM.esc(rg.name)}</span><span class="bar-track"><i style="width:${n / max * 100}%"></i></span><b>${n}</b></button>`).join('')}</div>`;
      html += h.sec('Registro delle decisioni') + d.log.slice().sort((a, b) => b.t - a.t).slice(0, 8).map((l) => `<div class="notif">${IM.ico('scroll')}<span>${IM.esc(l.text)}<small>${IM.esc(l.by)} · ${IM.timeAgo(l.t)}</small></span></div>`).join('');
      html += settings();
    }
    if (tab === 'req') {
      const order = { pending: 0, changes: 1, approved: 2, rejected: 3 };
      const list = d.requests.slice().sort((a, b) => order[a.status] - order[b.status] || b.t - a.t);

      html += `<p class="muted small">Tocca una richiesta per vederla e decidere. Approvando uno studio compare subito il suo puntino arancione sulla mappa.</p>`;
      html += list.length ? list.map((r) => { const [l, k] = RQ_STATUS[r.status]; const p = r.payload; return `<button class="card row-card req-row ${r.status}" data-a="reqDetail" data-id="${r.id}"><span class="rq-ico ${r.kind}">${IM.ico(r.kind === 'studio' ? 'door' : r.kind === 'piercer' ? 'gem' : 'ship')}</span><span><b>${IM.esc(p.name)}${p.alias ? ' «' + IM.esc(p.alias) + '»' : ''}</b><small>${r.kind === 'studio' ? 'Studio · ' + IM.esc(p.city) + ' · ' + IM.esc(p.owner) : r.kind === 'piercer' ? 'Piercer · ' + IM.esc(p.studioName || '') + ', ' + IM.esc(p.city || '') : 'Guest artist · ' + (p.tour || []).length + ' tappe'} · ${IM.timeAgo(r.t)}</small></span>${h.pill(l, k)}</button>`; }).join('') : h.empty('Nessuna richiesta.', 'check');
    }
    if (tab === 'studi') {
      const q = IM.norm(S.ui.aq || '');
      const all = d.studios.filter((s) => !q || IM.norm(s.name + ' ' + s.city).includes(q)).sort((a, b) => a.name.localeCompare(b.name));
      html += capNote();
      html += `<label class="search-in">${IM.ico('search')}<input type="search" placeholder="Cerca studio o città…" value="${IM.esc(S.ui.aq || '')}" data-in="aq"></label><div id="aq-res">${all.map((s) => `<div class="card row-card plain adm-studio ${s.suspended ? 'susp' : ''}"><span class="post-av">${IM.art.cover(s)}</span><span><b>${IM.esc(s.name)}</b><small>${IM.esc(IM.paesi.of(s))} · ${IM.artistsOf(s.id).length} artisti · ${s.chatEnabled ? 'chat on' : 'chat off'}${(IM.cloud && IM.cloud.on) ? ' · ' + (s.ownerId ? 'titolare: ' + IM.esc(IM.cloud.ownerName(s) || '…') : (s.demo ? 'esempio, ' : '') + 'senza titolare') : ''}</small></span>${s.suspended ? h.pill('Sospeso', 'red') : h.pill('Attivo', 'green')}<div class="mini-acts"><button class="icon-btn" data-a="studio" data-id="${s.id}" aria-label="Vedi">${IM.ico('eye')}</button><button class="icon-btn" data-a="rsAddTo" data-sid="${s.id}" aria-label="Aggiungi un tatuatore a ${IM.esc(s.name)}">${IM.ico('users')}</button><button class="icon-btn" data-a="stMove" data-id="${s.id}" aria-label="Cambia paese e indirizzo di ${IM.esc(s.name)}">${IM.ico('pin')}</button><button class="icon-btn" data-a="admEdit" data-id="${s.id}" aria-label="Modifica">${IM.ico('edit')}</button><button class="icon-btn" data-a="admSuspend" data-id="${s.id}" aria-label="${s.suspended ? 'Riattiva' : 'Sospendi'}">${IM.ico(s.suspended ? 'replay' : 'x')}</button></div></div>`).join('')}</div>`;
    }
    if (tab === 'tk') {
      const order = { aperto: 0, verifica: 1, in_lavorazione: 2, risolto: 3, chiuso: 4 };
      html += d.tickets.slice().sort((a, b) => order[a.status] - order[b.status] || b.t - a.t).map((t) => ticketCard(t, true)).join('') || h.empty('Nessun ticket.', 'bug');
    }
    if (tab === 'tag') {
      const c = {};
      d.studios.forEach((s) => s.tags.forEach((t) => { c[t] = (c[t] || 0) + 1; }));
      d.artists.forEach((a) => a.tags.forEach((t) => { c[t] = (c[t] || 0) + 1; }));
      const tags = Object.entries(c).sort((a, b) => b[1] - a[1]);
      const dup = tags.filter(([t]) => t.includes('_') && c[t.replace(/_/g, '')]);
      if (dup.length) html += `<div class="note orange">${IM.ico('info')} <span>Possibili doppioni: ${dup.map(([t]) => `<button class="link" data-a="mergeTag" data-from="${t}" data-to="${t.replace(/_/g, '')}">${t} → ${t.replace(/_/g, '')}</button>`).join(' · ')}</span></div>`;
      html += `<form data-form="mergeTags" class="form card pad"><b>Unisci due hashtag</b><div class="two"><label class="fld"><span>Questo</span><select name="from">${tags.map(([t, n]) => `<option value="${t}">${t} (${n})</option>`).join('')}</select></label><label class="fld"><span>diventa</span><select name="to">${tags.map(([t, n]) => `<option value="${t}">${t} (${n})</option>`).join('')}</select></label></div><button class="btn primary" type="submit">${IM.ico('check')} Unisci</button></form>`;
      html += `<div class="tags">${tags.map(([t, n]) => h.pill(`${IM.esc(t)} <b>${n}</b>`, t.includes('_') ? 'orange' : '')).join('')}</div>`;
    }
    if (tab === 'conv') html += IM.conv.adminTab();
    if (tab === 'shops') html += IM.pro.adminTab();
    if (tab === 'rep') {
      html += d.reports.length ? d.reports.map((r) => { const w = IM.work(r.workId); return `<div class="card rep ${r.status}">${w ? `<span class="rep-img">${h.workTile(w)}</span>` : '<span class="rep-img gone">Rimossa</span>'}<div><b>${IM.esc(r.reason)}</b><small class="muted">${IM.esc(r.by)} · ${IM.timeAgo(r.t)}${w && w.studioId && IM.studio(w.studioId) ? ' · ' + IM.esc(IM.studio(w.studioId).name) : ''}</small>${r.status === 'open' && w ? `<div class="row-btns"><button class="btn primary danger" data-a="repRemove" data-id="${r.id}">${IM.ico('trash')} Rimuovi foto</button><button class="btn" data-a="repIgnore" data-id="${r.id}">Ignora</button></div>` : h.pill(r.status === 'removed' ? 'Foto rimossa' : 'Ignorata', 'grey')}</div></div>`; }).join('') : h.empty('Nessuna segnalazione.', 'shield');
    }
    return { title: 'Plancia', icon: 'crown', html, wide: true };
  }
  IM.IN.aq = (el) => { S.ui.aq = el.value; IM.typing('aq', () => IM.refreshPart('#aq-res')); };
  // sospendere toglie lo studio dalla mappa: si chiede conferma, perché il tasto è accanto agli altri. Riattivare no
  IM.A.admSuspend = (el) => {
    const s = IM.studio(el.dataset.id); if (!s) return;
    if (s.suspended) { suspend(s); return; }
    IM.sfx('pop');
    IM.modal(`<h3>Sospendere «${IM.esc(s.name)}»?</h3><p class="muted">Sparisce dalla mappa e i clienti non lo trovano più. Non si cancella niente: lo riattivi quando vuoi da Studi.</p><div class="row-btns"><button class="btn" data-a="closeModal">Annulla</button><button class="btn primary danger" data-a="admSuspendGo" data-id="${s.id}">Sospendi</button></div>`, { cls: 'narrow' });
  };
  IM.A.admSuspendGo = (el) => { const s = IM.studio(el.dataset.id); IM.closeModal(); if (s && !s.suspended && IM.role() === 'admin') suspend(s); };
  const suspend = (s) => {
    s.suspended = !s.suspended;
    D().log.push({ id: IM.uid('l'), t: now(), text: `${s.suspended ? 'Sospeso' : 'Riattivato'} lo studio «${s.name}»`, by: IM.byWho() });
    IM.save(); IM.applyFilters(); IM.refresh(); IM.toast(`«${IM.esc(s.name)}» ${s.suspended ? 'sospeso: sparisce dalla mappa' : 'riattivato: torna sulla mappa'}.`, s.suspended ? 'x' : 'check');
  };
  IM.A.admEdit = (el) => {
    const s = IM.studio(el.dataset.id);
    IM.modal(`<h3>Modifica «${IM.esc(s.name)}»</h3><form data-form="admSave" class="form"><input type="hidden" name="id" value="${s.id}">
      <label class="fld"><span>Nome</span><input name="name" required maxlength="40" value="${IM.esc(s.name)}"></label>
      <label class="fld"><span>Frase breve</span><input name="tagline" maxlength="90" value="${IM.esc(s.tagline)}"></label>
      <label class="fld"><span>Hashtag</span><input name="tags" value="${IM.esc(s.tags.join(' '))}"></label>
      <label class="switch"><input type="checkbox" name="chat" ${s.chatEnabled ? 'checked' : ''}><span class="sw"></span><b>Chat attiva</b></label>
      ${(IM.cloud && IM.cloud.on) ? IM.cloud.ownerField(s) : ''}
      <button class="btn primary big" type="submit">${IM.ico('check')} Salva</button></form>`, { cls: 'narrow' });
  };
  /* ---------- dove si trova lo studio: paese, via e puntino ----------
     Lo cambiano il Capitano, i moderatori e il titolare (non lo staff dello studio). */
  const canMove = (s) => !!s && (IM.role() === 'admin' || (IM.role() === 'studio' && !!IM.myStudio() && IM.myStudio().id === s.id && !(IM.me() || {}).staff));
  // studi con il CAP di un altro posto: di solito registrati quando si poteva scegliere solo la città grande più vicina
  const capNote = () => {
    if (!IM.paesi.ready()) { IM.paesi.load().then(() => { if (IM.role() === 'admin' && IM.top().v === 'me' && D().studios.some(IM.paesi.suspect)) IM.refresh(); }).catch(() => {}); return ''; }
    const l = D().studios.filter((s) => s.status === 'approved' && IM.paesi.suspect(s));
    return l.length ? `<div class="note orange">${IM.ico('pin')} <span><b>${l.length === 1 ? 'Uno studio è' : l.length + ' studi sono'} nel posto sbagliato?</b> Il CAP non è quello della città segnata.${l.slice(0, 8).map((s) => `<br><button class="link" data-a="stMove" data-id="${s.id}">${IM.esc(s.name)}</button> · ${IM.esc(s.cap)} ${IM.esc(IM.paesi.of(s))}`).join('')}</span></div>` : '';
  };
  const mvMap = (c) => (c ? `${IM.map.miniSVG(c.region, c.lat, c.lon, true, c.name)}<small>${IM.ico('pin', 'tiny')} Il puntino va a <b>${IM.esc(IM.paesi.label(c))}</b>. La via esatta la trova Google Maps quando si tocca «Indicazioni».</small>` : '');
  IM.A.stMove = (el) => {
    const s = IM.studio(el.dataset.id); if (!canMove(s)) return;
    IM.paesi.load().catch(() => {}).then(() => {
      const l = IM.paesi.suspect(s), cur = IM.paesi.resolve(IM.paesi.of(s));
      IM.modal(`<h3>${IM.ico('pin')} Dove si trova «${IM.esc(s.name)}»?</h3>
        ${l ? `<div class="note orange">${IM.ico('info')} <span>Il CAP ${IM.esc(s.cap)} non è di ${IM.esc(s.city)}. È di:</span></div><div class="tags">${l.slice(0, 24).map((c) => `<button type="button" class="tag" data-a="mvHint" data-v="${IM.esc(IM.paesi.label(c))}">${IM.esc(c.name)}</button>`).join('')}</div>` : ''}
        <form data-form="stMoveSave" class="form"><input type="hidden" name="id" value="${s.id}">
        ${IM.paesi.field('city', s, { ch: 'mvCity', label: 'Città o paese *' })}
        <div class="two"><label class="fld"><span>Via e numero civico *</span><input name="address" required maxlength="60" value="${IM.esc(s.address)}"></label>
        <label class="fld"><span>CAP *</span><input name="cap" required inputmode="numeric" maxlength="5" value="${IM.esc(s.cap)}"></label></div>
        <div class="wz-map" id="mv-map">${mvMap(cur)}</div>
        <div class="row-btns"><button type="button" class="btn" data-a="closeModal">Annulla</button><button class="btn primary" type="submit">${IM.ico('check')} Salva</button></div></form>`, { cls: 'narrow' });
    });
  };
  IM.A.mvHint = (el) => { const i = IM.$('#modal-root input[data-in=paese]'); i.value = el.dataset.v; IM.$$('#modal-root .tags .tag').forEach((b) => b.classList.toggle('on', b === el)); i.dispatchEvent(new Event('change', { bubbles: true })); };
  IM.IN.mvCity = (el) => {
    const c = IM.paesi.resolve(el.value); if (!c) return;
    IM.$('#mv-map').innerHTML = mvMap(c); if (c.cap) el.form.cap.value = c.cap;
  };
  IM.F.stMoveSave = (f) => {
    const s = IM.studio(f.id.value); if (!canMove(s)) return;
    const c = IM.paesi.read(f.city, s); if (!c) return;
    const address = f.address.value.trim(), cap = f.cap.value.trim();
    if (!address || !/^\d{5}$/.test(cap)) { IM.sfx('error'); IM.toast(address ? 'Il CAP deve avere 5 cifre.' : 'Scrivi via e numero civico.', 'info'); return; }
    const from = IM.paesi.of(s);
    if (!c.same) Object.assign(s, { city: c.name, prov: c.prov, region: c.region }, IM.paesi.spot(c, s.id));
    s.address = address; s.cap = cap;
    if (IM.role() === 'admin') {
      if (!c.same) D().artists.forEach((a) => (a.tour || []).forEach((st) => { if (st.studioId === s.id) Object.assign(st, { city: s.city, prov: s.prov, region: s.region, lat: s.lat, lon: s.lon }); }));
      D().log.push({ id: IM.uid('l'), t: now(), text: `Spostato «${s.name}» da ${from} a ${IM.paesi.of(s)}`, by: IM.byWho() });
    }
    IM.closeModal(); IM.save(); IM.applyFilters(); IM.refresh(); IM.sfx('pop');
    IM.toast(c.same ? 'Indirizzo salvato.' : `<b>${IM.esc(s.name)}</b> ora è a <b>${IM.esc(IM.paesi.of(s))}</b>.`, 'pin', 'gold');
    if (!c.same) { if (IM.isMobile()) IM.setSheet('peek'); IM.map.flash(s.id); IM.map.flyTo({ lat: s.lat, lon: s.lon }, 14); }
  };
  IM.F.admSave = async (f) => {
    const s = IM.studio(f.id.value);
    if ((IM.cloud && IM.cloud.on) && f.owner) { try { if (await IM.cloud.saveOwner(s, f.owner.value || null)) IM.toast(f.owner.value ? 'Titolare affidato ⚓' : 'Studio senza titolare', 'check'); } catch (e) { IM.toast('Titolare non salvato: ' + IM.esc(e.message || e), 'info'); } }
    s.name = f.name.value.trim() || s.name; s.tagline = f.tagline.value.trim();
    const tags = f.tags.value.split(/[\s,]+/).filter(Boolean).map(IM.tagNorm).filter((t) => t.length > 1);
    if (tags.length) s.tags = Array.from(new Set(tags));
    s.chatEnabled = f.chat.checked;
    D().log.push({ id: IM.uid('l'), t: now(), text: `Modificata la scheda di «${s.name}»`, by: IM.byWho() });
    IM.closeModal(); IM.save(); IM.applyFilters(); IM.refresh(); IM.toast('Scheda aggiornata', 'check');
  };
  const doMerge = (from, to) => {
    if (!from || !to || from === to) { IM.toast('Scegli due hashtag diversi.', 'info'); return; }
    const fix = (arr) => Array.from(new Set(arr.map((t) => (t === from ? to : t))));
    D().studios.forEach((s) => { s.tags = fix(s.tags); });
    D().artists.forEach((a) => { a.tags = fix(a.tags); });
    D().works.forEach((w) => { if (w.tag === from) w.tag = to; });
    S.ui.filters.tags = fix(S.ui.filters.tags);
    D().log.push({ id: IM.uid('l'), t: now(), text: `Unito l'hashtag ${from} in ${to}`, by: IM.byWho() });
    IM.save(); IM.applyFilters(); IM.refresh(); IM.sfx('pop'); IM.toast(`${IM.esc(from)} unito in <b>${IM.esc(to)}</b>`, 'hash');
  };
  IM.A.mergeTag = (el) => doMerge(el.dataset.from, el.dataset.to);
  IM.F.mergeTags = (f) => doMerge(f.from.value, f.to.value);
  IM.A.repRemove = (el) => {
    // come in Approvazione foto: si scrive il motivo e il tatuatore lo riceve (js/resident.js)
    const r = D().reports.find((x) => x.id === el.dataset.id);
    if (IM.work(r.workId)) return IM.A.rsNoPh({ dataset: { id: r.workId, rep: r.id } });
    r.status = 'removed'; IM.save(); IM.refresh(); IM.renderNav();
  };
  IM.A.repIgnore = (el) => { D().reports.find((x) => x.id === el.dataset.id).status = 'ignored'; IM.save(); IM.refresh(); IM.renderNav(); };

  /* ---------- dettaglio richiesta e decisione ---------- */
  IM.A.reqDetail = (el) => {
    const r = D().requests.find((x) => x.id === el.dataset.id), p = r.payload, [l, k] = RQ_STATUS[r.status];
    const open = r.status === 'pending' || r.status === 'changes';
    let body = '';
    if (r.kind === 'studio') {
      const ok = IM.pivaOk(p.piva);
      const fake = { id: 'preview-' + r.id, name: p.name, palette: IM.hash(r.id) % 6 };
      body = `<div class="rd-cover">${IM.art.cover(fake)}</div>
        <div class="rd-grid"><div class="rd-map">${IM.map.miniSVG(p.region, p.lat, p.lon, IM.paesi.ready(), p.city)}</div><div>
          <div class="kv"><span>Titolare</span><b>${IM.esc(p.owner)}</b></div>
          ${IM.social.reqMailRow(r)}
          <div class="kv"><span>P.IVA</span><b>${IM.esc(p.piva)} ${ok ? h.pill('✓ formato valido', 'green') : h.pill('⚠ non valida', 'red')}</b></div>
          <div class="kv"><span>Indirizzo</span><b>${IM.esc(p.address)}, ${IM.esc(p.cap)} ${IM.esc(IM.paesi.of(p))}</b></div>
          ${IM.paesi.suspect(p) ? `<div class="note orange">${IM.ico('info')} <span>Il CAP non è di ${IM.esc(p.city)}: dopo l'approvazione controlla il paese in Studi.</span></div>` : ''}
          <div class="kv"><span>Regione</span><b>${IM.esc(G.regionById(p.region).name)}</b></div>
          <div class="kv"><span>Chat</span><b>${p.chatEnabled ? 'Attiva' : 'Disattivata'}</b></div></div></div>
        <div class="tags">${p.tags.map((t) => h.pill(IM.esc(t), 'orange')).join('')}</div><p>${IM.esc(p.desc)}</p>`;
    } else {
      body = `<div class="rd-grid"><div class="rd-map">${IM.map.miniSVG(null, (p.tour[0] || {}).lat, (p.tour[0] || {}).lon)}</div><div>
          ${IM.social.reqMailRow(r)}<div class="kv"><span>Base</span><b>${IM.esc(p.from || '—')}</b></div>
          <div class="kv"><span>Stili</span><b>${IM.esc(p.tags.join(" "))}</b></div></div></div><p>${IM.esc(p.bio)}</p>
        <div class="timeline">${(p.tour || []).map((st, i) => `<div class="stop next"><span class="stop-n">${i + 1}</span><span class="stop-b"><b>${IM.esc(st.city)}</b><small>${st.studioId && IM.studio(st.studioId) ? IM.esc(IM.studio(st.studioId).name) : 'Da confermare'} · ${IM.fmtRange(st.start, st.end)}</small></span></div>`).join('')}</div>`;
    }
    IM.modal(`<div class="rd-head"><span class="rq-ico ${r.kind}">${IM.ico(r.kind === 'studio' ? 'door' : 'ship')}</span><div><small class="muted">${r.kind === 'studio' ? 'Richiesta di registrazione studio' : 'Richiesta di verifica guest artist'} · ${IM.timeAgo(r.t)}</small><h3>${IM.esc(p.name)}${p.alias ? ' «' + IM.esc(p.alias) + '»' : ''}</h3></div>${h.pill(l, k)}</div>
      ${r.note ? `<div class="note blue">${IM.ico('info')} <span>Nota: ${IM.esc(r.note)}</span></div>` : ''}${body}
      ${open ? `<div id="rd-acts" class="row-btns sticky"><button class="btn green big" data-a="reqApprove" data-id="${r.id}">${IM.ico('check')} Approva</button><button class="btn" data-a="reqReason" data-id="${r.id}" data-k="changes">${IM.ico('edit')} Chiedi modifiche</button><button class="btn ghost danger" data-a="reqReason" data-id="${r.id}" data-k="rejected">${IM.ico('x')} Rifiuta</button></div>` : ''}`, { cls: 'wide-modal' });
  };
  IM.A.reqReason = (el) => {
    const k = el.dataset.k;
    IM.$('#rd-acts').outerHTML = `<form data-form="reqDecide" class="form card pad"><input type="hidden" name="id" value="${el.dataset.id}"><input type="hidden" name="k" value="${k}">
      <label class="fld"><span>${k === 'rejected' ? 'Motivo del rifiuto' : 'Cosa deve sistemare?'} *</span><textarea name="note" rows="2" required autofocus placeholder="${k === 'rejected' ? 'Es. P.IVA non valida' : 'Es. manca la foto dell\'insegna'}"></textarea></label>
      <div class="row-btns"><button class="btn" type="button" data-a="closeModal">Annulla</button><button class="btn primary ${k === 'rejected' ? 'danger' : ''}" type="submit">${k === 'rejected' ? 'Rifiuta la richiesta' : 'Invia richiesta di modifiche'}</button></div></form>`;
  };
  IM.F.reqDecide = (f) => {
    const r = D().requests.find((x) => x.id === f.id.value);
    r.status = f.k.value; r.note = f.note.value.trim(); r.decidedAt = now();
    D().log.push({ id: IM.uid('l'), t: now(), text: `${r.status === 'rejected' ? 'Rifiutato' : 'Richieste modifiche a'} «${r.payload.name}»: ${r.note}`, by: IM.byWho() });
    IM.notify(r.payload.ownerUserId || r.uid, `«${r.payload.name}»: ${r.status === 'rejected' ? 'richiesta rifiutata' : 'servono modifiche'} — ${r.note}`);
    IM.closeModal(); IM.save(); IM.refresh(); IM.renderNav();
    IM.toast(r.status === 'rejected' ? 'Richiesta rifiutata.' : 'Richiesta di modifiche inviata.', 'check');
  };
  IM.A.reqApprove = (el) => {
    const r = D().requests.find((x) => x.id === el.dataset.id), p = r.payload, who = p.ownerUserId || r.uid || null;
    r.status = 'approved'; r.decidedAt = now();
    IM.closeModal();
    if (r.kind === 'studio') {
      const id = IM.uid('s');
      const at = IM.paesi.spot({ lat: p.lat, lon: p.lon }); // se intanto è arrivato un altro studio nello stesso punto, gli si mette accanto
      const s = { id, name: p.name, city: p.city, prov: p.prov || '', region: p.region, address: p.address, cap: p.cap, lat: at.lat, lon: at.lon, tags: p.tags.slice(), tagline: ((p.desc.match(/^[\s\S]*?[.!?](?=\s)/) || [p.desc])[0]).slice(0, 90), desc: p.desc, chatEnabled: !!p.chatEnabled, reply: '~1 ora', hours: { days: [2, 3, 4, 5, 6], from: '10:00', to: '19:00' }, palette: IM.hash(id) % 6, likes: 0, founded: new Date().getFullYear(), status: 'approved', suspended: false, piva: p.piva, ownerId: who, createdAt: now(), isNew: true, img: p.img || null };
      D().studios.push(s);
      // se chi apre lo studio ha già il suo profilo da tatuatore, entra con quello (foto e dobloni compresi)
      const own = who && D().artists.find((x) => x.userId === who && x.kind !== 'piercer' && x.status === 'approved');
      const a = own || { id: id + '-a0', name: p.owner, alias: '', tags: p.tags.slice(0, 2), years: 5, seed: IM.hash(p.owner), bio: 'Fondatore di ' + p.name + '. Tatua su appuntamento.', status: 'approved' };
      Object.assign(a, { studioId: id, guest: false }); if (!(a.tags || []).length) a.tags = p.tags.slice(0, 2);
      if (own) D().works.forEach((w) => { if (w.artistId === own.id) w.studioId = id; }); else D().artists.push(a);
      // lavori disegnati di esempio solo nella demo: online lo studio parte con le sue foto vere
      if (!(IM.cloud && IM.cloud.on) && !own) for (let i = 0; i < 3; i++) addWork(a.id, id, IM.pick(Math.random, a.tags), null);
      D().posts.push({ id: IM.uid('p'), studioId: id, text: '🏴‍☠️ Siamo sbarcati su InkyRoad! Scriveteci per le prime date.', t: now() });
      D().log.push({ id: IM.uid('l'), t: now(), text: `Approvato lo studio «${s.name}» (${s.city})`, by: IM.byWho() });
      IM.notify(who, `🎉 «${s.name}» è stato approvato ed è sulla mappa!`);
      IM.save(); IM.applyFilters(); IM.refresh(); IM.renderNav();
      if ((IM.cloud && IM.cloud.on) && who) IM.cloud.applyCrew(who, 'studio', id, null, true).catch((e) => IM.toast('Studio approvato, ma il titolare non è stato affidato: ' + IM.esc(e.message || e), 'info'));
      if (IM.isMobile()) IM.setSheet('peek');
      IM.map.flash(id);
      IM.map.sailTo({ lat: s.lat, lon: s.lon }, s.prov ? 14 : 5.5).then(() => {
        const pt = IM.map.screenOf(s.lat, s.lon);
        IM.confetti({ x: pt.x, y: pt.y }); IM.sfx('level');
        IM.toast(`<b>${IM.esc(s.name)}</b> approvato: il suo puntino arancione è sulla mappa!`, 'check', 'gold');
      });
    } else {
      const id = IM.uid('g');
      const a = Object.assign({ id, name: p.name, alias: p.alias || '', studioId: null, guest: true, from: p.from, tags: p.tags.slice(), years: 4, seed: IM.hash(p.name), bio: p.bio, status: 'approved', userId: who, tour: (p.tour || []).map((st) => Object.assign({}, st)) }, IM.social.pick(p));
      D().artists.push(a);
      IM.notify(who, '🎉 Il tuo profilo guest è verificato: il tuo tour è sulla mappa!');
      // lavori disegnati di esempio solo nella demo: online il profilo parte vuoto e mostra solo foto vere
      if (!(IM.cloud && IM.cloud.on)) for (let i = 0; i < 4; i++) addWork(id, null, IM.pick(Math.random, a.tags), null);
      D().log.push({ id: IM.uid('l'), t: now(), text: `Verificato il guest artist «${a.name}»`, by: IM.byWho() });
      IM.save(); IM.refresh(); IM.renderNav();
      if ((IM.cloud && IM.cloud.on) && who) IM.cloud.applyCrew(who, 'guest', null, id, true).catch((e) => IM.toast('Guest verificato, ma non collegato al suo account: ' + IM.esc(e.message || e), 'info'));
      IM.toast(`<b>${IM.esc(a.name)}</b> verificato: ecco la sua rotta!`, 'ship', 'gold'); IM.confetti({});
      IM.openTour(id);
    }
  };

  /* ================= REGISTRAZIONE STUDIO (procedura guidata) ================= */
  const WZ_STEPS = ['Lo studio', 'Dove si trova', 'Stile e chat', 'Riepilogo'];
  IM.A.wizard = () => {
    if ((IM.cloud && IM.cloud.on) && IM.role() === 'visitor') { IM.openAuth('Per registrare il tuo studio crea prima un account da tatuatore (gratis, 20 secondi).', { kind: 'tattoo' }); return; }
    IM._wz = { step: 0, d: { name: '', owner: '', phone: '', piva: '', region: '', city: '', prov: '', cityTxt: '', address: '', cap: '', tags: [], desc: '', chatEnabled: true } };
    if (IM.role() !== 'visitor' && IM.role() !== 'admin' && IM.me()) { IM._wz.d.owner = IM.me().name; }
    renderWizard();
  };
  function renderWizard(err) {
    const W = IM._wz, d = W.d, st = W.step;
    const prog = `<div class="wz-prog"><div class="wz-line"></div>${WZ_STEPS.map((n, i) => `<span class="wz-dot ${i < st ? 'done' : i === st ? 'on' : ''}"><i>${i + 1}</i><small>${n}</small></span>`).join('')}<span class="wz-ship" style="--p:${st / (WZ_STEPS.length - 1)}"><i class="wz-rock"><svg viewBox="-50 -64 100 84">${IM.art.ship()}</svg></i></span></div>`;
    let body = '';
    if (st === 0) body = `<label class="fld"><span>Nome dello studio *</span><input name="name" required maxlength="40" value="${IM.esc(d.name)}" placeholder="Es. Corallo Nero Tattoo" autofocus></label>
      <label class="fld"><span>Titolare *</span><input name="owner" required maxlength="40" value="${IM.esc(d.owner)}" placeholder="Nome e cognome"></label>
      <label class="fld"><span>Telefono</span><input name="phone" type="tel" value="${IM.esc(d.phone)}" placeholder="Facoltativo"></label>
      <label class="fld"><span>Partita IVA * <small>(11 cifre: l'owner la verifica prima di approvare)</small></span><input name="piva" required inputmode="numeric" pattern="\\d{11}" maxlength="11" value="${IM.esc(d.piva)}" placeholder="01234567897"></label>`;
    if (st === 1) {
      const c = d.city ? IM.paesi.resolve(d.cityTxt) : null;
      body = `${IM.paesi.field('city', null, { ch: 'wzCity', label: 'Città o paese * <small>(il comune in cui sei, anche piccolo)</small>', txt: d.cityTxt })}
        <div class="two"><label class="fld"><span>Via e numero civico *</span><input name="address" required maxlength="60" value="${IM.esc(d.address)}" placeholder="Via Roma 12"></label>
        <label class="fld"><span>CAP *</span><input name="cap" required inputmode="numeric" pattern="\\d{5}" maxlength="5" value="${IM.esc(d.cap)}" placeholder="20056"></label></div>
        <div class="wz-map">${IM.map.miniSVG(d.region, c ? c.lat : null, c ? c.lon : null, !!c, c && c.name)}<small>${IM.ico('pin', 'tiny')} ${c ? `Il tuo puntino arancione comparirà a <b>${IM.esc(IM.paesi.label(c))}</b> dopo l'approvazione.` : 'Scrivi il paese e toccalo nell\'elenco: qui vedi dove comparirà il tuo puntino.'}</small></div>`;
    }
    if (st === 2) body = `<div class="fld"><span>Specializzazioni * <small>(tocca per scegliere, o scrivine di nuove)</small></span><div class="tags">${IM.dataDefs.STYLE_TAGS.map((t) => `<button type="button" class="tag ${d.tags.includes(t) ? 'on' : ''}" data-a="wzTag" data-t="${t}">${t}</button>`).join('')}${d.tags.filter((t) => !IM.dataDefs.STYLE_TAGS.includes(t)).map((t) => `<button type="button" class="tag on" data-a="wzTag" data-t="${IM.esc(t)}">${IM.esc(t)}</button>`).join('')}</div>
        <div class="add-tag"><input id="wz-newtag" placeholder="#nuovohashtag" maxlength="24"><button type="button" class="btn small" data-a="wzAddTag">${IM.ico('plus')} Aggiungi</button></div></div>
      <label class="fld"><span>Descrizione *</span><textarea name="desc" required rows="3" maxlength="400" placeholder="Chi siete, cosa tatuate, come lavorate.">${IM.esc(d.desc)}</textarea></label>
      <label class="switch"><input type="checkbox" name="chat" ${d.chatEnabled ? 'checked' : ''}><span class="sw"></span><span><b>Chat con i clienti</b><small>Potrai attivarla o disattivarla quando vuoi.</small></span></label>`;
    if (st === 3) body = `<div class="rd-cover">${IM.art.cover({ id: 'wz', name: d.name || 'Il tuo studio', palette: 2 })}</div>
      <div class="kv"><span>Studio</span><b>${IM.esc(d.name)}</b></div><div class="kv"><span>Titolare</span><b>${IM.esc(d.owner)}</b></div>
      <div class="kv"><span>Indirizzo</span><b>${IM.esc(d.address)}, ${IM.esc(d.cap)} ${IM.esc(IM.paesi.of(d))}</b></div><div class="kv"><span>P.IVA</span><b>${IM.esc(d.piva)}</b></div>
      <div class="tags">${d.tags.map((t) => h.pill(IM.esc(t), 'orange')).join('')}</div>
      <label class="check"><input type="checkbox" name="ok" required><span>Confermo che i dati sono veri e che lo studio rispetta le norme igienico-sanitarie</span></label>`;
    IM.modal(`<h3>${IM.ico('flag')} Registra il tuo studio</h3>${prog}${err ? `<div class="note red">${IM.ico('info')} <span>${err}</span></div>` : ''}
      <form data-form="wz" class="form" novalidate>${body}
      <div class="row-btns">${st > 0 ? `<button type="button" class="btn" data-a="wzBack">${IM.ico('back')} Indietro</button>` : '<span></span>'}<button class="btn primary big" type="submit">${st < 3 ? 'Avanti ' + IM.ico('chevron') : IM.ico('send') + ' Invia la richiesta'}</button></div></form>`, { cls: 'wizard' });
  }
  const wzCollect = (f) => {
    const d = IM._wz.d;
    ['name', 'owner', 'phone', 'piva', 'address', 'cap', 'desc'].forEach((k) => { if (f[k]) d[k] = f[k].value.trim(); });
    if (f.city) {
      const c = IM.paesi.read(f.city, null, true); d.cityTxt = f.city.value.trim();
      Object.assign(d, c ? { city: c.name, prov: c.prov, region: c.region, lat: c.lat, lon: c.lon } : { city: '', prov: '', region: '' });
    }
    if (f.chat) d.chatEnabled = f.chat.checked;
  };
  // scelto il paese: mappa con il puntino e CAP già scritto (se il comune ne ha uno solo)
  IM.IN.wzCity = (el) => {
    const d = IM._wz.d, old = d.city + d.prov; wzCollect(el.form.elements);
    if (!d.city || d.city + d.prov === old) return;
    const c = IM.paesi.resolve(d.cityTxt); if (c.cap) { d.cap = c.cap; d.capAuto = c.cap; } else if (d.capAuto && d.cap === d.capAuto) d.cap = '';
    renderWizard();
  };
  IM.A.wzTag = (el) => { const d = IM._wz.d, t = el.dataset.t, i = d.tags.indexOf(t); if (i >= 0) d.tags.splice(i, 1); else if (d.tags.length < 6) d.tags.push(t); el.classList.toggle('on', d.tags.includes(t)); IM.sfx('click'); };
  IM.A.wzAddTag = () => { const i = IM.$('#wz-newtag'); const t = IM.tagNorm(i.value); if (t.length < 3) return; const d = IM._wz.d; wzCollect(i.form.elements); if (!d.tags.includes(t) && d.tags.length < 6) d.tags.push(t); renderWizard(); };
  IM.A.wzBack = (el) => { wzCollect(el.form.elements); IM._wz.step--; renderWizard(); };
  IM.F.wz = (f) => {
    wzCollect(f); const W = IM._wz, d = W.d;
    let err = '';
    if (W.step === 0) {
      if (!d.name || !d.owner) err = 'Nome dello studio e titolare sono obbligatori.';

      else if (!/^\d{11}$/.test(d.piva)) err = 'La partita IVA deve avere 11 cifre.';
    }
    if (W.step === 1) { if (!d.city) err = d.cityTxt ? 'Tocca il tuo paese nell\'elenco che compare mentre scrivi.' : 'Scrivi la città o il paese dello studio.'; else if (!d.address) err = 'Scrivi via e numero civico.'; else if (!/^\d{5}$/.test(d.cap)) err = 'Il CAP deve avere 5 cifre.'; }
    if (W.step === 2) { if (!d.tags.length) err = 'Scegli almeno uno stile.'; else if (d.desc.length < 10) err = 'Scrivi una descrizione di almeno 10 caratteri.'; }
    if (W.step === 3 && !f.ok.checked) err = 'Conferma che i dati sono veri.';
    if (err) { IM.sfx('error'); renderWizard(err); return; }
    if (W.step < 3) { W.step++; IM.sfx('pop'); renderWizard(); return; }
    const payload = Object.assign({}, d, IM.paesi.spot(d), { ownerUserId: (IM.cloud && IM.cloud.on) ? IM.userId() : IM.role() === 'studio' ? 'u-studio' : null });
    delete payload.cityTxt; delete payload.capAuto;
    D().requests.unshift({ id: IM.uid('r'), uid: IM.userId(), kind: 'studio', status: 'pending', t: now(), note: '', payload });
    IM.save(); IM.renderNav(); IM.sfx('level'); IM.confetti({ n: 80 });
    IM.modal(`<div class="modal-hero emoji bounce">📜</div><h3 class="pirate center">Richiesta inviata!</h3>
      <p class="center">«${IM.esc(d.name)}» è in coda nella Plancia dell'owner. Appena viene approvata, il tuo puntino arancione compare sulla mappa.</p>
      ${(IM.cloud && IM.cloud.on) ? `<p class="center muted">Ti arriva un avviso appena il Capitano decide. Intanto puoi seguirla dal tuo profilo.</p><button class="btn primary big block" data-a="closeModal">${IM.ico('check')} Ok</button>` : `<div class="note blue">${IM.ico('info')} <span><b>Demo:</b> vuoi vedere cosa succede? Passa al ruolo Admin e approvala tu.</span></div>
      <button class="btn primary big block" data-a="asAdmin">${IM.ico('crown')} Apri la Plancia Admin</button><button class="btn block" data-a="closeModal">Più tardi</button>`}`, { cls: 'narrow' });
    if ((IM.cloud && IM.cloud.on)) IM.refresh();
  };
  IM.A.asAdmin = () => { IM.closeModal(); IM.setRole('admin'); S.ui.mtab = 'req'; IM.root('me'); IM.toast('Ora sei l\'owner: tocca la richiesta per approvarla.', 'crown'); };

  /* ================= RICHIESTA GUEST ARTIST ================= */
  IM.A.guestApply = () => {
    if ((IM.cloud && IM.cloud.on) && IM.role() === 'visitor') { IM.openAuth('Crea il tuo account da tatuatore: hai subito il tuo profilo con le tue foto.', { kind: 'tattoo' }); return; }
    if (IM.role() === 'visitor') { IM.setRole('tattoo'); IM.renderChrome(); IM.root('me'); IM.res.welcome(); return; }
    const me = (IM.cloud && IM.cloud.on && IM.role() !== 'visitor') ? IM.me() : {};
    const row = (i, a, b) => `${IM.paesi.field('c' + i, null, { label: `Tappa ${i + 1}${i ? '' : ' *'}`, ph: 'Città o paese' })}<div class="two"><label class="fld"><span>Dal</span><input type="date" name="a${i}" value="${a}"></label><label class="fld"><span>Al</span><input type="date" name="b${i}" value="${b}"></label></div>`;
    IM.modal(`<h3>${IM.ico('ship')} Diventa guest artist verificato</h3><p class="muted">Dopo l'approvazione chiunque potrà cercarti e vedere il tuo tour sulla mappa.</p>
      <form data-form="guestReq" class="form">
        <div class="two"><label class="fld"><span>Nome e cognome *</span><input name="name" required maxlength="40" value="${IM.esc(me.name || '')}"></label><label class="fld"><span>Nome d'arte</span><input name="alias" maxlength="20"></label></div>
        <label class="fld"><span>Città di base</span><input name="from" maxlength="30"></label>
        ${IM.social.fields({})}
        <label class="fld"><span>Stili (separati da spazio) *</span><input name="tags" required placeholder="#blackwork #darkart"></label>
        <label class="fld"><span>Presentati in due righe</span><textarea name="bio" rows="2" maxlength="300"></textarea></label>
        ${row(0, IM.addDays(IM.today(), 30), IM.addDays(IM.today(), 34))}${row(1, '', '')}${row(2, '', '')}
        <button class="btn primary big" type="submit">${IM.ico('send')} Invia la richiesta</button></form>`, { cls: 'wizard' });
  };
  IM.F.guestReq = (f) => {
    const tour = [];
    for (let i = 0; i < 3; i++) {
      const cn = f['c' + i].value, a = f['a' + i].value, b = f['b' + i].value;
      if (!cn.trim() || !a || !b) continue;
      const c = IM.paesi.read(f['c' + i]); if (!c) return;
      const s = IM.visibleStudios().find((x) => x.city === c.name && x.region === c.region);
      tour.push({ id: IM.uid('ts'), city: c.name, prov: c.prov, region: c.region, lat: s ? s.lat : c.lat, lon: s ? s.lon : c.lon, studioId: s ? s.id : null, start: a, end: b < a ? a : b });
    }
    if (!tour.length) { IM.sfx('error'); IM.toast('Aggiungi almeno una tappa con le date.', 'info'); return; }
    const so = IM.social.read(f); if (!so) return;
    const tags = f.tags.value.split(/[\s,]+/).filter(Boolean).map(IM.tagNorm).filter((t) => t.length > 1);
    D().requests.unshift({ id: IM.uid('r'), uid: IM.userId(), kind: 'guest', status: 'pending', t: now(), note: '', payload: Object.assign({ ownerUserId: IM.userId(), name: f.name.value.trim(), alias: f.alias.value.trim(), from: f.from.value.trim(), tags: tags.length ? tags : ['#flash'], bio: f.bio.value.trim() || 'Guest artist in viaggio.', tour }, IM.social.pick(so)) });
    IM.save(); IM.renderNav(); IM.sfx('level');
    IM.modal(`<div class="modal-hero emoji bounce">⛵</div><h3 class="pirate center">Richiesta inviata!</h3><p class="center">L'owner verifica il tuo profilo. Dopo l'approvazione il tuo tour compare sulla mappa.</p>
      ${(IM.cloud && IM.cloud.on) ? `<button class="btn primary big block" data-a="closeModal">${IM.ico('check')} Ok</button>` : `<button class="btn primary big block" data-a="asAdmin">${IM.ico('crown')} Approvala ora (ruolo Admin)</button><button class="btn block" data-a="closeModal">Più tardi</button>`}`, { cls: 'narrow' });
    if ((IM.cloud && IM.cloud.on)) IM.refresh();
  };
})(window.IM);
