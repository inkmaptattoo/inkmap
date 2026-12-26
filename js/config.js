/* InkyRoad — collegamento al database online (Supabase).
   - Sul sito pubblico (inkmaptattoo.github.io e, quando ci sarà, inkyroad.it / .com / .app) l'app usa il database vero:
     registrazione, accesso, dati condivisi tra tutti i tester.
   - Aperta dal Mac (doppio clic su index.html o dal Wi-Fi di casa) resta la demo
     che salva nel browser, con il selettore di ruolo.
     Per provare il database vero anche dal Mac aggiungi ?online all'indirizzo.
   Qui va solo la chiave PUBBLICA («publishable» o «anon public»): è fatta per
   stare in una pagina web, i dati restano protetti dalle regole del database.
   NON incollare MAI la chiave «secret» o «service_role». */
window.IM = window.IM || {};
(function () {
  // il tour guidato (?tour=...) gira sempre sulla demo con dati di fantasia, mai sul database vero
  var tour = window.IM.tourMode = /[?&]tour\b/.test(location.search);
  var online = !tour && (/(\.github\.io|(^|\.)inkyroad\.(it|com|app))$/.test(location.hostname) || /[?&]online\b/.test(location.search));
  window.IM.CLOUD = online ? {
    url: 'https://ffhhkregehhyqfvfotgj.supabase.co',
    key: 'sb_publishable_gAqrI7k53zHNDn1gNmzaEw_VLUvUhFh'
  } : { url: '', key: '' };
})();
