/* =====================================================================
   InkyRoad · Staff dello studio (demo e online: supabase/staff.sql)
   Shop manager e assistenti: il titolare li invita con un codice e decide cosa possono fare.
   - Permessi a scelta: agenda e appuntamenti · chat e richieste · walk-in, posti liberi e flash · foto e post.
   - Mai: dati e scheda dello studio, artisti, staff, nuovi studi, Isola del Tesoro, chiudere l'account.
   - Ai clienti compaiono solo come «Risponde: Sara · shop manager» nella chat.
   - Il titolare vede nel registro chi ha fatto cosa.
   Lo staff naviga con il ruolo «studio» e l'utente ha `staff: { kind, perms, since }`:
   così tutte le parti dello studio funzionano già, e qui si chiude quello che non è permesso.
   ===================================================================== */
'use strict';
(function (IM) {
  const S = IM.S;
  const ST = IM.staff = {};
  const D = () => S.data;
  const esc = (x) => IM.esc(x == null ? '' : String(x));
  const KINDS = ST.KINDS = { manager: 'Shop manager', assistant: 'Assistente' };
  const PERMS = ST.PERMS = [
    ['agenda', 'Agenda e appuntamenti', 'calendar'],
    ['chat', 'Chat e richieste dei clienti', 'chat'],
    ['offers', 'Walk-in, posti liberi e flash', 'flame'],
    ['posts', 'Foto, post e sketch', 'camera']
  ];
  const DEF = { manager: { agenda: true, chat: true, offers: true, posts: true }, assistant: { agenda: true, chat: false, offers: false, posts: false } };
  const INVITE_DAYS = 7;

  /* ---------- chi sono ---------- */
  ST.me = () => { const u = IM.me(); return IM.role() === 'studio' && u && u.staff ? u.staff : null; };
  ST.isStaff = () => !!ST.me();
  ST.can = (p) => { const s = ST.me(); return !s || !!(s.perms && s.perms[p]); };
  ST.label = (u) => (u && u.staff ? KINDS[u.staff.kind] || 'Staff' : '');
  ST.of = (sid) => Object.values(D().users || {}).filter((u) => u.staff && u.studioId === sid);
  const isOwner = () => IM.role() === 'studio' && !!IM.myStudio() && !ST.isStaff();
  // online staff, inviti e registro stanno nel database (supabase/staff.sql): qui ne tengo una copia
  const ON = () => !!(IM.cloud && IM.cloud.on);
  const C = () => IM.cloud;
  const cache = { sid: null, at: 0, list: [], invites: [], log: [], busy: false, err: '' };
  const load = async (sid, force) => {
    if (cache.busy || (!force && cache.sid === sid && Date.now() - cache.at < 30000)) return;
    cache.busy = true;
    try {
      const [list, invites, lg] = await Promise.all([C().staffList(), C().staffInvites(sid), C().staffLog(sid)]);
      Object.assign(cache, { sid, at: Date.now(), list, invites, log: lg, err: '' });
    } catch (e) { cache.err = (e && e.message) || String(e); cache.sid = sid; cache.at = Date.now(); }
    cache.busy = false;
    if (S.ui.mtab === 'staff') IM.refresh();
  };
  const fail = (e) => { IM.sfx('error'); IM.toast(IM.esc((e && e.message) || String(e)), 'info'); };

  /* ---------- dati di prova ---------- */
  ST.seed = (d) => {
    if (d.staffSeeded || (IM.cloud && IM.cloud.on) || !d.users || !d.users['u-studio'] || !d.studios.some((x) => x.id === 's01')) return;
    d.staffSeeded = 1;
    const now = Date.now(), H = 36e5;
    d.users['u-staff'] = { id: 'u-staff', role: 'studio', name: 'Sara Conti', studioId: 's01', seed: 3131, staff: { kind: 'manager', perms: { agenda: true, chat: true, offers: true, posts: false }, since: now - 40 * 24 * H } };
    d.users['u-staff2'] = { id: 'u-staff2', role: 'studio', name: 'Leo Bassi', studioId: 's01', seed: 4242 + 7, staff: { kind: 'assistant', perms: { agenda: true, chat: false, offers: false, posts: false }, since: now - 9 * 24 * H } };
    const s = d.studios.find((x) => x.id === 's01');
    s.staffLog = [
      { t: now - 2 * H, who: 'Sara Conti', what: 'ha risposto in chat a Giulia R.' },
      { t: now - 5 * H, who: 'Leo Bassi', what: 'ha aggiornato un appuntamento in agenda' },
      { t: now - 26 * H, who: 'Sara Conti', what: 'ha pubblicato un posto libero' }
    ];
  };

  /* ---------- registro attività ---------- */
  const log = (what) => {
    const s = IM.myStudio(), u = IM.me(); if (!s || !u || !u.staff) return;
    if (ON()) { C().staffLogAdd(s.id, what); return; }
    s.staffLog = s.staffLog || [];
    s.staffLog.unshift({ t: Date.now(), who: u.name, what });
    if (s.staffLog.length > 60) s.staffLog.length = 60;
    IM.save();
  };

  /* ---------- Bottega del titolare: scheda «Staff» ---------- */
  ST.ownerTab = (s) => {
    const h = IM.h;
    if (ON()) {
      load(s.id);
      if (cache.sid !== s.id) return `<div class="note grey">${IM.ico('clock')} <span>Carico lo staff…</span></div>`;
      if (cache.err) return `<div class="note orange">${IM.ico('info')} <span>Non riesco a caricare lo staff: ${esc(cache.err)}</span></div><button class="btn block" data-a="stReload">Riprova</button>`;
    }
    const list = ON() ? cache.list : ST.of(s.id), inv = (ON() ? cache.invites : (s.staffInvites || [])).filter((i) => i.until >= IM.today());
    let html = `<p class="muted small">Shop manager e assistenti entrano nella Bottega con il loro account. Tu scegli cosa possono fare; <b>scheda dello studio, artisti, staff e account restano solo tuoi</b>.</p>`;
    html += `<div class="row-btns"><button class="btn primary" data-a="stInvite" data-k="manager">${IM.ico('plus')} Invita uno shop manager</button><button class="btn" data-a="stInvite" data-k="assistant">${IM.ico('plus')} Invita un assistente</button></div>`;
    if (inv.length) html += h.sec('Inviti in attesa') + inv.map((i) => `<div class="card row-card plain st-inv"><span class="st-code">${esc(i.code)}</span><span><b>${esc(KINDS[i.kind])}</b><small>Valido fino al ${IM.cal.long(i.until)}</small></span><button class="btn sm" data-a="stShare" data-c="${esc(i.code)}">${IM.ico('send')} Invia</button><button class="icon-btn sm" data-a="stInvDel" data-c="${esc(i.code)}" aria-label="Annulla invito">${IM.ico('trash')}</button></div>`).join('');
    html += h.sec('La tua ciurma di bottega', `<small class="muted">${list.length}</small>`);
    html += list.length ? list.map((u) => `<div class="card st-card">
        <div class="st-h">${h.av(u.seed ? u : IM.hash(u.id))}<span class="st-who"><b>${esc(u.name)}</b><small>${esc(ST.label(u))} · da ${IM.timeAgo(u.staff.since)}</small></span>
          <select class="st-kind" data-ch="stKind" data-u="${u.id}" aria-label="Ruolo">${Object.entries(KINDS).map(([k, l]) => `<option value="${k}" ${u.staff.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="st-perms">${PERMS.map(([k, l, ico]) => `<label class="switch ${u.staff.perms[k] ? 'on' : ''}"><input type="checkbox" data-ch="stPerm" data-u="${u.id}" data-p="${k}" ${u.staff.perms[k] ? 'checked' : ''}><span class="sw"></span><span>${IM.ico(ico, 'tiny')} ${l}</span></label>`).join('')}</div>
        <button class="btn ghost danger small" data-a="stRemove" data-u="${u.id}">${IM.ico('trash')} Togli dallo staff</button></div>`).join('') : h.empty('Nessuno nello staff. Invita il tuo shop manager con un codice.', 'users');
    const lg = ON() ? cache.log : (s.staffLog || []);
    html += h.sec('Chi ha fatto cosa', `<small class="muted">ultime ${Math.min(lg.length, 15)}</small>`);
    html += lg.length ? lg.slice(0, 15).map((l) => `<div class="notif">${IM.ico('scroll')}<span><b>${esc(l.who)}</b> ${esc(l.what)}<small>${IM.timeAgo(l.t)}</small></span></div>`).join('') : h.empty('Qui vedrai cosa fa lo staff nella Bottega.', 'scroll');
    return html;
  };
  const code = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = ''; for (let i = 0; i < 6; i++) c += A[Math.floor(Math.random() * A.length)]; return c; };
  IM.A.stReload = () => { const s = IM.myStudio(); if (s) { cache.sid = null; load(s.id, true); IM.refresh(); } };
  IM.A.stInvite = async (el) => {
    if (!isOwner()) return; const s = IM.myStudio(), kind = el.dataset.k;
    if (ON()) {
      if (el.disabled) return; el.disabled = true;
      try {
        const c = await C().staffInvite(kind);
        IM.sfx('coin'); showCode(s, { code: c, kind, perms: Object.assign({}, DEF[kind]) });
        await load(s.id, true);
      } catch (e) { fail(e); } finally { el.disabled = false; }
      return;
    }
    s.staffInvites = (s.staffInvites || []).filter((i) => i.until >= IM.today());
    if (s.staffInvites.length >= 5) { IM.sfx('error'); IM.toast('Hai già 5 inviti aperti: annullane uno.', 'info'); return; }
    const i = { code: code(), kind, perms: Object.assign({}, DEF[kind]), until: IM.addDays(IM.today(), INVITE_DAYS), t: Date.now() };
    s.staffInvites.unshift(i); IM.save(); IM.sfx('coin'); IM.refresh();
    showCode(s, i);
  };
  const shareText = (s, i) => `Ciao! Ti aspetto nella Bottega di ${s.name} su InkyRoad come ${KINDS[i.kind].toLowerCase()}. Apri InkyRoad, entra con il tuo account e inserisci il codice staff ${i.code} (vale ${INVITE_DAYS} giorni).`;
  const showCode = (s, i) => IM.modal(`<h3>🗝️ Codice per ${esc(KINDS[i.kind].toLowerCase())}</h3>
      <p class="st-big">${esc(i.code)}</p>
      <p class="small muted center">Vale ${INVITE_DAYS} giorni e si usa una volta sola. Chi lo riceve entra con il <b>suo</b> account (niente password condivise) e lo scrive nel suo profilo.</p>
      <p class="small">Permessi di partenza: ${PERMS.filter(([k]) => i.perms[k]).map(([, l]) => esc(l)).join(' · ') || 'nessuno'}. Li cambi quando vuoi dalla scheda Staff.</p>
      <div class="row-btns"><a class="btn primary" href="https://wa.me/?text=${encodeURIComponent(shareText(s, i))}" target="_blank" rel="noopener">${IM.ico('chat')} Invia su WhatsApp</a><button class="btn" data-a="stCopy" data-c="${esc(i.code)}">Copia il codice</button></div>`, { cls: 'narrow' });
  IM.A.stShare = (el) => { const s = IM.myStudio(); const i = s && (ON() ? cache.invites : (s.staffInvites || [])).find((x) => x.code === el.dataset.c); if (i) showCode(s, i); };
  IM.A.stCopy = async (el) => { try { await navigator.clipboard.writeText(el.dataset.c); IM.toast('Codice copiato.', 'check'); } catch (e) { IM.toast('Copia non riuscita: scrivilo a mano, è ' + esc(el.dataset.c), 'info'); } };
  IM.A.stInvDel = async (el) => {
    if (!isOwner()) return; const s = IM.myStudio();
    if (ON()) { try { await C().staffInviteDel(el.dataset.c); IM.toast('Invito annullato.', 'trash'); await load(s.id, true); } catch (e) { fail(e); } return; }
    s.staffInvites = (s.staffInvites || []).filter((i) => i.code !== el.dataset.c); IM.save(); IM.toast('Invito annullato.', 'trash'); IM.refresh();
  };
  const staffUser = (el) => {
    if (!isOwner()) return null;
    const u = ON() ? cache.list.find((x) => x.id === el.dataset.u) : D().users[el.dataset.u];
    return u && u.staff && (ON() || u.studioId === IM.myStudio().id) ? u : null;
  };
  // online: salvo ruolo e permessi nel database, poi ricarico la lista
  const push = async (u) => { try { await C().staffSet(u.id, u.staff.kind, u.staff.perms); } catch (e) { fail(e); } await load(IM.myStudio().id, true); };
  IM.IN.stPerm = async (el) => {
    const u = staffUser(el); if (!u) return;
    u.staff.perms[el.dataset.p] = el.checked; IM.sfx(el.checked ? 'pop' : 'click');
    const l = (PERMS.find((p) => p[0] === el.dataset.p) || [])[1];
    IM.notify(u.id, `${IM.myStudio().name}: ${el.checked ? 'ora puoi gestire' : 'non gestisci più'} «${l}».`);
    IM.save();
    if (ON()) await push(u); else IM.refresh();
  };
  IM.IN.stKind = async (el) => {
    const u = staffUser(el); if (!u) return; u.staff.kind = el.value;
    IM.toast(`${esc(u.name)} ora è ${esc(KINDS[el.value].toLowerCase())}.`, 'users');
    if (ON()) await push(u); else { IM.save(); IM.refresh(); }
  };
  IM.A.stRemove = async (el) => {
    const u = staffUser(el); if (!u) return;
    if (!confirm(`Togliere ${u.name} dallo staff? Perderà subito l'accesso alla Bottega.`)) return;
    const s = IM.myStudio();
    if (ON()) {
      try { await C().staffRemove(u.id); } catch (e) { fail(e); return; }
      IM.notify(u.id, `Non fai più parte dello staff di ${s.name}.`); IM.save();
      IM.toast(`${esc(u.name)} non è più nello staff.`, 'trash'); await load(s.id, true); return;
    }
    IM.notify(u.id, `Non fai più parte dello staff di ${s.name}.`);
    delete u.staff; u.studioId = null; u.role = 'client';
    IM.save(); IM.toast(`${esc(u.name)} non è più nello staff.`, 'trash'); IM.refresh();
  };
  // chi è nello staff può anche andarsene da solo
  IM.A.stLeave = async () => {
    const u = IM.me(), s = IM.myStudio(); if (!u || !u.staff || !s) return;
    if (!confirm(`Uscire dallo staff di ${s.name}? Non vedrai più la Bottega.`)) return;
    IM.notify(s.ownerId, `${u.name} ha lasciato lo staff di ${s.name}.`);
    if (ON()) { try { await C().staffRemove(u.id); } catch (e) { fail(e); return; } IM.save(); setTimeout(() => location.reload(), 600); return; }
    delete u.staff; u.studioId = null; u.role = 'client'; S.session.role = 'client'; S.ui.mtab = null;
    IM.save(); IM.toast('Hai lasciato lo staff.', 'door'); IM.renderChrome(); IM.root('me');
  };

  /* ---------- entrare con il codice (dal profilo di un cliente registrato) ---------- */
  ST.joinBlock = () => `<div class="card pad st-join"><b>🗝️ Lavori in uno studio?</b><p class="small muted">Se il titolare ti ha mandato un codice staff, scrivilo qui: entri nella Bottega con il tuo account.</p>
      <form data-form="stJoin" class="st-join-f"><input name="code" maxlength="6" placeholder="Es. K7QM2X" autocomplete="off" autocapitalize="characters"><button class="btn primary" type="submit">Entra</button></form></div>`;
  IM.F.stJoin = async (fe, ev, form) => {
    const f = form || fe, c = String(f.elements ? f.elements.code.value : f.code.value).trim().toUpperCase();
    const u = IM.me(); if (!u) { IM.requireAccount('entrare nello staff di uno studio'); return; }
    if (!/^[A-Z0-9]{6}$/.test(c)) { IM.sfx('error'); IM.toast('Il codice ha 6 lettere o numeri.', 'info'); return; }
    if (ON()) {
      const btn = f.querySelector ? f.querySelector('button') : null; if (btn) btn.disabled = true;
      try {
        const name = await C().staffJoin(c);
        IM.sfx('level'); IM.confetti && IM.confetti({ n: 60 });
        IM.toast(`Ti diamo il benvenuto nella Bottega di <b>${esc(name)}</b>! Un attimo…`, 'door', 'gold');
        try { sessionStorage.setItem('inkmap.after', 'me'); } catch (e) { /* niente */ }
        setTimeout(() => location.reload(), 1200);
      } catch (e) { fail(e); if (btn) btn.disabled = false; }
      return;
    }
    let found = null, st = null;
    for (const s of D().studios) { const i = (s.staffInvites || []).find((x) => x.code === c && x.until >= IM.today()); if (i) { found = i; st = s; break; } }
    if (!found) { IM.sfx('error'); IM.toast('Codice non valido o scaduto: chiedine uno nuovo al titolare.', 'info'); return; }
    st.staffInvites = st.staffInvites.filter((x) => x !== found);
    u.role = 'studio'; u.studioId = st.id; u.staff = { kind: found.kind, perms: Object.assign({}, found.perms), since: Date.now() };
    IM.notify(st.ownerId, `${u.name} ora fa parte dello staff come ${KINDS[found.kind].toLowerCase()} (codice ${c}).`);
    S.session.role = 'studio'; S.ui.mtab = null;
    IM.save(); IM.sfx('level'); IM.confetti && IM.confetti({ n: 60 });
    IM.toast(`Ti diamo il benvenuto nella Bottega di <b>${esc(st.name)}</b>!`, 'door', 'gold');
    IM.renderChrome(); IM.root('me');
  };

  /* ---------- blocchi: lo staff fa solo ciò che il titolare permette ---------- */
  const NO = 'Questo lo può fare solo il titolare dello studio.';
  const NOPERM = 'Il titolare non ti ha dato questo permesso.';
  // [permesso, cosa scrivere nel registro]; 'owner' = mai per lo staff
  const RULES = {
    A: {
      bkSet: ['agenda', 'ha aggiornato un appuntamento in agenda'], bkMoveSet: ['agenda', 'ha risposto a una richiesta di spostamento'],
      chatStudio: ['chat'], openThread: ['chat'], reqReply: ['chat', 'ha risposto a una richiesta'], reqArchive: ['chat', 'ha archiviato una richiesta'],
      wkNew: ['offers'], wkEdit: ['offers'], wkDelAsk: ['offers'], wkDel: ['offers', 'ha tolto un walk-in'],
      plNew: ['offers'], plTaken: ['offers', 'ha segnato «preso» un posto libero'], plDel: ['offers', 'ha tolto un posto libero o un flash'],
      pubDemo: ['posts', 'ha pubblicato una foto'], pubSkDemo: ['posts', 'ha pubblicato uno sketch'], skTaken: ['posts'], skDel: ['posts', 'ha tolto uno sketch'], pcDemoWork: ['posts', 'ha pubblicato una foto'],
      tmGo: ['agenda', 'ha messo un timbro a un cliente'], tmUndo: ['agenda', 'ha tolto un timbro'], tmEdit: ['owner'], cuEdit: ['owner'],
      delArtist: ['owner'], stMove: ['owner'], wizard: ['owner'], pcEditBy: ['owner'], isNew: ['owner'], prNew: ['owner'], stInvite: ['owner'], stRemove: ['owner'], resetAsk: ['owner']
    },
    F: {
      chat: ['chat'], wkSave: ['offers', 'ha salvato un walk-in'], plSave: ['offers', 'ha pubblicato un posto libero o un flash'],
      pubWork: ['posts', 'ha pubblicato una foto'], pubPost: ['posts', 'ha pubblicato un post'], pubSketch: ['posts', 'ha pubblicato uno sketch'], pcWork: ['posts', 'ha pubblicato una foto'],
      addArtist: ['owner'], stMoveSave: ['owner'], editStudio: ['owner'], pcProfile: ['owner'], isSave: ['owner'], wz: ['owner']
    },
    IN: { dayOpen: ['agenda', 'ha cambiato un giorno di apertura in agenda'], chatToggle: ['chat', 'ha acceso o spento la chat'] }
  };
  const guard = (bag, name, [perm, what]) => {
    const fn = IM[bag][name]; if (typeof fn !== 'function' || fn.__staff) return;
    const w = function (...args) {
      if (ST.isStaff()) {
        if (perm === 'owner' || !ST.can(perm)) { IM.sfx('error'); IM.toast(perm === 'owner' ? NO : NOPERM, 'shield'); return; }
        if (what) setTimeout(() => log(what), 0);
      }
      return fn.apply(this, args);
    };
    w.__staff = true; IM[bag][name] = w;
  };
  ST.init = () => { Object.entries(RULES).forEach(([bag, m]) => Object.entries(m).forEach(([n, r]) => guard(bag, n, r))); };

  // in chat: chi risponde per lo studio
  const chatF = IM.F.chat;
  IM.F.chat = function (f, ...rest) {
    const res = chatF.call(this, f, ...rest);
    const u = IM.me();
    if (u && u.staff && IM.role() === 'studio') {
      const t = D().threads.find((x) => x.id === (f.th && f.th.value)); const m = t && t.messages[t.messages.length - 1];
      if (m && m.from === 'studio' && !m.by) { m.by = `${u.name.split(' ')[0]} · ${ST.label(u).toLowerCase()}`; log(`ha risposto in chat a ${t.clientName}`); IM.save(); }
    }
    return res;
  };

  // ogni scheda della Bottega con i suoi permessi
  ST.tabOk = (k) => {
    if (!ST.isStaff()) return true;
    return { home: true, qr: true, tk: true, agenda: ST.can('agenda'), msg: ST.can('chat'), req: ST.can('chat'), pub: ST.can('posts') }[k] || false;
  };
  ST.homeNote = (s) => {
    const st = ST.me(); if (!st) return '';
    const yes = PERMS.filter(([k]) => st.perms[k]).map(([, l]) => l), u = IM.me();
    return `<div class="note blue">${IM.ico('users')} <span><b>Sei nello staff come ${esc(KINDS[st.kind].toLowerCase())}.</b> ${yes.length ? 'Puoi gestire: ' + esc(yes.join(', ')) + '.' : 'Per ora il titolare non ti ha dato permessi.'} Scheda dello studio, artisti e account li gestisce il titolare. <small>Ciò che fai lo vede nel registro, come «${esc(u.name)} ha risposto in chat».</small> <button class="link small" data-a="stLeave">Esci dallo staff</button></span></div>`;
  };
})(window.IM);
