/* InkyRoad — riceve gli avvisi anche con l'app chiusa (js/avvisi.js). Non tiene copie dei file dell'app:
   così gli aggiornamenti arrivano sempre subito. */
'use strict';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = {}; }
  // l'iPhone toglie il permesso a chi riceve un avviso e non lo mostra: si mostra sempre qualcosa
  e.waitUntil(self.registration.showNotification('InkyRoad', {
    body: String(d.text || 'Hai una novità: apri l\'app per vederla.').slice(0, 200), icon: 'icone/icona-192.png', badge: 'icone/icona-192.png',
    tag: String(d.tag || 'inkyroad'), renotify: true, data: { go: /^[a-z]{2,10}$/.test(d.go || '') ? d.go : 'me' }
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const go = (e.notification.data || {}).go || 'me';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
    const w = l.find((c) => c.url.startsWith(self.registration.scope));
    if (w) { w.postMessage({ inkyroad: 'vai', go }); return w.focus(); }
    return self.clients.openWindow('./#vai-' + go);
  }));
});
