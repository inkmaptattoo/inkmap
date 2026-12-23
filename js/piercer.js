/* InkyRoad — piercer
   I piercer sono una categoria a sé: lavorano dentro gli studi, hanno il loro account, la loro agenda,
   le foto dei loro piercing e il loro profilo. Un artista con kind 'piercer' è un piercer.
   Due strade per entrare: il titolare lo aggiunge dalla Bottega (senza account), oppure il piercer si registra,
   sceglie lo studio in cui lavora e il Capitano (o un moderatore) lo verifica e lo collega al suo account. */
'use strict';
(function (IM) {
  const S = IM.S;
  const PC = IM.pc = {};
  const D = () => S.data;
  const h = () => IM.h;
  const now = () => Date.now();

  PC.TAGS = ['#lobo', '#helix', '#tragus', '#conch', '#rook', '#daith', '#industrial', '#septum', '#nostril', '#labret', '#ombelico', '#microdermal', '#titanio', '#oro'];
  IM.dataDefs.PIERCING_TAGS = PC.TAGS;
  const MOTIF_OF = { '#lobo': 'lobo', '#helix': 'helix', '#tragus': 'tragus', '#conch': 'conch', '#rook': 'rook', '#daith': 'daith', '#industrial': 'industrial',
    '#septum': 'septum', '#nostril': 'nostril', '#labret': 'labret', '#ombelico': 'ombelico', '#microdermal': 'microdermal' };
  const EAR = ['lobo', 'helix', 'tragus', 'conch', 'rook', 'daith', 'industrial'];
  PC.motifFor = (tag, r = Math.random) => MOTIF_OF[tag] || EAR[Math.floor(r() * EAR.length)];

  IM.isPiercer = PC.is = (a) => !!a && a.kind === 'piercer';
  PC.of = (sid) => IM.artistsOf(sid).filter(PC.is);
  PC.has = (sid) => IM.artistsOf(sid).some(PC.is);
  IM.myPiercer = PC.me = () => { const u = IM.me(); return IM.role() === 'piercer' && u && u.artistId ? IM.artist(u.artistId) || null : null; };
  PC.pill = () => '<span class="pill pc">💎 Piercing</span>';

  /* ---------- disegni dei piercing (orecchio, naso, labbra, ombelico) ---------- */
  const INK = '#2b1a10';
  const METALS = [{ f: '#f2c14e', s: '#a8730c' }, { f: '#e4e9ee', s: '#7f8b95' }, { f: '#3b3b3b', s: '#0e0e0e' }, { f: '#f2b0a4', s: '#a8584c' }];
  const GEMS = ['#4fc3f7', '#ef5350', '#66bb6a', '#ab47bc', '#ffee58', '#ffffff'];
  const SKIN = ['#f4d6bc', '#eccaa8', '#e3b892', '#d4a47c', '#c08b63'];
  const shade = (hex, f) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f))).toString(16).padStart(2, '0')).join('');
  const hoop = (x, y, r, m) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${INK}" stroke-width="4"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${m.f}" stroke-width="2.2"/><path d="M${x - r * 0.7} ${y - r * 0.7} A${r} ${r} 0 0 1 ${x + r * 0.2} ${y - r}" fill="none" stroke="#fff" stroke-width="1" opacity=".8"/>`;
  const stud = (x, y, r, m, gem) => `<circle cx="${x}" cy="${y}" r="${r + 1.4}" fill="${INK}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${gem || m.f}"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${Math.max(0.8, r * 0.32)}" fill="#fff" opacity=".85"/>`;
  const bar = (x1, y1, x2, y2, m) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="4.2" stroke-linecap="round"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${m.f}" stroke-width="2" stroke-linecap="round"/>${stud(x1, y1, 2.6, m)}${stud(x2, y2, 2.6, m)}`;
  const cache = new Map();
  IM.art.piercing = (work) => {
    if (work.img) return `<img src="${IM.esc(work.img)}" alt="Piercing caricato" loading="lazy" decoding="async">`;
    const key = 'pc|' + work.id + '|' + work.motif;
    if (cache.has(key)) return cache.get(key);
    const r = IM.rng(work.seed || 7);
    const skin = SKIN[Math.floor(r() * SKIN.length)], dark = shade(skin, 0.86), deep = shade(skin, 0.7);
    const m = METALS[Math.floor(r() * METALS.length)], gem = GEMS[Math.floor(r() * GEMS.length)];
    const mo = work.motif || 'lobo';
    let art = '';
    if (EAR.includes(mo)) {
      art = `<path d="M58 9C79 9 89 26 87 43C85 57 77 62 73 70C69 79 66 91 54 93C43 94 37 86 39 78C40 72 46 70 46 64C46 58 37 56 35 47C32 32 39 11 58 9Z" fill="${dark}" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
        <path d="M51 15C69 12 81 24 81 40" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M62 21C74 24 77 35 73 46C70 54 64 58 60 65" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M49 39C56 34 65 41 63 52C61 60 52 62 47 57C45 51 45 44 49 39Z" fill="${deep}" opacity=".75"/>
        <path d="M39 49C44 47 47 52 45 58" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;
      const J = {
        lobo: () => stud(52, 84, 3.6, m, gem) + (r() < 0.6 ? stud(45, 79, 2.4, m) : ''),
        helix: () => hoop(84, 31, 5.5, m) + hoop(86, 44, 4.5, m) + (r() < 0.5 ? stud(52, 84, 2.8, m) : ''),
        tragus: () => stud(43, 53, 3, m, gem) + stud(52, 84, 2.6, m),
        conch: () => hoop(59, 49, 8, m) + stud(52, 84, 2.6, m),
        rook: () => bar(57, 24, 64, 32, m) + stud(52, 84, 2.6, m, gem),
        daith: () => hoop(50, 43, 5.5, m) + stud(52, 84, 2.6, m),
        industrial: () => bar(50, 15, 83, 30, m) + stud(52, 84, 2.6, m)
      };
      art += J[mo]();
    } else if (mo === 'septum' || mo === 'nostril') {
      art = `<path d="M50 10C46 28 44 42 37 55C31 63 29 72 35 76C40 80 45 77 47 74C49 78 51 78 53 74C55 77 60 80 65 76C71 72 69 63 63 55C56 42 54 28 50 10Z" fill="${dark}" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
        <ellipse cx="42" cy="72" rx="4.5" ry="2.6" fill="${INK}" transform="rotate(-18 42 72)"/><ellipse cx="58" cy="72" rx="4.5" ry="2.6" fill="${INK}" transform="rotate(18 58 72)"/>
        <path d="M30 93C42 88 58 88 70 93" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`;
      art += mo === 'septum' ? `<path d="M43 78A7 7 0 0 0 57 78" fill="none" stroke="${INK}" stroke-width="4.2"/><path d="M43 78A7 7 0 0 0 57 78" fill="none" stroke="${m.f}" stroke-width="2.2"/>${stud(43, 78, 2.2, m)}${stud(57, 78, 2.2, m)}`
        : (r() < 0.5 ? stud(35, 67, 3, m, gem) : hoop(33, 70, 5, m));
    } else if (mo === 'labret') {
      art = `<path d="M18 46C30 34 43 38 50 43C57 38 70 34 82 46C68 53 32 53 18 46Z" fill="#d97a6c" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M20 48C32 67 68 67 80 48C66 55 34 55 20 48Z" fill="#e48d7f" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M38 56C44 58 52 58 58 56" fill="none" stroke="#fff" stroke-width="1.6" opacity=".6" stroke-linecap="round"/>`;
      art += stud(50, 74, 3.4, m, gem) + (r() < 0.4 ? hoop(76, 55, 5, m) : '');
    } else if (mo === 'ombelico') {
      art = `<path d="M16 14C28 40 28 68 18 94M84 14C72 40 72 68 82 94" fill="none" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>
        <path d="M43 46C43 37 57 37 57 46C57 55 43 55 43 46Z" fill="${deep}" stroke="${INK}" stroke-width="3"/>
        <line x1="50" y1="34" x2="50" y2="56" stroke="${INK}" stroke-width="4"/><line x1="50" y1="34" x2="50" y2="56" stroke="${m.f}" stroke-width="2"/>`;
      art += stud(50, 33, 2.8, m) + stud(50, 60, 4.6, m, gem) + `<path d="M50 65L46 72L50 78L54 72Z" fill="${gem}" stroke="${INK}" stroke-width="2"/>`;
    } else {
      art = `<path d="M10 30C30 38 48 40 60 36M40 92C46 76 60 66 90 62" fill="none" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>`;
      [[38, 52], [52, 60], [66, 50]].forEach(([x, y], i) => { art += `<circle cx="${x}" cy="${y}" r="7" fill="${deep}" opacity=".35"/>` + stud(x, y, 4.2, m, GEMS[(Math.floor(r() * 6) + i) % 6]); });
    }
    const svg = `<svg class="tat-svg pc-svg" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${skin}"/>${art}</svg>`;
    cache.set(key, svg);
    return svg;
  };

  /* ---------- dati di prova: un piercer in alcuni studi della demo ---------- */
  const NOMI = ['Nadia Ferro', 'Ivan Costa', 'Lara Pagano', 'Teo Rinaldi', 'Mia Barone', 'Kevin Sorrentino', 'Alba Greco', 'Ruben Moro', 'Sole Vitale', 'Dafne Rota', 'Igor Melis', 'Vera Costantini', 'Ugo Ferrante', 'Zara Ricci', 'Nico Leone', 'Elsa Fabbri'];
  const BIO = ['Solo titanio implant grade e aghi monouso.', 'Specialista dell\'orecchio curato: costellazioni di helix e conch.', 'Mano leggera e tanta pazienza con chi ha paura.',
    'Gioielli in oro 14k e titanio anodizzato su ordinazione.', 'Controlli gratuiti per tutta la guarigione.', 'Ha imparato a Londra, lavora tra Italia e Spagna.'];
  PC.seed = (d) => {
    if (d.piercerSeeded) return;
    d.piercerSeeded = true;
    const r = IM.rng('piercer-seed-3'), today = Date.now(), day = 864e5;
    const pick = (arr) => arr[Math.floor(r() * arr.length)];
    const studios = d.studios.filter((s) => s.id === 's01' || (!s.isNew && r() < 0.38));
    let n = 0;
    studios.forEach((s) => {
      if (d.artists.some((a) => a.studioId === s.id && a.kind === 'piercer')) return;
      const name = s.id === 's01' ? 'Nadia Ferro' : NOMI[1 + (n++ % (NOMI.length - 1))];
      const tags = []; while (tags.length < 3) { const t = pick(PC.TAGS.slice(0, 12)); if (!tags.includes(t)) tags.push(t); }
      const a = { id: s.id + '-pc0', name, alias: '', studioId: s.id, guest: false, kind: 'piercer', tags, years: 2 + Math.floor(r() * 14), seed: 1 + Math.floor(r() * 999998), bio: '', status: 'approved' };
      a.bio = `Piercer da ${a.years} anni. ${pick(BIO)}`;
      if (s.id === 's01') a.userId = 'u-pierc';
      d.artists.push(a);
      const nw = 3 + Math.floor(r() * 3);
      for (let i = 0; i < nw; i++) {
        const tag = pick(tags);
        d.works.push({ id: a.id + '-w' + i, artistId: a.id, studioId: s.id, tag, style: 'piercing', motif: PC.motifFor(tag, r), seed: 1 + Math.floor(r() * 99998), likes: 8 + Math.floor(r() * 400), t: today - (1 + Math.floor(r() * 120)) * day });
      }
    });
    d.users['u-pierc'] = { id: 'u-pierc', role: 'piercer', name: 'Nadia Ferro', artistId: 's01-pc0', seed: 4242 };
    const s16 = d.studios.find((s) => s.id === 's16');
    if (s16 && !d.requests.some((x) => x.kind === 'piercer')) {
      d.requests.push({ id: 'r-pc1', kind: 'piercer', status: 'pending', t: today - 6 * 3600000, note: '',
        payload: { ownerUserId: null, name: 'Irene Bassi', email: 'irene@piercing.example', studioId: 's16', studioName: s16.name, city: s16.city, tags: ['#helix', '#septum', '#titanio'], years: 5, bio: 'Lavoro da Torre Storta il giovedì e il sabato. Solo titanio, aghi monouso, controllo gratuito dopo un mese.' } });
    }
  };

  /* ---------- filtro «Piercing» sulla mappa ---------- */
  IM.A.pcFilter = () => {
    S.ui.filters.piercing = !S.ui.filters.piercing; IM.sfx('pop'); IM.applyFilters();
    if (IM.top().v !== 'explore') IM.root('explore'); else IM.renderPanel();
    if (S.ui.filters.piercing) IM.toast(`💎 <b>${IM.visibleStudios().filter((s) => PC.has(s.id)).length}</b> studi con piercer sulla mappa.`, 'sparkle');
  };

  /* ---------- area del piercer ---------- */
  const kit = () => IM.dashKit;
  PC.dash = () => {
    const a = PC.me(), H = h();
    if (!a) return { title: 'Piercer', icon: 'gem', html: H.empty('Il tuo profilo da piercer non è più collegato a uno studio. Scrivi al Capitano con un ticket.', 'gem') + IM.dashSettings() };
    const s = IM.studio(a.studioId), tab = S.ui.mtab || 'home';
    const works = IM.worksOfArtist(a.id), notifs = D().notifs.filter((n) => n.userId === IM.userId());
    const tks = D().tickets.filter((t) => t.userId === IM.userId());
    const coins = IM.pro.coinsOfArtist(a.id), pend = IM.cal.badge();
    let html = `<div class="dash-head">${H.av(a.seed, 'lg')}<div><h2 class="pirate">${IM.esc(a.name)}</h2><p class="muted">${PC.pill()} ${s ? 'da ' + IM.esc(s.name) + ' · ' + IM.esc(s.city) : ''}</p></div></div>`;
    html += kit().tabs([['home', 'Panoramica'], ['agenda', 'Agenda', pend], ['pub', 'Pubblica'], ['prof', 'Profilo'], ['tk', 'Ticket']], tab);
    if (tab === 'home') {
      html += `<div class="kpis"><div class="${pend ? 'hot' : ''}"><b>${pend}</b><small>da confermare</small></div><div><b>${works.length}</b><small>foto pubblicate</small></div><div class="${coins ? 'gold' : ''}"><b>${IM.fmtNum(coins)}</b><small>dobloni ricevuti</small></div><div><b>${a.tags.length}</b><small>specialità</small></div></div>`;
      if (s) html += `<button class="card row-card" data-a="studio" data-id="${s.id}"><span class="post-av">${IM.art.cover(s)}</span><span><b>${IM.esc(s.name)}</b><small>Il tuo studio · ${IM.esc(s.address)}, ${IM.esc(s.city)}</small></span>${IM.ico('chevron')}</button>`;
      html += `<div class="row-btns"><button class="btn primary" data-a="artist" data-id="${a.id}">${IM.ico('eye')} Il mio profilo pubblico</button><button class="btn" data-a="nav" data-v="agenda">${IM.ico('calendar')} Agenda</button><button class="btn" data-a="shops">${IM.ico('box')} Fornitori</button></div>`;
      if (IM.isola) html += IM.isola.btn();
      html += `<div class="note">${IM.ico('info')} <span>I clienti ti trovano nella scheda dello studio, con il filtro <b>💎 Piercing</b> sulla mappa, e prenotano con te scegliendo <i>Piercing</i>, <i>Cambio gioiello</i> o <i>Controllo</i>. Le prenotazioni con te le confermi tu (o il titolare dello studio).</span></div>`;
      html += H.sec('Dobloni dai clienti', `<small class="muted">${IM.fmtNum(coins)} in tutto</small>`) + IM.pro.giftList((g) => g.artistId === a.id, 5);
      html += H.sec('Notifiche') + (notifs.length ? notifs.slice(0, 12).map((n) => `<div class="notif ${n.read ? '' : 'unread'}">${IM.ico('bell')}<span>${IM.esc(n.text)}<small>${IM.timeAgo(n.t)}</small></span></div>`).join('') : H.empty('Nessuna notifica.', 'bell'));
      notifs.forEach((n) => { n.read = true; }); IM.save(); setTimeout(IM.renderNav, 0);
      html += IM.dashSettings();
    }
    if (tab === 'agenda') html += IM.cal.pro({ sid: a.studioId, aid: a.id });
    if (tab === 'pub') {
      html += `<form data-form="pcWork" class="form card pad"><b>${IM.ico('camera')} Pubblica la foto di un piercing</b>
        <label class="drop"><input type="file" name="img" accept="image/*" data-ch="previewImg"><span id="img-prev">${IM.ico('upload', 'big')}<small>Scegli una foto del piercing</small></span></label>
        <label class="fld"><span>Che piercing è?</span><select name="tag">${PC.TAGS.map((t) => `<option ${a.tags[0] === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <div class="row-btns"><button class="btn primary" type="submit">${IM.ico('upload')} Pubblica</button>${IM.cloud && IM.cloud.on ? '' : `<button class="btn" type="button" data-a="pcDemoWork">${IM.ico('sparkle')} Genera un piercing di prova</button>`}</div></form>`;
      html += H.sec('Le mie foto', `<small class="muted">${works.length}</small>`) + (works.length ? `<div class="gallery">${works.map(H.workTile).join('')}</div>` : H.empty('Nessuna foto ancora.', 'camera'));
    }
    if (tab === 'prof') html += profileForm(a);
    if (tab === 'tk') html += `<button class="btn primary block" data-a="newTicket">${IM.ico('bug')} Apri un nuovo ticket</button>` + (tks.length ? tks.map((t) => kit().ticketCard(t, false)).join('') : H.empty('Nessun ticket.', 'bug'));
    return { title: 'La mia postazione', icon: 'gem', html, wide: true };
  };
  function profileForm(a) {
    return `<form data-form="pcProfile" class="form"><input type="hidden" name="id" value="${a.id}">
        <div class="two"><label class="fld"><span>Nome *</span><input name="name" required maxlength="40" value="${IM.esc(a.name)}"></label><label class="fld"><span>Soprannome</span><input name="alias" maxlength="20" value="${IM.esc(a.alias || '')}"></label></div>
        <label class="fld"><span>Anni di esperienza</span><input name="years" type="number" min="0" max="60" value="${a.years || 1}"></label>
        <div class="fld"><span>Le tue specialità</span><div class="pc-tags">${PC.TAGS.map((t) => `<label><input type="checkbox" name="tag" value="${t}" ${a.tags.includes(t) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></div>
        <label class="fld"><span>Presentati</span><textarea name="bio" rows="3" maxlength="400">${IM.esc(a.bio || '')}</textarea></label>
        <button class="btn primary big" type="submit">${IM.ico('check')} Salva il profilo</button></form>`;
  }
  // il titolare dello studio sistema il profilo dei suoi piercer dalla Bottega
  IM.A.pcEditBy = (el) => {
    const a = IM.artist(el.dataset.id), s = IM.myStudio();
    if (!a || !(IM.role() === 'admin' || (s && a.studioId === s.id))) return;
    IM.sfx('pop'); IM.modal(`<h3>💎 ${IM.esc(a.name)}</h3>${a.userId ? '<p class="muted small">Ha il suo account: può modificare il profilo anche da solo.</p>' : ''}${profileForm(a)}`, { cls: 'narrow' });
  };
  const addWork = (a, tag, img) => {
    const w = { id: IM.uid('w'), artistId: a.id, studioId: a.studioId || null, tag, style: 'piercing', motif: PC.motifFor(tag), seed: Math.floor(Math.random() * 99998) + 1, likes: 0, t: now(), img: img || null };
    D().works.unshift(w); IM.save(); return w;
  };
  IM.F.pcWork = async (f) => {
    const a = PC.me(); if (!a) return;
    const file = f.img.files[0];
    if (!file) { IM.toast('Scegli una foto, oppure genera un piercing di prova.', 'info'); return; }
    let img = null; try { img = await IM.readImage(file, 720); } catch (e) { img = null; }
    if (!img) { IM.toast('Non riesco a leggere questa immagine.', 'info'); return; }
    addWork(a, f.tag.value, img);
    IM.sfx('pop'); IM.toast('Foto pubblicata: la vedono nel tuo profilo e nello studio!', 'camera'); IM.refresh();
  };
  IM.A.pcDemoWork = (el) => {
    const a = PC.me(); if (!a) return;
    addWork(a, el.closest('form').elements.tag.value, null);
    IM.sfx('pop'); IM.toast('Piercing di prova pubblicato!', 'sparkle'); IM.refresh();
  };
  IM.F.pcProfile = (f, ev, form) => {
    const a = IM.artist(f.id.value);
    if (!a || !(PC.me() === a || (IM.myStudio() && a.studioId === IM.myStudio().id) || IM.role() === 'admin')) return;
    const tags = Array.from(form.querySelectorAll('input[name=tag]:checked')).map((x) => x.value).slice(0, 8);
    a.name = f.name.value.trim().slice(0, 40) || a.name; a.alias = f.alias.value.trim().slice(0, 20);
    a.years = Math.max(0, Math.min(60, Math.floor(+f.years.value || 0))); a.bio = f.bio.value.trim().slice(0, 400);
    if (tags.length) a.tags = tags;
    IM.save(); IM.closeModal(); IM.sfx('pop'); IM.toast('Profilo salvato!', 'check'); IM.refresh();
  };

  // Bottega: scegliendo «Piercer» il campo degli stili propone specialità di piercing
  IM.IN.artKind = (el) => {
    const f = el.closest('form'), inp = f && f.elements.tags, lab = f && f.querySelector('.art-tags-l'); if (!inp) return;
    const pc = el.value === 'piercer';
    inp.value = pc ? '#lobo #helix' : (inp.dataset.tattoo || '');
    inp.placeholder = pc ? '#lobo #helix #septum' : '#fineline #botanico';
    if (lab) lab.textContent = pc ? 'Specialità (es. ' + PC.TAGS.slice(0, 5).join(' ') + ')' : 'Stili (separati da spazio)';
  };

  /* ---------- richiesta: «lavoro in questo studio» ---------- */
  IM.A.pcApply = () => {
    if (IM.cloud && IM.cloud.on && IM.role() === 'visitor') { IM.openAuth('Per entrare come piercer crea prima il tuo account da piercer (gratis, 20 secondi).', { kind: 'piercer' }); return; }
    const me = IM.me() || {}, list = IM.visibleStudios().slice().sort((x, y) => x.city.localeCompare(y.city) || x.name.localeCompare(y.name));
    if (!list.length) { IM.toast('Sulla mappa non c\'è ancora nessuno studio: quando il tuo studio sarà approvato potrai unirti.', 'info'); return; }
    IM.sfx('pop');
    IM.modal(`<div class="modal-hero emoji bounce">💎</div><h3 class="pirate center">Lavori in uno studio?</h3>
      <p class="muted center">Scegli lo studio e racconta cosa fai: il Capitano verifica e ti collega. Da lì hai la tua agenda, le tue foto e il tuo profilo nella scheda dello studio.</p>
      <form data-form="pcReq" class="form">
        <div class="two"><label class="fld"><span>Nome e cognome *</span><input name="name" required maxlength="40" value="${IM.esc(me.name || '')}"></label><label class="fld"><span>Email *</span><input name="email" type="email" required value="${IM.esc(me.email || '')}"></label></div>
        <label class="fld"><span>Studio in cui lavori *</span><select name="sid" required><option value="">— scegli lo studio —</option>${list.map((s) => `<option value="${s.id}">${IM.esc(s.city)} · ${IM.esc(s.name)}</option>`).join('')}</select></label>
        <label class="fld"><span>Anni di esperienza</span><input name="years" type="number" min="0" max="60" value="3"></label>
        <div class="fld"><span>Le tue specialità</span><div class="pc-tags">${PC.TAGS.map((t, i) => `<label><input type="checkbox" name="tag" value="${t}" ${i < 2 ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></div>
        <label class="fld"><span>Presentati in due righe</span><textarea name="bio" rows="2" maxlength="300" placeholder="Es. Solo titanio, aghi monouso, controllo gratuito dopo un mese."></textarea></label>
        <p class="form-err" id="pc-err" role="alert"></p>
        <button class="btn primary big" type="submit">${IM.ico('send')} Invia la richiesta</button></form>`, { cls: 'narrow' });
  };
  IM.F.pcReq = (f, ev, form) => {
    const s = IM.studio(f.sid.value);
    if (!s) { const e = IM.$('#pc-err'); if (e) e.textContent = 'Scegli lo studio in cui lavori.'; return; }
    const tags = Array.from(form.querySelectorAll('input[name=tag]:checked')).map((x) => x.value).slice(0, 8);
    D().requests.unshift({ id: IM.uid('r'), uid: IM.userId(), kind: 'piercer', status: 'pending', t: now(), note: '',
      payload: { ownerUserId: IM.userId(), name: f.name.value.trim().slice(0, 40), email: f.email.value.trim().slice(0, 80), studioId: s.id, studioName: s.name, city: s.city,
        tags: tags.length ? tags : ['#lobo'], years: Math.max(0, Math.min(60, Math.floor(+f.years.value || 0))), bio: f.bio.value.trim().slice(0, 300) || 'Piercer.' } });
    IM.save(); IM.renderNav(); IM.sfx('level');
    const online = IM.cloud && IM.cloud.on;
    IM.modal(`<div class="modal-hero emoji bounce">💎</div><h3 class="pirate center">Richiesta inviata!</h3><p class="center">Il Capitano verifica che lavori da <b>${IM.esc(s.name)}</b> e ti collega: riceverai un avviso.</p>
      ${online ? `<button class="btn primary big block" data-a="closeModal">${IM.ico('check')} Ok</button>` : `<button class="btn primary big block" data-a="asAdmin">${IM.ico('crown')} Approvala ora (ruolo Admin)</button><button class="btn block" data-a="closeModal">Più tardi</button>`}`, { cls: 'narrow' });
    if (online) IM.refresh();
  };

  /* ---------- Plancia: dettaglio e approvazione della richiesta ---------- */
  PC.reqBody = (r) => {
    const p = r.payload, s = IM.studio(p.studioId), H = h();
    return `${s ? `<button class="card row-card" data-a="studio" data-id="${s.id}"><span class="post-av">${IM.art.cover(s)}</span><span><b>${IM.esc(s.name)}</b><small>${IM.esc(s.address)}, ${IM.esc(s.city)}${s.ownerId ? '' : ' · senza titolare'}</small></span>${IM.ico('chevron')}</button>` : `<div class="note red">${IM.ico('info')} <span>Lo studio scelto non è più sulla mappa.</span></div>`}
      <div class="kv"><span>Email</span><b>${IM.esc(p.email || '—')}</b></div><div class="kv"><span>Esperienza</span><b>${p.years || 0} anni</b></div>
      <div class="tags">${(p.tags || []).map((t) => H.pill(IM.esc(t), 'orange')).join('')}</div><p>${IM.esc(p.bio || '')}</p>
      <div class="note">${IM.ico('info')} <span>Prima di approvare, se puoi, chiedi conferma allo studio. Approvando, il piercer compare nella scheda di <b>${IM.esc(p.studioName || (s && s.name) || 'questo studio')}</b> e il suo account viene collegato.</span></div>`;
  };
  PC.approve = (r) => {
    const p = r.payload, who = p.ownerUserId || r.uid || null, s = IM.studio(p.studioId);
    if (!s) { IM.toast('Lo studio di questa richiesta non è più sulla mappa.', 'info'); return; }
    r.status = 'approved'; r.decidedAt = now();
    const id = IM.uid('pc');
    const a = { id, name: p.name, alias: '', studioId: s.id, guest: false, kind: 'piercer', tags: (p.tags || ['#lobo']).slice(0, 8), years: p.years || 1, seed: IM.hash(p.name + id), bio: p.bio || 'Piercer.', status: 'approved', userId: who };
    D().artists.push(a);
    // piercing disegnati di esempio solo nella demo: online il profilo parte vuoto
    if (!(IM.cloud && IM.cloud.on)) for (let i = 0; i < 3; i++) addWork(a, a.tags[i % a.tags.length], null);
    D().log.push({ id: IM.uid('l'), t: now(), text: `Verificato il piercer «${a.name}» da ${s.name}`, by: IM.byWho() });
    if (who) IM.notify(who, `💎 Sei verificato come piercer da «${s.name}»: apri la tua postazione!`);
    if (s.ownerId && s.ownerId !== who) IM.notify(s.ownerId, `💎 ${a.name} è entrato nella tua ciurma come piercer.`);
    IM.closeModal(); IM.save(); IM.refresh(); IM.renderNav();
    if (IM.cloud && IM.cloud.on && who) IM.cloud.applyCrew(who, 'piercer', null, id, true).catch((e) => IM.toast('Piercer verificato, ma non collegato al suo account: ' + IM.esc(e.message || e), 'info'));
    IM.sfx('level'); IM.confetti({}); IM.toast(`<b>${IM.esc(a.name)}</b> ora è nella scheda di <b>${IM.esc(s.name)}</b> 💎`, 'sparkle', 'gold');
  };
  // la Plancia sa già mostrare e approvare studi e guest: aggiungo il caso «piercer»
  const baseDetail = IM.A.reqDetail, baseApprove = IM.A.reqApprove;
  IM.A.reqDetail = (el) => {
    const r = D().requests.find((x) => x.id === el.dataset.id);
    if (!r || r.kind !== 'piercer') return baseDetail(el);
    const [l, k] = kit().RQ_STATUS[r.status] || ['?', 'grey'], open = r.status === 'pending' || r.status === 'changes';
    IM.modal(`<div class="rd-head"><span class="rq-ico piercer">💎</span><div><small class="muted">Richiesta di un piercer · ${IM.timeAgo(r.t)}</small><h3>${IM.esc(r.payload.name)}</h3></div>${h().pill(l, k)}</div>
      ${r.note ? `<div class="note blue">${IM.ico('info')} <span>Nota: ${IM.esc(r.note)}</span></div>` : ''}${PC.reqBody(r)}
      ${open ? `<div id="rd-acts" class="row-btns sticky"><button class="btn green big" data-a="reqApprove" data-id="${r.id}">${IM.ico('check')} Approva</button><button class="btn" data-a="reqReason" data-id="${r.id}" data-k="changes">${IM.ico('edit')} Chiedi modifiche</button><button class="btn ghost danger" data-a="reqReason" data-id="${r.id}" data-k="rejected">${IM.ico('x')} Rifiuta</button></div>` : ''}`, { cls: 'narrow' });
  };
  IM.A.reqApprove = (el) => {
    const r = D().requests.find((x) => x.id === el.dataset.id);
    if (r && r.kind === 'piercer') return PC.approve(r);
    return baseApprove(el);
  };
})(window.IM);
