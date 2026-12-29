/* =========================================================================
   Sample data for PREVIEW MODE ONLY.
   None of this is real: every record is flagged `sample: true` and shows a
   "Sample" tag. It is never written to the live (Firebase) database.
   ========================================================================= */
(function () {
  'use strict';
  const ICF = (window.ICF = window.ICF || {});

  ICF.buildDemoData = function () {
    const DAY = 864e5;
    const t0 = Date.now();
    const ymd = (days) =>
      new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' })
        .format(new Date(t0 + days * DAY));
    const at = (days, hhmm) => new Date(ymd(days) + 'T' + hhmm + ':00+05:30').toISOString();

    const users = {
      'demo-admin': { role: 'admin', name: 'ICF admin (preview)', email: 'admin@icf.demo', createdAt: t0 },
      'demo-fighter': { role: 'fighter', name: 'Arjun Menon', email: 'fighter@icf.demo', createdAt: t0 },
      'demo-club': { role: 'club', name: 'Sample Combat Academy', email: 'club@icf.demo', createdAt: t0 }
    };

    const clubs = {
      'demo-club': {
        ownerUid: 'demo-club', name: 'Sample Combat Academy', city: 'Kozhikode', state: 'Kerala',
        headCoach: 'Sample coach', founded: '2019', instagram: '', disciplines: ['MMA', 'Kickboxing'],
        about: 'A sample club used to preview the club dashboard.', thumb: '', photoId: '',
        verified: true, sample: true, createdAt: t0, updatedAt: t0
      },
      'sample-team': {
        ownerUid: 'sample-team', name: 'Demo Fight Team', city: 'Thrissur', state: 'Kerala',
        headCoach: 'Sample coach', founded: '2021', instagram: '', disciplines: ['MMA', 'Boxing'],
        about: 'A sample team used to preview the site.', thumb: '', photoId: '',
        verified: true, sample: true, createdAt: t0, updatedAt: t0
      }
    };
    const contacts = { coachPhone: '+91 90000 00002', managerName: 'Sample manager', managerPhone: '+91 90000 00003' };
    const clubPrivate = {
      'demo-club': Object.assign({ phone: '+91 90000 00000', email: 'club@icf.demo', address: 'Kozhikode, Kerala' }, contacts)
    };

    let n = 0;
    function fighter(id, owner, club, f) {
      n += 1;
      return [id, Object.assign({
        ownerUid: owner,
        clubId: club ? owner : null,
        clubName: club || f.clubName || '',
        nickname: '', gender: 'male', state: 'Kerala', country: 'India', reachCm: null, stance: 'orthodox',
        coach: '', instagram: '', thumb: '', photoId: '', bio: '',
        verified: true, featured: false, sample: true,
        createdAt: t0 - n * DAY, updatedAt: t0 - n * DAY
      }, f)];
    }
    const SCA = 'Sample Combat Academy';
    const DFT = 'Demo Fight Team';
    const fighterRows = [
      fighter('demo-fighter', 'demo-fighter', null, { firstName: 'Arjun', lastName: 'Menon', nickname: 'Storm', city: 'Kozhikode', heightCm: 175, weightKg: 69.5, reachCm: 178, disciplines: ['MMA'], level: 'pro', wins: 8, losses: 1, draws: 0, clubName: 'Independent', coach: 'Sample coach', featured: true, bio: 'Sample profile. Pressure fighter with a wrestling base.' }),
      fighter('f-rahul', 'sample-team', DFT, { firstName: 'Rahul', lastName: 'Varghese', nickname: 'Titan', city: 'Thrissur', heightCm: 178, weightKg: 70, reachCm: 183, stance: 'southpaw', disciplines: ['MMA', 'Kickboxing'], level: 'pro', wins: 7, losses: 2, draws: 0, featured: true, bio: 'Sample profile. Long southpaw striker.' }),
      fighter('f-fathima', 'demo-club', SCA, { firstName: 'Fathima', lastName: 'Rasheed', nickname: 'Flash', gender: 'female', city: 'Malappuram', heightCm: 160, weightKg: 52, reachCm: 162, disciplines: ['MMA'], level: 'amateur', wins: 4, losses: 0, draws: 0, featured: true }),
      fighter('f-anjali', 'sample-team', DFT, { firstName: 'Anjali', lastName: 'Krishnan', gender: 'female', city: 'Kannur', heightCm: 158, weightKg: 51.5, disciplines: ['Kickboxing', 'MMA'], level: 'amateur', wins: 3, losses: 1, draws: 0 }),
      fighter('f-nikhil', 'sample-team', DFT, { firstName: 'Nikhil', lastName: 'Joseph', nickname: 'Hammer', city: 'Kottayam', heightCm: 180, weightKg: 76.5, reachCm: 185, disciplines: ['Boxing', 'MMA'], level: 'semi-pro', wins: 5, losses: 2, draws: 1, featured: true }),
      fighter('f-shafi', 'sample-solo-1', null, { firstName: 'Mohammed', lastName: 'Shafi', nickname: 'Cobra', city: 'Kozhikode', heightCm: 177, weightKg: 77, reachCm: 180, stance: 'switch', disciplines: ['Muay Thai', 'MMA'], level: 'semi-pro', wins: 6, losses: 3, draws: 0, clubName: 'Independent' }),
      fighter('f-vishnu', 'demo-club', SCA, { firstName: 'Vishnu', lastName: 'Prasad', city: 'Palakkad', heightCm: 170, weightKg: 65.5, disciplines: ['Kickboxing'], level: 'amateur', wins: 2, losses: 1, draws: 0 }),
      fighter('f-adil', 'sample-team', DFT, { firstName: 'Adil', lastName: 'Hameed', nickname: 'Rocket', city: 'Kozhikode', heightCm: 168, weightKg: 65, stance: 'southpaw', disciplines: ['MMA', 'Kickboxing'], level: 'amateur', wins: 3, losses: 0, draws: 0 }),
      fighter('f-sreejith', 'sample-solo-2', null, { firstName: 'Sreejith', lastName: 'Nair', nickname: 'Iron', city: 'Thiruvananthapuram', heightCm: 183, weightKg: 83.5, reachCm: 188, disciplines: ['MMA'], level: 'pro', wins: 9, losses: 3, draws: 0, clubName: 'Independent', featured: true }),
      fighter('f-kevin', 'demo-club', SCA, { firstName: 'Kevin', lastName: 'Thomas', city: 'Ernakulam', heightCm: 181, weightKg: 83, disciplines: ['Grappling', 'MMA'], level: 'semi-pro', wins: 4, losses: 2, draws: 0 }),
      fighter('f-sanjay', 'demo-club', SCA, { firstName: 'Sanjay', lastName: 'Kumar', city: 'Kozhikode', heightCm: 172, weightKg: 70, disciplines: ['MMA'], level: 'amateur', wins: 1, losses: 0, draws: 0, verified: false })
    ];
    const fighters = {};
    const fighterPrivate = {};
    fighterRows.forEach(([id, f]) => {
      fighters[id] = f;
      fighterPrivate[id] = {
        dob: '2000-01-01', phone: '+91 90000 00000', email: '', emergencyName: 'Sample contact',
        emergencyPhone: '+91 90000 00001', bloodGroup: 'O+', medical: '', guardianName: 'Sample guardian', guardianPhone: '+91 90000 00005'
      };
    });
    Object.assign(fighterPrivate['demo-fighter'], contacts);

    const allClasses = ['atomweight', 'strawweight', 'flyweight', 'bantamweight', 'featherweight', 'lightweight', 'welterweight', 'middleweight', 'light-heavyweight', 'heavyweight'];
    // Sample entries have letters of their own, so the first real entry gets the first real number (ICFNAC000501)
    const sampleEntries = { entryLetters: 'SAMPLE', entryFirst: 1 };
    const events = {
      // For trying out ticket booking: three prices on sale and one sold out. No fighter registration.
      'e-tickets': {
        title: 'ICF Championship Night (sample)', tagline: 'Sample event for trying out ticket booking. Not a real event.',
        startsAt: at(60, '18:00'), venue: 'Sample arena', address: 'Kozhikode, Kerala', city: 'Kozhikode', mapUrl: '',
        description: 'A sample event with tickets on sale, so you can try booking and payment. The prices are not real.',
        cover: '', posterId: '', disciplines: ['Kickboxing', 'Boxing'], weightClasses: allClasses,
        registrationOpen: false, registrationDeadline: '', ticketsOpen: true,
        tiers: {
          general: { name: 'General', price: 300, note: 'Sample price', soldOut: false, order: 0 },
          premium: { name: 'Premium', price: 750, note: 'Sample price', soldOut: false, order: 1 },
          vip: { name: 'VIP', price: 1500, note: 'Sample price', soldOut: false, order: 2 },
          ringside: { name: 'Ringside', price: 3000, note: 'Sample price', soldOut: true, order: 3 }
        },
        published: true, status: 'upcoming', sample: true, ...sampleEntries, createdAt: t0, updatedAt: t0
      },
      'e-next': {
        title: 'ICF Fight Night (sample)', tagline: 'Sample event to preview the site. Not a real event.',
        startsAt: at(45, '19:00'), venue: 'Sample venue', address: 'Kozhikode, Kerala', city: 'Kozhikode', mapUrl: '',
        description: 'This is a sample event created for preview mode. Real events are added by ICF admins in the admin panel.',
        cover: '', posterId: '', disciplines: ['MMA', 'Kickboxing'], weightClasses: allClasses,
        registrationOpen: true, registrationDeadline: ymd(30), ticketsOpen: true,
        tiers: {
          general: { name: 'General', price: 500, note: 'Sample price', soldOut: false, order: 0 },
          premium: { name: 'Premium', price: 1000, note: 'Sample price', soldOut: false, order: 1 },
          'front-row': { name: 'Front row', price: 2500, note: 'Sample price', soldOut: false, order: 2 }
        },
        published: true, status: 'upcoming', sample: true, ...sampleEntries, createdAt: t0, updatedAt: t0
      },
      'e-later': {
        title: 'ICF Summer Series (sample)', tagline: 'Sample event. Registration is open in preview mode.',
        startsAt: at(110, '18:30'), venue: 'Sample venue', address: 'Kozhikode, Kerala', city: 'Kozhikode', mapUrl: '',
        description: 'A second sample event with registration open and no bout list yet.',
        cover: '', posterId: '', disciplines: ['MMA', 'Kickboxing', 'Muay Thai'], weightClasses: allClasses,
        registrationOpen: true, registrationDeadline: ymd(95), ticketsOpen: false, tiers: {},
        published: true, status: 'upcoming', sample: true, ...sampleEntries, createdAt: t0, updatedAt: t0
      },
      'e-past': {
        title: 'ICF Kerala Clash (sample)', tagline: 'Sample results to preview past events.',
        startsAt: at(-70, '18:30'), venue: 'Sample venue', address: 'Kozhikode, Kerala', city: 'Kozhikode', mapUrl: '',
        description: 'A sample past event with results.',
        cover: '', posterId: '', disciplines: ['MMA'], weightClasses: allClasses,
        registrationOpen: false, registrationDeadline: '', ticketsOpen: false, tiers: {},
        published: true, status: 'completed', sample: true, ...sampleEntries, createdAt: t0, updatedAt: t0
      }
    };

    const referees = {
      'ref-1': { name: 'Sample referee 1', phone: '+91 90000 00005', licenceNo: 'SAMPLE-R1', sample: true, createdAt: t0, updatedAt: t0 },
      'ref-2': { name: 'Sample referee 2', phone: '+91 90000 00006', licenceNo: 'SAMPLE-R2', sample: true, createdAt: t0, updatedAt: t0 }
    };
    function corner(id) {
      const f = fighters[id];
      return { fighterId: id, name: f.firstName + ' ' + f.lastName, club: f.clubName || '', record: f.wins + '-' + f.losses + '-' + f.draws };
    }
    // order is the bout number: 1 is the first bout of the event
    function bout(eventId, order, startsAt, segment, red, blue, refereeId, extra) {
      return Object.assign({
        eventId, order, startsAt, segment, discipline: 'MMA', category: '', weightClass: 'lightweight', catchweightKg: null,
        rounds: 3, roundMinutes: 5, titleFight: false, refereeId, refereeName: referees[refereeId].name,
        red: corner(red), blue: corner(blue), fighterIds: [red, blue], result: null, sample: true, createdAt: t0, updatedAt: t0
      }, extra);
    }
    const bouts = {
      'b-4': bout('e-next', 1, at(45, '19:00'), 'prelims', 'f-adil', 'f-vishnu', 'ref-1', { weightClass: 'featherweight', discipline: 'Kickboxing', roundMinutes: 2 }),
      'b-3': bout('e-next', 2, at(45, '19:15'), 'main-card', 'f-fathima', 'f-anjali', 'ref-2', { weightClass: 'strawweight', roundMinutes: 3 }),
      'b-2': bout('e-next', 3, at(45, '19:35'), 'co-main', 'f-nikhil', 'f-shafi', 'ref-1', { weightClass: 'welterweight' }),
      'b-1': bout('e-next', 4, at(45, '20:00'), 'main-event', 'demo-fighter', 'f-rahul', 'ref-2', { titleFight: true }),
      'b-6': bout('e-past', 1, at(-70, '18:30'), 'co-main', 'f-shafi', 'f-nikhil', 'ref-1', { weightClass: 'welterweight', result: { winner: 'red', method: 'Decision (split)', round: 3, time: '5:00' } }),
      'b-5': bout('e-past', 2, at(-70, '18:55'), 'main-event', 'f-sreejith', 'f-kevin', 'ref-2', { weightClass: 'middleweight', result: { winner: 'red', method: 'Submission', round: 2, time: '3:12' } })
    };

    // No sample videos: the preview shows ICF's real videos from js/content.js.
    const videos = {};

    function reg(eventId, fighterId, status, extra) {
      const f = fighters[fighterId];
      return [eventId + '_' + fighterId, Object.assign({
        eventId, fighterId, eventTitle: events[eventId].title, fighterName: f.firstName + ' ' + f.lastName,
        clubId: f.clubId, clubName: f.clubName, ownerUid: f.ownerUid, discipline: 'MMA',
        weightClass: 'lightweight', weightKg: f.weightKg, level: f.level, notes: '', status,
        adminNote: '', boutId: '', sample: true, createdAt: t0 - DAY, updatedAt: t0 - DAY
      }, extra)];
    }
    const registrations = Object.fromEntries([
      reg('e-next', 'demo-fighter', 'matched', { boutId: 'b-1' }),
      reg('e-next', 'f-vishnu', 'matched', { boutId: 'b-4', discipline: 'Kickboxing', weightClass: 'featherweight' }),
      reg('e-next', 'f-fathima', 'matched', { boutId: 'b-3', weightClass: 'strawweight' }),
      reg('e-next', 'f-rahul', 'matched', { boutId: 'b-1' }),
      reg('e-next', 'f-anjali', 'matched', { boutId: 'b-3', weightClass: 'strawweight' }),
      reg('e-next', 'f-nikhil', 'matched', { boutId: 'b-2', weightClass: 'welterweight' }),
      reg('e-next', 'f-shafi', 'matched', { boutId: 'b-2', weightClass: 'welterweight' }),
      reg('e-next', 'f-adil', 'matched', { boutId: 'b-4', discipline: 'Kickboxing', weightClass: 'featherweight' }),
      reg('e-later', 'f-kevin', 'pending', { weightClass: 'middleweight', notes: 'Sample registration.' }),
      reg('e-later', 'f-sanjay', 'pending', { notes: 'Sample registration from a fighter awaiting verification.' }),
      reg('e-later', 'demo-fighter', 'approved', {})
    ]);

    const tickets = {}; // no sample tickets

    const messages = {
      'm-1': {
        name: 'Sample visitor', email: 'visitor@example.com', phone: '', subject: 'Sample message',
        message: 'This is a sample contact message so you can preview the admin inbox.', read: false, createdAt: t0 - 3 * DAY
      }
    };

    // Shop: placeholder products so the Shop page and Admin > Shop can be previewed. Names and prices are not real.
    const product = (name, price, sizes, sort, extra) => Object.assign({
      name, price, sizes, sort, thumb: '', inStock: true, published: true, sample: true,
      description: 'Sample product to preview the shop. ICF adds its real products in Admin > Shop.',
      createdAt: t0, updatedAt: t0
    }, extra);
    const products = {
      'p-tee': product('ICF T-shirt', 499, ['S', 'M', 'L', 'XL', 'XXL'], 1),
      'p-hoodie': product('ICF hoodie', 1199, ['M', 'L', 'XL'], 2),
      'p-shorts': product('ICF fight shorts', 899, ['S', 'M', 'L', 'XL'], 3, { inStock: false }),
      'p-bottle': product('ICF water bottle', 299, [], 4)
    };
    const orders = {
      'o-1': {
        ref: 'SAMPLE', productId: 'p-tee', productName: 'ICF T-shirt', size: 'L', qty: 2, unitPrice: 499, total: 998,
        name: 'Sample buyer', phone: '+91 90000 00004', email: '', delivery: 'pickup', address: '', note: '',
        status: 'new', adminNote: '', sample: true, createdAt: t0 - DAY, updatedAt: t0 - DAY
      }
    };

    return {
      password: 'demo1234',
      accounts: [['admin@icf.demo', 'demo-admin'], ['fighter@icf.demo', 'demo-fighter'], ['club@icf.demo', 'demo-club']],
      db: {
        users, clubs, clubPrivate, fighters, fighterPrivate, events, bouts, registrations, tickets, messages, videos, products, orders, referees, boutLists: {}, counters: {}, media: {},
        settings: {
          phone: '', whatsapp: '', upiId: 'preview-only@invalid', upiName: 'International Combat Federation',
          ticketNote: 'Preview mode: this UPI ID is not real. Do not pay.', announcement: '', announcementOn: false,
          weightClasses: [], disciplines: []
        }
      }
    };
  };
})();
