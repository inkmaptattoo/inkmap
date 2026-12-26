/* =====================================================================
   InkyRoad · «Sto imparando a tatuare» (demo e online: vedi supabase/novita.sql)
   Tre livelli, scelti dal cliente nel suo profilo:
   - Interessato a un corso: nessuna verifica, resta un cliente.
   - Allievo: scuola, città e anno. Se il Capitano lo verifica vede i negozi
     di materiale e nell'Isola del Tesoro può comprare, ma non vendere.
   - Attestato: regione, anno e foto dell'attestato. Se il Capitano lo verifica
     vede negozi e Isola come un tatuatore (anche per vendere).
   La foto serve solo al Capitano per controllare: dopo la decisione si cancella.
   ===================================================================== */
(() => {
  const IM = window.IM, S = IM.S, D = () => S.data, esc = IM.esc, h = () => IM.h;
  const AL = IM.learn = {};
  const ON = () => !!(IM.cloud && IM.cloud.on);
  const isAdmin = () => ['admin', 'mod'].includes(IM.role());
  const LV = {
    interest: ['🌱', 'Interessato a un corso', 'Vuoi iniziare a tatuare e cerchi un corso.'],
    student: ['🎓', 'Allievo', 'Stai frequentando un corso di tatuaggio.'],
    cert: ['📜', 'Attestato', 'Hai l\'attestato regionale da tatuatore.']
  };
  const ST = { pending: ['In attesa del Capitano', 'orange'], approved: ['Verificato', 'green'], rejected: ['Non approvato', 'grey'] };
  AL.LV = LV;
  AL.mine = () => { const u = IM.me(); return u && u.learn ? u.learn : null; };
  // vede negozi e Isola: allievo o attestato, verificato (solo nella demo)
  // la verifica che vale adesso: quella nuova, o quella di prima finché il Capitano non decide
  const eff = () => { const l = AL.mine(); if (!l) return null; if (l.status === 'approved') return l; return l.prev && l.prev.status === 'approved' ? l.prev : null; };
  AL.ok = () => { const l = eff(); return !!(l && (l.level === 'student' || l.level === 'cert')); };
  AL.student = () => AL.ok() && eff().level === 'student';
  AL.cert = () => AL.ok() && eff().level === 'cert';
  // online: chi sta imparando lo carica la Plancia dal database (gli altri account non sono qui)
  const people = AL.people = () => (ON() ? (IM.cloud.learners || []) : Object.values(D().users || {}));
  const findU = (id) => people().find((u) => u.id === id);
  AL.pending = () => people().filter((u) => u.learn && u.learn.status === 'pending');
  AL.badge = (l) => (l && l.status === 'approved' && l.level !== 'interest' ? `<span class="pill ${l.level === 'cert' ? 'green' : 'orange'}">${LV[l.level][0]} ${l.level === 'cert' ? 'Attestato verificato' : 'Allievo verificato'}</span>` : '');
  const regName = (id) => { const r = (IM.geo.REGIONS || []).find((x) => x.id === id); return r ? r.name : ''; };
  const details = (l) => (l.level === 'student'
    ? [l.alumni ? 'Ex allievo' : '', l.school, l.className || l.city, l.className ? '' : (l.year ? 'corso ' + l.year : ''), l.via === 'qr' ? '✔︎ dalla scuola' : ''].filter(Boolean).map(esc).join(' · ')
    : l.level === 'cert' ? ['Regione ' + regName(l.region), l.year ? 'attestato ' + l.year : ''].filter(Boolean).map(esc).join(' · ') : '');
  const logIt = (text) => { D().log = D().log || []; D().log.push({ id: IM.uid('l'), t: Date.now(), by: IM.byWho(), text }); };

  /* ---------- un attestato finto, disegnato (solo per la demo) ---------- */
  const fakeCert = (name) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280"><rect width="400" height="280" fill="#f3e6c8"/><rect x="12" y="12" width="376" height="256" fill="none" stroke="#8a5a2b" stroke-width="4"/><text x="200" y="70" font-family="Georgia" font-size="22" text-anchor="middle" fill="#5a3a1a">ATTESTATO DI QUALIFICA</text><text x="200" y="100" font-family="Georgia" font-size="14" text-anchor="middle" fill="#5a3a1a">Tatuatore · esempio per la demo</text><text x="200" y="160" font-family="Georgia" font-size="24" text-anchor="middle" fill="#2a1a0a">${name}</text><line x1="90" y1="225" x2="190" y2="225" stroke="#5a3a1a"/><circle cx="300" cy="215" r="28" fill="none" stroke="#b33" stroke-width="3"/><text x="300" y="220" font-size="12" text-anchor="middle" fill="#b33">TIMBRO</text></svg>`);

  /* ---------- dati di prova: due richieste da controllare ---------- */
  AL.seed = (d) => {
    if (d.learnSeeded || ON() || !d.users || !d.users['u-admin']) return;
    d.learnSeeded = 1;
    const now = Date.now();
    d.users['u-al1'] = { id: 'u-al1', role: 'client', name: 'Tommaso Riva', seed: 3131, learn: { level: 'student', status: 'pending', school: 'Accademia del Tatuaggio', city: 'Bergamo', year: '2026', t: now - 36e5 * 5 } };
    d.users['u-al2'] = { id: 'u-al2', role: 'client', name: 'Elena Sarti', seed: 3232, learn: { level: 'cert', status: 'pending', region: 'lom', year: '2025', photo: fakeCert('Elena Sarti'), t: now - 36e5 * 26 } };
  };

  /* ---------- nel profilo del cliente ---------- */
  AL.block = () => {
    const l = AL.mine();
    let html = h().sec('Stai imparando a tatuare?');
    if (!l) {
      return html + `<div class="card pad al-card"><p class="small muted">Se segui un corso o hai l'attestato da tatuatore, dillo qui: dopo la verifica del Capitano puoi vedere i negozi di materiale e l'Isola del Tesoro.</p>
        <button class="btn primary block" data-a="alForm">🎓 Sto imparando a tatuare</button></div>`;
    }
    const [e, n] = LV[l.level], st = ST[l.status] || ST.pending;
    html += `<div class="card pad al-card"><div class="al-h"><span class="al-emo">${e}</span><div><b>${n}</b><small class="muted">${details(l) || LV[l.level][2]}</small></div>${l.level === 'interest' ? '' : h().pill(st[0], st[1])}</div>`;
    if (l.level === 'interest') html += IM.school && IM.school.approved().length ? `<p class="small muted">Guarda le scuole di tatuaggio e i loro corsi. Se inizi un corso, aggiorna il tuo livello.</p>` : `<p class="small muted">Quando arriveranno le scuole di tatuaggio te le faremo vedere qui. Se inizi un corso, aggiorna il tuo livello.</p>`;
    else if (l.status === 'pending') html += `<p class="small muted">Il Capitano controlla i tuoi dati${l.level === 'cert' ? ' e la foto dell\'attestato' : ''}. Ti arriva un avviso appena decide.${l.prev && l.prev.status === 'approved' ? ' Intanto resti ' + (l.prev.level === 'cert' ? 'con l\'attestato verificato' : 'allievo verificato') + '.' : ''}</p>`;
    else if (l.status === 'rejected') html += `<p class="small muted">Non è stato possibile verificare i tuoi dati. Controllali e manda di nuovo la richiesta.</p>`;
    else {
      html += `<p class="small">${l.level === 'cert' ? 'Puoi vedere i negozi di materiale e usare l\'Isola del Tesoro per comprare e vendere.' : 'Puoi vedere i negozi di materiale e comprare nell\'Isola del Tesoro. Per vendere serve l\'attestato.'}</p>
        <div class="row-btns"><button class="btn" data-a="shops">${IM.ico('box')} Fornitori</button>${IM.isola ? '<button class="btn" data-a="isola">🏝️ Isola del Tesoro</button>' : ''}</div>`;
    }
    if (IM.school) html += IM.school.btn();
    html += `<button class="btn ghost block" data-a="alForm">${IM.ico('edit')} ${l.status === 'rejected' ? 'Correggi e rimanda' : 'Cambia livello'}</button></div>`;
    return html;
  };

  /* ---------- il modulo ---------- */
  IM.A.alForm = () => {
    if (!IM.me()) { IM.requireAccount('dire che stai imparando a tatuare'); return; }
    const l = AL.mine() || {}, lv = l.level || 'student';
    const regs = (IM.geo.REGIONS || []).map((r) => `<option value="${r.id}" ${l.region === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('');
    IM.sfx('pop');
    IM.modal(`<h3>🎓 Sto imparando a tatuare</h3>
      <form data-form="alSave" class="form al-f" data-lv="${lv}">
        <div class="al-lv">${Object.entries(LV).map(([k, [e, n, d]]) => `<label class="al-opt"><input type="radio" name="level" value="${k}" data-ch="alLv" ${lv === k ? 'checked' : ''}><span><b>${e} ${n}</b><small>${d}</small></span></label>`).join('')}</div>
        <div class="al-st"><label class="fld"><span>Scuola o corso *</span><input name="school" maxlength="60" value="${esc(l.school || '')}" placeholder="Es. Accademia del Tatuaggio" list="al-schools"><datalist id="al-schools">${IM.school ? IM.school.approved().map((s) => `<option value="${esc(s.name)}">`).join('') : ''}</datalist></label>
          <div class="two"><label class="fld"><span>Città *</span><input name="city" maxlength="40" value="${esc(l.city || '')}" placeholder="Es. Bergamo"></label>
          <label class="fld"><span>Anno del corso</span><input name="year" inputmode="numeric" maxlength="4" value="${esc(l.year || '')}" placeholder="2026"></label></div></div>
        <div class="al-ce"><div class="two"><label class="fld"><span>Regione dell'attestato *</span><select name="region"><option value="">Scegli…</option>${regs}</select></label>
          <label class="fld"><span>Anno</span><input name="cyear" inputmode="numeric" maxlength="4" value="${esc(l.level === 'cert' ? l.year || '' : '')}" placeholder="2025"></label></div>
          <label class="fld"><span>Foto dell'attestato *</span><input name="photo" type="file" accept="image/*"></label>
          <p class="tiny muted">🔒 La foto la vede solo il Capitano per controllare. Dopo la decisione viene cancellata.</p></div>
        <div class="al-nv"><label class="check"><input type="checkbox" name="ok"><span>Dichiaro che i dati sono veri. So che InkyRoad non controlla l'uso del materiale che compro: chi compra se ne assume la responsabilità.</span></label></div>
        <button class="btn primary big" type="submit">${IM.ico('check')} Salva</button>
      </form>`, { cls: 'narrow' });
  };
  IM.IN.alLv = (el) => { const f = el.closest('form'); if (f) f.dataset.lv = el.value; };
  IM.F.alSave = async (fe, ev, form) => {
    const f = form || fe, E = f.elements || f, u = IM.me(); if (!u) return;
    const lv = (f.querySelector('input[name="level"]:checked') || {}).value || 'student';
    if (ON()) return sendOnline(f, E, lv);
    const old = u.learn || {};
    let l;
    if (lv === 'interest') l = { level: 'interest', status: 'approved', t: Date.now() };
    else {
      if (!E.ok.checked) { IM.sfx('error'); IM.toast('Conferma che i dati sono veri.', 'info'); return; }
      if (lv === 'student') {
        const school = E.school.value.trim(), city = E.city.value.trim(), year = E.year.value.trim();
        if (!school || !city) { IM.sfx('error'); IM.toast('Scrivi la scuola e la città.', 'info'); return; }
        const sc = IM.school ? IM.school.match(school) : null;
        l = { level: 'student', status: 'pending', school, city, year, schoolId: sc ? sc.id : null, schoolOk: !!(sc && old.schoolId === sc.id && old.schoolOk), t: Date.now() };
        if (sc && sc.ownerId && !l.schoolOk) IM.notify(sc.ownerId, `🎓 ${u.name} dice di essere vostro allievo: confermatelo nella pagina della scuola.`);
      } else {
        const file = E.photo.files && E.photo.files[0];
        if (!E.region.value) { IM.sfx('error'); IM.toast('Scegli la regione dell\'attestato.', 'info'); return; }
        let photo = null;
        try { photo = file ? await IM.readImage(file, 900) : null; } catch (e) { photo = null; }
        if (!photo) { IM.sfx('error'); IM.toast('Aggiungi la foto dell\'attestato.', 'info'); return; }
        l = { level: 'cert', status: 'pending', region: E.region.value, year: E.cyear.value.trim(), photo, t: Date.now() };
      }
      // chi era già verificato allo stesso livello con gli stessi dati non torna in attesa
      if (old.status === 'approved' && old.level === l.level && lv === 'student' && old.school === l.school && old.city === l.city) l.status = 'approved';
      // in attesa del nuovo livello resta valida la verifica di prima
      const before = old.status === 'approved' ? old : old.prev;
      if (l.status === 'pending' && before && before.status === 'approved' && before.level !== 'interest') { l.prev = Object.assign({}, before); delete l.prev.photo; delete l.prev.prev; }
    }
    u.learn = l;
    if (l.status === 'pending') {
      Object.values(D().users).filter((x) => x.role === 'admin').forEach((a) => IM.notify(a.id, `🎓 ${u.name} chiede la verifica come ${LV[lv][1].toLowerCase()}.`));
    }
    IM.save(); IM.closeModal(); IM.sfx('coin');
    IM.toast(lv === 'interest' ? 'Fatto! Ti faremo vedere le scuole appena arrivano. 🌱' : l.status === 'pending' ? 'Richiesta inviata: il Capitano la controlla e ti avvisa.' : 'Dati aggiornati.', 'check', 'gold');
    IM.renderChrome(); IM.refresh();
  };

  // online: il database controlla e salva (la foto in una tabella privata), poi avvisa il Capitano
  async function sendOnline(f, E, lv) {
    let p = { level: lv }, photo = null;
    if (lv !== 'interest') {
      if (!E.ok.checked) { IM.sfx('error'); IM.toast('Conferma che i dati sono veri.', 'info'); return; }
      if (lv === 'student') {
        const sc = IM.school ? IM.school.match(E.school.value) : null;
        p = { level: lv, school: E.school.value.trim(), city: E.city.value.trim(), year: E.year.value.trim(), schoolId: sc ? sc.id : null };
        if (!p.school || !p.city) { IM.sfx('error'); IM.toast('Scrivi la scuola e la città.', 'info'); return; }
      } else {
        if (!E.region.value) { IM.sfx('error'); IM.toast('Scegli la regione dell\'attestato.', 'info'); return; }
        const file = E.photo.files && E.photo.files[0];
        try { photo = file ? await IM.readImage(file, 900) : null; } catch (e) { photo = null; }
        if (!photo) { IM.sfx('error'); IM.toast('Aggiungi la foto dell\'attestato.', 'info'); return; }
        p = { level: lv, region: E.region.value, year: E.cyear.value.trim() };
      }
    }
    const btn = f.querySelector('button[type="submit"]'); if (btn) btn.disabled = true;
    try {
      const l = await IM.cloud.learnSend(p, photo);
      IM.closeModal(); IM.sfx('coin');
      IM.toast(lv === 'interest' ? 'Fatto! Ti facciamo vedere le scuole di tatuaggio. 🌱' : l.status === 'pending' ? 'Richiesta inviata: il Capitano la controlla e ti avvisa.' : 'Dati aggiornati.', 'check', 'gold');
      IM.renderChrome(); IM.refresh();
    } catch (e) { if (btn) btn.disabled = false; IM.sfx('error'); IM.toast(e.message || 'Non sono riuscito a salvare: riprova.', 'info'); }
  }

  /* ---------- Plancia: verifiche ---------- */
  AL.adminNote = () => { const n = AL.pending().length; return n ? `<div class="note orange">${IM.ico('bell')} <span>🎓 <button class="link" data-a="alList">${n} ${n === 1 ? 'allievo o attestato' : 'allievi e attestati'} da verificare</button></span></div>` : ''; };
  IM.A.alList = () => { IM.sfx('pop'); IM.go('learners'); };
  IM.V.learners = {
    render() {
      if (!isAdmin()) return { title: 'Allievi', icon: 'user', html: h().empty('Questa pagina è del Capitano.', 'shield') };
      if (ON() && !IM.cloud.learners) { IM.cloud.loadLearners().then(() => IM.refresh()).catch((e) => IM.toast(e.message, 'info')); return { title: 'Allievi e attestati', icon: 'user', html: h().empty('Carico le richieste…', 'user') }; }
      const all = people().filter((u) => u.learn && u.learn.level !== 'interest');
      const pend = all.filter((u) => u.learn.status === 'pending').sort((a, b) => a.learn.t - b.learn.t);
      const ok = all.filter((u) => u.learn.status === 'approved');
      const nInt = people().filter((u) => u.learn && u.learn.level === 'interest').length;
      let html = `<div class="kpis"><div class="${pend.length ? 'hot' : ''}"><b>${pend.length}</b><small>da verificare</small></div><div><b>${ok.length}</b><small>verificati</small></div><div><b>${nInt}</b><small>interessati a un corso</small></div></div>`;
      html += h().sec('Da verificare');
      html += pend.length ? pend.map((u) => card(u, true)).join('') : h().empty('Nessuna richiesta da controllare.', 'check');
      if (ok.length) html += h().sec('Verificati') + ok.map((u) => card(u, false)).join('');
      html += `<p class="tiny muted">Controlla che la scuola esista e che l'attestato sia vero (nome, regione, timbro). Dopo la decisione la foto viene cancellata.</p>`;
      return { title: 'Allievi e attestati', icon: 'user', html };
    }
  };
  function card(u, pending) {
    const l = u.learn, [e, n] = LV[l.level];
    return `<div class="card pad al-card"><div class="al-h">${h().av(u)}<div><b>${esc(u.name)}</b><small class="muted">${e} ${n} · ${details(l)}</small>${l.level === 'student' && l.schoolId ? (l.schoolOk ? '<small class="al-ok">✔︎ Confermato dalla scuola</small>' : '<small class="muted">La scuola non ha ancora confermato</small>') : l.level === 'student' && l.schoolNo ? '<small class="al-no">✖︎ La scuola dice di non conoscerlo</small>' : ''}<small class="muted">${IM.timeAgo(l.t)}</small></div></div>
      ${pending && l.photo ? `<img class="al-photo" src="${IM.esc(l.photo)}" alt="Foto dell'attestato di ${esc(u.name)}">` : ''}
      <div class="row-btns">${pending ? `<button class="btn primary" data-a="alOk" data-id="${u.id}">${IM.ico('check')} Verifica</button><button class="btn" data-a="alNo" data-id="${u.id}">${IM.ico('x')} Rifiuta</button>` : `<button class="btn ghost" data-a="alNo" data-id="${u.id}">Togli la verifica</button>`}</div></div>`;
  }
  const decide = async (el, ok) => {
    el.disabled = true;
    try { const u = findU(el.dataset.id); await IM.cloud.learnDecide(el.dataset.id, ok); IM.sfx(ok ? 'coin' : 'click'); IM.toast(ok ? `${esc(u ? u.name : '')} verificato. La foto è stata cancellata.` : 'Fatto: la persona è stata avvisata.', ok ? 'check' : 'trash', ok ? 'gold' : undefined); IM.renderChrome(); IM.refresh(); }
    catch (e) { el.disabled = false; IM.sfx('error'); IM.toast(e.message, 'info'); }
  };
  IM.A.alOk = (el) => {
    if (!isAdmin()) return; if (ON()) return decide(el, true); const u = D().users[el.dataset.id]; if (!u || !u.learn) return;
    const l = u.learn; l.status = 'approved'; delete l.photo; l.photoDeleted = true; l.by = IM.byWho(); l.at = Date.now();
    IM.notify(u.id, l.level === 'cert' ? '📜 Il tuo attestato è stato verificato: ora vedi negozi di materiale e Isola del Tesoro.' : '🎓 Sei un allievo verificato: ora vedi i negozi di materiale e puoi comprare nell\'Isola del Tesoro.');
    logIt(`Verificato ${l.level === 'cert' ? 'attestato' : 'allievo'}: ${u.name}`);
    IM.save(); IM.sfx('coin'); IM.toast(`${esc(u.name)} verificato. La foto è stata cancellata.`, 'check', 'gold'); IM.refresh();
  };
  IM.A.alNo = (el) => {
    if (!isAdmin()) return; if (ON()) return decide(el, false); const u = D().users[el.dataset.id]; if (!u || !u.learn) return;
    const was = u.learn.status; u.learn.status = 'rejected'; delete u.learn.photo; u.learn.photoDeleted = true;
    IM.notify(u.id, was === 'approved' ? 'La tua verifica di allievo o attestato è stata tolta. Per dubbi apri un ticket.' : 'Non è stato possibile verificare i tuoi dati di allievo o attestato. Controllali e rimanda la richiesta.');
    logIt(`${was === 'approved' ? 'Tolta la verifica' : 'Rifiutata la verifica'}: ${u.name}`);
    IM.save(); IM.sfx('click'); IM.toast('Fatto: la persona è stata avvisata.', 'trash'); IM.refresh();
  };
})();
