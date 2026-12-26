/* InkyRoad — illustrazioni cartoon generate in SVG (niente foto reali)
   Tatuaggi "flash", avatar, insegne degli studi, nave, creature marine, icone. */
'use strict';
(function (IM) {
  const A = IM.art = {};
  const O = '#2b1a10';
  const f1 = (n) => (Math.round(n * 10) / 10).toString();

  /* ---------- definizioni globali (pattern e sfumature condivise) ---------- */
  A.defs = () => `
  <svg class="im-defs" width="0" height="0" aria-hidden="true" focusable="false">
    <defs>
      <pattern id="imDots" width="3.2" height="3.2" patternUnits="userSpaceOnUse"><circle cx="1.6" cy="1.6" r=".85" fill="#151515"/></pattern>
      <pattern id="imDots2" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r=".9" fill="#151515"/></pattern>
      <radialGradient id="imGrey1" cx=".38" cy=".35" r=".75"><stop offset="0" stop-color="#bdbdbd"/><stop offset=".55" stop-color="#6b6b6b"/><stop offset="1" stop-color="#1f1f1f"/></radialGradient>
      <radialGradient id="imGrey2" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ececec"/><stop offset=".6" stop-color="#a5a5a5"/><stop offset="1" stop-color="#4a4a4a"/></radialGradient>
      <filter id="imBlur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>
      <linearGradient id="imSky0" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb26b"/><stop offset="1" stop-color="#ffe3a3"/></linearGradient>
      <linearGradient id="imSky1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d3a6b"/><stop offset="1" stop-color="#8a5c9e"/></linearGradient>
      <linearGradient id="imSky2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc6e8"/><stop offset="1" stop-color="#d9f1f7"/></linearGradient>
      <linearGradient id="imSky3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7e8a"/><stop offset="1" stop-color="#ffd0a0"/></linearGradient>
    </defs>
  </svg>`;

  /* ---------- icone ---------- */
  const ICONS = {
    map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
    ship: '<path d="M3 15h18l-2.5 4.5h-13z"/><path d="M12 3v12"/><path d="M12 4l6 8h-6"/><path d="M12 6l-5 6h5"/>',
    chest: '<rect x="3" y="10" width="18" height="10" rx="1.5"/><path d="M3 10c0-4 3-6 9-6s9 2 9 6"/><path d="M3 13h18"/><rect x="10" y="11.5" width="4" height="4" rx="1"/>',
    scroll: '<path d="M6 4h11a2 2 0 012 2v12a2 2 0 01-2 2H8"/><path d="M6 4a2 2 0 00-2 2v1h4V6a2 2 0 00-2-2z"/><path d="M8 6v12a2 2 0 11-4 0v-1"/><path d="M11 9h5M11 12h5M11 15h3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17" cy="9" r="2.8"/><path d="M16.5 14c3 0 5 2 5 5"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    heart: '<path d="M12 20s-7.5-4.6-9-9.5C1.9 6.8 4.4 4 7.4 4c2 0 3.6 1.2 4.6 2.8C13 5.2 14.6 4 16.6 4c3 0 5.5 2.8 4.4 6.5C19.5 15.4 12 20 12 20z"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0119 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M4.5 12.5l5 5L19.5 7"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    chevron: '<path d="M9 5l7 7-7 7"/>',
    down: '<path d="M5 9l7 7 7-7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    filter: '<path d="M4 5h16l-6 7.5V19l-4 1.5v-8z"/>',
    camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 20a2 2 0 004 0"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M5.2 18.8l2.1-2.1M16.7 7.3l2.1-2.1"/>',
    sound: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>',
    mute: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/>',
    locate: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    send: '<path d="M4 12l16-8-6 16-3-6.5z"/><path d="M11 13.5L20 4"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1L3.2 9.4l6.1-.8z"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    ticket: '<path d="M3 7h18v3a2 2 0 000 4v3H3v-3a2 2 0 000-4z"/><path d="M14 8v2M14 12v2"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    insta: '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><path d="M16.6 7.4h.01"/>',
    tiktok: '<path d="M13.5 4v11.2a3.6 3.6 0 1 1-3.6-3.6M13.5 4c.4 2.9 2.3 4.7 5.2 5"/>',
    fb: '<path d="M16.5 4h-1.7C12.7 4 12 5.4 12 7.2V20M8.5 11.5h7"/>',
    route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 000-6H9a3 3 0 010-6h6.5"/>',
    crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v4h16v-4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
    anchor: '<circle cx="12" cy="5" r="2"/><path d="M12 7v14M8 10h8M4 13c0 4.5 3.6 8 8 8s8-3.5 8-8"/>',
    hash: '<path d="M5 9h15M4 15h15M10 3l-2 18M16 3l-2 18"/>',
    replay: '<path d="M4 12a8 8 0 0114-5.3L20 9"/><path d="M20 4v5h-5"/><path d="M20 12a8 8 0 01-14 5.3L4 15"/><path d="M4 20v-5h5"/>',
    logout: '<path d="M10 4H5v16h5"/><path d="M14 8l4 4-4 4M18 12H9"/>',
    play: '<path d="M7 4l13 8-13 8z"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 01-10 0z"/><path d="M7 6H4a3 3 0 003 4M17 6h3a3 3 0 01-3 4M12 14v4M8 21h8M9 18h6"/>',
    bug: '<rect x="7" y="8" width="10" height="12" rx="5"/><path d="M12 8v12M7 12H3M21 12h-4M7 16H4M20 16h-3M9 5l1.5 3M15 5l-1.5 3"/>',
    door: '<path d="M5 21V4h11v17M3 21h18"/><circle cx="13" cy="12.5" r=".8"/>',
    flagX: '<path d="M5 21V4"/><path d="M5 4h13v9H5"/><path d="M9.5 6.5l4 4M13.5 6.5l-4 4"/>',
    sparkle: '<path d="M12 3c.8 4.2 2.8 6.2 7 7-4.2.8-6.2 2.8-7 7-.8-4.2-2.8-6.2-7-7 4.2-.8 6.2-2.8 7-7z"/>',
    radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-6"/><circle cx="16.5" cy="15" r="1.3" fill="currentColor" stroke="none"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    gem: '<path d="M6 4h12l4 6-10 11L2 10z"/><path d="M2 10h20M8 10l4 11 4-11M9 4l3 6 3-6"/>',
    flame: '<path d="M12 3c1 3.5 6 5.5 6 11a6 6 0 01-12 0c0-3 2-4.5 2.5-7 1.5 1.5 2 3 2 4.5C11.5 9 12.5 6 12 3z"/>',
    tent: '<path d="M3 20L12 6l9 14z"/><path d="M12 6V2.5l3.5 1.2L12 5"/><path d="M9.5 20l2.5-5 2.5 5"/>',
    box: '<path d="M3 8l9-4 9 4v9l-9 4-9-4z"/><path d="M3 8l9 4 9-4M12 12v9"/><path d="M7.5 6l9 4"/>',
    phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 005 5L15 12l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 012-2z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.8 3.8 5.8 3.8 9s-1.3 6.2-3.8 9c-2.5-2.8-3.8-5.8-3.8-9S9.5 5.8 12 3z"/>'
  };
  IM.ico = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.info}</svg>`;

  /* ---------- tatuaggi ---------- */
  const STY = {
    traditional: { o: '#161616', w: 3.4, f1: '#d23b2b', f2: '#2f8a4a', f3: '#f2c22f', f4: '#1f5fa8', colored: true },
    neotraditional: { o: '#1d1424', w: 3, f1: '#b8397a', f2: '#2a9d8f', f3: '#e9b44c', f4: '#7b3fa0', colored: true },
    japanese: { o: '#141414', w: 3, f1: '#e2502c', f2: '#1d4e89', f3: '#f0a42a', f4: '#2f6f9f', colored: true, waves: true },
    blackwork: { o: '#111', w: 3.2, f1: '#111', f2: '#111', f3: '#111', f4: '#111', solid: true },
    dotwork: { o: '#151515', w: 1.6, f1: 'url(#imDots)', f2: 'url(#imDots2)', f3: 'url(#imDots)', f4: 'url(#imDots2)', dots: true },
    fineline: { o: '#1e1e1e', w: 1.15, f1: 'none', f2: 'none', f3: 'none', f4: 'none' },
    watercolor: { o: '#262626', w: 1.3, f1: 'none', f2: 'none', f3: 'none', f4: 'none', splash: true },
    realistico: { o: '#262626', w: 1.4, f1: 'url(#imGrey1)', f2: 'url(#imGrey2)', f3: 'url(#imGrey2)', f4: 'url(#imGrey1)', grey: true },
    geometrico: { o: '#151515', w: 1.8, f1: '#151515', f2: 'none', f3: 'url(#imDots)', f4: 'none', geo: true },
    lettering: { o: '#151515', w: 2, f1: '#151515', f2: 'none', f3: 'none', f4: 'none' }
  };
  const SKINS = ['#f4d6bc', '#eccaa8', '#e3b892', '#d4a47c', '#c08b63'];
  const FLASH_PAPER = '#f5ecd6';

  const stw = (P, w) => `stroke="${P.o}" stroke-width="${f1(w == null ? P.w : w)}" stroke-linejoin="round" stroke-linecap="round"`;
  const sparkle = (x, y, s, fill) => `<path d="M${x} ${y - s}L${f1(x + s * 0.3)} ${f1(y - s * 0.3)}L${x + s} ${y}L${f1(x + s * 0.3)} ${f1(y + s * 0.3)}L${x} ${y + s}L${f1(x - s * 0.3)} ${f1(y + s * 0.3)}L${x - s} ${y}L${f1(x - s * 0.3)} ${f1(y - s * 0.3)}Z" fill="${fill}"/>`;
  const orSkin = (c, P) => (c === 'none' ? P.skin : c);

  const MOTIF = {
    heart(P, r) {
      const w = IM.pick(r, ['MAMMA', 'AMORE', 'LIBERTÀ', 'FORTUNA', 'CASA', 'VITA', 'CIURMA']);
      return `<path d="M50 80 C24 62 14 46 22 33 C29 22 43 22 50 34 C57 22 71 22 78 33 C86 46 76 62 50 80Z" fill="${P.f1}" ${stw(P)}/>` +
        (P.hl ? '<path d="M29 37 C31 31 36 29 41 31" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>' : '') +
        `<path d="M13 52 L32 48 L68 48 L87 52 L81 58 L87 64 L68 60 L32 60 L13 64 L19 58Z" fill="${P.paper}" ${stw(P, P.w * 0.8)}/>` +
        `<text x="50" y="57.6" text-anchor="middle" font-family="Pirata One, serif" font-size="9" fill="${P.o}">${w}</text>`;
    },
    rose(P) {
      return `<path d="M50 64 C40 74 26 76 16 68 C28 60 40 58 50 64Z" fill="${P.f2}" ${stw(P)}/>` +
        `<path d="M50 64 C60 74 74 76 84 68 C72 60 60 58 50 64Z" fill="${P.f2}" ${stw(P)}/>` +
        `<path d="M23 68 C33 66 42 64 50 64 M77 68 C67 66 58 64 50 64" fill="none" ${stw(P, P.w * 0.45)}/>` +
        `<circle cx="50" cy="44" r="22" fill="${P.f1}" ${stw(P)}/>` +
        `<path d="M50 30 C40 32 38 44 46 49 C53 52 60 46 57 40 C55 36 50 36 48 39" fill="none" ${stw(P, P.w * 0.8)}/>` +
        `<path d="M31 46 C33 57 43 63 50 63 C58 63 67 57 69 46" fill="none" ${stw(P, P.w * 0.8)}/>` +
        `<path d="M33 36 C38 27 45 24 52 24 M56 25 C62 27 67 31 69 38" fill="none" ${stw(P, P.w * 0.8)}/>` +
        (P.hl ? '<path d="M37 41 C38 35 41 32 45 31" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".75"/>' : '');
    },
    anchor(P) {
      return `<path d="M43 20 C28 26 30 44 40 50 C52 58 28 66 36 80" fill="none" stroke="${P.rope}" stroke-width="${f1(Math.max(2, P.w * 0.9))}" stroke-linecap="round"/>` +
        `<circle cx="50" cy="20" r="7" fill="none" ${stw(P, P.w + 1)}/>` +
        `<path d="M50 27 V80" fill="none" ${stw(P, P.w * 2.1)}/>` +
        `<path d="M36 36 H64" fill="none" ${stw(P, P.w * 1.9)}/>` +
        `<path d="M22 58 C24 74 38 82 50 82 C62 82 76 74 78 58" fill="none" ${stw(P, P.w * 2.1)}/>` +
        `<path d="M15 63 L22 50 L29 63Z" fill="${P.o}" ${stw(P, P.w * 0.6)}/><path d="M71 63 L78 50 L85 63Z" fill="${P.o}" ${stw(P, P.w * 0.6)}/>` +
        (P.hl ? `<path d="M50 30 V77" stroke="${P.f4}" stroke-width="${f1(P.w * 0.7)}" stroke-linecap="round"/>` : '');
    },
    swallow(P) {
      return `<path d="M40 45 C52 30 66 22 84 20 C72 30 62 40 54 48Z" fill="${P.f4}" ${stw(P)}/>` +
        `<path d="M46 52 C44 64 40 72 34 80 C50 72 58 64 58 54Z" fill="${P.f4}" ${stw(P)}/>` +
        `<path d="M22 46 C26 38 36 38 44 44 C52 48 60 52 66 56 L86 60 L72 62 L82 72 L64 64 C54 64 44 60 36 56 C28 54 22 52 22 46Z" fill="${P.f4}" ${stw(P)}/>` +
        `<path d="M28 50 C36 55 44 57 52 57 C44 61 33 59 28 50Z" fill="${P.f1}" ${stw(P, P.w * 0.6)}/>` +
        `<path d="M22 45 L14 47 L22 49Z" fill="${P.f3}" ${stw(P, P.w * 0.6)}/>` +
        `<circle cx="30" cy="45" r="1.8" fill="${P.solid ? P.skin : P.o}"/>`;
    },
    skull(P) {
      return `<path d="M50 18 C30 18 22 32 24 46 C25 54 30 58 32 62 L32 74 L68 74 L68 62 C70 58 75 54 76 46 C78 32 70 18 50 18Z" fill="${P.bone}" ${stw(P)}/>` +
        `<path d="M33 44 C33 37 45 37 45 44 C45 51 34 52 33 44Z" fill="${P.eye}" ${stw(P, P.w * 0.6)}/>` +
        `<path d="M67 44 C67 37 55 37 55 44 C55 51 66 52 67 44Z" fill="${P.eye}" ${stw(P, P.w * 0.6)}/>` +
        `<path d="M50 50 L45.5 58 L54.5 58Z" fill="${P.eye}" ${stw(P, P.w * 0.5)}/>` +
        `<path d="M38 64 H62 M41 64 V74 M47 64 V74 M53 64 V74 M59 64 V74" fill="none" stroke="${P.solid ? P.skin : P.o}" stroke-width="${f1(P.w * 0.55)}" stroke-linecap="round"/>` +
        `<path d="M58 20 L55 27 L59 31" fill="none" stroke="${P.solid ? P.skin : P.o}" stroke-width="${f1(P.w * 0.45)}" stroke-linecap="round"/>` +
        (P.hl ? '<path d="M33 28 C37 23 43 21 47 21" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>' : '');
    },
    dagger(P) {
      return `<path d="M50 10 L57 24 L56 62 L44 62 L43 24Z" fill="${P.steel}" ${stw(P)}/>` +
        `<path d="M50 16 V60" fill="none" stroke="${P.solid ? P.skin : P.o}" stroke-width="${f1(P.w * 0.45)}"/>` +
        `<path d="M30 62 C40 59 60 59 70 62 L68 69 C58 66 42 66 32 69Z" fill="${P.f3}" ${stw(P)}/>` +
        `<path d="M45 68 L55 68 L54 85 L46 85Z" fill="${P.f1}" ${stw(P)}/>` +
        `<path d="M45.5 72 L54.5 74 M45.5 77 L54.5 79 M46 82 L54 83" fill="none" stroke="${P.solid ? P.skin : P.o}" stroke-width="${f1(P.w * 0.45)}"/>` +
        `<circle cx="50" cy="89" r="5" fill="${P.f3}" ${stw(P)}/>` +
        (P.hl ? '<path d="M47 20 L46.5 56" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>' : '');
    },
    star(P) {
      let s = ''; const cx = 50, cy = 52, R = 36, rr = 14;
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + i * 2 * Math.PI / 5;
        const ox = cx + R * Math.cos(a), oy = cy + R * Math.sin(a);
        const lx = cx + rr * Math.cos(a - Math.PI / 5), ly = cy + rr * Math.sin(a - Math.PI / 5);
        const rx = cx + rr * Math.cos(a + Math.PI / 5), ry = cy + rr * Math.sin(a + Math.PI / 5);
        s += `<path d="M${cx} ${cy} L${f1(lx)} ${f1(ly)} L${f1(ox)} ${f1(oy)}Z" fill="${P.f1}" ${stw(P, P.w * 0.8)}/>`;
        s += `<path d="M${cx} ${cy} L${f1(ox)} ${f1(oy)} L${f1(rx)} ${f1(ry)}Z" fill="${P.light}" ${stw(P, P.w * 0.8)}/>`;
      }
      return s;
    },
    moon(P) {
      return `<path d="M64 14 C42 16 25 33 25 54 C25 74 42 89 64 89 C50 80 42 68 42 52 C42 38 50 24 64 14Z" fill="${P.f3}" ${stw(P)}/>` +
        `<path d="M34 46 C35 49 37 49 38 46" fill="none" ${stw(P, P.w * 0.5)}/>` +
        sparkle(72, 34, 6, P.colored ? P.f3 : P.o) + sparkle(78, 58, 4.5, P.colored ? P.f3 : P.o) + sparkle(64, 74, 3.5, P.colored ? P.f3 : P.o) +
        (P.colored ? `<path d="M72 34 m0 0" ${stw(P, 0.8)}/>` : '') +
        (P.hl ? '<path d="M33 60 C34 68 39 75 45 79" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>' : '');
    },
    eye(P, r) {
      const tri = r() < 0.5;
      const cy = tri ? 56 : 50, sc = tri ? 0.72 : 1;
      const x0 = 50 - 36 * sc, x1 = 50 + 36 * sc, h = 20 * sc;
      let s = tri ? `<path d="M50 10 L90 80 L10 80Z" fill="none" ${stw(P)}/>` : '';
      if (!tri) for (let i = 0; i < 7; i++) { const a = Math.PI + (i + 1) * Math.PI / 8; s += `<path d="M${f1(50 + 30 * Math.cos(a))} ${f1(50 + 30 * Math.sin(a))} L${f1(50 + 40 * Math.cos(a))} ${f1(50 + 40 * Math.sin(a))}" ${stw(P, P.w * 0.6)}/>`; }
      s += `<path d="M${f1(x0)} ${cy} C${f1(50 - 20 * sc)} ${f1(cy - h)} ${f1(50 + 20 * sc)} ${f1(cy - h)} ${f1(x1)} ${cy} C${f1(50 + 20 * sc)} ${f1(cy + h)} ${f1(50 - 20 * sc)} ${f1(cy + h)} ${f1(x0)} ${cy}Z" fill="${P.colored ? '#fff' : P.light}" ${stw(P)}/>`;
      s += `<circle cx="50" cy="${cy}" r="${f1(13 * sc)}" fill="${P.f4}" ${stw(P)}/>`;
      s += `<circle cx="50" cy="${cy}" r="${f1(5.5 * sc)}" fill="${P.o}"/>`;
      s += `<circle cx="${f1(53 * 1)}" cy="${f1(cy - 4 * sc)}" r="${f1(2.2 * sc)}" fill="#fff"/>`;
      return s;
    },
    snake(P) {
      const body = 'M24 84 C8 66 28 54 48 56 C70 58 86 46 74 30 C66 20 52 22 48 30';
      return `<path d="${body}" fill="none" stroke="${P.o}" stroke-width="${f1(P.w * 2 + 9)}" stroke-linecap="round"/>` +
        `<path d="${body}" fill="none" stroke="${orSkin(P.f2, P)}" stroke-width="9" stroke-linecap="round"/>` +
        `<path d="${body}" fill="none" stroke="${P.colored ? P.f3 : P.solid ? P.skin : P.o}" stroke-width="2.6" stroke-dasharray="2 6" stroke-linecap="round"/>` +
        `<path d="M48 31 C44 22 32 22 30 29 C29 35 40 38 48 31Z" fill="${orSkin(P.f2, P)}" ${stw(P)}/>` +
        `<circle cx="37" cy="28" r="1.9" fill="${P.solid ? P.skin : P.o}"/>` +
        `<path d="M30 30 L22 29 M22 29 L18 26 M22 29 L18 32" stroke="${P.colored ? '#d23b2b' : P.o}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
    },
    diamond(P) {
      return `<path d="M28 36 L40 22 L60 22 L72 36 L50 82Z" fill="${P.gem}" ${stw(P)}/>` +
        `<path d="M28 36 H72 M40 22 L45 36 L50 82 M60 22 L55 36 L50 82 M45 36 L50 22 L55 36" fill="none" stroke="${P.solid ? P.skin : P.o}" stroke-width="${f1(P.w * 0.5)}" stroke-linejoin="round"/>` +
        sparkle(80, 22, 6, P.colored ? P.f3 : P.o) + sparkle(20, 60, 4, P.colored ? P.f3 : P.o);
    },
    koi(P) {
      return `<path d="M24 52 L6 38 L11 52 L6 66Z" fill="${P.f1}" ${stw(P)}/>` +
        `<path d="M22 52 C30 35 58 30 72 44 C78 50 78 56 72 60 C58 74 30 69 22 52Z" fill="${P.f1}" ${stw(P)}/>` +
        `<path d="M40 40 C46 36 54 38 56 44 C50 48 44 48 40 40Z" fill="${P.light}" ${stw(P, P.w * 0.5)}/>` +
        `<path d="M44 38 L50 26 L57 39Z" fill="${P.f1}" ${stw(P)}/><path d="M46 64 L50 76 L57 63Z" fill="${P.f1}" ${stw(P)}/>` +
        `<path d="M34 47 C38 51 38 55 34 59 M44 49 C48 53 48 58 44 62 M53 49 C57 53 57 57 53 61" fill="none" stroke="${P.solid ? P.skin : P.o}" stroke-width="${f1(P.w * 0.45)}" stroke-linecap="round"/>` +
        `<circle cx="66" cy="47" r="2.6" fill="${P.solid ? P.skin : P.o}"/>` +
        `<path d="M74 55 C78 59 80 63 78 67" fill="none" ${stw(P, P.w * 0.5)}/>`;
    },
    wave(P) {
      return `<circle cx="78" cy="22" r="9" fill="${P.f1}" ${stw(P)}/>` +
        `<path d="M8 76 C14 46 40 28 62 34 C78 38 82 56 70 60 C60 63 56 52 63 49 C54 44 40 50 36 64 C34 72 40 78 50 80 L8 80Z" fill="${P.f2}" ${stw(P)}/>` +
        `<path d="M62 34 C70 30 78 32 82 38" fill="none" ${stw(P, P.w * 0.6)}/>` +
        `<path d="M20 70 C24 56 36 46 50 44 M26 77 C28 66 34 60 42 57" fill="none" stroke="${P.colored ? '#fff' : P.solid ? P.skin : P.o}" stroke-width="${f1(P.w * 0.6)}" stroke-linecap="round"/>` +
        `<circle cx="84" cy="45" r="2.2" fill="${P.light}" ${stw(P, 0.8)}/><circle cx="88" cy="52" r="1.6" fill="${P.light}" ${stw(P, 0.8)}/>` +
        `<path d="M10 86 C20 82 30 90 40 86 C50 82 60 90 70 86 C80 82 88 88 92 86" fill="none" ${stw(P, P.w * 0.7)}/>`;
    },
    butterfly(P) {
      const wing = `<path d="M50 48 C42 28 20 18 15 32 C11 44 28 52 50 50Z" fill="${P.f4}" ${stw(P)}/>` +
        `<path d="M50 53 C36 54 22 62 26 73 C30 83 45 72 50 57Z" fill="${P.f1}" ${stw(P)}/>` +
        `<circle cx="28" cy="36" r="4" fill="${P.light}" ${stw(P, P.w * 0.5)}/>`;
      return `<g>${wing}</g><g transform="translate(100 0) scale(-1 1)">${wing}</g>` +
        `<path d="M50 34 C48 34 47.5 38 48 42 L48.5 70 C49 73 51 73 51.5 70 L52 42 C52.5 38 52 34 50 34Z" fill="${P.o}"/>` +
        `<path d="M49 35 C46 28 42 24 38 22 M51 35 C54 28 58 24 62 22" fill="none" ${stw(P, P.w * 0.6)}/>`;
    },
    lightning(P) {
      return `<path d="M58 8 L28 54 L46 54 L38 92 L74 40 L55 40 L66 8Z" fill="${P.f3}" ${stw(P)}/>` +
        (P.hl ? '<path d="M56 14 L36 48" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>' : '');
    },
    cherry(P) {
      return `<path d="M38 58 C42 42 50 30 58 22 M62 62 C61 46 59 32 58 22" fill="none" ${stw(P)}/>` +
        `<path d="M58 22 C66 12 80 14 82 22 C74 30 64 30 58 22Z" fill="${P.f2}" ${stw(P)}/>` +
        `<circle cx="36" cy="68" r="13" fill="${P.f1}" ${stw(P)}/><circle cx="63" cy="72" r="13" fill="${P.f1}" ${stw(P)}/>` +
        (P.hl ? '<path d="M29 64 C30 61 32 59 35 58 M56 68 C57 65 59 63 62 62" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>' : '');
    },
    lotus(P) {
      return `<path d="M50 74 C36 72 20 64 12 52 C26 50 42 58 50 74Z" fill="${P.f2}" ${stw(P)}/>` +
        `<path d="M50 74 C64 72 80 64 88 52 C74 50 58 58 50 74Z" fill="${P.f2}" ${stw(P)}/>` +
        `<path d="M50 74 C38 66 28 52 30 38 C40 44 48 58 50 74Z" fill="${P.f1}" ${stw(P)}/>` +
        `<path d="M50 74 C62 66 72 52 70 38 C60 44 52 58 50 74Z" fill="${P.f1}" ${stw(P)}/>` +
        `<path d="M50 28 C60 42 60 60 50 74 C40 60 40 42 50 28Z" fill="${P.f1}" ${stw(P)}/>` +
        `<path d="M20 82 C30 78 40 86 50 82 C60 78 70 86 80 82" fill="none" ${stw(P, P.w * 0.7)}/>` +
        `<circle cx="50" cy="18" r="1.6" fill="${P.o}"/><circle cx="50" cy="12" r="1.2" fill="${P.o}"/><circle cx="50" cy="7" r=".9" fill="${P.o}"/>`;
    },
    mandala(P, r) {
      const n = IM.pick(r, [8, 10, 12]);
      let s = '';
      for (let i = 0; i < n; i++) {
        const rot = f1(i * 360 / n), rot2 = f1(i * 360 / n + 180 / n);
        s += `<path transform="rotate(${rot} 50 50)" d="M50 41 C56 33 56 25 50 17 C44 25 44 33 50 41Z" fill="${P.f1}" ${stw(P, P.w * 0.9)}/>`;
        s += `<path transform="rotate(${rot2} 50 50)" d="M50 40 C53 36 53 32 50 27 C47 32 47 36 50 40Z" fill="${P.light}" ${stw(P, P.w * 0.6)}/>`;
        s += `<circle transform="rotate(${rot} 50 50)" cx="50" cy="11" r="2.3" fill="${P.o}"/>`;
      }
      for (let i = 0; i < 28; i++) { const a = i * Math.PI * 2 / 28; s += `<circle cx="${f1(50 + 44 * Math.cos(a))}" cy="${f1(50 + 44 * Math.sin(a))}" r=".9" fill="${P.o}"/>`; }
      s += `<circle cx="50" cy="50" r="8" fill="${P.colored ? P.f3 : P.f1 === 'none' ? 'none' : P.light}" ${stw(P)}/>`;
      s += `<circle cx="50" cy="50" r="3" fill="${P.o}"/>`;
      return s;
    },
    compass(P) {
      let s = `<circle cx="50" cy="50" r="30" fill="${P.colored ? '#f6ecd2' : 'none'}" ${stw(P)}/>`;
      s += `<circle cx="50" cy="50" r="24" fill="none" ${stw(P, P.w * 0.45)}/>`;
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 4, R = i % 2 ? 26 : 42, rr = i % 2 ? 4.5 : 7;
        const ox = 50 + R * Math.cos(a), oy = 50 + R * Math.sin(a);
        const lx = 50 + rr * Math.cos(a - Math.PI / 2), ly = 50 + rr * Math.sin(a - Math.PI / 2);
        const rx = 50 + rr * Math.cos(a + Math.PI / 2), ry = 50 + rr * Math.sin(a + Math.PI / 2);
        s += `<path d="M50 50 L${f1(lx)} ${f1(ly)} L${f1(ox)} ${f1(oy)}Z" fill="${i === 0 && P.colored ? P.f1 : P.solid ? P.o : P.f1 === 'none' ? 'none' : P.o}" ${stw(P, P.w * 0.6)}/>`;
        s += `<path d="M50 50 L${f1(ox)} ${f1(oy)} L${f1(rx)} ${f1(ry)}Z" fill="${P.light}" ${stw(P, P.w * 0.6)}/>`;
      }
      s += `<circle cx="50" cy="50" r="3.5" fill="${P.colored ? P.f3 : P.o}" ${stw(P, 1)}/>`;
      s += `<text x="50" y="6.5" text-anchor="middle" font-family="Pirata One, serif" font-size="8" fill="${P.o}">N</text>`;
      return s;
    },
    geometric(P) {
      let s = `<path d="M50 14 L81 32 L81 68 L50 86 L19 68 L19 32Z" fill="none" ${stw(P)}/>`;
      s += `<path d="M50 14 V86 M19 32 L81 68 M81 32 L19 68" fill="none" ${stw(P, P.w * 0.35)}/>`;
      s += `<path d="M50 24 L76 68 L24 68Z" fill="${P.colored ? P.f4 : P.f1}" ${stw(P)}/>`;
      s += `<circle cx="50" cy="54" r="11" fill="${P.light === 'none' ? (P.f1 === 'none' ? 'none' : P.skin) : P.light}" ${stw(P)}/>`;
      s += `<circle cx="50" cy="54" r="3" fill="${P.o}"/>`;
      [[50, 14], [81, 32], [81, 68], [50, 86], [19, 68], [19, 32]].forEach(([x, y]) => { s += `<circle cx="${x}" cy="${y}" r="2.6" fill="${P.o}"/>`; });
      return s;
    },
    ship(P) {
      return `<path d="M8 78 C16 72 24 84 32 78 C40 72 48 84 56 78 C64 72 72 84 80 78 C86 74 90 78 92 80" fill="none" ${stw(P)}/>` +
        `<path d="M40 60 V14 M62 60 V22" fill="none" ${stw(P)}/>` +
        `<path d="M27 20 C33 26 33 36 27 42 L53 42 C47 36 47 26 53 20Z" fill="${P.sail}" ${stw(P)}/>` +
        `<path d="M25 44 C31 49 31 54 25 58 L55 58 C49 54 49 49 55 44Z" fill="${P.sail}" ${stw(P)}/>` +
        `<path d="M53 26 C58 31 58 38 53 43 L71 43 C66 38 66 31 71 26Z" fill="${P.sail}" ${stw(P)}/>` +
        `<path d="M40 14 L53 10 L40 6Z" fill="${P.f1}" ${stw(P, P.w * 0.6)}/>` +
        `<path d="M14 60 L86 60 L78 74 L22 74Z" fill="${P.wood}" ${stw(P)}/>` +
        `<path d="M72 60 L80 50 L88 60Z" fill="${P.wood}" ${stw(P)}/>` +
        `<circle cx="34" cy="66" r="2.2" fill="${P.solid ? P.skin : P.o}"/><circle cx="48" cy="66" r="2.2" fill="${P.solid ? P.skin : P.o}"/><circle cx="62" cy="66" r="2.2" fill="${P.solid ? P.skin : P.o}"/>`;
    },
    leaf(P) {
      let s = `<path d="M30 90 C38 68 52 44 72 12" fill="none" ${stw(P)}/>`;
      [[34, 79, -118], [38, 70, -12], [43, 61, -122], [48, 52, -8], [54, 43, -125], [59, 35, -4], [65, 26, -128]].forEach(([x, y, a]) => {
        s += `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0 C5 -6 14 -6 19 0 C14 6 5 6 0 0Z" fill="${P.f2}" ${stw(P, P.w * 0.85)}/>`;
        s += `<path transform="translate(${x} ${y}) rotate(${a})" d="M1 0 H16" fill="none" stroke="${P.solid ? P.skin : P.o}" stroke-width="${f1(P.w * 0.4)}"/>`;
      });
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; s += `<circle cx="${f1(74 + 5 * Math.cos(a))}" cy="${f1(11 + 5 * Math.sin(a))}" r="3.6" fill="${P.colored ? P.f1 : P.light}" ${stw(P, P.w * 0.7)}/>`; }
      return s + `<circle cx="74" cy="11" r="2" fill="${P.colored ? P.f3 : P.o}"/>`;
    },
    lettering(P, r) {
      const W = IM.pick(r, ['Amor Fati', 'Carpe Diem', 'Libertà', 'Mamma', 'Ride or Die', 'Famiglia', 'Memento', 'Ciurma', 'Respira', 'Per Sempre']);
      const fs = W.length > 9 ? 16 : 20;
      const fill = P.colored ? P.f1 : P.o;
      return `<path d="M16 64 C34 57 66 71 84 62" fill="none" ${stw(P, P.w * 0.6)}/>` +
        `<path d="M22 36 C30 30 38 34 44 30" fill="none" ${stw(P, P.w * 0.4)}/>` +
        `<text x="50" y="55" text-anchor="middle" font-family="Pirata One, serif" font-size="${fs}" fill="${fill}" stroke="${P.o}" stroke-width="${P.colored ? 0.7 : 0.25}">${IM.esc(W)}</text>` +
        sparkle(82, 34, 4, P.o) + sparkle(18, 70, 3, P.o);
    }
  };

  const cache = new Map();
  A.tattooBg = (work) => {
    const r = IM.rng(work.seed || 1);
    const st = STY[work.style] || STY.traditional;
    if (st.colored && r() < 0.35) return FLASH_PAPER;
    return SKINS[Math.floor(r() * SKINS.length)];
  };
  A.tattoo = (work) => {
    if (work.style === 'piercing' && A.piercing) return A.piercing(work);
    if (work.img) return `<img src="${IM.esc(work.img)}" alt="Tatuaggio caricato" loading="lazy" decoding="async">`;
    const key = work.id + '|' + work.style + '|' + work.motif;
    if (cache.has(key)) return cache.get(key);
    const r = IM.rng(work.seed || 1);
    const st = STY[work.style] || STY.traditional;
    const bg = A.tattooBg(work); r(); r();
    const P = Object.assign({}, st);
    P.skin = bg;
    P.hl = !!st.colored;
    P.light = st.colored ? '#f6ecd2' : st.solid ? bg : st.dots ? 'url(#imDots2)' : st.grey ? 'url(#imGrey2)' : 'none';
    P.bone = st.colored ? '#f3ead2' : st.solid ? '#111' : st.dots ? 'url(#imDots2)' : st.grey ? 'url(#imGrey2)' : 'none';
    P.eye = st.solid ? bg : st.f1 === 'none' ? 'none' : P.o;
    P.paper = st.colored ? '#f6ecd2' : bg;
    P.steel = st.colored ? '#dfe7ec' : st.f2;
    P.wood = st.colored ? '#8a5a35' : st.f1;
    P.sail = st.colored ? '#f6ecd2' : st.solid ? bg : st.f2;
    P.rope = st.colored ? '#c9a25a' : P.o;
    P.gem = st.colored ? '#59b8e0' : st.f1;
    if (st.colored) { // un po' di variazione di colore
      const alt = [['#d23b2b', '#2f8a4a', '#f2c22f', '#1f5fa8'], ['#c2185b', '#00897b', '#ffb300', '#3949ab'], ['#e2502c', '#3c8d5a', '#f0a42a', '#2f6f9f']];
      if (work.style === 'traditional') { const p = IM.pick(r, alt); P.f1 = p[0]; P.f2 = p[1]; P.f3 = p[2]; P.f4 = p[3]; }
    }
    let pre = '';
    if (st.splash) {
      const cols = IM.pickN(r, ['#ff6b9a', '#3fc1c9', '#f9c74f', '#9b5de5', '#00bbf9', '#f15bb5', '#90be6d'], 3);
      pre += '<g filter="url(#imBlur)" opacity=".72">' + cols.map((c) => `<circle cx="${f1(30 + r() * 40)}" cy="${f1(30 + r() * 40)}" r="${f1(15 + r() * 12)}" fill="${c}"/>`).join('') + '</g>';
    }
    if (st.waves) pre += '<path d="M0 88 C10 82 20 94 30 88 C40 82 50 94 60 88 C70 82 80 94 90 88 C95 85 100 88 100 88 V100 H0Z" fill="#1d4e89" opacity=".22"/>';
    if (st.geo) pre += '<circle cx="50" cy="50" r="46" fill="none" stroke="#151515" stroke-width=".7" stroke-dasharray="1 3"/>';
    const motif = MOTIF[work.motif] ? work.motif : 'heart';
    const svg = `<svg class="tat-svg" viewBox="0 0 100 100" aria-hidden="true">${pre}${MOTIF[motif](P, r)}</svg>`;
    cache.set(key, svg);
    return svg;
  };

  /* ---------- avatar ---------- */
  // Nei pannelli l'avatar disegnato diventa un'immagine, preparata una volta sola per ogni volto: pesa 1 elemento
  // invece di ~21 (in una pagina di studio erano più di 500 elementi da ricostruire a ogni aggiornamento).
  const avSrc = new Map();
  A.avatarImg = (seed) => {
    let u = avSrc.get(seed);
    if (!u) { u = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(A.avatar(seed).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')); avSrc.set(seed, u); }
    return `<img class="av-img" src="${u}" alt="">`;
  };
  A.avatar = (seed) => {
    const r = IM.rng(seed || 1);
    const bg = IM.pick(r, ['#ffd166', '#ef8354', '#7bdff2', '#b2f7ef', '#f7aef8', '#a0c4ff', '#caffbf', '#ffc6ff', '#fdffb6', '#ffadad']);
    const skin = IM.pick(r, ['#f6d3b3', '#eabf98', '#d29c74', '#a8724f', '#7a4e32']);
    const hairC = IM.pick(r, ['#2b1b12', '#5a3a22', '#c98b3a', '#e8d07a', '#b23b2a', '#3f6fb5', '#8f4bb8', '#e86fa0', '#1e1e1e', '#7fd3b0']);
    const shirt = IM.pick(r, ['#2b2b2b', '#3d405b', '#81b29a', '#e07a5f', '#f2cc8f', '#264653', '#9d4edd', '#ef476f']);
    const style = Math.floor(r() * 8), beard = r() < 0.33, glasses = r() < 0.25, earring = r() < 0.45, nosering = r() < 0.2, neckTat = r() < 0.45, grin = r() < 0.4;
    let s = `<svg class="avatar-svg" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="${bg}"/>`;
    s += `<path d="M9 66 C11 51 21 46 32 46 C43 46 53 51 55 66Z" fill="${shirt}" stroke="${O}" stroke-width="2.4"/>`;
    s += `<rect x="27" y="38" width="10" height="10" fill="${skin}" stroke="${O}" stroke-width="2.2"/>`;
    if (neckTat) s += `<path d="M32 41 l2.2 2.2 -2.2 2.2 -2.2 -2.2z" fill="${O}"/>`;
    if (style === 1) s += `<path d="M16 30 C15 13 49 13 48 30 L50 52 C44 54 20 54 14 52Z" fill="${hairC}" stroke="${O}" stroke-width="2.4"/>`;
    s += `<ellipse cx="18.5" cy="31" rx="3" ry="4" fill="${skin}" stroke="${O}" stroke-width="2.2"/><ellipse cx="45.5" cy="31" rx="3" ry="4" fill="${skin}" stroke="${O}" stroke-width="2.2"/>`;
    s += `<ellipse cx="32" cy="29" rx="14" ry="15.5" fill="${skin}" stroke="${O}" stroke-width="2.4"/>`;
    s += `<circle cx="23.5" cy="34" r="2.6" fill="#ff7a8a" opacity=".35"/><circle cx="40.5" cy="34" r="2.6" fill="#ff7a8a" opacity=".35"/>`;
    if (beard) s += `<path d="M18.5 31 C19 44 26 47 32 47 C38 47 45 44 45.5 31 C42 38 38 39 32 39 C26 39 22 38 18.5 31Z" fill="${hairC}" stroke="${O}" stroke-width="2.2"/>`;
    s += `<circle cx="26.5" cy="29" r="2" fill="${O}"/><circle cx="37.5" cy="29" r="2" fill="${O}"/><circle cx="27.2" cy="28.3" r=".7" fill="#fff"/><circle cx="38.2" cy="28.3" r=".7" fill="#fff"/>`;
    s += `<path d="M23.5 24.5 Q26.5 22.8 29 24.3 M35 24.3 Q37.5 22.8 40.5 24.5" fill="none" stroke="${O}" stroke-width="1.8" stroke-linecap="round"/>`;
    s += `<path d="M32 30 Q30.4 33 32.6 33.6" fill="none" stroke="${O}" stroke-width="1.5" stroke-linecap="round"/>`;
    s += grin ? `<path d="M27 36 Q32 41.5 37 36 Z" fill="#fff" stroke="${beard ? '#fff' : O}" stroke-width="1.6" stroke-linejoin="round"/>`
      : `<path d="M27.5 36.2 Q32 39.8 36.5 36.2" fill="none" stroke="${beard ? '#f6e7c1' : O}" stroke-width="1.8" stroke-linecap="round"/>`;
    if (nosering) s += '<path d="M31 33.8 Q32 36 33 33.8" fill="none" stroke="#c9c9c9" stroke-width="1.3"/>';
    if (glasses) s += `<circle cx="26.5" cy="29" r="4.6" fill="none" stroke="${O}" stroke-width="1.9"/><circle cx="37.5" cy="29" r="4.6" fill="none" stroke="${O}" stroke-width="1.9"/><path d="M31.1 29 H32.9" stroke="${O}" stroke-width="1.9"/>`;
    if (earring) s += `<circle cx="18" cy="35.5" r="1.7" fill="#f2c22f" stroke="${O}" stroke-width="1"/>`;
    const hp = `fill="${hairC}" stroke="${O}" stroke-width="2.3" stroke-linejoin="round"`;
    if (style === 0) s += `<path d="M18 26 C18 11 46 11 46 26 C42 20 36 18 30 19 C25 20 21 22 18 26Z" ${hp}/>`;
    else if (style === 1) s += `<path d="M18 28 C17 12 47 12 46 28 C40 21 30 18 18 28Z" ${hp}/>`;
    else if (style === 2) s += `<path d="M27 18 L28.5 3 L32 13 L35.5 3 L37 18 C35 16 29 16 27 18Z" ${hp}/>`;
    else if (style === 3) s += `<circle cx="32" cy="9.5" r="6" ${hp}/><path d="M18 26 C18 12 46 12 46 26 C40 19 24 19 18 26Z" ${hp}/>`;
    else if (style === 4) s += '<path d="M24 18 Q28 15 32 15" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>';
    else if (style === 5) s += `<path d="M17 25 C17 10 47 10 47 25Z" fill="#d23b2b" stroke="${O}" stroke-width="2.3"/><circle cx="25" cy="18" r="1.3" fill="#fff"/><circle cx="33" cy="15" r="1.3" fill="#fff"/><circle cx="40" cy="19" r="1.3" fill="#fff"/><path d="M45 21 L54 17 L52 26Z" fill="#d23b2b" stroke="${O}" stroke-width="2"/>`;
    else if (style === 6) s += `<path d="M17 24 C17 8 47 8 47 24Z" fill="${shirt}" stroke="${O}" stroke-width="2.3"/><rect x="15.5" y="20" width="33" height="6.5" rx="3.2" fill="${bg}" stroke="${O}" stroke-width="2.2"/><circle cx="32" cy="7" r="3.5" fill="${bg}" stroke="${O}" stroke-width="2"/>`;
    else for (let i = 0; i < 6; i++) s += `<circle cx="${f1(19.5 + i * 5)}" cy="${f1(17 + Math.abs(i - 2.5) * 1.6)}" r="5.4" ${hp}/>`;
    return s + '</svg>';
  };

  /* ---------- insegna dello studio ---------- */
  const COVER_PAL = [
    { wall: '#b5523b', dark: '#8a3a28', a1: '#f6ecd2', a2: '#2f6f6b', door: '#5a3a22', neon: '#ff5fa2' },
    { wall: '#3e7f7b', dark: '#2c5e5b', a1: '#f6ecd2', a2: '#d23b2b', door: '#3b2414', neon: '#ffe14d' },
    { wall: '#d9a441', dark: '#b07f25', a1: '#f6ecd2', a2: '#2b1a10', door: '#6b2f2f', neon: '#5ff0ff' },
    { wall: '#6d3b5e', dark: '#4f2945', a1: '#f6ecd2', a2: '#ff7a1a', door: '#2b1a10', neon: '#7dff8a' },
    { wall: '#2f4a6d', dark: '#22364f', a1: '#f6ecd2', a2: '#f2b632', door: '#5a3a22', neon: '#ff5fa2' },
    { wall: '#6b8f4e', dark: '#4e6b37', a1: '#f6ecd2', a2: '#8a3fa0', door: '#3b2414', neon: '#ffb347' }
  ];
  A.cover = (s) => {
    const r = IM.rng(s.id + 'cover');
    const p = COVER_PAL[(s.palette || 0) % COVER_PAL.length];
    const sky = IM.rint(r, 0, 3);
    const name = IM.esc(s.name);
    const fs = Math.min(27, Math.round(232 / Math.max(6, s.name.length * 0.5)));
    let g = `<svg class="cover-svg" viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">`;
    g += `<rect width="400" height="220" fill="url(#imSky${sky})"/>`;
    g += sky === 1 ? '<circle cx="340" cy="34" r="16" fill="#fff4cc"/><circle cx="347" cy="30" r="14" fill="#3b4a7a" opacity=".55"/>' + sparkle(60, 26, 4, '#fff4cc') + sparkle(300, 18, 3, '#fff4cc')
      : `<circle cx="${IM.rint(r, 40, 360)}" cy="30" r="15" fill="#fff2b0" stroke="${O}" stroke-width="3"/>`;
    g += `<path d="M${IM.rint(r, 20, 120)} 40 c0-10 18-12 22-4 c4-8 20-6 20 4 c8 0 10 10 0 10 h-40 c-10 0 -10-10 -2-10z" fill="#fff" stroke="${O}" stroke-width="3" opacity=".95"/>`;
    g += `<rect x="30" y="44" width="340" height="160" fill="${p.wall}" stroke="${O}" stroke-width="4"/>`;
    for (let i = 0; i < 14; i++) { const x = 40 + r() * 310, y = 50 + r() * 140; g += `<path d="M${f1(x)} ${f1(y)} h${IM.rint(r, 10, 22)}" stroke="${p.dark}" stroke-width="3" stroke-linecap="round" opacity=".55"/>`; }
    g += `<rect x="22" y="34" width="356" height="16" rx="4" fill="${p.dark}" stroke="${O}" stroke-width="4"/>`;
    g += `<rect x="78" y="58" width="244" height="40" rx="9" fill="#f6ecd2" stroke="${O}" stroke-width="4"/>`;
    g += `<circle cx="88" cy="68" r="2.4" fill="${O}"/><circle cx="312" cy="68" r="2.4" fill="${O}"/><circle cx="88" cy="88" r="2.4" fill="${O}"/><circle cx="312" cy="88" r="2.4" fill="${O}"/>`;
    g += `<text x="200" y="${f1(78 + fs * 0.34)}" text-anchor="middle" font-family="Pirata One, serif" font-size="${fs}" fill="${O}">${name}</text>`;
    // tenda a strisce
    for (let i = 0; i < 10; i++) g += `<rect x="${56 + i * 29}" y="106" width="29" height="22" fill="${i % 2 ? p.a2 : p.a1}"/>`;
    let sc = 'M56 128';
    for (let i = 0; i < 10; i++) sc += ` q14.5 14 29 0`;
    g += `<path d="${sc} V128 Z" fill="${p.a1}"/>`;
    for (let i = 0; i < 10; i++) g += `<path d="M${56 + i * 29} 128 q14.5 14 29 0" fill="${i % 2 ? p.a2 : p.a1}" stroke="${O}" stroke-width="3"/>`;
    g += `<rect x="56" y="106" width="290" height="22" fill="none" stroke="${O}" stroke-width="3.5"/>`;
    // vetrina con neon
    g += `<rect x="62" y="142" width="186" height="58" rx="3" fill="#2a2140" stroke="${O}" stroke-width="4"/>`;
    g += `<text x="155" y="180" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="24" fill="none" stroke="${p.neon}" stroke-width="6" opacity=".35">TATTOO</text>`;
    g += `<text x="155" y="180" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="24" fill="none" stroke="${p.neon}" stroke-width="2.2">TATTOO</text>`;
    g += `<path d="M78 150 v10 M232 150 v10" stroke="#ffe9a8" stroke-width="3" stroke-linecap="round"/>`;
    // porta
    g += `<rect x="268" y="138" width="66" height="66" rx="4" fill="${p.door}" stroke="${O}" stroke-width="4"/>`;
    g += `<rect x="280" y="148" width="42" height="22" rx="3" fill="#ffe9a8" stroke="${O}" stroke-width="3" opacity=".9"/>`;
    g += `<circle cx="322" cy="182" r="3.2" fill="#f2b632" stroke="${O}" stroke-width="2"/>`;
    // pianta e gatto
    g += `<path d="M352 204 l-6 -18 h20 l-6 18z" fill="#c0603a" stroke="${O}" stroke-width="3"/><path d="M356 186 c-10-8-14-18-8-24 c4 6 6 12 8 24 c2-12 4-18 10-22 c4 8 0 16-10 22" fill="#6fae4f" stroke="${O}" stroke-width="2.6"/>`;
    if (r() < 0.5) g += `<path d="M44 204 c0-10 4-16 10-16 l2-6 3 5 3-5 2 6 c6 0 8 8 6 16z M64 200 c8 0 10-6 8-10" fill="#1d1d1d" stroke="${O}" stroke-width="2"/><circle cx="54" cy="193" r="1.2" fill="#ffe14d"/><circle cx="60" cy="193" r="1.2" fill="#ffe14d"/>`;
    g += `<rect x="0" y="202" width="400" height="20" fill="#c8b089" stroke="${O}" stroke-width="3"/>`;
    return g + '</svg>';
  };

  /* ---------- mini mappa stradale (stilizzata) ---------- */
  A.streetMap = (s) => {
    const r = IM.rng(s.id + 'streets');
    const street = IM.esc(s.address.replace(/\s+\d+\w*$/, ''));
    let g = '<svg class="street-svg" viewBox="0 0 320 190" aria-hidden="true">';
    g += '<rect width="320" height="190" fill="#ecd6a6"/>';
    if (r() < 0.5) g += `<path d="M-10 ${IM.rint(r, 20, 50)} C80 ${IM.rint(r, 0, 60)} 160 ${IM.rint(r, 10, 40)} 330 ${IM.rint(r, 0, 50)}" fill="none" stroke="#7cc0d8" stroke-width="16" opacity=".9"/>`;
    const px = IM.rint(r, 20, 220);
    g += `<path d="M${px} 130 c10-14 40-16 56-6 c14 8 12 30-6 36 c-18 6-44 4-52-8 c-4-8-2-16 2-22z" fill="#a7c957" stroke="${O}" stroke-width="2.5"/>`;
    for (let i = 0; i < 4; i++) g += `<circle cx="${px + 14 + i * 11}" cy="${142 + (i % 2) * 8}" r="5" fill="#6a994e" stroke="${O}" stroke-width="1.8"/>`;
    const road = (d, w) => `<path d="${d}" fill="none" stroke="${O}" stroke-width="${w + 5}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff8e6" stroke-width="${w}" stroke-linecap="round"/>`;
    const xs = [IM.rint(r, 30, 70), IM.rint(r, 110, 140), IM.rint(r, 190, 220), IM.rint(r, 260, 295)];
    xs.forEach((x) => { g += road(`M${x} -10 L${x + IM.rint(r, -14, 14)} 200`, 7); });
    g += road(`M-10 ${IM.rint(r, 30, 45)} L330 ${IM.rint(r, 30, 45)}`, 7);
    g += road(`M-10 ${IM.rint(r, 150, 168)} L330 ${IM.rint(r, 150, 168)}`, 7);
    g += road('M-10 98 C90 92 220 104 330 96', 13);
    g += `<path id="st-${s.id}" d="M20 92 C90 86 150 92 150 92" fill="none"/>`;
    g += `<text font-family="Fredoka, sans-serif" font-weight="600" font-size="9.5" fill="${O}" x="18" y="100.5">${street}</text>`;
    g += `<g transform="translate(205 96)"><ellipse cx="0" cy="2" rx="9" ry="3.5" fill="#000" opacity=".2"/><path d="M0 0 C-4 -9 -13 -14 -13 -24 A13 13 0 1 1 13 -24 C13 -14 4 -9 0 0Z" fill="#ff7a1a" stroke="${O}" stroke-width="3"/><path d="M-5 -29 L5 -19 M5 -29 L-5 -19" stroke="${O}" stroke-width="3" stroke-linecap="round"/></g>`;
    g += `<g transform="translate(296 22)"><circle r="13" fill="#f6ecd2" stroke="${O}" stroke-width="2.5"/><path d="M0 -9 L4 2 L0 0 L-4 2Z" fill="#d23b2b" stroke="${O}" stroke-width="1.2"/><text y="10" text-anchor="middle" font-family="Pirata One, serif" font-size="8" fill="${O}">N</text></g>`;
    return g + '</svg>';
  };

  /* ---------- sprite della mappa (disegnati attorno all'origine, in pixel) ---------- */
  A.ship = () => `<g class="ship-art">
    <ellipse cx="0" cy="12" rx="34" ry="6" fill="#1d4f6b" opacity=".25"/>
    <path class="ship-wave" d="M-38 11 C-30 5 -22 17 -14 11 C-6 5 2 17 10 11 C18 5 26 17 34 11" fill="none" stroke="#2b6d8f" stroke-width="3" stroke-linecap="round"/>
    <path d="M-30 -4 L-44 -12" stroke="${O}" stroke-width="3" stroke-linecap="round"/>
    <path d="M-6 -4 V-58 M14 -4 V-42" stroke="${O}" stroke-width="3.2" stroke-linecap="round"/>
    <path class="ship-flag" d="M-6 -58 L10 -53.5 L-6 -49Z" fill="#111" stroke="${O}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M-21 -47 C-15 -39 -15 -29 -21 -21 L9 -21 C3 -29 3 -39 9 -47Z" fill="#fff4dc" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M-22 -18 C-17 -15 -17 -11 -22 -8 L10 -8 C5 -11 5 -15 10 -18Z" fill="#fff4dc" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M4 -37 C9 -31 9 -25 4 -19 L25 -19 C20 -25 20 -31 25 -37Z" fill="#fff4dc" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="-6" cy="-34" r="4.6" fill="${O}"/><circle cx="-7.7" cy="-34.6" r="1.2" fill="#fff4dc"/><circle cx="-4.3" cy="-34.6" r="1.2" fill="#fff4dc"/>
    <path d="M-12 -27 L0 -24 M0 -27 L-12 -24" stroke="${O}" stroke-width="2" stroke-linecap="round"/>
    <rect x="16" y="-31" width="5" height="5" fill="#f2b632" stroke="${O}" stroke-width="1.4" transform="rotate(12 18 -28)"/>
    <path d="M17 -4 L17 -13 L32 -13 L30 -4Z" fill="#a0693a" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M-31 -5 L31 -5 L25 8 C10 13 -10 13 -25 8Z" fill="#8b5a2b" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M-28 0.5 H28" stroke="#f2b632" stroke-width="2.6"/>
    <circle cx="-14" cy="5" r="1.9" fill="${O}"/><circle cx="-2" cy="5.5" r="1.9" fill="${O}"/><circle cx="10" cy="5" r="1.9" fill="${O}"/>
  </g>`;

  A.mountain = () => `<path d="M-14 6 L-4 -9 L3 1 L8 -5 L16 6Z" fill="#d9bf8f" stroke="#5a3d22" stroke-width="2" stroke-linejoin="round"/><path d="M-7.5 -4.5 L-4 -9 L-0.6 -4.2 L-2.6 -2.8 L-4.6 -4.4 Z M6 -2.6 L8 -5 L10.2 -2.2Z" fill="#fff"/><path d="M-1 0 L3 6 M10 0 L13 6" stroke="#5a3d22" stroke-width="1.2" opacity=".6"/>`;
  A.volcano = () => `<g class="smoke"><circle cx="-1" cy="-14" r="4" fill="#d8d0c4" stroke="#5a3d22" stroke-width="1.5"/><circle cx="4" cy="-20" r="5" fill="#e6dfd4" stroke="#5a3d22" stroke-width="1.5"/><circle cx="-3" cy="-26" r="4" fill="#efe9df" stroke="#5a3d22" stroke-width="1.5"/></g>` +
    `<path d="M-17 8 L-6 -9 L6 -9 L17 8Z" fill="#b48a5e" stroke="#5a3d22" stroke-width="2" stroke-linejoin="round"/><path d="M-6 -9 Q0 -5.5 6 -9" fill="none" stroke="#e2461c" stroke-width="3" stroke-linecap="round"/><path d="M-1 -7 Q-2 -1 -5 3 M3 -7 Q4 -3 6 0" fill="none" stroke="#ff8a1f" stroke-width="2.2" stroke-linecap="round"/>`;
  A.forest = () => `<path d="M-9 7 V1 M0 6 V-1 M9 7 V1" stroke="#5a3d22" stroke-width="2"/><circle cx="-9" cy="-2" r="5" fill="#7fae5e" stroke="#3f5a2a" stroke-width="1.8"/><circle cx="9" cy="-2" r="5" fill="#7fae5e" stroke="#3f5a2a" stroke-width="1.8"/><circle cx="0" cy="-5" r="6" fill="#8fbe6a" stroke="#3f5a2a" stroke-width="1.8"/>`;
  A.castle = (big) => big
    ? `<path d="M-7 5 V-6 H-8 V-10 H-5 V-8 H-2 V-10 H2 V-8 H5 V-10 H8 V-6 H7 V5Z" fill="#f6ecd2" stroke="${O}" stroke-width="1.8" stroke-linejoin="round"/><path d="M-2 5 V0 A2 2 0 0 1 2 0 V5" fill="${O}"/><path d="M0 -10 V-16 L6 -14 L0 -12" fill="#d23b2b" stroke="${O}" stroke-width="1.3" stroke-linejoin="round"/>`
    : `<path d="M-5 4 V-4 H-6 V-7 H-3.5 V-5.5 H-1.2 V-7 H1.2 V-5.5 H3.5 V-7 H6 V-4 H5 V4Z" fill="#f6ecd2" stroke="${O}" stroke-width="1.5" stroke-linejoin="round"/><path d="M-1.5 4 V1 A1.5 1.5 0 0 1 1.5 1 V4" fill="${O}"/>`;

  A.kraken = () => {
    const tent = ['M-12 0 C-24 6 -33 -1 -30 -10 C-28 -16 -21 -14 -23 -9', 'M-6 3 C-8 15 -20 18 -22 11', 'M6 3 C8 15 20 18 22 11', 'M12 0 C24 6 33 -1 30 -10 C28 -16 21 -14 23 -9'];
    return `<g class="creature kraken">` +
      tent.map((d, i) => `<g class="tentacle t${i}"><path d="${d}" fill="none" stroke="${O}" stroke-width="9" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#e0665a" stroke-width="5" stroke-linecap="round"/></g>`).join('') +
      `<path d="M-15 2 C-17 -24 17 -24 15 2 Z" fill="#e0665a" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>` +
      `<circle cx="-6" cy="-8" r="4.2" fill="#fff" stroke="${O}" stroke-width="2"/><circle cx="6" cy="-8" r="4.2" fill="#fff" stroke="${O}" stroke-width="2"/><circle cx="-5" cy="-7.5" r="2" fill="${O}"/><circle cx="7" cy="-7.5" r="2" fill="${O}"/>` +
      `<path d="M-4 -1 Q0 2 4 -1" fill="none" stroke="${O}" stroke-width="2" stroke-linecap="round"/><circle cx="-9" cy="-15" r="1.6" fill="#f7a59c"/><circle cx="3" cy="-17" r="1.3" fill="#f7a59c"/>` +
      `<path d="M-40 8 C-34 4 -28 12 -22 8 M22 8 C28 4 34 12 40 8" fill="none" stroke="#2b6d8f" stroke-width="2.4" stroke-linecap="round"/></g>`;
  };
  A.serpent = () => `<g class="creature serpent">` +
    ['M-34 6 C-30 -12 -18 -12 -14 6', 'M-8 6 C-4 -10 6 -10 10 6'].map((d) => `<path d="${d}" fill="none" stroke="${O}" stroke-width="10" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#4fae86" stroke-width="6" stroke-linecap="round"/>`).join('') +
    `<path d="M16 6 C16 -6 22 -16 30 -16 C38 -16 40 -8 34 -6 C28 -4 24 0 24 6" fill="#4fae86" stroke="${O}" stroke-width="2.8" stroke-linejoin="round"/>` +
    `<circle cx="31" cy="-11" r="2" fill="${O}"/><path d="M38 -8 L44 -9 M44 -9 L47 -12 M44 -9 L47 -6" stroke="#d23b2b" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M-24 -9 L-22 -15 L-19 -9 M2 -7 L4 -13 L6 -7" fill="#f2b632" stroke="${O}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M-42 8 C-36 4 -30 12 -24 8 C-18 4 -12 12 -6 8 C0 4 6 12 12 8 C18 4 24 12 30 8" fill="none" stroke="#2b6d8f" stroke-width="2.4" stroke-linecap="round"/></g>`;
  A.whale = () => `<g class="creature whale"><g class="spout"><path d="M-6 -16 C-8 -22 -12 -24 -14 -28 M-6 -16 C-4 -22 0 -24 2 -28 M-6 -16 V-28" fill="none" stroke="#6fb7d6" stroke-width="2.6" stroke-linecap="round"/></g>` +
    `<path d="M-28 2 C-28 -14 4 -16 16 -6 L26 -15 L25 -1 L30 8 L17 4 C6 10 -28 12 -28 2Z" fill="#5b7fa6" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>` +
    `<path d="M-26 4 C-14 8 0 8 12 4" fill="none" stroke="#dbe7f2" stroke-width="3" stroke-linecap="round"/><circle cx="-16" cy="-4" r="2" fill="${O}"/><path d="M-22 1 Q-18 3 -14 1" fill="none" stroke="${O}" stroke-width="1.6"/>` +
    `<path d="M-38 10 C-32 6 -26 14 -20 10 M10 12 C16 8 22 16 28 12" fill="none" stroke="#2b6d8f" stroke-width="2.4" stroke-linecap="round"/></g>`;
  A.bottle = () => `<g class="bottle-art"><path d="M-14 9 C-10 5 -4 13 2 9 C8 5 12 11 16 9" fill="none" stroke="#2b6d8f" stroke-width="2.2" stroke-linecap="round"/>` +
    `<g transform="rotate(-38)"><rect x="-6" y="-8" width="12" height="18" rx="5" fill="#bfe3d6" fill-opacity=".9" stroke="${O}" stroke-width="2.2"/><rect x="-3" y="-15" width="6" height="8" rx="2" fill="#bfe3d6" stroke="${O}" stroke-width="2"/><rect x="-3.6" y="-19.5" width="7.2" height="5" rx="1.5" fill="#a0693a" stroke="${O}" stroke-width="1.8"/><rect x="-3" y="-4.5" width="6" height="10" rx="1" fill="#f6ecd2" stroke="#a0693a" stroke-width="1.2"/><path d="M-3.5 -6 Q-4 0 -3.5 6" stroke="#fff" stroke-width="1.4" opacity=".8"/></g></g>`;
  A.treasureX = () => `<g class="tx-art"><circle r="17" fill="none" stroke="#c8412b" stroke-width="2.2" stroke-dasharray="3 4"/><path d="M-8 -8 L8 8 M8 -8 L-8 8" stroke="${O}" stroke-width="8" stroke-linecap="round"/><path d="M-8 -8 L8 8 M8 -8 L-8 8" stroke="#d23b2b" stroke-width="4.6" stroke-linecap="round"/></g>`;

  /* ---------- tattoo convention: tendone da circo, raggiera e locandina ---------- */
  A.tent = () => {
    const roof = [-19, -11.4, -3.8, 3.8, 11.4, 19], body = [-15, -9, -3, 3, 9, 15];
    const scal = 'M0 -19 L-19 -1 Q-15.2 3.4 -11.4 -1 Q-7.6 3.4 -3.8 -1 Q0 3.4 3.8 -1 Q7.6 3.4 11.4 -1 Q15.2 3.4 19 -1 Z';
    let wedges = '', stripes = '';
    for (let i = 0; i < 5; i++) {
      if (i % 2 === 0) wedges += `<path d="M0 -19 L${roof[i]} -1 L${roof[i + 1]} -1Z" fill="#d23b2b"/>`;
      stripes += `<rect x="${body[i]}" y="-1" width="6" height="12" fill="${i % 2 ? '#d23b2b' : '#fff4dc'}"/>`;
    }
    return `<g class="tent-art"><ellipse cy="12" rx="20" ry="3.5" fill="${O}" opacity=".22"/>` +
      `<path d="M0 -19 L0 -31" stroke="${O}" stroke-width="2.2" stroke-linecap="round"/><path class="tent-flag" d="M0 -31 L12 -27.6 L0 -24Z" fill="#ff8a1f" stroke="${O}" stroke-width="1.8" stroke-linejoin="round"/>` +
      `${stripes}<rect x="-15" y="-1" width="30" height="12" fill="none" stroke="${O}" stroke-width="2.4"/><path d="M-5 11 L0 2.5 L5 11Z" fill="${O}"/>` +
      `<path d="${scal}" fill="#fff4dc"/>${wedges}<path d="${scal}" fill="none" stroke="${O}" stroke-width="2.4" stroke-linejoin="round"/>` +
      `<circle cy="-19" r="2.3" fill="#ffd34d" stroke="${O}" stroke-width="1.6"/></g>`;
  };
  // fiammella dei walk-in: arancione con il cuore giallo, si muove come una fiamma vera
  A.flame = () => `<g class="flame-art"><ellipse cy="13.5" rx="8" ry="2" fill="${O}" opacity=".2"/><g class="fl-flick">` +
    `<path d="M0 -15 C3 -9 11 -5 10 4 C9.5 10 5 13 0 13 C-5 13 -9.5 10 -10 4 C-10.5 -2 -6 -4 -5 -9 C-2 -6 -1 -4 -1 -2 C1 -6 0.5 -11 0 -15Z" fill="#ff7a1a" stroke="${O}" stroke-width="2.2" stroke-linejoin="round"/>` +
    `<path d="M0 -2 C2 1 6 3 5.5 7 C5 10.2 3 11.5 0 11.5 C-3 11.5 -5.5 9.6 -5.5 6.8 C-5.5 4 -3 2.6 -2.4 0 C-1.4 1.4 -0.8 2.6 -0.6 4 C0.6 2 0.6 0 0 -2Z" fill="#ffd34d"/>` +
    `<path d="M-6.5 3 C-6.5 0.5 -5 -1 -4 -2.5" fill="none" stroke="#fff4dc" stroke-width="1.6" stroke-linecap="round" opacity=".85"/></g></g>`;
  A.burst = () => {
    let pts = '';
    for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, r = i % 2 ? 15 : 29; pts += `${f1(Math.cos(a) * r)},${f1(Math.sin(a) * r - 6)} `; }
    return `<polygon points="${pts.trim()}" fill="#ffd34d" stroke="#ff8a1f" stroke-width="2.4" stroke-linejoin="round"/>`;
  };
  // locandina vintage generata: raggiera colorata, nome della fiera, nastro con città e date
  A.convPoster = (c) => {
    const hue = c.hue != null ? c.hue : IM.hash(c.id) % 360;
    const bg = `hsl(${hue} 60% 45%)`, bg2 = `hsl(${hue} 66% 35%)`;
    let rays = '';
    for (let i = 0; i < 20; i++) { const a0 = (i * Math.PI) / 10, a1 = a0 + Math.PI / 10; rays += `<path d="M160 205 L${f1(160 + Math.cos(a0) * 420)} ${f1(205 + Math.sin(a0) * 420)} L${f1(160 + Math.cos(a1) * 420)} ${f1(205 + Math.sin(a1) * 420)}Z" fill="${i % 2 ? bg2 : bg}"/>`; }
    const name = IM.esc(c.name), fit = c.name.length > 15 ? ` textLength="276" lengthAdjust="spacingAndGlyphs"` : '';
    const star = (x, y) => `<path transform="translate(${x} ${y})" d="M0 -8 L2.4 -2.4 L8 -2.4 L3.5 1.2 L5.2 7 L0 3.6 L-5.2 7 L-3.5 1.2 L-8 -2.4 L-2.4 -2.4Z" fill="#ffd34d" stroke="${O}" stroke-width="1.4" stroke-linejoin="round"/>`;
    return `<svg class="poster-svg" viewBox="0 0 320 190" aria-hidden="true"><rect width="320" height="190" fill="${bg}"/>${rays}` +
      `<rect x="9" y="9" width="302" height="172" rx="12" fill="none" stroke="#fff4dc" stroke-width="3"/><rect x="15" y="15" width="290" height="160" rx="9" fill="none" stroke="#fff4dc" stroke-width="1.4" stroke-dasharray="5 5"/>` +
      `${star(34, 40)}${star(286, 40)}<text x="160" y="44" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="13" letter-spacing="3" fill="#fff4dc">TATTOO CONVENTION</text>` +
      `<text x="160" y="96" text-anchor="middle" font-family="'Pirata One', serif" font-size="${c.name.length > 22 ? 34 : 42}"${fit} fill="#fff4dc" stroke="${O}" stroke-width="6" paint-order="stroke" stroke-linejoin="round">${name}</text>` +
      `<path d="M26 116 H294 L281 133 L294 150 H26 L39 133Z" fill="#fff4dc" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>` +
      `<text x="160" y="139" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="16" fill="${O}">${IM.esc(c.city)} · ${IM.esc(IM.fmtRange(c.start, c.end))}</text>` +
      `<text x="160" y="169" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="600" font-size="11" fill="#fff4dc">${IM.esc(c.venue)}</text></svg>`;
  };

  const chestRays = () => `<g class="chest-rays">${Array.from({ length: 12 }, (_, i) => `<path d="M80 70 L${f1(80 + 90 * Math.cos(i * Math.PI / 6))} ${f1(70 + 90 * Math.sin(i * Math.PI / 6))} L${f1(80 + 90 * Math.cos(i * Math.PI / 6 + 0.18))} ${f1(70 + 90 * Math.sin(i * Math.PI / 6 + 0.18))}Z" fill="#ffd34d" opacity=".55"/>`).join('')}</g>`;
  // i raggi anche da soli, per il forziere da aprire: lì girano dietro al forziere (vedi .chest-rays-w)
  A.chestRays = () => `<svg class="chest-rays-svg" viewBox="0 0 160 150" aria-hidden="true">${chestRays()}</svg>`;
  A.chest = (rays = true) => `<svg class="chest-svg" viewBox="0 0 160 150" aria-hidden="true">${rays ? chestRays() : ''}
    <ellipse cx="80" cy="134" rx="62" ry="8" fill="#000" opacity=".18"/>
    <g class="chest-coins"><ellipse cx="62" cy="66" rx="12" ry="6" fill="#ffd34d" stroke="${O}" stroke-width="3"/><ellipse cx="84" cy="62" rx="12" ry="6" fill="#ffd34d" stroke="${O}" stroke-width="3"/><ellipse cx="102" cy="67" rx="12" ry="6" fill="#ffd34d" stroke="${O}" stroke-width="3"/><path d="M74 54 l4 -6 4 6 -4 6z" fill="#7dd6ff" stroke="${O}" stroke-width="2.2"/></g>
    <g class="chest-body"><rect x="20" y="66" width="120" height="64" rx="8" fill="#9b5e2e" stroke="${O}" stroke-width="5"/><path d="M28 84 H132 M28 106 H132" stroke="#7a4520" stroke-width="3"/><rect x="34" y="66" width="12" height="64" fill="#f2b632" stroke="${O}" stroke-width="4"/><rect x="114" y="66" width="12" height="64" fill="#f2b632" stroke="${O}" stroke-width="4"/><rect x="68" y="74" width="24" height="28" rx="5" fill="#f2b632" stroke="${O}" stroke-width="4"/><path d="M80 82 v8" stroke="${O}" stroke-width="4" stroke-linecap="round"/></g>
    <g class="chest-lid"><path d="M20 68 C20 30 140 30 140 68Z" fill="#b06b35" stroke="${O}" stroke-width="5" stroke-linejoin="round"/><path d="M34 66 C34 40 46 36 46 36 M114 36 C114 36 126 40 126 66" fill="none" stroke="${O}" stroke-width="3"/><path d="M34 67 C35 44 40 38 46 35 L46 67Z M126 67 C125 44 120 38 114 35 L114 67Z" fill="#f2b632" stroke="${O}" stroke-width="4" stroke-linejoin="round"/><path d="M50 48 C60 42 72 40 82 40" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".45"/></g>
  </svg>`;

  A.compass = () => `<svg viewBox="-40 -40 80 80" aria-hidden="true"><circle r="36" fill="#f6ecd2" stroke="${O}" stroke-width="3.5"/><circle r="29" fill="none" stroke="${O}" stroke-width="1.2" stroke-dasharray="2 3"/>` +
    [0, 90, 180, 270].map((a) => `<g transform="rotate(${a})"><path d="M0 -31 L6 0 L0 0Z" fill="${a === 0 ? '#d23b2b' : O}"/><path d="M0 -31 L-6 0 L0 0Z" fill="${a === 0 ? '#ff7a6b' : '#f6ecd2'}" stroke="${O}" stroke-width="1.5" stroke-linejoin="round"/></g>`).join('') +
    [45, 135, 225, 315].map((a) => `<g transform="rotate(${a})"><path d="M0 -19 L3.5 0 L-3.5 0Z" fill="#f2b632" stroke="${O}" stroke-width="1.4" stroke-linejoin="round"/></g>`).join('') +
    `<circle r="4" fill="#f2b632" stroke="${O}" stroke-width="2"/><text y="-21" text-anchor="middle" font-family="Pirata One, serif" font-size="9" fill="#f6ecd2" dy="0">N</text></svg>`;

  // moneta che gira: gira il contenitore, non il disegno
  A.coinSpin = () => `<i class="coin-spin" aria-hidden="true">${A.coin()}</i>`;
  A.coin = () => `<svg class="coin-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#ffd34d" stroke="${O}" stroke-width="2.4"/><circle cx="12" cy="12" r="6.3" fill="none" stroke="#c98a12" stroke-width="1.6"/><path d="M10 9.5 L14 9.5 M12 8 V16 M10 14.5 H14" stroke="#c98a12" stroke-width="1.6" stroke-linecap="round"/></svg>`;

  A.logo = () => `<svg class="logo-svg" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#ff7a1a" stroke="${O}" stroke-width="3"/><path d="M20 7 L24 20 L20 33 L16 20Z" fill="#f6ecd2" stroke="${O}" stroke-width="2" stroke-linejoin="round"/><path d="M20 7 L24 20 H16Z" fill="#d23b2b" stroke="${O}" stroke-width="2" stroke-linejoin="round"/><circle cx="20" cy="20" r="2.6" fill="${O}"/></svg>`;
})(window.IM);
