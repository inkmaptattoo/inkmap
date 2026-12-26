/* InkyRoad — la foto personale e il contatore degli ingressi.
   - Foto personale: tasto in alto a destra → si tocca la propria faccia. Al posto dell'avatar disegnato si vede
     nel menu, nel profilo del tatuatore, e per i clienti nella chat con lo studio.
     Nel database c'è solo il percorso del file (cartella propria): il link lo costruisce l'app.
     Le foto nuove passano da Plancia → Approvazione foto (js/resident.js).
   - Ingressi: un «sono qui» al minuto, con un codice a caso che vale finché la pagina è aperta. Nessun dato
     sulle persone. I numeri li vede solo il proprietario (supabase/foto-e-ingressi.sql). */
'use strict';
(function (IM) {
  const S = IM.S, VO = IM.volto = {};
  const D = () => S.data;
  const ON = () => !!(IM.cloud && IM.cloud.on);

  /* ================= FOTO PERSONALE ================= */
  IM.picUrl = (v) => {
    if (typeof v !== 'string' || !v) return '';
    if (ON()) return /^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,80}$/.test(v) ? IM.cloud.picUrl(v) : '';
    return /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : '';
  };
  const myArtists = () => { const u = IM.me() || {}; return D().artists.filter((a) => a.userId === IM.userId() || (u.artistId && a.id === u.artistId)); };
  // mette la foto (o la toglie, con null) dappertutto nei dati che ho in mano
  VO.spread = (pic) => {
    const u = IM.me(); if (!u) return;
    if (pic) u.pic = pic; else delete u.pic;
    myArtists().forEach((a) => { if (pic) a.pic = pic; else delete a.pic; });
    D().threads.forEach((t) => { if (t.clientId === IM.userId()) { if (pic) t.clientPic = pic; else delete t.clientPic; } });
  };
  const input = '<input type="file" accept="image/*" data-ch="voPic" aria-label="Scegli la tua foto">';
  // la faccia grande da toccare, nel menu in alto a destra
  VO.face = () => { const u = IM.me(); return u ? `<label class="vo-face">${IM.h.av(u, 'xl')}<i>${IM.ico('camera')}</i>${input}</label>` : ''; };
  VO.btns = () => {
    const u = IM.me(); if (!u) return '';
    return `<div class="row-btns vo-btns"><label class="btn vo-btn">${IM.ico('camera')} ${IM.picUrl(u.pic) ? 'Cambia foto' : 'Metti la tua foto'}${input}</label>${IM.picUrl(u.pic) ? `<button class="btn ghost" data-a="voDel">${IM.ico('trash')} Togli</button>` : ''}</div>`;
  };
  const after = (msg) => { IM.save(); IM.closeModal(); IM.renderChrome(); IM.refresh(); IM.toast(msg, 'camera'); };
  const fail = (e) => { IM.sfx('error'); IM.toast(IM.esc((e && e.message) || String(e)), 'info'); };
  IM.IN.voPic = async (el) => {
    const f = el.files && el.files[0]; if (!f || !IM.me()) return;
    const box = el.closest('.modal') || document.body; box.classList.add('vo-busy');
    try {
      const src = await IM.readImage(f, 420).catch(() => null);
      if (!src) throw new Error('Non riesco a leggere questa foto: provane un\'altra.');
      if (ON()) await IM.cloud.setPic(src); else { VO.spread(src); if (IM.role() !== 'admin') IM.me().picNew = true; }
      IM.sfx('coin'); after('Fatto: questa è la tua foto!');
    } catch (e) { fail(e); }
    box.classList.remove('vo-busy');
  };
  IM.A.voDel = async (el) => {
    el.disabled = true;
    try { if (ON()) await IM.cloud.setPic(null); else { VO.spread(null); delete IM.me().picNew; } IM.sfx('click'); after('Foto tolta: è tornato il tuo avatar.'); } catch (e) { el.disabled = false; fail(e); }
  };
  // Plancia: foto personali nuove da guardare
  VO.toCheck = () => (ON() ? (IM.cloud.crew || []).filter((p) => p.pic && p.pic_new) : Object.values(D().users || {}).filter((u) => u.pic && u.picNew));
  VO.review = async (uid, pic, ok) => {
    if (ON()) return IM.cloud.picReview(uid, pic, ok);
    const u = D().users[uid]; if (!u) return;
    delete u.picNew; if (ok) return;
    delete u.pic; D().artists.forEach((a) => { if (a.userId === uid || a.id === u.artistId) delete a.pic; }); D().threads.forEach((t) => { if (t.clientId === uid) delete t.clientPic; });
  };

  /* ================= INGRESSI ================= */
  let sid = '', last = 0, off = false;
  const ping = async () => {
    if (off || document.visibilityState === 'hidden' || Date.now() - last < 50000) return;
    last = Date.now();
    const { error } = await IM.cloud.sb.rpc('im_here', { p_sid: sid });
    if (error) { off = true; console.warn('InkyRoad: ingressi', error.message); }
  };
  VO.start = () => {
    if (!ON() || IM.tourMode || sid) return;
    try { sid = sessionStorage.getItem('inkmap.sid') || ''; } catch (e) { /* niente */ }
    if (!/^[a-z0-9]{24}$/.test(sid)) { sid = Array.from(crypto.getRandomValues(new Uint8Array(24)), (x) => (x % 36).toString(36)).join(''); try { sessionStorage.setItem('inkmap.sid', sid); } catch (e) { /* niente */ } }
    ping(); setInterval(ping, 60000);
    document.addEventListener('visibilitychange', ping);
  };
  let st = null, at = 0, err = '';
  const canSee = () => IM.role() === 'admin' && (!ON() || IM.cloud.isOwner());
  const inner = () => {
    if (err) return `<p class="muted small">Contatore non disponibile: ${IM.esc(err)}</p>`;
    if (!st) return '<p class="muted small">Conto le persone…</p>';
    const days = st.days || [], n = (k) => (days[days.length - 1 - k] || {}).n || 0, week = days.slice(-7).reduce((t, x) => t + x.n, 0);
    return `<div class="kpis"><div class="vo-on ${st.online ? 'live' : ''}"><b>${IM.fmtNum(st.online)}</b><small>online adesso${st.online ? ` · ${st.onlineAcct} con account` : ''}</small></div><div><b>${IM.fmtNum(st.today)}</b><small>ingressi oggi${st.today ? ` · ${st.todayAcct} con account` : ''}</small></div><div><b>${IM.fmtNum(week)}</b><small>ultimi 7 giorni · ieri ${IM.fmtNum(n(1))}</small></div><div><b>${IM.fmtNum(st.total)}</b><small>ingressi in tutto</small></div></div>
      <p class="tiny muted">${ON() ? 'Numeri indicativi, si aggiornano da soli. Li vedi solo tu e i tuoi ingressi non contano.' : 'Demo: numeri inventati.'}</p>`;
  };
  const load = async () => {
    at = Date.now();
    if (!ON()) { st = { online: 3, onlineAcct: 2, today: 41, todayAcct: 18, total: 1260, days: [22, 30, 27, 35, 44, 51, 38, 29, 33, 40, 47, 58, 52, 41].map((n) => ({ n })) }; return; }
    const { data, error } = await IM.cloud.sb.rpc('visit_stats');
    if (error) err = error.message; else { st = data; err = ''; }
    const b = IM.$('#vo-stats'); if (b) b.innerHTML = inner();
  };
  VO.box = () => { if (!canSee()) return ''; if (!st || Date.now() - at > 20000) load(); return IM.h.sec('Chi c\'è a bordo') + `<div id="vo-stats">${inner()}</div>`; };
  // finché la Plancia è aperta i numeri si aggiornano ogni 30 secondi
  setInterval(() => { if (ON() && canSee() && IM.$('#vo-stats') && document.visibilityState !== 'hidden') load(); }, 30000);
})(window.IM);
