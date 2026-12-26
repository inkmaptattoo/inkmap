/* InkyRoad — profili social (Instagram, TikTok, Facebook) ed email pubblica.
   Li usano studi, artisti, negozi, convention e tatuatori/fornitori delle fiere.
   - Nel database finisce solo il nome del profilo: il link lo costruisce l'app, così nessuno può
     infilare un indirizzo che porta altrove.
   - Email: di base non la vede nessuno. Compare solo se il proprietario della scheda accende
     «Mostra la mia email» (emailOn); se è spento l'email viene tolta dai dati pubblici, non solo
     nascosta (lo impone anche il database: supabase/social-privacy.sql). I clienti non hanno questa scelta. */
'use strict';
(function (IM) {
  const SO = IM.social = {}, S0 = IM.S, D0 = () => IM.S.data.works;
  const online = () => !!(IM.cloud && IM.cloud.on);
  const NET = {
    insta: { label: 'Instagram', host: /^instagram\.com$/, ph: '@nome o link' },
    tiktok: { label: 'TikTok', host: /^tiktok\.com$/, ph: '@nome o link' },
    fb: { label: 'Facebook', host: /^(facebook\.com|fb\.com|fb\.me)$/, ph: 'nome pagina o link' }
  };
  const KEYS = SO.KEYS = Object.keys(NET);

  /* ---------- da quello che scrive la persona al nome del profilo ----------
     '' = vuoto, null = non valido */
  SO.clean = (net, raw) => {
    let t = String(raw || '').trim();
    if (!t) return '';
    const m = t.match(/^(?:https?:\/\/)?(?:[\w-]+\.)*(instagram\.com|tiktok\.com|facebook\.com|fb\.com|fb\.me)(?:\/(.*))?$/i);
    if (m) { if (!NET[net].host.test(m[1].toLowerCase())) return null; t = m[2] || ''; } else if (/^https?:/i.test(t)) return null;
    if (net === 'fb') {
      const id = t.match(/^profile\.php\?(?:.*&)?id=(\d+)/i) || t.match(/^people\/[^/]+\/(\d+)/i);
      if (id) return id[1];
      const sh = t.match(/^share\/([A-Za-z0-9]+)/); if (sh) return 'share/' + sh[1];
    }
    const at = t[0] === '@';
    t = t.replace(/^@/, '').split(/[/?#]/)[0];
    if (net === 'insta') return /^[A-Za-z0-9._]{1,30}$/.test(t) && !/^(p|reel|reels|stories|explore|tv)$/i.test(t) ? t : null;
    // i link corti di TikTok (vm.tiktok.com/…) non dicono il nome del profilo
    if (net === 'tiktok') return /^[A-Za-z0-9._]{2,24}$/.test(t) && (!m || at) ? t : null;
    return /^[A-Za-z0-9.-]{3,60}$/.test(t) && !/^(groups|events|watch|reel|photo|story\.php|profile\.php|people|share)$/i.test(t) ? t : null;
  };
  SO.url = (net, v) => {
    const u = SO.clean(net, v); if (!u) return '';
    if (net === 'insta') return 'https://www.instagram.com/' + u + '/';
    if (net === 'tiktok') return 'https://www.tiktok.com/@' + u;
    return /^\d+$/.test(u) ? 'https://www.facebook.com/profile.php?id=' + u : 'https://www.facebook.com/' + u;
  };
  // le vecchie lineup delle convention avevano solo «ig»
  const val = (o, net) => (o ? o[net] || (net === 'insta' ? o.ig : '') || '' : '');
  // il primo profilo valido tra più schede (es. quella della fiera, poi quella dell'artista)
  SO.links = (...objs) => KEYS.map((net) => {
    for (const o of objs) { const url = SO.url(net, val(o, net)); if (url) return { net, url, label: NET[net].label, name: SO.clean(net, val(o, net)) }; }
    return null;
  }).filter(Boolean);
  SO.pick = (o) => { const r = {}; KEYS.forEach((net) => { const v = SO.clean(net, val(o, net)); if (v) r[net] = v; }); return r; };

  /* ---------- come si vedono ---------- */
  SO.btns = (...objs) => SO.links(...objs).map((l) => `<a class="btn so-btn so-${l.net}" href="${l.url}" target="_blank" rel="noopener">${IM.ico(l.net)} ${l.label}</a>`).join('');
  SO.row = (...objs) => { const b = SO.btns(...objs); return b ? `<div class="social-row">${b}</div>` : ''; };
  SO.acts = (o) => SO.links(o).map((l) => `<a class="act" href="${l.url}" target="_blank" rel="noopener">${IM.ico(l.net)}<span>${l.label}</span></a>`);
  // iconcine rotonde sotto una carta
  SO.icons = (name, ...objs) => { const L = SO.links(...objs); return L.length ? `<span class="so-icons">${L.map((l) => `<a class="so-${l.net}" href="${l.url}" target="_blank" rel="noopener" aria-label="${l.label} di ${IM.esc(name || '')}">${IM.ico(l.net)}</a>`).join('')}</span>` : ''; };

  /* ---------- campi dei moduli ---------- */
  SO.fields = (o) => `<div class="fld so-fields"><span>I tuoi social <small>(facoltativi: chi li tocca apre il tuo profilo)</small></span>${KEYS.map((net) => `<label class="so-in">${IM.ico(net)}<input name="${net}" maxlength="120" value="${IM.esc(val(o, net))}" placeholder="${NET[net].label}: ${NET[net].ph}" aria-label="${NET[net].label}" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off"></label>`).join('')}</div>`;
  const bad = (msg) => { IM.sfx('error'); IM.toast(msg, 'info'); return null; };
  // legge i campi; null (con avviso) se qualcosa non va, altrimenti i valori puliti
  SO.read = (f) => {
    const r = {};
    for (const net of KEYS) {
      if (!f[net]) continue;
      const v = SO.clean(net, f[net].value);
      if (v === null) { f[net].focus(); return bad(net === 'tiktok' ? 'Il profilo TikTok non sembra giusto: scrivi il nome con la @, per esempio <b>@nome</b>.' : `Il profilo ${NET[net].label} non sembra giusto: scrivi il nome o incolla il link del profilo.`); }
      r[net] = v;
    }
    return r;
  };

  /* ---------- email pubblica, solo se la persona vuole ---------- */
  SO.mail = (o) => (o && o.emailOn && o.email ? String(o.email) : '');
  SO.mailFields = (o) => {
    const mine = IM.role() !== 'admin' ? (IM.me() || {}).email || '' : '';
    const on = !!SO.mail(o);
    return `<label class="switch"><input type="checkbox" name="emailOn" data-ch="soMail" ${on ? 'checked' : ''}><span class="sw"></span><span><b>Mostra la mia email</b><small>Se è spento non la vede nessuno, tranne il proprietario di InkyRoad per assistenza.</small></span></label>
      <label class="fld so-mail" ${on ? '' : 'hidden'}><span>Email da mostrare</span><input name="email" type="email" maxlength="80" value="${IM.esc(SO.mail(o) || mine)}" autocapitalize="off"></label>`;
  };
  IM.IN.soMail = (el) => { const b = el.form && el.form.querySelector('.so-mail'); if (b) b.hidden = !el.checked; };
  SO.readMail = (f) => {
    if (!f.emailOn) return {};
    if (!f.emailOn.checked) return { emailOn: false, email: '' };
    const m = f.email.value.trim().slice(0, 80);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)) { f.email.focus(); return bad('Scrivi l\'email da mostrare, oppure spegni «Mostra la mia email».'); }
    return { emailOn: true, email: m };
  };
  // scrive sulla scheda; con l'email spenta il campo sparisce proprio dai dati
  SO.apply = (o, ...parts) => { Object.assign(o, ...parts); if (!o.emailOn) { delete o.email; delete o.emailOn; } KEYS.forEach((k) => { if (o[k] === '') delete o[k]; }); return o; };

  /* ---------- email degli account: solo il proprietario ---------- */
  SO.canSeeMails = () => (online() ? !!IM.cloud.isOwner() : IM.role() === 'admin');
  SO.reqMailRow = (r) => {
    if (!SO.canSeeMails()) return '';
    const uid = r.uid || r.payload.ownerUserId, C = IM.cloud;
    const find = () => { const p = C && C.crew ? C.crew.find((x) => x.id === uid) : null; return (p && p.email) || ''; };
    if (online() && !C.crew) C.loadCrew().then(() => { const b = IM.$('#rq-mail'); if (b) b.textContent = find() || '—'; }).catch(() => {});
    return `<div class="kv"><span>Email</span><b id="rq-mail">${IM.esc(r.payload.email || find() || '—')}</b></div>`;
  };

  /* ---------- social di un artista: il suo modulo, o quello del titolare per i suoi resident ---------- */
  const mayEdit = (a) => {
    const me = IM.myArtist() || (IM.myPiercer ? IM.myPiercer() : null), s = IM.myStudio();
    const staff = online() && IM.cloud.profile && IM.cloud.profile.role === 'staff';
    return !!a && ((me && me.id === a.id) || (s && !staff && a.studioId === s.id) || IM.role() === 'admin');
  };
  const isSelf = (a) => { const me = IM.myArtist() || (IM.myPiercer ? IM.myPiercer() : null); return !!me && me.id === a.id; };
  SO.artForm = (a) => `<form data-form="soArt" class="form card pad"><input type="hidden" name="id" value="${a.id}">${SO.fields(a)}${isSelf(a) ? SO.mailFields(a) : ''}<button class="btn primary" type="submit">${IM.ico('check')} Salva</button></form>`;
  IM.A.soArtEdit = (el) => { const a = IM.artist(el.dataset.id); if (!mayEdit(a)) return; IM.sfx('pop'); IM.modal(`<h3>Social di ${IM.esc(a.name)}</h3>${SO.artForm(a)}`, { cls: 'narrow' }); };
  IM.F.soArt = (f) => {
    const a = IM.artist(f.id.value); if (!mayEdit(a)) return;
    const so = SO.read(f); if (!so) return;
    const ml = SO.readMail(f); if (!ml) return;
    SO.apply(a, so, ml);
    IM.save(); IM.closeModal(); IM.sfx('pop'); IM.toast('Social salvati: si vedono nel profilo.', 'check'); IM.refresh();
    if (isSelf(a) && !D0().some((w) => w.artistId === a.id) && IM.res.upBtn) setTimeout(() => { if (IM.role() === 'guest') { S0.ui.mtab = 'foto'; IM.root('me'); } }, 0);
  };
})(window.IM);
