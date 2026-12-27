/* InkyRoad — la cura del tatuaggio: un piccolo diario di guarigione per il cliente.
   - Parte dal timbro («Inizia la cura») oppure da La mia pagina.
   - Ogni giorno: a che punto sei, cosa fare oggi (si spunta), cosa evitare, quando sentire il medico.
   - Ogni studio e ogni tatuatore scrive la sua: periodi, testi, cose da fare, cose da evitare, durata. Vale quella di chi
     ha tatuato; se non l'ha scritta, quella dello studio; altrimenti la preimpostata qui sotto (docs/CURA-TATUAGGIO.md).
   - La riga sul medico c'è sempre e non si toglie.
   Il diario del cliente sta nel suo gioco (S.game.care): lo vede solo lui. La cura di studi e tatuatori sta nella loro scheda (cura). */
'use strict';
(function (IM) {
  const S = IM.S, CU = IM.cura = {};
  const h = () => IM.h, esc = (x) => IM.esc(x);

  /* ---------- la cura preimpostata ---------- */
  const MANI = 'Mani lavate prima di toccarlo', LAVA = 'Lavato con acqua tiepida e sapone neutro', ASC = 'Asciugato tamponando, senza strofinare', CREMA = 'Messo un velo sottile di crema';
  CU.BASE = {
    days: 28, note: '',
    // da: primo giorno del periodo (0 = il giorno del tatuaggio)
    phases: [
      { da: 0, n: 'Il primo giorno', t: 'Tieni la pellicola per il tempo che ti ha detto chi ti ha tatuato. Quando la togli, lava il tatuaggio con delicatezza. Un po\' di rossore e qualche goccia di liquido sono normali.', fai: [MANI, LAVA, ASC] },
      { da: 1, n: 'I primi giorni', t: 'La pelle è come una ferita leggera: tienila pulita e lasciala respirare. Crema poca, solo un velo. Meglio vestiti larghi e lenzuola pulite.', fai: [MANI, LAVA, ASC, CREMA] },
      { da: 5, n: 'Si spella e prude', t: 'È normale che si spelli e che pruda. Non grattare e non tirare le pellicine: si porterebbero via il colore.', fai: [LAVA, CREMA] },
      { da: 15, n: 'Quasi guarito', t: 'Può sembrare opaco o un po\' lucido: è pelle nuova. Continua con la crema e ancora niente sole diretto, mare e piscina.', fai: [CREMA] }
    ],
    no: ['Sole diretto e lampade', 'Mare, piscina, vasca e sauna', 'Grattare o togliere le pellicine', 'Vestiti stretti che sfregano']
  };
  CU.DOC = 'Senti subito il medico se il rossore si allarga, se il dolore aumenta invece di diminuire, se esce pus o se hai la febbre.';

  // rimette in ordine una cura scritta da altri: testi corti, giorni sensati, periodi in fila. null se non è utilizzabile
  const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : ''), lines = (v, n, len) => (Array.isArray(v) ? v : []).map((x) => str(x, len)).filter(Boolean).slice(0, n);
  const clean = CU.clean = (o) => {
    if (!o || typeof o !== 'object' || !Array.isArray(o.phases)) return null;
    const days = Math.min(90, Math.max(3, Math.round(+o.days) || 28)), seen = new Set();
    const phases = o.phases.slice(0, 8).map((p) => ({ da: Math.max(0, Math.round(+(p || {}).da) || 0), n: str((p || {}).n, 40), t: str((p || {}).t, 600), fai: lines((p || {}).fai, 8, 90) }))
      .filter((p) => p.n && p.da < days).sort((a, b) => a.da - b.da).filter((p) => !seen.has(p.da) && seen.add(p.da));
    if (!phases.length) return null;
    phases[0].da = 0;
    return { days, note: str(o.note, 800), phases, no: lines(o.no, 10, 90) };
  };
  // la cura da seguire: di chi ha tatuato, oppure dello studio, oppure la preimpostata. by: di chi è
  const planFor = (sid, aid) => {
    const a = aid ? IM.artist(aid) : null, s = sid ? IM.studio(sid) : null, ca = a && clean(a.cura), cs = s && clean(s.cura);
    return ca ? { p: ca, by: a.name, own: true } : cs ? { p: cs, by: s.name, own: true } : { p: CU.BASE, by: '', own: false };
  };

  /* ================= IL DIARIO DEL CLIENTE ================= */
  const isClient = () => IM.role() === 'client' && !S.session.pro && !S.session.pierc;
  const list = () => (Array.isArray(S.game.care) ? S.game.care : (S.game.care = []));
  const active = () => list().find((c) => !c.end) || null;
  const dayOf = (c) => IM.cal.diff(c.start, IM.today());
  const phaseOf = (p, d) => p.phases.slice().reverse().find((x) => d >= x.da) || p.phases[0];
  const doneToday = (c, ph) => (c.day === IM.today() ? (c.done || []).filter((k) => ph.fai.includes(k)) : []);
  const ring = (d, days, big) => `<span class="cu-ring${big ? ' big' : ''}" style="--p:${Math.min(100, Math.round(d / days * 100))}"><b>${d >= days ? '✓' : d + 1}</b></span>`;

  // riquadro nel Diario, nel Profilo e nella mia pagina (withNew: anche il bottone per iniziare)
  CU.card = (withNew) => {
    if (!isClient()) return '';
    const c = active();
    if (!c) return withNew ? `<button class="btn block" data-a="cuNew">${IM.ico('heart')} Ho un tatuaggio nuovo: aiutami a curarlo</button>` : '';
    const { p } = planFor(c.studioId, c.artistId), d = dayOf(c), ph = phaseOf(p, d), over = d >= p.days, dn = doneToday(c, ph).length;
    return `<button class="card cu-card" data-a="cura">${ring(d, p.days)}<span><b>${over ? 'La cura è finita' : 'Cura del tatuaggio: giorno ' + (d + 1)}</b><small>${over ? 'Guarda com\'è venuto e chiudi il diario' : esc(ph.n) + (ph.fai.length ? ' · ' + (dn >= ph.fai.length ? 'fatto tutto per oggi ✓' : `${dn}/${ph.fai.length} cose fatte oggi`) : '')}</small></span>${IM.ico('chevron')}</button>`;
  };
  // dopo un timbro. Per i piercing no: questa cura è pensata per i tatuaggi
  CU.stampBtn = (st) => { const a = st && st.artistId ? IM.artist(st.artistId) : null; return isClient() && st && !active() && !(a && a.kind === 'piercer') ? `<button class="btn block" data-a="cuStamp" data-id="${esc(st.id)}">${IM.ico('heart')} Inizia la cura del tatuaggio</button>` : ''; };
  const begin = (o) => { list().unshift(Object.assign({ id: IM.uid('cu'), start: IM.today(), day: '', done: [] }, o)); S.game.care = list().slice(0, 12); IM.save(); IM.closeModal(); IM.sfx('level'); IM.A.cura(); };
  IM.A.cuStamp = (el) => { const x = IM.tm && IM.tm.me && IM.tm.me.stamps.find((s) => s.id === el.dataset.id); if (x && !active()) begin({ studioId: x.studioId, artistId: x.artistId || null, name: x.look.name, who: x.look.who || '' }); };
  IM.A.cuNew = () => {
    if (!isClient() || active()) return; const t = IM.today(), seen = new Map();
    const put = (sid, aid, name, who) => { const a = aid ? IM.artist(aid) : null; if (!(a && a.kind === 'piercer') && !seen.has(sid + '|' + (aid || ''))) seen.set(sid + '|' + (aid || ''), name + (who ? ' · ' + who : '')); };
    ((IM.tm && IM.tm.me && IM.tm.me.stamps) || []).forEach((x) => put(x.studioId, x.artistId, x.look.name, x.look.who));
    IM.cal.mine().filter((b) => b.date <= t).forEach((b) => { const s = IM.studio(b.studioId), a = IM.artist(b.artistId); if (s) put(s.id, b.artistId, s.name, a ? a.name : ''); });
    const days = Math.max(CU.BASE.days, 60); IM.sfx('pop');
    IM.modal(`<h3>Quando l'hai fatto?</h3><form data-form="cuNew" class="form"><label class="fld"><span>Giorno del tatuaggio</span><input type="date" name="start" required value="${t}" max="${t}" min="${IM.addDays(t, -days)}"></label>
      ${seen.size ? `<label class="fld"><span>Dove</span><select name="at">${[...seen].slice(0, 12).map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join('')}<option value="">Un altro posto</option></select></label>` : ''}
      <div class="row-btns"><button type="button" class="btn" data-a="closeModal">Annulla</button><button class="btn primary" type="submit">${IM.ico('check')} Inizia</button></div></form>`, { cls: 'narrow' });
  };
  IM.F.cuNew = (f) => {
    const t = IM.today(), v = f.start.value, [sid, aid] = ((f.at && f.at.value) || '|').split('|'), s = sid ? IM.studio(sid) : null, a = aid ? IM.artist(aid) : null, { p } = planFor(sid, aid);
    if (!v || v > t || IM.cal.diff(v, t) >= p.days) { IM.sfx('error'); IM.toast(v && v <= t ? 'Dopo tutti questi giorni di solito è già guarito.' : 'Scegli il giorno del tatuaggio.', 'info'); return; }
    begin({ start: v, studioId: s ? s.id : null, artistId: a ? a.id : null, name: s ? s.name : '', who: a ? a.name : '' });
  };
  IM.A.cura = () => { IM.sfx('pop'); IM.go('cura'); if (IM.isMobile()) IM.setSheet('full'); };

  // la pagina, uguale per il cliente e per l'anteprima di chi la scrive (try_: niente si salva)
  const page = (c, plan, try_) => {
    const { p, by, own } = plan, d = try_ ? c.d : dayOf(c), ph = phaseOf(p, d), s = c.studioId ? IM.studio(c.studioId) : null, dn = try_ ? [] : doneToday(c, ph), over = d >= p.days;
    let html = `<div class="cu-top">${ring(d, p.days, true)}<div><h2 class="pirate">${over ? 'Finita!' : esc(ph.n)}</h2><p class="muted">${over ? 'Di solito a questo punto è guarito.' : `Giorno ${d + 1} di ${p.days}`}${c.name ? ' · ' + esc(c.name) : ''}</p></div></div>`;
    if (over) html += `<p>Fai una foto alla luce del giorno e mettila nella tua pagina. Se in qualche punto il colore manca, chiedi allo studio per il ritocco.</p><div class="row-btns"><button class="btn" data-a="tmMine">${IM.ico('camera')} Aggiungi la foto</button><button class="btn primary" data-a="cuEnd">${IM.ico('check')} Chiudi il diario</button></div>`;
    if (p.note) html += `<div class="card pad cu-studio"><b>${IM.ico('door')} I consigli di ${esc(by)}</b><p>${esc(p.note).replace(/\n/g, '<br>')}</p></div>`;
    if (!over) {
      if (ph.t) html += `<p>${esc(ph.t).replace(/\n/g, '<br>')}</p>`;
      if (ph.fai.length) html += `${h().sec('Da fare oggi', `<small class="muted">${dn.length}/${ph.fai.length}</small>`)}<div class="cu-list">${ph.fai.map((k, i) => `<button class="cu-it ${dn.includes(k) ? 'on' : ''}" data-a="cuTick" data-i="${i}" ${try_ ? 'disabled' : ''} aria-pressed="${dn.includes(k)}"><i>${dn.includes(k) ? IM.ico('check') : ''}</i>${esc(k)}</button>`).join('')}</div>`;
      if (p.no.length) html += `${h().sec('Da evitare per ora')}<ul class="cu-no">${p.no.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
    }
    html += `<div class="note red">${IM.ico('info')} <span>${esc(CU.DOC)}</span></div>
      <p class="muted small">${own ? `Questa cura l'ha scritta <b>${esc(by)}</b>.` : 'Vale sempre prima di tutto quello che ti ha detto chi ti ha tatuato.'} Questi consigli non sostituiscono il medico.</p>`;
    if (!try_ && s && s.chatEnabled) html += `<button class="btn block" data-a="chatStudio" data-id="${s.id}">${IM.ico('chat')} Chiedi a ${esc(s.name)}</button>`;
    if (!over) html += h().sec('Tutto il percorso') + p.phases.map((x, i) => { const to = (p.phases[i + 1] || { da: p.days }).da, cl = x === ph ? 'on' : d >= to ? 'ok' : '', lab = `<b>${esc(x.n)}</b><small>${to - x.da === 1 ? 'giorno ' + (x.da + 1) : `giorni ${x.da + 1}–${to}`}</small>`; return try_ ? `<button class="cu-ph ${cl}" data-a="cuDay" data-d="${x.da}">${lab}</button>` : `<div class="cu-ph ${cl}">${lab}</div>`; }).join('') + (try_ ? '' : `<button class="link small danger" data-a="cuStop">Interrompi questo diario</button>`);
    return html;
  };
  IM.V.cura = {
    render(q) {
      if (q && q.prova) {
        const o = target(); if (!o) return { title: 'Anteprima', icon: 'heart', html: h().empty('Questa anteprima non c\'è più.', 'heart') };
        const pl = { p: clean(ed) || clean(o.cura) || CU.BASE, by: o.name, own: true };
        return { title: 'Come la vede il cliente', icon: 'eye', html: `<div class="note blue">${IM.ico('eye')} <span>È una prova: niente è ancora salvato. Tocca un periodo in fondo per vedere quei giorni.</span></div>` + page({ d: S.ui.cuDay || 0, name: IM.role() === 'studio' ? o.name : '', studioId: null }, pl, true) };
      }
      const c = isClient() ? active() : null;
      if (!c) return { title: 'Cura del tatuaggio', icon: 'heart', html: h().empty('Nessun diario aperto. Si inizia quando ricevi un timbro o da La mia pagina.', 'heart', isClient() ? `<button class="btn primary" data-a="cuNew">Ho un tatuaggio nuovo</button>` : '') };
      return { title: 'Cura del tatuaggio', icon: 'heart', html: page(c, planFor(c.studioId, c.artistId), false) };
    }
  };
  IM.A.cuTick = (el, ev) => {
    const c = active(); if (!c || !isClient()) return; const t = IM.today(), { p } = planFor(c.studioId, c.artistId), ph = phaseOf(p, dayOf(c)), k = ph.fai[+el.dataset.i]; if (!k) return;
    if (c.day !== t) { c.day = t; c.done = []; }
    const i = c.done.indexOf(k); if (i >= 0) c.done.splice(i, 1); else c.done.push(k);
    IM.sfx(i >= 0 ? 'click' : 'pop');
    // due dobloni al giorno quando si è fatto tutto
    if (i < 0 && ph.fai.every((x) => c.done.includes(x)) && c.paid !== t) { c.paid = t; IM.earn(2, ev); IM.toast('Fatto tutto per oggi: <b>+2 dobloni</b>. Il tatuaggio ringrazia!', 'heart', 'gold'); }
    IM.save(); IM.refresh();
  };
  IM.A.cuEnd = (el, ev) => { const c = active(); if (!c || dayOf(c) < planFor(c.studioId, c.artistId).p.days) return; c.end = IM.today(); IM.earn(20, ev); IM.save(); IM.sfx('level'); IM.confetti({ n: 90 }); IM.toast('Diario chiuso: <b>+20 dobloni</b>. Buon tatuaggio!', 'heart', 'gold'); IM.refresh(); };
  IM.A.cuStop = () => { const c = active(); if (!c || !confirm('Interrompere il diario della cura?')) return; S.game.care = list().filter((x) => x !== c); IM.save(); IM.sfx('click'); IM.back(); };

  /* ================= CHI TATUA SCRIVE LA SUA CURA ================= */
  // il titolare cambia quella dello studio; tatuatori e guest la propria. Staff e piercer no
  const target = () => {
    const r = IM.role(); if (IM.staff && IM.staff.isStaff && IM.staff.isStaff()) return null;
    if (r === 'studio') return IM.myStudio();
    return r === 'resident' || r === 'guest' ? IM.myArtist() : null;
  };
  let ed = null; // bozza aperta nell'editor
  const stateOf = (o) => (clean(o.cura) ? 'mine' : IM.role() !== 'studio' && o.studioId && clean((IM.studio(o.studioId) || {}).cura) ? 'studio' : 'base');
  CU.editBtn = () => {
    const o = target(); if (!o) return ''; const st = stateOf(o);
    return `<button class="card row-card" data-a="cuEdit">${IM.ico('heart')}<span><b>La cura del tatuaggio per i tuoi clienti</b><small>${st === 'mine' ? 'Usi la tua versione' : st === 'studio' ? 'Usi quella dello studio: puoi scrivere la tua' : 'Usi quella preimpostata: puoi cambiarla tutta'}</small></span>${IM.ico('chevron')}</button>`;
  };
  const draftOf = (p) => ({ days: p.days, note: p.note || '', phases: p.phases.map((x) => ({ da: x.da, n: x.n, t: x.t, fai: x.fai.slice() })), no: p.no.slice() });
  IM.A.cuEdit = () => { const o = target(); if (!o) return; ed = draftOf(IM.role() === 'studio' ? clean(o.cura) || CU.BASE : planFor(o.studioId, o.id).p); IM.sfx('pop'); IM.go('curaMia'); if (IM.isMobile()) IM.setSheet('full'); };
  IM.V.curaMia = {
    render() {
      const o = target(); if (!o) return { title: 'La tua cura', icon: 'heart', html: h().empty('La cura la scrivono i titolari degli studi e i tatuatori.', 'heart') };
      if (!ed) ed = draftOf(planFor(IM.role() === 'studio' ? o.id : o.studioId, IM.role() === 'studio' ? null : o.id).p);
      const st = stateOf(o), ph = (x, i) => `<fieldset class="card pad cu-ed"><legend>Periodo ${i + 1}</legend>
          <div class="two"><label class="fld"><span>Titolo *</span><input name="ph_n" maxlength="40" value="${esc(x.n)}" placeholder="Es. I primi giorni"></label><label class="fld"><span>Dal giorno</span><input name="ph_da" type="number" inputmode="numeric" min="1" max="90" value="${x.da + 1}" ${i ? '' : 'readonly'}></label></div>
          <label class="fld"><span>Cosa succede e cosa fare</span><textarea name="ph_t" rows="4" maxlength="600">${esc(x.t)}</textarea></label>
          <label class="fld"><span>Da fare ogni giorno <small>(una cosa per riga)</small></span><textarea name="ph_f" rows="3" maxlength="800">${esc(x.fai.join('\n'))}</textarea></label>
          ${i ? `<button type="button" class="link small danger" data-a="cuPhDel" data-i="${i}">${IM.ico('trash', 'tiny')} Togli questo periodo</button>` : ''}</fieldset>`;
      const html = `<p>${st === 'mine' ? 'Questa è la tua versione: la vedono i clienti che tatui.' : st === 'studio' ? 'Per ora vale quella del tuo studio. Se la cambi qui e salvi, per i tuoi clienti vale la tua.' : 'Questa è la versione preimpostata. Cambia quello che vuoi: quando salvi diventa la tua.'}${IM.role() === 'studio' ? ' I tatuatori dello studio possono scriverne una loro.' : ''}</p>
        <form data-form="cuSave" class="form">
          <label class="fld"><span>I tuoi consigli, in cima alla pagina</span><textarea name="note" rows="3" maxlength="800" placeholder="Es. la crema che consigli, quanto tenere la pellicola, quando tornare per il ritocco">${esc(ed.note)}</textarea></label>
          <label class="fld"><span>Quanti giorni dura in tutto</span><input name="days" type="number" inputmode="numeric" min="3" max="90" value="${ed.days}"></label>
          ${ed.phases.map(ph).join('')}
          ${ed.phases.length < 8 ? `<button type="button" class="btn block" data-a="cuPhAdd">${IM.ico('plus')} Aggiungi un periodo</button>` : ''}
          <label class="fld"><span>Da evitare <small>(una cosa per riga)</small></span><textarea name="no" rows="4" maxlength="1000">${esc(ed.no.join('\n'))}</textarea></label>
          <div class="note grey">${IM.ico('info')} <span>Questa riga resta sempre: «${esc(CU.DOC)}»</span></div>
          <button class="btn primary big block" type="submit">${IM.ico('check')} Salva la mia cura</button></form>
        <div class="row-btns"><button class="btn" data-a="cuTry">${IM.ico('eye')} Come la vede il cliente</button></div>
        ${st === 'mine' ? `<button class="link small danger" data-a="cuReset">${IM.ico('replay', 'tiny')} Butta la mia e torna a quella ${IM.role() !== 'studio' && o.studioId && clean((IM.studio(o.studioId) || {}).cura) ? 'dello studio' : 'preimpostata'}</button>` : ''}`;
      return { title: 'La tua cura', icon: 'heart', html };
    }
  };
  const split = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean);
  const collect = () => {
    const f = IM.$('form[data-form=cuSave]'); if (!f) return; const all = (n) => Array.from(f.querySelectorAll(`[name=${n}]`)).map((x) => x.value), n = all('ph_n'), da = all('ph_da'), t = all('ph_t'), fa = all('ph_f');
    ed = { days: +f.elements.days.value || 28, note: f.elements.note.value.trim(), phases: n.map((x, i) => ({ da: i ? Math.max(1, (+da[i] || 1) - 1) : 0, n: x.trim(), t: t[i].trim(), fai: split(fa[i]) })), no: split(f.elements.no.value) };
  };
  IM.A.cuPhAdd = () => { collect(); const last = ed.phases[ed.phases.length - 1]; ed.phases.push({ da: Math.min(ed.days - 1, last.da + 5), n: '', t: '', fai: [] }); IM.sfx('pop'); IM.refresh(); const l = document.querySelectorAll('.cu-ed'); if (l.length) l[l.length - 1].scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  IM.A.cuPhDel = (el) => { collect(); ed.phases.splice(+el.dataset.i, 1); IM.sfx('click'); IM.refresh(); };
  const problem = (e) => {
    if (e.phases.some((x) => !x.n)) return 'Dai un titolo a ogni periodo.';
    if (e.phases.some((x) => !x.t && !x.fai.length)) return 'Un periodo è vuoto: scrivi cosa fare, oppure toglilo.';
    if (!(e.days >= 3 && e.days <= 90)) return 'La durata va da 3 a 90 giorni.';
    if (e.phases.some((x) => x.da >= e.days)) return `Un periodo comincia dopo la fine: la cura dura ${e.days} giorni.`;
    if (new Set(e.phases.map((x) => x.da)).size < e.phases.length) return 'Due periodi cominciano lo stesso giorno.';
    return '';
  };
  IM.F.cuSave = () => {
    const o = target(); if (!o) return; collect(); const bad = problem(ed); if (bad) { IM.sfx('error'); IM.toast(bad, 'info'); return; }
    o.cura = clean(ed); ed = null; IM.save(); IM.sfx('coin'); IM.toast('Salvata: da adesso i tuoi clienti vedono questa cura.', 'heart', 'gold'); IM.refresh();
  };
  IM.A.cuTry = () => { const o = target(); if (!o) return; collect(); const bad = problem(ed); if (bad) { IM.sfx('error'); IM.toast(bad, 'info'); return; } S.ui.cuDay = 0; IM.sfx('pop'); IM.go('cura', { prova: 1 }); };
  IM.A.cuDay = (el) => { S.ui.cuDay = +el.dataset.d || 0; IM.sfx('click'); IM.renderPanel(true); };
  IM.A.cuReset = () => { const o = target(); if (!o || !confirm('Buttare la tua versione? Non si può annullare.')) return; delete o.cura; ed = null; IM.save(); IM.sfx('click'); IM.toast('Fatto: ora vale di nuovo quella di prima.', 'replay'); IM.refresh(); };
})(window.IM);
