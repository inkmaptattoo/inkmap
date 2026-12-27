/* InkyRoad — mappa pergamena interattiva in SVG
   Pan/zoom (mouse, rotella, pinch), cluster dei puntini, nave pirata che naviga, rotte tratteggiate dei guest.
   Gli elementi "pin" restano della stessa dimensione a ogni zoom grazie a --inv = 1/k. */
'use strict';
(function (IM) {
  const G = IM.geo;
  const M = IM.map = {};
  const O = '#2b1a10';
  const RM = window.matchMedia('(prefers-reduced-motion: reduce)');

  let host, stage, svg, world, L = {}, W = 800, H = 600;
  // Lo "stage" contiene la mappa ed è più grande della vista di PAD pixel per lato: durante trascinamento e pinch
  // si sposta con una trasformazione CSS (la esegue la GPU, senza ridisegnare l'SVG) e si ridisegna davvero
  // solo a gesto finito o quando il margine già disegnato sta per finire.
  let PAD = 0, PADV = 0, padOn = true, stageMoved = false, lastInv = '';
  // Il margine serve ai gesti; durante i voli la mappa si ridisegna comunque a ogni fotogramma e il margine
  // raddoppierebbe il lavoro (misurato: 31 ms invece di 13 a fotogramma), quindi lì si toglie.
  const setStage = () => {
    PAD = padOn ? PADV : 0;
    stage.style.cssText = `left:${-PAD}px;top:${-PAD}px;width:${W + 2 * PAD}px;height:${H + 2 * PAD}px;transform-origin:${PAD}px ${PAD}px`;
    stageMoved = false;
  };
  const setPad = (on) => { if (on !== padOn) { padOn = on; setStage(); } };
  const rend = { x: 0, y: 0, k: 1 }; // la vista che l'SVG mostra davvero in questo momento
  const cam = { x: G.W / 2, y: G.H / 2, k: 1 };
  let k0 = 1;
  let insets = { l: 0, t: 0, r: 0, b: 0 };
  let animId = 0, inertiaId = 0, voyage = 0;
  let lastClusterK = 0, lastCX = 0, lastCY = 0;
  const BUB_REL = 3.6; // da questo zoom in su i puntini mostrano la bolla con la foto del tatuatore
  let shownBub = new Set(), lastSel = null;
  let studios = [], selectedId = null, flashId = null;
  const proj = new Map();
  let ship = null, shipPos = G.project(39.6, 11.2), shipFacing = 1;
  let tourState = null;
  let H_ = {};
  const PIN = (x, y, inner, attrs = '') => `<g class="pin" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" ${attrs}><g class="inv">${inner}</g></g>`;

  M.cam = cam;
  M.rel = () => cam.k / k0;

  /* ---------- costruzione ---------- */
  // Tratteggio dei Paesi esteri: righe vere in un solo tracciato. Con un <pattern> il ridisegno della mappa
  // costava il doppio (misurato sull'iMac: 103 ms contro 50) e zoomando la mappa andava a scatti.
  const hatchPath = () => {
    const a = 35 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), X0 = -200, X1 = 1380, Y0 = -180, Y1 = 1390;
    const q = [[X0, Y0], [X1, Y0], [X0, Y1], [X1, Y1]], n = q.map(([x, y]) => x * c + y * s), t = q.map(([x, y]) => y * c - x * s);
    const t0 = Math.min(...t), t1 = Math.max(...t); let d = '';
    for (let o = Math.floor(Math.min(...n) / 7) * 7; o < Math.max(...n); o += 7) d += `M${(o * c - t0 * s).toFixed(1)} ${(o * s + t0 * c).toFixed(1)}L${(o * c - t1 * s).toFixed(1)} ${(o * s + t1 * c).toFixed(1)}`;
    return d;
  };
  M.init = (el, handlers) => {
    host = el; H_ = handlers || {};
    const landPaths = [G.ITALY, G.SICILY, G.SARDINIA, G.ELBA].map((p) => G.smoothPath(p));
    const foreignPaths = [G.EUROPE, G.CORSICA, G.AFRICA].map((p) => G.smoothPath(p, true, 0.35));
    const islands = G.SMALL_ISLANDS.map(([la, lo, rr]) => { const p = G.project(la, lo); return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${(rr * 100).toFixed(1)}"/>`; }).join('');
    M.paths = { land: landPaths, foreign: foreignPaths, islands };

    const all = landPaths.concat(foreignPaths);
    const glow = (w, o) => all.map((d) => `<path d="${d}" fill="none" stroke="#eaf7ee" stroke-opacity="${o}" stroke-width="${w}" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`).join('');

    const r = IM.rng('waves');
    const polys = [G.ITALY, G.SICILY, G.SARDINIA, G.CORSICA, G.EUROPE, G.AFRICA].map((p) => p.map(([la, lo]) => G.project(la, lo)));
    const inLand = (x, y) => polys.some((P) => {
      let c = false;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        if ((P[i].y > y) !== (P[j].y > y) && x < (P[j].x - P[i].x) * (y - P[i].y) / (P[j].y - P[i].y) + P[i].x) c = !c;
      }
      return c;
    });
    M.inLand = inLand;
    let waves = '';
    for (let gy = 70; gy < 1230; gy += 64) {
      for (let gx = 60; gx < 1090; gx += 74) {
        const x = gx + (r() - 0.5) * 40, y = gy + (r() - 0.5) * 30;
        if (r() < 0.5 || inLand(x, y) || inLand(x - 18, y) || inLand(x + 18, y)) continue;
        r(); // (stesso numero di estrazioni di prima: le onde restano negli stessi punti)
        waves += PIN(x, y, '<path class="wv" d="M-10 0 q5 -5.5 10 0 q5 -5.5 10 0"/>');
      }
    }

    const deco = G.MOUNTAINS.map(([la, lo]) => { const p = G.project(la, lo); return PIN(p.x, p.y, IM.art.mountain(), 'class-x="m"'); }).join('') +
      G.FORESTS.map(([la, lo]) => { const p = G.project(la, lo); return PIN(p.x, p.y, IM.art.forest()); }).join('') +
      G.VOLCANOES.map((v) => { const p = G.project(v.lat, v.lon); return PIN(p.x, p.y, IM.art.volcano()); }).join('');

    const creatures = G.CREATURES.map((c) => { const p = G.project(c.lat, c.lon); return PIN(p.x, p.y, IM.art[c.kind](), `data-act="creature" data-id="${c.kind}"`); }).join('');
    const seaLabels = G.SEA_LABELS.map((s) => { const p = G.project(s.lat, s.lon); return PIN(p.x, p.y, `<text class="sea-lbl${s.ghost ? ' ghost' : ''}" transform="rotate(${s.rot})" font-size="${s.size}">${s.text}</text>`); }).join('');
    const foreignLabels = G.FOREIGN_LABELS.map((s) => { const p = G.project(s.lat, s.lon); return PIN(p.x, p.y, `<text class="fr-lbl">${s.text}</text>`); }).join('');
    const regions = G.REGIONS.map((rg) => { const p = G.project(rg.lab[0], rg.lab[1]); return `<g class="pin rg" data-act="region" data-id="${rg.id}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><g class="inv"><text class="rg-lbl">${IM.esc(rg.name)}</text><text class="rg-count" y="13"></text></g></g>`; }).join('');
    const cities = G.CITIES.map((c) => { const p = G.project(c.lat, c.lon); return `<g class="pin city t${c.tier}" data-c="${IM.esc(c.name)}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><g class="inv">${IM.art.castle(c.tier === 1)}<text class="city-lbl" y="17">${IM.esc(c.name)}</text></g></g>`; }).join('');

    const rivers = G.RIVERS.map((rv) => `<path d="${G.smoothPath(rv, false)}" class="river" vector-effect="non-scaling-stroke"/>`).join('');
    const lakes = G.LAKES.map((lk) => `<path d="${G.smoothPath(lk)}" class="lake" vector-effect="non-scaling-stroke"/>`).join('');

    host.innerHTML = `<div id="map-stage">
      <svg id="mapsvg" class="mapsvg z1" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <clipPath id="imLandClip">${landPaths.map((d) => `<path d="${d}"/>`).join('')}</clipPath>
          <clipPath id="imForeignClip">${foreignPaths.map((d) => `<path d="${d}"/>`).join('')}</clipPath>

          <clipPath id="imAv15"><circle r="15"/></clipPath>
        </defs>
        <g id="world">
          <g id="L-waves">${waves}</g>
          <g id="L-glow">${glow(34, 0.16)}${glow(20, 0.22)}${glow(9, 0.35)}</g>
          <g id="L-foreign">
            ${foreignPaths.map((d) => `<path d="${d}" class="foreign"/>`).join('')}
            <g clip-path="url(#imForeignClip)"><path class="hatch" d="${hatchPath()}"/></g>
            ${foreignPaths.map((d) => `<path d="${d}" class="foreign-line" vector-effect="non-scaling-stroke"/>`).join('')}
          </g>
          <g id="L-land">
            ${landPaths.map((d) => `<path d="${d}" class="land"/>`).join('')}
            <g class="islands">${islands}</g>
            <g clip-path="url(#imLandClip)">${landPaths.map((d) => `<path d="${d}" class="land-edge" vector-effect="non-scaling-stroke"/>`).join('')}</g>
            ${landPaths.map((d) => `<path d="${d}" class="land-line" vector-effect="non-scaling-stroke"/>`).join('')}
            ${lakes}${rivers}
          </g>
          <g id="L-deco">${deco}</g>
          <g id="L-creatures">${creatures}</g>
          <g id="L-labels">${seaLabels}${foreignLabels}</g>
          <g id="L-names"></g>
          <g id="L-cities">${cities}</g>
          <g id="L-towns"></g>
          <g id="L-regions">${regions}</g>
          <g id="L-tour"></g>
          <g id="L-wake"></g>
          <g id="L-isle"></g>
          <g id="L-bay"></g>
          <g id="L-extras"></g>
          <g id="L-conv"></g>
          <g id="L-user"></g>
          <g id="L-markers"></g>
          <g id="L-convtop"></g>
          <g id="L-tourstops"></g>
          <g id="L-fx"></g>
          <g id="L-ship"></g>
        </g>
      </svg></div>`;
    stage = host.firstElementChild;
    svg = stage.querySelector('svg');
    world = svg.querySelector('#world');
    ['tour', 'wake', 'isle', 'bay', 'extras', 'conv', 'user', 'markers', 'names', 'towns', 'convtop', 'tourstops', 'fx', 'ship', 'regions'].forEach((n) => { L[n] = svg.querySelector('#L-' + n); });

    L.ship.innerHTML = `<g id="ship" data-act="ship" transform="translate(${shipPos.x} ${shipPos.y})"><g class="inv"><g transform="translate(34 12)"><g class="ship-flip">${IM.art.ship()}</g></g></g></g>`;
    ship = L.ship.firstChild;

    bindInput();
    M.resize();
    window.addEventListener('resize', () => M.resize());
  };

  /* ---------- camera ---------- */
  const vc = () => ({ x: insets.l + (W - insets.l - insets.r) / 2, y: insets.t + (H - insets.t - insets.b) / 2 });
  const homeFit = () => {
    const a = G.project(47.15, 6.6), b = G.project(36.55, 18.6);
    const vw = Math.max(120, W - insets.l - insets.r), vh = Math.max(120, H - insets.t - insets.b);
    const k = Math.min(vw / (b.x - a.x), vh / (b.y - a.y)) * 0.96;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, k };
  };
  // K_MAX: pixel per unità di mappa al massimo ingrandimento (1 unità = 1,1 km). Con 60 due paesi a 1 km sono ben separati
  const K_MAX = 60;
  const kLimits = () => [k0 * 0.75, Math.max(k0 * 34, K_MAX)];

  let applyQueued = false;
  const apply = () => {
    if (!world) return;
    const c = vc();
    if (stageMoved) { stage.style.transform = ''; stageMoved = false; }
    rend.x = cam.x; rend.y = cam.y; rend.k = cam.k;
    const tx = c.x - cam.x * cam.k + PAD, ty = c.y - cam.y * cam.k + PAD;
    world.setAttribute('transform', `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${cam.k.toFixed(5)})`);
    // --inv tiene costanti le dimensioni dei segnaposto: cambiarlo ricalcola lo stile di tutta la mappa, quindi solo se serve
    const inv = (1 / cam.k).toFixed(5);
    if (inv !== lastInv) { svg.style.setProperty('--inv', inv); lastInv = inv; }
    const rel = cam.k / k0;
    svg.classList.toggle('z1', rel < 1.7);
    svg.classList.toggle('z2', rel >= 1.7 && rel < 3.6);
    svg.classList.toggle('z3', rel >= 3.6);
    svg.classList.toggle('z4', rel >= 5.2);
    // ridisegna i puntini quando lo zoom cambia, o dopo uno spostamento ampio (le bolle con le foto seguono la vista)
    // durante un volo della camera si ridisegnano meno spesso (l'ultimo fotogramma li rimette a posto)
    const flying = animId !== 0;
    if (!lastClusterK || Math.abs(Math.log(cam.k / lastClusterK)) > (flying ? 0.3 : 0.09) || (rel >= BUB_REL && Math.hypot(cam.x - lastCX, cam.y - lastCY) * cam.k > (flying ? 420 : 140))) renderMarkers();
    if (!flying) renderNames();
    H_.camera && H_.camera(cam, rel);
  };
  const queue = () => { if (applyQueued) return; applyQueued = true; requestAnimationFrame(() => { applyQueued = false; apply(); }); };
  // fotogramma di un gesto: sposta e scala lo stage rispetto alla vista disegnata (rend), senza toccare l'SVG
  let gQueued = false;
  // fly: durante un volo della camera la mappa si può ingrandire di più prima di ridisegnarla (si muove veloce,
  // non si nota) e all'arrivo si ridisegna nitida: così si ridipinge 2–3 volte invece che 5–6
  const gFrame = (fly) => {
    gQueued = false;
    if (!world) return;
    if (!padOn) { setPad(true); apply(); return; } // un volo appena interrotto: si rimette il margine
    const r = cam.k / rend.k, c = vc();
    const Tx = c.x * (1 - r) + (rend.x - cam.x) * cam.k, Ty = c.y * (1 - r) + (rend.y - cam.y) * cam.k;
    // il margine disegnato copre ancora tutta la vista? e l'ingrandimento non sgrana troppo? altrimenti si ridisegna
    const covered = Tx - r * PAD <= 0 && Ty - r * PAD <= 0 && Tx + r * (W + PAD) >= W && Ty + r * (H + PAD) >= H;
    // ogni ridisegno a metà gesto è uno scatto: meglio una mappa un po' morbida per un attimo, nitida appena ci si ferma
    if (!covered || r < 0.5 || r > (fly === true ? 3 : 2.6)) { apply(); return; }
    if (r === 1 && Tx === 0 && Ty === 0) { if (stageMoved) { stage.style.transform = ''; stageMoved = false; } return; }
    stage.style.transform = `translate(${Tx.toFixed(1)}px,${Ty.toFixed(1)}px) scale(${r.toFixed(5)})`;
    stageMoved = true;
  };
  const gQueue = () => { if (gQueued) return; gQueued = true; requestAnimationFrame(gFrame); };
  // a gesto finito: si ridisegna una volta sola, nella posizione giusta
  const gEnd = () => { if (stageMoved || rend.x !== cam.x || rend.y !== cam.y || rend.k !== cam.k) apply(); };
  const clampCam = () => {
    const [a, b] = kLimits();
    cam.k = IM.clamp(cam.k, a, b);
    cam.x = IM.clamp(cam.x, G.bounds.x0, G.bounds.x1);
    cam.y = IM.clamp(cam.y, G.bounds.y0, G.bounds.y1);
  };

  M.resize = () => {
    if (!host) return;
    const rel = k0 ? cam.k / k0 : 1;
    const first = !W || W === 800;
    W = host.clientWidth || innerWidth; H = host.clientHeight || innerHeight;
    PADV = Math.round(IM.clamp(Math.max(W, H) * 0.45, 160, 700));
    setStage();
    const h = homeFit();
    k0 = h.k;
    if (first && !M._started) { cam.x = h.x; cam.y = h.y; cam.k = h.k; }
    else cam.k = k0 * rel;
    clampCam(); apply();
  };
  M.setInsets = (ins) => {
    const nx = Object.assign({ l: 0, t: 0, r: 0, b: 0 }, ins);
    // il pannello chiama questa funzione a ogni ridisegno: se i margini non cambiano, la mappa resta com'è
    // (prima ogni tocco nel pannello ridisegnava anche la mappa intera)
    if (insets && nx.l === insets.l && nx.t === insets.t && nx.r === insets.r && nx.b === insets.b) return;
    insets = nx;
    const rel = cam.k / k0;
    k0 = homeFit().k;
    cam.k = k0 * rel;
    clampCam(); apply();
  };

  let animRes = null; // chi aspetta la fine del volo in corso
  const stopAnim = () => {
    if (animId) cancelAnimationFrame(animId); animId = 0;
    if (inertiaId) cancelAnimationFrame(inertiaId); inertiaId = 0;
    // Un volo interrotto (un tocco sulla mappa, un altro volo) finisce comunque, con false: chi lo aspettava
    // va avanti. Prima restava in sospeso per sempre: la nave dondolava all'infinito e la scia restava sulla mappa.
    if (animRes) { const r = animRes; animRes = null; r(false); }
  };
  const animateCam = (to, dur, hop, onFrame) => new Promise((res) => {
    stopAnim();
    animRes = res;
    const from = { x: cam.x, y: cam.y, k: cam.k };
    if (RM.matches || dur <= 0) { animRes = null; Object.assign(cam, to); clampCam(); apply(); onFrame && onFrame(1); return res(true); }
    const lk0 = Math.log(from.k), lk1 = Math.log(to.k);
    const distPx = Math.hypot(to.x - from.x, to.y - from.y) * Math.min(from.k, to.k);
    const hopAmt = hop ? Math.min(1.1, distPx / 1100) : 0;
    const t0 = performance.now();
    const frame = (now) => {
      const t = IM.clamp((now - t0) / dur, 0, 1), e = IM.ease(t);
      cam.x = IM.lerp(from.x, to.x, e); cam.y = IM.lerp(from.y, to.y, e);
      cam.k = Math.exp(IM.lerp(lk0, lk1, e) - hopAmt * Math.sin(Math.PI * e));
      onFrame && onFrame(e, t);
      animId = t < 1 ? requestAnimationFrame(frame) : 0;
      // mentre vola si sposta lo strato già disegnato (lavoro della GPU), come col dito: la mappa si ridisegna
      // solo quando lo zoom è cambiato molto o il margine non copre più la vista; all'arrivo, una volta sola
      if (animId) gFrame(true); else { setPad(true); apply(); }
      if (!animId) { animRes = null; res(true); }
    };
    animId = requestAnimationFrame(frame);
  });

  const toXY = (p) => (p.x != null ? p : G.project(p.lat, p.lon));
  M.flyTo = (p, rel, opts = {}) => {
    const q = toXY(p);
    const k = rel ? k0 * rel : cam.k;
    const dist = Math.hypot(q.x - cam.x, q.y - cam.y) * cam.k;
    return animateCam({ x: q.x, y: q.y, k: IM.clamp(k, ...kLimits()) }, opts.dur || IM.clamp(500 + dist * 0.5, 600, 1500), opts.hop !== false);
  };
  const fitBox = (x0, y0, x1, y1, padPx = 50, maxRel = 9, min = 10) => {
    const vw = Math.max(100, W - insets.l - insets.r - padPx * 2), vh = Math.max(100, H - insets.t - insets.b - padPx * 2);
    const k = Math.min(vw / Math.max(min, x1 - x0), vh / Math.max(min, y1 - y0), k0 * maxRel);
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, k: IM.clamp(k, ...kLimits()) };
  };
  M.fitPoints = (pts, opts = {}) => {
    const P = pts.map(toXY);
    const xs = P.map((p) => p.x), ys = P.map((p) => p.y);
    const to = fitBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), opts.pad || 60, opts.maxRel || 6);
    return animateCam(to, opts.dur || 1000, opts.hop !== false);
  };
  M.focusRegion = (id) => {
    const rg = G.regionById(id); if (!rg) return Promise.resolve();
    const a = G.project(rg.bb[2], rg.bb[1]), b = G.project(rg.bb[0], rg.bb[3]);
    return animateCam(fitBox(a.x, a.y, b.x, b.y, 30, 7), 1100, true);
  };
  M.home = () => animateCam(homeFit(), 1000, false);
  M.zoomBy = (f) => {
    const [a, b] = kLimits();
    return animateCam({ x: cam.x, y: cam.y, k: IM.clamp(cam.k * f, a, b) }, 350, false);
  };
  M.screenOf = (lat, lon) => {
    const p = G.project(lat, lon), c = vc(), rect = host.getBoundingClientRect();
    return { x: rect.left + c.x + (p.x - cam.x) * cam.k, y: rect.top + c.y + (p.y - cam.y) * cam.k };
  };
  M.centerLatLon = () => G.unproject(cam.x, cam.y);

  /* ---------- input ---------- */
  function bindInput() {
    const ptrs = new Map();
    let pan = null, pinch = null, moved = 0, samples = [];
    const toWorld = (sx, sy) => { const c = vc(); return { x: cam.x + (sx - c.x) / cam.k, y: cam.y + (sy - c.y) / cam.k }; };
    // coordinate rispetto al riquadro fisso della mappa (non all'SVG, che durante i gesti si muove)
    const local = (e) => { const r = host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const zoomAt = (sx, sy, newK) => {
      const [a, b] = kLimits(); newK = IM.clamp(newK, a, b);
      const w = toWorld(sx, sy), c = vc();
      cam.k = newK; cam.x = w.x - (sx - c.x) / newK; cam.y = w.y - (sy - c.y) / newK;
      clampCam(); queue();
    };
    M._zoomAt = zoomAt;

    // passaggio del mouse su un puntino o sulla sua bolla: anteprima dello studio (solo mouse)
    let hovId = null;
    svg.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse' || ptrs.size) return;
      const el = e.target.closest('[data-act="studio"]'); const id = el ? el.dataset.id : null;
      if (id === hovId) return;
      hovId = id;
      if (id) H_.hover && H_.hover(id, el); else H_.unhover && H_.unhover();
    });
    svg.addEventListener('pointerleave', () => { if (hovId) { hovId = null; H_.unhover && H_.unhover(); } });

    svg.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (hovId) { hovId = null; H_.unhover && H_.unhover(true); }
      stopAnim();
      const p = local(e);
      ptrs.set(e.pointerId, p);
      if (ptrs.size === 1) { pan = { sx: p.x, sy: p.y, cx: cam.x, cy: cam.y }; moved = 0; samples = [{ x: p.x, y: p.y, t: performance.now() }]; }
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: cam.k, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
        pinch.w = toWorld(pinch.mid.x, pinch.mid.y);
        pan = null;
      }
      if (e.pointerType === 'mouse') host.classList.add('grabbing');
    });
    window.addEventListener('pointermove', (e) => {
      if (!ptrs.has(e.pointerId)) return;
      const p = local(e);
      ptrs.set(e.pointerId, p);
      if (pinch && ptrs.size >= 2) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const [lo, hi] = kLimits();
        cam.k = IM.clamp(pinch.k * d / pinch.d, lo, hi);
        const c = vc();
        cam.x = pinch.w.x - (mid.x - c.x) / cam.k; cam.y = pinch.w.y - (mid.y - c.y) / cam.k;
        moved = 99; clampCam(); gQueue();
      } else if (pan) {
        const dx = p.x - pan.sx, dy = p.y - pan.sy;
        moved = Math.max(moved, Math.hypot(dx, dy));
        if (moved > 4) {
          cam.x = pan.cx - dx / cam.k; cam.y = pan.cy - dy / cam.k;
          clampCam(); gQueue();
          samples.push({ x: p.x, y: p.y, t: performance.now() });
          if (samples.length > 6) samples.shift();
        }
      }
    });
    const up = (e) => {
      if (!ptrs.has(e.pointerId)) return;
      ptrs.delete(e.pointerId);
      if (ptrs.size === 1 && pinch) {
        pinch = null; const p = [...ptrs.values()][0];
        pan = { sx: p.x, sy: p.y, cx: cam.x, cy: cam.y }; samples = [];
      }
      if (ptrs.size === 0) {
        host.classList.remove('grabbing');
        if (pan && moved > 4 && samples.length > 1 && !RM.matches) {
          const a = samples[0], b = samples[samples.length - 1], dt = Math.max(16, b.t - a.t);
          let vx = (b.x - a.x) / dt * 16, vy = (b.y - a.y) / dt * 16;
          if (performance.now() - b.t < 80 && Math.hypot(vx, vy) > 2) {
            const step = () => {
              vx *= 0.92; vy *= 0.92;
              cam.x -= vx / cam.k; cam.y -= vy / cam.k; clampCam();
              if (Math.hypot(vx, vy) > 0.4) { gFrame(); inertiaId = requestAnimationFrame(step); } else { inertiaId = 0; gEnd(); }
            };
            inertiaId = requestAnimationFrame(step);
          }
        }
        if (!inertiaId) gEnd();
        pan = null; pinch = null;
        if (moved > 6) { svg.dataset.drag = '1'; setTimeout(() => { delete svg.dataset.drag; }, 60); }
      }
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);

    // rotella e pinch del trackpad: come col dito si muove lo stage, e si ridisegna appena la rotella si ferma
    let wheelT = 0;
    svg.addEventListener('wheel', (e) => {
      e.preventDefault(); stopAnim();
      const p = local(e);
      let dy = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      const f = Math.exp(-dy * (e.ctrlKey ? 0.012 : 0.0022));
      const [a, b] = kLimits(), nk = IM.clamp(cam.k * f, a, b);
      const w = toWorld(p.x, p.y), c = vc();
      cam.k = nk; cam.x = w.x - (p.x - c.x) / nk; cam.y = w.y - (p.y - c.y) / nk;
      clampCam(); gQueue();
      clearTimeout(wheelT); wheelT = setTimeout(gEnd, 220);
    }, { passive: false });

    svg.addEventListener('dblclick', (e) => {
      e.preventDefault();
      const p = local(e); const w = toWorld(p.x, p.y);
      const c = vc(); const nk = IM.clamp(cam.k * 2.2, ...kLimits());
      animateCam({ x: w.x - (p.x - c.x) / nk, y: w.y - (p.y - c.y) / nk, k: nk }, 380, false);
    });

    svg.addEventListener('click', (e) => {
      if (svg.dataset.drag) return;
      const el = e.target.closest('[data-act]');
      if (!el) { H_.background && H_.background(e); return; }
      const act = el.dataset.act, id = el.dataset.id;
      if (act === 'cluster') {
        const ids = id.split(',');
        const pts = ids.map((i) => proj.get(i)).filter(Boolean);
        const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
        const kMax = kLimits()[1], x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        IM.sfx('pop');
        // così vicini che neanche al massimo ingrandimento si dividono: si apre l'elenco
        if (Math.max(x1 - x0, y1 - y0) * kMax < clusterPx(kMax) || cam.k >= kMax * 0.98) { H_.group && H_.group(ids); return; }
        const to = fitBox(x0, y0, x1, y1, 80, 999, 0.5);
        to.k = Math.min(kMax, Math.max(to.k, cam.k * 2));
        animateCam(to, 600, false);
        return;
      }
      const fn = H_[act];
      if (fn) fn(id, e, el);
    });
  }

  /* ---------- bolle con la foto del tatuatore e il nome dello studio ---------- */
  const avCache = new Map();
  const avatarAt = (seed, cx, cy) => {
    let inner = avCache.get(seed);
    if (!inner) { inner = IM.art.avatar(seed).replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, ''); avCache.set(seed, inner); }
    return `<g transform="translate(${cx} ${cy})"><g clip-path="url(#imAv15)"><g transform="translate(-15 -15) scale(.46875)">${inner}</g></g><circle r="15" fill="none" stroke="${O}" stroke-width="2.6"/></g>`;
  };
  const measure = (() => {
    const ctx = document.createElement('canvas').getContext('2d'); const cache = new Map();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { cache.clear(); lastClusterK = 0; if (svg) apply(); });
    return (txt, font) => { const k = font + '|' + txt; if (!cache.has(k)) { ctx.font = font; cache.set(k, ctx.measureText(txt).width); } return cache.get(k); };
  })();
  const bubbleGeom = (s) => {
    const info = (H_.bubble && H_.bubble(s)) || { seeds: [], sub: s.city };
    const name = s.name.length > 24 ? s.name.slice(0, 23) + '…' : s.name;
    const tw = Math.max(measure(name, "700 13px Fredoka, 'Trebuchet MS', sans-serif"), measure(info.sub, "500 11px Fredoka, 'Trebuchet MS', sans-serif"));
    return { info, name, w: Math.round(54 + tw + 14) };
  };
  // la bolla si appoggia sopra al puntino: coda in (0,0), corpo da y=-46 a y=-6
  const bubbleHTML = (g, fresh) => {
    const w = g.w, x0 = -w / 2, i = g.info, ax = x0 + 23;
    const d = `M${x0 + 20} -46 H${-x0 - 20} A20 20 0 0 1 ${-x0 - 20} -6 H7 L0 1 L-7 -6 H${x0 + 20} A20 20 0 0 1 ${x0 + 20} -46Z`;
    const face = i.seeds.length ? avatarAt(i.seeds[0], ax, -26) : `<circle cx="${ax}" cy="-26" r="15" fill="#f0dcae" stroke="${O}" stroke-width="2.6"/>`;
    const more = i.seeds.length > 1 ? `<g transform="translate(${ax + 12} -14)"><circle r="8.5" class="bub-more"/><text y="3.6" class="bub-more-t">+${i.seeds.length - 1}</text></g>` : '';
    const guest = i.guest ? `<g transform="translate(${ax - 13} -40)"><circle r="8.5" class="bub-guest"/><text y="4" class="bub-guest-t">⛵</text></g>` : '';
    return `<g class="bub${fresh ? ' fresh' : ''}"><path d="${d}" class="bub-sh" transform="translate(0 3)"/><path d="${d}" class="bub-bg"/>${face}${more}${guest}<text x="${x0 + 46}" y="-29" class="bub-name">${IM.esc(g.name)}</text><text x="${x0 + 46}" y="-14.5" class="bub-sub">${IM.esc(i.sub)}</text></g>`;
  };

  /* ---------- puntini e cluster ---------- */
  const markerHTML = (s, sel, bub, fresh, noLbl) => {
    const p = proj.get(s.id);
    // walk-in: oggi il puntino lampeggia con i cerchi rossi e la bandierina; nei prossimi giorni solo la bandierina
    const wk = IM.wk ? IM.wk.mark(s) : null;
    const amb = IM.qr ? IM.qr.lvl(s.id) : 0;
    const cls = 'pin mk' + (sel ? ' sel' : '') + (amb ? ' amb amb-' + amb : '') + (sel && fresh ? ' fresh' : '') + (s.id === flashId ? ' new' : '') + (s.chatEnabled ? ' chat' : '') + (bub ? ' has-bub' : '') + (wk ? ' wk-' + wk.state : '');
    const wkRings = wk && wk.state === 'now' ? `<g class="wk-rings"${sel ? ' transform="translate(0 -26)"' : ''}><circle class="wk-ring r1" r="12"/><circle class="wk-ring r2" r="12"/><circle class="wk-ring r3" r="12"/></g>` : '';
    const wkW = wk ? Math.round(wk.label.length * 6.3 + 30) : 0;
    const wkFlag = wk ? `<g class="wk-flag" transform="translate(${sel ? 15 : 13} ${sel ? -26 : 0})"><rect x="0" y="-9.5" width="${wkW}" height="19" rx="9.5"/><g transform="translate(11 0) scale(.56)">${IM.art.flame()}</g><text x="20" y="3.8">${IM.esc(wk.label)}</text></g>` : '';
    const inner = sel
      ? `<g class="mk-b"><ellipse cx="0" cy="1" rx="8" ry="3" fill="#000" opacity=".25"/><path class="pin-shape" d="M0 0 C-4 -10 -14 -15 -14 -26 A14 14 0 1 1 14 -26 C14 -15 4 -10 0 0Z"/><path d="M-5.5 -31.5 L5.5 -20.5 M5.5 -31.5 L-5.5 -20.5" stroke="${O}" stroke-width="3.4" stroke-linecap="round"/></g>${bub ? `<g transform="translate(0 -44)">${bubbleHTML(bub, fresh)}</g>` : `<text class="mk-lbl sel-lbl" y="-48">${IM.esc(s.name)}</text>`}`
      : `<g class="mk-b"><circle class="mk-halo" r="14"/><circle class="mk-dot" r="8.5"/><circle cx="-2.8" cy="-2.8" r="2.4" fill="#fff" opacity=".85"/></g>${bub ? `<g transform="translate(0 -13)">${bubbleHTML(bub, fresh)}</g>` : noLbl ? '' : `<text class="mk-lbl" y="-17">${IM.esc(s.name)}</text>`}`;
    // corona: lo studio ha vinto un contest negli ultimi 7 giorni
    const crown = IM.ct && IM.ct.crownOf(s.id) ? `<g class="mk-crown" transform="translate(${sel ? -13 : -10} ${sel ? -38 : -10})"><path d="M-8 5 L-6.5 -5 L-2.6 0 L0 -7 L2.6 0 L6.5 -5 L8 5 Z" fill="#ffd23f" stroke="#2b1a10" stroke-width="2.2" stroke-linejoin="round"/></g>` : '';
    // stellina: studio ambasciatore (porta clienti nell'app con il suo QR)
    const star = amb && !crown ? `<g class="mk-amb" transform="translate(${sel ? 12 : 9} ${sel ? -38 : -9})"><path d="M0 -7 L2 -2.3 7 -2 3.1 1.3 4.3 6.3 0 3.6 -4.3 6.3 -3.1 1.3 -7 -2 -2 -2.3Z"/></g>` : '';
    return `<g class="${cls}" data-act="studio" data-id="${s.id}" transform="translate(${p.x.toFixed(3)} ${p.y.toFixed(3)})"><g class="inv">${wkRings}${wkFlag}${inner}${crown}${star}</g></g>`;
  };
  const clusterHTML = (list) => {
    const x = list.reduce((a, s) => a + proj.get(s.id).x, 0) / list.length;
    const y = list.reduce((a, s) => a + proj.get(s.id).y, 0) / list.length;
    const r = 11 + Math.min(8, Math.log2(list.length) * 2.6);
    // se dentro al gruppo c'è un walk-in di oggi, anche il gruppo lampeggia e porta la fiammella
    const wk = IM.wk && list.some(IM.wk.isLive);
    const wkR = wk ? `<g class="wk-rings"><circle class="wk-ring r1" r="${r}"/><circle class="wk-ring r2" r="${r}"/><circle class="wk-ring r3" r="${r}"/></g>` : '';
    const wkB = wk ? `<g class="wk-badge" transform="translate(${(r * 0.78).toFixed(1)} ${(-r * 0.92).toFixed(1)}) scale(.62)"><circle r="14" fill="#fff4dc" stroke="#2b1a10" stroke-width="3"/><g transform="translate(0 1) scale(.78)">${IM.art.flame()}</g></g>` : '';
    return `<g class="pin cl${wk ? ' wk' : ''}" data-act="cluster" data-id="${list.map((s) => s.id).join(',')}" transform="translate(${x.toFixed(3)} ${y.toFixed(3)})"><g class="inv">${wkR}<g class="cl-b"><circle r="${r + 5}" class="cl-ring"/><circle r="${r}" class="cl-dot"/><text class="cl-n" y="5">${list.length}</text></g>${wkB}</g></g>`;
  };
  // sotto quanti pixel due puntini diventano un gruppo: da vicino meno, così i paesi accanto si dividono prima
  const clusterPx = (k) => { const rel = k / k0; return rel < 4 ? 30 : rel > 10 ? 24 : 30 - (rel - 4); };

  /* ---------- nomi dei paesi ----------
     1. renderTowns: il paese sotto ogni studio (e sotto ogni gruppo) che non sta in una città già disegnata;
     2. renderNames: tutti gli altri comuni, solo da vicino e solo quelli in vista. Quali ci stanno a ogni zoom
        è già scritto nei dati (js/paesi.js), quindi qui non ci sono conti pesanti: qualche decina di scritte,
        rifatte a gesto finito e mai durante un volo della camera. */
  const KNOWN = new Set(G.CITIES.map((c) => IM.norm(c.name)));
  const CITY = G.CITIES.map((c) => Object.assign(G.project(c.lat, c.lon), { w: c.name.length * 3.7 + 6 }));
  const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  let townsHTML = '', busy = [], named = new Set(), nBox = null, nDirty = true;
  function renderTowns(singles, clusters, bubs) {
    const k = cam.k, out = [], by = new Map(); busy = []; named = new Set();
    if (k / k0 >= BUB_REL) {
      // sotto il puntino; se lì c'è già qualcosa (un altro puntino, una bolla, una città), sopra; altrimenti niente
      const want = [], add = (...a) => want.push(a);
      const place = ([name, spots]) => {
        for (const [x, y, d, short] of spots) {
          const nm = short || name, w = nm.length * 6.7 + 8, sx = x * k, sy = y * k, r = { x0: sx - w / 2, x1: sx + w / 2, y0: sy + d - 11, y1: sy + d + 5 };
          if (busy.some((q) => hit(q, r)) || CITY.some((q) => hit({ x0: q.x * k - q.w, x1: q.x * k + q.w, y0: q.y * k - 8, y1: q.y * k + 21 }, r))) continue;
          busy.push(r); out.push({ name: nm, x, y, dy: d }); return;
        }
      };
      clusters.forEach((l) => {
        const x = l.reduce((a, s) => a + proj.get(s.id).x, 0) / l.length, y = l.reduce((a, s) => a + proj.get(s.id).y, 0) / l.length;
        const names = Array.from(new Set(l.map((s) => String(s.city || '').trim()).filter(Boolean)));
        names.forEach((n) => named.add(IM.norm(n)));
        busy.push({ x0: x * k - 24, x1: x * k + 24, y0: y * k - 24, y1: y * k + 24 });
        if (names.some((n) => !KNOWN.has(IM.norm(n)))) add(names.slice(0, 2).join(' · ') + (names.length > 2 ? ' +' + (names.length - 2) : ''), [0, 1].flatMap((cut) => {
          // se i due nomi non ci stanno: solo il primo e quanti altri, anche un po' di lato
          const sh = cut ? names[0] + (names.length > 1 ? ' +' + (names.length - 1) : '') : '', d = 26 / k;
          return [[x, y, 38, sh], [x, y, -30, sh]].concat(cut ? [[x + d, y, 38, sh], [x - d, y, 38, sh], [x + d, y, -30, sh], [x - d, y, -30, sh]] : []);
        }));
      });
      singles.forEach((s) => {
        const p = proj.get(s.id), n = String(s.city || '').trim(), key = IM.norm(n), g = bubs.get(s.id);
        busy.push({ x0: p.x * k - 14, x1: p.x * k + 14, y0: p.y * k - 14, y1: p.y * k + 14 });
        if (g) busy.push({ x0: p.x * k - g.w / 2, x1: p.x * k + g.w / 2, y0: p.y * k - (s.id === selectedId ? 92 : 61), y1: p.y * k });
        if (!n) return; named.add(key);
        if (KNOWN.has(key)) return;
        const t = by.get(key) || { name: n, x: 0, y: -1e9, c: 0, at: [] }; t.x += p.x; t.y = Math.max(t.y, p.y); t.c++; t.at.push([p.x, p.y, 26]); by.set(key, t);
      });
      // al centro dei suoi studi; se non ci sta, sotto uno di loro
      by.forEach((t) => add(t.name, [[t.x / t.c, t.y, 26]].concat(t.c > 1 ? t.at : [], t.at.map(([x, y]) => [x + (t.name.length * 3.6 + 24) / k, y, 5]))));
      want.forEach(place);
    }
    const html = out.map((t) => `<g class="pin town" transform="translate(${t.x.toFixed(3)} ${t.y.toFixed(3)})"><g class="inv"><text class="town-lbl" y="${t.dy}">${IM.esc(t.name)}</text></g></g>`).join('');
    if (html !== townsHTML) { townsHTML = html; L.towns.innerHTML = html; }
    nDirty = true;
  }
  function renderNames() {
    const PS = IM.paesi, k = cam.k;
    if (!PS || !L.names) return;
    if (k / k0 < BUB_REL) { if (nBox) { L.names.innerHTML = ''; nBox = null; } return; }
    if (!PS.ready()) { PS.load().then(() => { nDirty = true; if (!animId) renderNames(); }).catch(() => {}); return; }
    const c = vc(), m = Math.min(PADV, 240), box = (e) => ({ x0: cam.x - (c.x + e) / k, x1: cam.x + (W - c.x + e) / k, y0: cam.y - (c.y + e) / k, y1: cam.y + (H - c.y + e) / k });
    const v = box(m * 0.5);
    if (!nDirty && nBox && Math.abs(Math.log(k / nBox.k)) < 0.05 && v.x0 >= nBox.x0 && v.x1 <= nBox.x1 && v.y0 >= nBox.y0 && v.y1 <= nBox.y1) return;
    nBox = box(m); nBox.k = k; nDirty = false;
    L.names.innerHTML = PS.inView(nBox.x0, nBox.y0, nBox.x1, nBox.y1, k).filter((t) => {
      if (named.has(IM.norm(t.name))) return false;
      const w = t.name.length * 3 + 5, sx = t.x * k, sy = t.y * k, r = { x0: sx - w, x1: sx + w, y0: sy - 4, y1: sy + 18 };
      return !busy.some((q) => hit(q, r));
    }).map((t) => `<g class="pin" transform="translate(${t.x.toFixed(2)} ${t.y.toFixed(2)})"><g class="inv"><circle r="2.4" class="nm-dot"/><text class="nm-lbl" y="14">${IM.esc(t.name)}</text></g></g>`).join('');
  }
  function renderMarkers() {
    if (!L.markers) return;
    lastClusterK = cam.k; lastCX = cam.x; lastCY = cam.y;
    const R = clusterPx(cam.k) / cam.k, k = cam.k;
    const list = studios.filter((s) => s.id !== selectedId);
    const used = new Uint8Array(list.length);
    const singles = [], clusters = [];
    for (let i = 0; i < list.length; i++) {
      if (used[i]) continue;
      used[i] = 1;
      const grp = [list[i]]; const pi = proj.get(list[i].id);
      for (let j = i + 1; j < list.length; j++) {
        if (used[j]) continue;
        const pj = proj.get(list[j].id);
        if (Math.abs(pi.x - pj.x) < R && Math.abs(pi.y - pj.y) < R) { grp.push(list[j]); used[j] = 1; }
      }
      if (grp.length === 1) singles.push(grp[0]); else clusters.push(grp);
    }
    // un puntino (o un altro gruppo) che finirebbe addosso al numero di un gruppo entra nel gruppo
    const mid = (l) => ({ x: l.reduce((a, s) => a + proj.get(s.id).x, 0) / l.length, y: l.reduce((a, s) => a + proj.get(s.id).y, 0) / l.length });
    const near = (a, b) => Math.abs(a.x - b.x) < R && Math.abs(a.y - b.y) < R;
    for (let i = 0; i < clusters.length; i++) {
      let c = mid(clusters[i]), again = true;
      while (again) {
        again = false;
        for (let j = singles.length - 1; j >= 0; j--) if (near(c, proj.get(singles[j].id))) { clusters[i].push(singles.splice(j, 1)[0]); again = true; }
        for (let j = clusters.length - 1; j > i; j--) if (near(c, mid(clusters[j]))) { clusters[i].push(...clusters.splice(j, 1)[0]); again = true; }
        if (again) c = mid(clusters[i]);
      }
    }
    const sel = studios.find((s) => s.id === selectedId);
    const selFresh = selectedId !== lastSel; lastSel = selectedId;

    // Bolle: solo per i puntini visibili, senza sovrapposizioni (prima lo studio scelto, poi i più vicini al centro)
    // Una bolla non copre mai un altro puntino o il numero di un gruppo: prima lo studio di Milano nascondeva quelli dei paesi intorno
    const bubs = new Map(), placed = [], nowShown = new Set(), dots = [];
    const tryBubble = (s, isSel) => {
      const p = proj.get(s.id), g = bubbleGeom(s);
      const sx = p.x * k, sy = p.y * k, top = isSel ? 44 + 46 : 13 + 46;
      const r = { x0: sx - g.w / 2 - 3, x1: sx + g.w / 2 + 3, y0: sy - top - 3, y1: sy - (isSel ? 40 : 9) };
      if (placed.some((q) => hit(r, q)) || (!isSel && dots.some((q) => q.id !== s.id && hit(r, q)))) return;
      placed.push(r); bubs.set(s.id, g); nowShown.add(s.id);
    };
    if (sel) tryBubble(sel, true);
    if (cam.k / k0 >= BUB_REL) {
      const c = vc();
      const vx0 = cam.x - (c.x + 160) / k, vx1 = cam.x + (W - c.x + 160) / k, vy0 = cam.y - (c.y + 60) / k, vy1 = cam.y + (H - c.y + 120) / k;
      const inV = (p) => p.x > vx0 && p.x < vx1 && p.y > vy0 && p.y < vy1, dot = (p, r, id) => { if (inV(p)) dots.push({ id, x0: p.x * k - r, x1: p.x * k + r, y0: p.y * k - r, y1: p.y * k + r }); };
      clusters.forEach((l) => dot(mid(l), 19)); singles.forEach((s) => dot(proj.get(s.id), 8, s.id));
      singles.filter((s) => inV(proj.get(s.id)))
        .sort((a, b) => { const pa = proj.get(a.id), pb = proj.get(b.id); return Math.hypot(pa.x - cam.x, pa.y - cam.y) - Math.hypot(pb.x - cam.x, pb.y - cam.y); })
        .forEach((s) => tryBubble(s, false));
    }
    renderTowns(sel ? [sel].concat(singles) : singles, clusters, bubs);
    // il nome dello studio senza bolla si scrive solo se non finisce sopra a qualcos'altro
    const far = k / k0 < 5.2, noLbl = (s) => {
      if (far || bubs.has(s.id)) return false;
      const p = proj.get(s.id), w = s.name.length * 3.8 + 4, r = { x0: p.x * k - w, x1: p.x * k + w, y0: p.y * k - 29, y1: p.y * k - 15 };
      if (busy.some((q) => hit(q, r))) return true;
      busy.push(r); return false;
    };
    let html = clusters.map(clusterHTML).join('');
    // i puntini con la bolla vanno disegnati per ultimi, così stanno sopra gli altri
    singles.sort((a, b) => (bubs.has(a.id) - bubs.has(b.id)) || (b.lat - a.lat))
      .forEach((s) => { html += markerHTML(s, false, bubs.get(s.id), !shownBub.has(s.id), noLbl(s)); });
    if (sel) html += markerHTML(sel, true, bubs.get(sel.id), selFresh || !shownBub.has(sel.id));
    shownBub = nowShown;
    L.markers.innerHTML = html;
    if (!animId) renderNames();
  }
  M.setStudios = (list, sel) => {
    studios = list.slice().sort((a, b) => a.lat - b.lat);
    studios.forEach((s) => { if (!proj.has(s.id) || proj.get(s.id)._k !== s.lat + ',' + s.lon) { const p = G.project(s.lat, s.lon); p._k = s.lat + ',' + s.lon; proj.set(s.id, p); } });
    if (sel !== undefined) selectedId = sel;
    renderMarkers();
  };
  M.select = (id) => { selectedId = id; renderMarkers(); };
  M.flash = (id) => { flashId = id; renderMarkers(); setTimeout(() => { if (flashId === id) { flashId = null; renderMarkers(); } }, 4200); };
  M.setRegionCounts = (counts) => {
    IM.$$('.rg', L.regions).forEach((g) => { const n = counts[g.dataset.id] || 0; g.querySelector('.rg-count').textContent = n ? n + (n === 1 ? ' studio' : ' studi') : ''; g.classList.toggle('empty', !n); });
  };

  /* ---------- nave ---------- */
  const placeShip = (x, y) => { shipPos = { x, y }; ship.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); };
  const face = (dir) => { if (dir === shipFacing) return; shipFacing = dir; ship.querySelector('.ship-flip').style.transform = dir > 0 ? 'scaleX(-1)' : ''; };
  const splash = (x, y) => {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'pin'); g.setAttribute('transform', `translate(${x} ${y})`);
    g.innerHTML = '<g class="inv"><g transform="translate(34 22)"><ellipse class="splash s1" rx="30" ry="8"/><ellipse class="splash s2" rx="30" ry="8"/></g></g>';
    L.fx.appendChild(g); setTimeout(() => g.remove(), 1100);
  };
  M.shipAt = (lat, lon) => { const p = G.project(lat, lon); placeShip(p.x, p.y); };
  // cerchio che pulsa su uno studio (quando passi sopra alla sua scheda nel carosello)
  M.ping = (lat, lon) => {
    if (!L.fx) return;
    const p = G.project(lat, lon);
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'pin'); g.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
    g.innerHTML = '<g class="inv"><circle class="ping" r="16"/><circle class="ping p2" r="16"/></g>';
    L.fx.appendChild(g); setTimeout(() => g.remove(), 1300);
  };
  M.sailTo = (p, rel, opts = {}) => {
    const T = toXY(p), S = { x: shipPos.x, y: shipPos.y };
    const k1 = IM.clamp(rel ? k0 * rel : cam.k, ...kLimits());
    const dx = T.x - S.x, dy = T.y - S.y, dist = Math.hypot(dx, dy);
    const my = ++voyage;
    if (dist < 1) { placeShip(T.x, T.y); return animateCam({ x: T.x, y: T.y, k: k1 }, 600, false); }
    const side = dx > 0 ? -1 : 1;
    const C = { x: (S.x + T.x) / 2 + (-dy / dist) * dist * 0.22 * side, y: (S.y + T.y) / 2 + (dx / dist) * dist * 0.22 * side };
    const distPx = dist * Math.min(cam.k, k1);
    const dur = opts.dur || IM.clamp(900 + distPx * 0.55, 1100, 2600);
    const wake = [];
    L.wake.innerHTML = '<path class="wake" vector-effect="non-scaling-stroke"/>';
    const wp = L.wake.firstChild;
    IM.sfx('whoosh');
    ship.classList.add('sailing');
    let lastX = S.x;
    const step = (e) => {
      const u = 1 - e;
      const x = u * u * S.x + 2 * u * e * C.x + e * e * T.x;
      const y = u * u * S.y + 2 * u * e * C.y + e * e * T.y;
      if (Math.abs(x - lastX) > 0.4) face(x > lastX ? 1 : -1);
      lastX = x;
      placeShip(x, y);
      wake.push(x.toFixed(1) + ' ' + y.toFixed(1));
      if (wake.length > 1) wp.setAttribute('d', 'M' + wake.join('L'));
    };
    // noCam: solo la nave si muove, la vista resta ferma (intro)
    const run = opts.noCam
      ? new Promise((res) => {
        if (RM.matches) { step(1); return res(); }
        const t0 = performance.now();
        // se nel frattempo parte un altro viaggio, questo si ferma (prima i due si contendevano la nave)
        const fr = (now) => { if (my !== voyage) return res(false); const t = IM.clamp((now - t0) / dur, 0, 1); step(IM.ease(t)); if (t < 1) requestAnimationFrame(fr); else res(true); };
        requestAnimationFrame(fr);
      })
      : animateCam({ x: T.x, y: T.y, k: k1 }, dur, opts.hop !== false, step);
    return run.then((done) => {
      if (my !== voyage) return; // è già partito un altro viaggio: la nave è sua
      ship.classList.remove('sailing');
      // arrivata: attracca con lo spruzzo; interrotta da un tocco: resta dov'è
      if (done) { placeShip(T.x, T.y); splash(T.x, T.y); IM.sfx('splash'); }
      wp.classList.add('fade'); setTimeout(() => { if (wp.parentNode) wp.remove(); }, 1200);
    });
  };
  M.isSailing = () => ship && ship.classList.contains('sailing');

  /* ---------- rotte dei guest artist ---------- */
  M.setTour = (stops, statuses) => {
    svg.classList.add('touring');
    const pts = stops.map((s) => [s.lat, s.lon]);
    const d = pts.length > 2 ? G.smoothPath(pts, false, 0.6) : (pts.length === 2 ? G.polyPath(pts).replace('Z', '') : '');
    L.tour.innerHTML = d ? `<path class="tour-bg" d="${d}" vector-effect="non-scaling-stroke"/><path class="tour-line" d="${d}" vector-effect="non-scaling-stroke"/>` : '';
    L.tourstops.innerHTML = stops.map((s, i) => {
      const p = G.project(s.lat, s.lon);
      const st = statuses ? statuses[i] : '';
      return `<g class="pin ts ${st}" data-act="tourstop" data-id="${i}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><g class="inv"><g class="ts-b"><path d="M0 0 L0 -30" stroke="${O}" stroke-width="2.6"/><path class="ts-flag" d="M0 -30 L22 -25 L0 -19Z"/><circle r="11" class="ts-dot"/><text class="ts-n" y="4.5">${i + 1}</text></g><text class="ts-lbl" y="25">${IM.esc(s.city)} · ${IM.fmtRange(s.start, s.end)}</text></g></g>`;
    }).join('');
    tourState = { stops, cancelled: false };
  };
  M.clearTour = () => {
    if (tourState) tourState.cancelled = true;
    tourState = null;
    if (!svg) return;
    svg.classList.remove('touring');
    L.tour.innerHTML = ''; L.tourstops.innerHTML = '';
  };
  M.setTourActive = (i) => { IM.$$('.ts', L.tourstops).forEach((g) => g.classList.toggle('active', +g.dataset.id === i)); };
  M.playTour = async (onStop) => {
    const T = tourState; if (!T || !T.stops.length) return;
    const pts = T.stops.map((s) => G.project(s.lat, s.lon));
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const box = fitBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), 70, 6);
    await animateCam(box, 900, false);
    if (T.cancelled) return;
    const rel = box.k / k0;
    placeShip(pts[0].x, pts[0].y); splash(pts[0].x, pts[0].y);
    M.setTourActive(0); onStop && onStop(0);
    for (let i = 1; i < pts.length; i++) {
      await new Promise((r) => setTimeout(r, RM.matches ? 200 : 750));
      if (T.cancelled) return;
      await M.sailTo(pts[i], rel, { hop: false, dur: 1400 });
      if (T.cancelled) return;
      M.setTourActive(i); onStop && onStop(i);
    }
  };

  /* ---------- extra: utente, bottiglie, tesoro ---------- */
  // tag: «Sei qui» per la posizione vera; il nome del paese se è un luogo cercato
  M.setUser = (lat, lon, tag) => {
    if (lat == null) { L.user.innerHTML = ''; return; }
    const p = G.project(lat, lon);
    const t = tag || 'Sei qui', tw = Math.max(54, t.length * 6 + 14);
    L.user.innerHTML = PIN(p.x, p.y, `<circle class="you-pulse" r="20"/><circle r="8" fill="#3d8bfd" stroke="#fff" stroke-width="3"/><circle r="11" fill="none" stroke="${O}" stroke-width="2"/><g class="you-tag" transform="translate(0 -24)"><rect x="${-tw / 2}" y="-11" width="${tw}" height="18" rx="9" fill="#3d8bfd" stroke="${O}" stroke-width="2"/><text y="2.5" text-anchor="middle">${IM.esc(t)}</text></g>`);
  };
  M.setExtras = (bottles, treasure) => {
    let h = '';
    bottles.forEach((b) => { const p = G.project(b.lat, b.lon); h += `<g class="pin bottle" data-act="bottle" data-id="${b.id}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><g class="inv"><g class="bob">${IM.art.bottle()}</g></g></g>`; });
    if (treasure) { const p = G.project(treasure.lat, treasure.lon); h += `<g class="pin tx" data-act="treasure" data-id="x" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><g class="inv">${IM.art.treasureX()}</g></g>`; }
    L.extras.innerHTML = h;
  };

  /* ---------- l'Isola del Tesoro: isoletta ferma nell'Adriatico (per chi lavora nel settore), senza animazioni ---------- */
  M.setIsle = (show) => {
    if (!L.isle) return;
    if (!show) { if (L.isle.firstChild) L.isle.innerHTML = ''; return; }
    if (L.isle.firstChild) return;
    const p = G.project(42.38, 17.0);
    L.isle.innerHTML = `<g class="pin isle" data-act="isle" data-id="x" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><g class="inv"><g transform="translate(-32 -37) scale(1)">
      <ellipse cx="32" cy="40" rx="30" ry="6" fill="#8cc6ee" stroke="#2b1d14" stroke-width="2.5"/><path d="M8 40c4-10 12-14 24-14s20 4 24 14z" fill="#f2d48a" stroke="#2b1d14" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M30 28c0-8 1-14 3-20" fill="none" stroke="#6b3f1d" stroke-width="3" stroke-linecap="round"/>
      <path d="M33 8c-6-2-12 0-14 4 5-1 9-1 14-4zm0 0c6-3 12-2 15 2-5 0-10-1-15-2zm0 0c-3 4-4 8-3 12 2-4 3-8 3-12z" fill="#7cc576" stroke="#2b1d14" stroke-width="2" stroke-linejoin="round"/>
      <rect x="38" y="31" width="11" height="7" rx="1.5" fill="#b8742f" stroke="#2b1d14" stroke-width="2"/><path d="M38 33.5h11" stroke="#2b1d14" stroke-width="1.5"/><rect x="42.5" y="32.5" width="2.5" height="2.5" fill="#f5c542" stroke="#2b1d14" stroke-width="1"/></g>
      <text class="isle-lbl" y="20">Isola del Tesoro</text></g></g>`;
  };

  /* ---------- la Baia dei Pirati: isola a ferro di cavallo in mezzo al Tirreno (per chi ha un account), senza animazioni ---------- */
  M.setBay = (show) => {
    if (!L.bay) return;
    if (!show) { if (L.bay.firstChild) L.bay.innerHTML = ''; return; }
    if (L.bay.firstChild) return;
    const p = G.project(40.12, 11.7);
    L.bay.innerHTML = `<g class="pin isle bay" data-act="bay" data-id="x" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><g class="inv"><g transform="translate(-39 -45) scale(.82)" stroke="${O}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
      <ellipse cx="48" cy="58" rx="46" ry="10" fill="#8cc6ee"/>
      <path d="M34 20 V2" fill="none"/><path d="M34 3 C40 0 44 6 52 3 V13 C44 16 40 10 34 13Z" fill="#1c1c22" stroke-width="2"/><circle cx="43" cy="8" r="2.3" fill="#fff7e0" stroke="none"/>
      <path d="M8 56 C6 40 14 20 30 18 C46 16 50 34 54 54Z" fill="#b0946d"/><circle cx="23" cy="34" r="4" fill="${O}" stroke="none"/><circle cx="36" cy="34" r="4" fill="${O}" stroke="none"/><path d="M29.500 39 l2.500 5 h-5z" fill="${O}" stroke="none"/><path d="M21 49 H40 M26 46 V52 M31 46 V52 M36 46 V52" fill="none" stroke-width="2"/>
      <path d="M81 50 C80 38 81 30 84 24" fill="none" stroke="#6b3f1d" stroke-width="3.500"/><path d="M84 24 C78 18 72 20 69 25 C75 24 80 25 84 24Z M84 24 C89 17 95 19 97 24 C92 23 88 24 84 24Z M84 24 C80 28 79 33 80 37 C83 33 85 29 84 24Z" fill="#7cc576" stroke-width="2"/>
      <path d="M5 57 C10 50 24 51 32 55 C42 60 54 59 62 53 C72 46 88 48 92 57 C88 66 68 69 48 69 C28 69 8 66 5 57Z" fill="#f2d48a"/>
      <path d="M60 54 V42 H74 V54Z" fill="#c98d4e" stroke-width="2.200"/><path d="M57 43 L67 33 L77 43Z" fill="#d23b2b" stroke-width="2.200"/><path d="M65 54 V48 H69 V54" fill="${O}" stroke="none"/>
      <path d="M46 62 V52 H57 V62Z" fill="#e0b98a" stroke-width="2.200"/><path d="M43.500 53 L51.500 45 L59.500 53Z" fill="#4f7f78" stroke-width="2.200"/><path d="M49.500 62 V57 H53 V62" fill="${O}" stroke="none"/></g>
      <text class="isle-lbl" y="24">Baia dei Pirati</text></g></g>`;
  };

  /* ---------- tattoo convention: tendone sulla città, che lampeggia nei giorni della fiera ---------- */
  M.setConventions = (list, selId) => {
    if (!L.conv) return;
    // una sola convention per città: quella in corso vince sulle altre
    const byCity = new Map();
    list.forEach((c) => { const o = byCity.get(c.city); if (!o || (c.state === 'now' && o.state !== 'now')) byCity.set(c.city, c); });
    // sotto gli studi: i cerchi che pulsano sulla città; sopra: tendone e cartellino, in basso a sinistra
    // della città, così non coprono le bolle degli studi (che salgono verso l'alto)
    let rings = '', top = '';
    byCity.forEach((c) => {
      const p = G.project(c.lat, c.lon), now = c.state === 'now', sel = c.id === selId;
      const lbl = IM.esc(c.label), w = Math.max(64, c.label.length * 6.3 + 20);
      const at = `transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"`;
      if (now) rings += `<g class="pin conv-rings" ${at}><g class="inv"><circle class="cv-ring r1" r="20"/><circle class="cv-ring r2" r="20"/><circle class="cv-ring r3" r="20"/></g></g>`;
      top += `<g class="pin conv ${c.state}${sel ? ' sel' : ''}" data-act="conv" data-id="${c.id}" ${at}><g class="inv">` +
        `<g class="cv-mk" transform="translate(-42 ${now ? 26 : 22})">` +
        (now ? `<g class="cv-burst">${IM.art.burst()}</g>` : '') +
        `<g class="cv-tent">${IM.art.tent()}</g>` +
        `<g class="cv-tag" transform="translate(0 ${now ? 29 : 23})"><rect x="${(-w / 2).toFixed(1)}" y="-9" width="${w.toFixed(1)}" height="17" rx="8.5"/><text y="3.6">${lbl}</text></g>` +
        '</g></g></g>';
    });
    L.conv.innerHTML = rings;
    L.convtop.innerHTML = top;
    // anche il nome della città lampeggia mentre c'è la convention
    svg.querySelectorAll('#L-cities .conv-city').forEach((el) => el.classList.remove('conv-city'));
    list.filter((c) => c.state === 'now').forEach((c) => { const el = svg.querySelector(`#L-cities [data-c="${CSS.escape(c.city)}"]`); if (el) el.classList.add('conv-city'); });
  };

  /* ---------- mini mappa statica (form di registrazione, admin) ---------- */
  // near: vista da vicino intorno al puntino, con i nomi dei paesi accanto (dove finisce davvero lo studio)
  M.miniSVG = (regionId, lat, lon, near, name) => {
    const rg = G.regionById(regionId);
    let a, b;
    if (near && lat != null) { const p = G.project(lat, lon); a = { x: p.x - 13, y: p.y - 16 }; b = { x: p.x + 13, y: p.y + 10 }; } else if (rg) { a = G.project(rg.bb[2] + 0.15, rg.bb[1] - 0.2); b = G.project(rg.bb[0] - 0.15, rg.bb[3] + 0.2); } else { a = G.project(47.2, 6.5); b = G.project(36.5, 18.7); }
    const w = b.x - a.x, h = b.y - a.y, s = Math.max(w, h);
    const vx = a.x - (s - w) / 2, vy = a.y - (s - h) / 2;
    const pin = lat != null ? G.project(lat, lon) : null;
    const ps = s / 14, u = s / 300;
    const names = near && pin && IM.paesi && IM.paesi.ready()
      ? IM.paesi.inView(vx, vy, vx + s, vy + s, 11).concat(G.CITIES.map((c) => Object.assign({ name: c.name }, G.project(c.lat, c.lon))).filter((c) => c.x > vx && c.x < vx + s && c.y > vy && c.y < vy + s))
        .filter((c) => Math.abs(c.x - pin.x) > 60 * u || c.y - pin.y > 30 * u || pin.y - c.y > 60 * u)
        .map((c) => `<g transform="translate(${c.x.toFixed(2)} ${c.y.toFixed(2)}) scale(${u.toFixed(4)})"><circle r="4" fill="#8a6a42"/><text class="mini-nm" y="21">${IM.esc(c.name)}</text></g>`).join('') : '';
    return `<svg class="mini-svg${near ? ' near' : ''}" viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${s.toFixed(1)} ${s.toFixed(1)}"${near ? ' preserveAspectRatio="xMidYMid slice"' : ''} aria-hidden="true">
      <rect x="${vx}" y="${vy}" width="${s}" height="${s}" fill="#a9d3c9"/>
      ${M.paths.foreign.map((d) => `<path d="${d}" fill="#e6d2a3" stroke="#a08560" stroke-width="${(s / 260).toFixed(2)}"/>`).join('')}
      ${M.paths.land.map((d) => `<path d="${d}" fill="#f3dfa9" stroke="#5a3d22" stroke-width="${(s / 170).toFixed(2)}"/>`).join('')}
      ${names}${pin ? `<g transform="translate(${pin.x.toFixed(2)} ${pin.y.toFixed(2)}) scale(${(ps / 26).toFixed(3)})"><path d="M0 0 C-4 -10 -14 -15 -14 -26 A14 14 0 1 1 14 -26 C14 -15 4 -10 0 0Z" fill="#ff7a1a" stroke="${O}" stroke-width="3.4"/><circle cy="-26" r="5" fill="${O}"/></g>` : ''}
      ${near && pin && name ? `<g transform="translate(${pin.x.toFixed(2)} ${pin.y.toFixed(2)}) scale(${u.toFixed(4)})"><text class="mini-nm me" y="19">${IM.esc(name)}</text></g>` : ''}
    </svg>`;
  };
})(window.IM);
