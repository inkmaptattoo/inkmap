/* InkyRoad — dati di esempio (nomi, studi e persone sono di fantasia)
   TODO PRODUZIONE: questi dati arriveranno dal database (vedi docs/ARCHITETTURA.md). */
'use strict';
(function (IM) {
  const D = IM.dataDefs = {};

  D.STYLE_TAGS = ['#blackwork', '#fineline', '#traditional', '#dotwork', '#japanese', '#realistico', '#watercolor',
    '#neotraditional', '#geometrico', '#lettering', '#minimal', '#botanico', '#oldschool', '#nautico', '#ornamentale',
    '#mandala', '#tribal', '#darkart', '#blackandgrey', '#ritratti', '#microrealismo', '#colore', '#flash', '#cartoon', '#biomeccanico'];

  D.TAG_RENDER = {
    '#traditional': 'traditional', '#oldschool': 'traditional', '#nautico': 'traditional', '#flash': 'traditional', '#colore': 'traditional',
    '#neotraditional': 'neotraditional', '#cartoon': 'neotraditional',
    '#blackwork': 'blackwork', '#darkart': 'blackwork', '#tribal': 'blackwork', '#biomeccanico': 'blackwork', '#black_work': 'blackwork',
    '#dotwork': 'dotwork', '#mandala': 'dotwork', '#ornamentale': 'dotwork',
    '#fineline': 'fineline', '#minimal': 'fineline', '#botanico': 'fineline', '#microrealismo': 'fineline', '#fine_line': 'fineline',
    '#japanese': 'japanese', '#realistico': 'realistico', '#blackandgrey': 'realistico', '#ritratti': 'realistico',
    '#watercolor': 'watercolor', '#lettering': 'lettering', '#geometrico': 'geometrico'
  };
  D.MOTIFS = {
    traditional: ['heart', 'rose', 'anchor', 'swallow', 'dagger', 'skull', 'ship', 'star', 'cherry'],
    neotraditional: ['rose', 'moon', 'eye', 'snake', 'butterfly', 'lotus', 'koi', 'cherry'],
    blackwork: ['skull', 'snake', 'dagger', 'moon', 'lightning', 'mandala', 'geometric', 'eye'],
    dotwork: ['mandala', 'lotus', 'moon', 'geometric', 'compass', 'eye'],
    fineline: ['leaf', 'butterfly', 'moon', 'cherry', 'lotus', 'star', 'swallow'],
    japanese: ['koi', 'wave', 'snake', 'lotus', 'dagger'],
    realistico: ['skull', 'rose', 'eye', 'lotus', 'compass'],
    watercolor: ['butterfly', 'lotus', 'leaf', 'heart', 'cherry', 'moon'],
    lettering: ['lettering'],
    geometrico: ['geometric', 'mandala', 'compass', 'diamond', 'star']
  };

  // [id, nome, città, indirizzo, CAP, hashtag, frase, chat attiva, dLat, dLon]
  const STUDIOS = [
    ['s01', 'Inchiostro Corsaro', 'Milano', 'Via Lecco 14', '20124', ['#blackwork', '#fineline', '#lettering'], 'Linee pulite e nero pieno, nel cuore di Porta Venezia.', true, 0.012, 0.016],
    ['s02', 'Lanterna Nera Tattoo', 'Milano', 'Corso di Porta Ticinese 61', '20123', ['#japanese', '#neotraditional', '#colore'], 'Draghi, carpe e peonie: il Giappone sui Navigli.', true, -0.010, -0.008],
    ['s03', 'Ago & Ancora', 'Bergamo', 'Via Borgo Palazzo 33', '24125', ['#traditional', '#oldschool', '#flash'], 'Old school vero: linee grosse, colori che durano.', false, 0.000, 0.012],
    ['s04', 'Bottega del Kraken', 'Brescia', 'Corso Mameli 8', '25122', ['#realistico', '#blackandgrey', '#ritratti'], 'Ritratti e realistico in bianco e nero.', true, 0.002, -0.006],
    ['s05', 'Rosa dei Venti Tattoo', 'Torino', 'Via Po 27', '10124', ['#dotwork', '#mandala', '#geometrico'], 'Punto dopo punto: mandala e geometrie sacre.', true, 0.000, 0.008],
    ['s06', 'Officina Sabauda Ink', 'Torino', 'Via Nizza 102', '10126', ['#traditional', '#lettering', '#colore'], 'Lettering a mano e tradizionale torinese.', false, -0.022, -0.004],
    ['s07', "Vetta d'Inchiostro", 'Aosta', "Via Sant'Anselmo 40", '11100', ['#fineline', '#botanico', '#minimal'], 'Fiori di montagna e linee sottili ai piedi delle Alpi.', true, 0.001, 0.006],
    ['s08', 'Porto Franco Tattoo', 'Genova', 'Via San Lorenzo 19', '16123', ['#traditional', '#nautico', '#oldschool'], 'Ancore, rondini e velieri tra i carruggi.', true, 0.002, -0.014],
    ['s09', 'Sirena di Levante', 'La Spezia', 'Via del Prione 88', '19121', ['#watercolor', '#fineline', '#colore'], 'Acquerelli sulla pelle, colori come il golfo.', false, 0.003, -0.002],
    ['s10', 'Ötzi Ink Lab', 'Trento', 'Via Belenzani 21', '38122', ['#tribal', '#blackwork', '#geometrico'], 'Il primo tatuato della storia viveva da queste parti: noi continuiamo.', true, 0.003, 0.000],
    ['s11', 'Bussola Alpina', 'Bolzano', 'Via dei Portici 45', '39100', ['#geometrico', '#minimal', '#fineline'], 'Geometrie precise e design minimal.', true, 0.001, -0.002],
    ['s12', "Leone d'Inchiostro", 'Venezia', 'Fondamenta della Misericordia 12', '30121', ['#japanese', '#neotraditional', '#colore'], 'Tra calli e canali, tatuaggi a colori pieni.', true, 0.004, 0.012],
    ['s13', 'Balcone Nero Tattoo', 'Verona', 'Via Mazzini 50', '37121', ['#fineline', '#lettering', '#realistico'], 'Scritte romantiche e micro-realismo.', false, 0.001, 0.004],
    ['s14', 'Bottega dei Pennini', 'Padova', 'Via Roma 77', '35122', ['#dotwork', '#blackwork', '#ornamentale'], 'Ornamentale e dotwork per chi ama il nero.', true, 0.000, 0.000],
    ['s15', 'Bora Tattoo Club', 'Trieste', 'Via Cavana 9', '34124', ['#traditional', '#oldschool', '#nautico'], 'Vento forte, linee forti.', true, -0.004, -0.004],
    ['s16', 'Torre Storta Tattoo', 'Bologna', 'Via del Pratello 41', '40122', ['#neotraditional', '#colore', '#cartoon'], 'Colori sparati e personaggi cartoon.', true, 0.000, -0.012],
    ['s17', 'Faro Rosso Ink', 'Rimini', 'Via Garibaldi 70', '47921', ['#watercolor', '#cartoon', '#colore'], 'Tatuaggi allegri a due passi dal mare.', false, -0.004, 0.004],
    ['s18', 'Motore Nero', 'Modena', 'Via Emilia Centro 120', '41121', ['#blackwork', '#biomeccanico', '#darkart', '#black_work'], 'Ingranaggi, pistoni e nero assoluto.', true, 0.000, 0.002],
    ['s19', 'Bottega Rinascimento Ink', 'Firenze', 'Via dei Serragli 36', '50124', ['#realistico', '#blackandgrey', '#ornamentale'], 'Ritratti e ornamenti degni di una bottega del Rinascimento.', true, -0.006, -0.008],
    ['s20', 'Quattro Mori Tattoo', 'Livorno', 'Via Grande 140', '57123', ['#traditional', '#nautico', '#flash'], 'Flash del porto e tradizionale labronico.', false, 0.000, 0.004],
    ['s21', "Grifo d'Inchiostro", 'Perugia', 'Corso Vannucci 25', '06121', ['#ornamentale', '#dotwork', '#mandala'], 'Ornamenti e mandala in cima al colle.', true, 0.000, 0.000],
    ['s22', 'Conero Tattoo Crew', 'Ancona', 'Corso Garibaldi 92', '60121', ['#fineline', '#microrealismo', '#minimal', '#fine_line'], 'Piccoli dettagli, grandi storie.', true, -0.002, 0.000],
    ['s23', 'Colosseo Ink Society', 'Roma', 'Via del Pigneto 58', '00176', ['#realistico', '#ritratti', '#colore'], 'Ritratti realistici con un tocco romano.', true, -0.012, 0.040],
    ['s24', 'Tevere Nero', 'Roma', 'Via del Boschetto 18', '00184', ['#blackwork', '#darkart', '#lettering'], 'Dark art e lettering gotico nel rione Monti.', false, -0.006, -0.002],
    ['s25', 'Trastevere Flash', 'Roma', 'Via della Lungaretta 120', '00153', ['#flash', '#traditional', '#cartoon'], 'Muri pieni di flash: scegli e tatua.', true, -0.014, -0.026],
    ['s26', 'Trabocco Tattoo', 'Pescara', 'Corso Umberto I 64', '65122', ['#neotraditional', '#colore', '#botanico'], 'Neotradizionale colorato sulla costa dei trabocchi.', true, 0.002, 0.000],
    ['s27', 'Castello Monforte Ink', 'Campobasso', 'Via Ferrari 15', '86100', ['#lettering', '#minimal', '#fineline'], 'Il Molise esiste, e tatua benissimo.', false, 0.000, 0.002],
    ['s28', 'Vesuvio Tattoo Inferno', 'Napoli', 'Via dei Tribunali 210', '80138', ['#traditional', '#colore', '#flash'], "Colori incandescenti all'ombra del Vesuvio.", true, 0.000, 0.000],
    ['s29', 'Sirena Partenope Ink', 'Napoli', 'Via Chiaia 155', '80121', ['#fineline', '#watercolor', '#botanico'], 'Fineline e acquerello vista golfo.', true, -0.018, -0.022],
    ['s30', 'Costiera Ink', 'Salerno', 'Corso Vittorio Emanuele 180', '84123', ['#botanico', '#fineline', '#minimal'], 'Limoni, fiori e linee sottili.', false, 0.000, 0.004],
    ['s31', 'Levante Ink Harbor', 'Bari', 'Via Sparano 140', '70121', ['#japanese', '#blackwork', '#tribal'], 'Onde giapponesi sul lungomare.', true, -0.004, 0.000],
    ['s32', 'Barocco Nero Tattoo', 'Lecce', 'Via Palmieri 30', '73100', ['#ornamentale', '#dotwork', '#blackwork'], 'Ricami di nero come la pietra leccese.', true, 0.001, -0.004],
    ['s33', 'Due Mari Tattoo', 'Taranto', "Via D'Aquino 55", '74123', ['#traditional', '#nautico', '#oldschool'], 'Tra Mar Piccolo e Mar Grande.', false, 0.006, 0.000],
    ['s34', "Sassi d'Inchiostro", 'Matera', 'Via Ridola 22', '75100', ['#tribal', '#geometrico', '#dotwork'], 'Segni antichi come i Sassi.', true, 0.000, 0.006],
    ['s35', 'Bronzi Tattoo Studio', 'Reggio Calabria', 'Corso Garibaldi 300', '89125', ['#realistico', '#blackandgrey', '#ritratti'], 'Realismo scolpito come i Bronzi.', true, 0.000, 0.000],
    ['s36', 'Sila Ink', 'Cosenza', 'Corso Mazzini 80', '87100', ['#dotwork', '#botanico', '#fineline'], 'Boschi, punti e linee leggere.', false, 0.000, 0.000],
    ['s37', 'Trinacria Ink Corsari', 'Palermo', 'Via Maqueda 230', '90133', ['#traditional', '#colore', '#flash'], 'Il tradizionale più colorato di Sicilia.', true, -0.002, 0.000],
    ['s38', 'Etna Lava Tattoo', 'Catania', 'Via Etnea 300', '95124', ['#blackwork', '#darkart', '#realistico'], 'Nero come la lava.', true, 0.006, -0.002],
    ['s39', 'Aretusa Fineline', 'Siracusa', 'Via Roma 60', '96100', ['#fineline', '#botanico', '#minimal'], 'Linee sottili tra Ortigia e il mare.', true, -0.014, 0.006],
    ['s40', 'Nuraghe Tattoo', 'Cagliari', 'Via Garibaldi 100', '09127', ['#tribal', '#geometrico', '#blackwork'], 'Simboli nuragici e geometrie antiche.', true, -0.004, 0.000],
    ['s41', 'Smeralda Ink', 'Olbia', 'Corso Umberto 140', '07026', ['#watercolor', '#minimal', '#colore'], 'Colori di mare e tatuaggi leggeri.', false, 0.000, 0.000]
  ];

  const FIRST = ['Marco', 'Giulia', 'Luca', 'Sara', 'Alessio', 'Chiara', 'Davide', 'Martina', 'Federico', 'Elena', 'Matteo', 'Alice',
    'Simone', 'Francesca', 'Andrea', 'Valentina', 'Lorenzo', 'Giorgia', 'Riccardo', 'Beatrice', 'Nicola', 'Ilaria', 'Stefano', 'Noemi',
    'Gabriele', 'Aurora', 'Tommaso', 'Camilla', 'Pietro', 'Greta', 'Emanuele', 'Sofia', 'Fabio', 'Arianna', 'Daniele', 'Irene', 'Jacopo',
    'Marta', 'Samuele', 'Viola', 'Edoardo', 'Rebecca', 'Michele', 'Ludovica', 'Christian', 'Asia', 'Enea', 'Bianca'];
  const LAST = ['Bellini', 'Marchetti', 'Fabbri', 'Ferraro', 'Galli', 'Conti', 'De Luca', 'Mancini', 'Rizzo', 'Lombardi', 'Barbieri',
    'Fontana', 'Santoro', 'Mariani', 'Rinaldi', 'Caruso', 'Testa', 'Gatti', 'Pellegrini', 'Palumbo', 'Sanna', 'Farina', 'Monti',
    'Cattaneo', 'Orlando', 'Leone', 'Longo', 'Gentile', 'Martinelli', 'Vitale', 'Serra', 'Coppola', "D'Angelo", 'Bruno', 'Villa',
    'Marino', 'Messina', 'Esposito', 'Pinna', 'Ruggiero', 'Neri', 'Bianchi', 'Fiore', 'Silvestri', 'Grasso'];
  const ALIAS = ['Kraken', 'Corvo', 'Sirena', 'Bussola', 'Ruggine', 'Polvere', 'Scorpione', 'Gabbiano', 'Fulmine', 'Volpe', 'Ago',
    'Pepe', 'Nebbia', 'Tempesta', 'Brigante', 'Corallo', 'Lama', 'Inchiostro', 'Mezzanotte', 'Tritone', 'Spugna', 'Uncino'];
  const BIO_EXTRA = ['Disegna ogni pezzo a mano, niente copie.', 'Ama i progetti grandi: schiene, maniche, gambe.',
    'Consulenze gratuite il sabato mattina.', 'Ha fatto guest spot in mezza Europa.', 'Colleziona flash vintage degli anni Cinquanta.',
    'Ex illustratore: porta il fumetto sulla pelle.', 'Lavora con inchiostri vegani.', 'Specialità: cover-up impossibili.',
    'Ogni lunedì disegna flash nuovi.', 'Ha la mano più leggera della città, giurano i clienti.'];
  const POSTS = [
    '🔥 Flash day sabato prossimo: disegni pronti a prezzo fisso, si entra in ordine di arrivo!',
    '📅 Agenda di gennaio aperta: scriveteci in chat o con una richiesta.',
    '✨ Nuovi flash appesi in vetrina, passate a curiosare.',
    '🎁 Buoni regalo disponibili: un tatuaggio è il regalo che resta.',
    '🧼 Ricordate: dopo il tatuaggio crema, niente sole e niente mare per due settimane.',
    '🏴‍☠️ Questa settimana studio aperto anche la domenica pomeriggio.'
  ];

  D.build = function () {
    const r = IM.rng('inkmap-seed-7');
    const now = Date.now();
    const today = IM.today();
    const day = 86400000;
    const usedNames = new Set();
    const personName = () => {
      for (let i = 0; i < 50; i++) {
        const n = IM.pick(r, FIRST) + ' ' + IM.pick(r, LAST);
        if (!usedNames.has(n)) { usedNames.add(n); return n; }
      }
      return IM.pick(r, FIRST) + ' ' + IM.pick(r, LAST) + ' ' + IM.rint(r, 2, 9);
    };

    const studios = [], artists = [], works = [], posts = [];
    const mkWorks = (artist, n) => {
      for (let i = 0; i < n; i++) {
        const tag = IM.pick(r, artist.tags);
        const style = D.TAG_RENDER[tag] || 'traditional';
        works.push({
          id: artist.id + '-w' + i, artistId: artist.id, studioId: artist.studioId, tag, style,
          motif: IM.pick(r, D.MOTIFS[style]), seed: IM.rint(r, 1, 99999), likes: IM.rint(r, 12, 940),
          t: now - IM.rint(r, 1, 200) * day
        });
      }
    };

    STUDIOS.forEach(([id, name, city, address, cap, tags, tagline, chat, dla, dlo], idx) => {
      const c = IM.geo.cityByName(city);
      const s = {
        id, name, city, region: c.region, address, cap, lat: +(c.lat + dla).toFixed(5), lon: +(c.lon + dlo).toFixed(5),
        tags, tagline, chatEnabled: chat, reply: IM.pick(r, ['~5 min', '~15 min', '~1 ora', 'in giornata']),
        desc: tagline + ' ' + IM.pick(r, ['Studio privato, si lavora su appuntamento.', 'Ambiente sterile, musica alta e caffè sempre pronto.',
          'Progetti personalizzati dal primo schizzo all\'ultimo punto.', 'Studio con sala d\'attesa piena di flash da sfogliare.']),
        hours: { days: IM.pick(r, [[2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6], [2, 3, 4, 5, 6, 7]]), from: IM.pick(r, ['10:00', '10:30', '11:00']), to: IM.pick(r, ['19:00', '19:30', '20:00']) },
        palette: idx % 6, likes: IM.rint(r, 180, 4200), founded: IM.rint(r, 1998, 2023),
        status: 'approved', suspended: false, email: 'ciao@' + IM.norm(name).replace(/[^a-z0-9]/g, '') + '.example',
        piva: String(IM.rint(r, 10000000, 99999999)) + String(IM.rint(r, 100, 999)), ownerId: id === 's01' ? 'u-studio' : null,
        createdAt: now - IM.rint(r, 30, 400) * day, isNew: false
      };
      studios.push(s);
      const nArt = id === 's01' ? 3 : IM.rint(r, 2, 3);
      for (let a = 0; a < nArt; a++) {
        let fullName = personName();
        if (id === 's01' && a === 0) fullName = 'Marco Bellini';
        const myTags = IM.pickN(r, tags.filter((t) => !t.includes('_')), IM.rint(r, 1, 2));
        if (r() < 0.25) myTags.push(IM.pick(r, ['#lettering', '#fineline', '#blackwork', '#colore', '#minimal']));
        const art = {
          id: id + '-a' + a, name: fullName, alias: (id === 's01' && a === 0) ? 'Corsaro' : (r() < 0.5 ? IM.pick(r, ALIAS) : ''),
          studioId: id, guest: false, tags: Array.from(new Set(myTags)), years: IM.rint(r, 2, 22), seed: IM.rint(r, 1, 999999),
          bio: '', status: 'approved'
        };
        art.bio = 'Tatua da ' + art.years + ' anni. Il suo forte: ' + art.tags.join(' ') + '. ' + IM.pick(r, BIO_EXTRA);
        artists.push(art);
        mkWorks(art, IM.rint(r, 4, 6));
      }
      const np = IM.rint(r, 1, 2);
      IM.pickN(r, POSTS, np).forEach((txt, i) => posts.push({ id: id + '-p' + i, studioId: id, text: txt, t: now - IM.rint(r, 1, 30) * day }));
    });

    // Guest artist approvati con il loro tour
    const sById = (sid) => studios.find((s) => s.id === sid);
    const stop = (sid, a, b) => { const s = sById(sid); return { id: IM.uid('ts'), city: s.city, region: s.region, lat: s.lat, lon: s.lon, studioId: sid, start: IM.addDays(today, a), end: IM.addDays(today, b) }; };
    const GUESTS = [
      { id: 'g1', name: 'Luna Ferri', alias: '', tags: ['#fineline', '#botanico', '#microrealismo'], from: 'Bologna', bio: 'Fiori, foglie e micro-dettagli. Viaggia tutto l\'anno di studio in studio con la sua valigia di aghi.', tour: [['s01', -2, 3], ['s19', 8, 13], ['s23', 18, 24], ['s37', 32, 38]] },
      { id: 'g2', name: 'Diego Russo', alias: 'Kraken', tags: ['#blackwork', '#darkart'], from: 'Torino', bio: 'Nero pieno e soggetti oscuri. Le sue maniche blackwork sono finite su riviste di settore in tutta Europa.', tour: [['s05', -20, -15], ['s08', 4, 9], ['s16', 14, 18], ['s28', 25, 30], ['s31', 36, 40]] },
      { id: 'g3', name: 'Aiko Moretti', alias: '', tags: ['#japanese', '#neotraditional'], from: 'Venezia', bio: 'Metà giapponese e metà veneziana: draghi, carpe koi e onde, rigorosamente a mano libera.', tour: [['s12', 1, 6], ['s15', 9, 12], ['s16', 20, 25], ['s25', 30, 35], ['s40', 45, 50]] },
      { id: 'g4', name: 'Sven Lindqvist', alias: 'Rune', tags: ['#tribal', '#geometrico', '#dotwork'], from: 'Stoccolma', bio: 'Dalla Svezia con furore: simboli nordici, geometrie e dotwork. In Italia solo poche settimane l\'anno.', tour: [['s11', 6, 10], ['s13', 13, 16], ['s02', 19, 23], ['s38', 40, 46]] }
    ];
    GUESTS.forEach((g) => {
      const art = { id: g.id, name: g.name, alias: g.alias, studioId: null, guest: true, from: g.from, tags: g.tags, years: IM.rint(r, 6, 18), seed: IM.rint(r, 1, 999999), bio: g.bio, status: 'approved', tour: g.tour.map(([sid, a, b]) => stop(sid, a, b)) };
      artists.push(art);
      mkWorks(art, 6);
    });

    const requests = [
      { id: 'r1', kind: 'studio', status: 'pending', t: now - 2 * day, note: '',
        payload: { name: 'Isola del Tesoro Ink', owner: 'Salvatore Lombardo', email: 'ciao@isoladeltesoro.example', piva: '01234567897', region: 'sic', city: 'Trapani', address: 'Via Fardella 210', cap: '91100', lat: 38.0195, lon: 12.5260, tags: ['#traditional', '#nautico', '#colore'], desc: 'Studio nuovo sul porto di Trapani: tradizionale, nautico e tanta voglia di colore.', chatEnabled: true } },
      { id: 'r2', kind: 'studio', status: 'pending', t: now - 3 * 3600000, note: '',
        payload: { name: 'Mezzaluna Tattoo', owner: 'Chiara Del Fabbro', email: 'info@mezzaluna.example', piva: '02345678904', region: 'fvg', city: 'Udine', address: 'Via Mercatovecchio 18', cap: '33100', lat: 46.0640, lon: 13.2350, tags: ['#fineline', '#botanico', '#minimal'], desc: 'Fineline e botanico in pieno centro. Due artiste, un gatto e tanta luce.', chatEnabled: false } },
      { id: 'r3', kind: 'guest', status: 'pending', t: now - 5 * 3600000, note: '',
        payload: { name: 'Tommaso Greco', alias: 'Inkpirate', email: 'tommaso@inkpirate.example', from: 'Lecce', tags: ['#neotraditional', '#cartoon'], bio: 'Personaggi cartoon e neotradizionale super colorato. Primo tour in Italia!',
          tour: [stop('s28', 20, 24), stop('s31', 30, 35), stop('s32', 40, 44)] } },
      { id: 'r4', kind: 'studio', status: 'changes', t: now - 6 * day, note: "Manca una foto dell'insegna e del locale.",
        payload: { name: 'Corvo Bianco Tattoo', owner: 'Elia Neri', email: 'corvo@bianco.example', piva: '03456789012', region: 'tos', city: 'Siena', address: 'Via di Città 66', cap: '53100', lat: 43.3170, lon: 11.3310, tags: ['#blackwork', '#ornamentale'], desc: 'Blackwork e ornamentale tra le contrade.', chatEnabled: true } }
    ];

    const threads = [
      { id: 'th1', studioId: 's01', clientId: 'u-client', clientName: 'Giulia R.', unreadStudio: 1, unreadClient: 0, step: 0,
        messages: [
          { from: 'client', text: 'Ciao! Vorrei una rondine fineline sul polso, piccola. Avete posto a gennaio?', t: now - 50 * 60000 }
        ] },
      { id: 'th2', studioId: 's23', clientId: 'u-client', clientName: 'Giulia R.', unreadStudio: 0, unreadClient: 1, step: 2,
        messages: [
          { from: 'client', text: 'Buongiorno, fate ritratti di animali? Vorrei il mio cane sull\'avambraccio.', t: now - 2 * day },
          { from: 'studio', text: 'Certo! È la nostra specialità 🐶 Mandaci 2-3 foto nitide del tuo cane.', t: now - 2 * day + 20 * 60000 },
          { from: 'studio', text: 'Per un avambraccio servono circa 4 ore. Ti va una consulenza gratuita in studio?', t: now - day }
        ] }
    ];

    const clientReqs = [
      { id: 'cr1', studioId: 's01', clientId: 'u-client', clientName: 'Giulia R.', idea: 'Rondine fineline sul polso, con una piccola data romana sotto.', style: '#fineline', zone: 'Polso', size: 'S', budget: '100–200 €', artistId: 's01-a1', status: 'nuova', t: now - 4 * 3600000, reply: '' }
    ];

    const tickets = [
      { id: 'tk1', userId: 'u-studio', userName: 'Marco Bellini · Inchiostro Corsaro', role: 'studio', subject: 'Caricamento foto lento', category: 'Foto', body: 'Quando carico più di 5 foto insieme la pagina si blocca per qualche secondo.', status: 'in_lavorazione', t: now - 3 * day,
        replies: [{ from: 'admin', text: 'Ciao Marco! Stiamo migliorando la compressione delle immagini: la correzione arriva nel prossimo aggiornamento.', t: now - 2 * day }] },
      { id: 'tk2', userId: 'u-client', userName: 'Giulia R.', role: 'client', subject: 'La mappa non trova la mia posizione', category: 'Mappa', body: 'Ho dato il permesso ma il puntino "Sei qui" non compare.', status: 'aperto', t: now - 7 * 3600000, replies: [] },
      { id: 'tk3', userId: 'u-guest', userName: 'Luna Ferri (guest)', role: 'guest', subject: 'Date del tour sbagliate', category: 'Tour', body: 'La tappa di Firenze mostrava le date di dicembre invece che di gennaio.', status: 'risolto', t: now - 9 * day,
        replies: [{ from: 'admin', text: 'Sistemato! Era un problema di fuso orario. Grazie della segnalazione ⚓', t: now - 8 * day }] }
    ];

    const reportWork = works.find((w) => w.studioId === 's24');
    const reports = reportWork ? [{ id: 'rp1', workId: reportWork.id, reason: 'Non sembra un tatuaggio fatto in studio (foto presa da internet?)', by: 'Utente anonimo', t: now - 30 * 3600000, status: 'open' }] : [];

    const log = [
      { id: 'l1', t: now - 12 * day, text: 'Approvato lo studio «Aretusa Fineline» (Siracusa)', by: 'Capitano' },
      { id: 'l2', t: now - 10 * day, text: 'Rifiutato lo studio «Tattoo Express 24h»: dati P.IVA non validi', by: 'Capitano' },
      { id: 'l3', t: now - 6 * day, text: 'Richieste modifiche a «Corvo Bianco Tattoo»: manca foto dell\'insegna', by: 'Capitano' },
      { id: 'l4', t: now - 4 * day, text: 'Verificato il guest artist «Sven "Rune" Lindqvist»', by: 'Capitano' }
    ];

    const notifs = [
      { id: 'n1', userId: 'u-studio', text: 'Hai una nuova richiesta da Giulia R. 📩', t: now - 4 * 3600000, read: false },
      { id: 'n2', userId: 'u-guest', text: 'Il tuo profilo guest è verificato ✓', t: now - 20 * day, read: true }
    ];

    const users = {
      'u-admin': { id: 'u-admin', role: 'admin', name: 'Capitano', seed: 4242 },
      'u-client': { id: 'u-client', role: 'client', name: 'Giulia R.', seed: 777 },
      'u-studio': { id: 'u-studio', role: 'studio', name: 'Marco Bellini', studioId: 's01', seed: 0 },
      'u-guest': { id: 'u-guest', role: 'guest', name: 'Luna Ferri', artistId: 'g1', seed: 0 }
    };
    users['u-studio'].seed = artists.find((a) => a.id === 's01-a0').seed;
    users['u-guest'].seed = artists.find((a) => a.id === 'g1').seed;

    return { studios, artists, works, posts, requests, threads, clientReqs, tickets, reports, log, notifs, users };
  };
})(window.IM);
