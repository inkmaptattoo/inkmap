/* =====================================================================
   InkyRoad · Scuole di tatuaggio (demo e online: vedi supabase/novita.sql)
   - Nessun bottone «Sono una scuola» visibile a tutti.
   - Si entra in due modi: il Capitano crea un invito (link o codice) e lo manda
     alla scuola; oppure la scuola compila «Contatta il Capitano» (dall'elenco delle
     scuole che vedono gli allievi, o dal link nascosto …/#scuola) e il Capitano
     risponde mandando l'invito.
   - Le scuole NON sono sulla mappa: le vedono solo allievi e interessati a un corso,
     in un elenco con i corsi e le prossime partenze.
   - La scuola ha la sua pagina: scheda, corsi, e chi dice di essere suo allievo
     (con «Confermo»: aiuta il Capitano a verificare gli allievi).
   ===================================================================== */
(() => {
  const IM = window.IM, S = IM.S, D = () => S.data, esc = IM.esc, h = () => IM.h;
  const SC = IM.school = {};
  const ON = () => !!(IM.cloud && IM.cloud.on);
  const isAdmin = () => ['admin', 'mod'].includes(IM.role());
  const today = () => IM.today();
  const regName = (id) => { const r = (IM.geo.REGIONS || []).find((x) => x.id === id); return r ? r.name : ''; };
  const logIt = (text) => { D().log = D().log || []; D().log.push({ id: IM.uid('l'), t: Date.now(), by: IM.byWho(), text }); };
  const list = () => (D().schools = D().schools || []);
  const invites = () => (ON() ? (IM.cloud.schoolInvites || []) : (D().schoolInvites = D().schoolInvites || []));
  const reqs = () => (D().schoolReqs = D().schoolReqs || []);
  SC.approved = () => list().filter((s) => s.status === 'approved');
  SC.byId = (id) => list().find((s) => s.id === id);
  SC.mine = () => { const u = IM.me(); return u && u.schoolId ? SC.byId(u.schoolId) : null; };
  SC.match = (name) => { const n = IM.norm(name).replace(/[^a-z0-9]/g, ''); return n ? SC.approved().find((s) => IM.norm(s.name).replace(/[^a-z0-9]/g, '') === n) : null; };
  // chi vede l'elenco: chi ha detto che sta imparando (qualunque livello), le scuole e il Capitano
  SC.canSee = () => (isAdmin() || IM.role() === 'school' || !!(IM.learn && IM.learn.mine()));
  const link = (code) => location.origin + location.pathname + '#scuola=' + code;
  const contactLink = () => location.origin + location.pathname + '#scuola';
  const fmtDate = (d) => (d ? IM.cal.long(d) : '');
  const shortDate = (d) => { if (!d) return ''; const [y, m, g] = d.split('-').map(Number); return g + ' ' + ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'][m - 1]; };
  const nextStart = (s) => (s.courses || []).filter((c) => c.start && c.start >= today()).sort((a, b) => (a.start < b.start ? -1 : 1))[0];
  const people = () => (!ON() ? Object.values(D().users || {}) : IM.role() === 'school' ? (IM.cloud.schoolStudents || []) : (IM.learn ? IM.learn.people() : []));
  const students = (sid) => people().filter((u) => u.learn && u.learn.level === 'student' && u.learn.schoolId === sid);
  const tabsBar = (lst, cur) => `<div class="tabs scroll">${lst.map(([k, l, n]) => `<button class="tab ${cur === k ? 'on' : ''}" data-a="mtab" data-t="${k}">${l}${n ? ` <i>${n}</i>` : ''}</button>`).join('')}</div>`;
  const code6 = () => { const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c; do { c = Array.from({ length: 6 }, () => abc[Math.floor(Math.random() * abc.length)]).join(''); } while (invites().some((i) => i.code === c)); return c; };

  /* ---------- dati di prova ---------- */
  SC.seed = (d) => {
    if (d.schoolSeeded || ON() || !d.users || !d.users['u-admin']) return;
    d.schoolSeeded = 1;
    const t = Date.now();
    d.schools = [
      { id: 'sc1', name: 'Accademia del Tatuaggio', city: 'Bergamo', region: 'lom', address: 'Via Esempio 12', lat: 45.698, lon: 9.677, status: 'approved', ownerId: 'u-school',
        desc: 'Corso regionale per tatuatore e piercer, con pratica su pelle sintetica e stage in studio.', email: 'info@accademia.example', phone: '', web: '',
        courses: [{ id: 'c1', name: 'Corso regionale tatuatore', hours: '94 ore', start: IM.addDays(today(), 40), price: '' }, { id: 'c2', name: 'Corso di disegno per tatuatori', hours: '30 ore', start: IM.addDays(today(), 12), price: '450 €' }], t: t - 864e5 * 30 },
      { id: 'sc2', name: 'Milano Tattoo School', city: 'Milano', region: 'lom', address: 'Via Prova 3', lat: 45.47, lon: 9.19, status: 'approved', ownerId: null,
        desc: 'Corsi base e avanzati: igiene, macchinette, linework e colore.', email: 'corsi@mts.example', phone: '', web: '',
        courses: [{ id: 'c3', name: 'Corso igienico-sanitario', hours: '90 ore', start: IM.addDays(today(), 25), price: '' }], t: t - 864e5 * 10 }
    ];
    d.users['u-school'] = { id: 'u-school', role: 'school', name: 'Accademia del Tatuaggio', seed: 5151, schoolId: 'sc1' };
    d.schoolReqs = [{ id: 'sr1', name: 'Roma Ink Academy', city: 'Roma', contact: 'segreteria@roma.example', msg: 'Facciamo corsi regionali nel Lazio, vorremmo esserci.', t: t - 36e5 * 7, status: 'new' }];
    d.schoolInvites = [];
    // Tommaso (allievo di prova) dice di frequentare l'Accademia
    if (d.users['u-al1'] && d.users['u-al1'].learn) d.users['u-al1'].learn.schoolId = 'sc1';
  };

  /* ---------- link nascosti: …#scuola (contatto) e …#scuola=CODICE (invito) ---------- */
  SC.route = (tries = 0) => {
    // online aspetto che l'app sia pronta (dati caricati, schermata iniziale chiusa)
    const sp = document.getElementById('splash');
    const hash = location.hash || '', want = /^#(scuola|allievo)/.test(hash) || !!(SC.pend && SC.pend.get());
    if (want && (!S.session || (sp && sp.offsetParent !== null)) && tries < 40) { setTimeout(() => SC.route(tries + 1), 500); return; }
    const a = /^#allievo=([A-Za-z0-9]{8})$/.exec(hash);
    if (a) { history.replaceState(null, '', location.pathname + location.search); IM.A.scClassOpen({ dataset: { c: a[1].toUpperCase() } }); return; }
    const m = /^#scuola(?:=([A-Za-z0-9]{6}))?$/.exec(hash);
    if (!m) {
      // link aperto prima di avere l'account: dopo l'iscrizione riprendo da dove si era
      const p = SC.pend && SC.pend.get();
      if (p && IM.me()) { if (p.k === 'class') IM.A.scClassOpen({ dataset: { c: p.code } }); else IM.A.scJoinOpen({ dataset: { c: p.code } }); }
      return;
    }
    history.replaceState(null, '', location.pathname + location.search);
    if (m[1]) IM.A.scJoinOpen({ dataset: { c: m[1].toUpperCase() } }); else IM.A.scContact();
  };
  window.addEventListener('hashchange', () => SC.route());

  /* ---------- la scuola contatta il Capitano ---------- */
  IM.A.scContact = () => {
    IM.sfx('pop');
    IM.modal(`<h3>🏫 Sei una scuola di tatuaggio?</h3><p class="muted">Lascia i tuoi dati: il Capitano ti contatta e ti manda l'invito per entrare in InkyRoad.</p>
      <form data-form="scContactSave" class="form">
        <label class="fld"><span>Nome della scuola *</span><input name="name" required maxlength="60"></label>
        <label class="fld"><span>Città *</span><input name="city" required maxlength="40"></label>
        <label class="fld"><span>Email o telefono per ricontattarti *</span><input name="contact" required maxlength="80"></label>
        <label class="fld"><span>Messaggio</span><textarea name="msg" rows="3" maxlength="400" placeholder="Che corsi fate, in quale regione…"></textarea></label>
        <button class="btn primary big" type="submit">${IM.ico('send')} Manda al Capitano</button>
        <p class="tiny muted">Per ora entrano solo scuole invitate dal Capitano. I dati li vedono solo il Capitano e i moderatori, per ricontattarti.</p>
      </form>`, { cls: 'narrow' });
  };
  IM.F.scContactSave = (fe, ev, form) => {
    const f = (form || fe).elements || fe;
    const r = { id: IM.uid('sr'), name: f.name.value.trim().slice(0, 60), city: f.city.value.trim().slice(0, 40), contact: f.contact.value.trim().slice(0, 80), msg: f.msg.value.trim().slice(0, 400), t: Date.now(), status: 'new' };
    if (!r.name || !r.city || !r.contact) { IM.sfx('error'); IM.toast('Scrivi nome, città e un contatto.', 'info'); return; }
    if (ON()) { IM.cloud.schoolContact(r).then(() => { IM.closeModal(); IM.sfx('coin'); IM.toast('Fatto! Il Capitano ti ricontatta presto. 🏫', 'check', 'gold'); }).catch((e) => { IM.sfx('error'); IM.toast(e.message, 'info'); }); return; }
    reqs().push(r);
    Object.values(D().users).filter((u) => u.role === 'admin').forEach((a) => IM.notify(a.id, `🏫 La scuola «${r.name}» (${r.city}) chiede di entrare in InkyRoad.`));
    IM.save(); IM.closeModal(); IM.sfx('coin'); IM.toast('Fatto! Il Capitano ti ricontatta presto. 🏫', 'check', 'gold'); IM.renderNav && IM.renderNav();
  };

  /* ---------- Plancia: scuole, richieste e inviti ---------- */
  SC.waiting = () => list().filter((s) => s.status === 'pending');
  SC.pendingCount = () => reqs().filter((r) => r.status === 'new').length + SC.waiting().length;
  SC.adminNote = () => {
    const n = SC.pendingCount();
    return `<div class="note ${n ? 'orange' : ''}">🏫 <span>${n ? `<button class="link" data-a="scAdmin">${n} ${n === 1 ? 'scuola chiede' : 'scuole chiedono'} di entrare</button>` : `<button class="link" data-a="scAdmin">Scuole di tatuaggio (${SC.approved().length})</button>: entrano solo su tuo invito.`}</span></div>`;
  };
  IM.A.scAdmin = () => { IM.sfx('pop'); IM.go('schoolsAdmin'); };
  IM.V.schoolsAdmin = {
    render() {
      if (!isAdmin()) return { title: 'Scuole', icon: 'scroll', html: h().empty('Questa pagina è del Capitano.', 'shield') };
      const nr = reqs().filter((r) => r.status === 'new'), inv = invites().filter((i) => i.until >= today());
      let html = `<div class="note">${IM.ico('info')} <span>Le scuole non hanno un bottone per registrarsi: entrano con un tuo invito. Chi vuole contattarti usa il link nascosto qui sotto, oppure il modulo che vedono solo gli allievi.</span></div>`;
      html += `<button class="btn primary big block" data-a="scInvite">${IM.ico('plus')} Invita una scuola</button>`;
      html += `<div class="row-btns"><button class="btn" data-a="scCopy" data-t="${esc(contactLink())}">${IM.ico('send')} Copia il link «Contatta il Capitano»</button></div>`;
      html += h().sec('Chiedono di entrare', `<small class="muted">${nr.length}</small>`);
      html += nr.length ? nr.map((r) => `<div class="card pad sc-card"><b>🏫 ${esc(r.name)}</b><small class="muted">${esc(r.city)} · ${esc(r.contact)} · ${IM.timeAgo(r.t)}</small>${r.msg ? `<p class="small">${esc(r.msg)}</p>` : ''}
        <div class="row-btns"><button class="btn primary" data-a="scInvite" data-r="${r.id}">${IM.ico('send')} Manda l'invito</button><button class="btn ghost" data-a="scReqClose" data-id="${r.id}">Archivia</button></div></div>`).join('') : h().empty('Nessuna richiesta.', 'check');
      if (inv.length) html += h().sec('Inviti aperti') + inv.map((i) => `<div class="card pad sc-card"><b>${esc(i.name)}</b><small class="muted">Codice <b class="st-code">${i.code}</b> · valido fino al ${fmtDate(i.until)}</small>
        <div class="row-btns"><button class="btn" data-a="scShare" data-c="${i.code}">${IM.ico('send')} Rimanda</button><button class="btn ghost" data-a="scInvDel" data-c="${i.code}">${IM.ico('trash')} Annulla</button></div></div>`).join('');
      const wt = SC.waiting();
      if (wt.length) html += h().sec('🏫 Da approvare', `<small class="muted">${wt.length}</small>`) + wt.map((s) => `<div class="card pad sc-card"><b>🏫 ${esc(s.name)}</b><small class="muted">Registrata ${IM.timeAgo(s.t)}</small>${SC.bizCard(s)}<div class="row-btns"><button class="btn primary" data-a="scApprove" data-id="${s.id}">${IM.ico('check')} Approva</button><button class="btn" data-a="scReject" data-id="${s.id}">${IM.ico('x')} Non approvare</button></div></div>`).join('');
      html += h().sec('Scuole in InkyRoad', `<small class="muted">${list().filter((s) => s.status !== 'pending').length}</small>`);
      const shown = list().filter((s) => s.status !== 'pending');
      html += shown.length ? shown.map((s) => `<div class="card pad sc-card"><b>🏫 ${esc(s.name)}</b><small class="muted">${esc(s.city)} · ${esc(regName(s.region))} · ${(s.classes || []).length} classi · ${(s.courses || []).length} corsi · ${students(s.id).length} allievi${s.status === 'rejected' ? ' · non approvata' : ''}</small><details class="sc-det"><summary class="small">Dati aziendali</summary>${SC.bizCard(s)}</details>
        <div class="row-btns"><button class="btn" data-a="scOpen" data-id="${s.id}">${IM.ico('eye')} Vedi</button>${s.status === 'approved' ? `<button class="btn ghost" data-a="scSuspend" data-id="${s.id}">Sospendi</button>` : `<button class="btn" data-a="scSuspend" data-id="${s.id}">Riattiva</button>`}</div></div>`).join('') : h().empty('Nessuna scuola ancora.', 'scroll');
      return { title: 'Scuole di tatuaggio', icon: 'scroll', html };
    }
  };
  IM.A.scInvite = (el) => {
    if (!isAdmin()) return;
    const r = el && el.dataset && el.dataset.r ? reqs().find((x) => x.id === el.dataset.r) : null;
    IM.sfx('pop');
    IM.modal(`<h3>🏫 Invita una scuola</h3><form data-form="scInviteSave" class="form">${r ? `<input type="hidden" name="req" value="${r.id}">` : ''}
      <label class="fld"><span>Nome della scuola *</span><input name="name" required maxlength="60" value="${esc(r ? r.name : '')}"></label>
      <p class="tiny muted">Ti do un link e un codice validi 7 giorni: mandali alla scuola su WhatsApp o per email.</p>
      <button class="btn primary big" type="submit">${IM.ico('check')} Crea l'invito</button></form>`, { cls: 'narrow' });
  };
  IM.F.scInviteSave = (fe, ev, form) => {
    if (!isAdmin()) return;
    const f = (form || fe).elements || fe, name = f.name.value.trim().slice(0, 60);
    if (!name) return;
    if (ON()) { IM.cloud.schoolInvite(name, f.req ? f.req.value : null).then((code) => { IM.sfx('coin'); shareModal(invites().find((x) => x.code === code) || { code, name, until: IM.addDays(today(), 7) }); IM.refresh(); }).catch((e) => { IM.sfx('error'); IM.toast(e.message, 'info'); }); return; }
    const i = { code: code6(), name, until: IM.addDays(today(), 7), by: IM.byWho(), t: Date.now() };
    invites().push(i);
    if (f.req) { const r = reqs().find((x) => x.id === f.req.value); if (r) r.status = 'invited'; }
    logIt(`Invito a una scuola: ${name}`);
    IM.save(); IM.sfx('coin'); shareModal(i); IM.refresh();
  };
  const shareText = (i) => `Ciao! Vi invito a entrare in InkyRoad come scuola di tatuaggio: «${i.name}». Aprite questo link e create l'account della scuola: ${link(i.code)} (codice ${i.code}, valido fino al ${fmtDate(i.until)}).`;
  let invCur = null;
  IM.A.scInvQrShare = () => { if (invCur && IM.qr && IM.qr.share) IM.qr.share({ text: shareText(invCur), link: link(invCur.code), title: 'InkyRoad' }); };
  function shareModal(i) {
    invCur = i;
    IM.modal(`<h3>✅ Invito pronto</h3><p class="muted">Per <b>${esc(i.name)}</b>, valido fino al ${fmtDate(i.until)}.</p>
      ${IM.qr ? `<button class="qr-show-code qr-tapcode sc-invqr" data-a="scInvQrShare" aria-label="Condividi il QR">${IM.qr.svg(link(i.code), 200)}</button>` : ''}<div class="st-big">${i.code}</div><p class="qr-linkbox">${esc(link(i.code))}</p>
      <div class="row-btns"><a class="btn primary" href="https://wa.me/?text=${encodeURIComponent(shareText(i))}" target="_blank" rel="noopener">${IM.ico('send')} Manda su WhatsApp</a><button class="btn" data-a="scCopy" data-t="${esc(shareText(i))}">Copia il messaggio</button></div>
      ${ON() ? '' : `<p class="tiny muted">Nella demo puoi provarlo subito: apri <b>${esc(link(i.code))}</b></p>`}`, { cls: 'narrow' });
  }
  IM.A.scShare = (el) => { const i = invites().find((x) => x.code === el.dataset.c); if (i) shareModal(i); };
  IM.A.scCopy = async (el) => { try { await navigator.clipboard.writeText(el.dataset.t); IM.toast('Copiato! Incollalo su WhatsApp o in una email.', 'check'); } catch (e) { IM.toast('Copia il testo a mano.', 'info'); } };
  IM.A.scInvDel = (el) => { if (!isAdmin()) return; if (ON()) { IM.cloud.schoolInviteDel(el.dataset.c).then(() => { IM.toast('Invito annullato.', 'trash'); IM.refresh(); }).catch((e) => IM.toast(e.message, 'info')); return; } D().schoolInvites = invites().filter((x) => x.code !== el.dataset.c); IM.save(); IM.toast('Invito annullato.', 'trash'); IM.refresh(); };
  IM.A.scReqClose = (el) => { if (!isAdmin()) return; const r = reqs().find((x) => x.id === el.dataset.id); if (r) r.status = 'closed'; IM.save(); IM.refresh(); };
  IM.A.scSuspend = (el) => {
    if (!isAdmin()) return; const s = SC.byId(el.dataset.id); if (!s) return;
    s.status = s.status === 'approved' ? 'suspended' : 'approved';
    logIt(`Scuola ${s.status === 'approved' ? 'riattivata' : 'sospesa'}: ${s.name}`);
    IM.save(); IM.toast(s.status === 'approved' ? 'Scuola riattivata.' : 'Scuola sospesa: gli allievi non la vedono più.', 'check'); IM.refresh();
  };

  /* ---------- la scuola entra con l'invito e compila la registrazione ---------- */
  // se chi apre un link (invito della scuola o QR della classe) non ha ancora l'account,
  // il codice resta sul telefono per 7 giorni: dopo l'iscrizione l'app lo riprende da sola
  const PEND = 'inkmap.pendingJoin';
  const pend = {
    get() { try { const p = JSON.parse(localStorage.getItem(PEND) || 'null'); return p && Date.now() - p.t < 7 * 864e5 ? p : null; } catch (e) { return null; } },
    set(k, code) { try { localStorage.setItem(PEND, JSON.stringify({ k, code, t: Date.now() })); } catch (e) { /* niente */ } },
    clear() { try { localStorage.removeItem(PEND); } catch (e) { /* niente */ } }
  };
  SC.pend = pend;
  // partita IVA italiana: 11 cifre con la cifra di controllo
  SC.pivaOk = (p) => {
    const v = String(p || '').replace(/\D/g, ''); if (!/^\d{11}$/.test(v)) return false;
    let s = 0; for (let i = 0; i < 11; i++) { let d = +v[i]; if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; } s += d; }
    return s % 10 === 0;
  };
  const needAccount = (k, code, what) => {
    pend.set(k, code);
    IM.modal(`<h3>${k === 'school' ? '🏫' : '🎓'} Prima create l'account</h3><p class="muted">${what} Create l'account (o entrate con quello che avete): dopo l'iscrizione l'app vi riporta qui da sola.</p>
      <button class="btn primary big block" data-a="scAuth">${IM.ico('user')} Crea l'account o entra</button>`, { cls: 'narrow' });
  };
  IM.A.scAuth = () => { IM.closeModal(); if (IM.openAuth) IM.openAuth(); else if (IM.A.auth) IM.A.auth(); };
  const roleOk = () => { const u = IM.me(); return !!u && u.role === 'client'; };

  IM.A.scJoinOpen = (el) => {
    const c = (el.dataset.c || '').toUpperCase();
    const i = ON() ? { code: c, name: '' } : invites().find((x) => x.code === c && x.until >= today());
    IM.sfx('pop');
    if (!i) { pend.clear(); IM.modal(`<h3>Invito non valido</h3><p class="muted">Il codice è scaduto o è già stato usato. Chiedi un nuovo invito al Capitano.</p><button class="btn block" data-a="scContact">🏫 Contatta il Capitano</button>`, { cls: 'narrow' }); return; }
    if (!IM.me()) { needAccount('school', c, 'Il Capitano vi ha invitato a entrare in InkyRoad come scuola di tatuaggio.'); return; }
    if (!roleOk()) { pend.clear(); IM.modal(`<h3>🏫 Account non adatto</h3><p class="muted">Questo account è già usato per altro (studio, negozio, staff…). Per la scuola create un account nuovo con l'email della scuola, poi riaprite il link dell'invito.</p>`, { cls: 'narrow' }); return; }
    const regs = (IM.geo.REGIONS || []).map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join('');
    IM.modal(`<h3>🏫 Registrazione della scuola</h3><p class="muted">Compilate i dati: il Capitano li controlla e approva la scuola. Poi potete creare le classi e i QR per gli allievi.</p>
      <form data-form="scRegSave" class="form"><input type="hidden" name="code" value="${esc(c)}">
        <label class="fld"><span>Nome della scuola *</span><input name="name" required maxlength="60" value="${esc(i.name || '')}" placeholder="Come la vedranno gli allievi"></label>
        <label class="fld"><span>Ragione sociale *</span><input name="legal" required maxlength="100" placeholder="Es. Accademia del Tatuaggio S.r.l."></label>
        <label class="fld"><span>Partita IVA *</span><input name="piva" required inputmode="numeric" maxlength="13" placeholder="11 cifre" autocomplete="off"></label>
        <label class="fld"><span>Indirizzo della sede *</span><input name="address" required maxlength="80"></label>
        <div class="two"><label class="fld"><span>Città *</span><input name="city" required maxlength="40"></label><label class="fld"><span>Regione *</span><select name="region" required><option value="">Scegli…</option>${regs}</select></label></div>
        <label class="fld"><span>Referente (nome e cognome) *</span><input name="contact" required maxlength="60"></label>
        <div class="two"><label class="fld"><span>Email *</span><input name="email" type="email" required maxlength="80"></label><label class="fld"><span>Telefono *</span><input name="phone" type="tel" required maxlength="20"></label></div>
        <label class="fld"><span>Sito</span><input name="web" maxlength="80" placeholder="www…"></label>
        <label class="check"><input type="checkbox" name="ok"><span>Dichiaro che i dati sono veri e che i corsi indicati in InkyRoad sono quelli che la scuola organizza davvero (per i corsi regionali: riconosciuti dalla regione).</span></label>
        <p class="tiny muted">🔒 Ragione sociale, partita IVA e referente li vedono solo il Capitano e i moderatori. Agli allievi mostriamo nome, città, contatti e corsi.</p>
        <button class="btn primary big" type="submit">${IM.ico('check')} Invia la registrazione</button>
      </form>`, { cls: 'narrow' });
  };
  IM.F.scRegSave = (fe, ev, form) => {
    const f = (form || fe).elements || fe, u = IM.me(); if (!u) return;
    const p = {}; ['name', 'legal', 'piva', 'address', 'city', 'region', 'contact', 'email', 'phone', 'web'].forEach((k) => { p[k] = f[k].value.trim(); });
    p.piva = p.piva.replace(/\D/g, ''); p.ok = !!f.ok.checked;
    const bad = (m) => { IM.sfx('error'); IM.toast(m, 'info'); };
    if (['name', 'legal', 'address', 'city', 'region', 'contact', 'email', 'phone'].some((k) => !p[k])) return bad('Compila tutti i campi con l\'asterisco.');
    if (!SC.pivaOk(p.piva)) return bad('La partita IVA non è scritta bene: controlla le 11 cifre.');
    if (!p.ok) return bad('Spunta la dichiarazione sui corsi.');
    const code = f.code.value;
    if (ON()) {
      const btn = (form || fe).querySelector && (form || fe).querySelector('button[type="submit"]'); if (btn) btn.disabled = true;
      IM.cloud.schoolJoin(code, p).then(() => {
        pend.clear(); IM.closeModal(); IM.sfx('level');
        IM.toast('Registrazione inviata! Il Capitano la controlla e vi avvisa.', 'check', 'gold');
        try { sessionStorage.setItem('inkmap.after', 'me'); } catch (e) { /* niente */ }
        setTimeout(() => location.reload(), 1200);
      }).catch((e) => { if (btn) btn.disabled = false; bad(e.message); });
      return;
    }
    const i = invites().find((x) => x.code === code && x.until >= today());
    if (!i) return bad('Invito non valido o scaduto.');
    D().schoolBiz = D().schoolBiz || {};
    if (Object.values(D().schoolBiz).some((b) => b.piva === p.piva)) return bad('Questa partita IVA è già registrata: contatta il Capitano.');
    const g = (IM.geo.CITIES || []).find((c) => IM.norm(c.name) === IM.norm(p.city));
    const s = { id: IM.uid('sc'), name: p.name.slice(0, 60), city: p.city, region: p.region, address: p.address, desc: '', email: p.email, phone: p.phone, web: p.web,
      courses: [], classes: [], status: 'pending', ownerId: u.id, t: Date.now() };
    if (g) { s.lat = g.lat; s.lon = g.lon; }
    list().push(s);
    D().schoolBiz[s.id] = { legal: p.legal, piva: p.piva, contact: p.contact, email: p.email, phone: p.phone, invite: i.name, t: Date.now() };
    u.role = 'school'; u.schoolId = s.id; u.name = s.name; delete u.learn;
    D().schoolInvites = invites().filter((x) => x.code !== i.code);
    Object.values(D().users).filter((x) => x.role === 'admin').forEach((a) => IM.notify(a.id, `🏫 La scuola «${s.name}» si è registrata con il tuo invito: approvala nella Plancia.`));
    pend.clear(); IM.save(); IM.closeModal(); IM.setRole('school', { userId: u.id }); S.ui.mtab = 'home'; IM.root('me');
    IM.sfx('level'); IM.toast('Registrazione inviata! Il Capitano la controlla e vi avvisa.', 'check', 'gold');
  };
  // compatibilità con i vecchi bottoni «Entra come scuola»
  IM.A.scJoin = (el) => IM.A.scJoinOpen(el);

  /* ---------- Plancia: approvare le scuole registrate ---------- */
  const bizOf = (sid) => (ON() ? (IM.cloud.schoolBiz && IM.cloud.schoolBiz.get(sid)) : (D().schoolBiz || {})[sid]) || null;
  SC.bizCard = (s) => {
    const b = bizOf(s.id);
    return b ? `<div class="sc-biz small"><div><span class="muted">Ragione sociale</span> <b>${esc(b.legal)}</b></div><div><span class="muted">Partita IVA</span> <b>${esc(b.piva)}</b> ${SC.pivaOk(b.piva) ? '<span class="al-ok">✔︎ scritta bene</span>' : ''}</div>
      <div><span class="muted">Referente</span> ${esc(b.contact)} · ${esc(b.phone)}${b.email && IM.social.canSeeMails() ? ' · ' + esc(b.email) : ''}</div><div><span class="muted">Sede</span> ${esc([s.address, s.city, regName(s.region)].filter(Boolean).join(', '))}</div>
      <p class="tiny muted">Controlla la partita IVA sul sito dell'Agenzia delle Entrate («Verifica partita IVA») prima di approvare.</p></div>` : '<p class="tiny muted">Dati aziendali non disponibili.</p>';
  };
  IM.A.scApprove = (el) => {
    if (!isAdmin()) return; const s = SC.byId(el.dataset.id); if (!s) return;
    s.status = 'approved';
    IM.notify(s.ownerId, `🏫 La scuola «${s.name}» è stata approvata! Ora potete creare le classi e i QR per gli allievi.`);
    logIt(`Scuola approvata: ${s.name}`);
    IM.save(); IM.sfx('coin'); IM.toast('Scuola approvata: ora può creare classi e QR.', 'check', 'gold'); IM.renderChrome(); IM.refresh();
  };
  IM.A.scReject = (el) => {
    if (!isAdmin()) return; const s = SC.byId(el.dataset.id); if (!s) return;
    if (!confirm(`Non approvare la scuola «${s.name}»?`)) return;
    s.status = 'rejected';
    IM.notify(s.ownerId, `La registrazione della scuola «${s.name}» non è stata approvata. Per chiarimenti apri un ticket.`);
    logIt(`Scuola non approvata: ${s.name}`);
    IM.save(); IM.sfx('click'); IM.toast('Fatto: la scuola è stata avvisata.', 'trash'); IM.renderChrome(); IM.refresh();
  };

  /* ---------- classi e QR per allievi ed ex allievi ---------- */
  const classLink = (code) => location.origin + location.pathname + '#allievo=' + code;
  const codes = () => (ON() ? (IM.cloud.schoolCodes || []) : (D().schoolCodes = D().schoolCodes || []));
  const codeOf = (cid, kind) => codes().find((k) => (k.class_id || k.classId) === cid && k.kind === kind);
  const inClass = (sid, cid, alumni) => students(sid).filter((u) => u.learn.classId === cid && !!u.learn.alumni === alumni).length;
  const code8 = () => { const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c; do { c = Array.from({ length: 8 }, () => abc[Math.floor(Math.random() * abc.length)]).join(''); } while (codes().some((k) => k.code === c)); return c; };
  SC.classesTab = (s) => {
    let html = '';
    if (s.status !== 'approved') html += `<div class="note orange">${IM.ico('clock')} <span>Potete preparare le classi adesso: i QR si attivano appena il Capitano approva la scuola.</span></div>`;
    html += `<p class="small muted">Create una classe per ogni corso. Ogni classe ha due QR: <b>allievi</b> (chi frequenta adesso) ed <b>ex allievi</b> (chi ha già finito). Chi lo inquadra entra in InkyRoad già verificato come vostro allievo e vede subito negozi di materiale e Isola del Tesoro.</p>`;
    html += `<button class="btn primary big block" data-a="scClass">${IM.ico('plus')} Nuova classe</button>`;
    const cl = (s.classes || []).slice().sort((a, b) => ((b.start || '') > (a.start || '') ? 1 : -1));
    html += cl.length ? cl.map((c) => `<div class="card pad sc-card sc-class"><b>🎓 ${esc(c.name)}</b><small class="muted">${esc([c.start ? 'dal ' + fmtDate(c.start) : '', c.end ? 'al ' + fmtDate(c.end) : ''].filter(Boolean).join(' '))}</small>
      <div class="kpis small"><div><b>${inClass(s.id, c.id, false)}</b><small>allievi entrati</small></div><div><b>${inClass(s.id, c.id, true)}</b><small>ex allievi entrati</small></div></div>
      <div class="row-btns"><button class="btn primary" data-a="scQr" data-id="${c.id}" data-k="student">${IM.ico('grid')} QR allievi</button><button class="btn" data-a="scQr" data-id="${c.id}" data-k="alumni">${IM.ico('grid')} QR ex allievi</button><button class="btn ghost" data-a="scClassDel" data-id="${c.id}">${IM.ico('trash')}</button></div></div>`).join('')
      : h().empty('Nessuna classe ancora.', 'users');
    return html;
  };
  IM.A.scClass = () => {
    IM.sfx('pop');
    IM.modal(`<h3>🎓 Nuova classe</h3><form data-form="scClassSave" class="form">
      <label class="fld"><span>Nome della classe *</span><input name="name" required maxlength="60" placeholder="Es. Corso regionale tatuatore – ottobre 2026"></label>
      <div class="two"><label class="fld"><span>Inizio</span><input name="start" type="date"></label><label class="fld"><span>Fine</span><input name="end" type="date"></label></div>
      <button class="btn primary big" type="submit">${IM.ico('check')} Crea la classe</button></form>`, { cls: 'narrow' });
  };
  IM.F.scClassSave = (fe, ev, form) => {
    const s = SC.mine(); if (!s) return; const f = (form || fe).elements || fe;
    const c = { id: IM.uid('cl'), name: f.name.value.trim().slice(0, 60), start: f.start.value, end: f.end.value, t: Date.now() };
    if (!c.name) return;
    (s.classes = s.classes || []).push(c);
    IM.save(); IM.closeModal(); IM.sfx('coin'); IM.toast('Classe creata: ora genera i QR.', 'check'); IM.refresh();
  };
  IM.A.scClassDel = async (el) => {
    const s = SC.mine(); if (!s) return;
    if (!confirm('Eliminare la classe? I suoi QR smettono di funzionare (chi è già entrato resta allievo).')) return;
    s.classes = (s.classes || []).filter((c) => c.id !== el.dataset.id);
    if (ON()) { try { await IM.cloud.schoolCodeDel(el.dataset.id); } catch (e) { /* il QR resta, ma la classe non c'è più: il database lo rifiuta */ } }
    else D().schoolCodes = codes().filter((k) => k.classId !== el.dataset.id);
    IM.save(); IM.toast('Classe eliminata.', 'trash'); IM.refresh();
  };
  const getCode = async (s, cid, kind, fresh) => {
    const have = codeOf(cid, kind);
    if (have && !fresh) return have.code;
    if (ON()) { await IM.cloud.sync(); return IM.cloud.schoolCodeNew(cid, kind); }
    D().schoolCodes = codes().filter((k) => !(k.classId === cid && k.kind === kind));
    const c = { code: code8(), schoolId: s.id, classId: cid, kind, uses: 0, t: Date.now() };
    D().schoolCodes.push(c); IM.save(); return c.code;
  };
  const qrCard = (s, c, kind, link) => {
    const qr = IM.qr && IM.qr.path ? IM.qr.path(link, 170, 250, 460, '#2b1d12') : '';
    const t = (x) => esc(x).slice(0, 60);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000"><rect width="800" height="1000" fill="#f3e6c8"/><rect x="24" y="24" width="752" height="952" rx="30" fill="none" stroke="#2b1d12" stroke-width="8"/>
      <text x="400" y="110" text-anchor="middle" font-family="Georgia, serif" font-size="54" fill="#2b1d12">${kind === 'alumni' ? 'Ex allievi' : 'Allievi'}</text>
      <text x="400" y="175" text-anchor="middle" font-family="Georgia, serif" font-size="40" fill="#c2541b">${t(s.name)}</text>
      <text x="400" y="222" text-anchor="middle" font-family="Georgia, serif" font-size="26" fill="#2b1d12">${t(c.name)}</text>
      <rect x="160" y="240" width="480" height="480" rx="18" fill="#fffaf0" stroke="#2b1d12" stroke-width="6"/>${qr}
      <text x="400" y="800" text-anchor="middle" font-family="Georgia, serif" font-size="32" fill="#2b1d12">Inquadra e sali a bordo di InkyRoad:</text>
      <text x="400" y="846" text-anchor="middle" font-family="Georgia, serif" font-size="32" fill="#2b1d12">negozi di materiale e Isola del Tesoro</text>
      <text x="400" y="930" text-anchor="middle" font-family="Georgia, serif" font-size="36" fill="#6b5640">InkyRoad</text></svg>`;
  };
  let qrCur = null;
  IM.A.scQr = async (el) => {
    const s = SC.mine(); if (!s) return; const c = (s.classes || []).find((x) => x.id === el.dataset.id); if (!c) return;
    if (s.status !== 'approved') { IM.sfx('error'); IM.toast('I QR si attivano quando il Capitano approva la scuola.', 'info'); return; }
    const kind = el.dataset.k === 'alumni' ? 'alumni' : 'student';
    el.disabled = true;
    let code;
    try { code = await getCode(s, c.id, kind, el.dataset.fresh === '1'); } catch (e) { el.disabled = false; IM.sfx('error'); IM.toast(e.message || 'Non riesco a creare il QR: riprova.', 'info'); return; }
    el.disabled = false;
    const link = classLink(code); qrCur = { s, c, kind, link };
    IM.sfx('pop');
    IM.modal(`<div class="qr-show"><h2 class="pirate">${kind === 'alumni' ? 'QR ex allievi' : 'QR allievi'}</h2><b>${esc(c.name)}</b>
      <button class="qr-show-code qr-tapcode" data-a="scQrShare" aria-label="Condividi il QR">${IM.qr.svg(link, 280)}</button>
      <small>Proiettalo in aula o mandalo nel gruppo della classe: tocca il codice per condividerlo con il link.</small>
      <p class="qr-linkbox">${esc(link)}</p>
      <div class="row-btns"><button class="btn primary" data-a="scQrShare">${IM.ico('send')} Condividi QR e link</button><button class="btn ghost" data-a="scQr" data-id="${c.id}" data-k="${kind}" data-fresh="1">${IM.ico('replay')} Nuovo QR</button></div>
      <p class="tiny muted">«Nuovo QR» crea un codice nuovo: quello vecchio smette di funzionare (usalo se il QR è finito in mani sbagliate).</p></div>`, { cls: 'qr-modal' });
    IM.refresh();
  };
  IM.A.scQrShare = () => {
    if (!qrCur || !IM.qr || !IM.qr.share) return;
    const { s, c, kind, link } = qrCur;
    IM.qr.share({ title: s.name, link, svg: qrCard(s, c, kind, link), fname: 'qr-' + (kind === 'alumni' ? 'ex-allievi' : 'allievi') + '-' + c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) + '.png',
      text: `${kind === 'alumni' ? 'Ex allievi' : 'Allievi'} di ${s.name} (${c.name}): entrate in InkyRoad da questo link e siete subito verificati come nostri allievi: ${link}` });
  };

  /* ---------- l'allievo entra con il QR della sua classe ---------- */
  const infoOf = async (code) => {
    if (ON()) return IM.cloud.schoolCodeInfo(code);
    const k = codes().find((x) => x.code === code); if (!k) return null;
    const s = SC.byId(k.schoolId); if (!s || s.status !== 'approved') return null;
    const c = (s.classes || []).find((x) => x.id === k.classId);
    return { school: s.name, class: c ? c.name : 'Classe', kind: k.kind, city: s.city };
  };
  IM.A.scClassOpen = async (el) => {
    const code = (el.dataset.c || '').toUpperCase();
    let info = null; try { info = await infoOf(code); } catch (e) { info = null; }
    IM.sfx('pop');
    if (!info) { pend.clear(); IM.modal(`<h3>QR non valido</h3><p class="muted">Questo QR non funziona più. Chiedine uno nuovo alla tua scuola.</p>`, { cls: 'narrow' }); return; }
    const al = info.kind === 'alumni';
    const head = `<p class="muted"><b>${esc(info.school)}</b>${info.city ? ' · ' + esc(info.city) : ''}<br>${esc(info.class)}</p>`;
    if (!IM.me()) { needAccount('class', code, `La tua scuola ti invita in InkyRoad come ${al ? 'ex allievo' : 'allievo'}: ${esc(info.school)}, ${esc(info.class)}.`); return; }
    if (!roleOk()) { pend.clear(); IM.modal(`<h3>🎓 Hai già un account da professionista</h3>${head}<p class="muted">Con questo account vedi già negozi e Isola. Il QR della classe serve agli account da cliente degli allievi.</p>`, { cls: 'narrow' }); return; }
    IM.modal(`<h3>🎓 Benvenuto a bordo!</h3>${head}
      <p>Entra come <b>${al ? 'ex allievo' : 'allievo'}</b> di questa scuola: sei subito verificato e vedi i negozi di materiale e l'Isola del Tesoro (per comprare).</p>
      ${al ? '<p class="small muted">Per vendere sull\'Isola serve l\'attestato: lo puoi aggiungere dopo dal tuo profilo, con la foto.</p>' : ''}
      <button class="btn primary big block" data-a="scClassJoin" data-c="${esc(code)}">${IM.ico('check')} Entra come ${al ? 'ex allievo' : 'allievo'}</button>`, { cls: 'narrow' });
  };
  IM.A.scClassJoin = async (el) => {
    const code = el.dataset.c, u = IM.me(); if (!u) return;
    el.disabled = true;
    try {
      if (ON()) await IM.cloud.schoolCodeJoin(code);
      else {
        const k = codes().find((x) => x.code === code), s = k && SC.byId(k.schoolId), c = s && (s.classes || []).find((x) => x.id === k.classId);
        if (!c || s.status !== 'approved') throw new Error('Questo QR non funziona più.');
        const old = u.learn || {};
        let l = { level: 'student', status: 'approved', school: s.name, city: s.city || '', year: (c.start || '').slice(0, 4), schoolId: s.id, classId: c.id, className: c.name, schoolOk: true, via: 'qr', alumni: k.kind === 'alumni', t: Date.now() };
        if (old.level === 'cert' && old.status === 'approved') l = Object.assign({}, old, { schoolId: s.id, classId: c.id, className: c.name, schoolOk: true, alumni: k.kind === 'alumni' });
        u.learn = l; k.uses = (k.uses || 0) + 1;
        IM.notify(s.ownerId, `🎓 ${u.name} è entrato con il QR ${k.kind === 'alumni' ? 'degli ex allievi' : 'degli allievi'} di «${c.name}».`);
        IM.save();
      }
      pend.clear(); IM.closeModal(); IM.sfx('level'); IM.confetti && IM.confetti({ n: 60 });
      IM.toast('Sei a bordo come allievo verificato! Ora vedi negozi e Isola del Tesoro. 🎓', 'check', 'gold');
      IM.renderChrome(); IM.root('me');
    } catch (e) { el.disabled = false; IM.sfx('error'); IM.toast(e.message || 'Non sono riuscito a farti entrare: riprova.', 'info'); }
  };

  /* ---------- pagina della scuola ---------- */
  SC.dash = () => {
    const s = SC.mine();
    if (!s) return { title: 'Scuola', icon: 'scroll', html: h().empty('Nessuna scuola collegata a questo account.', 'scroll') + IM.dashSettings() };
    const st = students(s.id), toOk = st.filter((u) => !u.learn.schoolOk).length;
    const tab = S.ui.mtab || 'home';
    let html = `<div class="dash-head"><span class="post-av lg sc-av">🏫</span><div><h2 class="pirate">${esc(s.name)}</h2><p class="muted">${esc([s.city, regName(s.region)].filter(Boolean).join(' · ') || 'Scuola di tatuaggio')}${s.status !== 'approved' ? ' · sospesa' : ''}</p></div></div>`;
    if (s.status === 'pending') html += `<div class="note orange">${IM.ico('clock')} <span>Registrazione <b>in attesa del Capitano</b>: vi arriva un avviso appena la approva. Intanto potete completare la scheda e preparare le classi.</span></div>`;
    if (s.status === 'rejected') html += `<div class="note grey">${IM.ico('info')} <span>La registrazione non è stata approvata. Per chiarimenti aprite un ticket.</span></div>`;
    html += tabsBar([['home', 'Panoramica'], ['classes', 'Classi e QR', (s.classes || []).length], ['card', 'Scheda'], ['courses', 'Corsi', (s.courses || []).length], ['stud', 'Allievi', toOk]], tab);
    if (tab === 'classes') html += SC.classesTab(s);
    if (tab === 'home') {
      const nx = nextStart(s);
      html += `<div class="kpis"><div><b>${(s.courses || []).length}</b><small>corsi</small></div><div class="${toOk ? 'hot' : ''}"><b>${st.length}</b><small>allievi in InkyRoad</small></div><div><b>${nx ? shortDate(nx.start) : '—'}</b><small>prossima partenza</small></div></div>`;
      if (!s.city || !s.desc) html += `<div class="note orange">${IM.ico('edit')} <span>Completate la <button class="link" data-a="mtab" data-t="card">scheda della scuola</button>: città, descrizione e contatti.</span></div>`;
      if (toOk) html += `<div class="note orange">🎓 <span><button class="link" data-a="mtab" data-t="stud">${toOk} ${toOk === 1 ? 'persona dice' : 'persone dicono'} di essere vostri allievi</button>: confermate se è vero.</span></div>`;
      html += `<div class="note">${IM.ico('eye')} <span>La vostra scuola la vedono <b>solo allievi e chi vuole fare un corso</b>, nell'elenco delle scuole. Non compare sulla mappa degli studi.</span></div>`;
      html += `<button class="btn primary big block" data-a="mtab" data-t="classes">${IM.ico('grid')} QR per allievi ed ex allievi</button>`;
      html += `<button class="btn block" data-a="scOpen" data-id="${s.id}">${IM.ico('eye')} Come vi vedono gli allievi</button>`;
      html += IM.dashSettings();
    }
    if (tab === 'card') {
      const regs = (IM.geo.REGIONS || []).map((r) => `<option value="${r.id}" ${s.region === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('');
      html += `<form data-form="scCardSave" class="form">
        <label class="fld"><span>Nome della scuola</span><input name="name" maxlength="60" value="${esc(s.name)}"></label>
        <div class="two"><label class="fld"><span>Città</span><input name="city" maxlength="40" value="${esc(s.city)}"></label><label class="fld"><span>Regione</span><select name="region"><option value="">Scegli…</option>${regs}</select></label></div>
        <label class="fld"><span>Indirizzo</span><input name="address" maxlength="80" value="${esc(s.address)}"></label>
        <label class="fld"><span>Descrizione</span><textarea name="desc" rows="4" maxlength="600">${esc(s.desc)}</textarea></label>
        <label class="fld"><span>Telefono</span><input name="phone" type="tel" maxlength="20" value="${esc(s.phone)}"></label>
        <label class="fld"><span>Sito</span><input name="web" maxlength="80" value="${esc(s.web)}" placeholder="www…"></label>
        ${IM.social.fields(s)}${IM.social.mailFields(s)}
        <button class="btn primary big" type="submit">${IM.ico('check')} Salva la scheda</button></form>`;
    }
    if (tab === 'courses') {
      html += `<button class="btn primary big block" data-a="scCourse">${IM.ico('plus')} Aggiungi un corso</button>`;
      html += (s.courses || []).length ? s.courses.map((c) => courseCard(c, true)).join('') : h().empty('Nessun corso ancora.', 'scroll');
    }
    if (tab === 'stud') {
      html += `<p class="small muted">Queste persone hanno scritto nel profilo che frequentano la vostra scuola. Confermate solo chi è davvero vostro allievo: il Capitano lo vede quando decide la verifica.</p>`;
      html += st.length ? st.map((u) => `<div class="card pad sc-card"><div class="al-h">${h().av(u.seed)}<div><b>${esc(u.name)}</b><small class="muted">${esc([u.learn.city, u.learn.year ? 'corso ' + u.learn.year : ''].filter(Boolean).join(' · '))}</small></div>${u.learn.schoolOk ? h().pill('✔︎ Confermato', 'green') : ''}</div>
        <div class="row-btns">${u.learn.schoolOk ? `<button class="btn ghost" data-a="scStud" data-id="${u.id}" data-v="0">Non è più nostro allievo</button>` : `<button class="btn primary" data-a="scStud" data-id="${u.id}" data-v="1">${IM.ico('check')} Confermo, è nostro allievo</button><button class="btn ghost" data-a="scStud" data-id="${u.id}" data-v="x">Non lo conosciamo</button>`}</div></div>`).join('') : h().empty('Nessun allievo ha ancora scelto la vostra scuola.', 'users');
    }
    return { title: 'Scuola', icon: 'scroll', html, wide: true };
  };
  const courseCard = (c, own) => `<div class="card pad sc-course"><b>${esc(c.name)}</b><small class="muted">${esc([c.hours, c.start ? 'parte il ' + fmtDate(c.start) : '', c.price].filter(Boolean).join(' · '))}</small>${own ? `<div class="row-btns"><button class="btn ghost" data-a="scCourseDel" data-id="${c.id}">${IM.ico('trash')} Togli</button></div>` : ''}</div>`;
  IM.F.scCardSave = (fe, ev, form) => {
    const s = SC.mine(); if (!s) return; const f = (form || fe).elements || fe;
    const so = IM.social.read(f); if (!so) return;
    const ml = IM.social.readMail(f); if (!ml) return;
    IM.social.apply(s, so, ml);
    ['name', 'city', 'region', 'address', 'desc', 'phone', 'web'].forEach((k) => { s[k] = f[k].value.trim(); });
    if (!s.name) s.name = 'Scuola';
    const g = s.city ? (IM.geo.CITIES || []).find((c) => IM.norm(c.name) === IM.norm(s.city)) : null; if (g) { s.lat = g.lat; s.lon = g.lon; if (!s.region) s.region = g.region; }
    const u = IM.me(); if (u) u.name = s.name;
    IM.save(); IM.sfx('coin'); IM.toast('Scheda salvata.', 'check'); IM.renderChrome(); IM.refresh();
  };
  IM.A.scCourse = () => {
    IM.sfx('pop');
    IM.modal(`<h3>Nuovo corso</h3><form data-form="scCourseSave" class="form">
      <label class="fld"><span>Nome del corso *</span><input name="name" required maxlength="60" placeholder="Es. Corso regionale tatuatore"></label>
      <div class="two"><label class="fld"><span>Durata</span><input name="hours" maxlength="20" placeholder="Es. 94 ore"></label><label class="fld"><span>Parte il</span><input name="start" type="date" min="${today()}"></label></div>
      <label class="fld"><span>Prezzo (facoltativo)</span><input name="price" maxlength="20" placeholder="Es. 1.200 €"></label>
      <button class="btn primary big" type="submit">${IM.ico('check')} Aggiungi</button></form>`, { cls: 'narrow' });
  };
  IM.F.scCourseSave = (fe, ev, form) => {
    const s = SC.mine(); if (!s) return; const f = (form || fe).elements || fe;
    const c = { id: IM.uid('c'), name: f.name.value.trim().slice(0, 60), hours: f.hours.value.trim(), start: f.start.value, price: f.price.value.trim() };
    if (!c.name) return;
    (s.courses = s.courses || []).push(c);
    IM.save(); IM.closeModal(); IM.sfx('coin'); IM.toast('Corso aggiunto: lo vedono allievi e interessati.', 'check'); IM.refresh();
  };
  IM.A.scCourseDel = (el) => { const s = SC.mine(); if (!s) return; s.courses = (s.courses || []).filter((c) => c.id !== el.dataset.id); IM.save(); IM.refresh(); };
  IM.A.scStud = (el) => {
    if (ON()) { el.disabled = true; IM.cloud.schoolMark(el.dataset.id, el.dataset.v).then(() => { IM.toast(el.dataset.v === '1' ? 'Confermato. Il Capitano lo vedrà nella verifica.' : 'Fatto.', 'check', el.dataset.v === '1' ? 'gold' : undefined); IM.refresh(); }).catch((e) => { el.disabled = false; IM.toast(e.message, 'info'); }); return; }
    const s = SC.mine(), u = D().users[el.dataset.id]; if (!s || !u || !u.learn || u.learn.schoolId !== s.id) return;
    if (el.dataset.v === '1') { u.learn.schoolOk = true; IM.notify(u.id, `🏫 ${s.name} ha confermato che sei suo allievo.`); IM.toast('Confermato. Il Capitano lo vedrà nella verifica.', 'check', 'gold'); }
    else if (el.dataset.v === '0') { u.learn.schoolOk = false; IM.toast('Conferma tolta.', 'check'); }
    else { u.learn.schoolOk = false; u.learn.schoolNo = true; u.learn.schoolId = null; IM.toast('Fatto: non compare più tra i vostri allievi.', 'check'); }
    IM.save(); IM.refresh();
  };

  /* ---------- elenco per allievi e interessati ---------- */
  SC.btn = () => (SC.canSee() && SC.approved().length ? `<button class="btn block" data-a="scList">🏫 Scuole di tatuaggio (${SC.approved().length})</button>` : '');
  IM.A.scList = () => { IM.sfx('pop'); IM.go('schools'); };
  const dist = (s) => (S.loc && s.lat != null ? IM.dist(s) : null);
  IM.V.schools = {
    render() {
      if (!SC.canSee()) return { title: 'Scuole', icon: 'scroll', html: h().empty('Le scuole le vede chi sta imparando a tatuare. Dillo nel tuo profilo.', 'scroll') };
      const reg = S.ui.scReg || '';
      let L = SC.approved().filter((s) => !reg || s.region === reg);
      L = L.sort((a, b) => { const da = dist(a), db = dist(b); if (da != null && db != null) return da - db; const na = nextStart(a), nb = nextStart(b); return (na ? na.start : '9') < (nb ? nb.start : '9') ? -1 : 1; });
      const regs = [...new Set(SC.approved().map((s) => s.region).filter(Boolean))];
      let html = `<p class="muted">Scuole di tatuaggio entrate in InkyRoad su invito del Capitano. Le vedono solo allievi e chi vuole iniziare.</p>`;
      if (regs.length > 1) html += `<div class="tags">${[''].concat(regs).map((r) => `<button class="tag ${reg === r ? 'on' : ''}" data-a="scReg" data-r="${r}">${r ? esc(regName(r)) : 'Tutte'}</button>`).join('')}</div>`;
      html += L.length ? L.map((s) => { const nx = nextStart(s), km = dist(s); return `<button class="card pad sc-card sc-tap" data-a="scOpen" data-id="${s.id}"><b>🏫 ${esc(s.name)}</b><small class="muted">${esc([s.city, regName(s.region)].filter(Boolean).join(' · '))}${km != null ? ' · ' + Math.round(km) + ' km' : ''}</small>${nx ? `<span class="pill orange">Prossimo corso: ${fmtDate(nx.start)}</span>` : ''}</button>`; }).join('') : h().empty('Nessuna scuola in questa regione per ora.', 'scroll');
      if (IM.role() !== 'school') html += `<p class="tiny muted center sc-foot">Sei una scuola di tatuaggio? <button class="link" data-a="scContact">Contatta il Capitano</button></p>`;
      return { title: 'Scuole di tatuaggio', icon: 'scroll', html };
    }
  };
  IM.A.scReg = (el) => { S.ui.scReg = el.dataset.r; IM.refresh(); };
  IM.A.scOpen = (el) => {
    const s = SC.byId(el.dataset.id); if (!s) return;
    IM.sfx('pop');
    const contacts = [IM.social.mail(s) ? `<a class="btn" href="mailto:${esc(IM.social.mail(s))}">${IM.ico('mail')} Email</a>` : '', IM.social.btns(s), s.phone ? `<a class="btn" href="https://wa.me/${s.phone.replace(/[^0-9]/g, '').replace(/^(?!39)/, '39')}?text=${encodeURIComponent('Ciao! Ho trovato la vostra scuola su InkyRoad e vorrei informazioni sui corsi.')}" target="_blank" rel="noopener">${IM.ico('chat')} WhatsApp</a>` : '', s.web ? `<a class="btn" href="${/^https?:/.test(s.web) ? esc(s.web) : 'https://' + esc(s.web)}" target="_blank" rel="noopener">${IM.ico('globe')} Sito</a>` : ''].join('');
    IM.modal(`<h3>🏫 ${esc(s.name)}</h3><p class="muted">${esc([s.address, s.city, regName(s.region)].filter(Boolean).join(' · '))}</p>${s.desc ? `<p>${esc(s.desc)}</p>` : ''}
      ${h().sec('Corsi')}${(s.courses || []).length ? s.courses.slice().sort((a, b) => ((a.start || '9') < (b.start || '9') ? -1 : 1)).map((c) => courseCard(c, false)).join('') : '<p class="small muted">Nessun corso pubblicato.</p>'}
      ${contacts ? `<div class="row-btns">${contacts}</div>` : ''}
      <p class="tiny muted">InkyRoad non organizza i corsi e non garantisce per le scuole: chiedi sempre se il corso rilascia l'attestato valido nella tua regione.</p>`, { cls: 'narrow' });
  };

  window.addEventListener('load', () => setTimeout(SC.route, 400));
})();
