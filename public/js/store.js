/* =========================================================================
   ICF data layer
   Two stores with exactly the same methods:
     DemoStore  preview mode: saves in this browser (localStorage)
     LiveStore  live site: Firebase Authentication + Cloud Firestore
   Pages only ever talk to ICF.store, so they work the same in both modes.
   ========================================================================= */
(function () {
  'use strict';

  const ICF = (window.ICF = window.ICF || {});
  const CFG = window.ICF_CONFIG || {};
  const FIREBASE_VERSION = '13.5.1';
  const ADMIN_EMAILS = (CFG.adminEmails || []).map((e) => String(e).trim().toLowerCase());
  const DEMO_ADMIN = 'admin@icf.demo';

  const SEGMENTS = ['main-event', 'co-main', 'main-card', 'prelims'];
  const VIDEO_KINDS = ['fight', 'event', 'highlights', 'weighin', 'interview', 'promo'];
  // The old "waitlist" status is gone: registrations saved with it go back to review.
  const currentReg = (r) => (r.status === 'waitlist' ? Object.assign(r, { status: 'pending' }) : r);
  const REG_STATUSES = ['pending', 'approved', 'rejected', 'matched', 'withdrawn'];
  const TICKET_STATUSES = ['pending', 'confirmed', 'cancelled'];
  const ORDER_STATUSES = ['new', 'confirmed', 'done', 'cancelled'];
  const MAX_ORDER_QTY = 10;

  class StoreError extends Error {
    constructor(code, message) {
      super(message || code);
      this.name = 'StoreError';
      this.code = code;
    }
  }

  /* ---------- small helpers ---------- */
  const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  function randomString(n, alphabet) {
    alphabet = alphabet || CODE_ALPHABET;
    const bytes = new Uint32Array(n);
    crypto.getRandomValues(bytes);
    let out = '';
    for (let i = 0; i < n; i++) out += alphabet[bytes[i] % alphabet.length];
    return out;
  }
  const newId = () => randomString(20, 'abcdefghijkmnopqrstuvwxyz0123456789');
  function bookingCode() {
    const s = randomString(8);
    return 'ICF-' + s.slice(0, 4) + '-' + s.slice(4);
  }
  function normCode(code) {
    const s = String(code || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    const body = s.startsWith('ICF') ? s.slice(3) : s;
    return body.length === 8 ? 'ICF-' + body.slice(0, 4) + '-' + body.slice(4) : String(code || '').trim().toUpperCase();
  }
  const now = () => Date.now();
  const copy = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
  const lower = (s) => String(s == null ? '' : s).trim().toLowerCase();
  const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max || 500);
  const bool = (v) => v === true || v === 'true' || v === 'on' || v === 1 || v === '1';
  function num(v) {
    if (v === '' || v == null) return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 10) / 10 : null;
  }
  function int(v) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
  }
  const list = (v) => (Array.isArray(v) ? v.map((x) => str(x, 60)).filter(Boolean) : []);
  const img = (v) => (typeof v === 'string' && /^data:image\/(png|jpe?g|webp);base64,/.test(v) ? v : '');
  // an image that ships with the website files (assets/...)
  const siteImg = (v) => (typeof v === 'string' && /^assets\/[\w./-]+\.(png|jpe?g|webp)$/.test(v) && !v.includes('..') ? v : '');
  function slug(v) {
    return lower(v).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  }
  function igHandle(v) {
    const s = str(v, 200);
    const m = s.match(/instagram\.com\/([A-Za-z0-9._]+)/i);
    return (m ? m[1] : s.replace(/^@/, '')).replace(/[^A-Za-z0-9._]/g, '').slice(0, 30);
  }
  function httpUrl(v) {
    const s = str(v, 500);
    return /^https?:\/\/[^\s]+$/i.test(s) ? s : '';
  }
  // The 11-character video id from any YouTube link (watch, youtu.be, shorts, live, embed) or a bare id.
  function youtubeId(v) {
    const s = str(v, 300);
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    const m = s.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/i);
    return m ? m[1] : '';
  }
  const fullName = (f) => [f && f.firstName, f && f.lastName].filter(Boolean).join(' ');
  const unique = (list) => Array.from(new Set(list.filter(Boolean)));
  // A championship class as the registration form saves it: "Seniors, 66 kg" is the age group and the weight category
  function classParts(v) {
    const m = /^(.+), (\d+(?:\.\d+)?\+? kg)$/.exec(String(v || ''));
    return m ? { group: m[1], weight: m[2] } : { group: '', weight: '' };
  }
  /* ---------- weight categories ----------
     From the championship poster (js/content.js): every age group has its own list. A number is an upper limit
     (57 is "up to 57 kg"); "45+" is the open class above the last limit. Fighter profiles use the named classes in Settings instead (Flyweight...). */
  const weights = (() => {
    const isOpen = (w) => /\+$/.test(String(w));
    const text = (w) => w + ' kg';
    const label = (w) => (isOpen(w) ? text(w) : 'Up to ' + text(w));
    // Age in a year, counted by birth year
    function ageIn(dob, year) {
      const y = parseInt(String(dob || '').slice(0, 4), 10);
      return y > 1900 ? year - y : null;
    }
    const groupsFor = (table, age) => (age == null ? table.categories : table.categories.filter((g) => age >= g.minAge && (g.maxAge == null || age <= g.maxAge)));
    // The age-specific group first (Masters before Seniors), else the first that fits
    const bestGroup = (groups) => groups.slice().sort((a, b) => b.minAge - a.minAge)[0] || null;
    // The lightest category the weight fits; above the last limit, the open class it falls in
    function fit(g, kg) {
      const n = Number(kg);
      if (!g || !n) return null;
      const under = g.weights.find((w) => !isOpen(w) && n <= w);
      if (under != null) return under;
      const open = g.weights.filter(isOpen);
      return open.filter((w) => n > parseFloat(w)).pop() || open[0] || null;
    }
    // The category a form starts with: the saved one ("57 kg") if the age group has it, else the one the weight fits.
    // follow: it still goes with the weight, because nobody picked another one.
    function start(g, saved, kg) {
      const fits = fit(g, kg);
      const own = g ? g.weights.find((w) => text(w) === saved) : null;
      return own == null ? { pick: fits, follow: true } : { pick: own, follow: own === fits };
    }
    return { text, label, ageIn, groupsFor, bestGroup, fit, start };
  })();
  const boutNames = (b) => [b.red, b.blue].map((c) => (c && c.name) || 'To be announced').join(' vs ');
  const recordText = (f) => int(f && f.wins) + '-' + int(f && f.losses) + '-' + int(f && f.draws);
  const withId = (id, v) => Object.assign({ id }, copy(v));
  const byStart = (a, b) => String(a.startsAt || '9999').localeCompare(String(b.startsAt || '9999'));
  const byOrder = (a, b) => (a.order || 0) - (b.order || 0) || (a.createdAt || 0) - (b.createdAt || 0);
  const newest = (a, b) => (b.createdAt || 0) - (a.createdAt || 0);
  function normRole(role, email) {
    if (role === 'fighter' || role === 'club') return role;
    return ADMIN_EMAILS.includes(lower(email)) || lower(email) === DEMO_ADMIN ? 'admin' : 'fighter';
  }

  /* ---------- entry numbers: letters and a running number, like ICFNAC000501 ----------
     A fighter gets one when ICF approves the registration. Events that use the same letters share one count,
     kept in counters/<letters>, so no number is given twice. */
  const ENTRY = Object.assign({ letters: 'ICFNAC', first: 501 }, CFG.entryNumbers);
  const entryLetters = (v) => str(v, 12).toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const entryNo = (letters, n) => letters + String(n).padStart(6, '0');
  const entrySeries = (ev) => ({ letters: (ev && ev.entryLetters) || ENTRY.letters, first: (ev && ev.entryFirst) || ENTRY.first });
  const nextEntry = (first, last) => Math.max(first, (last || 0) + 1);

  /* ---------- cleaners: every write goes through one of these ---------- */
  // Kept with the private details: only the account's owner and ICF admins can read them
  function cleanContacts(d) {
    return { coachPhone: str(d.coachPhone, 20), managerName: str(d.managerName, 60), managerPhone: str(d.managerPhone, 20) };
  }
  function cleanFighter(d) {
    d = d || {};
    return {
      firstName: str(d.firstName, 40),
      lastName: str(d.lastName, 40),
      nickname: str(d.nickname, 40).replace(/^["'\u201c\u201d]+|["'\u201c\u201d]+$/g, ''),
      gender: d.gender === 'female' ? 'female' : 'male',
      city: str(d.city, 60),
      state: str(d.state, 60),
      country: str(d.country, 60),
      heightCm: num(d.heightCm),
      weightKg: num(d.weightKg),
      weightCategory: slug(d.weightCategory), // the weight class picked in the profile: "lightweight"
      reachCm: num(d.reachCm),
      stance: ['orthodox', 'southpaw', 'switch'].includes(d.stance) ? d.stance : '',
      disciplines: list(d.disciplines).slice(0, 8),
      level: ['amateur', 'semi-pro', 'pro'].includes(d.level) ? d.level : 'amateur',
      wins: int(d.wins),
      losses: int(d.losses),
      draws: int(d.draws),
      clubName: str(d.clubName, 80),
      coach: str(d.coach, 60),
      instagram: igHandle(d.instagram),
      bio: str(d.bio, 600),
      thumb: img(d.thumb),
      photoId: str(d.photoId, 80)
    };
  }
  function cleanFighterPrivate(d) {
    d = d || {};
    return Object.assign(cleanContacts(d), {
      dob: str(d.dob, 10),
      phone: str(d.phone, 20),
      email: str(d.email, 120),
      emergencyName: str(d.emergencyName, 60),
      emergencyPhone: str(d.emergencyPhone, 20),
      bloodGroup: str(d.bloodGroup, 5),
      address: str(d.address, 200),
      medical: str(d.medical, 600),
      guardianName: str(d.guardianName, 60),
      guardianPhone: str(d.guardianPhone, 20)
    });
  }
  function cleanClub(d) {
    d = d || {};
    return {
      name: str(d.name, 80),
      city: str(d.city, 60),
      state: str(d.state, 60),
      headCoach: str(d.headCoach, 60),
      founded: str(d.founded, 4).replace(/\D/g, ''),
      instagram: igHandle(d.instagram),
      about: str(d.about, 600),
      disciplines: list(d.disciplines).slice(0, 8),
      thumb: img(d.thumb),
      photoId: str(d.photoId, 80)
    };
  }
  function cleanClubPrivate(d) {
    d = d || {};
    return Object.assign(cleanContacts(d), { phone: str(d.phone, 20), email: str(d.email, 120), address: str(d.address, 200) });
  }
  function cleanReferee(d) {
    d = d || {};
    return { name: str(d.name, 60), phone: str(d.phone, 20), licenceNo: str(d.licenceNo, 40) };
  }
  function tierList(tiers) {
    if (Array.isArray(tiers)) return tiers;
    return Object.keys(tiers || {})
      .map((id) => Object.assign({ id }, tiers[id]))
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  }
  function cleanTiers(tiers) {
    const out = {};
    tierList(tiers).forEach((t, i) => {
      const name = str(t && t.name, 40);
      if (!name) return;
      let id = slug(t.id || name) || 'tier';
      while (out[id]) id += '-' + (i + 1);
      out[id] = { name, price: int(t.price), note: str(t.note, 140), soldOut: bool(t.soldOut), order: i };
    });
    return out;
  }
  function cleanEvent(d) {
    d = d || {};
    return {
      title: str(d.title, 80),
      tagline: str(d.tagline, 140),
      startsAt: str(d.startsAt, 40),
      endsOn: str(d.endsOn, 10), // the last day, for an event longer than one day
      venue: str(d.venue, 80),
      address: str(d.address, 160),
      city: str(d.city, 60),
      mapUrl: httpUrl(d.mapUrl),
      description: str(d.description, 3000),
      cover: img(d.cover) || siteImg(d.cover),
      posterId: str(d.posterId, 80),
      disciplines: list(d.disciplines),
      weightClasses: list(d.weightClasses),
      registrationOpen: bool(d.registrationOpen),
      registrationDeadline: str(d.registrationDeadline, 10),
      entryLetters: entryLetters(d.entryLetters),
      entryFirst: Math.min(999999, int(d.entryFirst)),
      ticketsOpen: bool(d.ticketsOpen),
      tiers: cleanTiers(d.tiers),
      published: bool(d.published),
      status: ['upcoming', 'completed', 'cancelled'].includes(d.status) ? d.status : 'upcoming'
    };
  }
  function cleanCorner(c) {
    c = c || {};
    return { fighterId: str(c.fighterId, 80), name: str(c.name, 80), club: str(c.club, 80), record: str(c.record, 20) };
  }
  function cleanResult(r) {
    if (!r || !['red', 'blue', 'draw', 'nc'].includes(r.winner)) return null;
    return { winner: r.winner, method: str(r.method, 60), round: int(r.round) || null, time: str(r.time, 8) };
  }
  // The result is saved on its own, with saveResult
  function cleanBout(d) {
    d = d || {};
    const red = cleanCorner(d.red);
    const blue = cleanCorner(d.blue);
    const refereeId = str(d.refereeId, 80);
    return {
      eventId: str(d.eventId, 80),
      order: Math.min(9999, int(d.order)), // the bout number: 1 is the first bout
      startsAt: str(d.startsAt, 40), // a day without a time means the time isn't set yet
      segment: SEGMENTS.includes(d.segment) ? d.segment : 'main-card',
      discipline: str(d.discipline, 40),
      ruleset: str(d.ruleset, 40), // the kickboxing event, like "K1"
      category: str(d.category, 40) || classParts(d.weightClass).group,
      weightClass: str(d.weightClass, 40),
      catchweightKg: num(d.catchweightKg),
      rounds: Math.min(12, Math.max(1, int(d.rounds) || 3)),
      roundMinutes: num(d.roundMinutes) || 3,
      titleFight: bool(d.titleFight),
      refereeId,
      refereeName: refereeId ? str(d.refereeName, 60) : '',
      red,
      blue,
      fighterIds: [red.fighterId, blue.fighterId].filter(Boolean)
    };
  }
  // What a registration's bout fields should be now, or null when they are right already.
  // "matched" means approved with a bout; a fighter can have several in one event.
  function matchPatch(r, bouts) {
    if (!['approved', 'matched'].includes(r.status)) return null;
    const own = bouts.filter((b) => b.fighterIds.includes(r.fighterId));
    const boutId = own.some((b) => b.id === r.boutId) ? r.boutId : own.length ? own[0].id : '';
    const status = boutId ? 'matched' : 'approved';
    return status === r.status && boutId === (r.boutId || '') ? null : { status, boutId, updatedAt: now() };
  }
  function cleanVideo(d) {
    d = d || {};
    const eventId = str(d.eventId, 80);
    return {
      youtubeId: youtubeId(d.youtubeId || d.url),
      title: str(d.title, 120),
      kind: VIDEO_KINDS.includes(d.kind) ? d.kind : 'fight',
      eventId,
      boutId: eventId ? str(d.boutId, 80) : '',
      fighterIds: list(d.fighterIds).filter((x, i, all) => all.indexOf(x) === i).slice(0, 2)
    };
  }
  function checkVideo(v) {
    if (!v.youtubeId) throw new StoreError('invalid', "That isn't a YouTube video link. On YouTube, press Share and copy the link.");
    requireText(v.title, 'Title');
  }
  // Real videos that come with the website files (js/content.js), newest first
  function siteVideoList() {
    return ((ICF.siteContent && ICF.siteContent.videos) || []).filter((c) => c && c.id && youtubeId(c.youtubeId) && c.title);
  }
  // the ones a list of saved videos doesn't have yet (matched by YouTube video, not by record id)
  function missingSiteVideos(videos) {
    const have = new Set((videos || []).map((v) => v.youtubeId));
    return siteVideoList().filter((c) => !have.has(youtubeId(c.youtubeId)));
  }
  // i: the video's place in js/content.js, so the first one listed sorts as the newest
  function siteVideoRecord(c, i, t) {
    return Object.assign(cleanVideo(c), { createdAt: t - i, updatedAt: t - i });
  }
  // Events that come with the website files (js/content.js)
  function siteEventList() {
    return ((ICF.siteContent && ICF.siteContent.events) || []).filter((c) => c && c.id && c.title);
  }
  // the ones a list of saved events doesn't have yet (matched by id or by name)
  function missingSiteEvents(events) {
    const ids = new Set((events || []).map((e) => e.id));
    const titles = new Set((events || []).map((e) => lower(e.title)));
    return siteEventList().filter((c) => !ids.has(c.id) && !titles.has(lower(c.title)));
  }
  function siteEventRecord(c, t) {
    return Object.assign(cleanEvent(c), { createdAt: t, updatedAt: t });
  }
  function cleanSettings(d) {
    d = d || {};
    const seen = {};
    const classes = (Array.isArray(d.weightClasses) ? d.weightClasses : [])
      .map((c) => ({ id: slug((c && (c.id || c.name)) || ''), name: str(c && c.name, 40), limitKg: num(c && c.limitKg) }))
      .filter((c) => c.id && c.name && c.limitKg > 0 && !seen[c.id] && (seen[c.id] = true))
      .sort((a, b) => a.limitKg - b.limitKg);
    return {
      phone: str(d.phone, 20),
      whatsapp: str(d.whatsapp, 20).replace(/[^\d+]/g, ''),
      upiId: str(d.upiId, 60),
      upiName: str(d.upiName, 60),
      ticketNote: str(d.ticketNote, 400),
      announcement: str(d.announcement, 160),
      announcementOn: bool(d.announcementOn),
      weightClasses: classes,
      disciplines: list(d.disciplines).slice(0, 12)
    };
  }
  function withDefaults(s) {
    const base = {
      phone: '', whatsapp: '', upiId: '', upiName: (CFG.site && CFG.site.name) || 'ICF',
      ticketNote: '', announcement: '', announcementOn: false,
      weightClasses: [], disciplines: []
    };
    const out = Object.assign(base, copy(s) || {});
    if (!out.weightClasses || !out.weightClasses.length) out.weightClasses = copy(CFG.weightClasses || []);
    if (!out.disciplines || !out.disciplines.length) out.disciplines = copy(CFG.disciplines || []);
    out.weightClasses.sort((a, b) => a.limitKg - b.limitKg);
    return out;
  }
  function cleanRegistration(d) {
    d = d || {};
    return {
      eventId: str(d.eventId, 80),
      fighterId: str(d.fighterId, 80),
      discipline: str(d.discipline, 40),
      ruleset: str(d.ruleset, 40), // the kickboxing event, like "K1"
      weightClass: str(d.weightClass, 40),
      weightKg: num(d.weightKg),
      level: ['amateur', 'semi-pro', 'pro'].includes(d.level) ? d.level : 'amateur',
      notes: str(d.notes, 600)
    };
  }
  function cleanBookingInput(d) {
    d = d || {};
    return {
      eventId: str(d.eventId, 80),
      tierId: str(d.tierId, 40),
      qty: Math.min(10, Math.max(1, int(d.qty) || 1)),
      name: str(d.name, 80),
      phone: str(d.phone, 20),
      email: str(d.email, 120),
      utr: str(d.utr, 30).replace(/\s/g, '')
    };
  }
  function bookingRecord(input, ev, tierId, session) {
    const tier = ev.tiers[tierId];
    return {
      eventId: input.eventId,
      eventTitle: ev.title,
      eventStartsAt: ev.startsAt || '',
      venue: [ev.venue, ev.city].filter(Boolean).join(', '),
      tierId,
      tierName: tier.name,
      unitPrice: tier.price,
      qty: input.qty,
      total: tier.price * input.qty,
      name: input.name,
      phone: input.phone,
      email: input.email,
      uid: session ? session.uid : null,
      paymentMethod: input.paymentMethod === 'upi' ? 'upi' : 'venue',
      utr: input.utr,
      status: 'pending',
      checkedIn: false,
      checkedInAt: null,
      createdAt: now(),
      updatedAt: now()
    };
  }
  function cleanMessage(d) {
    d = d || {};
    return {
      name: str(d.name, 80),
      email: str(d.email, 120),
      phone: str(d.phone, 20),
      subject: str(d.subject, 120),
      message: str(d.message, 2000),
      read: false,
      createdAt: now()
    };
  }
  /* ---------- shop ---------- */
  // Sizes typed as "S, M, L" or one per line
  function sizeList(v) {
    const raw = Array.isArray(v) ? v : String(v == null ? '' : v).split(/[,\n]/);
    return raw.map((x) => str(x, 20)).filter((x, i, all) => x && all.indexOf(x) === i).slice(0, 12);
  }
  function cleanProduct(d) {
    d = d || {};
    return {
      name: str(d.name, 80),
      price: Math.min(100000, int(d.price)),
      description: str(d.description, 600),
      sizes: sizeList(d.sizes),
      thumb: img(d.thumb),
      inStock: d.inStock == null ? true : bool(d.inStock),
      published: bool(d.published),
      sort: Math.min(999, int(d.sort))
    };
  }
  function checkProduct(p) {
    requireText(p.name, 'Product name');
    if (!p.price) throw new StoreError('invalid', 'Enter a price above \u20b90.');
  }
  // What a buyer sends, checked against the product as it is now
  function orderRecord(d, product, productId) {
    d = d || {};
    if (!product || !product.published) throw new StoreError('not-found', 'This product is no longer in the shop.');
    if (!product.inStock) throw new StoreError('invalid', 'This product is out of stock.');
    const qty = Math.min(MAX_ORDER_QTY, Math.max(1, int(d.qty) || 1));
    const size = (product.sizes || []).length ? str(d.size, 20) : '';
    if ((product.sizes || []).length && !product.sizes.includes(size)) throw new StoreError('invalid', 'Choose a size.');
    const delivery = d.delivery === 'courier' ? 'courier' : 'pickup';
    const o = {
      ref: randomString(6),
      productId: str(productId, 80),
      productName: product.name,
      size,
      qty,
      unitPrice: product.price,
      total: product.price * qty,
      name: str(d.name, 80),
      phone: str(d.phone, 20),
      email: str(d.email, 120),
      delivery,
      address: delivery === 'courier' ? str(d.address, 300) : '',
      note: str(d.note, 600),
      status: 'new',
      adminNote: '',
      createdAt: now(),
      updatedAt: now()
    };
    requireText(o.name, 'Name');
    requireText(o.phone, 'Mobile number');
    if (delivery === 'courier') requireText(o.address, 'Delivery address');
    return o;
  }
  const byName = (a, b) => String(a.name).localeCompare(String(b.name));
  const bySort = (a, b) => (a.sort || 0) - (b.sort || 0) || String(a.name).localeCompare(String(b.name));

  function requireText(v, what) {
    if (!v) throw new StoreError('invalid', what + ' is required.');
  }

  /* =======================================================================
     Bout lists: the same rules in both stores. Each store supplies
       getBoutList(eventId)          { hidden, bouts }, bouts in running order
       _editBouts(eventId, change)   loads the event's bouts, lets change(bouts, list) alter them, saves and returns them
       _matchRegistrations(...)      marks fighters' registrations as having a bout or not
       _unlinkVideos(boutId)
     ======================================================================= */
  class BoutStore {
    // What visitors see: nothing while the list is hidden, for admins too
    async listBouts(eventId) {
      const list = await this.getBoutList(eventId);
      return list.hidden ? [] : list.bouts;
    }
    async setBoutsHidden(eventId, hidden) {
      await this._editBouts(eventId, (bouts, list) => { list.hidden = !!hidden; });
    }
    async saveBout(id, d) {
      const data = cleanBout(d);
      if (!data.eventId) throw new StoreError('invalid', 'Choose an event.');
      if (data.fighterIds.length === 2 && data.fighterIds[0] === data.fighterIds[1]) {
        throw new StoreError('invalid', 'Choose two different fighters.');
      }
      const boutId = id || newId();
      let before = [];
      const bouts = await this._editBouts(data.eventId, (all) => {
        const prev = all.find((b) => b.id === boutId);
        if (id && !prev) throw new StoreError('not-found');
        const order = data.order || Math.max(0, ...all.map((b) => b.order || 0)) + 1;
        const taken = all.find((b) => b.id !== boutId && b.order === order);
        if (taken) throw new StoreError('invalid', 'Bout ' + order + ' is already ' + boutNames(taken) + '. Choose another number.');
        // A result belongs to these two fighters in these corners. Change one, and the bout has no result yet.
        const same = prev && prev.red.fighterId === data.red.fighterId && prev.blue.fighterId === data.blue.fighterId;
        const b = Object.assign({ id: boutId }, data, { order, result: same ? prev.result || null : null, createdAt: (prev && prev.createdAt) || now(), updatedAt: now() });
        before = prev ? prev.fighterIds : [];
        if (prev) all[all.indexOf(prev)] = b;
        else all.push(b);
      });
      await this._matchRegistrations(data.eventId, bouts, before.concat(data.fighterIds));
      return boutId;
    }
    async saveResult(eventId, id, result) {
      await this._editBouts(eventId, (all) => {
        const b = all.find((x) => x.id === id);
        if (!b) throw new StoreError('not-found');
        Object.assign(b, { result: cleanResult(result), updatedAt: now() });
      });
    }
    // step -1 moves a bout one place earlier, 1 one place later. The number and time stay with the place, so the
    // two bouts swap them.
    async moveBout(eventId, id, step) {
      await this._editBouts(eventId, (all) => {
        const i = all.findIndex((b) => b.id === id);
        const j = i + step;
        if (i < 0 || j < 0 || j >= all.length) return;
        // two bouts saved with one number (older previews): number the whole list again
        const clean = new Set(all.map((b) => b.order)).size === all.length;
        const places = all.map((b, k) => ({ order: clean ? b.order : k + 1, startsAt: b.startsAt || '' }));
        [all[i], all[j]] = [all[j], all[i]];
        all.forEach((b, k) => Object.assign(b, places[k]));
      });
    }
    async deleteBout(eventId, id) {
      let fighterIds = [];
      const bouts = await this._editBouts(eventId, (all) => {
        const i = all.findIndex((b) => b.id === id);
        fighterIds = i < 0 ? [] : all.splice(i, 1)[0].fighterIds;
      });
      await this._matchRegistrations(eventId, bouts, fighterIds);
      await this._unlinkVideos(id);
    }
  }

  /* =======================================================================
     DemoStore: preview mode, everything in this browser
     ======================================================================= */
  const K_DB = 'icf.preview.db.v1';
  const K_AUTH = 'icf.preview.auth.v1';
  const K_SESSION = 'icf.preview.session.v1';
  const K_REMOVED = 'icf.preview.removedAccounts.v1';
  const K_OLD_TICKETS = 'icf.preview.removedTickets.v1';
  const TICKETS_CLEARED_AT = 1798301545726; // 26 Dec 2026, see _removeOldTickets
  const ACCOUNTS_CLEARED_AT = 1798299415746; // 26 Dec 2026, see _removeOldAccounts
  const COLLECTIONS = ['users', 'clubs', 'clubPrivate', 'fighters', 'fighterPrivate', 'events', 'bouts', 'registrations', 'tickets', 'messages', 'media', 'videos', 'products', 'orders', 'referees', 'boutLists', 'counters'];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const memory = {};
  const ls = {
    get(k) {
      try { return localStorage.getItem(k); } catch (e) { return k in memory ? memory[k] : null; }
    },
    set(k, v) {
      try { localStorage.setItem(k, v); } catch (e) {
        if (e && (e.name === 'QuotaExceededError' || e.code === 22)) throw e;
        memory[k] = v;
      }
    },
    del(k) {
      try { localStorage.removeItem(k); } catch (e) { delete memory[k]; }
    }
  };

  async function hashPassword(email, password) {
    const text = 'icf-preview:' + lower(email) + ':' + String(password);
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      let h = 2166136261;
      for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
      return 'f' + (h >>> 0).toString(16);
    }
  }

  class DemoStore extends BoutStore {
    constructor() {
      super();
      this.mode = 'demo';
      this.session = null;
      this._subs = new Set();
    }

    async init() {
      this._read();
      if (!this.db || this.db.v !== 1) await this._reset();
      else {
        this._addMissing();
        this._removeOldAccounts();
        this._restoreTwoFighters();
        this._removeOldTickets();
        if ([this._addSiteContent(), this._addBoutDetails(), this._addEntryNumbers()].some(Boolean)) {
          try { this._write(); } catch (e) { /* storage full: these additions just aren't kept */ }
        }
      }
      this._resolveSession(false);
      window.addEventListener('storage', (e) => {
        if ([K_DB, K_AUTH, K_SESSION].includes(e.key)) {
          this._read();
          if (this.db) this._resolveSession(true);
        }
      });
    }
    _read() {
      try {
        this.db = JSON.parse(ls.get(K_DB) || 'null');
        this.auth = JSON.parse(ls.get(K_AUTH) || 'null') || { accounts: {} };
      } catch (e) {
        this.db = null;
        this.auth = { accounts: {} };
      }
    }
    _write() {
      try {
        ls.set(K_DB, JSON.stringify(this.db));
        ls.set(K_AUTH, JSON.stringify(this.auth));
      } catch (e) {
        this._read();
        throw new StoreError('quota');
      }
    }
    // ICF asked to remove the test accounts made in preview mode up to 26 Dec 2026: their logins, club and fighter
    // profiles and registrations. The sample accounts, events, bouts and bookings stay, and so do newer accounts.
    // The removed records are kept under K_REMOVED in this browser. Preview mode only: the live site never runs this.
    _removeOldAccounts() {
      const db = this.db;
      const samples = ['demo-admin', 'demo-fighter', 'demo-club'];
      const kept = samples.concat(db.keptAccounts || []);
      const gone = new Set(Object.keys(db.users).filter((uid) => !kept.includes(uid) && (db.users[uid].createdAt || 0) < ACCOUNTS_CLEARED_AT));
      if (!gone.size) return;
      const removed = { accounts: {}, media: {} };
      const take = (name, test) => {
        removed[name] = {};
        Object.keys(db[name]).filter((id) => test(db[name][id], id)).forEach((id) => {
          removed[name][id] = db[name][id];
          delete db[name][id];
        });
      };
      take('users', (u, id) => gone.has(id));
      take('clubs', (c, id) => gone.has(id));
      take('clubPrivate', (c, id) => gone.has(id));
      take('fighters', (f) => gone.has(f.ownerUid));
      take('fighterPrivate', (f, id) => !!removed.fighters[id]);
      take('registrations', (r) => gone.has(r.ownerUid));
      const photos = Object.values(removed.clubs).concat(Object.values(removed.fighters)).map((x) => x.photoId).filter(Boolean);
      take('media', (m, id) => photos.includes(id));
      Object.keys(this.auth.accounts).filter((email) => gone.has(this.auth.accounts[email].uid)).forEach((email) => {
        removed.accounts[email] = this.auth.accounts[email];
        delete this.auth.accounts[email];
      });
      try {
        try {
          ls.set(K_REMOVED, JSON.stringify(removed));
        } catch (e) {
          ls.set(K_REMOVED, JSON.stringify(Object.assign({}, removed, { media: {} }))); // no room for the full-size photos
        }
        this._write();
      } catch (e) {
        this._read(); // no room for the copy: leave everything as it was
        console.warn('Old preview accounts were not removed: storage is full', e);
        return;
      }
      if (gone.has(ls.get(K_SESSION))) ls.del(K_SESSION);
    }
    // ICF asked for two of the removed fighters back: the last independent one and the last club one that were
    // registered for an event. Brings back their login, profile, club and registration, once.
    _restoreTwoFighters() {
      const before = ls.get(K_REMOVED);
      let old = null;
      try { old = JSON.parse(before || 'null'); } catch (e) { /* unreadable copy */ }
      if (!old || old.twoRestored) return;
      const db = this.db;
      const last = (rows) => rows.sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0))[0];
      const pick = (club) => {
        const right = (f) => !!f && !!f.clubId === club;
        const reg = last(Object.entries(old.registrations || {}).filter(([, r]) => r.status !== 'withdrawn' && right((old.fighters || {})[r.fighterId])));
        if (reg) return { regId: reg[0], fid: reg[1].fighterId };
        // the registration itself was deleted earlier: bring back the profile, ready to register
        const f = last(Object.entries(old.fighters || {}).filter(([, x]) => right(x)));
        return f ? { fid: f[0] } : null;
      };
      const back = (name, id) => {
        const from = old[name] || {};
        if (!id || !from[id]) return;
        if (!db[name][id]) db[name][id] = from[id];
        delete from[id];
      };
      [pick(false), pick(true)].filter(Boolean).forEach(({ regId, fid }) => {
        const f = old.fighters[fid];
        const uid = f.ownerUid;
        const club = f.clubId && (old.clubs || {})[f.clubId];
        back('media', f.photoId);
        back('fighters', fid);
        back('fighterPrivate', fid);
        if (club) {
          back('media', club.photoId);
          back('clubs', f.clubId);
          back('clubPrivate', f.clubId);
        }
        back('registrations', regId);
        back('users', uid);
        Object.keys(old.accounts || {}).filter((email) => old.accounts[email].uid === uid).forEach((email) => {
          if (!this.auth.accounts[email]) this.auth.accounts[email] = old.accounts[email];
          delete old.accounts[email];
        });
        db.keptAccounts = Array.from(new Set((db.keptAccounts || []).concat(uid)));
      });
      old.twoRestored = true;
      try {
        ls.set(K_REMOVED, JSON.stringify(old)); // smaller now, which makes room for the records
        this._write();
      } catch (e) {
        this._read();
        try { ls.set(K_REMOVED, before); } catch (err) { /* keep what is there */ }
        console.warn('The two fighters were not restored: storage is full', e);
      }
    }
    // ICF asked to remove every ticket booked in preview mode up to 26 Dec 2026, samples included. Newer ones stay.
    // A copy is kept under K_OLD_TICKETS in this browser. Preview mode only: the live site never runs this.
    _removeOldTickets() {
      const all = this.db.tickets;
      const old = Object.keys(all).filter((id) => all[id].sample || (all[id].createdAt || 0) < TICKETS_CLEARED_AT);
      if (!old.length) return;
      const copyOf = {};
      old.forEach((id) => { copyOf[id] = all[id]; delete all[id]; });
      try {
        ls.set(K_OLD_TICKETS, JSON.stringify(copyOf));
        this._write();
      } catch (e) {
        this._read(); // no room for the copy: leave everything as it was
        console.warn('Old preview tickets were not removed: storage is full', e);
      }
    }
    // A browser that opened the preview before a collection existed gets that collection's sample data.
    _addMissing() {
      const missing = COLLECTIONS.filter((c) => !this.db[c]);
      if (!missing.length) return;
      const demo = ICF.buildDemoData ? ICF.buildDemoData() : null;
      missing.forEach((c) => (this.db[c] = (demo && demo.db[c]) || {}));
      try {
        this._write();
      } catch (e) {
        missing.forEach((c) => (this.db[c] = this.db[c] || {}));
      }
    }
    // Each real video from js/content.js joins the preview once, so one the admin removes stays removed.
    _addSiteContent() {
      const list = siteVideoList();
      const seeded = new Set(this.db.seeded || []);
      let changed = false;
      // Older previews had sample videos: remove them once (the user asked for real videos only)
      if (!seeded.has('no-sample-videos')) {
        Object.keys(this.db.videos).forEach((k) => this.db.videos[k].sample && delete this.db.videos[k]);
        seeded.add('no-sample-videos');
        this.db.seeded = Array.from(seeded);
        changed = true;
      }
      const t0 = now();
      // The sample event for trying tickets joins an older preview once, so it stays gone if the admin deletes it.
      if (!seeded.has('sample-event:e-tickets')) {
        seeded.add('sample-event:e-tickets');
        const sample = ICF.buildDemoData && ICF.buildDemoData().db.events['e-tickets'];
        if (sample && !this.db.events['e-tickets']) this.db.events['e-tickets'] = sample;
        this.db.seeded = Array.from(seeded);
        changed = true;
      }
      siteEventList().forEach((c) => {
        const key = 'event:' + c.id;
        if (seeded.has(key)) return;
        seeded.add(key);
        if (missingSiteEvents(Object.keys(this.db.events).map((id) => withId(id, this.db.events[id]))).includes(c)) this.db.events[c.id] = siteEventRecord(c, t0);
        this.db.seeded = Array.from(seeded);
        changed = true;
      });
      // The championship is free: a preview that got it with paid tickets gets the free entry pass once.
      const champ = siteEventList().find((c) => c.id === 'icf-open-kickboxing-2027');
      const saved = champ && this.db.events[champ.id];
      // Registration for the championship opened later: a preview that already has it closed gets it opened once.
      if (champ && saved && !seeded.has('event:' + champ.id + ':reg-open')) {
        seeded.add('event:' + champ.id + ':reg-open');
        saved.registrationOpen = true;
        this.db.seeded = Array.from(seeded);
        changed = true;
      }
      // Two days: a preview that has it without a last day gets that once.
      if (champ && !seeded.has('event:' + champ.id + ':ends')) {
        seeded.add('event:' + champ.id + ':ends');
        if (saved && !saved.endsOn) saved.endsOn = champ.endsOn;
        this.db.seeded = Array.from(seeded);
        changed = true;
      }
      if (champ && !seeded.has('event:' + champ.id + ':free')) {
        seeded.add('event:' + champ.id + ':free');
        if (saved) saved.tiers = cleanEvent(champ).tiers;
        this.db.seeded = Array.from(seeded);
        changed = true;
      }
      const fresh = list.filter((c) => !seeded.has(c.id));
      if (!fresh.length) return changed;
      const have = new Set(Object.values(this.db.videos).map((v) => v.youtubeId));
      const t = now();
      fresh.forEach((c) => {
        seeded.add(c.id);
        if (!have.has(c.youtubeId) && !this.db.videos[c.id]) this.db.videos[c.id] = siteVideoRecord(c, list.indexOf(c), t);
      });
      this.db.seeded = Array.from(seeded);
      return true;
    }
    // A preview from before the bout list had times gets them once: the sample bouts take the sample data's running order,
    // times and referees (only where every bout of that event is still an untouched sample), and the sample events
    // take entry letters of their own, so real entries start at the first real number.
    _addBoutDetails() {
      const seeded = new Set(this.db.seeded || []);
      if (seeded.has('bout-list') || !ICF.buildDemoData) return false;
      const db = this.db;
      const demo = ICF.buildDemoData().db;
      Object.keys(demo.events).forEach((id) => {
        const ev = db.events[id];
        const from = demo.events[id];
        if (!ev) return;
        if (!ev.entryLetters) Object.assign(ev, { entryLetters: from.entryLetters, entryFirst: from.entryFirst });
        const ids = Object.keys(db.bouts).filter((b) => db.bouts[b].eventId === id);
        const later = Date.parse(ev.startsAt) - Date.parse(from.startsAt);
        if (!Number.isFinite(later) || !ids.every((b) => db.bouts[b].sample && demo.bouts[b])) return;
        ids.forEach((b) => {
          db.bouts[b] = Object.assign({}, demo.bouts[b], { startsAt: new Date(Date.parse(demo.bouts[b].startsAt) + later).toISOString() });
        });
      });
      Object.keys(demo.referees).forEach((id) => {
        if (Object.values(db.bouts).some((b) => b.refereeId === id)) db.referees[id] = db.referees[id] || demo.referees[id];
      });
      seeded.add('bout-list');
      db.seeded = Array.from(seeded);
      return true;
    }
    // Fighters approved before entry numbers existed get theirs, in the order they registered.
    _addEntryNumbers() {
      const rows = Object.values(this.db.registrations).filter((r) => ['approved', 'matched'].includes(r.status) && !r.entryNo);
      rows.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)).forEach((r) => this._giveEntryNo(r));
      return rows.length > 0;
    }
    _giveEntryNo(r) {
      if (r.entryNo) return;
      const { letters, first } = entrySeries(this.db.events[r.eventId]);
      // The count carries on, so a deleted entry's number isn't given again. Once every entry with these letters is
      // deleted (after trying things out), it starts from the first number again.
      const used = Object.values(this.db.registrations).some((x) => x.entryNo && x.entryNo.slice(0, -6) === letters);
      const n = nextEntry(first, used ? (this.db.counters[letters] || {}).last : 0);
      this.db.counters[letters] = { last: n };
      r.entryNo = entryNo(letters, n);
    }
    async _reset() {
      const db = { v: 1, settings: null };
      COLLECTIONS.forEach((c) => (db[c] = {}));
      const auth = { accounts: {} };
      const demo = ICF.buildDemoData ? ICF.buildDemoData() : null;
      if (demo) {
        Object.keys(demo.db).forEach((c) => (db[c] = demo.db[c]));
        for (const [email, uid] of demo.accounts) {
          auth.accounts[email] = { uid, hash: await hashPassword(email, demo.password) };
        }
      }
      this.db = db;
      this.auth = auth;
      this._addSiteContent();
      this._addBoutDetails();
      this._addEntryNumbers();
      this._write();
    }
    async resetDemo() {
      ls.del(K_SESSION);
      await this._reset();
      this._resolveSession(true);
    }

    /* ----- auth ----- */
    _resolveSession(notify) {
      const uid = ls.get(K_SESSION);
      const user = uid && this.db.users[uid];
      if (user) {
        const email = lower(user.email);
        this.session = {
          uid,
          email,
          name: user.name || '',
          role: user.role || null,
          emailVerified: true,
          isAdmin: email === DEMO_ADMIN || ADMIN_EMAILS.includes(email)
        };
      } else {
        this.session = null;
      }
      if (notify) this._emit();
    }
    onAuth(cb) {
      this._subs.add(cb);
      cb(this.session);
      return () => this._subs.delete(cb);
    }
    _emit() {
      this._subs.forEach((cb) => {
        try { cb(this.session); } catch (e) { console.error(e); }
      });
    }
    _me() {
      if (!this.session) throw new StoreError('permission-denied');
      return this.session;
    }
    _admin() {
      const s = this._me();
      if (!s.isAdmin) throw new StoreError('permission-denied');
      return s;
    }
    async signUp({ email, password, name, role }) {
      await wait(250);
      email = lower(email);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new StoreError('auth/invalid-email');
      if (String(password || '').length < 6) throw new StoreError('auth/weak-password');
      if (this.auth.accounts[email]) throw new StoreError('auth/email-already-in-use');
      const uid = newId();
      this.auth.accounts[email] = { uid, hash: await hashPassword(email, password) };
      this.db.users[uid] = { role: normRole(role, email), name: str(name, 80), email, createdAt: now() };
      this._write();
      ls.set(K_SESSION, uid);
      this._resolveSession(true);
      return this.session;
    }
    async signIn(email, password) {
      await wait(250);
      const acc = this.auth.accounts[lower(email)];
      if (!acc || acc.hash !== (await hashPassword(email, password))) throw new StoreError('auth/invalid-credential');
      ls.set(K_SESSION, acc.uid);
      this._resolveSession(true);
      return this.session;
    }
    async signOut() {
      ls.del(K_SESSION);
      this._resolveSession(true);
    }
    async resetPassword() {
      await wait(250);
      return true; // preview mode sends no emails
    }
    async sendVerification() {
      return true;
    }
    async reloadUser() {
      this._resolveSession(true);
      return this.session;
    }
    async updateName(name) {
      const s = this._me();
      this.db.users[s.uid].name = str(name, 80);
      this._write();
      this._resolveSession(true);
    }

    /* ----- settings ----- */
    async getSettings() {
      return withDefaults(this.db.settings);
    }
    async saveSettings(d) {
      this._admin();
      this.db.settings = cleanSettings(d);
      this._write();
    }

    /* ----- media (photos, posters) ----- */
    async saveMedia(dataUrl) {
      const s = this._me();
      const data = img(dataUrl);
      if (!data) throw new StoreError('invalid', 'This image type is not supported.');
      const id = s.uid + '_' + randomString(10).toLowerCase();
      this.db.media[id] = { ownerUid: s.uid, data, createdAt: now() };
      this._write();
      return id;
    }
    async getMedia(id) {
      const m = id && this.db.media[id];
      return m ? m.data : '';
    }
    async deleteMedia(id) {
      const s = this._me();
      const m = id && this.db.media[id];
      if (!m) return;
      if (m.ownerUid !== s.uid && !s.isAdmin) throw new StoreError('permission-denied');
      delete this.db.media[id];
      this._write();
    }

    /* ----- events ----- */
    async listEvents(opts) {
      await wait(50);
      const all = opts && opts.scope === 'all';
      if (all) this._admin();
      return Object.keys(this.db.events)
        .map((id) => this._event(id))
        .filter((e) => all || e.published)
        .sort(byStart);
    }
    // boutsOn: visitors have a bout list to look at (the live site saves this with the event)
    _event(id) {
      const boutsOn = !(this.db.boutLists[id] || {}).hidden && Object.values(this.db.bouts).some((b) => b.eventId === id);
      return Object.assign(withId(id, this.db.events[id]), { boutsOn });
    }
    async getEvent(id) {
      await wait(30);
      const e = id && this.db.events[id];
      if (!e) return null;
      if (!e.published && !(this.session && this.session.isAdmin)) return null;
      return this._event(id);
    }
    async saveEvent(id, d) {
      this._admin();
      const data = cleanEvent(d);
      requireText(data.title, 'Event name');
      const prev = id && this.db.events[id];
      id = id || newId();
      this.db.events[id] = Object.assign(data, { createdAt: (prev && prev.createdAt) || now(), updatedAt: now() });
      this._write();
      return id;
    }
    async addSiteEvents(only) {
      this._admin();
      const add = missingSiteEvents(Object.keys(this.db.events).map((id) => withId(id, this.db.events[id]))).filter((c) => !only || only.includes(c.id));
      const t = now();
      add.forEach((c) => (this.db.events[this.db.events[c.id] ? newId() : c.id] = siteEventRecord(c, t)));
      if (add.length) this._write();
      return add.length;
    }
    async deleteEvent(id) {
      this._admin();
      const ev = this.db.events[id];
      if (ev && ev.posterId) delete this.db.media[ev.posterId];
      delete this.db.events[id];
      delete this.db.boutLists[id];
      Object.keys(this.db.bouts).forEach((b) => {
        if (this.db.bouts[b].eventId === id) delete this.db.bouts[b];
      });
      // its videos leave the site with it (they stay on YouTube): kept and unlinked, a hidden event's promo would go public
      Object.keys(this.db.videos).forEach((v) => {
        if (this.db.videos[v].eventId === id) delete this.db.videos[v];
      });
      this._write();
    }

    /* ----- bouts (see BoutStore) ----- */
    async getBoutList(eventId) {
      await wait(30);
      const hidden = !!(this.db.boutLists[eventId] || {}).hidden;
      return { hidden, bouts: hidden && !(this.session && this.session.isAdmin) ? [] : this._boutsOf(eventId) };
    }
    _boutsOf(eventId) {
      return Object.keys(this.db.bouts)
        .map((id) => withId(id, this.db.bouts[id]))
        .filter((b) => b.eventId === eventId)
        .sort(byOrder);
    }
    async listFighterBouts(fighterId) {
      await wait(30);
      return Object.keys(this.db.bouts)
        .map((id) => withId(id, this.db.bouts[id]))
        .filter((b) => (b.fighterIds || []).includes(fighterId) && !(this.db.boutLists[b.eventId] || {}).hidden);
    }
    async _editBouts(eventId, change) {
      this._admin();
      const bouts = this._boutsOf(eventId);
      const list = { hidden: !!(this.db.boutLists[eventId] || {}).hidden };
      change(bouts, list);
      bouts.sort(byOrder);
      this._boutsOf(eventId).forEach((b) => delete this.db.bouts[b.id]);
      bouts.forEach((b) => {
        const row = Object.assign({}, b);
        delete row.id;
        this.db.bouts[b.id] = row;
      });
      this.db.boutLists[eventId] = list;
      this._write();
      return bouts;
    }
    async _matchRegistrations(eventId, bouts, fighterIds) {
      unique(fighterIds).forEach((fid) => {
        const r = this.db.registrations[eventId + '_' + fid];
        if (r) Object.assign(r, matchPatch(r, bouts));
      });
      this._write();
    }
    async _unlinkVideos(boutId) {
      Object.values(this.db.videos).forEach((v) => {
        if (v.boutId === boutId) Object.assign(v, { boutId: '', updatedAt: now() });
      });
      this._write();
    }

    /* ----- referees (admins only) ----- */
    async listReferees() {
      this._admin();
      await wait(30);
      return Object.keys(this.db.referees).map((id) => withId(id, this.db.referees[id])).sort(byName);
    }
    async saveReferee(id, d) {
      this._admin();
      const data = cleanReferee(d);
      requireText(data.name, 'Name');
      const prev = id && this.db.referees[id];
      id = id || newId();
      this.db.referees[id] = Object.assign(data, { createdAt: (prev && prev.createdAt) || now(), updatedAt: now() });
      // The name is copied onto the bouts, where visitors can read it: keep the copies the same
      Object.values(this.db.bouts).forEach((b) => {
        if (b.refereeId === id) b.refereeName = data.name;
      });
      this._write();
      return id;
    }
    async deleteReferee(id) {
      this._admin();
      delete this.db.referees[id];
      this._write();
    }

    /* ----- videos (YouTube links) ----- */
    async listVideos(opts) {
      await wait(30);
      opts = opts || {};
      return Object.keys(this.db.videos)
        .map((id) => withId(id, this.db.videos[id]))
        .filter((v) => (!opts.eventId || v.eventId === opts.eventId) && (!opts.fighterId || (v.fighterIds || []).includes(opts.fighterId)))
        .sort(newest);
    }
    async saveVideo(id, d) {
      this._admin();
      const data = cleanVideo(d);
      checkVideo(data);
      const prev = id && this.db.videos[id];
      id = id || newId();
      this.db.videos[id] = Object.assign(data, { createdAt: (prev && prev.createdAt) || now(), updatedAt: now() });
      this._write();
      return id;
    }
    async addSiteVideos(only) {
      this._admin();
      const list = siteVideoList();
      const add = missingSiteVideos(Object.values(this.db.videos)).filter((c) => !only || only.includes(c.youtubeId));
      const t = now();
      add.forEach((c) => (this.db.videos[this.db.videos[c.id] ? newId() : c.id] = siteVideoRecord(c, list.indexOf(c), t)));
      if (add.length) this._write();
      return add.length;
    }
    async deleteVideo(id) {
      this._admin();
      delete this.db.videos[id];
      this._write();
    }

    /* ----- fighters ----- */
    async listFighters(opts) {
      await wait(50);
      const scope = (opts && opts.scope) || 'public';
      let rows = Object.keys(this.db.fighters).map((id) => withId(id, this.db.fighters[id]));
      if (scope === 'all') this._admin();
      else if (scope === 'mine') {
        const s = this._me();
        rows = rows.filter((f) => f.ownerUid === s.uid);
      } else rows = rows.filter((f) => f.verified);
      return rows;
    }
    async getFighter(id) {
      await wait(30);
      const f = id && this.db.fighters[id];
      if (!f) return null;
      const s = this.session;
      if (!f.verified && !(s && (s.isAdmin || s.uid === f.ownerUid))) return null;
      return withId(id, f);
    }
    async getFighterPrivate(id) {
      const s = this._me();
      const f = this.db.fighters[id];
      if (!f || (f.ownerUid !== s.uid && !s.isAdmin)) throw new StoreError('permission-denied');
      return Object.assign(cleanFighterPrivate({}), copy(this.db.fighterPrivate[id]));
    }
    async createFighter(d, p) {
      const s = this._me();
      if (s.role !== 'fighter' && s.role !== 'club') throw new StoreError('permission-denied');
      const data = cleanFighter(d);
      requireText(data.firstName, 'First name');
      let id = s.uid;
      if (s.role === 'club') {
        const club = this.db.clubs[s.uid];
        if (!club) throw new StoreError('no-club');
        data.clubName = club.name;
        id = newId();
      } else if (this.db.fighters[id]) {
        throw new StoreError('exists');
      }
      this.db.fighters[id] = Object.assign(data, {
        ownerUid: s.uid,
        clubId: s.role === 'club' ? s.uid : null,
        verified: false,
        featured: false,
        createdAt: now(),
        updatedAt: now()
      });
      this.db.fighterPrivate[id] = cleanFighterPrivate(p);
      this._write();
      return id;
    }
    async updateFighter(id, d, p) {
      const s = this._me();
      const f = this.db.fighters[id];
      if (!f) throw new StoreError('not-found');
      if (f.ownerUid !== s.uid && !s.isAdmin) throw new StoreError('permission-denied');
      const data = cleanFighter(d);
      requireText(data.firstName, 'First name');
      if (f.clubId) data.clubName = (this.db.clubs[f.clubId] || {}).name || f.clubName;
      Object.assign(f, data, { updatedAt: now() });
      if (p) this.db.fighterPrivate[id] = cleanFighterPrivate(p);
      this._write();
    }
    async setFighterFlags(id, flags) {
      this._admin();
      const f = this.db.fighters[id];
      if (!f) throw new StoreError('not-found');
      if ('verified' in flags) f.verified = bool(flags.verified);
      if ('featured' in flags) f.featured = bool(flags.featured);
      f.updatedAt = now();
      this._write();
    }
    async deleteFighter(id) {
      const s = this._me();
      const f = this.db.fighters[id];
      if (!f) return;
      if (f.ownerUid !== s.uid && !s.isAdmin) throw new StoreError('permission-denied');
      if (f.photoId) delete this.db.media[f.photoId];
      delete this.db.fighterPrivate[id];
      delete this.db.fighters[id];
      this._write();
    }

    /* ----- clubs ----- */
    async listClubs(opts) {
      await wait(40);
      const all = opts && opts.scope === 'all';
      if (all) this._admin();
      return Object.keys(this.db.clubs)
        .map((id) => withId(id, this.db.clubs[id]))
        .filter((c) => all || c.verified);
    }
    async getClub(id) {
      await wait(30);
      const c = id && this.db.clubs[id];
      if (!c) return null;
      const s = this.session;
      if (!c.verified && !(s && (s.isAdmin || s.uid === id))) return null;
      return withId(id, c);
    }
    async getClubPrivate(id) {
      const s = this._me();
      if (s.uid !== id && !s.isAdmin) throw new StoreError('permission-denied');
      return Object.assign(cleanClubPrivate({}), copy(this.db.clubPrivate[id]));
    }
    async saveClub(d, p) {
      const s = this._me();
      if (s.role !== 'club') throw new StoreError('permission-denied');
      const data = cleanClub(d);
      requireText(data.name, 'Club name');
      const prev = this.db.clubs[s.uid];
      this.db.clubs[s.uid] = Object.assign(data, {
        ownerUid: s.uid,
        verified: prev ? !!prev.verified : false,
        createdAt: prev ? prev.createdAt : now(),
        updatedAt: now()
      }, prev && prev.sample ? { sample: true } : {});
      if (p) this.db.clubPrivate[s.uid] = cleanClubPrivate(p);
      Object.keys(this.db.fighters).forEach((fid) => {
        const f = this.db.fighters[fid];
        if (f.clubId === s.uid) f.clubName = data.name;
      });
      this.db.users[s.uid].name = data.name;
      this._write();
      this._resolveSession(true);
      return s.uid;
    }
    // Admin edit of any club. A new name is copied to the club's fighters.
    async updateClub(id, d, p) {
      this._admin();
      const c = this.db.clubs[id];
      if (!c) throw new StoreError('not-found');
      const data = cleanClub(d);
      requireText(data.name, 'Club name');
      Object.assign(c, data, { updatedAt: now() });
      if (p) this.db.clubPrivate[id] = cleanClubPrivate(p);
      Object.keys(this.db.fighters).forEach((fid) => {
        const f = this.db.fighters[fid];
        if (f.clubId === id) f.clubName = data.name;
      });
      this._write();
    }
    // Removes the club profile only: its login, fighters and registrations stay.
    async deleteClub(id) {
      this._admin();
      const c = this.db.clubs[id];
      if (!c) return;
      if (c.photoId) delete this.db.media[c.photoId];
      delete this.db.clubPrivate[id];
      delete this.db.clubs[id];
      this._write();
    }

    /* ----- registrations (fighter entries for an event) ----- */
    async listRegistrations(opts) {
      await wait(40);
      const scope = (opts && opts.scope) || 'mine';
      let rows = Object.keys(this.db.registrations).map((id) => currentReg(withId(id, this.db.registrations[id])));
      if (scope === 'all') this._admin();
      else {
        const s = this._me();
        rows = rows.filter((r) => r.ownerUid === s.uid);
      }
      if (opts && opts.eventId) rows = rows.filter((r) => r.eventId === opts.eventId);
      return rows.sort(newest);
    }
    async registerFighter(d) {
      const s = this._me();
      const input = cleanRegistration(d);
      const f = this.db.fighters[input.fighterId];
      if (!f || f.ownerUid !== s.uid) throw new StoreError('permission-denied');
      const ev = this.db.events[input.eventId];
      if (!ev || !ev.published || !ev.registrationOpen) throw new StoreError('closed');
      const id = input.eventId + '_' + input.fighterId;
      const prev = this.db.registrations[id];
      if (prev && prev.status !== 'withdrawn') throw new StoreError('already-registered');
      this.db.registrations[id] = Object.assign(input, {
        eventTitle: ev.title,
        fighterName: fullName(f),
        clubId: f.clubId || null,
        clubName: f.clubName || '',
        ownerUid: s.uid,
        status: 'pending',
        adminNote: '',
        boutId: '',
        entryNo: (prev && prev.entryNo) || '', // withdrew and came back: the same number
        createdAt: prev ? prev.createdAt : now(),
        updatedAt: now()
      });
      this._write();
      return id;
    }
    async withdrawRegistration(id) {
      const s = this._me();
      const r = this.db.registrations[id];
      if (!r || r.ownerUid !== s.uid) throw new StoreError('permission-denied');
      r.status = 'withdrawn';
      r.updatedAt = now();
      this._write();
    }
    // Admin only. The fighter's profile and any bout stay; they can register again while registration is open.
    async deleteRegistration(id) {
      this._admin();
      delete this.db.registrations[id];
      this._write();
    }
    // Approving also gives the fighter an entry number. Returns what changed.
    async updateRegistration(id, patch) {
      this._admin();
      const r = this.db.registrations[id];
      if (!r) throw new StoreError('not-found');
      if (patch.status && REG_STATUSES.includes(patch.status)) r.status = patch.status;
      if ('adminNote' in patch) r.adminNote = str(patch.adminNote, 300);
      if (r.status === 'approved') this._giveEntryNo(r);
      r.updatedAt = now();
      this._write();
      return { status: r.status, adminNote: r.adminNote, entryNo: r.entryNo || '', updatedAt: r.updatedAt };
    }

    /* ----- ticket bookings ----- */
    async createBooking(d) {
      await wait(250);
      const input = cleanBookingInput(d);
      input.paymentMethod = d.paymentMethod;
      requireText(input.name, 'Name');
      requireText(input.phone, 'Phone number');
      const ev = this.db.events[input.eventId];
      if (!ev || !ev.published || !ev.ticketsOpen) throw new StoreError('closed');
      const tier = ev.tiers && ev.tiers[input.tierId];
      if (!tier || tier.soldOut) throw new StoreError('sold-out');
      let code;
      do { code = bookingCode(); } while (this.db.tickets[code]);
      this.db.tickets[code] = bookingRecord(input, ev, input.tierId, this.session);
      this._write();
      return code;
    }
    async getBooking(code) {
      await wait(40);
      const c = normCode(code);
      const t = this.db.tickets[c];
      return t ? withId(c, t) : null;
    }
    async listBookings(opts) {
      await wait(40);
      const all = opts && opts.scope === 'all';
      let rows = Object.keys(this.db.tickets).map((id) => withId(id, this.db.tickets[id]));
      if (all) this._admin();
      else {
        const s = this._me();
        rows = rows.filter((t) => t.uid === s.uid);
      }
      return rows.sort(newest);
    }
    async updateBooking(code, patch) {
      const t = this.db.tickets[normCode(code)];
      if (!t) throw new StoreError('not-found');
      const s = this.session;
      if (s && s.isAdmin) {
        if (patch.status && TICKET_STATUSES.includes(patch.status)) t.status = patch.status;
        if ('checkedIn' in patch) {
          t.checkedIn = bool(patch.checkedIn);
          t.checkedInAt = t.checkedIn ? now() : null;
        }
        if ('utr' in patch) t.utr = str(patch.utr, 30);
      } else {
        if (t.status !== 'pending' || Object.keys(patch).some((k) => k !== 'utr')) throw new StoreError('permission-denied');
        t.utr = str(patch.utr, 30).replace(/\s/g, '');
      }
      t.updatedAt = now();
      this._write();
    }

    /* ----- shop ----- */
    async listProducts(opts) {
      await wait(40);
      const all = opts && opts.scope === 'all';
      if (all) this._admin();
      return Object.keys(this.db.products)
        .map((id) => withId(id, this.db.products[id]))
        .filter((p) => all || p.published)
        .sort(bySort);
    }
    async saveProduct(id, d) {
      this._admin();
      const data = cleanProduct(d);
      checkProduct(data);
      const prev = id && this.db.products[id];
      id = id || newId();
      this.db.products[id] = Object.assign(data, { createdAt: (prev && prev.createdAt) || now(), updatedAt: now() });
      this._write();
      return id;
    }
    async deleteProduct(id) {
      this._admin();
      delete this.db.products[id];
      this._write();
    }
    async placeOrder(d) {
      await wait(250);
      const productId = str(d && d.productId, 80);
      const o = orderRecord(d, this.db.products[productId], productId);
      const id = newId();
      this.db.orders[id] = o;
      this._write();
      return { id, ref: o.ref };
    }
    async listOrders() {
      this._admin();
      return Object.keys(this.db.orders).map((id) => withId(id, this.db.orders[id])).sort(newest);
    }
    async updateOrder(id, patch) {
      this._admin();
      const o = this.db.orders[id];
      if (!o) throw new StoreError('not-found');
      if (patch.status && ORDER_STATUSES.includes(patch.status)) o.status = patch.status;
      if ('adminNote' in patch) o.adminNote = str(patch.adminNote, 300);
      o.updatedAt = now();
      this._write();
    }
    async deleteOrder(id) {
      this._admin();
      delete this.db.orders[id];
      this._write();
    }

    /* ----- contact messages ----- */
    async sendMessage(d) {
      await wait(250);
      const m = cleanMessage(d);
      requireText(m.name, 'Name');
      requireText(m.message, 'Message');
      const id = newId();
      this.db.messages[id] = m;
      this._write();
      return id;
    }
    async listMessages() {
      this._admin();
      return Object.keys(this.db.messages).map((id) => withId(id, this.db.messages[id])).sort(newest);
    }
    async updateMessage(id, patch) {
      this._admin();
      const m = this.db.messages[id];
      if (m && 'read' in patch) m.read = bool(patch.read);
      this._write();
    }
    async deleteMessage(id) {
      this._admin();
      delete this.db.messages[id];
      this._write();
    }
  }

  /* =======================================================================
     LiveStore: Firebase Authentication + Cloud Firestore
     ======================================================================= */
  function toStoreError(e) {
    if (e instanceof StoreError) return e;
    const code = String((e && e.code) || 'unknown').replace(/^firestore\//, '');
    return new StoreError(code, (e && e.message) || code);
  }

  class LiveStore extends BoutStore {
    constructor(cfg) {
      super();
      this.mode = 'live';
      this.cfg = cfg;
      this.session = null;
      this._subs = new Set();
      this._seq = 0;
    }

    async init() {
      const base = 'https://www.gstatic.com/firebasejs/' + FIREBASE_VERSION + '/';
      const mods = await Promise.all([
        import(base + 'firebase-app.js'),
        import(base + 'firebase-auth.js'),
        import(base + 'firebase-firestore.js')
      ]);
      this.A = mods[1];
      this.F = mods[2];
      this.app = mods[0].initializeApp(this.cfg.firebase);
      this.auth = this.A.getAuth(this.app);
      this.db = this.F.getFirestore(this.app);
      if (this.cfg.useEmulators) {
        this.A.connectAuthEmulator(this.auth, 'http://127.0.0.1:9099', { disableWarnings: true });
        this.F.connectFirestoreEmulator(this.db, '127.0.0.1', 8080);
      }
      await new Promise((resolve) => {
        let first = true;
        this.A.onAuthStateChanged(this.auth, async (user) => {
          await this._resolveSession(user);
          if (first) {
            first = false;
            resolve();
          } else {
            this._emit();
          }
        });
      });
    }

    /* ----- firestore helpers ----- */
    _doc(...path) {
      return this.F.doc(this.db, ...path);
    }
    async _get(...path) {
      try {
        const snap = await this.F.getDoc(this._doc(...path));
        return snap.exists() ? Object.assign({ id: snap.id }, snap.data()) : null;
      } catch (e) {
        if (e && e.code === 'permission-denied') return null;
        throw toStoreError(e);
      }
    }
    async _query(name, ...constraints) {
      const F = this.F;
      try {
        const ref = F.collection(this.db, name);
        const snap = await F.getDocs(constraints.length ? F.query(ref, ...constraints) : ref);
        return snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
      } catch (e) {
        throw toStoreError(e);
      }
    }
    async _set(path, data, merge) {
      try {
        await this.F.setDoc(this._doc(...path), data, merge ? { merge: true } : undefined);
      } catch (e) {
        throw toStoreError(e);
      }
    }
    async _update(path, data) {
      try {
        await this.F.updateDoc(this._doc(...path), data);
      } catch (e) {
        throw toStoreError(e);
      }
    }
    async _delete(path) {
      try {
        await this.F.deleteDoc(this._doc(...path));
      } catch (e) {
        throw toStoreError(e);
      }
    }
    _where(field, op, value) {
      return this.F.where(field, op, value);
    }

    /* ----- auth ----- */
    async _resolveSession(user) {
      const seq = ++this._seq;
      let session = null;
      if (user) {
        const profile = await this._get('users', user.uid).catch(() => null);
        const email = lower(user.email);
        let isAdmin = !!user.emailVerified && ADMIN_EMAILS.includes(email);
        if (!isAdmin) isAdmin = !!(await this._get('admins', user.uid).catch(() => null));
        session = {
          uid: user.uid,
          email,
          name: (profile && profile.name) || user.displayName || '',
          role: (profile && profile.role) || null,
          emailVerified: !!user.emailVerified,
          isAdmin
        };
      }
      if (seq === this._seq) this.session = session;
    }
    onAuth(cb) {
      this._subs.add(cb);
      cb(this.session);
      return () => this._subs.delete(cb);
    }
    _emit() {
      this._subs.forEach((cb) => {
        try { cb(this.session); } catch (e) { console.error(e); }
      });
    }
    _me() {
      if (!this.session) throw new StoreError('permission-denied');
      return this.session;
    }
    _admin() {
      const s = this._me();
      if (!s.isAdmin) throw new StoreError('permission-denied');
      return s;
    }
    async signUp({ email, password, name, role }) {
      try {
        const cred = await this.A.createUserWithEmailAndPassword(this.auth, lower(email), password);
        await this._set(['users', cred.user.uid], { role: normRole(role, email), name: str(name, 80), email: lower(email), createdAt: now() });
        try { await this.A.updateProfile(cred.user, { displayName: str(name, 80) }); } catch (e) { /* optional */ }
        try { await this.A.sendEmailVerification(cred.user); } catch (e) { /* can be re-sent from the dashboard */ }
        await this._resolveSession(cred.user);
        this._emit();
        return this.session;
      } catch (e) {
        throw toStoreError(e);
      }
    }
    async signIn(email, password) {
      try {
        const cred = await this.A.signInWithEmailAndPassword(this.auth, lower(email), password);
        await this._resolveSession(cred.user);
        this._emit();
        return this.session;
      } catch (e) {
        throw toStoreError(e);
      }
    }
    async signOut() {
      await this.A.signOut(this.auth);
    }
    async resetPassword(email) {
      try {
        await this.A.sendPasswordResetEmail(this.auth, lower(email));
      } catch (e) {
        const err = toStoreError(e);
        if (err.code !== 'auth/user-not-found') throw err; // don't reveal which emails have accounts
      }
      return true;
    }
    async sendVerification() {
      try {
        await this.A.sendEmailVerification(this.auth.currentUser);
      } catch (e) {
        throw toStoreError(e);
      }
    }
    async reloadUser() {
      const u = this.auth.currentUser;
      if (!u) return null;
      await u.reload();
      await u.getIdToken(true);
      await this._resolveSession(this.auth.currentUser);
      this._emit();
      return this.session;
    }
    async updateName(name) {
      const s = this._me();
      await this._update(['users', s.uid], { name: str(name, 80) });
      await this._resolveSession(this.auth.currentUser);
      this._emit();
    }

    /* ----- settings ----- */
    async getSettings() {
      return withDefaults(await this._get('settings', 'site').catch(() => null));
    }
    async saveSettings(d) {
      this._admin();
      await this._set(['settings', 'site'], cleanSettings(d));
    }

    /* ----- media ----- */
    async saveMedia(dataUrl) {
      const s = this._me();
      const data = img(dataUrl);
      if (!data) throw new StoreError('invalid', 'This image type is not supported.');
      const id = s.uid + '_' + randomString(10).toLowerCase();
      await this._set(['media', id], { ownerUid: s.uid, data, createdAt: now() });
      return id;
    }
    async getMedia(id) {
      if (!id) return '';
      const m = await this._get('media', id).catch(() => null);
      return m ? m.data : '';
    }
    async deleteMedia(id) {
      if (!id) return;
      this._me();
      await this._delete(['media', id]).catch((e) => console.warn('Could not delete old image', e));
    }

    /* ----- events ----- */
    async listEvents(opts) {
      const all = opts && opts.scope === 'all';
      if (all) this._admin();
      const rows = all ? await this._query('events') : await this._query('events', this._where('published', '==', true));
      return rows.sort(byStart);
    }
    async getEvent(id) {
      return id ? this._get('events', id) : null;
    }
    async saveEvent(id, d) {
      this._admin();
      const data = cleanEvent(d);
      requireText(data.title, 'Event name');
      const prev = id ? await this._get('events', id) : null;
      id = id || this.F.doc(this.F.collection(this.db, 'events')).id;
      await this._set(['events', id], Object.assign(data, { boutsOn: !!(prev && prev.boutsOn), createdAt: (prev && prev.createdAt) || now(), updatedAt: now() }));
      return id;
    }
    // Adds the events from js/content.js that the database doesn't have yet. only: their ids, to limit it.
    async addSiteEvents(only) {
      this._admin();
      const rows = await this._query('events');
      const ids = new Set(rows.map((e) => e.id));
      const add = missingSiteEvents(rows).filter((c) => !only || only.includes(c.id));
      const t = now();
      for (const c of add) {
        const id = ids.has(c.id) ? this.F.doc(this.F.collection(this.db, 'events')).id : c.id;
        await this._set(['events', id], siteEventRecord(c, t));
      }
      return add.length;
    }
    async deleteEvent(id) {
      this._admin();
      const ev = await this._get('events', id);
      await this._delete(['bouts', id]);
      // its videos leave the site with it (they stay on YouTube): kept and unlinked, a hidden event's promo would go public
      const videos = await this._query('videos', this._where('eventId', '==', id));
      for (const v of videos) await this._delete(['videos', v.id]);
      if (ev && ev.posterId) await this.deleteMedia(ev.posterId);
      await this._delete(['events', id]);
    }

    /* ----- bouts (see BoutStore) -----
       bouts/<event id> holds that event's whole bout list, so opening it costs one database read however many bouts
       there are. With one record per bout, a busy championship day would use up Firebase's free daily reads. */
    async getBoutList(eventId) {
      const d = eventId ? await this._get('bouts', eventId) : null; // a hidden list reads as nothing for visitors
      return { hidden: !!(d && d.hidden), bouts: d ? d.list.slice().sort(byOrder) : [] };
    }
    async listFighterBouts(fighterId) {
      const lists = await this._query('bouts', this._where('fighterIds', 'array-contains', fighterId), this._where('hidden', '==', false));
      return lists.flatMap((l) => l.list).filter((b) => b.fighterIds.includes(fighterId));
    }
    // A transaction: two officials saving results at the same moment don't overwrite each other
    async _editBouts(eventId, change) {
      this._admin();
      const ref = this._doc('bouts', eventId);
      try {
        return await this.F.runTransaction(this.db, async (tx) => {
          const snap = await tx.get(ref);
          const old = snap.exists() ? snap.data() : { list: [], hidden: false, on: false };
          const bouts = old.list.slice().sort(byOrder);
          const list = { hidden: !!old.hidden };
          change(bouts, list);
          bouts.sort(byOrder);
          const on = !list.hidden && bouts.length > 0;
          tx.set(ref, {
            list: bouts,
            hidden: list.hidden,
            on,
            fighterIds: unique(bouts.flatMap((b) => b.fighterIds)),
            refereeIds: unique(bouts.map((b) => b.refereeId)),
            updatedAt: now()
          });
          // The event says whether there is a bout list to show, so other pages needn't load it to find out
          if (on !== !!old.on) tx.update(this._doc('events', eventId), { boutsOn: on });
          return bouts;
        });
      } catch (e) {
        throw toStoreError(e);
      }
    }
    async _matchRegistrations(eventId, bouts, fighterIds) {
      await Promise.all(unique(fighterIds).map(async (fid) => {
        try {
          const r = await this._get('registrations', eventId + '_' + fid);
          const patch = r && matchPatch(r, bouts);
          if (patch) await this._update(['registrations', r.id], patch);
        } catch (e) {
          console.warn('Registration not updated', e);
        }
      }));
    }
    async _unlinkVideos(boutId) {
      const videos = await this._query('videos', this._where('boutId', '==', boutId));
      for (const v of videos) await this._update(['videos', v.id], { boutId: '', updatedAt: now() });
    }

    /* ----- referees (admins only) ----- */
    async listReferees() {
      this._admin();
      return (await this._query('referees')).sort(byName);
    }
    async saveReferee(id, d) {
      this._admin();
      const data = cleanReferee(d);
      requireText(data.name, 'Name');
      const prev = id ? await this._get('referees', id) : null;
      id = id || newId();
      await this._set(['referees', id], Object.assign(data, { createdAt: (prev && prev.createdAt) || now(), updatedAt: now() }));
      // The name is copied onto the bouts, where visitors can read it: keep the copies the same
      if (prev && prev.name !== data.name) {
        const lists = await this._query('bouts', this._where('refereeIds', 'array-contains', id));
        for (const l of lists) {
          await this._editBouts(l.id, (bouts) => bouts.forEach((b) => {
            if (b.refereeId === id) b.refereeName = data.name;
          }));
        }
      }
      return id;
    }
    async deleteReferee(id) {
      this._admin();
      await this._delete(['referees', id]);
    }

    /* ----- videos (YouTube links) ----- */
    async listVideos(opts) {
      opts = opts || {};
      let rows;
      if (opts.eventId) rows = await this._query('videos', this._where('eventId', '==', opts.eventId));
      else if (opts.fighterId) rows = await this._query('videos', this._where('fighterIds', 'array-contains', opts.fighterId));
      else rows = await this._query('videos');
      return rows.sort(newest);
    }
    async saveVideo(id, d) {
      this._admin();
      const data = cleanVideo(d);
      checkVideo(data);
      const prev = id ? await this._get('videos', id) : null;
      id = id || this.F.doc(this.F.collection(this.db, 'videos')).id;
      await this._set(['videos', id], Object.assign(data, { createdAt: (prev && prev.createdAt) || now(), updatedAt: now() }));
      return id;
    }
    // Adds the videos from js/content.js that the database doesn't have yet. only: YouTube ids to limit it to.
    async addSiteVideos(only) {
      this._admin();
      const rows = await this._query('videos');
      const ids = new Set(rows.map((v) => v.id));
      const list = siteVideoList();
      const add = missingSiteVideos(rows).filter((c) => !only || only.includes(c.youtubeId));
      const t = now();
      for (const c of add) {
        // a record edited to another video keeps its id: this one gets a new id instead of overwriting it
        const id = ids.has(c.id) ? this.F.doc(this.F.collection(this.db, 'videos')).id : c.id;
        await this._set(['videos', id], siteVideoRecord(c, list.indexOf(c), t));
      }
      return add.length;
    }
    async deleteVideo(id) {
      this._admin();
      await this._delete(['videos', id]);
    }

    /* ----- fighters ----- */
    async listFighters(opts) {
      const scope = (opts && opts.scope) || 'public';
      if (scope === 'all') {
        this._admin();
        return this._query('fighters');
      }
      if (scope === 'mine') return this._query('fighters', this._where('ownerUid', '==', this._me().uid));
      return this._query('fighters', this._where('verified', '==', true));
    }
    async getFighter(id) {
      return id ? this._get('fighters', id) : null;
    }
    async getFighterPrivate(id) {
      this._me();
      const p = await this._get('fighters', id, 'private', 'info');
      return Object.assign(cleanFighterPrivate({}), p || {}, { id: undefined });
    }
    async createFighter(d, p) {
      const s = this._me();
      if (s.role !== 'fighter' && s.role !== 'club') throw new StoreError('permission-denied');
      const data = cleanFighter(d);
      requireText(data.firstName, 'First name');
      let id = s.uid;
      if (s.role === 'club') {
        const club = await this._get('clubs', s.uid);
        if (!club) throw new StoreError('no-club');
        data.clubName = club.name;
        id = this.F.doc(this.F.collection(this.db, 'fighters')).id;
      }
      const batch = this.F.writeBatch(this.db);
      batch.set(this._doc('fighters', id), Object.assign(data, {
        ownerUid: s.uid,
        clubId: s.role === 'club' ? s.uid : null,
        verified: false,
        featured: false,
        createdAt: now(),
        updatedAt: now()
      }));
      batch.set(this._doc('fighters', id, 'private', 'info'), cleanFighterPrivate(p));
      try {
        await batch.commit();
      } catch (e) {
        throw toStoreError(e);
      }
      return id;
    }
    async updateFighter(id, d, p) {
      this._me();
      const f = await this._get('fighters', id);
      if (!f) throw new StoreError('not-found');
      const data = cleanFighter(d);
      requireText(data.firstName, 'First name');
      if (f.clubId) data.clubName = f.clubName;
      data.updatedAt = now();
      const batch = this.F.writeBatch(this.db);
      batch.update(this._doc('fighters', id), data);
      if (p) batch.set(this._doc('fighters', id, 'private', 'info'), cleanFighterPrivate(p));
      try {
        await batch.commit();
      } catch (e) {
        throw toStoreError(e);
      }
    }
    async setFighterFlags(id, flags) {
      this._admin();
      const patch = { updatedAt: now() };
      if ('verified' in flags) patch.verified = bool(flags.verified);
      if ('featured' in flags) patch.featured = bool(flags.featured);
      await this._update(['fighters', id], patch);
    }
    async deleteFighter(id) {
      this._me();
      const f = await this._get('fighters', id);
      if (!f) return;
      await this._delete(['fighters', id, 'private', 'info']);
      if (f.photoId) await this.deleteMedia(f.photoId);
      await this._delete(['fighters', id]);
    }

    /* ----- clubs ----- */
    async listClubs(opts) {
      if (opts && opts.scope === 'all') {
        this._admin();
        return this._query('clubs');
      }
      return this._query('clubs', this._where('verified', '==', true));
    }
    async getClub(id) {
      return id ? this._get('clubs', id) : null;
    }
    async getClubPrivate(id) {
      this._me();
      const p = await this._get('clubs', id, 'private', 'info');
      return Object.assign(cleanClubPrivate({}), p || {}, { id: undefined });
    }
    async saveClub(d, p) {
      const s = this._me();
      if (s.role !== 'club') throw new StoreError('permission-denied');
      const data = cleanClub(d);
      requireText(data.name, 'Club name');
      const prev = await this._get('clubs', s.uid);
      const batch = this.F.writeBatch(this.db);
      if (prev) {
        batch.update(this._doc('clubs', s.uid), Object.assign(data, { updatedAt: now() }));
      } else {
        batch.set(this._doc('clubs', s.uid), Object.assign(data, { ownerUid: s.uid, verified: false, createdAt: now(), updatedAt: now() }));
      }
      if (p) batch.set(this._doc('clubs', s.uid, 'private', 'info'), cleanClubPrivate(p));
      batch.update(this._doc('users', s.uid), { name: data.name });
      try {
        await batch.commit();
      } catch (e) {
        throw toStoreError(e);
      }
      if (prev && prev.name !== data.name) {
        const mine = await this._query('fighters', this._where('ownerUid', '==', s.uid));
        await Promise.all(mine.map((f) => this._update(['fighters', f.id], { clubName: data.name, updatedAt: now() })));
      }
      await this._resolveSession(this.auth.currentUser);
      this._emit();
      return s.uid;
    }
    // Admin edit of any club. A new name is copied to the club's fighters.
    async updateClub(id, d, p) {
      this._admin();
      const prev = await this._get('clubs', id);
      if (!prev) throw new StoreError('not-found');
      const data = cleanClub(d);
      requireText(data.name, 'Club name');
      const batch = this.F.writeBatch(this.db);
      batch.update(this._doc('clubs', id), Object.assign(data, { updatedAt: now() }));
      if (p) batch.set(this._doc('clubs', id, 'private', 'info'), cleanClubPrivate(p));
      try {
        await batch.commit();
      } catch (e) {
        throw toStoreError(e);
      }
      if (prev.name !== data.name) {
        const team = await this._query('fighters', this._where('clubId', '==', id));
        await Promise.all(team.map((f) => this._update(['fighters', f.id], { clubName: data.name, updatedAt: now() })));
      }
    }
    // Removes the club profile only: its login, fighters and registrations stay.
    async deleteClub(id) {
      this._admin();
      const c = await this._get('clubs', id);
      if (!c) return;
      await this._delete(['clubs', id, 'private', 'info']);
      if (c.photoId) await this.deleteMedia(c.photoId);
      await this._delete(['clubs', id]);
    }

    /* ----- registrations ----- */
    async listRegistrations(opts) {
      const scope = (opts && opts.scope) || 'mine';
      const eventId = opts && opts.eventId;
      let rows;
      if (scope === 'all') {
        this._admin();
        rows = eventId ? await this._query('registrations', this._where('eventId', '==', eventId)) : await this._query('registrations');
      } else {
        rows = await this._query('registrations', this._where('ownerUid', '==', this._me().uid));
        if (eventId) rows = rows.filter((r) => r.eventId === eventId);
      }
      return rows.map(currentReg).sort(newest);
    }
    async registerFighter(d) {
      const s = this._me();
      const input = cleanRegistration(d);
      const [f, ev, mine] = await Promise.all([
        this._get('fighters', input.fighterId),
        this._get('events', input.eventId),
        this._query('registrations', this._where('ownerUid', '==', s.uid))
      ]);
      if (!f || f.ownerUid !== s.uid) throw new StoreError('permission-denied');
      if (!ev || !ev.registrationOpen) throw new StoreError('closed');
      const id = input.eventId + '_' + input.fighterId;
      const prev = mine.find((r) => r.id === id);
      if (prev && prev.status !== 'withdrawn') throw new StoreError('already-registered');
      await this._set(['registrations', id], Object.assign(input, {
        eventTitle: ev.title,
        fighterName: fullName(f),
        clubId: f.clubId || null,
        clubName: f.clubName || '',
        ownerUid: s.uid,
        status: 'pending',
        adminNote: '',
        boutId: '',
        entryNo: (prev && prev.entryNo) || '', // withdrew and came back: the same number
        createdAt: prev ? prev.createdAt : now(),
        updatedAt: now()
      }));
      return id;
    }
    async withdrawRegistration(id) {
      this._me();
      await this._update(['registrations', id], { status: 'withdrawn', updatedAt: now() });
    }
    // Admin only. The fighter's profile and any bout stay; they can register again while registration is open.
    async deleteRegistration(id) {
      this._admin();
      await this._delete(['registrations', id]);
    }
    // Approving also gives the fighter an entry number. Returns what changed.
    async updateRegistration(id, patch) {
      this._admin();
      const out = { updatedAt: now() };
      if (patch.status && REG_STATUSES.includes(patch.status)) out.status = patch.status;
      if ('adminNote' in patch) out.adminNote = str(patch.adminNote, 300);
      if (out.status === 'approved') return this._approve(id, out);
      await this._update(['registrations', id], out);
      return out;
    }
    async _approve(id, out) {
      const reg = await this._get('registrations', id);
      if (!reg) throw new StoreError('not-found');
      const { letters, first } = entrySeries(await this._get('events', reg.eventId));
      const [before, used] = await Promise.all([
        this._get('counters', letters),
        this._query('registrations', this._where('entryNo', '>=', entryNo(letters, 0)), this._where('entryNo', '<=', entryNo(letters, 999999)), this.F.limit(1))
      ]);
      const seen = (before && before.last) || 0;
      const regRef = this._doc('registrations', id);
      const countRef = this._doc('counters', letters);
      try {
        // A transaction, so two admins approving at the same moment can't give out one number twice
        return await this.F.runTransaction(this.db, async (tx) => {
          const [r, c] = [await tx.get(regRef), await tx.get(countRef)];
          if (!r.exists()) throw new StoreError('not-found');
          let no = r.data().entryNo || '';
          if (!no) {
            const last = (c.exists() && c.data().last) || 0;
            // The count carries on, so a deleted entry's number isn't given again. Once every entry with these letters
            // is deleted (after trying things out), it starts from the first number again.
            const n = nextEntry(first, used.length || last !== seen ? last : 0);
            no = entryNo(letters, n);
            tx.set(countRef, { last: n });
          }
          const done = Object.assign({}, out, { entryNo: no });
          tx.update(regRef, done);
          return done;
        });
      } catch (e) {
        throw toStoreError(e);
      }
    }

    /* ----- ticket bookings ----- */
    async createBooking(d) {
      const input = cleanBookingInput(d);
      input.paymentMethod = d.paymentMethod;
      requireText(input.name, 'Name');
      requireText(input.phone, 'Phone number');
      const ev = await this._get('events', input.eventId);
      if (!ev || !ev.ticketsOpen) throw new StoreError('closed');
      const tier = ev.tiers && ev.tiers[input.tierId];
      if (!tier || tier.soldOut) throw new StoreError('sold-out');
      const record = bookingRecord(input, ev, input.tierId, this.session);
      for (let attempt = 0; attempt < 3; attempt++) {
        const code = bookingCode();
        try {
          await this.F.setDoc(this._doc('tickets', code), record);
          return code;
        } catch (e) {
          if (attempt === 2 || (e && e.code !== 'permission-denied')) throw toStoreError(e);
        }
      }
      throw new StoreError('unknown');
    }
    async getBooking(code) {
      return this._get('tickets', normCode(code));
    }
    async listBookings(opts) {
      if (opts && opts.scope === 'all') {
        this._admin();
        return (await this._query('tickets')).sort(newest);
      }
      return (await this._query('tickets', this._where('uid', '==', this._me().uid))).sort(newest);
    }
    async updateBooking(code, patch) {
      const s = this.session;
      const out = { updatedAt: now() };
      if (s && s.isAdmin) {
        if (patch.status && TICKET_STATUSES.includes(patch.status)) out.status = patch.status;
        if ('checkedIn' in patch) {
          out.checkedIn = bool(patch.checkedIn);
          out.checkedInAt = out.checkedIn ? now() : null;
        }
        if ('utr' in patch) out.utr = str(patch.utr, 30);
      } else {
        out.utr = str(patch.utr, 30).replace(/\s/g, '');
      }
      await this._update(['tickets', normCode(code)], out);
    }

    /* ----- shop ----- */
    async listProducts(opts) {
      const all = opts && opts.scope === 'all';
      if (all) this._admin();
      const rows = all ? await this._query('products') : await this._query('products', this._where('published', '==', true));
      return rows.sort(bySort);
    }
    async saveProduct(id, d) {
      this._admin();
      const data = cleanProduct(d);
      checkProduct(data);
      const prev = id ? await this._get('products', id) : null;
      id = id || this.F.doc(this.F.collection(this.db, 'products')).id;
      await this._set(['products', id], Object.assign(data, { createdAt: (prev && prev.createdAt) || now(), updatedAt: now() }));
      return id;
    }
    async deleteProduct(id) {
      this._admin();
      await this._delete(['products', id]);
    }
    async placeOrder(d) {
      const productId = str(d && d.productId, 80);
      const product = productId ? await this._get('products', productId) : null;
      const o = orderRecord(d, product, productId);
      try {
        const ref = await this.F.addDoc(this.F.collection(this.db, 'orders'), o);
        return { id: ref.id, ref: o.ref };
      } catch (e) {
        throw toStoreError(e);
      }
    }
    async listOrders() {
      this._admin();
      return (await this._query('orders')).sort(newest);
    }
    async updateOrder(id, patch) {
      this._admin();
      const out = { updatedAt: now() };
      if (patch.status && ORDER_STATUSES.includes(patch.status)) out.status = patch.status;
      if ('adminNote' in patch) out.adminNote = str(patch.adminNote, 300);
      await this._update(['orders', id], out);
    }
    async deleteOrder(id) {
      this._admin();
      await this._delete(['orders', id]);
    }

    /* ----- messages ----- */
    async sendMessage(d) {
      const m = cleanMessage(d);
      requireText(m.name, 'Name');
      requireText(m.message, 'Message');
      try {
        const ref = await this.F.addDoc(this.F.collection(this.db, 'messages'), m);
        return ref.id;
      } catch (e) {
        throw toStoreError(e);
      }
    }
    async listMessages() {
      this._admin();
      return (await this._query('messages')).sort(newest);
    }
    async updateMessage(id, patch) {
      this._admin();
      await this._update(['messages', id], { read: bool(patch.read) });
    }
    async deleteMessage(id) {
      this._admin();
      await this._delete(['messages', id]);
    }
  }

  /* ---------- exports ---------- */
  ICF.StoreError = StoreError;
  ICF.SEGMENTS = SEGMENTS;
  ICF.VIDEO_KINDS = VIDEO_KINDS;
  ICF.ORDER_STATUSES = ORDER_STATUSES;
  ICF.MAX_ORDER_QTY = MAX_ORDER_QTY;
  ICF.util = { fullName, recordText, tierList, normCode, slug, igHandle, lower, youtubeId, missingSiteVideos, missingSiteEvents, classParts, weights, boutNames, entrySeries };
  ICF.createStore = function () {
    const fb = CFG.firebase;
    return fb && fb.apiKey && fb.projectId ? new LiveStore(CFG) : new DemoStore();
  };
})();
