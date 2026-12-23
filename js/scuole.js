/* =====================================================================
   InkMap · Scuole di tatuaggio (demo e online: vedi supabase/novita.sql)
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
    if ((!S.session || (sp && sp.offsetParent !== null)) && tries < 40 && /^#scuola/.test(location.hash || '')) { setTimeout(() => SC.route(tries + 1), 500); return; }
    const m = /^#scuola(?:=([A-Za-z0-9]{6}))?$/.exec(location.hash || '');
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    if (m[1]) IM.A.scJoinOpen({ dataset: { c: m[1].toUpperCase() } }); else IM.A.scContact();
  };
  window.addEventListener('hashchange', () => SC.route());

  /* ---------- la scuola contatta il Capitano ---------- */
  IM.A.scContact = () => {
    IM.sfx('pop');
    IM.modal(`<h3>🏫 Sei una scuola di tatuaggio?</h3><p class="muted">Lascia i tuoi dati: il Capitano ti contatta e ti manda l'invito per entrare in InkMap.</p>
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
    Object.values(D().users).filter((u) => u.role === 'admin').forEach((a) => IM.notify(a.id, `🏫 La scuola «${r.name}» (${r.city}) chiede di entrare in InkMap.`));
    IM.save(); IM.closeModal(); IM.sfx('coin'); IM.toast('Fatto! Il Capitano ti ricontatta presto. 🏫', 'check', 'gold'); IM.renderNav && IM.renderNav();
  };

  /* ---------- Plancia: scuole, richieste e inviti ---------- */
  SC.pendingCount = () => reqs().filter((r) => r.status === 'new').length;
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
      html += h().sec('Scuole in InkMap', `<small class="muted">${list().length}</small>`);
      html += list().length ? list().map((s) => `<div class="card pad sc-card"><b>🏫 ${esc(s.name)}</b><small class="muted">${esc(s.city)} · ${esc(regName(s.region))} · ${(s.courses || []).length} corsi · ${students(s.id).length} allievi</small>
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
  const shareText = (i) => `Ciao! Vi invito a entrare in InkMap come scuola di tatuaggio: «${i.name}». Aprite questo link e create l'account della scuola: ${link(i.code)} (codice ${i.code}, valido fino al ${fmtDate(i.until)}).`;
  function shareModal(i) {
    IM.modal(`<h3>✅ Invito pronto</h3><p class="muted">Per <b>${esc(i.name)}</b>, valido fino al ${fmtDate(i.until)}.</p><div class="st-big">${i.code}</div>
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

  /* ---------- la scuola entra con l'invito ---------- */
  IM.A.scJoinOpen = (el) => {
    const c = (el.dataset.c || '').toUpperCase();
    // online l'invito lo controlla il database quando la scuola entra
    const i = ON() ? { code: c, name: 'la vostra scuola' } : invites().find((x) => x.code === c && x.until >= today());
    IM.sfx('pop');
    if (!i) { IM.modal(`<h3>Invito non valido</h3><p class="muted">Il codice è scaduto o è già stato usato. Chiedi un nuovo invito al Capitano.</p><button class="btn block" data-a="scContact">🏫 Contatta il Capitano</button>`, { cls: 'narrow' }); return; }
    const u = IM.me();
    IM.modal(`<h3>🏫 Benvenuti in InkMap</h3><p class="muted">Il Capitano ha invitato <b>${esc(i.name)}</b>. ${u ? `Entrate con l'account di <b>${esc(u.name)}</b>: diventerà l'account della scuola.` : 'Prima create l\'account della scuola, poi tornate su questo link.'}</p>
      ${u ? `<button class="btn primary big block" data-a="scJoin" data-c="${i.code}">${IM.ico('check')} Entra come scuola</button>` : `<button class="btn primary big block" data-a="auth">${IM.ico('user')} Crea l'account</button><p class="tiny muted">Poi riapri il link dell'invito (codice ${i.code}).</p>`}`, { cls: 'narrow' });
  };
  IM.A.scJoin = (el) => {
    if (ON()) {
      if (!IM.me()) { IM.A.auth && IM.A.auth(); return; }
      el.disabled = true;
      IM.cloud.schoolJoin(el.dataset.c).then(() => { IM.toast('Siete a bordo! Completate la scheda della scuola.', 'check', 'gold'); try { sessionStorage.setItem('inkmap.after', 'me'); } catch (e) { /* niente */ } setTimeout(() => location.reload(), 900); })
        .catch((e) => { el.disabled = false; IM.sfx('error'); IM.toast(e.message, 'info'); });
      return;
    }
    const u = IM.me(), i = invites().find((x) => x.code === el.dataset.c && x.until >= today());
    if (!u || !i) return;
    if (u.role !== 'client') { IM.sfx('error'); IM.toast('Usa un account nuovo o da cliente per la scuola.', 'info'); return; }
    const s = { id: IM.uid('sc'), name: i.name, city: '', region: '', address: '', desc: '', email: '', phone: '', web: '', courses: [], status: 'approved', ownerId: u.id, t: Date.now() };
    list().push(s); u.role = 'school'; u.schoolId = s.id; u.name = i.name;
    D().schoolInvites = invites().filter((x) => x.code !== i.code);
    Object.values(D().users).filter((x) => x.role === 'admin').forEach((a) => IM.notify(a.id, `🏫 La scuola «${i.name}» è entrata in InkMap con il tuo invito.`));
    IM.save(); IM.closeModal(); IM.setRole('school', { userId: u.id }); S.ui.mtab = 'card'; IM.root('me');
    IM.sfx('level'); IM.toast('Siete a bordo! Completate la scheda della scuola.', 'check', 'gold');
  };

  /* ---------- pagina della scuola ---------- */
  SC.dash = () => {
    const s = SC.mine();
    if (!s) return { title: 'Scuola', icon: 'scroll', html: h().empty('Nessuna scuola collegata a questo account.', 'scroll') + IM.dashSettings() };
    const st = students(s.id), toOk = st.filter((u) => !u.learn.schoolOk).length;
    const tab = S.ui.mtab || 'home';
    let html = `<div class="dash-head"><span class="post-av lg sc-av">🏫</span><div><h2 class="pirate">${esc(s.name)}</h2><p class="muted">${esc([s.city, regName(s.region)].filter(Boolean).join(' · ') || 'Scuola di tatuaggio')}${s.status !== 'approved' ? ' · sospesa' : ''}</p></div></div>`;
    html += tabsBar([['home', 'Panoramica'], ['card', 'Scheda'], ['courses', 'Corsi', (s.courses || []).length], ['stud', 'Allievi', toOk]], tab);
    if (tab === 'home') {
      const nx = nextStart(s);
      html += `<div class="kpis"><div><b>${(s.courses || []).length}</b><small>corsi</small></div><div class="${toOk ? 'hot' : ''}"><b>${st.length}</b><small>allievi in InkMap</small></div><div><b>${nx ? shortDate(nx.start) : '—'}</b><small>prossima partenza</small></div></div>`;
      if (!s.city || !s.desc) html += `<div class="note orange">${IM.ico('edit')} <span>Completate la <button class="link" data-a="mtab" data-t="card">scheda della scuola</button>: città, descrizione e contatti.</span></div>`;
      if (toOk) html += `<div class="note orange">🎓 <span><button class="link" data-a="mtab" data-t="stud">${toOk} ${toOk === 1 ? 'persona dice' : 'persone dicono'} di essere vostri allievi</button>: confermate se è vero.</span></div>`;
      html += `<div class="note">${IM.ico('eye')} <span>La vostra scuola la vedono <b>solo allievi e chi vuole fare un corso</b>, nell'elenco delle scuole. Non compare sulla mappa degli studi.</span></div>`;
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
        <div class="two"><label class="fld"><span>Email</span><input name="email" type="email" maxlength="80" value="${esc(s.email)}"></label><label class="fld"><span>Telefono</span><input name="phone" type="tel" maxlength="20" value="${esc(s.phone)}"></label></div>
        <label class="fld"><span>Sito</span><input name="web" maxlength="80" value="${esc(s.web)}" placeholder="www…"></label>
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
    ['name', 'city', 'region', 'address', 'desc', 'email', 'phone', 'web'].forEach((k) => { s[k] = f[k].value.trim(); });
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
      let html = `<p class="muted">Scuole di tatuaggio entrate in InkMap su invito del Capitano. Le vedono solo allievi e chi vuole iniziare.</p>`;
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
    const contacts = [s.email ? `<a class="btn" href="mailto:${esc(s.email)}">${IM.ico('mail')} Email</a>` : '', s.phone ? `<a class="btn" href="https://wa.me/${s.phone.replace(/[^0-9]/g, '').replace(/^(?!39)/, '39')}?text=${encodeURIComponent('Ciao! Ho trovato la vostra scuola su InkMap e vorrei informazioni sui corsi.')}" target="_blank" rel="noopener">${IM.ico('chat')} WhatsApp</a>` : '', s.web ? `<a class="btn" href="${/^https?:/.test(s.web) ? esc(s.web) : 'https://' + esc(s.web)}" target="_blank" rel="noopener">${IM.ico('globe')} Sito</a>` : ''].join('');
    IM.modal(`<h3>🏫 ${esc(s.name)}</h3><p class="muted">${esc([s.address, s.city, regName(s.region)].filter(Boolean).join(' · '))}</p>${s.desc ? `<p>${esc(s.desc)}</p>` : ''}
      ${h().sec('Corsi')}${(s.courses || []).length ? s.courses.slice().sort((a, b) => ((a.start || '9') < (b.start || '9') ? -1 : 1)).map((c) => courseCard(c, false)).join('') : '<p class="small muted">Nessun corso pubblicato.</p>'}
      ${contacts ? `<div class="row-btns">${contacts}</div>` : ''}
      <p class="tiny muted">InkMap non organizza i corsi e non garantisce per le scuole: chiedi sempre se il corso rilascia l'attestato valido nella tua regione.</p>`, { cls: 'narrow' });
  };

  window.addEventListener('load', () => setTimeout(SC.route, 400));
})();
