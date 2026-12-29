/* InkyRoad — cornice di L'Impero dei Pirati (js/impero.js). Qui il gioco non c'è: l'app lo scarica dallo spazio
   privato del database, solo per chi può giocare, e lo passa a avvia(testo). Si mettono lo stile e la pagina del gioco,
   poi i suoi script uno dopo l'altro, nello stesso ordine del file. */
'use strict';
window.avvia = (testo) => {
  if (window.avviato) return; window.avviato = true;
  const doc = new DOMParser().parseFromString(testo, 'text/html');
  doc.querySelectorAll('style').forEach((s) => { const n = document.createElement('style'); n.textContent = s.textContent; document.head.append(n); });
  [...doc.body.childNodes].forEach((n) => { if (n.nodeName !== 'SCRIPT') document.body.append(document.importNode(n, true)); });
  const scr = [...doc.querySelectorAll('script')].filter((s) => !s.src).map((s) => s.textContent);
  const prossimo = (i) => {
    if (i >= scr.length) return;
    const u = URL.createObjectURL(new Blob([scr[i]], { type: 'text/javascript' })), e = document.createElement('script');
    e.src = u; e.onload = e.onerror = () => { URL.revokeObjectURL(u); prossimo(i + 1); };
    document.body.append(e);
  };
  // i caratteri del gioco prima di disegnare, così le scritte sulla tela escono giuste
  void document.body.offsetWidth; const f = []; document.fonts.forEach((x) => f.push(x.load().catch(() => {})));
  Promise.all(f).then(() => prossimo(0));
};
// chiamata dall'app prima di chiudere: salva la partita come quando si passa a un'altra app
window.chiudi = () => {
  try { if (typeof salva === 'function' && typeof G !== 'undefined' && G && G.pronto && SCENA !== 'assalto') salva(); } catch (e) { /* niente */ }
};
