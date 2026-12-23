/* InkyRoad — utilità condivise */
'use strict';
window.IM = window.IM || {};

(function (IM) {
  IM.$ = (s, r = document) => r.querySelector(s);
  IM.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  IM.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  IM.hash = (str) => {
    let h = 2166136261;
    str = String(str);
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };

  // PRNG deterministico (mulberry32)
  IM.rng = (seed) => {
    let s = typeof seed === 'number' ? seed >>> 0 : IM.hash(seed);
    return () => {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  IM.pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  IM.pickN = (r, arr, n) => {
    const a = arr.slice(); const out = [];
    while (a.length && out.length < n) out.push(a.splice(Math.floor(r() * a.length), 1)[0]);
    return out;
  };
  IM.rint = (r, a, b) => a + Math.floor(r() * (b - a + 1));

  IM.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  IM.lerp = (a, b, t) => a + (b - a) * t;
  IM.ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  IM.easeOut = (t) => 1 - Math.pow(1 - t, 3);

  IM.haversine = (lat1, lon1, lat2, lon2) => {
    const R = 6371, d2r = Math.PI / 180;
    const dLat = (lat2 - lat1) * d2r, dLon = (lon2 - lon1) * d2r;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * d2r) * Math.cos(lat2 * d2r) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  };
  IM.fmtKm = (km) => (km < 1 ? Math.round(km * 1000) + ' m' : km < 10 ? km.toFixed(1).replace('.', ',') + ' km' : Math.round(km) + ' km');

  const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
  IM.MESI = MESI;
  IM.isoDay = (d) => {
    const x = new Date(d);
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  };
  IM.addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return IM.isoDay(d); };
  IM.today = () => IM.isoDay(new Date());
  IM.fmtDay = (iso) => { const d = new Date(iso + 'T12:00:00'); return d.getDate() + ' ' + MESI[d.getMonth()]; };
  IM.fmtRange = (a, b) => {
    const da = new Date(a + 'T12:00:00'), db = new Date(b + 'T12:00:00');
    if (da.getMonth() === db.getMonth()) return da.getDate() + '–' + db.getDate() + ' ' + MESI[db.getMonth()];
    return IM.fmtDay(a) + ' – ' + IM.fmtDay(b);
  };
  IM.timeAgo = (t) => {
    const s = Math.max(1, Math.round((Date.now() - t) / 1000));
    if (s < 60) return 'adesso';
    const m = Math.round(s / 60); if (m < 60) return m + ' min fa';
    const h = Math.round(m / 60); if (h < 24) return h + ' h fa';
    const g = Math.round(h / 24); if (g < 30) return g + (g === 1 ? ' giorno fa' : ' giorni fa');
    return IM.fmtDay(IM.isoDay(t));
  };
  IM.clock = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  let uidN = 0;
  IM.uid = (p) => (p || 'id') + '-' + Date.now().toString(36) + (uidN++).toString(36) + Math.floor(Math.random() * 1e4).toString(36);

  IM.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  IM.fmtNum = (n) => (n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.', ',') + 'k' : String(n));

  IM.norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  IM.tagNorm = (s) => '#' + IM.norm(s).replace(/^#+/, '').replace(/[^a-z0-9_]/g, '');

  // Riduce un'immagine caricata a JPEG leggero (per non riempire lo storage)
  IM.readImage = (file, max = 720) => new Promise((res, rej) => {
    if (!file) return res(null);
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = () => {
      const img = new Image();
      img.onerror = rej;
      img.onload = () => {
        const sc = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.78));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });

  IM.store = {
    key: IM.tourMode ? 'inkmap.tour' : 'inkmap.v1', // il tour guidato ha i suoi dati, separati dalla demo
    load() { try { const s = localStorage.getItem(this.key); return s ? JSON.parse(s) : null; } catch (e) { return null; } },
    save(obj) {
      try { localStorage.setItem(this.key, JSON.stringify(obj)); return true; }
      catch (e) { console.warn('Salvataggio non riuscito', e); return false; }
    },
    clear() { try { localStorage.removeItem(this.key); } catch (e) { /* niente */ } }
  };
})(window.IM);
