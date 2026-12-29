/* =========================================================================
   ICF interface toolkit: safe templates, formatting, components, forms,
   dialogs, header and footer. Used by every page script.
   ========================================================================= */
(function () {
  'use strict';

  const ICF = (window.ICF = window.ICF || {});
  ICF.pages = ICF.pages || {}; // page scripts register here; app.js runs the current one
  const CFG = window.ICF_CONFIG || {};
  const SITE = CFG.site || {};
  const TZ = SITE.timeZone || 'Asia/Kolkata';

  /* ---------- safe HTML templates ---------- */
  class Safe {
    constructor(s) { this.s = s; }
    toString() { return this.s; }
  }
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"'`]/g, (c) => ESC[c]);
  function val(v) {
    if (v == null || v === false) return '';
    if (v instanceof Safe) return v.s;
    if (Array.isArray(v)) return v.map(val).join('');
    return esc(v);
  }
  function html(strings, ...vals) {
    let out = strings[0];
    for (let i = 0; i < vals.length; i++) out += val(vals[i]) + strings[i + 1];
    return new Safe(out);
  }
  const raw = (s) => new Safe(String(s));
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const param = (name) => new URLSearchParams(location.search).get(name);
  function safeSrc(src) {
    const s = String(src || '');
    return /^data:image\/(png|jpe?g|webp);base64,/.test(s) || /^https:\/\//.test(s) || /^assets\//.test(s) ? s : '';
  }
  const enc = encodeURIComponent;

  /* ---------- icons (24px line icons) ---------- */
  const ICONS = {
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>',
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none"/>',
    pin: '<path d="M12 21s-7-6.1-7-11.4A7 7 0 0 1 19 9.6C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    ticket: '<path d="M3 8V6h18v2a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6z"/><path d="M15 6v12" stroke-dasharray="2 2.5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M15.5 4.6a3.5 3.5 0 0 1 0 6.8M18 14.6A6.5 6.5 0 0 1 21.5 20"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
    logout: '<path d="M14 4H5v16h9M10 12h10M16 8l4 4-4 4"/>',
    whatsapp: '<path d="M20.5 12a8.5 8.5 0 0 1-12.4 7.6L3.5 21l1.5-4.4A8.5 8.5 0 1 1 20.5 12z"/><path d="M9 8.6c0 3.5 2.9 6.4 6.4 6.4l.9-1.6-2.1-1-1 .9a4.6 4.6 0 0 1-2.5-2.5l.9-1-1-2.1z"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    scale: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7.5 10a4.5 4.5 0 0 1 9 0z"/><path d="M12 10l1.6-2.6"/>',
    belt: '<path d="M2 9h20v6H2z"/><rect x="8.5" y="7" width="7" height="10" rx="1.5"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    camera: '<path d="M4 8h3.5l2-3h5l2 3H20v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.4 5.7M20 4.5V11h-6.5"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    print: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3"/><path d="M7 14h10v7H7z"/>',
    qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM14 18.5h1.5M18.5 14H20"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    alert: '<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4.5M12 17.2v.3"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    grid: '<rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/>',
    inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1.5 2.5h5L16 13h5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    bolt: '<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10.5l5-3v9l-5-3z"/>',
    box: '<path d="M3.5 7.5L12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5L12 12l8.5-4.5M12 12v9"/>',
    bag: '<path d="M5 8h14l-1.2 12.5H6.2z"/><path d="M9 10.5V7a3 3 0 0 1 6 0v3.5"/>',
    list: '<path d="M9 6h12M9 12h12M9 18h12M4 6h.5M4 12h.5M4 18h.5"/>',
    whistle: '<circle cx="8.5" cy="14.5" r="5.5"/><path d="M8.5 9H21v4.5h-7.1"/><path d="M12.5 5.5V3M8.5 5.8L7 3.8M16.5 5.8l1.5-2"/>'
  };
  function icon(name, cls) {
    return raw('<svg class="icon' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || '') + '</svg>');
  }

  const MARK = '<img class="mark" src="assets/icffc-logo.png" alt="ICFFC.COM" width="900" height="136">';
  const mark = () => raw(MARK);

  const SILHOUETTE = '<svg class="photo__shape" viewBox="0 0 100 125" aria-hidden="true" preserveAspectRatio="xMidYMax meet"><circle cx="50" cy="45" r="19"/><path d="M6 125c2-25 19-42 44-42s42 17 44 42z"/></svg>';

  /* ---------- formatting ---------- */
  const F_DATE = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ });
  const F_DATE_LONG = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });
  const F_PLAIN = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ });
  const F_TIME = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ });
  const F_DAY = new Intl.DateTimeFormat('en-IN', { day: 'numeric', timeZone: TZ });
  const F_MON = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: TZ });
  const F_YEAR = new Intl.DateTimeFormat('en-IN', { year: 'numeric', timeZone: TZ });
  const F_WDAY = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: TZ });
  const F_STAMP = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ });
  const F_MONEY = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  const toDate = (v) => {
    if (!v) return null;
    const d = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + 'T12:00:00+05:30') : new Date(v);
    return isNaN(d) ? null : d;
  };
  const fmt = {
    date: (v) => (toDate(v) ? F_DATE.format(toDate(v)) : 'Date to be announced'),
    dateLong: (v) => (toDate(v) ? F_DATE_LONG.format(toDate(v)) : 'Date to be announced'),
    plain: (v) => (toDate(v) ? F_PLAIN.format(toDate(v)) : ''),
    wday: (v) => (toDate(v) ? F_WDAY.format(toDate(v)) : ''),
    // an event saved with only a date has no start time yet
    time: (v) => (toDate(v) && !/^\d{4}-\d{2}-\d{2}$/.test(v) ? F_TIME.format(toDate(v)) : ''),
    dateTime: (v) => [fmt.date(v), fmt.time(v)].filter(Boolean).join(', '),
    day: (v) => (toDate(v) ? F_DAY.format(toDate(v)) : ''),
    mon: (v) => (toDate(v) ? F_MON.format(toDate(v)) : ''),
    year: (v) => (toDate(v) ? F_YEAR.format(toDate(v)) : ''),
    stamp: (ms) => (ms ? F_STAMP.format(new Date(ms)) : ''),
    money: (n) => F_MONEY.format(Number(n) || 0),
    kg: (n) => (n ? n + ' kg' : '—'),
    cm: (n) => (n ? n + ' cm' : '—')
  };
  function toISTInput(iso) {
    const d = toDate(iso);
    if (!d) return '';
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(d);
    const g = (t) => (parts.find((p) => p.type === t) || {}).value;
    return g('year') + '-' + g('month') + '-' + g('day') + 'T' + g('hour') + ':' + g('minute');
  }
  function fromISTInput(v) {
    if (!v) return '';
    const d = new Date(v + ':00+05:30');
    return isNaN(d) ? '' : d.toISOString();
  }
  function todayIST() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  }
  function ageFrom(dob) {
    const d = toDate(dob);
    if (!d) return null;
    const t = new Date();
    let a = t.getFullYear() - d.getFullYear();
    const m = t.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && t.getDate() < d.getDate())) a -= 1;
    return a >= 0 && a < 120 ? a : null;
  }
  const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';

  const LABELS = {
    level: { amateur: 'Amateur', 'semi-pro': 'Semi-pro', pro: 'Professional' },
    stance: { orthodox: 'Orthodox', southpaw: 'Southpaw', switch: 'Switch' },
    gender: { male: 'Male', female: 'Female' },
    segment: { 'main-event': 'Main event', 'co-main': 'Co-main event', 'main-card': 'Main card', prelims: 'Prelims' },
    reg: { pending: 'Under review', approved: 'Approved', rejected: 'Declined', matched: 'Approved', withdrawn: 'Withdrawn' },
    ticket: { pending: 'Awaiting payment check', confirmed: 'Confirmed', cancelled: 'Cancelled' },
    event: { upcoming: 'Upcoming', completed: 'Completed', cancelled: 'Cancelled' },
    order: { new: 'New', confirmed: 'Confirmed', done: 'Handed over', cancelled: 'Cancelled' },
    delivery: { pickup: 'Collect from the ICF office', courier: 'Courier' },
    video: { fight: 'Full fight', event: 'Full event', highlights: 'Highlights', weighin: 'Weigh-in', interview: 'Interview', promo: 'Promo' }
  };
  const label = (group, key) => (LABELS[group] && LABELS[group][key]) || key || '';

  /* ---------- weight classes ---------- */
  const classes = () => (ICF.settings && ICF.settings.weightClasses) || CFG.weightClasses || [];
  const disciplines = () => (ICF.settings && ICF.settings.disciplines) || CFG.disciplines || [];
  function classFor(kg) {
    const n = Number(kg);
    if (!n) return null;
    return classes().find((c) => n <= c.limitKg) || null;
  }
  function className(id) {
    if (!id) return '';
    if (id === 'catchweight') return 'Catchweight';
    const c = classes().find((x) => x.id === id);
    return c ? c.name : id;
  }
  function classLimit(id) {
    const c = classes().find((x) => x.id === id);
    return c ? c.limitKg : null;
  }
  // A fighter's weight class: the one picked in the profile, else the one the weight falls in
  const classOfFighter = (f) => classes().find((c) => c.id === f.weightCategory) || classFor(f.weightKg);
  const fighterClass = (f) => (classOfFighter(f) || {}).name || '';
  // Each fighter's entry numbers from approved registrations, newest first: { fighterId: ['ICFNAC000501'] }
  function entryNumbers(regs) {
    const out = {};
    regs.filter((r) => r.entryNo && ['approved', 'matched'].includes(r.status))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .forEach((r) => (out[r.fighterId] = out[r.fighterId] || []).push(r.entryNo));
    return out;
  }
  const entryCell = (list) => (list ? list.map((n) => html`<strong class="num cell-code">${n}</strong>`) : html`<span class="muted">\u2014</span>`);
  // The weight classes these fighters are in, lightest first, to choose from in a filter
  const fighterClasses = (list) => classes().map((c) => c.name).filter((n) => list.some((f) => fighterClass(f) === n));

  /* ---------- feedback: toasts, errors, busy buttons ---------- */
  function toast(message, type) {
    let box = $('.toasts');
    if (!box) {
      box = document.createElement('div');
      box.className = 'toasts';
      box.setAttribute('role', 'status');
      box.setAttribute('aria-live', 'polite');
      document.body.appendChild(box);
    }
    const t = document.createElement('div');
    t.className = 'toast toast--' + (type || 'ok');
    t.innerHTML = String(html`${icon(type === 'error' ? 'alert' : 'check')}<span>${message}</span>`);
    if (box.children.length > 2) box.firstElementChild.remove(); // several quick saves don't cover the page
    box.appendChild(t);
    setTimeout(() => {
      t.classList.add('is-leaving');
      setTimeout(() => t.remove(), 350);
    }, type === 'error' ? 7000 : 4000);
  }
  const ERRORS = {
    'auth/email-already-in-use': 'An account with this email already exists. Log in instead, or reset your password.',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/weak-password': 'Use a password with at least 6 characters.',
    'auth/invalid-credential': 'The email or password is incorrect.',
    'auth/wrong-password': 'The email or password is incorrect.',
    'auth/user-not-found': 'The email or password is incorrect.',
    'auth/missing-password': 'Enter your password.',
    'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
    'auth/network-request-failed': 'No internet connection. Check your connection and try again.',
    'auth/requires-recent-login': 'Log out and log in again, then repeat this.',
    'auth/operation-not-allowed': 'Email and password log-in is not turned on in Firebase yet. See README.md, step 3.',
    'permission-denied': "You don't have permission to do that. Check you're logged in with the right account.",
    'not-found': 'This item no longer exists. Reload the page.',
    unavailable: "The site can't reach its database. Check your internet connection and try again.",
    'already-registered': 'This fighter is already registered for this event. Check the status in your dashboard.',
    closed: 'This is closed now. Reload the page to see the latest details.',
    'sold-out': 'That ticket type has sold out. Choose another one.',
    'no-club': 'Save your club profile first, then add fighters.',
    exists: 'You already have a fighter profile.',
    quota: 'Preview storage is full. Use smaller photos, or reset the preview data in Admin > Settings.'
  };
  function errorText(e) {
    if (!e) return 'Something went wrong. Try again.';
    if (e.code && ERRORS[e.code]) return ERRORS[e.code];
    if (e.code === 'invalid' && e.message) return e.message;
    if (!e.code && e.message) return e.message;
    return 'Something went wrong. Try again in a moment.';
  }
  function setBusy(btn, busy) {
    if (!btn) return;
    btn.disabled = !!busy;
    btn.classList.toggle('is-busy', !!busy);
    btn.setAttribute('aria-busy', busy ? 'true' : 'false');
  }

  /* ---------- dialogs ---------- */
  function dialog(opts) {
    const el = document.createElement('dialog');
    el.className = 'modal' + (opts.wide ? ' modal--wide' : '') + (opts.cls ? ' ' + opts.cls : '');
    el.setAttribute('aria-labelledby', 'modal-title');
    el.innerHTML = String(html`<div class="modal__inner">
      <header class="modal__head">
        <h2 class="modal__title" id="modal-title">${opts.title}</h2>
        <button class="icon-btn" type="button" data-close aria-label="Close">${icon('close')}</button>
      </header>
      <div class="modal__body">${opts.body}</div>
    </div>`);
    document.body.appendChild(el);
    el.addEventListener('close', () => {
      el.remove();
      if (opts.onClose) opts.onClose();
    });
    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.closest('[data-close]')) el.close();
    });
    el.showModal();
    return el;
  }
  function confirmBox(message, opts) {
    opts = opts || {};
    return new Promise((resolve) => {
      let answer = false;
      const el = dialog({
        title: opts.title || 'Are you sure?',
        body: html`<p class="modal__text">${message}</p>
          <div class="form-actions">
            <button type="button" class="btn btn--ghost" data-close>${opts.cancelText || 'Cancel'}</button>
            <button type="button" class="btn ${opts.danger ? 'btn--danger' : 'btn--red'}" data-yes>${opts.confirmText || 'Confirm'}</button>
          </div>`,
        onClose: () => resolve(answer)
      });
      $('[data-yes]', el).addEventListener('click', () => {
        answer = true;
        el.close();
      });
    });
  }

  /* ---------- forms ---------- */
  let seq = 0;
  function optionList(options) {
    return (options || []).map((o) => (Array.isArray(o) ? o : [o, o]));
  }
  function field(f, value) {
    if (f.type === 'legend') return html`<h3 class="form-legend">${f.label}${f.help ? html`<span>${f.help}</span>` : ''}</h3>`;
    if (f.type === 'note') return html`<p class="form-note">${f.label}</p>`;
    if (f.type === 'hidden') return html`<input type="hidden" name="${f.name}" value="${value == null ? '' : value}">`;
    const id = 'f-' + f.name + '-' + ++seq;
    const helpId = id + '-help';
    const described = f.help ? raw(' aria-describedby="' + helpId + '"') : '';
    const req = f.required ? raw(' required') : '';
    const attrs = raw(Object.entries(f.attrs || {}).map(([k, v]) => ' ' + esc(k) + '="' + esc(v) + '"').join(''));
    const v = value == null ? (f.value == null ? '' : f.value) : value;
    let control;
    let wrapType = 'field';
    switch (f.type) {
      case 'textarea':
        control = html`<textarea id="${id}" name="${f.name}" rows="${f.rows || 4}"${req}${described}${attrs} ${f.maxlength ? raw('maxlength="' + f.maxlength + '"') : ''} placeholder="${f.placeholder || ''}">${v}</textarea>`;
        break;
      case 'select':
        control = html`<select id="${id}" name="${f.name}"${req}${described}${attrs}>
          ${f.placeholder ? html`<option value="">${f.placeholder}</option>` : ''}
          ${optionList(f.options).map(([ov, ol]) => html`<option value="${ov}" ${String(ov) === String(v) ? raw('selected') : ''}>${ol}</option>`)}
        </select>`;
        break;
      case 'checks': {
        const set = new Set(Array.isArray(v) ? v.map(String) : []);
        wrapType = 'field field--group';
        return html`<fieldset class="${wrapType} field--${f.span || 'full'}" ${f.required ? raw('data-required="checks"') : ''}>
          <legend class="field__label">${f.label}${f.required ? html`<span class="req" aria-hidden="true">*</span>` : ''}</legend>
          <div class="chips">${optionList(f.options).map(([ov, ol]) => html`<label class="chip"><input type="checkbox" name="${f.name}" value="${ov}" ${set.has(String(ov)) ? raw('checked') : ''}><span>${ol}</span></label>`)}</div>
          ${f.help ? html`<p class="field__help">${f.help}</p>` : ''}
          <p class="field__error" hidden></p>
        </fieldset>`;
      }
      case 'radios':
        return html`<fieldset class="field field--group field--${f.span || 'full'}">
          <legend class="field__label">${f.label}${f.required ? html`<span class="req" aria-hidden="true">*</span>` : ''}</legend>
          <div class="chips">${optionList(f.options).map(([ov, ol]) => html`<label class="chip"><input type="radio" name="${f.name}" value="${ov}" ${String(ov) === String(v) ? raw('checked') : ''}${req}><span>${ol}</span></label>`)}</div>
          ${f.help ? html`<p class="field__help">${f.help}</p>` : ''}
          <p class="field__error" hidden></p>
        </fieldset>`;
      case 'toggle':
        return html`<div class="field field--toggle field--${f.span || 'full'}">
          <label class="switch"><input type="checkbox" name="${f.name}" ${v === true || v === 'true' ? raw('checked') : ''}${req}${described}><span class="switch__track" aria-hidden="true"></span><span class="switch__label">${f.label}</span></label>
          ${f.help ? html`<p class="field__help" id="${helpId}">${f.help}</p>` : ''}
          <p class="field__error" hidden></p>
        </div>`;
      case 'image':
        return html`<div class="field field--image field--${f.span || 'full'}" data-image-field="${f.name}" data-aspect="${f.aspect || ''}" ${f.required ? raw('data-required="image"') : ''}>
          <span class="field__label" id="${id}-label">${f.label}${f.required ? html`<span class="req" aria-hidden="true">*</span>` : ''}${f.optional ? html`<span class="field__opt">optional</span>` : ''}</span>
          <div class="imgpick">
            <div class="imgpick__preview ${f.shape ? 'imgpick__preview--' + f.shape : ''}">${safeSrc(v) ? html`<img src="${safeSrc(v)}" alt="">` : html`<span class="imgpick__empty">${icon('camera')}</span>`}</div>
            <div class="imgpick__actions">
              <label class="btn btn--ghost btn--sm"><input class="sr-only" type="file" name="${f.name}" accept="image/jpeg,image/png,image/webp" aria-labelledby="${id}-label">${icon('upload')} <span>${safeSrc(v) ? 'Change photo' : 'Upload photo'}</span></label>
              ${f.help ? html`<p class="field__help">${f.help}</p>` : ''}
            </div>
          </div>
          <p class="field__error" hidden></p>
        </div>`;
      default:
        control = html`<input id="${id}" name="${f.name}" type="${f.type || 'text'}" value="${v}"${req}${described}${attrs}
          ${f.placeholder ? raw('placeholder="' + esc(f.placeholder) + '"') : ''}
          ${f.min != null ? raw('min="' + esc(f.min) + '"') : ''} ${f.max != null ? raw('max="' + esc(f.max) + '"') : ''}
          ${f.step != null ? raw('step="' + esc(f.step) + '"') : ''} ${f.maxlength ? raw('maxlength="' + f.maxlength + '"') : ''}
          ${f.pattern ? raw('pattern="' + esc(f.pattern) + '"') : ''} ${f.msg ? raw('data-msg="' + esc(f.msg) + '"') : ''}
          ${f.autocomplete ? raw('autocomplete="' + esc(f.autocomplete) + '"') : ''} ${f.inputmode ? raw('inputmode="' + esc(f.inputmode) + '"') : ''}>`;
    }
    return html`<div class="${wrapType} field--${f.span || 'half'}">
      <label class="field__label" for="${id}">${f.label}${f.required ? html`<span class="req" aria-hidden="true">*</span>` : ''}${f.optional ? html`<span class="field__opt">optional</span>` : ''}</label>
      ${f.suffix ? html`<div class="input-suffix">${control}<span>${f.suffix}</span></div>` : control}
      ${f.help ? html`<p class="field__help" id="${helpId}">${f.help}</p>` : ''}
      <p class="field__error" hidden></p>
    </div>`;
  }
  const fields = (list, values) => list.map((f) => field(f, values ? values[f.name] : undefined));
  function readForm(form, list) {
    const out = {};
    list.forEach((f) => {
      if (!f.name || f.type === 'legend' || f.type === 'note' || f.type === 'image') return;
      if (f.type === 'checks') out[f.name] = $$('[name="' + f.name + '"]:checked', form).map((i) => i.value);
      else if (f.type === 'toggle') out[f.name] = !!(form.elements[f.name] && form.elements[f.name].checked);
      else if (f.type === 'radios') out[f.name] = ($('[name="' + f.name + '"]:checked', form) || {}).value || '';
      else out[f.name] = form.elements[f.name] ? String(form.elements[f.name].value).trim() : '';
    });
    return out;
  }
  function fieldError(fieldEl) {
    if (fieldEl.dataset.required === 'checks') return $('input:checked', fieldEl) ? '' : 'Choose at least one.';
    // A required photo: a newly picked one, or the one already saved (shown in the preview)
    if (fieldEl.dataset.required === 'image') return fieldEl._image || $('.imgpick__preview img', fieldEl) ? '' : 'Add a photo.';
    for (const c of $$('input, select, textarea', fieldEl)) {
      if (c.type === 'file' || c.type === 'hidden') continue;
      if (!c.checkValidity()) {
        if (c.validity.patternMismatch && c.dataset.msg) return c.dataset.msg;
        if (c.validity.valueMissing) return c.type === 'checkbox' ? 'Tick this box to continue.' : c.tagName === 'SELECT' ? 'Choose an option.' : 'Fill in this field.';
        return c.validationMessage;
      }
    }
    return '';
  }
  function showFieldError(fieldEl, msg) {
    const err = $('.field__error', fieldEl);
    if (err) {
      err.textContent = msg;
      err.hidden = !msg;
    }
    $$('input, select, textarea', fieldEl).forEach((c) => {
      if (msg) c.setAttribute('aria-invalid', 'true');
      else c.removeAttribute('aria-invalid');
    });
  }
  function validate(form) {
    let first = null;
    $$('.field', form).forEach((fieldEl) => {
      if (fieldEl.closest('[hidden]')) return;
      const msg = fieldError(fieldEl);
      showFieldError(fieldEl, msg);
      if (msg && !first) first = $('input:not([type=hidden]), select, textarea', fieldEl);
    });
    if (!form.dataset.live) {
      form.dataset.live = '1';
      form.addEventListener('input', (e) => {
        const fieldEl = e.target.closest('.field');
        if (fieldEl && $('.field__error:not([hidden])', fieldEl)) showFieldError(fieldEl, fieldError(fieldEl));
      });
      form.addEventListener('change', (e) => {
        const fieldEl = e.target.closest('.field');
        if (fieldEl && $('.field__error:not([hidden])', fieldEl)) showFieldError(fieldEl, fieldError(fieldEl));
      });
    }
    if (first) {
      first.focus();
      return false;
    }
    return true;
  }
  /* Image pickers: compress on choose, keep result on the field element. */
  function bindImagePickers(root, presets) {
    $$('[data-image-field]', root).forEach((wrap) => {
      const input = $('input[type=file]', wrap);
      const name = wrap.dataset.imageField;
      const preset = (presets && presets[name]) || { thumb: [240, 300], full: [720, 900], aspect: 0.8 };
      input.addEventListener('change', async () => {
        const file = input.files && input.files[0];
        if (!file) return;
        showFieldError(wrap, '');
        try {
          const thumb = await compressImage(file, { maxW: preset.thumb[0], maxH: preset.thumb[1], aspect: preset.aspect, quality: 0.78 });
          const full = preset.full ? await compressImage(file, { maxW: preset.full[0], maxH: preset.full[1], aspect: preset.aspect, quality: 0.8 }) : null;
          wrap._image = { thumb, full };
          $('.imgpick__preview', wrap).innerHTML = String(html`<img src="${thumb}" alt="">`);
          const lbl = $('.imgpick__actions .btn span', wrap);
          if (lbl) lbl.textContent = 'Change photo';
        } catch (e) {
          showFieldError(wrap, errorText(e));
        }
      });
    });
  }
  const pickedImage = (root, name) => {
    const wrap = $('[data-image-field="' + name + '"]', root);
    return (wrap && wrap._image) || null;
  };

  async function compressImage(file, opts) {
    if (!file || !/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
      throw new Error('Choose a JPG, PNG or WebP image. iPhone HEIC photos need to be saved as JPG first.');
    }
    const url = URL.createObjectURL(file);
    try {
      const image = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = () => reject(new Error('This image could not be opened. Try a JPG or PNG.'));
        i.src = url;
      });
      let sw = image.naturalWidth;
      let sh = image.naturalHeight;
      let sx = 0;
      let sy = 0;
      if (opts.aspect) {
        if (sw / sh > opts.aspect) {
          const nw = sh * opts.aspect;
          sx = (sw - nw) / 2;
          sw = nw;
        } else {
          const nh = sw / opts.aspect;
          sy = (sh - nh) * 0.2; // keep heads in frame
          sh = nh;
        }
      }
      const scale = Math.min(1, opts.maxW / sw, opts.maxH / sh);
      const w = Math.max(1, Math.round(sw * scale));
      const h = Math.max(1, Math.round(sh * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, sx, sy, sw, sh, 0, 0, w, h);
      let out = canvas.toDataURL('image/webp', opts.quality || 0.8);
      if (!out.startsWith('data:image/webp')) out = canvas.toDataURL('image/jpeg', opts.quality || 0.8);
      return out;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /* ---------- small components ---------- */
  function photo(src, name, corner, extra) {
    const cls = 'photo photo--' + (corner || 'neutral') + (extra ? ' ' + extra : '');
    const s = safeSrc(src);
    if (s) return html`<span class="${cls}"><img src="${s}" alt="" loading="lazy" decoding="async"></span>`;
    return html`<span class="${cls} photo--empty">${raw(SILHOUETTE)}<span class="photo__initials">${initials(name)}</span></span>`;
  }
  // A product's photo, or the ICFFC.COM logo when it has none
  function productImage(p) {
    const s = safeSrc(p && p.thumb);
    return s
      ? html`<span class="pimg"><img src="${s}" alt="" loading="lazy" decoding="async"></span>`
      : html`<span class="pimg pimg--empty">${mark()}</span>`;
  }
  const sampleTag = () => html`<span class="tag tag--sample" title="Preview data, not real">Sample</span>`;
  function pill(group, status, extra) {
    return html`<span class="pill pill--${status}${extra ? ' ' + extra : ''}">${label(group, status)}</span>`;
  }
  function empty(opts) {
    return html`<div class="empty">
      ${opts.icon ? html`<span class="empty__icon">${icon(opts.icon)}</span>` : ''}
      <h3 class="empty__title">${opts.title}</h3>
      ${opts.text ? html`<p class="empty__text">${opts.text}</p>` : ''}
      ${opts.action ? html`<div class="empty__action">${opts.action}</div>` : ''}
    </div>`;
  }
  function skeleton(n, cls) {
    return html`${Array.from({ length: n || 3 }, () => html`<div class="skeleton ${cls || ''}" aria-hidden="true"></div>`)}`;
  }
  function table(cols, rows, opts) {
    opts = opts || {};
    return html`<div class="table-wrap"><table class="table ${opts.cls || ''}">
      <thead><tr>${cols.map((c) => html`<th scope="col" class="${c.cls || ''}">${c.label}</th>`)}</tr></thead>
      <tbody>${rows.map((r) => html`<tr ${opts.rowAttr ? opts.rowAttr(r) : ''}>${cols.map((c) => html`<td class="${c.cls || ''}" data-label="${c.label}"><div class="td-in">${c.cell(r)}</div></td>`)}</tr>`)}</tbody>
    </table></div>`;
  }

  function resultText(r) {
    if (!r) return '';
    if (r.winner === 'draw') return 'Draw' + (r.method ? ', ' + r.method : '');
    if (r.winner === 'nc') return 'No contest';
    return [r.method, r.round ? 'R' + r.round : '', r.time].filter(Boolean).join(' ');
  }
  /* ---------- bout list ---------- */
  // The age group of a championship bout ("Seniors"), or nothing for a fight night
  const boutAgeGroup = (b) => b.category || ICF.util.classParts(b.weightClass).group;
  // The weight category. short leaves out the age group, for rows that sit under an age group heading.
  function boutWeight(b, short) {
    if (b.weightClass === 'catchweight') return 'Catchweight' + (b.catchweightKg ? ' ' + b.catchweightKg + ' kg' : '');
    return (short && ICF.util.classParts(b.weightClass).weight) || className(b.weightClass);
  }
  // The discipline of a registration or bout, with its kickboxing event: "Kickboxing, K1"
  const disciplineText = (x) => [x.discipline, x.ruleset].filter(Boolean).join(', ');
  const boutTime = (b) => fmt.time(b.startsAt) || 'Time TBA';
  // opts: day (also show the day), short (see boutWeight), actions (buttons for the row)
  function boutRow(b, opts) {
    opts = opts || {};
    const res = b.result;
    const won = res && ['red', 'blue'].includes(res.winner) ? res.winner : '';
    const side = (c, s) => {
      c = c || {};
      const meta = [c.club, c.record && c.record !== '0-0-0' ? c.record : ''].filter(Boolean).join(', ');
      return html`<div class="bout__side bout__side--${s} ${won ? (won === s ? 'is-winner' : 'is-loser') : ''}">
        <span class="sr-only">${s === 'red' ? 'Red' : 'Blue'} corner:</span>
        <span class="bout__line">
          ${c.fighterId ? html`<a class="bout__name" href="fighter.html?id=${enc(c.fighterId)}">${c.name}</a>` : html`<span class="bout__name">${c.name || 'To be announced'}</span>`}
          ${won === s ? html`<span class="bout__win">Winner</span>` : ''}
        </span>
        ${meta ? html`<span class="bout__meta">${meta}</span>` : ''}
      </div>`;
    };
    return html`<article class="bout ${b.segment === 'main-event' && !boutAgeGroup(b) ? 'bout--main' : ''}">
      <p class="bout__slot">
        <span class="bout__time">${boutTime(b)}</span>
        ${opts.day && fmt.wday(b.startsAt) ? html`<span class="bout__day">${fmt.wday(b.startsAt)}</span>` : ''}
        <span class="bout__no">Bout ${b.order}</span>
      </p>
      ${side(b.red, 'red')}
      <span class="bout__vs" aria-hidden="true">vs</span>
      ${side(b.blue, 'blue')}
      <div class="bout__info">
        ${res && resultText(res) ? html`<span class="bout__result">${resultText(res)}</span>` : ''}
        <span class="bout__class">${boutWeight(b, opts.short)}</span>
        <span>${disciplineText(b)}, ${b.rounds} \u00d7 ${b.roundMinutes} min</span>
        ${b.refereeName ? html`<span>Referee: ${b.refereeName}</span>` : ''}
        ${b.titleFight ? html`<span class="tag tag--gold">${icon('belt')}Title fight</span>` : ''}
        ${opts.actions ? opts.actions(b) : ''}
      </div>
    </article>`;
  }
  // A whole event's bouts, under a heading for each age group (a championship) or part of the night (main card, prelims).
  // Headings come in the order of their first bout.
  function boutList(bouts, opts) {
    const groups = [];
    bouts.forEach((b) => {
      const name = boutAgeGroup(b) || label('segment', b.segment);
      let g = groups.find((x) => x.name === name);
      if (!g) groups.push((g = { name, bouts: [] }));
      g.bouts.push(b);
    });
    const titled = groups.length > 1 || bouts.some(boutAgeGroup);
    const row = Object.assign({ short: true, day: new Set(bouts.map((b) => fmt.wday(b.startsAt)).filter(Boolean)).size > 1 }, opts);
    return html`<div class="card-list">${groups.map((g) => html`<section class="seg" ${titled ? raw('aria-label="' + esc(g.name) + '"') : ''}>
      ${titled ? html`<h3 class="seg__title">${g.name}${g.bouts.length > 1 ? html`<span class="seg__count">${g.bouts.length} bouts</span>` : ''}</h3>` : ''}
      <div class="seg__list">${g.bouts.map((b) => boutRow(b, row))}</div>
    </section>`)}</div>`;
  }
  function fighterCard(f) {
    const name = ICF.util.fullName(f);
    return html`<a class="fcard" href="fighter.html?id=${enc(f.id)}">
      <span class="fcard__photo">${photo(f.thumb, name, 'neutral')}${f.sample ? sampleTag() : ''}</span>
      <span class="fcard__body">
        ${f.nickname ? html`<span class="fcard__nick">\u201c${f.nickname}\u201d</span>` : ''}
        <span class="fcard__name">${name}</span>
        <span class="fcard__line"><span class="fcard__record num">${ICF.util.recordText(f)}</span><span class="fcard__class">${fighterClass(f)}</span></span>
        <span class="fcard__club">${f.clubName || 'Independent'}${f.city ? ', ' + f.city : ''}</span>
      </span>
    </a>`;
  }
  function eventCover(e, wide) {
    const s = safeSrc(e.cover);
    if (s) return html`<img class="cover__img" src="${s}" alt="" loading="lazy" decoding="async">`;
    return html`<span class="gencover ${wide ? 'gencover--wide' : ''}" aria-hidden="true">
      <svg class="gencover__oct" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice"><polygon points="64.4,6 135.6,6 194,64.4 194,135.6 135.6,194 64.4,194 6,135.6 6,64.4"/><polygon points="72,26 128,26 174,72 174,128 128,174 72,174 26,128 26,72"/></svg>
      <span class="gencover__title">${e.title}</span>
    </span>`;
  }
  function eventCard(e) {
    const open = [];
    if (e.status === 'cancelled') open.push(html`<span class="pill pill--rejected">Cancelled</span>`);
    else if (isPast(e)) open.push(html`<span class="pill pill--muted">Results</span>`);
    else {
      if (e.ticketsOpen) open.push(isFreeEntry(e) ? html`<span class="pill pill--red">Free entry</span>` : html`<span class="pill pill--red">Tickets on sale</span>`);
      if (e.registrationOpen) open.push(html`<span class="pill pill--blue">Registration open</span>`);
      if (e.boutsOn) open.push(html`<span class="pill pill--approved">Bout list</span>`);
    }
    return html`<a class="ecard" href="event.html?id=${enc(e.id)}">
      <span class="ecard__cover">${eventCover(e)}${e.sample ? sampleTag() : ''}</span>
      <span class="ecard__body">
        <span class="ecard__date"><span class="ecard__day num">${fmt.day(e.startsAt) || 'TBA'}</span><span class="ecard__mon">${fmt.mon(e.startsAt)} ${fmt.year(e.startsAt)}</span></span>
        <span class="ecard__main">
          <span class="ecard__title">${e.title}</span>
          <span class="ecard__meta">${[e.venue, e.city].filter(Boolean).join(', ') || 'Venue to be announced'}</span>
          <span class="ecard__flags">${open}</span>
        </span>
      </span>
    </a>`;
  }
  const startedLongAgo = (e) => {
    const d = toDate(e.startsAt);
    return !!d && d.getTime() < Date.now() - 6 * 36e5;
  };
  // Over: at the end of its last day, India time. A fight night that starts late gets six hours, past midnight.
  function isPast(e) {
    if (e.status === 'completed') return true;
    const lastDay = e.endsOn || toISTInput(e.startsAt).slice(0, 10);
    return startedLongAgo(e) && Date.parse(lastDay + 'T23:59:59+05:30') < Date.now();
  }
  // From the start (the whole day, while the start time isn't set) until it is over
  function isOn(e) {
    const start = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(e.startsAt || '') ? e.startsAt + 'T00:00:00+05:30' : e.startsAt);
    return e.status === 'upcoming' && start <= Date.now() && !isPast(e);
  }
  function registrationOpenNow(e) {
    if (!e || !e.registrationOpen || e.status !== 'upcoming' || startedLongAgo(e)) return false;
    return !e.registrationDeadline || e.registrationDeadline >= todayIST();
  }
  function ticketsOpenNow(e) {
    return !!(e && e.ticketsOpen && e.status === 'upcoming' && !isPast(e));
  }
  // Every ticket costs nothing: the event is free entry and needs no booking.
  function isFreeEntry(e) {
    const t = ICF.util.tierList(e && e.tiers);
    return !!e && !!e.ticketsOpen && t.length > 0 && t.every((x) => !Number(x.price));
  }

  /* ---------- fight videos (YouTube) ---------- */
  const YT_ID = /^[A-Za-z0-9_-]{11}$/;
  const isYouTube = (v) => !!v && YT_ID.test(v.youtubeId || '');
  const OCTAGONS = '<svg class="gencover__oct" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice"><polygon points="64.4,6 135.6,6 194,64.4 194,135.6 135.6,194 64.4,194 6,135.6 6,64.4"/><polygon points="72,26 128,26 174,72 174,128 128,174 72,174 26,128 26,72"/></svg>';
  function videoCover(v) {
    if (isYouTube(v)) return html`<img class="cover__img" src="https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
    // samples get the corner pattern only: a word here would sit under the play button
    return html`<span class="gencover" aria-hidden="true">${raw(OCTAGONS)}</span>`;
  }
  // ctx: { events: { id: event }, names: { fighterId: name } } for the details under each video
  function videoCard(v, ctx) {
    const ev = ctx && ctx.events && ctx.events[v.eventId];
    return html`<a class="vcard" href="videos.html?v=${enc(v.id)}" data-video="${v.id}">
      <span class="vcard__thumb">${videoCover(v)}<span class="vcard__play" aria-hidden="true">${icon('play')}</span>${v.sample ? sampleTag() : ''}</span>
      <span class="vcard__body">
        <span class="vcard__kind">${label('video', v.kind)}</span>
        <span class="vcard__title">${v.title}</span>
        ${ev ? html`<span class="vcard__meta">${ev.title}, ${fmt.plain(ev.startsAt)}</span>` : ''}
      </span>
    </a>`;
  }
  function playVideo(v, ctx, opts) {
    ctx = ctx || {};
    const ev = ctx.events && ctx.events[v.eventId];
    const names = ctx.names || {};
    const real = isYouTube(v);
    // YouTube's player refuses to load in a page opened straight from disk, so offer YouTube itself there.
    const online = /^https?:$/.test(location.protocol);
    const screen = real && online
      ? html`<iframe src="https://www.youtube-nocookie.com/embed/${v.youtubeId}?autoplay=1&amp;rel=0&amp;playsinline=1" title="${v.title}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`
      : html`<div class="player__still">${videoCover(v)}<p class="player__note">${icon('info')}<span>${real
          ? 'Videos play here once the site is online. For now, watch it on YouTube.'
          : 'This is a sample. On the live site, the YouTube video ICF adds plays here.'}</span></p></div>`;
    return dialog({
      title: v.title,
      cls: 'modal--video',
      body: html`<div class="player">${screen}</div>
        <div class="player__meta">
          <span class="tag tag--kind">${label('video', v.kind)}</span>${v.sample ? sampleTag() : ''}
          ${ev ? html`<a class="link" href="event.html?id=${enc(ev.id)}">${icon('calendar')}${ev.title}, ${fmt.plain(ev.startsAt)}</a>` : ''}
          ${(v.fighterIds || []).filter((id) => names[id]).map((id) => html`<a class="link" href="fighter.html?id=${enc(id)}">${icon('user')}${names[id]}</a>`)}
          ${real ? html`<a class="btn btn--ghost btn--sm player__yt" href="https://www.youtube.com/watch?v=${v.youtubeId}" target="_blank" rel="noopener">${icon('external')}Watch on YouTube</a>` : ''}
        </div>`,
      onClose: opts && opts.onClose
    });
  }
  // Open the player for links made by videoCard (and "Watch" buttons) inside root; ordinary clicks only.
  function bindVideos(root, videos, ctx) {
    root.addEventListener('click', (e) => {
      const a = e.target.closest('[data-video]');
      if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const v = videos.find((x) => x.id === a.dataset.video);
      if (!v) return;
      e.preventDefault();
      playVideo(v, ctx);
    });
  }

  /* ---------- countdown ---------- */
  function countdown(el, iso) {
    // a date with no time counts down to the start of that day, India time
    const target = /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? new Date(iso + 'T00:00:00+05:30') : toDate(iso);
    if (!el || !target) return;
    el.innerHTML = String(html`<span class="sr-only">Starts ${[fmt.dateLong(iso), fmt.time(iso)].filter(Boolean).join(', ')}</span>
      <span class="countdown__grid" aria-hidden="true">
        ${['days', 'hours', 'min', 'sec'].map((u) => html`<span class="countdown__unit"><span class="countdown__num num" data-u="${u}">00</span><span class="countdown__label">${u}</span></span>`)}
      </span>`);
    const nodes = {};
    $$('[data-u]', el).forEach((n) => (nodes[n.dataset.u] = n));
    let timer = null;
    function tick() {
      const ms = target.getTime() - Date.now();
      if (ms <= 0) {
        clearInterval(timer);
        el.innerHTML = String(html`<p class="countdown__live">${icon('bolt')}On now</p>`);
        return;
      }
      const v = { days: Math.floor(ms / 864e5), hours: Math.floor(ms / 36e5) % 24, min: Math.floor(ms / 6e4) % 60, sec: Math.floor(ms / 1e3) % 60 };
      Object.keys(v).forEach((k) => (nodes[k].textContent = String(v[k]).padStart(2, '0')));
    }
    tick();
    timer = setInterval(tick, 1000);
  }

  /* ---------- QR codes ---------- */
  function qrSVG(text, opts) {
    opts = opts || {};
    if (!window.qrcode) return html`<p class="qr-missing">${text}</p>`;
    const qr = window.qrcode(0, opts.level || 'M');
    qr.addData(String(text));
    qr.make();
    const n = qr.getModuleCount();
    const m = opts.margin == null ? 2 : opts.margin;
    let d = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
    }
    const size = n + m * 2;
    return raw('<svg class="qr" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + esc(opts.label || 'QR code') + '" shape-rendering="crispEdges"><rect width="' + size + '" height="' + size + '" fill="#fff"/><path d="' + d + '" fill="#060914"/></svg>');
  }

  /* ---------- page chrome ---------- */
  const NAV = [
    ['events.html', 'Events', 'events'],
    ['register.html', 'Register a fighter', 'register'],
    ['fighters.html', 'Athletes', 'fighters'],
    ['videos.html', 'Fight videos', 'videos'],
    ['shop.html', 'Shop', 'shop'],
    ['about.html', 'About', 'about']
  ];
  function injectFilters() {
    if ($('#icf-filters')) return;
    const div = document.createElement('div');
    div.innerHTML = '<svg id="icf-filters" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">' +
      '<filter id="duo-red" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".3 .59 .11 0 0 .3 .59 .11 0 0 .3 .59 .11 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="table" tableValues="0.03 0.62 1"/><feFuncG type="table" tableValues="0.035 0.06 0.9"/><feFuncB type="table" tableValues="0.08 0.12 0.9"/></feComponentTransfer></filter>' +
      '<filter id="duo-blue" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".3 .59 .11 0 0 .3 .59 .11 0 0 .3 .59 .11 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="table" tableValues="0.03 0.08 0.88"/><feFuncG type="table" tableValues="0.035 0.25 0.93"/><feFuncB type="table" tableValues="0.08 0.78 1"/></feComponentTransfer></filter>' +
      '<filter id="duo-neutral" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".3 .59 .11 0 0 .3 .59 .11 0 0 .3 .59 .11 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="table" tableValues="0.03 0.42 0.95"/><feFuncG type="table" tableValues="0.035 0.46 0.96"/><feFuncB type="table" tableValues="0.08 0.6 1"/></feComponentTransfer></filter>' +
      '</svg>';
    document.body.appendChild(div.firstChild);
  }
  function renderHeader() {
    const el = $('#site-header');
    if (!el) return;
    const page = document.body.dataset.page;
    el.innerHTML = String(html`<a class="skip-link" href="#main">Skip to content</a>
      <div class="site-header__bar container">
        <a class="brand" href="index.html">
          ${mark()}
        </a>
        <nav class="site-nav" id="site-nav" aria-label="Main">
          <ul class="site-nav__list">
            ${NAV.map(([href, text, key]) => html`<li><a class="site-nav__link" href="${href}" ${key === page ? raw('aria-current="page"') : ''}>${text}</a></li>`)}
          </ul>
          <div class="site-nav__auth" data-auth="menu"></div>
        </nav>
        <div class="site-header__actions">
          <span class="site-header__auth" data-auth="bar"></span>
          <a class="btn btn--red btn--sm" href="tickets.html" ${page === 'tickets' ? raw('aria-current="page"') : ''}>${icon('ticket')}<span>Book tickets</span></a>
          <button class="menu-btn" type="button" aria-expanded="false" aria-controls="site-nav"><span class="sr-only">Menu</span><span class="menu-btn__bars" aria-hidden="true"></span></button>
        </div>
      </div>`);
    const btn = $('.menu-btn', el);
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      el.classList.toggle('is-open', open);
      document.documentElement.classList.toggle('nav-open', open);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && el.classList.contains('is-open')) btn.click();
    });
    const onScroll = () => el.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
  function renderAuth(session) {
    const page = document.body.dataset.page;
    const bar = $('[data-auth="bar"]');
    const menu = $('[data-auth="menu"]');
    let barHTML;
    let menuHTML;
    if (session) {
      const who = session.name || session.email;
      barHTML = html`<div class="user-menu">
          <button class="user-chip" type="button" aria-expanded="false" aria-controls="user-menu-list" aria-haspopup="true" ${page === 'dashboard' ? raw('data-current') : ''}>
            <span class="user-chip__avatar" aria-hidden="true">${initials(who)}</span><span class="user-chip__text">Dashboard</span><span class="user-chip__caret" aria-hidden="true"></span>
          </button>
          <div class="user-menu__list" id="user-menu-list" hidden>
            <p class="user-menu__who"><strong>${who}</strong>${session.email && session.email !== who ? html`<span>${session.email}</span>` : ''}</p>
            <a class="user-menu__item" href="dashboard.html" ${page === 'dashboard' ? raw('aria-current="page"') : ''}>${icon('user')}Dashboard</a>
            ${session.isAdmin ? html`<a class="user-menu__item" href="admin.html" ${page === 'admin' ? raw('aria-current="page"') : ''}>${icon('settings')}Admin panel</a>` : ''}
            <button class="user-menu__item" type="button" data-signout>${icon('logout')}Log out</button>
          </div>
        </div>`;
      menuHTML = html`<a class="btn btn--ghost btn--block" href="dashboard.html">${icon('user')}Dashboard</a>
        ${session.isAdmin ? html`<a class="btn btn--ghost btn--block" href="admin.html">${icon('settings')}Admin panel</a>` : ''}
        <button class="btn btn--ghost btn--block" type="button" data-signout>${icon('logout')}Log out</button>`;
    } else {
      barHTML = html`<a class="hdr-link" href="login.html" ${page === 'login' ? raw('aria-current="page"') : ''}>${icon('user')}<span>Log in</span></a>`;
      menuHTML = html`<a class="btn btn--ghost btn--block" href="login.html">${icon('user')}Log in</a>
        <a class="btn btn--blue btn--block" href="login.html?mode=signup">Create an account</a>`;
    }
    if (bar) bar.innerHTML = String(barHTML);
    if (menu) menu.innerHTML = String(menuHTML);
    document.querySelectorAll('[data-signout]').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true;
      try { await ICF.store.signOut(); } catch (e) { /* signed out here anyway */ }
      location.href = 'index.html';
    }));
    bindUserMenu();
  }
  /* The Dashboard button in the header opens a small menu: Dashboard and Log out */
  let userMenuBound = false;
  function bindUserMenu() {
    const btn = $('.user-menu .user-chip');
    const list = $('#user-menu-list');
    if (!btn || !list) return;
    const setOpen = (open, focusBtn) => {
      list.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      if (open) $('.user-menu__item', list).focus();
      else if (focusBtn) btn.focus();
    };
    btn.addEventListener('click', () => setOpen(list.hidden));
    list.addEventListener('keydown', (e) => {
      const items = Array.from(list.querySelectorAll('.user-menu__item'));
      const i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    });
    if (userMenuBound) return;
    userMenuBound = true;
    // Close on a click elsewhere, on Escape, or when focus leaves the menu
    document.addEventListener('click', (e) => {
      const m = $('.user-menu');
      const l = $('#user-menu-list');
      if (m && l && !l.hidden && !m.contains(e.target)) { l.hidden = true; $('.user-chip', m).setAttribute('aria-expanded', 'false'); }
    });
    document.addEventListener('keydown', (e) => {
      const l = $('#user-menu-list');
      if (e.key === 'Escape' && l && !l.hidden) {
        l.hidden = true;
        const b = $('.user-menu .user-chip');
        b.setAttribute('aria-expanded', 'false');
        b.focus();
      }
    });
    document.addEventListener('focusin', (e) => {
      const m = $('.user-menu');
      const l = $('#user-menu-list');
      if (m && l && !l.hidden && !m.contains(e.target)) { l.hidden = true; $('.user-chip', m).setAttribute('aria-expanded', 'false'); }
    });
  }
  function renderFooter(settings) {
    const el = $('#site-footer');
    if (!el) return;
    settings = settings || {};
    const year = new Date().getFullYear();
    const wa = settings.whatsapp ? 'https://wa.me/' + settings.whatsapp.replace(/\D/g, '') : '';
    el.innerHTML = String(html`<div class="site-footer__glow" aria-hidden="true"></div>
      <div class="container site-footer__grid">
        <div class="site-footer__brand">
          <a class="brand brand--footer" href="index.html">${mark()}</a>
          <p class="site-footer__line">Combat sports promotion based in Kozhikode, Kerala.</p>
        </div>
        <div class="site-footer__col">
          <h2 class="site-footer__h">Office</h2>
          <address>${(SITE.address || []).map((l, i) => html`${i ? raw('<br>') : ''}${l}`)}</address>
          ${SITE.mapUrl ? html`<a class="link" href="${SITE.mapUrl}" target="_blank" rel="noopener">${icon('pin')}Open in Google Maps</a>` : ''}
        </div>
        <div class="site-footer__col">
          <h2 class="site-footer__h">Contact</h2>
          <a class="link" href="mailto:${SITE.email}">${icon('mail')}${SITE.email}</a>
          <a class="link" href="${SITE.instagram}" target="_blank" rel="noopener">${icon('instagram')}@${SITE.instagramHandle}</a>
          ${settings.phone ? html`<a class="link" href="tel:${settings.phone.replace(/[^\d+]/g, '')}">${icon('phone')}${settings.phone}</a>` : ''}
          ${wa ? html`<a class="link" href="${wa}" target="_blank" rel="noopener">${icon('whatsapp')}WhatsApp</a>` : ''}
        </div>
        <div class="site-footer__col">
          <h2 class="site-footer__h">Site</h2>
          <a class="link" href="events.html">Events</a>
          <a class="link" href="register.html">Register a fighter</a>
          <a class="link" href="fighters.html">Athletes</a>
          <a class="link" href="videos.html">Fight videos</a>
          <a class="link" href="shop.html">Shop</a>
          <a class="link" href="tickets.html">Book tickets</a>
          <a class="link" href="legal.html">Privacy, terms and refunds</a>
        </div>
      </div>
      <div class="container site-footer__base">
        <p>\u00a9 ${year} International Combat Federation. All rights reserved.</p>
      </div>`);
    if (wa && !$('.wa-float')) {
      const a = document.createElement('a');
      a.className = 'wa-float';
      a.href = wa;
      a.target = '_blank';
      a.rel = 'noopener';
      a.innerHTML = String(html`${icon('whatsapp')}<span class="sr-only">Chat with ICF on WhatsApp</span>`);
      document.body.appendChild(a);
    }
  }
  function renderBanners(store, settings) {
    const el = $('#site-banners');
    if (!el) return;
    const local = /^(localhost|127\.0\.0\.1|\[::1\]|)$/.test(location.hostname) || location.protocol === 'file:';
    let out = '';
    if (store.mode === 'demo') {
      out += String(local
        ? html`<div class="banner banner--demo"><div class="container banner__inner">${icon('info')}<p><strong>Preview mode.</strong> Everything you do is saved only in this browser. Entries tagged Sample are not real.</p></div></div>`
        : html`<div class="banner banner--warn"><div class="container banner__inner">${icon('alert')}<p><strong>This site is not connected to its database yet.</strong> Registrations and bookings made here are not sent to ICF. Contact <a href="mailto:${SITE.email}">${SITE.email}</a>.</p></div></div>`);
    }
    if (settings && settings.announcementOn && settings.announcement) {
      out += String(html`<div class="banner banner--news"><div class="container banner__inner">${icon('bolt')}<p>${settings.announcement}</p></div></div>`);
    }
    el.innerHTML = out;
  }
  function fatal(message) {
    const main = $('#main');
    if (!main) return;
    main.innerHTML = String(html`<section class="section"><div class="container narrow">${empty({ icon: 'alert', title: "This page couldn't load", text: message, action: html`<button class="btn btn--red" type="button" data-reload>Reload the page</button>` })}</div></section>`);
    const btn = $('[data-reload]', main);
    if (btn) btn.addEventListener('click', () => location.reload());
  }
  /* Dashboard and admin tabs on a phone: a sideways strip. Fades the side that has more tabs,
     and scrolls the current tab into view. Call again after the current tab changes. */
  function tabStrip(nav) {
    if (!nav) return;
    const sync = () => {
      const more = nav.scrollWidth - nav.clientWidth > 2;
      nav.classList.toggle('has-more-start', more && nav.scrollLeft > 2);
      nav.classList.toggle('has-more-end', more && nav.scrollLeft < nav.scrollWidth - nav.clientWidth - 2);
    };
    if (!nav._strip) {
      nav._strip = true;
      nav.addEventListener('scroll', sync, { passive: true });
      window.addEventListener('resize', sync);
    }
    const cur = $('[aria-current="page"]', nav);
    if (cur && nav.scrollWidth > nav.clientWidth) {
      const left = cur.offsetLeft - nav.offsetLeft;
      if (left < nav.scrollLeft || left + cur.offsetWidth > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = left - 16;
    }
    sync();
  }
  function setTitle(t) {
    document.title = t + ' | International Combat Federation';
  }
  function requireLogin(session, next) {
    if (session) return true;
    location.replace('login.html?next=' + enc(next || location.pathname.split('/').pop() + location.search));
    return false;
  }

  ICF.ui = {
    html, raw, esc, $, $$, param, enc, safeSrc, icon, mark,
    fmt, toISTInput, fromISTInput, todayIST, ageFrom, initials, label, LABELS,
    classes, disciplines, classFor, className, classLimit, classOfFighter, fighterClass, fighterClasses, entryNumbers, entryCell,
    toast, errorText, setBusy, dialog, confirmBox,
    field, fields, readForm, validate, showFieldError, bindImagePickers, pickedImage, compressImage,
    photo, productImage, sampleTag, pill, empty, skeleton, table,
    resultText, boutAgeGroup, boutWeight, disciplineText, boutTime, boutRow, boutList, fighterCard, eventCard, eventCover,
    videoCover, videoCard, playVideo, bindVideos,
    isPast, isOn, registrationOpenNow, ticketsOpenNow, isFreeEntry, countdown, qrSVG,
    injectFilters, renderHeader, renderAuth, renderFooter, renderBanners, fatal, setTitle, requireLogin, tabStrip
  };
})();
