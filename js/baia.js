/* InkyRoad — la Baia dei Pirati: un'isola in mezzo al mare, per chi ha un account.
   Per ora ci sono sei botteghe, tutte chiuse, con il cartellino «Apre a breve». Quando una apre:
   si mette open: 'nomeAzione' nella sua riga di SHOPS e il tocco porta lì (IM.A.nomeAzione).
   Sulla mappa l'isola la disegna M.setBay (map.js). */
'use strict';
(function (IM) {
  const BA = IM.baia = {};
  const O = '#2b1a10';
  // la vede chiunque sia dentro con un account, non chi guarda da fuori
  BA.canSee = () => IM.role() !== 'visitor';

  /* ---------- le insegne: un simbolo a testa, disegnato attorno allo 0,0 ---------- */
  const SIGN = {
    ancora: `<path d="M0 -8 V9 M-5 -3 H5 M-9 3 C-8 9 -4 10 0 10 C4 10 8 9 9 3" fill="none" stroke="${O}" stroke-width="3" stroke-linecap="round"/><circle cy="-9" r="2.6" fill="none" stroke="${O}" stroke-width="2.4"/>`,
    teschio: `<path d="M-8 -2 C-8 -12 8 -12 8 -2 C8 2 6 4 4 5 V9 H-4 V5 C-6 4 -8 2 -8 -2Z" fill="#fff" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/><circle cx="-3.2" cy="-1.5" r="2.2" fill="${O}"/><circle cx="3.2" cy="-1.5" r="2.2" fill="${O}"/><path d="M-1.4 5.5 V9 M1.4 5.5 V9" stroke="${O}" stroke-width="1.4"/>`,
    uncino: `<path d="M0 -3 V-1 C0 3 6 2 6 6 C6 11 -4 11 -5 5" fill="none" stroke="${O}" stroke-width="3.2" stroke-linecap="round"/><path d="M-6 -11 H6 L4 -3 H-4Z" fill="#9aa7ad" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>`,
    bussola: `<circle r="10" fill="#fff" stroke="${O}" stroke-width="2.2"/><path d="M4 -7 L2 2 L-2 -2Z" fill="#d23b2b" stroke="${O}" stroke-width="1.4" stroke-linejoin="round"/><path d="M-4 7 L2 2 L-2 -2Z" fill="#fff7e0" stroke="${O}" stroke-width="1.4" stroke-linejoin="round"/>`,
    barile: `<path d="M-6 -9 H6 C9 -4 9 4 6 9 H-6 C-9 4 -9 -4 -6 -9Z" fill="#b8742f" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/><path d="M-8 -4 H8 M-8 4 H8" stroke="${O}" stroke-width="2"/>`,
    palla: `<path d="M0 -10 V-13 M-7 -7 L-10 -9 M-10 0 H-13 M-7 7 L-10 9 M0 10 V12 M7 7 L9 9 M7 -7 L9 -9" stroke="${O}" stroke-width="2" stroke-linecap="round"/><path d="M9 0 L15 -5 V5Z" fill="#e8a13a" stroke="${O}" stroke-width="2" stroke-linejoin="round"/><circle r="9.5" fill="#ffd34d" stroke="${O}" stroke-width="2.2"/><circle cx="-4" cy="-2.5" r="2.4" fill="#fff" stroke="${O}" stroke-width="1.2"/><circle cx="-4.4" cy="-2.5" r="1" fill="${O}"/><path d="M-6.5 3 Q-4 5 -1.5 3" fill="none" stroke="${O}" stroke-width="1.6" stroke-linecap="round"/>`
  };
  const SHOPS = BA.SHOPS = [
    { id: 'ancora', n: 'Bottega dell\'Ancora', wall: '#d9a05b', dark: '#a86c33', roof: 'hull', rc: '#7a4a24', prop: 'casse' },
    { id: 'teschio', n: 'Bottega del Teschio', wall: '#9fb7a8', dark: '#6d8a7a', roof: 'gable', rc: '#b8452f', prop: 'corda' },
    { id: 'uncino', n: 'Bottega dell\'Uncino', wall: '#e0b98a', dark: '#b3854f', roof: 'thatch', rc: '#e7c25d', prop: 'gatto' },
    { id: 'bussola', n: 'Bottega della Bussola', wall: '#8fb4c6', dark: '#5f8799', roof: 'sail', rc: '#c94a36', prop: 'barile' },
    { id: 'barile', n: 'Bottega del Barile', wall: '#c98a5a', dark: '#965b30', roof: 'gable', rc: '#4f7f78', prop: 'barile' },
    { id: 'palla', n: 'Bottega del Pesce Palla', wall: '#e3c07c', dark: '#b58f45', roof: 'hull', rc: '#8f5a2b', prop: 'rete' }
  ];

  /* ---------- una bottega: palafitta, porta sbarrata, imposte chiuse, lanterna spenta e cartellino ---------- */
  const ROOF = {
    gable: (c) => `<path d="M14 70 L90 16 L166 70 L158 80 L90 34 L22 80Z" fill="${c}" stroke="${O}" stroke-width="4" stroke-linejoin="round"/><path d="M36 68 L90 30 L144 68Z" fill="#6b4423" stroke="${O}" stroke-width="3.5" stroke-linejoin="round"/><path d="M34 60 l8 10 M52 47 l8 10 M128 47 l-8 10 M146 60 l-8 10" stroke="${O}" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>`,
    hull: (c) => `<path d="M12 74 C16 34 54 14 90 14 C126 14 164 34 168 74Z" fill="${c}" stroke="${O}" stroke-width="4" stroke-linejoin="round"/><path d="M22 58 C44 48 136 48 158 58 M36 40 C60 31 120 31 144 40" fill="none" stroke="${O}" stroke-width="2.4" opacity=".55"/><path d="M84 15 C84 6 96 6 96 15Z" fill="#6b4423" stroke="${O}" stroke-width="3"/>`,
    thatch: (c) => `<path d="M10 74 C28 58 52 22 90 14 C128 22 152 58 170 74 L158 78 L150 70 L140 80 L130 71 L119 80 L108 71 L96 80 L84 71 L72 80 L61 71 L50 80 L40 70 L30 79 L22 72Z" fill="${c}" stroke="${O}" stroke-width="4" stroke-linejoin="round"/><path d="M58 40 l-8 12 M76 28 l-5 12 M104 28 l5 12 M122 40 l8 12 M46 58 l-6 8 M134 58 l6 8" stroke="${O}" stroke-width="2.4" stroke-linecap="round" opacity=".5"/>`,
    sail: (c) => `<path d="M12 72 C34 60 40 30 58 20 H122 C140 30 146 60 168 72 Q155 84 142 73 Q129 84 116 73 Q103 84 90 73 Q77 84 64 73 Q51 84 38 73 Q25 84 12 72Z" fill="#fff4dc" stroke="${O}" stroke-width="4" stroke-linejoin="round"/><path d="M58 20 H76 C72 40 68 60 64 73 Q51 84 38 73 C50 56 52 34 58 20Z M104 20 H122 C128 34 130 56 142 73 Q129 84 116 73 C112 60 108 40 104 20Z" fill="${c}" stroke="${O}" stroke-width="2.6" stroke-linejoin="round"/>`
  };
  const PROP = {
    casse: `<path d="M128 150 h30 v-22 h-30z M134 128 h20 v-17 h-20z" fill="#c98d4e" stroke="${O}" stroke-width="3" stroke-linejoin="round"/><path d="M128 139 h30 M134 119.5 h20" stroke="${O}" stroke-width="2"/>`,
    barile: `<path d="M134 118 H156 C161 128 161 141 156 150 H134 C129 141 129 128 134 118Z" fill="#b8742f" stroke="${O}" stroke-width="3" stroke-linejoin="round"/><path d="M131 128 H159 M131 141 H159" stroke="${O}" stroke-width="2.6"/>`,
    corda: `<ellipse cx="146" cy="145" rx="15" ry="6" fill="#e3c68b" stroke="${O}" stroke-width="3"/><ellipse cx="146" cy="138" rx="13" ry="5.5" fill="#efd9a7" stroke="${O}" stroke-width="3"/><ellipse cx="146" cy="137" rx="5" ry="2" fill="${O}"/>`,
    gatto: `<path d="M130 150 C128 138 138 133 147 135 C158 136 163 143 160 150Z" fill="#2f2a33" stroke="${O}" stroke-width="2.5"/><path d="M129 149 C124 147 124 139 129 137 L129 132 L133 136 L138 135 L141 131 L142 138 C144 144 139 150 133 150Z" fill="#2f2a33" stroke="${O}" stroke-width="2.5" stroke-linejoin="round"/><path d="M131 143 q1.5 1.5 3 0 M136 143 q1.5 1.5 3 0" fill="none" stroke="#ffe14d" stroke-width="1.4" stroke-linecap="round"/>`,
    rete: `<path d="M130 104 V150 M158 104 V150" stroke="${O}" stroke-width="3.5" stroke-linecap="round"/><path d="M130 106 Q144 118 158 106 L156 136 Q144 146 132 136Z" fill="#fff4dc" fill-opacity=".45" stroke="${O}" stroke-width="2.4"/><path d="M137 111 L136 139 M144 113 V142 M151 111 L152 139 M131 118 Q144 128 157 118 M131 128 Q144 137 157 128" fill="none" stroke="${O}" stroke-width="1.5"/>`
  };
  const wave = (y, c, w) => `<path d="M0 ${y} q11.250 -7 22.5 0 t22.5 0 t22.5 0 t22.5 0 t22.5 0 t22.5 0 t22.5 0 t22.5 0" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  const shackSVG = (s, i) => {
    let g = `<svg viewBox="0 0 180 200" aria-hidden="true">`;
    // pali nell'acqua
    g += [16, 62, 118, 164].map((x) => `<path d="M${x} 158 V190" stroke="${O}" stroke-width="11" stroke-linecap="round"/><path d="M${x} 158 V189" stroke="#7a4a24" stroke-width="5.5" stroke-linecap="round"/>`).join('') + wave(187, '#e9fbf8', 3);
    // parete di assi
    g += `<rect x="28" y="62" width="124" height="90" fill="${s.wall}" stroke="${O}" stroke-width="4"/><path d="M46 64 V150 M64 64 V88 M64 124 V150 M130 64 V150" stroke="${s.dark}" stroke-width="2.6"/><path d="M34 100 h7 M136 90 h9 M52 136 h8" stroke="${s.dark}" stroke-width="3" stroke-linecap="round"/>`;
    // finestra con le imposte chiuse
    g += `<rect x="36" y="92" width="32" height="32" rx="2" fill="${s.dark}" stroke="${O}" stroke-width="3.2"/><path d="M52 92 V124 M40 99 h8 M40 106 h8 M40 113 h8 M56 99 h8 M56 106 h8 M56 113 h8" stroke="${O}" stroke-width="2.2" stroke-linecap="round"/>`;
    // porta sbarrata
    g += `<path d="M78 152 V104 C78 88 118 88 118 104 V152Z" fill="#6b4423" stroke="${O}" stroke-width="4" stroke-linejoin="round"/><path d="M91 94 V152 M105 94 V152" stroke="${O}" stroke-width="2" opacity=".6"/>`;
    g += `<path d="M72 146 L125 132" stroke="${O}" stroke-width="13" stroke-linecap="round"/><path d="M72 146 L125 132" stroke="#c98d4e" stroke-width="7" stroke-linecap="round"/><circle cx="75" cy="145.3" r="1.7" fill="${O}"/><circle cx="122" cy="132.8" r="1.7" fill="${O}"/>`;
    g += PROP[s.prop];
    g += ROOF[s.roof](s.rc);
    // insegna tonda sotto il colmo
    g += `<circle cx="90" cy="51" r="17.5" fill="#f6e7c1" stroke="${O}" stroke-width="3.5"/><g transform="translate(${s.id === 'palla' ? 88.5 : 90} 51)">${SIGN[s.id]}</g>`;
    // cartellino appeso davanti alla porta
    g += `<g class="ba-tag"><g transform="rotate(${[-4, 3, -2, 4, -3, 2][i % 6]} 98 84)"><path d="M98 83 L70 97 M98 83 L126 97" stroke="${O}" stroke-width="2.4"/><circle cx="98" cy="83" r="3.2" fill="#f2b632" stroke="${O}" stroke-width="2"/><rect x="53" y="96" width="90" height="25" rx="4" fill="#fff7e0" stroke="${O}" stroke-width="3.5"/><text x="98" y="114" text-anchor="middle" font-family="Pirata One, serif" font-size="16.5" fill="#b3261a">Apre a breve</text></g></g>`;
    // pontile: continua nella bottega accanto. Sul bordo c'è il nome
    g += `<path d="M-4 151 H184 V172 H-4Z" fill="#8f5a2b" stroke="${O}" stroke-width="4"/><path d="M-4 155 H184" stroke="#c98d4e" stroke-width="3"/><text x="90" y="168" text-anchor="middle" font-family="Pirata One, serif" font-size="13.5" fill="#ffe9b8">${IM.esc(s.n)}</text>`;
    return g + '</svg>';
  };

  /* ---------- la baia vista dal mare, all'alba: è presto, è ancora tutto chiuso ---------- */
  const heroSVG = () => `<svg class="ba-hero" viewBox="0 0 400 214" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="baSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f8fb0"/><stop offset=".55" stop-color="#f3b98a"/><stop offset="1" stop-color="#ffe3a3"/></linearGradient></defs>
    <rect width="400" height="150" fill="url(#baSky)"/>
    <circle cx="212" cy="138" r="34" fill="#fff2b0" stroke="${O}" stroke-width="3.5"/>
    <path d="M122 34 c0-9 16-11 20-4 c4-7 18-5 18 4 c8 0 9 9 0 9 H124 c-9 0-9-9-2-9z M282 58 c0-8 14-10 18-3 c4-6 16-4 16 3 c7 0 8 8 0 8 H284 c-8 0-8-8-2-8z" fill="#fff" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M176 66 q6-6 11 0 q5-6 11 0 M212 44 q5-5 9 0 q4-5 9 0" fill="none" stroke="${O}" stroke-width="2.6" stroke-linecap="round"/>
    <rect y="138" width="400" height="80" fill="#4fa3ab"/><path d="M0 138 H400" stroke="${O}" stroke-width="3.5"/>
    <path d="M192 149 h42 M184 160 h30 M206 171 h32" stroke="#fff2b0" stroke-width="4" stroke-linecap="round" opacity=".85"/>
    <path d="M-6 184 V92 C6 62 22 50 40 46 C62 40 88 46 98 68 C106 88 104 104 116 118 C128 132 142 142 146 160 C120 174 50 184 -6 184Z" fill="#a58a66" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M32 84 C38 74 56 76 56 90 C56 102 34 102 32 84Z M72 88 C76 76 92 78 92 92 C92 102 72 102 72 88Z" fill="${O}"/><path d="M62 100 l5 13 h-11z" fill="${O}"/>
    <path d="M34 124 C50 132 84 132 98 122 L96 138 C80 146 50 146 36 138Z" fill="#7d6444" stroke="${O}" stroke-width="3" stroke-linejoin="round"/><path d="M48 129 V142 M60 130 V144 M73 130 V144 M85 128 V141" stroke="${O}" stroke-width="2.6"/>
    <path d="M10 112 l10 8 M108 128 l8 10 M20 66 l8 -6" stroke="#7d6444" stroke-width="4" stroke-linecap="round"/>
    <path d="M58 46 V8" stroke="${O}" stroke-width="4" stroke-linecap="round"/><path d="M58 9 C72 3 80 15 98 8 V31 C82 38 72 26 58 32Z" fill="#1c1c22" stroke="${O}" stroke-width="3" stroke-linejoin="round"/><circle cx="78" cy="18" r="5" fill="#fff7e0"/><path d="M71 27 L85 24 M72 23 L85 28" stroke="#fff7e0" stroke-width="2.2" stroke-linecap="round"/><circle cx="76" cy="18" r="1.3" fill="#1c1c22"/><circle cx="80" cy="18" r="1.3" fill="#1c1c22"/>
    <path d="M406 184 V104 C388 84 360 84 344 104 C330 122 322 134 300 148 C286 156 280 160 276 168 C312 182 372 188 406 184Z" fill="#e8c983" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M356 116 C352 88 356 70 368 50" fill="none" stroke="${O}" stroke-width="10" stroke-linecap="round"/><path d="M356 116 C352 88 356 70 368 50" fill="none" stroke="#8b5a2b" stroke-width="5" stroke-linecap="round"/>
    <path d="M368 50 C350 38 334 44 328 58 C342 54 356 54 368 50Z M368 50 C378 32 396 34 404 46 C390 46 380 48 368 50Z M368 50 C356 60 352 74 356 84 C364 74 370 62 368 50Z M368 50 C384 54 392 66 390 80 C380 72 372 62 368 50Z M368 50 C360 34 346 28 338 32 C348 38 358 44 368 50Z" fill="#6fae4f" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M322 146 h28 v-16 h-28z" fill="#b8742f" stroke="${O}" stroke-width="3"/><path d="M322 130 c0-12 28-12 28 0z" fill="#c98d4e" stroke="${O}" stroke-width="3"/><rect x="333" y="127" width="6" height="8" fill="#f2b632" stroke="${O}" stroke-width="2"/>
    <g transform="translate(222 164) scale(.92)">${IM.art.ship()}</g>
    <path d="M0 196 q12-7 24 0 t24 0 t24 0 M150 200 q12-7 24 0 t24 0 M300 200 q12-7 24 0 t24 0 t24 0" fill="none" stroke="#e9fbf8" stroke-width="3" stroke-linecap="round" opacity=".9"/>
  </svg>`;

  // bandierina dei pirati del bottone in alto
  const flag = `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 22 V2.5" stroke="#f2b632" stroke-width="2.8" stroke-linecap="round"/><path d="M5 4 C10 1.5 14 6.5 21 4 V15 C14 17.5 10 12.5 5 15Z" fill="#fff7e0"/><circle cx="12.8" cy="8.3" r="3" fill="${O}"/><path d="M9.5 13.3 L16 11.5 M9.5 11.3 L16 13.5" stroke="${O}" stroke-width="1.5" stroke-linecap="round"/></svg>`;
  BA.chip = () => (BA.canSee() ? `<button class="chip ba-chip" data-a="baia">${flag} Baia dei Pirati</button>` : '');

  IM.V.baia = {
    render() {
      if (!BA.canSee()) return { title: 'Baia dei Pirati', icon: 'flag', html: IM.h.empty('Nella Baia dei Pirati sbarca chi ha un account. È gratis.', 'flag', `<button class="btn primary" data-a="joinNow">Iscriviti ora</button>`) };
      const open = SHOPS.filter((s) => s.open).length;
      return { title: 'Baia dei Pirati', icon: 'flag', html: `<div class="ba-scene">${heroSVG()}
        <p class="ba-lead">${open ? 'Bentornato alla baia! Tocca una bottega aperta per entrare.' : '<b>Terra! Sei nella Baia dei Pirati.</b> Le botteghe sono ancora chiuse: apriranno a breve.'}</p>
        <div class="ba-pier">${SHOPS.map((s, i) => `<button class="ba-shop" data-a="baShop" data-id="${s.id}" aria-label="${IM.esc(s.n)}: ${s.open ? 'aperta' : 'chiusa, apre a breve'}">${shackSVG(s, i)}</button>`).join('')}</div></div>` };
    }
  };
  IM.A.baia = () => {
    if (!BA.canSee()) { IM.A.joinNow(); return; }
    IM.closeModal(); IM.sfx('splash'); IM.go('baia'); if (IM.isMobile()) IM.setSheet('full');
  };
  const KNOCK = ['Toc toc… non risponde nessuno.', 'Porta sbarrata. Dentro si sente martellare.', 'C\'è solo il gatto, e dorme.', 'Il bottegaio è ancora in mare.'];
  let kn = 0;
  IM.A.baShop = (el) => {
    const s = SHOPS.find((x) => x.id === el.dataset.id); if (!s) return;
    if (s.open && IM.A[s.open]) { IM.A[s.open](el); return; }
    el.classList.remove('knock'); void el.offsetWidth; el.classList.add('knock');
    IM.sfx('stamp'); IM.toast(`<b>${IM.esc(s.n)}</b>: apre a breve. ${KNOCK[kn++ % KNOCK.length]}`, 'door');
  };
  // «Iscriviti ora»: registrazione, dove si sceglie cliente, tatuatore, piercer, negozio o convention
  IM.A.joinNow = () => IM.openAuth('', { mode: 'up', kind: 'client' });
})(window.IM);
