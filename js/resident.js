/* InkyRoad — i tatuatori con il loro account.
   - Chi si registra come tatuatore è subito guest: ha il suo profilo pubblico, lo trovi con la ricerca.
   - «Carica foto»: un tasto solo, anche più foto insieme. Si vedono subito; ogni foto nuova finisce anche in
     Plancia → Foto, dove Capitano e moderatori la approvano o la cancellano scrivendo il motivo.
   - Se vuole, chiede di entrare in uno studio. Se il titolare accetta risulta lì (ruolo «resident»); chi esce
     torna guest. Titolare: lo modifica e lo toglie. Capitano e moderatori: lo mettono e lo spostano.
   - Profilo, foto e dobloni sono suoi: lo seguono sempre.
   Nel database il ruolo è sempre 'tattoo' con artist_id (supabase/tatuatori-studio.sql). */
'use strict';
(function (IM) {
  const S = IM.S, RS = IM.res = {};
  const D = () => S.data, esc = (x) => IM.esc(x), h = () => IM.h, now = () => Date.now();
  const ON = () => !!(IM.cloud && IM.cloud.on);
  const joins = () => D().joins || (D().joins = []);
  const isAdmin = () => IM.role() === 'admin';
  const owns = (sid) => { const s = IM.myStudio(); return !!sid && !!s && s.id === sid && !(IM.staff && IM.staff.isStaff()); };
  const tattooer = (a) => !!a && a.kind !== 'piercer';
  // ha il suo account e non è il titolare dello studio in cui sta
  const linked = (a) => tattooer(a) && !!a.userId && !(a.studioId && (IM.studio(a.studioId) || {}).ownerId === a.userId);
  const LIVE = (b) => b.status === 'in_attesa' || b.status === 'confermato';
  const future = (aid) => D().bookings.filter((b) => b.artistId === aid && LIVE(b) && b.date >= IM.today());
  const studiosSorted = () => IM.visibleStudios().slice().sort((x, y) => x.city.localeCompare(y.city) || x.name.localeCompare(y.name));
  const fail = (e) => { IM.sfx('error'); IM.toast(esc((e && e.message) || String(e)), 'info'); };

  RS.is = () => IM.role() === 'resident';
  RS.myJoin = () => joins().find((j) => j.uid === IM.userId()) || null;
  RS.forStudio = (sid) => joins().filter((j) => j.studioId === sid && j.status === 'pending');
  RS.pending = () => joins().filter((j) => j.status === 'pending');
  RS.count = () => (isAdmin() ? RS.pending().length + RS.checkCount() : IM.myStudio() && owns(IM.myStudio().id) ? RS.forStudio(IM.myStudio().id).length : 0);

  /* ================= FOTO ================= */
  const RULES = 'Solo foto dei tuoi tatuaggi. Niente nudi o parti intime in vista, niente violenza, niente foto di altri. I moderatori le guardano tutte e cancellano quelle non adatte.';
  const WHY = ['Si vedono parti intime', 'Non è un tatuaggio', 'Sembra la foto di un altro artista', 'Contenuto offensivo'];
  const MAX_UP = 10;
  const mine = (aid) => D().works.filter((w) => w.artistId === aid && !w.sketch).sort((a, b) => b.t - a.t);
  // ogni foto nuova si vede subito e finisce nella lista «Approvazione foto» (online lo impone il database)
  RS.newStatus = () => (isAdmin() ? 'approved' : 'new');
  // cancella anche il file, non solo la scheda
  const removeWork = (w) => { D().works = D().works.filter((x) => x.id !== w.id); if (ON() && w.img) IM.cloud.dropFile(w.img); };
  const upBtn = (label) => `<label class="btn primary big block up-btn">${IM.ico('camera')} ${label || 'Carica foto'}<input type="file" accept="image/*" multiple data-ch="rsUp"></label>`;
  RS.upBtn = upBtn;
  IM.IN.rsUp = async (el) => {
    const a = IM.myArtist(), files = Array.from(el.files || []).slice(0, MAX_UP); if (!a || !files.length) return;
    const more = (el.files || []).length > MAX_UP, lab = el.closest('.up-btn'); if (lab) lab.classList.add('busy');
    const tag = (a.tags || [])[0] || '#flash', style = IM.dataDefs.TAG_RENDER[tag] || 'traditional'; let n = 0;
    for (const f of files) {
      let img = null; try { img = await IM.readImage(f, 1000); } catch (e) { img = null; }
      if (!img) continue;
      D().works.unshift({ id: IM.uid('w'), artistId: a.id, studioId: a.studioId || null, tag, style, motif: IM.dataDefs.MOTIFS[style][0], seed: Math.floor(Math.random() * 99999), likes: 0, t: now() + n, img, status: RS.newStatus() });
      n++;
    }
    if (lab) lab.classList.remove('busy');
    if (!n) { IM.sfx('error'); IM.toast('Non riesco a leggere questa foto: provane un\'altra.', 'info'); return; }
    IM.save(); IM.closeModal(); IM.sfx('coin'); IM.confetti({ n: 50 });
    S.ui.mtab = 'foto'; IM.root('me'); if (IM.isMobile()) IM.setSheet('full');
    IM.toast((n === 1 ? 'Foto pubblicata!' : `<b>${n}</b> foto pubblicate!`) + ' Sono già nel tuo profilo.' + (more ? ` Al massimo ${MAX_UP} alla volta.` : ''), 'camera', 'gold');
  };
  const myTile = (w) => `<button class="tile" data-a="rsPhoto" data-id="${w.id}" aria-label="Apri la foto">${IM.art.tattoo(w)}</button>`;
  // foto cancellate da un moderatore: il motivo resta qui finché non premo «Ho capito», e poi nei ticket
  const removedNotes = () => D().tickets.filter((t) => t.userId === IM.userId() && t.kind === 'photo' && t.unread);
  RS.removedHTML = () => removedNotes().map((t) => `<div class="note red">${IM.ico('info')} <span><b>Una tua foto è stata cancellata.</b> ${esc(t.body)}</span><button class="btn small" data-a="rsSeen" data-id="${t.id}">Ho capito</button></div>`).join('');
  IM.A.rsSeen = (el) => { const t = D().tickets.find((x) => x.id === el.dataset.id && x.userId === IM.userId()); if (!t) return; t.unread = false; IM.save(); IM.sfx('click'); IM.refresh(); IM.renderNav(); };
  RS.photoTab = (a) => {
    const L = mine(a.id);
    return `${RS.removedHTML()}${upBtn()}<p class="tiny muted center">${RULES}</p>
      ${L.length ? `<p class="small muted center">Tocca una foto per cambiarle stile o cancellarla.</p><div class="gallery">${L.map(myTile).join('')}</div>` : h().empty('Qui ci saranno i tuoi tatuaggi. Tocca «Carica foto» e scegline anche più di una.', 'camera')}
      <button class="btn block" data-a="artist" data-id="${a.id}">${IM.ico('eye')} Come mi vedono gli altri</button>
      <details class="rs-more"><summary>Vuoi pubblicare uno sketch da tatuare?</summary>${IM.idee ? IM.idee.pubForm(null, [a]) : ''}</details>`;
  };
  const myPhoto = (id) => { const w = IM.work(id), a = IM.myArtist(); return w && a && w.artistId === a.id ? w : null; };
  IM.A.rsPhoto = (el) => {
    const w = myPhoto(el.dataset.id); if (!w) return;
    IM.sfx('pop');
    IM.modal(`<div class="ph-big">${IM.art.tattoo(w)}</div>
      <label class="fld"><span>Stile</span><select data-ch="rsTag" data-id="${w.id}">${IM.dataDefs.STYLE_TAGS.concat(IM.dataDefs.STYLE_TAGS.includes(w.tag) ? [] : [w.tag]).map((t) => `<option ${t === w.tag ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <div class="row-btns"><button class="btn ghost danger" data-a="rsPhotoDel" data-id="${w.id}">${IM.ico('trash')} Cancella</button><button class="btn primary" data-a="closeModal">${IM.ico('check')} Fatto</button></div>`, { cls: 'narrow' });
  };
  IM.IN.rsTag = (el) => { const w = myPhoto(el.dataset.id); if (!w) return; w.tag = el.value; w.style = IM.dataDefs.TAG_RENDER[w.tag] || w.style; IM.save(); IM.sfx('click'); };
  IM.A.rsPhotoDel = (el) => { const w = myPhoto(el.dataset.id); if (!w || !confirm('Cancellare questa foto?')) return; removeWork(w); IM.save(); IM.closeModal(); IM.sfx('click'); IM.toast('Foto cancellata.', 'trash'); IM.refresh(); };

  /* ---------- Plancia: Approvazione foto (Capitano e moderatori) ---------- */
  RS.toCheck = () => D().works.filter((w) => w.status === 'new').sort((a, b) => a.t - b.t);
  const whose = (w) => { const a = IM.artist(w.artistId), s = w.studioId ? IM.studio(w.studioId) : null; return { a, s, name: a ? a.name : s ? s.name : 'Tatuatore', to: (a && a.userId) || IM.artistUser(w.artistId) || (s && s.ownerId) || null }; };
  const pages = () => (IM.tm ? IM.tm.queue.length : 0); // tatuaggi sulle pagine dei clienti (js/timbri.js)
  RS.checkCount = () => RS.toCheck().length + IM.volto.toCheck().length + pages();
  // foto personali (quella al posto dell'avatar)
  const facesHTML = () => {
    const F = IM.volto.toCheck(); if (!F.length) return '';
    return h().sec('Foto personali', `<small class="muted">${F.length}</small>`) + `<div class="ph-check">${F.map((p) => `<div class="card ph-card vo-card">${h().av(p, 'xl')}<b>${esc(p.name)}</b><small class="muted">${esc(IM.ROLE_LABEL[p.role] || '')}</small><div class="row-btns"><button class="btn green" data-a="rsFaceOk" data-u="${p.id}">${IM.ico('check')} Approva</button><button class="btn ghost danger" data-a="rsFaceNo" data-u="${p.id}">${IM.ico('trash')} Cancella</button></div></div>`).join('')}</div>`;
  };
  const faceOf = (uid) => (isAdmin() ? IM.volto.toCheck().find((p) => p.id === uid) : null);
  const faceDone = async (p, ok) => { try { await IM.volto.review(p.id, p.pic, ok); } catch (e) { fail(e); return false; } IM.save(); IM.refresh(); IM.renderNav(); return true; };
  IM.A.rsFaceOk = async (el) => { const p = faceOf(el.dataset.u); if (!p) return; el.disabled = true; if (await faceDone(p, true)) IM.sfx('coin'); else el.disabled = false; };
  const whyFields = `<label class="fld"><span>Perché la cancelli? *</span><textarea name="why" rows="3" required maxlength="300" placeholder="Scrivi il motivo"></textarea></label>`;
  IM.A.rsFaceNo = (el) => { const p = faceOf(el.dataset.u); if (!p) return; IM.sfx('pop'); IM.modal(`<h3>${IM.ico('trash')} Cancellare la foto di ${esc(p.name)}?</h3><p class="muted small">Torna il suo avatar disegnato. Legge il motivo che scrivi qui.</p><form data-form="rsFaceNo" class="form"><input type="hidden" name="u" value="${p.id}">${whyFields}<div class="row-btns"><button class="btn" type="button" data-a="closeModal">Annulla</button><button class="btn primary danger" type="submit">${IM.ico('trash')} Cancella la foto</button></div></form>`, { cls: 'narrow' }); };
  IM.F.rsFaceNo = async (f) => {
    const p = faceOf(f.u.value), why = f.why.value.trim().slice(0, 300); if (!p) { IM.closeModal(); return; }
    if (why.length < 3) { IM.sfx('error'); IM.toast('Scrivi il motivo.', 'info'); return; }
    if (!(await faceDone(p, false))) return;
    const body = `Era la tua foto personale. Motivo: ${why}`;
    D().tickets.unshift({ id: IM.uid('tk'), userId: p.id, userName: p.name, role: p.role, kind: 'photo', subject: 'Foto cancellata', category: 'Foto', body, shot: null, status: 'chiuso', t: now(), replies: [], unread: true });
    IM.notify(p.id, `📸 Una tua foto è stata cancellata. ${body}`);
    D().log.push({ id: IM.uid('l'), t: now(), by: IM.byWho(), text: `Cancellata la foto personale di ${p.name}: ${why}` });
    IM.save(); IM.closeModal(); IM.sfx('click'); IM.toast('Foto cancellata: riceve il motivo.', 'shield'); IM.refresh(); IM.renderNav();
  };
  RS.checkTab = () => {
    const L = RS.toCheck();
    if (ON() && Date.now() - (IM.cloud.crewAt || 0) > 60000) { IM.cloud.crewAt = Date.now(); Promise.all([IM.cloud.loadCrew(), IM.tm ? IM.tm.loadQueue() : null]).then(() => { IM.refresh(); IM.renderNav(); }).catch(() => {}); }
    if (!RS.checkCount()) return h().empty('Nessuna foto nuova da guardare: tutto a posto!', 'check');
    const tm = pages() ? IM.tm.checkHTML() : '';
    if (!L.length) return facesHTML() + tm;
    return facesHTML() + tm + (IM.volto.toCheck().length || tm ? h().sec('Foto dei lavori', `<small class="muted">${L.length}</small>`) : '') + `<p class="muted small">Le foto nuove sono già pubblicate. Se va bene premi <b>Approva</b>; se non è adatta premi <b>Cancella</b> e scrivi il motivo: il tatuatore lo riceve. In tutti e due i casi sparisce da qui.</p>
      ${L.length > 1 ? `<button class="btn block" data-a="rsOkAll">${IM.ico('check')} Approva tutte (${L.length})</button>` : ''}
      <div class="ph-check">${L.map((w) => { const o = whose(w); return `<div class="card ph-card"><button class="ph-img" data-a="zoomWork" data-id="${w.id}" aria-label="Ingrandisci la foto">${IM.art.tattoo(w)}</button><button class="link small" data-a="artist" data-id="${o.a ? o.a.id : ''}">${esc(o.name)}</button><small class="muted">${o.s ? esc(o.s.name) : 'Guest'} · ${esc(w.tag)}${w.sketch ? ' · sketch' : ''} · ${IM.timeAgo(w.t)}</small>
        <div class="row-btns"><button class="btn green" data-a="rsOk" data-id="${w.id}">${IM.ico('check')} Approva</button><button class="btn ghost danger" data-a="rsNoPh" data-id="${w.id}">${IM.ico('trash')} Cancella</button></div></div>`; }).join('')}</div>`;
  };
  const approve = (L) => { L.forEach((w) => { w.status = 'approved'; }); IM.save(); IM.sfx('coin'); IM.refresh(); IM.renderNav(); };
  IM.A.rsOk = (el) => { const w = IM.work(el.dataset.id); if (isAdmin() && w) approve([w]); };
  IM.A.rsOkAll = () => { const L = RS.toCheck(); if (isAdmin() && L.length && confirm(`Hai guardato tutte le ${L.length} foto?`)) approve(L); };
  // anche dalle segnalazioni (data-rep)
  IM.A.rsNoPh = (el) => {
    const w = IM.work(el.dataset.id); if (!isAdmin() || !w) return;
    IM.sfx('pop');
    IM.modal(`<h3>${IM.ico('trash')} Cancellare questa foto?</h3><p class="muted small">Sparisce dal profilo di <b>${esc(whose(w).name)}</b>, che legge il motivo che scrivi qui.</p>
      <form data-form="rsNoPh" class="form"><input type="hidden" name="id" value="${w.id}"><input type="hidden" name="rep" value="${esc(el.dataset.rep || '')}">
      <label class="fld"><span>Perché la cancelli? *</span><textarea name="why" rows="3" required maxlength="300" placeholder="Scrivi il motivo al tatuatore"></textarea></label>
      <div class="tags">${WHY.map((t) => `<button type="button" class="tag" data-a="rsWhy" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <div class="row-btns"><button class="btn" type="button" data-a="closeModal">Annulla</button><button class="btn primary danger" type="submit">${IM.ico('trash')} Cancella la foto</button></div></form>`, { cls: 'narrow' });
  };
  IM.A.rsWhy = (el) => { const t = el.closest('form').elements.why; t.value = el.dataset.t + '.'; t.focus(); IM.sfx('click'); };
  IM.F.rsNoPh = (f) => {
    const w = IM.work(f.id.value), why = f.why.value.trim().slice(0, 300); if (!isAdmin()) return;
    if (!w) { IM.closeModal(); IM.toast('Questa foto non c\'è più.', 'info'); IM.refresh(); return; }
    if (why.length < 3) { IM.sfx('error'); IM.toast('Scrivi il motivo: il tatuatore deve capire perché.', 'info'); return; }
    const o = whose(w), day = IM.fmtDay(IM.isoDay(new Date(w.t))), body = `Era la foto ${w.tag} caricata il ${day}. Motivo: ${why}`;
    if (o.to) {
      D().tickets.unshift({ id: IM.uid('tk'), userId: o.to, userName: o.name, role: 'tattoo', kind: 'photo', subject: 'Foto cancellata', category: 'Foto', body, shot: null, status: 'chiuso', t: now(), replies: [], unread: true });
      IM.notify(o.to, `📸 Una tua foto è stata cancellata. ${body}`);
    }
    const rep = f.rep.value && D().reports.find((x) => x.id === f.rep.value); if (rep) rep.status = 'removed';
    D().log.push({ id: IM.uid('l'), t: now(), by: IM.byWho(), text: `Cancellata una foto di ${o.name}: ${why}` });
    removeWork(w);
    IM.save(); IM.closeModal(); IM.sfx('click'); IM.toast('Foto cancellata: il tatuatore riceve il motivo.', 'shield'); IM.refresh(); IM.renderNav();
  };

  /* ================= STUDIO ================= */
  /* ---------- demo: le stesse regole che online applica il database ---------- */
  const setSession = (u) => { if (u && u.id === IM.userId()) { S.session = RS.demoSession(); S.ui.mtab = null; } };
  const drop = (a) => {
    const s = IM.studio(a.studioId);
    future(a.id).forEach((b) => { const st = IM.studio(b.studioId) || s; b.status = 'annullato'; b.unreadClient = true; IM.notify(b.clientId, `${a.name} non lavora più da «${st ? st.name : 'questo studio'}»: l'appuntamento del ${IM.fmtDay(b.date)} alle ${b.time} è annullato. Contatta lo studio per fissarne un altro.`); });
  };
  const place = (a, sid) => { a.studioId = sid; a.guest = !sid; a.status = 'approved'; D().works.forEach((w) => { if (w.artistId === a.id) w.studioId = sid; }); };
  const put = (uid, sid, dup) => {
    const u = D().users[uid], s = IM.studio(sid), a = u && IM.artist(u.artistId);
    if (!a || !s) throw new Error('Questo studio non è più sulla mappa.');
    if (a.studioId === sid) throw new Error('Lavora già in questo studio.');
    drop(a); place(a, sid);
    if (!(a.tags || []).length) a.tags = s.tags.slice(0, 2);
    const old = dup && IM.artist(dup);
    if (old && !old.userId) { D().works.concat(D().bookings).forEach((x) => { if (x.artistId === old.id) x.artistId = a.id; }); old.status = 'removed'; }
    u.role = 'tattoo'; D().joins = joins().filter((x) => x.uid !== uid);
    return a;
  };
  const demo = {
    ask: (sid) => { const s = IM.studio(sid), uid = IM.userId(), a = IM.myArtist(); D().joins = joins().filter((x) => x.uid !== uid); joins().push({ uid, studioId: sid, status: 'pending', t: now(), name: a.name, artistId: a.id }); IM.notify(s.ownerId, `✒️ ${a.name} chiede di entrare nella tua ciurma: rispondi da Bottega → Artisti.`); },
    cancel: () => { D().joins = joins().filter((x) => x.uid !== IM.userId()); },
    answer: (uid, ok, dup, note) => {
      const j = joins().find((x) => x.uid === uid), s = IM.studio(j.studioId);
      if (ok) { put(uid, j.studioId, dup); IM.notify(uid, `✒️ «${s.name}» ti ha accettato: ora lavori lì. Apri la tua postazione!`); } else { Object.assign(j, { status: 'rejected', note, t: now() }); IM.notify(uid, `✒️ «${s.name}» non ha accettato la tua richiesta${note ? ': ' + note : '.'}`); }
    },
    remove: (uid) => {
      const u = D().users[uid], a = IM.artist(u.artistId), s = IM.studio(a.studioId);
      drop(a); place(a, null);
      if (uid !== IM.userId()) IM.notify(uid, `✒️ Non lavori più da «${s.name}»: sei di nuovo guest. Profilo, foto e dobloni restano tuoi.`);
      if (s.ownerId !== IM.userId()) IM.notify(s.ownerId, `✒️ ${a.name} non lavora più nel tuo studio.`);
      setSession(u);
    },
    move: (uid, sid) => {
      const u = D().users[uid], old = IM.studio((IM.artist(u.artistId) || {}).studioId), a = put(uid, sid), s = IM.studio(sid);
      IM.notify(uid, `✒️ Ora lavori da «${s.name}»: ti ci ha messo il Capitano. Apri la tua postazione!`);
      IM.notify(s.ownerId, `✒️ ${a.name} è entrato nella tua ciurma: lo ha deciso il Capitano.`);
      if (old) IM.notify(old.ownerId, `✒️ ${a.name} non lavora più nel tuo studio: lo ha spostato il Capitano.`);
    }
  };
  const cloud = {
    ask: (sid) => IM.cloud.joinCall('join_ask', { p_studio: sid }),
    cancel: () => IM.cloud.joinCall('join_cancel', {}),
    answer: (uid, ok, dup, note) => IM.cloud.joinCall('join_answer', { p_uid: uid, p_ok: ok, p_artist: dup || null, p_note: note || null }),
    remove: (uid) => IM.cloud.joinCall('join_remove', { p_uid: uid }),
    move: (uid, sid) => IM.cloud.joinCall('join_move', { p_uid: uid, p_studio: sid })
  };
  // esegue, avvisa se qualcosa non va, ridisegna
  const run = async (what, args, btn) => {
    if (btn) btn.disabled = true;
    try { await (ON() ? cloud : demo)[what](...args); } catch (e) { if (btn) btn.disabled = false; fail(e); return false; }
    IM.save(); IM.closeModal(); IM.applyFilters(); IM.renderChrome(); IM.refresh();
    return true;
  };

  /* ---------- il guest che vuole entrare in uno studio ---------- */
  RS.studioBlock = () => {
    if (IM.role() !== 'guest') return '';
    const j = RS.myJoin(), s = j && IM.studio(j.studioId);
    if (j && j.status === 'pending') return `<div class="note orange">${IM.ico('clock')} <span>Hai chiesto di entrare da <b>${esc(s ? s.name : 'uno studio')}</b> ${IM.timeAgo(j.t)}. ${s && s.ownerId ? 'Aspetta la risposta del titolare.' : 'Lo studio non ha ancora un titolare: risponde il Capitano.'}</span></div>
      <button class="btn block ghost danger" data-a="rsCancel">${IM.ico('x')} Annulla la richiesta</button>`;
    return `${j ? `<div class="note grey">${IM.ico('info')} <span><b>${esc(s ? s.name : 'Lo studio')}</b> non ha accettato la tua richiesta${j.note ? ': «' + esc(j.note) + '»' : ''}.</span></div>` : ''}
      <p class="small muted">Sei un guest: hai il tuo profilo e lavori dove vuoi. Se lavori in uno studio che è sulla mappa puoi entrarci, ma non è obbligatorio.</p>
      <button class="btn block" data-a="rsAsk">${IM.ico('users')} Entra in uno studio</button><button class="btn block" data-a="wizard">${IM.ico('door')} Ho uno studio mio: registralo</button>`;
  };
  RS.studioBtn = (s) => {
    if (IM.role() !== 'guest') return '';
    const j = RS.myJoin();
    if (j && j.status === 'pending') return j.studioId === s.id ? `<div class="note orange">${IM.ico('clock')} <span>Hai chiesto di lavorare qui: aspetta la risposta.</span></div>` : '';
    return `<button class="btn block" data-a="rsAsk" data-sid="${s.id}">${IM.ico('users')} Lavori qui? Chiedi di entrare nello studio</button>`;
  };
  IM.A.rsAsk = (el) => {
    if (IM.role() !== 'guest' || !IM.myArtist()) return;
    const list = studiosSorted(), sid = el.dataset.sid || '';
    if (!list.length) { IM.toast('Sulla mappa non c\'è ancora nessuno studio.', 'info'); return; }
    IM.sfx('pop');
    IM.modal(`<h3>${IM.ico('users')} Entra in uno studio</h3><p class="muted">Il titolare vede il tuo profilo e le tue foto. Se ti accetta risulti nel suo studio.</p>
      <form data-form="rsAsk" class="form"><label class="fld"><span>In quale studio lavori?</span><select name="sid" required><option value="">— scegli lo studio —</option>${list.map((s) => `<option value="${s.id}" ${s.id === sid ? 'selected' : ''}>${esc(s.city)} · ${esc(s.name)}</option>`).join('')}</select></label>
        <button class="btn primary big" type="submit">${IM.ico('send')} Invia la richiesta</button></form>`, { cls: 'narrow' });
  };
  IM.F.rsAsk = async (f, ev, form) => {
    const s = IM.studio(f.sid.value); if (!s) { IM.sfx('error'); IM.toast('Scegli lo studio.', 'info'); return; }
    if (await run('ask', [s.id], form.querySelector('[type=submit]'))) { IM.sfx('level'); IM.confetti({ n: 60 }); IM.toast(`Richiesta inviata a <b>${esc(s.name)}</b>: ti avvisiamo quando risponde.`, 'send', 'gold'); }
  };
  IM.A.rsCancel = async (el) => { if (await run('cancel', [], el)) IM.toast('Richiesta annullata.', 'trash'); };

  /* ---------- il titolare (o la Plancia): risponde ---------- */
  const joinCard = (j, admin) => {
    const s = IM.studio(j.studioId), a = IM.artist(j.artistId) || { name: j.name, tags: [], seed: 1 }, free = admin ? [] : IM.artistsOf(j.studioId).filter((x) => tattooer(x) && !x.userId), ws = a.id ? IM.worksOfArtist(a.id).slice(0, 3) : [];
    return `<div class="card pad rs-join"><div class="al-h">${h().av(a)}<div><b>${esc(a.name)}</b><small class="muted">${admin ? 'Vuole entrare da ' + esc(s ? s.name + ', ' + s.city : 'uno studio che non c\'è più') + ' · ' : ''}${IM.timeAgo(j.t)}</small></div></div>
      ${(a.tags || []).length ? `<div class="tags">${a.tags.map((t) => h().pill(esc(t), 'orange')).join('')}</div>` : ''}${a.bio ? `<p class="small">${esc(a.bio)}</p>` : ''}${ws.length ? `<div class="gallery">${ws.map(h().workTile).join('')}</div>` : ''}${IM.social.row(a)}
      ${a.id ? `<button class="btn block" data-a="artist" data-id="${a.id}">${IM.ico('eye')} Vedi il profilo</button>` : ''}
      ${free.length ? `<label class="fld"><span>È già tra i tuoi artisti?</span><select id="rs-link-${j.uid}"><option value="">No, è nuovo</option>${free.map((x) => `<option value="${x.id}">Sì, è ${esc(x.name)}</option>`).join('')}</select></label>` : ''}
      ${admin ? `<label class="fld"><span>Studio</span><select id="rs-sid-${j.uid}">${studiosSorted().map((x) => `<option value="${x.id}" ${x.id === j.studioId ? 'selected' : ''}>${esc(x.city)} · ${esc(x.name)}</option>`).join('')}</select></label>` : ''}
      <div class="row-btns"><button class="btn primary" data-a="rsYes" data-u="${j.uid}">${IM.ico('check')} Accetta</button><button class="btn" data-a="rsNoAsk" data-u="${j.uid}">${IM.ico('x')} Rifiuta</button></div></div>`;
  };
  RS.ownerBlock = (sid) => { const L = RS.forStudio(sid); return L.length && owns(sid) ? h().sec('Vogliono entrare nel tuo studio', `<small class="muted">${L.length}</small>`) + L.map((j) => joinCard(j, false)).join('') + h().sec('La tua ciurma') : ''; };
  RS.adminBlock = () => { const L = RS.pending(); return L.length ? h().sec('Tatuatori che vogliono entrare in uno studio', `<small class="muted">${L.length}</small>`) + `<p class="muted small">Di solito risponde il titolare. Puoi farlo anche tu, scegliendo un altro studio se serve.</p>` + L.map((j) => joinCard(j, true)).join('') : ''; };
  const joinFor = (el) => { const j = joins().find((x) => x.uid === el.dataset.u && x.status === 'pending'); return j && (isAdmin() || owns(j.studioId)) ? j : null; };
  IM.A.rsYes = async (el) => {
    const j = joinFor(el); if (!j) return;
    const sel = IM.$('#rs-link-' + j.uid), to = IM.$('#rs-sid-' + j.uid), sid = to ? to.value : j.studioId, name = j.name;
    if (await (sid !== j.studioId ? run('move', [j.uid, sid], el) : run('answer', [j.uid, true, sel ? sel.value : null], el))) { IM.sfx('level'); IM.confetti({ n: 70 }); IM.toast(`<b>${esc(name)}</b> ora lavora da <b>${esc((IM.studio(sid) || {}).name || 'questo studio')}</b>!`, 'users', 'gold'); }
  };
  IM.A.rsNoAsk = (el) => {
    const j = joinFor(el); if (!j) return;
    IM.modal(`<h3>Rifiutare ${esc(j.name)}?</h3><form data-form="rsNo" class="form"><input type="hidden" name="u" value="${j.uid}"><label class="fld"><span>Vuoi dirgli perché? (facoltativo)</span><input name="note" maxlength="120" placeholder="Es. al momento siamo al completo"></label>
      <div class="row-btns"><button class="btn" type="button" data-a="closeModal">Annulla</button><button class="btn primary danger" type="submit">${IM.ico('x')} Rifiuta</button></div></form>`, { cls: 'narrow' });
  };
  IM.F.rsNo = async (f, ev, form) => { const j = joinFor({ dataset: { u: f.u.value } }); if (j && await run('answer', [j.uid, false, null, f.note.value.trim().slice(0, 120)], form.querySelector('[type=submit]'))) IM.toast('Richiesta rifiutata: riceve un avviso.', 'check'); };

  /* ---------- profilo: modificare e togliere ---------- */
  const mayEdit = (a) => tattooer(a) && (isAdmin() || owns(a.studioId) || IM.myArtist() === a);
  const tagPick = (on) => { const all = IM.dataDefs.STYLE_TAGS.concat(on.filter((t) => !IM.dataDefs.STYLE_TAGS.includes(t))); return `<div class="fld"><span>Stili</span><div class="pc-tags">${all.map((t) => `<label><input type="checkbox" name="tag" value="${esc(t)}" ${on.includes(t) ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div></div>`; };
  RS.profForm = (a) => `<form data-form="rsProf" class="form"><input type="hidden" name="id" value="${a.id}">
      <div class="two"><label class="fld"><span>Nome *</span><input name="name" required maxlength="40" value="${esc(a.name || '')}"></label><label class="fld"><span>Nome d'arte</span><input name="alias" maxlength="20" value="${esc(a.alias || '')}"></label></div>
      ${a.guest ? `<label class="fld"><span>La tua città</span><input name="from" maxlength="30" value="${esc(a.from || '')}"></label>` : ''}
      <label class="fld"><span>Due righe su di te</span><textarea name="bio" rows="3" maxlength="300">${esc(a.bio || '')}</textarea></label>
      ${tagPick(a.tags || [])}<button class="btn primary big" type="submit">${IM.ico('check')} Salva</button></form>`;
  IM.A.rsEdit = (el) => { const a = IM.artist(el.dataset.id); if (!mayEdit(a)) return; IM.sfx('pop'); IM.modal(`<h3>${esc(a.name)}</h3>${a.userId && IM.myArtist() !== a ? '<p class="muted small">Ha il suo account: può modificare il profilo anche da solo.</p>' : ''}${RS.profForm(a)}`, { cls: 'narrow' }); };
  IM.F.rsProf = (f, ev, form) => {
    const a = IM.artist(f.id.value); if (!mayEdit(a)) return;
    const name = f.name.value.trim().slice(0, 40); if (!name) return;
    Object.assign(a, { name, alias: f.alias.value.trim().slice(0, 20), bio: f.bio.value.trim().slice(0, 300), tags: Array.from(form.querySelectorAll('input[name=tag]:checked')).map((x) => x.value).slice(0, 8) });
    if (f.from) a.from = f.from.value.trim().slice(0, 30);
    IM.save(); IM.closeModal(); IM.sfx('pop'); IM.toast('Profilo salvato!', 'check'); IM.refresh();
  };
  IM.A.rsOutAsk = (el) => {
    const a = IM.artist(el.dataset.id), self = RS.is(); if (!linked(a) || !a.studioId || !mayEdit(a)) return;
    if (!self && !isAdmin() && IM.artistsOf(a.studioId).length <= 1) { IM.toast('Uno studio deve avere almeno un artista: prima aggiungine un altro.', 'info'); return; }
    const s = IM.studio(a.studioId), n = future(a.id).length;
    IM.sfx('pop');
    IM.modal(`<h3>${self ? `Lasciare «${esc(s ? s.name : 'lo studio')}»?` : `Togliere ${esc(a.name)} dallo studio?`}</h3>
      <p>${self ? 'Torni guest. Profilo, foto e dobloni restano tuoi.' : 'Torna guest e non compare più qui. Il suo profilo, le foto e i dobloni restano suoi.'}</p>
      ${n ? `<div class="note red">${IM.ico('calendar')} <span>${n === 1 ? 'C\'è <b>1 appuntamento futuro</b>: viene annullato e il cliente riceve un avviso.' : `Ci sono <b>${n} appuntamenti futuri</b>: vengono annullati e i clienti ricevono un avviso.`}</span></div>` : ''}
      <div class="row-btns"><button class="btn" data-a="closeModal">Annulla</button><button class="btn primary danger" data-a="rsOut" data-id="${a.id}">${IM.ico('door')} ${self ? 'Lascia lo studio' : 'Togli dallo studio'}</button></div>`, { cls: 'narrow' });
  };
  IM.A.rsOut = async (el) => {
    const a = IM.artist(el.dataset.id), self = RS.is(); if (!linked(a) || !mayEdit(a)) return;
    const name = a.name;
    if (!(await run('remove', [a.userId], el))) return;
    IM.toast(self ? 'Hai lasciato lo studio: sei di nuovo guest.' : `<b>${esc(name)}</b> non lavora più qui.`, 'door');
    if (self && !ON()) IM.root('me');
  };
  // «Rimuovi» dagli artisti: chi ha il suo account esce dallo studio, non sparisce il suo profilo
  const baseDel = IM.A.delArtist;
  IM.A.delArtist = (el) => (linked(IM.artist(el.dataset.id)) ? IM.A.rsOutAsk(el) : baseDel(el));

  /* ---------- Capitano e moderatori, dalla scheda dell'artista ---------- */
  RS.adminBtns = (a) => (isAdmin() && linked(a) ? `<div class="row-btns"><button class="btn" data-a="rsMoveAsk" data-id="${a.id}">${IM.ico('door')} ${a.studioId ? 'Sposta in un altro studio' : 'Metti in uno studio'}</button>${a.studioId ? `<button class="btn ghost danger" data-a="rsOutAsk" data-id="${a.id}">${IM.ico('x')} Togli dallo studio</button>` : ''}</div>` : '');
  /* scheda «Tatuatori» della Plancia: tutti quelli con un account, e in quale studio stanno */
  const people = () => (ON() ? (IM.cloud.crew || []) : Object.values(D().users || {})).filter((u) => u.role === 'tattoo' || u.role === 'guest')
    .map((u) => { const aid = ON() ? u.artist_id : u.artistId, a = aid ? IM.artist(aid) : null, s = a && a.studioId ? IM.studio(a.studioId) : null; return { uid: u.id, name: (a && a.name) || u.name, a, s, face: { seed: (a || u).seed, pic: (a && a.pic) || u.pic } }; })
    .sort((x, y) => (x.s ? 1 : 0) - (y.s ? 1 : 0) || x.name.localeCompare(y.name));
  const rows = () => {
    const q = IM.norm(S.ui.rtq || ''), L = people().filter((p) => !q || IM.norm([p.name, p.a && p.a.alias, p.a && p.a.insta, p.s ? p.s.name + ' ' + p.s.city : 'guest'].filter(Boolean).join(' ')).includes(q));
    return L.length ? L.map((p) => `<div class="card row-card plain rs-row">${h().av(p.face)}<span><b>${esc(p.name)}</b><small>${p.s ? `${IM.ico('door', 'tiny')} ${esc(p.s.name)} · ${esc(p.s.city)}` : '⛵ Guest'}</small></span><div class="mini-acts"><button class="btn small ${p.s ? '' : 'primary'}" data-a="rsMoveAsk" data-u="${p.uid}">${p.s ? 'Sposta' : 'Metti in uno studio'}</button>${p.a ? `<button class="icon-btn" data-a="artist" data-id="${p.a.id}" aria-label="Vedi il profilo di ${esc(p.name)}">${IM.ico('eye')}</button>` : ''}${p.s ? `<button class="icon-btn" data-a="rsOutAsk" data-id="${p.a.id}" aria-label="Togli ${esc(p.name)} dallo studio">${IM.ico('x')}</button>` : ''}</div></div>`).join('') : h().empty(q ? 'Nessun tatuatore trovato.' : 'Ancora nessun tatuatore registrato.', 'users');
  };
  RS.staffTab = () => {
    if (ON() && !IM.cloud.crew) { IM.cloud.loadCrew().then(() => IM.refresh()).catch(fail); return h().empty('Carico i tatuatori…', 'users'); }
    const L = people(), n = L.filter((p) => p.s).length;
    return RS.adminBlock() + h().sec('Tatuatori registrati', `<small class="muted">${n} in uno studio · ${L.length - n} guest</small>`) + `<button class="btn primary block" data-a="rsAddTo">${IM.ico('plus')} Aggiungi un tatuatore a uno studio</button>
      <label class="search-in">${IM.ico('search')}<input type="search" placeholder="Cerca nome, Instagram o studio…" value="${esc(S.ui.rtq || '')}" data-in="rtq"></label><div id="rtq-res">${rows()}</div>`;
  };
  IM.IN.rtq = (el) => { S.ui.rtq = el.value; IM.typing('rtq', () => IM.refreshPart('#rtq-res')); };
  const logMove = (name, sid) => { const s = IM.studio(sid); D().log.push({ id: IM.uid('l'), t: now(), by: IM.byWho(), text: `${name} ora lavora da «${s ? s.name : 'uno studio'}»` }); IM.save(); };
  // aggiunge a uno studio: chi ha un account, oppure solo un nome
  IM.A.rsAddTo = async (el) => {
    if (!isAdmin()) return;
    if (ON() && !IM.cloud.crew) { try { await IM.cloud.loadCrew(); } catch (e) { fail(e); return; } }
    const sid = el.dataset.sid || '', L = people().filter((p) => !sid || !p.s || p.s.id !== sid), s = IM.studio(sid);
    IM.sfx('pop');
    IM.modal(`<h3>${IM.ico('users')} Aggiungi un tatuatore${s ? ` a «${esc(s.name)}»` : ' a uno studio'}</h3><form data-form="rsAddTo" class="form">
      ${s ? `<input type="hidden" name="sid" value="${s.id}">` : `<label class="fld"><span>Studio *</span><select name="sid" required><option value="">— scegli lo studio —</option>${studiosSorted().map((x) => `<option value="${x.id}">${esc(x.city)} · ${esc(x.name)}</option>`).join('')}</select></label>`}
      <label class="fld"><span>Tatuatore registrato</span><select name="u"><option value="">— scegli —</option>${L.map((p) => `<option value="${p.uid}">${esc(p.name)} · ${p.s ? 'ora da ' + esc(p.s.name) : 'guest'}</option>`).join('')}</select></label>
      <label class="fld"><span>Oppure, se non ha un account, scrivi il nome</span><input name="name" maxlength="40" placeholder="Nome e cognome"></label>
      <p class="tiny muted">Chi ha un account porta con sé profilo, foto e dobloni, e riceve un avviso. Se cambia studio, i suoi appuntamenti futuri si annullano e i clienti vengono avvisati.</p>
      <div class="row-btns"><button class="btn" type="button" data-a="closeModal">Annulla</button><button class="btn primary" type="submit">${IM.ico('check')} Aggiungi</button></div></form>`, { cls: 'narrow' });
  };
  IM.F.rsAddTo = async (f, ev, form) => {
    const s = IM.studio(f.sid.value), p = people().find((x) => x.uid === f.u.value), name = f.name.value.trim().slice(0, 40); if (!isAdmin()) return;
    const no = (m) => { IM.sfx('error'); IM.toast(m, 'info'); };
    if (!s) return no('Scegli lo studio.');
    if (p && name) return no('Scegli un tatuatore registrato oppure scrivi un nome, non tutti e due.');
    if (!p && !name) return no('Scegli il tatuatore o scrivi il suo nome.');
    if (p && p.s && p.s.id === s.id) return no('Lavora già in questo studio.');
    if (p) { if (!(await run('move', [p.uid, s.id], form.querySelector('[type=submit]')))) return; } else {
      D().artists.push({ id: IM.uid('a'), name, alias: '', studioId: s.id, guest: false, tags: s.tags.slice(0, 1), years: 1, seed: IM.hash(name + now()), bio: `Nella ciurma di ${s.name}.`, status: 'approved' });
      IM.closeModal(); IM.applyFilters(); IM.refresh();
    }
    logMove(p ? p.name : name, s.id); IM.sfx('level'); IM.toast(`<b>${esc(p ? p.name : name)}</b> ora è da <b>${esc(s.name)}</b>.`, 'users', 'gold');
  };
  IM.A.rsMoveAsk = (el) => {
    if (!isAdmin()) return;
    const a0 = el.dataset.id ? IM.artist(el.dataset.id) : null, p = a0 ? null : people().find((x) => x.uid === el.dataset.u);
    if (a0 ? !linked(a0) : !p) return;
    const a = a0 || p.a || { id: '', name: p.name, studioId: null }, uid = a0 ? a0.userId : p.uid;
    const n = a.id ? future(a.id).length : 0;
    IM.modal(`<h3>${esc(a.name)}</h3><p class="muted">Profilo, foto e dobloni vanno con lui. Avvisiamo lui e i titolari.</p>${n ? `<div class="note red">${IM.ico('calendar')} <span>I suoi appuntamenti futuri (<b>${n}</b>) si annullano: i clienti ricevono un avviso.</span></div>` : ''}
      <form data-form="rsMove" class="form"><input type="hidden" name="u" value="${uid}"><input type="hidden" name="nm" value="${esc(a.name)}"><label class="fld"><span>Studio</span><select name="sid" required><option value="">— scegli lo studio —</option>${studiosSorted().filter((s) => s.id !== a.studioId).map((s) => `<option value="${s.id}">${esc(s.city)} · ${esc(s.name)}</option>`).join('')}</select></label>
      <div class="row-btns"><button class="btn" type="button" data-a="closeModal">Annulla</button><button class="btn primary" type="submit">${IM.ico('check')} Conferma</button></div></form>`, { cls: 'narrow' });
  };
  IM.F.rsMove = async (f, ev, form) => { const s = IM.studio(f.sid.value), n = f.nm.value, uid = f.u.value; if (!isAdmin() || !uid || !s) return; if (await run('move', [uid, s.id], form.querySelector('[type=submit]'))) { logMove(n, s.id); IM.sfx('level'); IM.toast(`<b>${esc(n)}</b> ora lavora da <b>${esc(s.name)}</b>.`, 'door', 'gold'); } };

  /* ---------- pezzi comuni della plancia del tatuatore ---------- */
  RS.profileTab = (a) => (IM.cura ? IM.cura.editBtn() : '') + RS.profForm(a) + h().sec('Instagram, TikTok, Facebook ed email') + IM.social.artForm(a);
  RS.otherTab = (a) => {
    const H = h(), coins = IM.pro.coinsOfArtist(a.id), notifs = D().notifs.filter((n) => n.userId === IM.userId()), s = a.studioId && IM.studio(a.studioId), tks = D().tickets.filter((t) => t.userId === IM.userId());
    let html = H.sec('Il tuo studio') + (s ? `<button class="card row-card" data-a="studio" data-id="${s.id}"><span class="post-av">${IM.art.cover(s)}</span><span><b>${esc(s.name)}</b><small>Lavori qui · ${esc(s.city)}</small></span>${IM.ico('chevron')}</button><button class="btn block ghost danger" data-a="rsOutAsk" data-id="${a.id}">${IM.ico('door')} Lascia lo studio</button>` : RS.studioBlock());
    html += `<button class="btn block" data-a="shops">${IM.ico('box')} Fornitori di materiale</button>` + (IM.isola ? IM.isola.btn() : '');
    html += H.sec('Dobloni dai clienti', `<small class="muted">${IM.fmtNum(coins)} in tutto</small>`) + IM.pro.giftList((g) => g.artistId === a.id, 5);
    html += H.sec('Notifiche') + (notifs.length ? notifs.slice(0, 12).map((n) => `<div class="notif ${n.read ? '' : 'unread'}">${IM.ico('bell')}<span>${esc(n.text)}<small>${IM.timeAgo(n.t)}</small></span></div>`).join('') : H.empty('Nessuna notifica.', 'bell'));
    if (notifs.some((n) => !n.read)) { notifs.forEach((n) => { n.read = true; }); IM.save(); setTimeout(IM.renderNav, 0); }
    html += H.sec('Hai un problema?', `<button class="link" data-a="newTicket">${IM.ico('plus', 'tiny')} Apri un ticket</button>`) + tks.map((t) => IM.dashKit.ticketCard(t, false)).join('');
    return html + IM.dashSettings();
  };
  RS.head = (a) => {
    const s = a.studioId && IM.studio(a.studioId), coins = IM.pro.coinsOfArtist(a.id);
    return `<div class="dash-head">${h().av(a, 'lg')}<div><h2 class="pirate">${esc(a.name)}</h2><p class="muted">${s ? `Tatuatore da <b>${esc(s.name)}</b> · ${esc(s.city)}` : h().pill(a.self ? '⛵ Guest' : IM.ico('shield', 'tiny') + ' Guest verificato', 'blue')} ${coins ? h().pill('🪙 ' + IM.fmtNum(coins), 'orange') : ''}</p></div></div>`;
  };
  RS.dash = () => {
    const a = IM.myArtist(), s = a && IM.studio(a.studioId);
    if (!a || !s) return { title: 'La mia plancia', icon: 'camera', html: h().empty('Il tuo profilo è cambiato. Ricarica la pagina.', 'info') + IM.dashSettings() };
    const tab = S.ui.mtab || 'foto', n = D().notifs.filter((x) => x.userId === IM.userId() && !x.read).length;
    let html = RS.head(a) + IM.dashKit.tabs([['foto', 'Le mie foto'], ['prof', 'Profilo'], ['agenda', 'Agenda', IM.cal.badge()], ['set', 'Altro', n]], tab);
    if (tab === 'foto') html += (IM.tm ? IM.tm.proBtn() : '') + RS.photoTab(a);
    if (tab === 'prof') html += RS.profileTab(a);
    if (tab === 'agenda') html += IM.cal.pro({ sid: s.id, aid: a.id });
    if (tab === 'set') html += RS.otherTab(a);
    return { title: 'La mia plancia', icon: 'camera', html, wide: true };
  };
  // appena registrato: una cosa sola da fare
  RS.welcome = () => {
    const a = IM.myArtist(); if (!a) return;
    IM.modal(`<div class="modal-hero emoji bounce">📸</div><h3 class="pirate center">Benvenuto a bordo, ${esc(a.name.split(' ')[0])}!</h3><p class="center">Il tuo profilo è pronto. Metti le foto dei tuoi tatuaggi: è così che ti trovano.</p>
      ${upBtn('Carica le tue foto')}<p class="tiny muted center">${RULES}</p>
      <button class="btn block" data-a="soArtEdit" data-id="${a.id}">${IM.ico('insta')} Aggiungi Instagram e TikTok</button><p class="center"><button class="link small" data-a="closeModal">Lo faccio dopo</button></p>`, { cls: 'narrow' });
  };

  /* ---------- demo ---------- */
  RS.seed = (d) => {
    if (ON() || !d.users) return;
    if (!d.users['u-tat'] || !d.users['u-tat'].artistId) {
      d.users['u-tat'] = { id: 'u-tat', role: 'tattoo', name: 'Nico Ferrante', seed: 6161, artistId: 'a-nico' };
      if (!d.artists.some((a) => a.id === 'a-nico')) d.artists.push({ id: 'a-nico', name: 'Nico Ferrante', alias: '', studioId: null, guest: true, self: true, from: 'Bergamo', tags: [], years: 0, seed: 6161, bio: '', status: 'approved', userId: 'u-tat', tour: [] });
    }
    d.joins = d.joins || [];
  };
  RS.demoSession = () => { const a = IM.artist((D().users['u-tat'] || {}).artistId); return { role: a && a.studioId ? 'resident' : 'guest', userId: 'u-tat' }; };
})(window.IM);
