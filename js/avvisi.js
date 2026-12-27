/* InkyRoad — avvisi sul telefono, anche con l'app chiusa: «Domani hai l'appuntamento», «Ti hanno risposto»…
   Si accendono solo se lo chiede la persona, telefono per telefono, e si spengono quando vuole.
   Su iPhone funzionano solo se InkyRoad è stata aggiunta alla schermata Home (iOS 16.4 o più recente).
   Chi li manda: supabase/notifiche.sql decide quando, supabase/functions/avvisi li spedisce ad Apple e Google. */
'use strict';
(function (IM) {
  const PU = IM.push = {}, KEY = 'inkmap.push';
  const ON = () => !!(IM.cloud && IM.cloud.on), esc = (x) => IM.esc(x);
  const rpc = (fn, a) => IM.cloud.rpc(fn, a || {});
  const get = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
  const put = (v) => { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) { /* niente */ } };
  const can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  PU.isOn = () => ON() && can() && Notification.permission === 'granted' && !!get() && get() === IM.userId();
  const bytes = (b) => { const s = atob(b.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b.length + 3) % 4)); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
  const text = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  // iscrive questo telefono e lo dice al database
  const join = async () => {
    const app = { p_app: IM.CLOUD.key }; let key = await rpc('push_key', app);
    for (let i = 0; !key && i < 4; i++) { await new Promise((r) => setTimeout(r, 1500)); key = await rpc('push_key', app); } // la primissima volta le chiavi nascono adesso
    if (!key) throw Object.assign(new Error('Gli avvisi non sono ancora pronti: riprova più tardi.'), { it: 1 });
    await navigator.serviceWorker.register('sw.js', { scope: './' });
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub && sub.options && sub.options.applicationServerKey && text(sub.options.applicationServerKey) !== key) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
    await rpc('push_on', { p_endpoint: sub.endpoint, p_p256dh: text(sub.getKey('p256dh')), p_auth: text(sub.getKey('auth')) });
    put(IM.userId());
  };
  // spegne: toglie il telefono dal database e dal servizio di Apple o Google
  PU.leave = async () => {
    const was = get(); put(''); if (!was || !can()) return;
    try { const reg = await navigator.serviceWorker.getRegistration(), sub = reg && await reg.pushManager.getSubscription(); if (sub) { await rpc('push_off', { p_endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); } } catch (e) { console.warn('InkyRoad: avvisi', e && e.message); }
  };
  const again = () => { if (['me', 'agenda'].includes(IM.top().v)) IM.refresh(); };

  const howTo = () => IM.modal(`<h3>${IM.ico('bell')} Prima mettila nella schermata Home</h3><p class="muted">Su iPhone e iPad gli avvisi arrivano solo così. Ci vogliono dieci secondi:</p>
    <ol class="pu-steps"><li>Apri <b>inkyroad.com/inkmap</b> con Safari.</li><li>Tocca <b>Condividi</b>, il quadrato con la freccia in su.</li><li>Scegli <b>Aggiungi alla schermata Home</b> e conferma.</li><li>Apri InkyRoad dalla nuova icona, entra col tuo account e torna qui.</li></ol>
    <button class="btn primary big block" data-a="closeModal">Ho capito</button>`, { cls: 'narrow' });
  IM.A.puOn = async (el) => {
    if (!ON()) { IM.toast('Nella demo gli avvisi non partono: funzionano nella versione online.', 'info'); return; }
    if (!IM.requireAccount('Per ricevere gli avvisi serve un account.')) return;
    if (isIOS() && !standalone()) { howTo(); return; }
    if (!can()) { IM.toast('Questo browser non può ricevere avvisi. Prova con Chrome, oppure con Safari dalla schermata Home.', 'info'); return; }
    // il permesso va chiesto subito, dentro il tocco: dopo un'attesa il telefono lo rifiuta
    const p = await Notification.requestPermission();
    if (p !== 'granted') { IM.toast(p === 'denied' ? 'Avvisi bloccati: puoi riaccenderli dalle impostazioni del telefono.' : 'Va bene, niente avvisi per ora.', 'info'); again(); return; }
    if (el) el.disabled = true;
    try { await join(); IM.sfx('level'); IM.toast('Avvisi accesi su questo telefono.', 'bell', 'gold'); } catch (e) { put(''); console.warn('InkyRoad: avvisi', e && e.message); IM.sfx('error'); IM.toast(e && e.it ? esc(e.message) : 'Non riesco ad accendere gli avvisi su questo telefono. Riprova, oppure aggiorna il browser.', 'info'); if (el) el.disabled = false; }
    again();
  };
  IM.A.puOff = async (el) => { el.disabled = true; await PU.leave(); IM.sfx('click'); IM.toast('Avvisi spenti su questo telefono.', 'bell'); again(); };

  // riga nelle impostazioni, per tutti gli account
  PU.row = () => {
    if (IM.role() === 'visitor') return '';
    const on = PU.isOn(), no = can() && ON() && Notification.permission === 'denied';
    return `<div class="pu-row">${IM.ico('bell')}<span><b>Avvisi sul telefono</b><small>${on ? 'Accesi: appuntamenti, risposte e promemoria.' : no ? 'Li hai bloccati: si riaccendono dalle impostazioni del telefono.' : 'Appuntamenti, risposte e promemoria anche ad app chiusa.'}</small></span>${on ? `<button class="btn small ghost" data-a="puOff">Spegni</button>` : no ? '' : `<button class="btn small primary" data-a="puOn">Accendi</button>`}</div>`;
  };
  // proposta al momento giusto: appena prenotato
  PU.offer = () => (!ON() || PU.isOn() || (can() && Notification.permission === 'denied') ? '' : `<div class="pu-row">${IM.ico('bell')}<span><b>Vuoi un avviso quando rispondono?</b><small>E uno il giorno prima dell'appuntamento.</small></span><button class="btn small primary" data-a="puOn">Sì</button></div>`);

  const go = (v) => { const to = v === 'agenda' ? 'agenda' : 'me'; const sp = IM.$('#splash'); if (sp) sp.remove(); IM.closeModal(); IM.root(to); if (IM.isMobile()) IM.setSheet('full'); };
  PU.init = () => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.inkyroad === 'vai') go(e.data.go); });
    const m = /^#vai-([a-z]{2,10})$/.exec(location.hash);
    if (m) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* niente */ } if (IM.role() !== 'visitor') setTimeout(() => go(m[1]), 400); }
    if (!ON() || !can() || !get()) return;
    // il telefono cambia da solo il suo indirizzo ogni tanto: a ogni apertura lo si aggiorna
    if (PU.isOn()) join().catch((e) => console.warn('InkyRoad: avvisi', e && e.message)); else if (IM.userId() && get() !== IM.userId()) PU.leave();
  };
})(window.IM);
